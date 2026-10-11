import { app, shell, BrowserWindow, ipcMain, protocol } from 'electron'
import { join, extname } from 'node:path'
import { readFileSync, mkdirSync } from 'node:fs'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { survey } from './inventory.js'
import {
  record, declaredProjects, declareProject, forgetProject, setting, setSetting,
  putTicket, touchTicket, localTickets, deleteTicket, setTicketSession,
  setTicketWorktree, localTicket, amendments, writeBody,
  setDemande, prendreDemande,
  apercus, ouvrirApercu, fermerApercu,
  fichiersFigma, ajouterFigma, retirerFigma, lierFigmaTicket, setTicketPR, setEtatPR,
  openSession, closeSession, sessionsOf, sessionFor, forgetSession, setTicketWorkflow, setTicketType,
} from './db.js'
import type { Ask, TicketInput, TicketPhase, TicketRow, SessionPhase } from '../shared/entities.js'
import { termTicket, termPhase, termKey, isShell, MISE_AU_PROPRE, WORKFLOW, DEMO } from '../shared/entities.js'
import { etatDeGestion, type Gestion } from '../shared/gestion.js'
import * as demos from './demo.js'
import * as livraisons from './livraison.js'
import { CLE_LIVRAISON, DOSSIER_LIVRAISON, idDeCle, nomDeLivraison } from '../shared/livraison.js'
import {
  aMettreEnFile,
  durees,
  faitsDemo,
  issue as issueDeDemo,
  messageDeRetour,
  prochaine,
  progressionDemo,
  rang as rangDansLaFile,
  suite as suiteDeDemo,
  type DemoRow,
  type FaitsDemo,
} from '../shared/demo.js'
import { fiche, fiches, consigneDeSession, kickoffDeFiche, documentsDe, type Fiche } from './fiche.js'
import { lireWorkflow, type LectureWorkflow } from './journal.js'
import { capturer } from './capture.js'
import { versions, derniereVersion } from './documents.js'
import { ouvrirPR, lirePR } from './pr.js'
import {
  corpsPR,
  detecterConvention,
  extraireLecon,
  extraireRulings,
  extraireTests,
  titrePR,
  type EtatPR,
} from '../shared/pr.js'
import { identifiant } from '../shared/format.js'
import { verserLesCopies } from './reprise.js'
import * as fil from './fil.js'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'

/** Le dépôt, en un segment de chemin : « Les-Ignobles/basta » → « basta ». */
const slugDossier = (slug: string): string =>
  (slug.split('/').pop() || slug).replace(/[^A-Za-z0-9._-]+/g, '-')

/**
 * Où les worktrees se posent. Réglable, parce que c'est une question de machine
 * et pas de produit : chacun range son code où il veut.
 *
 * Le défaut évite deux pièges — le dépôt lui-même, où un worktree se retrouverait
 * dans les recherches et les builds de tout le monde, et le dossier de données de
 * l'app, dont le chemin contient une espace. Un « ~ » en tête est développé : on
 * le tape naturellement, et `join` ne le comprendrait pas.
 */
const racineWorktrees = (): string => {
  const brut = setting('worktrees', '').trim() || join(homedir(), '.ignobles', 'worktrees')
  return brut.startsWith('~') ? join(homedir(), brut.slice(1)) : brut
}
import { read, candidates, DEFAULT_ROOT } from './projects.js'
import * as icones from './iconeProjet.js'
import { installedSkills } from './skills.js'
import { editors, reveal, openWith, openAtLine, copy } from './opener.js'
import { ghState, repoLinks, loginWithToken, SCOPES } from './github.js'
import * as draft from './draft.js'
import * as terminal from './terminal.js'
import * as mcp from './mcp.js'
import * as repo from './repo.js'
import * as transcript from './transcript.js'
import { roleMiseAuPropre, KICKOFF_MISE_AU_PROPRE } from './miseAuPropre.js'
import { pluginDir, mcpServerPath } from './plugin.js'

/**
 * La fiche de workflow d'un ticket : celle qu'on a lancée sur lui, sinon la
 * première du dépôt. Les fiches vivent à la racine du dépôt de l'atelier, à côté
 * du plugin, et leur copie figée aussi (`source`).
 */
const ficheDe = (t: Pick<TicketRow, 'workflow'> | null): Fiche | null => {
  const racine = pluginDir()
  if (!racine) return null
  return (t?.workflow ? fiche(racine, t.workflow) : null) ?? fiches(racine)[0] ?? null
}

/** Ce que le workflow d'un ticket a écrit, et la progression qui s'en lit. */
const lectureDe = (t: TicketRow): (LectureWorkflow & { nom: string }) | null => {
  if (!t.workflow) return null
  const f = ficheDe(t)
  if (!f) return null
  const s = sessionFor(t.id, WORKFLOW)
  return {
    nom: f.nom,
    ...lireWorkflow({
      ticket: t.id,
      worktree: t.worktree,
      onglets: f.onglets,
      garder: f.garder,
      progression: f.progression,
      terminee: s?.ended_at != null,
    }),
  }
}

/**
 * Ce que le fil d'un ticket sait de lui : son dossier de travail, et ce que sa
 * fiche apporte (repères, documents). Tout est facultatif : sans fiche, le fil
 * vient de Claude Code et il est complet.
 */
const filDe = (t: TicketRow): fil.Reglages => {
  const f = t.workflow ? ficheDe(t) : null
  return { racine: t.worktree, reperes: f?.reperes ?? [], documents: f ? documentsDe(f) : [] }
}

/**
 * Range en base ce que le workflow d'un ticket a écrit (voir `capture.ts`).
 * Une erreur ici ne doit jamais casser l'appelant : la capture suivante
 * rattrapera.
 */
const captureDe = (id: string): void => {
  try {
    const t = localTicket(id)
    const f = t?.workflow ? ficheDe(t) : null
    if (t?.worktree && f) capturer(id, t.worktree, f)
  } catch (e) {
    console.log('[atelier] capture de', id, ':', e instanceof Error ? e.message : String(e))
  }
}

/**
 * Où vont les octets d'un terminal. Une session ouverte depuis l'écran lui
 * parle ; une session que l'atelier ouvre seul — la démo, partie de la file —
 * parle à toutes les fenêtres, et l'écran d'un ticket s'y rebranche quand il
 * s'ouvre (`term:attach`).
 */
type Envoi = (canal: string, ...args: unknown[]) => void

const versLEcran =
  (e: Electron.IpcMainInvokeEvent): Envoi =>
  (canal, ...args) => {
    if (!e.sender.isDestroyed()) e.sender.send(canal, ...args)
  }

const aToutes: Envoi = (canal, ...args) => {
  for (const w of BrowserWindow.getAllWindows())
    if (!w.webContents.isDestroyed()) w.webContents.send(canal, ...args)
}

/**
 * Pendant qu'une session de workflow tourne, l'atelier surveille le dossier du
 * ticket : le hook d'écriture y pose ses témoins, et la fin d'un tour (`Stop`)
 * y retire le sien. Chaque passage déclenche la capture — elle ne relit que ce
 * qui a changé. Ça tourne dans le processus principal, écran du ticket ouvert
 * ou non.
 */
const captures = new Map<string, { close: () => void }>()

const surveillerCapture = (id: string): void => {
  if (captures.has(id)) return
  const w = draft.watch(id, () => {
    draft.prendreEcrits(id)
    captureDe(id)
  })
  if (w) captures.set(id, w)
}

const finirCapture = (id: string): void => {
  captureDe(id)
  draft.prendreEcrits(id)
  captures.get(id)?.close()
  captures.delete(id)
}

/**
 * Les sessions d'un ticket qui répondent en ce moment. Le témoin d'une session
 * close ne compte pas, et part au passage (voir `draft.busySessions`).
 */
const sessionsCloses = (ticket: string): Set<string> =>
  new Set(sessionsOf(ticket).filter((s) => s.ended_at !== null).map((s) => s.id))

const occupees = (ticket: string): Set<string> =>
  new Set(draft.busySessions(ticket, sessionsCloses(ticket)))

/**
 * Les questions d'un ticket qui attendent VRAIMENT : celles d'une session close
 * — arrêtée au bouton, tuée de l'extérieur, plantée — partent au passage.
 */
const questionsDe = (ticket: string): Ask[] => draft.pendingAsks(ticket, sessionsCloses(ticket))

/**
 * Finir une session : sa ligne en base, son témoin d'activité, ses questions,
 * puis son terminal.
 *
 * `terminal.close` coupe le rappel de sortie du pseudo-terminal — c'est voulu,
 * un terminal qu'on tue ne parle plus à un écran peut-être parti —, donc le
 * ménage que fait ce rappel doit se faire ici. Il ne se faisait pas : une mise
 * au propre fermée juste après `phase_done`, pendant qu'elle finissait son tour
 * et avant que son hook `Stop` ait retiré le témoin, restait « occupée » pour
 * toujours, alors que sa session était close en base.
 */
const finirSession = (key: string): void => {
  if (!isShell(key)) {
    const ticket = termTicket(key)
    const s = sessionFor(ticket, termPhase(key))
    if (s) {
      closeSession(s.id)
      draft.clearBusy(ticket, s.id)
      draft.clearAsks(ticket, s.id)
    }
    // Le dernier mot du workflow : ce qu'il a écrit avant qu'on l'arrête.
    if (termPhase(key) === WORKFLOW) finirCapture(ticket)
  }
  terminal.close(key)
}

/**
 * L'état de gestion d'un ticket et sa progression, lus sur des faits (décision
 * 010). Un ticket sans session de workflow est à faire, quelle que soit sa
 * phase : c'est la mise au propre qui le prépare, personne n'y travaille.
 */
const gestionDe = (
  t: TicketRow,
  vivants: Set<string>,
): Gestion => {
  const s = sessionFor(t.id, WORKFLOW)
  if (!s) return { etat: 'a_faire', progression: null, sousAgents: 0, demo: null }
  const vivante = vivants.has(termKey(t.id, WORKFLOW))
  const occupee = vivante && occupees(t.id).has(s.id)
  const lecture = lectureDe(t)
  const progression = lecture?.progression ?? null
  const question = questionsDe(t.id).length > 0
  // Lus d'une session vivante seulement : les sous-agents d'une session morte
  // sont morts avec elle. La lecture reprend où elle s'était arrêtée.
  const sousAgents = vivante && s.ended_at === null ? fil.sousAgents(s.id, filDe(t)) : 0
  const faits = {
    aUneSession: true,
    terminee: s.ended_at !== null,
    vivante,
    occupee,
    sousAgents,
    // Ne se demande que d'une session vivante au repos. La transcription
    // rattrape les sessions nées avant le témoin « vu ».
    demarree:
      !vivante || occupee || draft.aRepondu(t.id, s.id) || transcript.transcriptExists(s.id),
    question,
    travailFini:
      progression?.etape === 'code' && progression.total > 0 && progression.faites >= progression.total,
  }
  // Le workflow a-t-il fini ? Même condition que « à vérifier » avant la démo,
  // question à part : une question de la démo ne dit rien du workflow.
  const workflowFini =
    etatDeGestion({ ...faits, question: false }) === 'a_verifier' &&
    (s.ended_at === null || lecture?.journal != null)
  const demo = demoDe(t, s, workflowFini, vivants)
  const etat = etatDeGestion({ ...faits, demo })
  return { etat, progression: progressionDemo(demo) ?? progression, sousAgents, demo }
}

/**
 * Ce que la démo d'un ticket dit à son état de gestion (décision 015). Le
 * ticket a droit à sa démo automatique si son workflow est né après la démo,
 * ou s'il en a déjà eu une ; ceux d'avant la lancent à la main.
 */
const demoDe = (
  t: TicketRow,
  s: { id: string; started_at: string },
  workflowFini: boolean,
  vivants: Set<string>,
): FaitsDemo => {
  const toutes = demos.demosDe(t.id)
  const derniere = toutes.at(-1) ?? null
  const eligible = derniere !== null || s.started_at >= setting('demo_since', '9999')
  const sDemo = derniere?.state === 'running' ? sessionFor(t.id, DEMO) : null
  const auRepos =
    sDemo !== null &&
    vivants.has(termKey(t.id, DEMO)) &&
    !occupees(t.id).has(sDemo.id) &&
    draft.aRepondu(t.id, sDemo.id)
  return faitsDemo({
    derniere,
    etapes: derniere ? demos.etapesDe(derniere.id) : [],
    rang: rangDansLaFile(demos.demosActives(), t.id),
    aMettreEnFile: aMettreEnFile({ eligible, workflowFini, derniere }) !== null,
    auRepos,
    precedenteRenvoyee: (toutes.at(-2)?.feedback ?? '') !== '',
  })
}
import type { TicketType } from '../shared/templates.js'

/** Les dossiers où l'app cherche des dépôts. Réglable, avec un défaut sensé. */
function roots(): string[] {
  try {
    const l = JSON.parse(setting('roots', '[]')) as string[]
    if (Array.isArray(l) && l.length > 0) return l
  } catch {
    /* réglage abîmé : on retombe sur le défaut */
  }
  return [DEFAULT_ROOT]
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
    // Les pastilles se centrent dans une barre de 44 px : (44 − 12) / 2 = 16.
    // Plus haut, elles touchaient l'arrondi du coin de la fenêtre et le système
    // en rognait une — on ne les colle pas au coin, on les y centre.
    trafficLightPosition: { x: 20, y: 16 },
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.mjs'),
      sandbox: false,
      // Les aperçus web : une page tierce tourne dans son propre processus,
      // derrière une balise <webview>, sans accès à notre preload ni à node.
      webviewTag: true,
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

// Une seule instance, et c'est structurel : toutes partagent le même dossier de
// données, donc la même base SQLite et les mêmes brouillons. Deux ateliers
// ouverts, ce sont deux écrans qui se contredisent sur l'état d'un ticket, et un
// terminal vivant dans l'un qu'on cherche dans l'autre. Un second lancement rend
// la main à celui qui tourne déjà.
// En développement seulement : un port de débogage, pour que scripts/capture
// puisse photographier l'atelier et y cliquer pendant qu'on itère sur l'écran.
if (!app.isPackaged && process.env.ATELIER_CDP)
  app.commandLine.appendSwitch('remote-debugging-port', process.env.ATELIER_CDP)

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [w] = BrowserWindow.getAllWindows()
    if (!w) return
    if (w.isMinimized()) w.restore()
    w.focus()
  })
}

/**
 * Les images d'un ticket passent par un protocole à nous.
 *
 * Elles vivaient en `file://`, et Chromium REFUSE de charger un `file://` depuis
 * une page servie en http — ce qui est le cas en développement. La capture
 * s'affichait donc en carré vide, et seulement là : en production, où la page
 * est elle-même un fichier, elle serait passée. Un bug qui ne se voit qu'à moitié
 * est pire qu'un bug franc.
 *
 * `atelier://image/<ticket>/<nom>` marche des deux côtés, et ne donne accès qu'au
 * dossier des images d'un ticket — pas au disque.
 */
protocol.registerSchemesAsPrivileged([
  { scheme: 'atelier', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

app.whenReady().then(() => {
  protocol.handle('atelier', (requete) => {
    const u = new URL(requete.url)
    // atelier://image/<ticket>/<nom>
    const bouts = [u.hostname, ...u.pathname.split('/')]
      .flatMap((x) => x.split('/'))
      .filter((x) => x !== '')
      .map((x) => decodeURIComponent(x))
    // atelier://demo/<étape> : la capture d'une étape de démo, lue en base.
    if (bouts[0] === 'demo' && bouts.length === 2) {
      const octets = demos.captureDe(Number(bouts[1]))
      if (!octets) return new Response('', { status: 404 })
      return new Response(octets as unknown as BodyInit, { headers: { 'content-type': 'image/png' } })
    }
    if (bouts[0] !== 'image' || bouts.length < 3) {
      console.log('[atelier] adresse d’image incomprise :', requete.url)
      return new Response('', { status: 404 })
    }
    const [, ticket, ...reste] = bouts
    // Pas de remontée : un nom qui sort du dossier des images est refusé.
    const dossier = join(draft.folderOf(ticket), 'images')
    const chemin = join(dossier, reste.join('/'))
    if (!chemin.startsWith(`${dossier}/`)) return new Response('', { status: 403 })
    try {
      // Lu nous-mêmes plutôt que relayé : `net.fetch` vers un `file://` dépend
      // de réglages qui changent d'une version d'Electron à l'autre, et un
      // relais qui échoue en silence rend un carré vide sans rien dire.
      const octets = readFileSync(chemin)
      const ext = extname(chemin).toLowerCase()
      const type =
        ext === '.png'
          ? 'image/png'
          : ext === '.gif'
            ? 'image/gif'
            : ext === '.webp'
              ? 'image/webp'
              : ext === '.svg'
                ? 'image/svg+xml'
                : 'image/jpeg'
      return new Response(octets as unknown as BodyInit, { headers: { 'content-type': type } })
    } catch (e) {
      console.log('[atelier] image illisible :', chemin, String(e))
      return new Response('', { status: 404 })
    }
  })

  electronApp.setAppUserModelId('studio.lesignobles.atelier')
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

  // La base vit dans le dossier de données de l'app, pas dans le dépôt.
  process.env['ATELIER_BASE'] = join(app.getPath('userData'), 'atelier.db')
  draft.init(app.getPath('userData'))

  // Les questions et les témoins d'activité du lancement précédent sont
  // forcément morts : leurs hooks étaient des processus fils de sessions qui ne
  // sont plus là. Les garder affichait des questions que personne n'écoutait.
  draft.sweepAsks()

  // Les tickets d'avant portaient leur contenu dans des fichiers Markdown. On le
  // rapatrie une fois, au lancement : la migration du schéma ne pouvait pas le
  // faire, elle tourne avant que le dossier des brouillons soit connu. Un ticket
  // dont le corps est déjà en base n'est pas touché.
  // Ce que l'atelier gardait en copie sur le disque entre en base, une fois.
  verserLesCopies(draft.folderOf(''), (id) => ficheDe(localTicket(id)))

  for (const t of localTickets()) {
    if (t.body.trim() !== '') continue
    const corps = draft.read(t.id)
    if (corps.trim() !== '') writeBody(t.id, corps, t.title)
  }

  // Le relevé est lu à la demande : la vérité est sur le disque, la base n'en
  // garde que l'historique.
  // Ce que l'utilisateur a déclaré, relu sur le disque à chaque appel.
  ipcMain.handle('projects:list', () =>
    declaredProjects()
      .map((d) => read(d.path))
      .filter((p) => p !== null),
  )

  // Le réservoir : les dépôts trouvables, moins ceux déjà déclarés.
  ipcMain.handle('projects:candidates', () => {
    const pris = new Set(declaredProjects().map((d) => d.path))
    return candidates(roots()).filter((c) => !pris.has(c.path))
  })

  ipcMain.handle('projects:add', (_e, path: string, slug: string, name: string) => {
    declareProject(path, slug, name)
    return read(path)
  })

  ipcMain.handle('projects:remove', (_e, path: string) => {
    forgetProject(path)
  })

  ipcMain.handle('settingsFile:roots', () => roots())
  ipcMain.handle('settingsFile:setRoots', (_e, list: string[]) => {
    setSetting('roots', JSON.stringify(list.filter(Boolean)))
    return roots()
  })
  ipcMain.handle('settingsFile:skills', () => installedSkills())
  ipcMain.handle('settingsFile:worktrees', () => ({
    value: setting('worktrees', ''),
    effectif: racineWorktrees(),
  }))
  ipcMain.handle('settingsFile:greffe', () => setting('graft', ''))
  ipcMain.handle('settingsFile:setGreffe', (_e, v: string) => setSetting('graft', v.trim()))
  ipcMain.handle('settingsFile:setWorktrees', (_e, v: string) => {
    setSetting('worktrees', v.trim())
    return racineWorktrees()
  })

  // ── Le draft d'un ticket, et la session qui l'écrit ────────────────────
  const watchers = new Map<string, { close: () => void }>()

  ipcMain.handle('draft:open', (e, id: string) => {
    draft.create(id)
    watchers.get(id)?.close()
    // Le dossier porte le ticket, les questions et les témoins : une seule
    // surveillance, et l'écran reçoit tout ce qui a pu changer.
    const w = draft.watch(id, () => {
      // La fenêtre peut être partie entre deux battements du surveillant : à
      // l'extinction, le minuteur tire encore et Electron lève « Render frame
      // was disposed ». On vérifie plutôt que de laisser une trace d'erreur à
      // chaque fermeture.
      if (e.sender.isDestroyed()) return
      e.sender.send('draft:change', id, { asks: questionsDe(id) })
    })
    if (w) watchers.set(id, w)
    return {
      path: draft.pathOf(id),
      asks: questionsDe(id),
    }
  })

  /**
   * Le contenu d'un ticket, son état de gestion, et ce que son workflow a écrit.
   *
   * Il vient de la BASE : l'agent l'écrit par le serveur MCP, pas en posant des
   * fichiers. L'écran le relit régulièrement — une écriture en base ne fait pas
   * frémir un surveillant de dossier.
   */
  ipcMain.handle('ticket:contenu', (_e, id: string) => {
    const t = localTicket(id)
    const ajouts = amendments(id)
    return {
      // Mis au propre ou non. Ça vient de la base et PAS de l'écran : c'est le
      // serveur MCP qui le pose quand la mise au propre appelle phase_done.
      // Toute autre valeur qu'un vieux ticket porterait vaut « prêt ».
      phase: (t?.phase === 'raw' ? 'raw' : 'ready') as TicketPhase,
      // Le type peut changer en route : la mise au propre le corrige d'après
      // la demande, et on peut le changer à la main.
      type: (t?.type === 'bug' ? 'bug' : 'feature') as TicketType,
      // La colonne du tableau, pour les métadonnées du ticket.
      gestion: t ? gestionDe(t, new Set(terminal.alive())) : null,
      // Les pages qu'une session a mises à l'écran. Elles arrivent par le même
      // sondage que le ticket : un onglet apparaît sans rien d'autre à brancher.
      apercus: apercus(id),
      body: t?.body ?? '',
      // Les découvertes notées du temps des phases de l'atelier, rendues sous
      // le ticket. Plus rien n'en écrit ; celles d'avant restent lisibles.
      decouvertes: ajouts.map((a) => ({ phase: a.phase, texte: a.text, quand: a.written_at })),
      // Ce que le workflow a écrit dans le dossier de travail : son plan, son
      // journal (ou la copie qu'on en garde), et où il en est.
      workflow: t ? lectureDe(t) : null,
      // La PR, une fois ouverte : le ticket est livré. Son état est relu sur
      // GitHub en tâche de fond, au plus une fois par minute.
      pr: prDe(t),
    }
  })

  const prDe = (t: TicketRow | null): { numero: number; url: string; etat: EtatPR | '' } | null => {
    if (!t?.pr || !t.pr_url) return null
    relireEtatPR(t)
    return { numero: t.pr, url: t.pr_url, etat: (t.pr_state ?? '') as EtatPR | '' }
  }

  // Répondre à une question posée par l'agent : le hook attend ce fichier.
  ipcMain.handle('ask:reply', (_e, id: string, qid: string, answer: string) =>
    draft.replyAsk(id, qid, answer),
  )

  ipcMain.handle('draft:image', (_e, id: string, nom: string, data: Uint8Array) =>
    draft.attachImage(id, nom, data),
  )

  // Y a-t-il une conversation à reprendre, ou faut-il en ouvrir une neuve ?
  ipcMain.handle('session:canResume', (_e, s: string) => transcript.transcriptExists(s))
  ipcMain.handle('draft:newId', () => draft.newId())
  ipcMain.handle('ticket:put', (_e, t: TicketInput) => putTicket(t))
  ipcMain.handle(
    'ticket:touch',
    async (_e, id: string, title: string, done: number, total: number) => {
      touchTicket(id, title, done, total)
      /* La branche prend le VRAI titre dès qu'il existe.
         Le worktree naît avec le ticket, donc avant que la mise au propre ait
         écrit quoi que ce soit : sa branche portait la première ligne de la
         demande brute — « feat/fait-ce-ticket-… ». Elle naît maintenant sous un
         nom ouvertement provisoire, et c'est ce préfixe qui dit, une fois et
         une seule, qu'il reste à la renommer. */
      const t = localTicket(id)
      if (!t?.branch.startsWith('ticket/') || title.trim() === '') return
      const voulu = repo.branchName(t.type, title, id)
      if (await repo.renameBranch(t.project, t.branch, voulu)) {
        setTicketWorktree(id, t.worktree, voulu)
      }
    },
  )
  // La liste se relit toutes les 1,5 s : c'est là que l'état des PR à livrer
  // et de leur CI se rafraîchit (au plus une fois par minute et par ticket),
  // pas seulement quand on ouvre un ticket.
  ipcMain.handle('ticket:list', () => {
    const l = localTickets()
    for (const t of l) if (t.pr != null) relireEtatPR(t)
    return l
  })
  /** Ce que le worktree d'un ticket porte et qui n'est pas commité. */
  ipcMain.handle('ticket:sale', async (_e, id: string) => {
    const t = localTicket(id)
    if (!t?.worktree) return { combien: 0, fichiers: [], branche: '', seule: false, ailleurs: [] }
    const [sale, br] = await Promise.all([
      repo.worktreeSale(t.worktree),
      repo.brancheEtat(t.project, t.branch),
    ])
    return { ...sale, branche: t.branch, ...br }
  })

  ipcMain.handle(
    'ticket:delete',
    async (_e, id: string, force = false, leWorktree = true, laBranche = false) => {
    // Le dossier du brouillon part avec : sans ça, treize dossiers orphelins
    // s'accumulent pour trois tickets.
    watchers.get(id)?.close()
    watchers.delete(id)
    for (const key of terminal.states().map((x) => x.id))
      if (termTicket(key) === id) finirSession(key)
    // Et le worktree aussi. Depuis qu'il naît AVEC le ticket, une idée jetée en
    // vitesse laisserait une copie du dépôt derrière elle. Git le refuse s'il
    // porte du travail non commité, et c'est tant mieux : on préfère un dossier
    // de trop à un travail perdu.
    const t = localTicket(id)
    if (t?.worktree && leWorktree) {
      const r = await repo.removeWorktree(t.project, t.worktree, force)
      // Un worktree qui refuse de partir ARRÊTE la suppression. Effacer le
      // ticket en laissant son dossier derrière, c'est perdre le seul lien qui
      // permettait de le retrouver.
      if (!r.ok) return { ok: false, raison: r.raison }
      // La branche APRÈS le worktree : git refuse de supprimer une branche
      // qu'un worktree occupe encore.
      if (laBranche && t.branch) await repo.removeBranch(t.project, t.branch)
    }
    draft.remove(id)
    deleteTicket(id)
    return { ok: true, raison: '' }
  },
  )

  // ── L'état d'un dépôt, pour vérifier ce que l'agent raconte ───────────────
  ipcMain.handle('repo:state', (_e, cwd: string) => repo.state(cwd))
  ipcMain.handle('repo:branche', (_e, cwd: string) => repo.branche(cwd))
  ipcMain.handle('repo:diffBranche', (_e, cwd: string) => repo.diffBranche(cwd))
  ipcMain.handle('repo:diffFichier', (_e, cwd: string, chemin: string, depuis: 'branche' | 'travail') =>
    repo.diffFichier(cwd, chemin, depuis),
  )

  /**
   * Le worktree d'un ticket, créé au premier besoin.
   *
   * On le pose ici et pas dans l'écran : c'est une opération sur le disque, elle
   * doit survivre à la fermeture de la fenêtre et être racontable en cas d'échec.
   */
  /** Le dossier isolé d'un ticket. Idempotent : il rend celui qui existe déjà. */
  const faireWorktree = async (
    id: string,
  ): Promise<{ ok: boolean; path?: string; branch?: string; raison?: string; greffe?: unknown }> => {
    const t = localTicket(id)
    if (!t) return { ok: false, raison: 'Ticket introuvable.' }
    if (t.worktree) return { ok: true, path: t.worktree, branch: t.branch }

    /* Tant que la mise au propre n'a pas écrit le vrai titre, le nom est
       OUVERTEMENT provisoire. Il l'était déjà en pratique — il reprenait la
       première ligne de la demande brute —, mais rien ne le disait, donc rien
       ne pouvait le corriger. « ticket/ » est la marque qui déclenche le
       renommage dès que le titre existe. */
    const branch = t.title.trim() === '' ? `ticket/${t.id}` : repo.branchName(t.type, t.title, t.id)
    const path = join(racineWorktrees(), slugDossier(t.slug), t.id)
    try {
      await repo.worktree(t.project, path, branch)
      // Ce que git ne donne pas : les variables d'environnement et les
      // dépendances. Sans elles, l'agent hérite d'un dossier qui ne compile pas.
      const greffe = await repo.graft(
        t.project,
        path,
        setting('graft', '')
          .split(/[\n,]/)
          .map((x) => x.trim())
          .filter(Boolean),
      )
      setTicketWorktree(id, path, branch)
      return { ok: true, path, branch, greffe }
    } catch (e) {
      return { ok: false, raison: e instanceof Error ? e.message : String(e) }
    }
  }
  ipcMain.handle('ticket:worktree', (_e, id: string) => faireWorktree(id))
  ipcMain.handle('repo:tree', (_e, cwd: string, sub: string) => repo.tree(cwd, sub))

  // ── Les serveurs MCP d'un dépôt ───────────────────────────────────────────
  ipcMain.handle('mcp:read', (_e, repo: string) => mcp.read(repo))
  ipcMain.handle('mcp:preview', (_e, servers) => mcp.preview(servers))
  ipcMain.handle('mcp:write', (_e, repo: string, servers) => mcp.write(repo, servers))

  // ── Le vrai terminal, avec la TUI complète ────────────────────────────────
  /**
   * Ce qui distingue les deux sessions d'un ticket : leur rôle, leur consigne
   * de départ, leur droit d'écrire dans le dépôt, et les plugins qu'elles
   * chargent. Tout le reste — terminal, hooks, questions, reprise — est la même
   * mécanique.
   *
   * La mise au propre lit la demande et écrit le ticket par le serveur MCP ; le
   * workflow va du brainstorming au code dans le même fil, donc il écrit et
   * lance des commandes.
   */
  /** Les garde-fous de la fiche du projet d'un ticket ; vide si elle n'en a pas. */
  const gardeFousDe = (id: string): string => {
    const projet = localTicket(id)?.project
    return (projet && demos.ficheProjet(projet)?.guardrails) || ''
  }

  const profilDe = (
    id: string,
    phase: SessionPhase,
    d: { type: TicketType },
  ): { role: string; kickoff: string | null; ecrit: boolean; plugins: string[]; outils: string } => {
    const plugin = pluginDir()
    if (phase === DEMO) {
      // Une session neuve, qui n'a pas vu le code s'écrire. Elle lance, elle
      // regarde, elle rapporte : Bash pour piloter l'appareil et prendre ses
      // captures, mais ni Write ni Edit, et la règle de refus garde le dépôt.
      const enCours = demos.demosActives().find((x) => x.ticket === id && x.state === 'running')
      mkdirSync(join(draft.folderOf(id), 'demo'), { recursive: true })
      return {
        role: demos.consigneDemo(),
        kickoff: demos.kickoffDemo({
          tentative: enCours?.attempt ?? 1,
          captures: join(draft.folderOf(id), 'demo'),
        }),
        ecrit: false,
        plugins: plugin ? [plugin] : [],
        outils: 'Read,Grep,Glob,Bash,Skill,AskUserQuestion',
      }
    }
    if (phase === WORKFLOW) {
      const f = ficheDe(localTicket(id))
      if (!f || !plugin) throw new Error('Aucune fiche de workflow lisible dans fiches/.')
      return {
        role: consigneDeSession(f, gardeFousDe(id)),
        // La demande en réserve s'ajoute plus bas, comme pour la mise au propre.
        // Le type en base, pas celui de l'écran : la mise au propre a pu le corriger.
        kickoff: kickoffDeFiche(f, localTicket(id)?.type ?? d.type),
        ecrit: true,
        plugins: [plugin, join(plugin, f.source)],
        outils: 'Read,Grep,Glob,Write,Edit,Bash,Agent,Skill,AskUserQuestion',
      }
    }
    return {
      role: roleMiseAuPropre(localTicket(id)?.type ?? d.type),
      kickoff: KICKOFF_MISE_AU_PROPRE,
      ecrit: false,
      plugins: plugin ? [plugin] : [],
      outils: 'Read,Grep,Glob,Write,Edit,Agent,Skill,AskUserQuestion',
    }
  }

  /**
   * Les mises au propre à fermer d'elles-mêmes une fois finies : celles qu'on a
   * ouvertes sur un ticket encore brut. Une mise au propre rouverte à la main
   * sur un ticket déjà prêt n'y est pas — on l'a rouverte pour la lire.
   */
  const fermerQuandPret = new Set<string>()

  /**
   * Ouvrir une session. Nommée plutôt qu'anonyme parce que l'atelier l'appelle
   * aussi lui-même : la mise au propre d'un ticket neuf part sans que personne
   * clique, et le workflow part du bouton qui le lance.
   */
  const ouvrirTerminal = async (
      envoi: Envoi,
      key: string,
      d: {
        cwd: string
        slug: string
        type: TicketType
        cols: number
        rows: number
        session?: string
        /** la demande tapée par l'humain, envoyée telle quelle au démarrage */
        demande?: string
        /** une session NEUVE, même s'il y en a déjà une de cette sorte (la démo, à chaque tentative) */
        neuve?: boolean
      },
    ): Promise<{ session: string; consigne: string; worktree: string; branch: string }> => {
      // La clé porte la session ; le ticket et la session s'en déduisent, et
      // l'une n'ouvre jamais le terminal de l'autre.
      const id = termTicket(key)
      const phase = termPhase(key)

      // Un terminal libre : le shell de la machine, dans le dossier du ticket.
      // Aucune session de Claude — donc aucun rôle, aucune ligne en base, rien à
      // reprendre. C'est un terminal, pas un agent.
      if (isShell(key)) {
        const ou = localTicket(id)?.worktree || d.cwd
        terminal.open(
          key,
          {
            cwd: ou,
            command: process.env['SHELL'] || '/bin/zsh',
            args: ['-l'],
            cols: d.cols,
            rows: d.rows,
          },
          (text) => envoi('term:onData', key, text),
          (code) => envoi('term:onExit', key, code),
        )
        return { session: '', consigne: '', worktree: '', branch: '' }
      }

      // Le rôle passe par le prompt système : il agit sans s'afficher comme un
      // message. Vérifié en interactif, le drapeau n'est pas réservé à --print.
      const profil = profilDe(id, phase, d)
      const role = profil.role

      // CETTE session, et aucune autre. Pas de repli sur la colonne `session`
      // du ticket : elle garde la DERNIÈRE session, donc reprendre dessus ferait
      // continuer la mise au propre à la place du workflow — avec son rôle
      // d'origine, puisqu'un rôle enregistré ne change pas.
      // Déjà en route : on ne respawn pas, et surtout on ne retape pas la
      // consigne. `terminal.open` tue le processus existant avant d'en créer un
      // autre — rouvrir, c'était donc couper une session au travail.
      if (terminal.alive().includes(key)) {
        const deja = sessionFor(id, phase)
        const t = localTicket(id)
        return {
          session: deja?.id ?? '',
          consigne: '',
          worktree: t?.worktree ?? '',
          branch: t?.branch ?? '',
        }
      }

      // LE WORKTREE NAÎT pour le workflow, pas pour la mise au propre : lui
      // fabriquer une copie du dépôt à la création du ticket, c'était faire
      // payer à toute idée jetée en vitesse un dossier qu'elle n'ouvrirait
      // jamais.
      if (phase !== MISE_AU_PROPRE && !localTicket(id)?.worktree) await faireWorktree(id)

      // Qui a le droit d'écrire dans le dépôt : le workflow seulement, et
      // seulement parce qu'il tourne dans le worktree du ticket.
      const ecritDansLeDepot = profil.ecrit

      const own = d.neuve ? null : sessionFor(id, phase)
      const known = own?.id ?? null
      const session = known ?? randomUUID()

      // Une session REPRISE repart dans le dossier où elle a été enregistrée :
      // Claude les range par dossier de travail, et la normalisation commence
      // avant que le worktree existe. La reprendre ailleurs ne la retrouverait
      // pas. Une session neuve, elle, prend le worktree s'il est là.
      const atelierDuTicket = own?.cwd || localTicket(id)?.worktree || d.cwd

      // La colonne du ticket garde la session de son travail, pas celle de sa démo.
      if (phase !== DEMO) setTicketSession(id, session)
      openSession(session, id, phase, atelierDuTicket)
      if (phase === MISE_AU_PROPRE && localTicket(id)?.phase === 'raw') fermerQuandPret.add(key)

      // Electron redémarre, le pseudo-terminal meurt avec lui — mais la session
      // de Claude, elle, est sur le disque. Si sa transcription existe, on la
      // REPREND au lieu d'en ouvrir une seconde à côté. Le prompt système n'est
      // pas rejoué (`systemPrompt.snapshot`), ce qui tombe bien : c'est le même
      // rôle, enregistré au premier lancement.
      const reprise = known !== null && transcript.transcriptExists(known)

      // Une session neuve s'ouvre avec sa consigne DÉJÀ ÉCRITE dans le prompt.
      // Elle ne part pas toute seule : on la valide, on la modifie, ou on tape
      // autre chose. À la reprise, rien : elle a déjà eu la sienne.
      // Une session neuve reçoit sa consigne ; une session REPRISE
      // qui attendait une réponse reçoit de quoi reprendre le fil. Les deux sont
      // posées dans le prompt, pas envoyées.
      // Une demande posée « pour plus tard » part avec la première session, et
      // seulement elle : prendreDemande la consomme.
      const enAttente = reprise || phase === DEMO ? '' : prendreDemande(id)
      const kickoff = reprise
        ? draft.prendreRelance(id, session)
        : profil.kickoff

      // Ce qu'on lui dit en démarrant : sa consigne, la demande en
      // réserve, ou les deux. L'une sans l'autre donnait soit un agent qui
      // reçoit un texte brut sans savoir quoi en faire, soit une consigne qui
      // ne porte sur rien.
      const consigneAuDepart =
        enAttente && kickoff ? `${kickoff}\n\n${enAttente}` : enAttente || kickoff || ''

      // Une session travaille dans le worktree du ticket dès qu'il existe : c'est
      // tout l'objet du worktree, que l'agent ne voie QUE ce ticket. Tant qu'il
      // n'y en a pas — la mise au propre — elle part du dépôt tel quel.
      terminal.open(
        key,
        {
          cwd: atelierDuTicket,
          command: 'claude',
          args: [
            // L'identifiant est imposé, pas deviné : il ouvre `claude --resume`
            // et nomme la transcription sur le disque.
            ...(reprise ? ['--resume', session] : ['--session-id', session]),
            '--append-system-prompt', role,
            // Agent : une recherche large part en sous-agent, pour que la
            // fenêtre de la session ne se remplisse pas de ce qu'elle aura lu en
            // vain. Elle doit survivre à tout un entretien. Le dépôt reste
            // protégé : la règle de refus des réglages vaut pour les sous-agents.
            // AskUserQuestion : c'est par cet outil que les questions passent, et
            // un hook les détourne vers l'interface avant qu'elles n'atteignent
            // le terminal.
            // Le workflow a besoin de Bash : il lance les tests et commite. La
            // mise au propre ne l'a pas — elle n'a rien à exécuter, et le shell
            // est le seul outil qui contourne la règle de refus d'écriture.
            '--allowedTools',
            profil.outils,
            '--add-dir', draft.folderOf(id),
            '--settings', draft.settingsFile(id, ecritDansLeDepot, phase === DEMO ? DEMO : ''),
            // La source de confiance est le dépôt, pas la machine. « Only use
            // MCP servers from --mcp-config, ignoring all other MCP
            // configurations » : un projet obtient ce qu'il déclare, et rien
            // d'autre. Mesuré le 2026-10-07 : avec les réglages du projet
            // seuls, le prompt système passe de 31 131 à 16 542 jetons, et le
            // tour de 0,22 $ à 0,04 $.
            '--mcp-config',
            draft.mcpConfig(id, atelierDuTicket, {
              phase,
              session,
              serveur: mcpServerPath(),
              base: process.env['ATELIER_BASE'] ?? '',
            }),
            '--strict-mcp-config',
            '--setting-sources', 'project',
            // Nos skills, chargées explicitement : les réglages du projet ne les
            // voient pas, et on ne réouvre pas la machine entière pour elles.
            // Et le workflow, s'il y en a un : sa copie figée est un plugin.
            ...profil.plugins.flatMap((p) => ['--plugin-dir', p]),
            // Aucune demande de permission ne vient couper l'échange ; la règle
            // de refus des réglages protège quand même le dépôt.
            '--dangerously-skip-permissions',
            /* LA CONSIGNE EN ARGUMENT, et non tapée dans la boîte de saisie.
               On la tapait : il fallait deviner QUAND la TUI était prête, et
               c'était un pari — trop tôt le texte tombe dans le vide, trop tard
               on regarde un écran mort. En argument, Claude Code la reçoit avant
               même d'afficher quoi que ce soit, et la session démarre dessus.
               Elle va EN DERNIER : `--allowedTools` est variadique et avalerait
               un argument qui la suivrait. Vérifié sur la ligne réelle. */
            ...(consigneAuDepart ? [consigneAuDepart] : []),
          ],
          cols: d.cols,
          rows: d.rows,
          // Une question en cartes doit BLOQUER la session jusqu'à la réponse :
          // voir ENV_DES_SESSIONS. Vaut pour la mise au propre, le workflow et la démo.
          env: draft.ENV_DES_SESSIONS,
        },
        (text) => envoi('term:onData', key, text),
        (code) => {
          // La session s'est arrêtée — qu'on l'ait tuée, qu'elle ait fini, ou
          // qu'on ait fait ctrl-C dans le terminal. La base doit le savoir : une
          // ligne ouverte sur un processus mort fait croire à un travail en
          // cours, et c'est ce qui donnait l'impression que l'atelier ne voyait
          // rien.
          closeSession(session)
          // Ce que le workflow a écrit en dernier, par Bash compris, entre en
          // base avant que plus rien ne le surveille.
          if (phase === WORKFLOW) finirCapture(id)
          // Le témoin d'activité et les questions en attente survivraient à une
          // session tuée en plein travail. Une question dont l'agent est mort
          // n'attend plus personne.
          draft.clearBusy(id, session)
          draft.clearAsks(id, session)
          envoi('term:onExit', key, code)
        },
      )
      if (phase === WORKFLOW) surveillerCapture(id)
      // La consigne est rendue à l'ÉCRAN, qui la tapera lui-même une fois son
      // terminal attaché. Écrite ici, elle partait avant que la TUI ait fini de
      // négocier avec le terminal — et atterrissait sous la boîte de saisie au
      // lieu d'y entrer. L'écran, lui, sait quand il est prêt, et passe par le
      // même canal que les frappes.
      // Plus rien à taper : la consigne est partie avec la commande. On rend
      // une chaîne vide pour que l'écran n'écrive rien par-dessus — et le
      // worktree, qui vient peut-être de naître ici.
      const apres = localTicket(id)
      return {
        session,
        consigne: '',
        worktree: apres?.worktree ?? '',
        branch: apres?.branch ?? '',
      }
  }
  ipcMain.handle('term:open', (e, key: string, d) => {
    // Une livraison ne se lance jamais depuis un terminal : « Mettre en prod »
    // la lance. L'écran s'y rebranche seulement.
    const liv = idDeCle(key)
    if (liv !== null) {
      const l = livraisons.livraison(liv)
      return { session: l?.session ?? '', consigne: '', worktree: l?.worktree ?? '', branch: '' }
    }
    // La démo ne s'ouvre jamais depuis l'écran : c'est la file qui la lance, une
    // à la fois. Un onglet monté sur une démo finie la relirait, il ne la
    // relance pas.
    if (termPhase(key) === DEMO && !terminal.alive().includes(key)) {
      const t = localTicket(termTicket(key))
      return {
        session: sessionFor(termTicket(key), DEMO)?.id ?? '',
        consigne: '',
        worktree: t?.worktree ?? '',
        branch: t?.branch ?? '',
      }
    }
    return ouvrirTerminal(versLEcran(e), key, d)
  })

  // Se rebrancher sur une session qui a continué sans écran.
  ipcMain.handle('term:attach', (e, id: string) =>
    terminal.attach(
      id,
      (text) => e.sender.send('term:onData', id, text),
      (code) => e.sender.send('term:onExit', id, code),
    ),
  )
  ipcMain.handle('term:detach', (_e, id: string) => terminal.detach(id))
  ipcMain.handle('term:alive', () => terminal.alive())
  /**
   * L'état réel de chaque terminal : son processus vit-il, et la SESSION
   * qu'il affiche est-elle en train de répondre ?
   *
   * « Travaille » vient des hooks de Claude Code, pas du flux du terminal : le
   * flux bouge aussi quand on tape, et quand la TUI se redessine. Le témoin est
   * posé par `UserPromptSubmit` et retiré par `Stop`.
   */
  ipcMain.handle('term:states', () => {
    const vivants = new Set(terminal.alive())
    const occupes = new Map<string, Set<string>>()
    return [...new Set([...vivants, ...terminal.states().map((s) => s.id)])].map((key) => {
      const ticket = termTicket(key)
      if (!occupes.has(ticket)) occupes.set(ticket, occupees(ticket))
      const own = sessionFor(ticket, termPhase(key))
      return {
        id: key,
        alive: vivants.has(key),
        busy: vivants.has(key) && own !== null && occupes.get(ticket)!.has(own.id),
      }
    })
  })

  ipcMain.on('term:write', (_e, id: string, text: string) => terminal.write(id, text))
  ipcMain.on('term:send', (_e, id: string, text: string) => terminal.envoyer(id, text))
  ipcMain.on('term:interrupt', (_e, id: string) => terminal.interrompre(id))
  ipcMain.on('term:resize', (_e, id: string, c: number, l: number) =>
    terminal.resize(id, c, l),
  )
  ipcMain.handle('term:close', (_e, key: string) => finirSession(key))
  // Les tickets dont une session attend une réponse. Une question bloque un
  // agent : elle doit se voir d'où qu'on soit, pas seulement quand l'écran de
  // son ticket est ouvert.
  ipcMain.handle('tickets:enAttente', () =>
    localTickets()
      .filter((t) => questionsDe(t.id).length > 0)
      .map((t) => t.id),
  )

  /**
   * Fermer d'elle-même une mise au propre finie.
   *
   * Elle appelle phase_done, puis finit son tour. On attend que son hook `Stop`
   * ait retiré le témoin « occupé » avant de la fermer : couper une session en
   * plein tour, c'est ce qui laissait son témoin derrière elle. Fait ici et non
   * dans l'écran, parce qu'un ticket neuf se met au propre écran fermé.
   */
  setInterval(() => {
    const vivants = new Set(terminal.alive())
    for (const key of fermerQuandPret) {
      if (!vivants.has(key)) {
        fermerQuandPret.delete(key)
        continue
      }
      const id = termTicket(key)
      if ((localTicket(id)?.phase ?? 'brut') === 'brut') continue
      const s = sessionFor(id, MISE_AU_PROPRE)
      if (s && occupees(id).has(s.id)) continue
      fermerQuandPret.delete(key)
      finirSession(key)
    }
  }, 1500)

  /**
   * Démarrer la mise au propre d'un ticket SANS ÉCRAN.
   *
   * D'habitude c'est le terminal monté qui ouvre la session. Mais la mise au
   * propre ne montre pas son terminal : on regarde le ticket se remplir, pas la
   * console. Sans écran, personne n'ouvrait la session.
   *
   * On ne rend pas la main en attendant : la boîte de création se ferme tout de
   * suite, et le ticket se nettoie sous les yeux de l'utilisateur.
   */
  ipcMain.handle('miseAuPropre:lancer', async (e, id: string) => {
    const t = localTicket(id)
    if (!t) return
    await ouvrirTerminal(versLEcran(e), termKey(id, MISE_AU_PROPRE), {
      cwd: t.worktree || t.project,
      slug: t.slug,
      type: t.type,
      // Une taille de départ raisonnable : l'écran la corrigera s'il se branche.
      cols: 120,
      rows: 32,
    })
  })

  /**
   * Lancer le workflow d'un ticket : UNE session, dans son dossier de travail,
   * qui enchaîne les skills de la fiche (décision 011).
   *
   * Avant d'ouvrir la session, on retient la fiche sur le ticket, on s'assure
   * que le dossier de travail existe, et on exclut de git les documents du
   * workflow — localement, pour tout le dépôt : le dépôt du client ne reçoit que
   * du code (décision 013).
   */
  ipcMain.handle('ticket:lancer', async (e, id: string) => {
    const t = localTicket(id)
    if (!t) return { ok: false, raison: 'Ticket introuvable.' }
    const f = ficheDe(t)
    if (!f) return { ok: false, raison: 'Aucune fiche de workflow lisible dans fiches/.' }
    setTicketWorkflow(id, f.nom)
    const w = await faireWorktree(id)
    if (!w.ok || !w.path)
      return { ok: false, raison: w.raison ?? "Le dossier de travail n'a pas pu être créé." }
    try {
      await repo.exclureLocalement(w.path, f.exclure)
    } catch (err) {
      // Pas bloquant : la consigne interdit aussi de les committer.
      console.log('[atelier] exclusion locale impossible :', String(err))
    }
    await ouvrirTerminal(versLEcran(e), termKey(id, WORKFLOW), {
      cwd: w.path,
      slug: t.slug,
      type: t.type,
      cols: 120,
      rows: 32,
    })
    return { ok: true, raison: '' }
  })

  // ── La démo (décision 015) ───────────────────────────────────────────────

  /**
   * Démarrer une démo de la file : une session NEUVE, dans le dossier de
   * travail du ticket. Ce qui empêche de la lancer la bloque, en le disant :
   * une démo qui ne part pas sans raison écrite, personne ne la relance.
   */
  const demarrerDemo = async (d: DemoRow): Promise<void> => {
    const t = localTicket(d.ticket)
    if (!t) return demos.clore(d.id, 'cancelled', 'Le ticket a disparu.')
    if (!t.worktree) return demos.clore(d.id, 'blocked', "Le ticket n'a pas de dossier de travail.")
    demos.demarrer(d.id)
    try {
      const r = await ouvrirTerminal(aToutes, termKey(d.ticket, DEMO), {
        cwd: t.worktree,
        slug: t.slug,
        type: t.type,
        cols: 120,
        rows: 32,
        neuve: true,
      })
      demos.lierSession(d.id, r.session)
    } catch (e) {
      demos.clore(d.id, 'blocked', `La session de démo n'a pas démarré : ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  /**
   * Renvoyer l'échec d'une démo au workflow, une fois. Sa session reprend avec
   * un message qui dit l'étape, l'attendu, ce qui a été vu et la capture. Le
   * workflow corrige ; quand il a fini, la démo repart en file.
   */
  const retourAuCode = async (d: DemoRow): Promise<void> => {
    const t = localTicket(d.ticket)
    const s = sessionFor(d.ticket, WORKFLOW)
    if (!t || !s) return
    const message = messageDeRetour(d.attempt, demos.etapesDe(d.id))
    const key = termKey(d.ticket, WORKFLOW)
    demos.poserRetour(d.id, 'envoye')
    if (terminal.alive().includes(key)) {
      terminal.envoyer(key, message)
      return
    }
    // Terminal mort : la session reprend, et le message l'attend comme une
    // consigne de relance.
    draft.poserRelance(d.ticket, s.id, message)
    try {
      await ouvrirTerminal(aToutes, key, { cwd: t.worktree, slug: t.slug, type: t.type, cols: 120, rows: 32 })
    } catch (e) {
      console.log('[atelier] retour au code impossible :', e instanceof Error ? e.message : String(e))
    }
  }

  /** Le passage de la file en cours : un seul à la fois, la file avance par à-coups. */
  let fileOccupee = false

  /**
   * La file des démos, relue toutes les secondes et demie dans le processus
   * principal, écran ouvert ou non :
   *  1. un workflow qui a repris après un retour au code est noté ;
   *  2. un ticket dont le code est fini entre en file ;
   *  3. la démo en cours est close quand toutes ses étapes sont rapportées (et
   *     son tour fini), ou bloquée si sa session est morte avant ;
   *  4. sinon, la suivante démarre.
   */
  const avancerLaFile = async (): Promise<void> => {
    const vivants = new Set(terminal.alive())
    for (const t of localTickets()) {
      if (!t.workflow) continue
      const s = sessionFor(t.id, WORKFLOW)
      if (!s) continue
      const derniere = demos.demosDe(t.id).at(-1) ?? null
      if (derniere?.state === 'failed' && derniere.feedback === 'envoye' && occupees(t.id).has(s.id))
        demos.poserRetour(derniere.id, 'repris')
      const g = gestionDe(t, vivants)
      if (g.demo?.etat !== 'a_venir') continue
      const n = aMettreEnFile({ eligible: true, workflowFini: true, derniere: demos.demosDe(t.id).at(-1) ?? null })
      if (n !== null) demos.mettreEnFile(t.id, n)
    }

    const enCours = demos.demosActives().find((d) => d.state === 'running')
    if (enCours) {
      const key = termKey(enCours.ticket, DEMO)
      const etapes = demos.etapesDe(enCours.id)
      const i = issueDeDemo(etapes)
      const sDemo = sessionFor(enCours.ticket, DEMO)
      if (i) {
        // Elle a tout rapporté ; on la laisse finir son tour avant de la fermer.
        if (vivants.has(key) && sDemo && occupees(enCours.ticket).has(sDemo.id)) return
        finirSession(key)
        demos.clore(enCours.id, i)
        const avant = demos.demosDe(enCours.ticket).filter((x) => x.id < enCours.id).at(-1)
        if (suiteDeDemo(i, (avant?.feedback ?? '') !== '') === 'retour_code')
          await retourAuCode({ ...enCours, state: i })
        return
      }
      // Morte avant la fin : on le dit, plutôt que d'attendre pour toujours.
      const depuis = Date.now() - Date.parse(enCours.started_at ?? '')
      if (!vivants.has(key) && depuis > 15_000) {
        if (sDemo) closeSession(sDemo.id)
        demos.clore(
          enCours.id,
          'blocked',
          "La session de démo s'est arrêtée avant d'avoir rapporté toutes ses étapes.",
        )
      }
      return
    }

    const p = prochaine(demos.demosActives())
    if (p) await demarrerDemo(p)
  }

  // ── La livraison (décisions de .scratch/livraison) ──────────────────────

  /**
   * Ranger une livraison dont la session s'est arrêtée : une livraison encore
   * « en cours » n'a pas fini, elle a échoué en route ; ses questions et son
   * témoin d'activité ne regardent plus personne ; son dossier se retire.
   */
  const rangerLivraison = (id: number, raisonSiEnCours: string): void => {
    const l = livraisons.livraison(id)
    if (!l) return
    if (l.state === 'running') livraisons.finirLivraison(id, 'failed', raisonSiEnCours)
    draft.clearBusy(DOSSIER_LIVRAISON(id), l.session)
    draft.clearAsks(DOSSIER_LIVRAISON(id), l.session)
    if (l.worktree) void repo.removeWorktree(l.project, l.worktree, true).catch(() => {})
  }

  /**
   * Lancer une livraison : une ligne en base, un dossier détaché sur la branche
   * principale à jour, et une session NEUVE qui suit la méthode de livraison et
   * le champ Livraison de la fiche. Une à la fois par projet ; le dossier du
   * projet n'est jamais touché.
   */
  const lancerLivraison = async (
    projet: string,
    tickets: string[],
  ): Promise<{ ok: boolean; raison: string; id?: number }> => {
    const p = declaredProjects().find((x) => x.path === projet)
    if (!p) return { ok: false, raison: 'Projet inconnu.' }
    const c = livraisons.creerLivraison(projet, tickets)
    if (!c.ok) return c
    const id = c.id
    const dossierId = DOSSIER_LIVRAISON(id)
    const key = CLE_LIVRAISON(id)
    try {
      const dossier = join(racineWorktrees(), slugDossier(p.slug), dossierId)
      await repo.worktreeDeLivraison(projet, dossier)
      draft.create(dossierId)
      const session = randomUUID()
      livraisons.lierSessionLivraison(id, session, dossier)
      const plugin = pluginDir()
      terminal.open(
        key,
        {
          cwd: dossier,
          command: 'claude',
          args: [
            '--session-id', session,
            '--append-system-prompt', livraisons.consigneLivraison(demos.ficheProjet(projet)?.guardrails ?? ''),
            // Bash : fusionner, taguer, suivre un déploiement. Pas d'Agent : la
            // livraison suit un process, elle n'explore pas.
            '--allowedTools', 'Read,Grep,Glob,Write,Edit,Bash,Skill,AskUserQuestion',
            '--add-dir', draft.folderOf(dossierId),
            '--settings', draft.settingsFile(dossierId, true, 'livraison'),
            // Les serveurs du dépôt (l'onglet Connexions : Codemagic…) et l'atelier.
            '--mcp-config',
            draft.mcpConfig(dossierId, dossier, {
              phase: 'livraison',
              session,
              serveur: mcpServerPath(),
              base: process.env['ATELIER_BASE'] ?? '',
            }),
            '--strict-mcp-config',
            '--setting-sources', 'project',
            ...(plugin ? ['--plugin-dir', plugin] : []),
            '--dangerously-skip-permissions',
            // En dernier : `--allowedTools` est variadique (voir ouvrirTerminal).
            livraisons.kickoffLivraison(id, p.name),
          ],
          cols: 120,
          rows: 32,
          env: draft.ENV_DES_SESSIONS,
        },
        (text) => aToutes('term:onData', key, text),
        (code) => {
          rangerLivraison(id, 'La session s’est arrêtée avant la fin.')
          aToutes('term:onExit', key, code)
        },
      )
      return { ok: true, raison: '', id }
    } catch (e) {
      const raison = `La livraison n'a pas démarré : ${e instanceof Error ? e.message : String(e)}`
      rangerLivraison(id, raison)
      return { ok: false, raison }
    }
  }

  ipcMain.handle('livraison:lancer', (_e, projet: string, tickets: string[]) => lancerLivraison(projet, tickets))

  /** Arrêter une livraison : elle est notée échouée, sa session coupée, son dossier retiré. */
  ipcMain.handle('livraison:arreter', (_e, id: number) => {
    livraisons.finirLivraison(id, 'failed', 'Arrêtée par toi.')
    terminal.close(CLE_LIVRAISON(id))
    rangerLivraison(id, 'Arrêtée par toi.')
  })

  /** Ce que la page Tickets doit savoir : les livraisons en cours, et les tickets déjà livrés. */
  ipcMain.handle('livraison:etat', () => ({
    enCours: livraisons.livraisonsEnCours().map((l) => ({
      ...l,
      nom: nomDeLivraison(l.created_at),
      tickets: livraisons.ticketsDeLaLivraison(l.id),
      attend: questionsDe(DOSSIER_LIVRAISON(l.id)).length > 0,
    })),
    livres: livraisons.ticketsLivres(),
  }))

  /** Une livraison, pour sa vue. */
  ipcMain.handle('livraison:lire', (_e, id: number) => {
    const l = livraisons.livraison(id)
    if (!l) return null
    return {
      ...l,
      nom: nomDeLivraison(l.created_at),
      tickets: livraisons.ticketsDeLaLivraison(id),
      vivante: terminal.alive().includes(CLE_LIVRAISON(id)),
    }
  })

  // Une livraison finie (par `livraison_finir`) se range quand l'agent a fini
  // son tour : sa session ne sert plus, son dossier non plus. Une livraison
  // « en cours » au démarrage a perdu sa session avec l'atelier d'avant.
  for (const l of livraisons.livraisonsEnCours())
    if (!terminal.alive().includes(CLE_LIVRAISON(l.id)))
      rangerLivraison(l.id, "L'atelier s'est arrêté pendant la livraison : vérifie ce qui est parti.")
  setInterval(() => {
    for (const cle of terminal.alive()) {
      const id = idDeCle(cle)
      if (id === null) continue
      const l = livraisons.livraison(id)
      if (!l || l.state === 'running') continue
      if (draft.busySessions(DOSSIER_LIVRAISON(id)).length > 0) continue
      terminal.close(cle)
      rangerLivraison(id, '')
      aToutes('term:onExit', cle, 0)
    }
  }, 1500)

  // Une démo « en cours » au démarrage a perdu sa session avec l'atelier
  // d'avant : elle repart en tête de file.
  demos.reprendreLesInterrompues()
  setInterval(() => {
    if (fileOccupee) return
    fileOccupee = true
    avancerLaFile()
      .catch((e) => console.log('[atelier] file des démos :', e instanceof Error ? e.message : String(e)))
      .finally(() => {
        fileOccupee = false
      })
  }, 1500)

  /** La démo d'un ticket, toutes tentatives, et son rang dans la file. */
  ipcMain.handle('demo:lire', (_e, ticket: string) => {
    const l = demos.demosDe(ticket)
    return {
      rang: rangDansLaFile(demos.demosActives(), ticket),
      tentatives: l
        .map((d) => {
          const etapes = demos.etapesDe(d.id)
          const ds = durees(d.planned_at, etapes)
          return {
            ...d,
            etapes: etapes.map((e, i) => ({ ...e, duree: ds[i] })),
          }
        })
        .reverse(),
    }
  })

  /** « Lancer la démo maintenant » : elle passe devant ; celle qui tourne n'est pas coupée. */
  ipcMain.handle('demo:lancer', (_e, ticket: string) => {
    const t = localTicket(ticket)
    if (!t?.worktree) return { ok: false, raison: "Le ticket n'a pas encore de dossier de travail." }
    return demos.passerDevant(ticket)
      ? { ok: true, raison: '' }
      : { ok: false, raison: 'La démo de ce ticket tourne déjà.' }
  })

  // ── La PR (décision 015) ─────────────────────────────────────────────────

  /** « BAS-1 » : le préfixe vient du nom du projet, comme à l'écran. */
  const identDe = (t: TicketRow): string => {
    const p = declaredProjects().find((x) => x.path === t.project)
    return identifiant(p?.name ?? t.project.split('/').pop() ?? '', t.number)
  }

  /**
   * L'aperçu de la PR d'un ticket : titre, corps, branche, base et leçon,
   * construits depuis ce que l'atelier a déjà — la demande, le dernier mot du
   * workflow (ou la spec), le journal, la démo, `git log`. Rien n'est envoyé.
   */
  ipcMain.handle('pr:apercu', async (_e, id: string) => {
    const t = localTicket(id)
    if (!t) return { ok: false as const, raison: 'Ticket introuvable.' }
    if (!t.worktree) return { ok: false as const, raison: "Le ticket n'a pas de dossier de travail." }
    const cwd = t.worktree
    const etat = await repo.state(cwd)
    const brancheCourante = etat?.branch || t.branch
    const base = await repo.defaultBranch(cwd)
    const diff = await repo.diffBranche(cwd)
    const commits = (diff?.commits ?? []).map((c) => ({ court: c.court, sujet: c.sujet }))
    const convention = detecterConvention(await repo.sujetsDeLaBase(cwd))

    const sWf = sessionFor(t.id, WORKFLOW)
    const resume = sWf ? transcript.dernierMessage(sWf.id) : null
    const sDemo = sessionFor(t.id, DEMO)
    const resumeDemo = sDemo ? transcript.dernierMessage(sDemo.id) : null
    const f = ficheDe(t)
    const motifSpec = f?.garder.find((g) => /spec/i.test(g))
    const spec = motifSpec ? (derniereVersion(t.id, motifSpec)?.content ?? null) : null
    const journal = lectureDe(t)?.journal?.texte ?? ''
    const passee = demos.demosDe(t.id).filter((d) => d.state === 'passed').at(-1)
    const etapes = passee
      ? demos.etapesDe(passee.id).map((e) => ({ n: e.n, action: e.action, attendu: e.expected, note: e.note }))
      : []
    const ident = identDe(t)
    return {
      ok: true as const,
      titre: titrePR({
        titre: t.title,
        type: t.type === 'bug' ? 'bug' : 'feature',
        convention,
        commitsBranche: commits.map((c) => c.sujet),
      }),
      corps: corpsPR({
        ident,
        demande: t.body,
        resume,
        spec,
        tests: extraireTests([resume ?? '', journal]),
        etapes,
        rulings: extraireRulings(journal),
        commits,
      }),
      branche: brancheCourante,
      base,
      commits: commits.length,
      // Ce qui traîne sans être commité n'ira pas dans la PR : on le dit.
      nonCommites: (etat?.changes ?? []).length,
      lecon: extraireLecon(resume ?? '') ?? extraireLecon(resumeDemo ?? ''),
      ident,
    }
  })

  /**
   * « Ouvrir la PR » : la leçon cochée part d'abord dans un commit, puis la
   * branche est poussée et la PR créée. Une PR qui existait déjà est retrouvée.
   */
  ipcMain.handle(
    'pr:ouvrir',
    async (_e, id: string, d: { titre: string; corps: string; lecon: string | null }) => {
      const t = localTicket(id)
      if (!t?.worktree) return { ok: false as const, erreur: "Le ticket n'a pas de dossier de travail.", lecon: false }
      const etat = await repo.state(t.worktree)
      const branche = etat?.branch || t.branch
      if (!branche || branche === 'HEAD')
        return { ok: false as const, erreur: 'Le dossier de travail n’est sur aucune branche.', lecon: false }
      const r = await ouvrirPR({
        cwd: t.worktree,
        branche,
        base: await repo.defaultBranch(t.worktree),
        titre: d.titre.trim(),
        corps: d.corps,
        lecon: d.lecon,
        ident: identDe(t),
      })
      if (r.ok) {
        setTicketPR(t.id, r.numero, r.url, r.etat)
        etatsLus.set(t.id, Date.now())
      }
      return r
    },
  )

  /**
   * L'état d'une PR et de sa CI se relisent sur GitHub, mais pas à chaque
   * sondage : au plus une fois par minute et par ticket, en tâche de fond. Une
   * PR fusionnée ne change plus.
   */
  const etatsLus = new Map<string, number>()
  const relireEtatPR = (t: TicketRow): void => {
    if (!t.pr_url || t.pr_state === 'MERGED') return
    const dernier = etatsLus.get(t.id) ?? 0
    if (Date.now() - dernier < 60_000) return
    etatsLus.set(t.id, Date.now())
    void lirePR(t.worktree, t.pr_url).then((r) => {
      if (r && (r.etat !== t.pr_state || r.ci !== (t.pr_ci ?? ''))) setEtatPR(t.id, r.etat, r.ci)
    })
  }

  // ── La fiche d'un projet (décision 012) ──────────────────────────────────
  ipcMain.handle('ficheProjet:lire', (_e, projet: string) => demos.ficheProjet(projet))
  ipcMain.handle('ficheProjet:ecrire', (_e, projet: string, f) => demos.ecrireFicheProjet(projet, f))
  // Qui a proposé chaque modification, dit comme on le lit : « Toi », « Démo de BAS-44 ».
  ipcMain.handle('ficheProjet:historique', (_e, projet: string) =>
    demos.historiqueFiche(projet).map((m) => {
      const t = m.ticket ? localTicket(m.ticket) : null
      const ident = t ? identDe(t) : ''
      const qui =
        m.source === 'main'
          ? 'Toi'
          : `${m.source === 'demo' ? 'Démo' : m.source === 'livraison' ? 'Livraison' : 'Session'}${ident ? ` de ${ident}` : ''}`
      return { ...m, qui }
    }),
  )
  ipcMain.handle('ficheProjet:revenir', (_e, id: number) => demos.revenirAvant(id))
  ipcMain.handle('projet:icone', (_e, projet: string) => icones.iconeProjet(projet))
  ipcMain.handle('projet:poserIcone', (_e, projet: string, octets: Uint8Array, type: string) => {
    try {
      icones.poserIcone(projet, octets, type)
      return { ok: true, raison: '' }
    } catch (e) {
      return { ok: false, raison: (e as Error).message }
    }
  })
  ipcMain.handle('projet:retirerIcone', (_e, projet: string) => icones.retirerIcone(projet))
  // Les fichiers Figma d'un projet, et l'écran Figma d'un ticket : l'onglet
  // Figma s'ouvre dessus, et l'agent le lit avec le ticket.
  ipcMain.handle('figma:projet', (_e, projet: string) => fichiersFigma(projet))
  ipcMain.handle('figma:ajouter', (_e, projet: string, nom: string, lien: string) => ajouterFigma(projet, nom, lien))
  ipcMain.handle('figma:retirer', (_e, id: number) => retirerFigma(id))
  ipcMain.handle('figma:ticket', (_e, id: string, lien: string) => lierFigmaTicket(id, lien))

  /** Les fiches de workflow du dépôt, par nom. */
  ipcMain.handle('fiches:noms', () => {
    const r = pluginDir()
    return r ? fiches(r).map((f) => f.nom) : []
  })

  /**
   * Le tableau : l'état de gestion et la progression de chaque ticket. Lu sur
   * des faits à chaque appel — la base, les terminaux vivants, les témoins des
   * hooks, les fichiers du workflow — et jamais stocké.
   */
  ipcMain.handle('tickets:tableau', () => {
    const vivants = new Set(terminal.alive())
    const tous = localTickets()
    for (const t of tous) relireEtatPR(t)
    return Object.fromEntries(tous.map((t) => [t.id, gestionDe(t, vivants)]))
  })

  ipcMain.handle('apercu:close', (_e, apercuId: number) => fermerApercu(apercuId))
  ipcMain.handle('apercu:open', (_e, id: string, url: string, titre: string) =>
    ouvrirApercu({ ticket: id, url, titre, phase: '' }),
  )
  /**
   * Ce que les deux sessions d'un ticket reçoivent AVANT de commencer.
   *
   * C'est le seul endroit où ça se lit : le rôle part en prompt système, donc il
   * ne s'affiche nulle part, et la consigne part en argument de la commande. On
   * a passé une journée à deviner ce que les sessions lisaient vraiment.
   */
  ipcMain.handle('prompts:apercu', (_e, type: TicketType) => {
    const demo = {
      nom: 'Démo',
      role: demos.consigneDemo(),
      consigne: demos.kickoffDemo({ tentative: 1, captures: '<dossier du ticket>/demo' }),
      outils: 'Read, Grep, Glob, Bash, Skill, AskUserQuestion',
      ecrit: false,
    }
    const f = ficheDe(null)
    return [
      {
        nom: 'Mise au propre',
        role: roleMiseAuPropre(type),
        consigne: KICKOFF_MISE_AU_PROPRE,
        outils: 'Read, Grep, Glob, Write, Edit, Agent, Skill, AskUserQuestion',
        ecrit: false,
      },
      ...(f
        ? [
            {
              nom: `Workflow « ${f.nom} »`,
              role: consigneDeSession(f, '<les garde-fous de la fiche du projet>'),
              consigne: kickoffDeFiche(f, type),
              outils: 'Read, Grep, Glob, Write, Edit, Bash, Agent, Skill, AskUserQuestion',
              ecrit: true,
            },
          ]
        : []),
      demo,
    ]
  })

  /**
   * Le fil d'une session d'un ticket (le workflow, ou la mise au propre) : qui
   * travaille, et sur quoi. Il vient de sa transcription et de celles de ses
   * sous-agents — de Claude Code, pas du workflow —, lues là où on s'était
   * arrêté. `depuis` est le nombre d'événements déjà reçus. Les `etapes` de la
   * fiche titrent les chapitres de la vue lisible.
   */
  ipcMain.handle('fil:lire', (_e, ticket: string, depuis = 0, phase: SessionPhase = WORKFLOW) => {
    const t = localTicket(ticket)
    const s = t ? sessionFor(ticket, phase) : null
    const etapes = (t?.workflow ? ficheDe(t)?.etapes : null) ?? {}
    if (!t || !s) return { generation: '', total: 0, evenements: [], etapes }
    return { ...fil.lireFil(s.id, depuis, filDe(t)), etapes }
  })

  /** Ce qui remplit la fenêtre d'une session : le socle, la conversation, le libre. */
  ipcMain.handle('session:contexte', (_e, session: string) =>
    session ? transcript.contexte(session) : null,
  )
  ipcMain.handle('session:consommation', (_e, session: string) =>
    session ? transcript.consommation(session) : null,
  )

  ipcMain.handle('session:forget', (_e, ticket: string, phase: SessionPhase) => {
    finirSession(termKey(ticket, phase))
    forgetSession(ticket, phase)
  })
  /**
   * Le ticket, écrit À LA MAIN.
   *
   * L'agent l'écrit par le serveur MCP, qui en impose la forme. Ici c'est
   * l'humain : on ne lui impose rien, c'est son document. Une correction
   * d'orthographe, une précision ajoutée après coup, un critère reformulé — il
   * n'y a aucune raison de la faire dire à un agent.
   */
  ipcMain.handle('ticket:ecrire', (_e, id: string, corps: string) => {
    const l = corps.split('\n')[0] ?? ''
    writeBody(id, corps, l.startsWith('# ') ? l.slice(2).trim() : (localTicket(id)?.title ?? ''))
  })

  /** Toutes les versions d'un document gardé, de la plus ancienne à la plus récente. */
  ipcMain.handle('documents:versions', (_e, ticket: string, chemin: string) =>
    versions(ticket, chemin),
  )

  ipcMain.handle('ticket:type', (_e, id: string, type: TicketType) => {
    if (type === 'bug' || type === 'feature') setTicketType(id, type)
  })

  ipcMain.handle('ticket:demande', (_e, id: string, demande: string) => setDemande(id, demande))
  ipcMain.handle('ticket:get', (_e, id: string) => localTicket(id))
  ipcMain.handle('ticket:sessions', (_e, ticket: string) => sessionsOf(ticket))
  ipcMain.handle('ticket:session-for', (_e, ticket: string, phase: SessionPhase) =>
    sessionFor(ticket, phase),
  )

  ipcMain.handle('github:state', () => ghState())
  ipcMain.handle('github:scopes', () => SCOPES)
  ipcMain.handle('github:login', (_e, jeton: string) => loginWithToken(jeton))
  ipcMain.handle('github:repoLinks', (_e, slugs: string[]) => repoLinks(slugs))

  ipcMain.handle('openPanel:editors', () => editors())
  ipcMain.on('openPanel:revealInFinder', (_e, path: string) => reveal(path))
  ipcMain.on('openPanel:dans', (_e, path: string, app: string) => openWith(path, app))
  ipcMain.on('openPanel:aLaLigne', (_e, fichier: string, ligne: number, app: string) =>
    openAtLine(fichier, ligne, app),
  )
  // L'éditeur par défaut : son id, vide tant qu'on n'en a pas choisi (le
  // premier trouvé fait alors foi).
  ipcMain.handle('openPanel:editeurDefaut', () => setting('editor', ''))
  ipcMain.handle('openPanel:setEditeurDefaut', (_e, id: string) => setSetting('editor', id))
  ipcMain.on('openPanel:copyToClipboard', (_e, text: string) => copy(text))

  ipcMain.handle('inventory:survey', () => {
    const inv = survey(roots())
    const { avant, apres } = record(inv)
    return { ...inv, exposedBefore: avant, exposedAfter: apres }
  })

  creeFenetre()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) creeFenetre()
  })
})

// Une session laissée derrière continuerait de consommer le quota.
app.on('before-quit', () => {
  // On ferme les lignes AVANT de tuer les terminaux : `close` coupe le rappel de
  // sortie, donc personne ne le ferait après. Une session laissée ouverte en base
  // sur un processus mort ferait croire, au prochain lancement, à un travail en
  // cours — et c'est exactement ce qu'on vient de corriger côté affichage.
  for (const key of terminal.alive()) {
    const ticket = termTicket(key)
    const s = sessionFor(ticket, termPhase(key))
    if (!s) continue
    // La session d'un workflow reste OUVERTE : quitter l'atelier ne la finit
    // pas. Close, elle passerait « à vérifier » au prochain lancement ; ouverte
    // sur un terminal mort, c'est une session en pause, qui t'attend.
    if (termPhase(key) !== WORKFLOW) closeSession(s.id)
    else finirCapture(ticket)
    // Les questions de cette session meurent avec elle : leur hook est un
    // processus fils, il part aussi. Les laisser ferait répondre dans le vide.
    draft.clearAsks(ticket, s.id, true)
    draft.clearBusy(ticket, s.id)
  }
  terminal.closeAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
