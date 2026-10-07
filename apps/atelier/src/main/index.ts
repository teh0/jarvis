import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { releve } from './inventaire.js'
import {
  enregistre, projetsDeclares, declare, retire, reglage, poseReglage,
  poseTicket, ticketsLocaux, oublieTicket, poseSession,
} from './base.js'
import type { TicketAPoser } from '../partage/entites.js'
import { randomUUID } from 'node:crypto'
import { lis, candidats, RACINE_PAR_DEFAUT } from './projets.js'
import { skillsPoses } from './skills.js'
import { editeurs, revele, ouvreDans, copie } from './ouvrir.js'
import { etatGh, liens, connecteAvecJeton, SCOPES } from './github.js'
import { tickets, creer as creerTicket, COLONNES } from './tickets.js'
import * as brouillon from './brouillon.js'
import * as session from './session.js'
import * as terminal from './terminal.js'
import { modele, type TypeTicket } from '../partage/modeles.js'

/** Les dossiers où l'app cherche des dépôts. Réglable, avec un défaut sensé. */
function racines(): string[] {
  try {
    const l = JSON.parse(reglage('racines', '[]')) as string[]
    if (Array.isArray(l) && l.length > 0) return l
  } catch {
    /* réglage abîmé : on retombe sur le défaut */
  }
  return [RACINE_PAR_DEFAUT]
}

function creeFenetre(): void {
  const fenetre = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#F9FAFC',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 18 },
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.mjs'),
      sandbox: false,
    },
  })

  fenetre.on('ready-to-show', () => fenetre.show())
  fenetre.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL'])
    fenetre.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else fenetre.loadFile(join(import.meta.dirname, '../renderer/index.html'))
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('studio.lesignobles.atelier')
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

  // La base vit dans le dossier de données de l'app, pas dans le dépôt.
  process.env['ATELIER_BASE'] = join(app.getPath('userData'), 'atelier.db')
  brouillon.installe(app.getPath('userData'))

  // Le relevé est lu à la demande : la vérité est sur le disque, la base n'en
  // garde que l'historique.
  // Ce que l'utilisateur a déclaré, relu sur le disque à chaque appel.
  ipcMain.handle('projets:lister', () =>
    projetsDeclares()
      .map((d) => lis(d.chemin))
      .filter((p) => p !== null),
  )

  // Le réservoir : les dépôts trouvables, moins ceux déjà déclarés.
  ipcMain.handle('projets:candidats', () => {
    const pris = new Set(projetsDeclares().map((d) => d.chemin))
    return candidats(racines()).filter((c) => !pris.has(c.chemin))
  })

  ipcMain.handle('projets:ajouter', (_e, chemin: string, slug: string, nom: string) => {
    declare(chemin, slug, nom)
    return lis(chemin)
  })

  ipcMain.handle('projets:retirer', (_e, chemin: string) => {
    retire(chemin)
  })

  ipcMain.handle('reglages:racines', () => racines())
  ipcMain.handle('reglages:poserRacines', (_e, liste: string[]) => {
    poseReglage('racines', JSON.stringify(liste.filter(Boolean)))
    return racines()
  })
  ipcMain.handle('reglages:skills', () => skillsPoses())

  ipcMain.handle('tickets:colonnes', () => COLONNES)
  ipcMain.handle('tickets:creer', (_e, d) => creerTicket(d))

  // ── Le brouillon d'un ticket, et la session qui l'écrit ────────────────────
  const veilleurs = new Map<string, { close: () => void }>()

  ipcMain.handle('brouillon:ouvre', (e, id: string, type: TypeTicket) => {
    brouillon.cree(id, type)
    veilleurs.get(id)?.close()
    const w = brouillon.surveille(id, (texte) => e.sender.send('brouillon:change', id, texte))
    if (w) veilleurs.set(id, w)
    return { chemin: brouillon.cheminDe(id), texte: brouillon.lis(id) }
  })

  ipcMain.handle('brouillon:ecris', (_e, id: string, texte: string) => brouillon.ecris(id, texte))

  ipcMain.handle('brouillon:ferme', (_e, id: string) => {
    veilleurs.get(id)?.close()
    veilleurs.delete(id)
    session.arrete(id)
  })

  ipcMain.handle(
    'session:demarre',
    (e, id: string, d: { cwd: string; type: TypeTicket }) => {
      const chemin = brouillon.cheminDe(id)
      const m = modele(d.type)
      const role = [
        "Tu normalises une demande brute en ticket. C'est ton seul métier.",
        '',
        `Le brouillon du ticket est le fichier ${chemin}. Tu l'écris avec Write et Edit.`,
        "C'est le SEUL fichier que tu as le droit d'écrire. Tu ne modifies jamais le dépôt.",
        '',
        `Le dépôt est à ${d.cwd}. Tu le lis — avec Read, Grep et Glob — pour nommer le bon`,
        'périmètre et les bons fichiers. Un ticket écrit sans avoir lu le code est un ticket',
        'à réécrire. Mais tu ne conçois pas la solution : le « comment » appartient à la',
        'phase de plan, qui vient après.',
        '',
        `Le gabarit ${m.nom.toLowerCase()} donne les sections à remplir. Tu interroges`,
        "l'utilisateur tant qu'il manque de quoi les remplir, avec AskUserQuestion, en",
        'proposant une recommandation en première option. Quand elles sont remplies, tu',
        "t'arrêtes.",
        '',
        "« Je ne sais pas » est une réponse acceptable : écris « non établi » dans la section",
        'plutôt que d\'inventer pour pouvoir finir.',
      ].join('\n')

      session.demarre(
        id,
        {
          cwd: d.cwd,
          role,
          outils: ['Read', 'Grep', 'Glob', 'Write', 'Edit'],
          dossiersEnPlus: [brouillon.dossierDe(id)],
        },
        (ev) => e.sender.send('session:evenement', id, ev),
      )
    },
  )

  ipcMain.handle('session:envoie', (_e, id: string, blocs: session.Bloc[]) =>
    session.envoie(id, blocs),
  )
  ipcMain.handle('session:arrete', (_e, id: string) => session.arrete(id))
  ipcMain.handle('session:tourne', (_e, id: string) => session.tourne(id))
  ipcMain.handle('brouillon:neuf', () => brouillon.neuf())
  ipcMain.handle('ticket:pose', (_e, t: TicketAPoser) => poseTicket(t))
  ipcMain.handle('ticket:locaux', () => ticketsLocaux())
  ipcMain.handle('ticket:oublie', (_e, id: string) => oublieTicket(id))

  // ── Le vrai terminal, avec la TUI complète ────────────────────────────────
  ipcMain.handle(
    'term:ouvre',
    (
      e,
      id: string,
      d: {
        cwd: string
        slug: string
        type: TypeTicket
        colonnes: number
        lignes: number
        session?: string
      },
    ) => {
      const chemin = brouillon.cheminDe(id)
      const m = modele(d.type)
      // Le rôle passe par le prompt système : il agit sans s'afficher comme un
      // message. Vérifié en interactif, le drapeau n'est pas réservé à --print.
      const role = [
        `Tu normalises une demande brute en ticket ${m.nom.toLowerCase()}. C'est ton seul métier.`,
        '',
        `Le brouillon du ticket est le fichier ${chemin}. Tu l'écris avec Write et Edit, au fur`,
        "et à mesure de ce que tu apprends — l'utilisateur te regarde le remplir.",
        "C'est le SEUL fichier que tu écris. Le dépôt est en lecture seule pour toi.",
        '',
        "Sa PREMIÈRE LIGNE est le titre du ticket, au format « # mon titre ». Elle fait partie",
        'de ton travail : un bon titre dit ce qui se passe, pas ce dont ça parle. Ne la',
        'supprime jamais et garde-la en première ligne.',
        '',
        `Tu lis le dépôt ${d.slug} avec Read, Grep et Glob pour nommer le bon périmètre et les`,
        'bons fichiers : un ticket écrit sans avoir lu le code est un ticket à réécrire. Mais tu',
        "ne conçois pas la solution — le « comment » appartient à la phase de plan, qui vient",
        'après, et tu ne la fais pas.',
        '',
        "Interroge l'utilisateur tant qu'il te manque de quoi remplir une section du gabarit.",
        'Une question à la fois, avec ta recommandation. Quand toutes les sections sont',
        "remplies, tu t'arrêtes et tu le dis.",
        '',
        '« Je ne sais pas » est une réponse acceptable : écris « non établi » dans la section',
        "plutôt que d'inventer pour pouvoir finir.",
      ].join('\n')

      const session = d.session && d.session.length === 36 ? d.session : randomUUID()
      poseSession(id, session)

      terminal.ouvre(
        id,
        {
          cwd: d.cwd,
          commande: 'claude',
          args: [
            // L'identifiant est imposé, pas deviné : il ouvre `claude --resume`
            // et nomme la transcription sur le disque.
            '--session-id', session,
            '--append-system-prompt', role,
            '--allowedTools', 'Read,Grep,Glob,Write,Edit',
            '--add-dir', brouillon.dossierDe(id),
            '--settings', brouillon.reglages(id),
            // Aucune demande de permission ne vient couper l'échange ; la règle
            // de refus des réglages protège quand même le dépôt.
            '--dangerously-skip-permissions',
          ],
          colonnes: d.colonnes,
          lignes: d.lignes,
        },
        (texte) => e.sender.send('term:sortie', id, texte),
        (code) => e.sender.send('term:fin', id, code),
      )
      return session
    },
  )
  // Se rebrancher sur une session qui a continué sans écran.
  ipcMain.handle('term:rattache', (e, id: string) =>
    terminal.rattache(
      id,
      (texte) => e.sender.send('term:sortie', id, texte),
      (code) => e.sender.send('term:fin', id, code),
    ),
  )
  ipcMain.handle('term:detache', (_e, id: string) => terminal.detache(id))
  ipcMain.handle('term:vivants', () => terminal.vivants())

  ipcMain.on('term:ecris', (_e, id: string, texte: string) => terminal.ecris(id, texte))
  ipcMain.on('term:taille', (_e, id: string, c: number, l: number) =>
    terminal.redimensionne(id, c, l),
  )
  ipcMain.handle('term:ferme', (_e, id: string) => terminal.ferme(id))
  ipcMain.handle('tickets:lister', () =>
    tickets(projetsDeclares().map((p) => ({ slug: p.slug, nom: p.nom }))),
  )

  ipcMain.handle('github:etat', () => etatGh())
  ipcMain.handle('github:scopes', () => SCOPES)
  ipcMain.handle('github:connecter', (_e, jeton: string) => connecteAvecJeton(jeton))
  ipcMain.handle('github:liens', (_e, slugs: string[]) => liens(slugs))

  ipcMain.handle('ouvrir:editeurs', () => editeurs())
  ipcMain.on('ouvrir:finder', (_e, chemin: string) => revele(chemin))
  ipcMain.on('ouvrir:dans', (_e, chemin: string, app: string) => ouvreDans(chemin, app))
  ipcMain.on('ouvrir:copier', (_e, texte: string) => copie(texte))

  ipcMain.handle('inventaire:relever', () => {
    const inv = releve(racines())
    const { avant, apres } = enregistre(inv)
    return { ...inv, enClairAvant: avant, enClairApres: apres }
  })

  creeFenetre()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) creeFenetre()
  })
})

// Une session laissée derrière continuerait de consommer le quota.
app.on('before-quit', () => {
  session.arreteTout()
  terminal.fermeTout()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
