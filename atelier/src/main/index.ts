import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { releve, racinesParDefaut } from './inventaire.js'
import { enregistre } from './base.js'
import { listeProjets } from './projets.js'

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
  ipcMain.handle('projets:lister', () => listeProjets(racinesParDefaut()))

  ipcMain.handle('inventaire:relever', () => {
    const inv = releve(racinesParDefaut())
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
