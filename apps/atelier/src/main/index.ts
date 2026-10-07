import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { survey } from './inventory.js'
import {
  record, declaredProjects, declareProject, forgetProject, setting, setSetting,
  putTicket, touchTicket, localTickets, deleteTicket, setTicketSession,
  openSession, closeSession, sessionsOf, sessionFor,
} from './db.js'
import type { TicketInput, TicketPhase } from '../shared/entities.js'
import { randomUUID } from 'node:crypto'
import { read, candidates, DEFAULT_ROOT } from './projects.js'
import { installedSkills } from './skills.js'
import { editors, reveal, openWith, copy } from './opener.js'
import { ghState, repoLinks, loginWithToken, SCOPES } from './github.js'
import { tickets, create as createIssue, COLUMNS } from './tickets.js'
import * as draft from './draft.js'
import * as agent from './session.js'
import * as terminal from './terminal.js'
import * as mcp from './mcp.js'
import { model, type TicketType } from '../shared/templates.js'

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
  draft.init(app.getPath('userData'))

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

  ipcMain.handle('tickets:columns', () => COLUMNS)
  ipcMain.handle('tickets:create', (_e, d) => createIssue(d))

  // ── Le draft d'un ticket, et la session qui l'écrit ────────────────────
  const watchers = new Map<string, { close: () => void }>()

  ipcMain.handle('draft:open', (e, id: string) => {
    draft.create(id)
    watchers.get(id)?.close()
    const w = draft.watch(id, (text) =>
      e.sender.send('draft:change', id, text, draft.readState(id)),
    )
    if (w) watchers.set(id, w)
    return { path: draft.pathOf(id), text: draft.read(id), state: draft.readState(id) }
  })

  ipcMain.handle('draft:write', (_e, id: string, text: string) => draft.write(id, text))

  ipcMain.handle('draft:close', (_e, id: string) => {
    watchers.get(id)?.close()
    watchers.delete(id)
    agent.stop(id)
  })

  ipcMain.handle(
    'session:start',
    (e, id: string, d: { cwd: string; type: TicketType }) => {
      const path = draft.pathOf(id)
      const m = model(d.type)
      const role = [
        "Tu normalises une demande brute en ticket. C'est ton seul métier.",
        '',
        `Le draft du ticket est le fichier ${path}. Tu l'écris avec Write et Edit.`,
        "C'est le SEUL file que tu as le droit d'écrire. Tu ne modifies jamais le dépôt.",
        '',
        `Le dépôt est à ${d.cwd}. Tu le read — avec Read, Grep et Glob — pour nommer le bon`,
        'périmètre et les bons fichiers. Un ticket écrit sans avoir lu le code est un ticket',
        'à réécrire. Mais tu ne conçois pas la solution : le « comment » appartient à la',
        'phase de plan, qui vient après.',
        '',
        `Le gabarit ${m.name.toLowerCase()} donne les sections à fill. Tu interroges`,
        "l'utilisateur tant qu'il manque de kind les fill, avec AskUserQuestion, en",
        'proposant une recommandation en première option. Quand elles sont remplies, tu',
        "t'arrêtes.",
        '',
        "« Je ne sais pas » est une réponse acceptable : écris « non établi » dans la section",
        'plutôt que d\'inventer pour can finir.',
      ].join('\n')

      agent.start(
        id,
        {
          cwd: d.cwd,
          role,
          outils: ['Read', 'Grep', 'Glob', 'Write', 'Edit'],
          dossiersEnPlus: [draft.folderOf(id)],
        },
        (ev) => e.sender.send('session:event', id, ev),
      )
    },
  )

  ipcMain.handle('session:send', (_e, id: string, blocs: agent.Block[]) =>
    agent.send(id, blocs),
  )
  ipcMain.handle('session:stop', (_e, id: string) => agent.stop(id))
  ipcMain.handle('session:isRunning', (_e, id: string) => agent.isRunning(id))
  // Y a-t-il une conversation à reprendre, ou faut-il en ouvrir une neuve ?
  ipcMain.handle('session:canResume', (_e, s: string) => agent.transcriptExists(s))
  ipcMain.handle('draft:newId', () => draft.newId())
  ipcMain.handle('ticket:put', (_e, t: TicketInput) => putTicket(t))
  ipcMain.handle(
    'ticket:touch',
    (_e, id: string, title: string, done: number, total: number) =>
      touchTicket(id, title, done, total),
  )
  ipcMain.handle('ticket:list', () => localTickets())
  ipcMain.handle('ticket:delete', (_e, id: string) => {
    // Le dossier du brouillon part avec : sans ça, treize dossiers orphelins
    // s'accumulent pour trois tickets.
    watchers.get(id)?.close()
    watchers.delete(id)
    terminal.close(id)
    draft.remove(id)
    deleteTicket(id)
  })

  // ── Les serveurs MCP d'un dépôt ───────────────────────────────────────────
  ipcMain.handle('mcp:read', (_e, repo: string) => mcp.read(repo))
  ipcMain.handle('mcp:preview', (_e, servers) => mcp.preview(servers))
  ipcMain.handle('mcp:write', (_e, repo: string, servers) => mcp.write(repo, servers))

  // ── Le vrai terminal, avec la TUI complète ────────────────────────────────
  ipcMain.handle(
    'term:open',
    (
      e,
      id: string,
      d: {
        cwd: string
        slug: string
        type: TicketType
        phase?: TicketPhase
        cols: number
        rows: number
        session?: string
      },
    ) => {
      const path = draft.pathOf(id)
      const m = model(d.type)
      // Le rôle passe par le prompt système : il agit sans s'afficher comme un
      // message. Vérifié en interactif, le drapeau n'est pas réservé à --print.
      const role = [
        `Tu normalises une demande brute en ticket ${m.name.toLowerCase()}. C'est ton seul métier.`,
        '',
        `Le draft du ticket est le fichier ${path}. Tu l'écris avec Write et Edit, au fur`,
        "et à mesure de ce que tu apprends — l'utilisateur te regarde le fill.",
        "C'est le SEUL file que tu écris. Le dépôt est en lecture seule pour toi.",
        '',
        'Sa PREMIÈRE LIGNE est le titre du ticket, au format « # mon titre ». Elle fait',
        "partie de ton travail : un bon titre dit ce qui se passe, pas ce dont ça parle.",
        'Ne la supprime jamais et garde-la en première ligne.',
        '',
        'Le fichier est VIDE au départ. Tu écris le ticket entier — titre et sections.',
        "L'utilisateur ne le modifie pas : il te regarde l'écrire et te corrige en te",
        'parlant. Écris au fur et à mesure de ce que tu apprends, section par section,',
        "plutôt que d'attendre d'avoir tout pour tout poser d'un coup.",
        '',
        `QUAND TU AS FINI, écris le mot « pret » dans ${draft.statePath(id)}.`,
        "C'est ta façon de dire que la normalisation est terminée : le ticket passe",
        "alors « prêt pour le plan ». N'écris ce mot que lorsque chaque section est",
        'remplie — pas quand tu as posé les titres.',
        '',
        'LES SECTIONS À ÉCRIRE, dans cet ordre, en titre de niveau 2 :',
        ...m.sections.flatMap((x) => [`## ${x.title}`, `   ${x.hint}`]),
        '',
        `Tu read le dépôt ${d.slug} avec Read, Grep et Glob pour nommer le bon périmètre et les`,
        'bons fichiers : un ticket écrit sans avoir lu le code est un ticket à réécrire. Mais tu',
        "ne conçois pas la solution — le « comment » appartient à la phase de plan, qui vient",
        'après, et tu ne la fais pas.',
        '',
        "Interroge l'utilisateur tant qu'il te manque de kind fill une section du gabarit.",
        'Une question à la fois, avec ta recommandation. Quand toutes les sections sont',
        "remplies, tu t'arrêtes et tu le dis.",
        '',
        '« Je ne sais pas » est une réponse acceptable : écris « non établi » dans la section',
        "plutôt que d'inventer pour can finir.",
      ].join('\n')

      // La session de CETTE phase, pas celle d'une autre : un rôle enregistré
      // ne change plus (`systemPrompt.snapshot`), donc chaque phase a la sienne.
      const own = sessionFor(id, d.phase ?? 'normalize')
      const known = own?.id ?? (d.session && d.session.length === 36 ? d.session : null)
      const session = known ?? randomUUID()
      setTicketSession(id, session)
      openSession(session, id, d.phase ?? 'normalize')

      // Electron redémarre, le pseudo-terminal meurt avec lui — mais la session
      // de Claude, elle, est sur le disque. Si sa transcription existe, on la
      // REPREND au lieu d'en ouvrir une seconde à côté. Le prompt système n'est
      // pas rejoué (`systemPrompt.snapshot`), ce qui tombe bien : c'est le même
      // rôle, enregistré au premier lancement.
      const reprise = known !== null && agent.transcriptExists(known)

      terminal.open(
        id,
        {
          cwd: d.cwd,
          command: 'claude',
          args: [
            // L'identifiant est imposé, pas deviné : il ouvre `claude --resume`
            // et nomme la transcription sur le disque.
            ...(reprise ? ['--resume', session] : ['--session-id', session]),
            '--append-system-prompt', role,
            '--allowedTools', 'Read,Grep,Glob,Write,Edit',
            '--add-dir', draft.folderOf(id),
            '--settings', draft.settingsFile(id),
            // La source de confiance est le dépôt, pas la machine. « Only use
            // MCP servers from --mcp-config, ignoring all other MCP
            // configurations » : un projet obtient ce qu'il déclare, et rien
            // d'autre. Mesuré le 2026-10-07 : avec les réglages du projet
            // seuls, le prompt système passe de 31 131 à 16 542 jetons, et le
            // tour de 0,22 $ à 0,04 $.
            '--mcp-config', draft.mcpConfig(id, d.cwd),
            '--strict-mcp-config',
            '--setting-sources', 'project',
            // Aucune demande de permission ne vient couper l'échange ; la règle
            // de refus des réglages protège quand même le dépôt.
            '--dangerously-skip-permissions',
          ],
          cols: d.cols,
          rows: d.rows,
        },
        (text) => e.sender.send('term:onData', id, text),
        (code) => e.sender.send('term:onExit', id, code),
      )
      return session
    },
  )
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

  ipcMain.on('term:write', (_e, id: string, text: string) => terminal.write(id, text))
  ipcMain.on('term:resize', (_e, id: string, c: number, l: number) =>
    terminal.resize(id, c, l),
  )
  ipcMain.handle('term:close', (_e, id: string) => {
    const s = sessionsOf(id).at(-1)
    if (s) closeSession(s.id)
    terminal.close(id)
  })
  ipcMain.handle('ticket:sessions', (_e, ticket: string) => sessionsOf(ticket))
  ipcMain.handle('tickets:list', () =>
    tickets(declaredProjects().map((p) => ({ slug: p.slug, name: p.name }))),
  )

  ipcMain.handle('github:state', () => ghState())
  ipcMain.handle('github:scopes', () => SCOPES)
  ipcMain.handle('github:login', (_e, jeton: string) => loginWithToken(jeton))
  ipcMain.handle('github:repoLinks', (_e, slugs: string[]) => repoLinks(slugs))

  ipcMain.handle('openPanel:editors', () => editors())
  ipcMain.on('openPanel:revealInFinder', (_e, path: string) => reveal(path))
  ipcMain.on('openPanel:dans', (_e, path: string, app: string) => openWith(path, app))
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
  agent.stopAll()
  terminal.closeAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
