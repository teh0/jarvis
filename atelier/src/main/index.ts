import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { releve } from './inventaire.js'
import { enregistre, projetsDeclares, declare, retire, reglage, poseReglage } from './base.js'
import { lis, candidats, RACINE_PAR_DEFAUT } from './projets.js'
import { skillsPoses } from './skills.js'
import { editeurs, revele, ouvreDans, copie } from './ouvrir.js'
import { etatGh, liens, connecteAvecJeton, SCOPES } from './github.js'
import { tickets, creer as creerTicket, COLONNES } from './tickets.js'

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

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
