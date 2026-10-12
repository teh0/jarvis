import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import {
  STEP_NAMES, localTickets, migrate, takeRequest, putTicket, setRequest,
  declareProject, forgetProject, setupOf, setSetupStep, finishSetup, scopeChoices, setScopeChoices,
  workflowChoice, setWorkflowChoice,
  openCreation, setCreationSession, creationDecisions, keepDecision, abandonCreation, open, dbPath,
  saveCreationRun, setCreationStep, creationRun, setCreationTodo, setCreationState, recoverInterruptedCreations,
  setCreationProject, seedDecisions, addDecisions, setDecisionData, acceptDecision, closeCreation,
} from './db.js'

/**
 * The historical steps already ran on every real base; what can still break is
 * the last one. A base is rebuilt as it was just before it, filled the old way,
 * then migrated.
 */
describe('the English migration', () => {
  it('renames tables, columns and stored values, and keeps the data', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('english names for tables, columns and values'))
    d.prepare(
      `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, numero, pr_etat, pr_ci)
       values ('t1', '/p', 's', 'bug', 't', 'brut', '', '', 7, 'OPEN', 'rouge'), ('t2', '/p', 's', 'bug', 't', 'pret', '', '', 8, '', 'verte')`,
    ).run()
    d.prepare("insert into session (id, ticket, phase, started_at) values ('s1', 't1', 'brut', '')").run()
    d.prepare("insert into demo (ticket, tentative, etat, en_file_le) values ('t1', 2, 'passee', '')").run()
    d.prepare("insert into demo_etape (demo, n, action, attendu, statut) values (1, 1, 'a', 'b', 'echec')").run()
    d.prepare(
      "insert into fiche_projet (projet, voir, lancer, garde_fous, livraison, maj_le) values ('/p', 'simulateur-ios', 'flutter run', 'la prod', 'tag', '')",
    ).run()
    d.prepare(
      "insert into fiche_historique (projet, champ, avant, apres, source, pourquoi, le) values ('/p', 'garde_fous', '', 'la prod', 'livraison', 'x', '')",
    ).run()
    d.prepare("insert into livraison (projet, etat, cree_le) values ('/p', 'faite', '')").run()
    d.prepare("insert into livraison_ticket (livraison, ticket) values (1, 't1')").run()
    d.prepare("insert or replace into setting (key, value) values ('demo_depuis', '2026'), ('editeur', 'zed')").run()

    migrate(d)

    expect(d.prepare('select phase, number, pr_state, pr_ci from ticket order by id').all()).toEqual([
      { phase: 'raw', number: 7, pr_state: 'OPEN', pr_ci: 'red' },
      { phase: 'ready', number: 8, pr_state: '', pr_ci: 'green' },
    ])
    expect(d.prepare('select phase from session').get()).toEqual({ phase: 'cleanup' })
    expect(d.prepare('select attempt, state from demo').get()).toEqual({ attempt: 2, state: 'passed' })
    expect(d.prepare('select expected, status from demo_step').get()).toEqual({ expected: 'b', status: 'failed' })
    // Translated, made a list by a later step, then a sentence by the free-text parts.
    expect(d.prepare('select view, launch, guardrails, release_process from project_sheet').get()).toEqual({
      view: 'Simulateur iOS',
      launch: 'flutter run',
      guardrails: 'la prod',
      release_process: 'tag',
    })
    expect(d.prepare('select field, value_after, source from sheet_history').get()).toEqual({
      field: 'guardrails',
      value_after: 'la prod',
      source: 'release',
    })
    expect(d.prepare('select project, state from releases').get()).toEqual({ project: '/p', state: 'done' })
    expect(d.prepare('select release_id, ticket from release_tickets').get()).toEqual({ release_id: 1, ticket: 't1' })
    expect(d.prepare('select key, value from setting where key in (?, ?) order by key').all('demo_since', 'editor')).toEqual([
      { key: 'demo_since', value: '2026' },
      { key: 'editor', value: 'zed' },
    ])
  })
})

describe('the English stored values', () => {
  it('translates demo feedback, document type and the MCP survey', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('english stored values: demo feedback, document type, mcp survey'))
    d.prepare("insert into demo (ticket, attempt, state, queued_at, feedback) values ('t1', 1, 'failed', '', 'envoye'), ('t1', 2, 'failed', '', 'repris')").run()
    d.prepare("insert into document (ticket, path, type, content, hash, written_at) values ('t1', 'a.md', 'autre', '', '', '')").run()
    d.prepare("insert into survey (made_at, projects, servers, exposed) values ('', 1, 1, 0)").run()
    d.prepare("insert into survey_server (survey_id, project, path, server, scope, secret) values (1, '/p', 'x', 's', 'locale', 'en-dur'), (1, '/p', 'x', 't', 'user', 'aucun')").run()

    migrate(d)

    expect(d.prepare('select feedback from demo order by attempt').all()).toEqual([{ feedback: 'sent' }, { feedback: 'resumed' }])
    expect(d.prepare('select type from document').get()).toEqual({ type: 'other' })
    expect(d.prepare('select scope, secret from survey_server order by server').all()).toEqual([
      { scope: 'local', secret: 'inline' },
      { scope: 'user', secret: 'none' },
    ])
  })
})

describe('the sheet view as a list', () => {
  it('turns a single value into a one-item list, in the sheet and its history', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('project sheet view as a list'))
    d.prepare(
      "insert into project_sheet (project, view, launch, updated_at) values ('/a', 'ios-simulator', '', ''), ('/b', '', '', '')",
    ).run()
    d.prepare(
      "insert into sheet_history (project, field, value_before, value_after, source, ticket, reason, at) values ('/a', 'view', '', 'ios-simulator', 'main', '', '', ''), ('/a', 'launch', '', 'x', 'main', '', '', '')",
    ).run()

    migrate(d, STEP_NAMES.indexOf('project sheet in free-text parts: view as a sentence, address in launch'))

    expect(d.prepare('select project, view from project_sheet order by project').all()).toEqual([
      { project: '/a', view: '["ios-simulator"]' },
      { project: '/b', view: '[]' },
    ])
    expect(d.prepare('select field, value_before, value_after from sheet_history order by id').all()).toEqual([
      { field: 'view', value_before: '[]', value_after: '["ios-simulator"]' },
      { field: 'launch', value_before: '', value_after: 'x' },
    ])
  })
})

describe('the sheet in free-text parts', () => {
  const STEP = 'project sheet in free-text parts: view as a sentence, address in launch'

  it("takes Basta's sheet over without loss: « Voir » becomes a sentence, the address joins « Lancer »", () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf(STEP))
    d.prepare(
      `insert into project_sheet (project, view, launch, url, sign_in, verify, guardrails, release_process, trial, tried_at, updated_at)
       values ('/basta', '["ios-simulator","browser"]', 'App : flutter run -d "iPhone 16". Back-office : pnpm dev dans apps/admin.',
               'http://localhost:5173', 'compte test@basta.fr, .env.local (TEST_PASSWORD)', 'flutter test', 'Aucun paiement réel.',
               'Tag app-v<version>, Codemagic.', 'lancée, capture', '2026-10-10T10:00:00.000Z', '2026-10-10T10:00:00.000Z'),
              ('/site', '["browser"]', 'pnpm dev, sur http://localhost:3000', 'http://localhost:3000', '', '', '', '', '', null, ''),
              ('/vide', '[]', '', '', '', '', '', '', '', null, '')`,
    ).run()
    d.prepare(
      `insert into sheet_history (project, field, value_before, value_after, source, ticket, reason, at)
       values ('/basta', 'view', '[]', '["ios-simulator"]', 'demo', 't1', 'fiche construite', '2026-10-10'),
              ('/basta', 'view', '["ios-simulator"]', '["ios-simulator","browser"]', 'main', '', '', '2026-10-11'),
              ('/basta', 'url', '', 'http://localhost:5173', 'main', '', '', '2026-10-11'),
              ('/basta', 'launch', '', 'flutter run', 'demo', 't1', '', '2026-10-10')`,
    ).run()

    migrate(d)

    expect(d.prepare("select * from project_sheet where project = '/basta'").get()).toMatchObject({
      view: 'Simulateur iOS et navigateur',
      launch: 'App : flutter run -d "iPhone 16". Back-office : pnpm dev dans apps/admin.\n\nAdresse : http://localhost:5173',
      url: '',
      sign_in: 'compte test@basta.fr, .env.local (TEST_PASSWORD)',
      verify: 'flutter test',
      guardrails: 'Aucun paiement réel.',
      release_process: 'Tag app-v<version>, Codemagic.',
      trial: 'lancée, capture',
      tried_at: '2026-10-10T10:00:00.000Z',
      updated_at: '2026-10-10T10:00:00.000Z',
    })
    // Already in « Lancer »: not repeated. An empty list: an empty part.
    expect(d.prepare('select project, view, launch from project_sheet where project <> ? order by project').all('/basta')).toEqual([
      { project: '/site', view: 'Navigateur', launch: 'pnpm dev, sur http://localhost:3000' },
      { project: '/vide', view: '', launch: '' },
    ])
    // The history is kept, its « Voir » values readable and revertible as text.
    expect(d.prepare('select field, value_before, value_after, source, reason from sheet_history order by id').all()).toEqual([
      { field: 'view', value_before: '', value_after: 'Simulateur iOS', source: 'demo', reason: 'fiche construite' },
      { field: 'view', value_before: 'Simulateur iOS', value_after: 'Simulateur iOS et navigateur', source: 'main', reason: '' },
      { field: 'url', value_before: '', value_after: 'http://localhost:5173', source: 'main', reason: '' },
      { field: 'launch', value_before: '', value_after: 'flutter run', source: 'demo', reason: '' },
    ])
  })
})

describe('a new ticket', () => {
  it('takes the next number of its project, and keeps it', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const t = { slug: 's', type: 'bug' as const, title: 't', phase: 'raw' as const }
    putTicket({ ...t, id: 'x1', project: '/a' })
    putTicket({ ...t, id: 'x2', project: '/a' })
    putTicket({ ...t, id: 'y1', project: '/b' })
    putTicket({ ...t, id: 'x1', project: '/a', title: 'renommé' })
    const n = Object.fromEntries(localTickets().map((r) => [r.id, r.number]))
    expect(n).toEqual({ x1: 1, x2: 2, y1: 1 })
  })
})

describe('the pending request of a ticket', () => {
  it('is taken once, then gone', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    putTicket({ id: 'r1', project: '/a', slug: 's', type: 'bug', title: 't', phase: 'raw' })
    setRequest('r1', 'le panier se vide')
    expect(takeRequest('r1')).toBe('le panier se vide')
    expect(takeRequest('r1')).toBe('')
  })
})

describe('the set-up migration', () => {
  it('adds the set-up tables to an existing base, projects kept and without a set-up', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('project set-up: step reached, choices on sub-projects'))
    d.prepare("insert into project (path, slug, name, added_at) values ('/basta', 'Les-Ignobles/basta', 'basta', '')").run()

    migrate(d)

    expect(d.prepare('select path from project').all()).toEqual([{ path: '/basta' }])
    expect(d.prepare('select * from project_setup').all()).toEqual([])
    expect(d.prepare('select * from project_scope').all()).toEqual([])
  })
})

describe('the step renamed mcp', () => {
  it('moves a tunnel left on « Les connexions » to « Les serveurs MCP »', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('set-up step connections renamed mcp'))
    d.prepare("insert into project_setup (project, step, updated_at) values ('/a', 'connections', ''), ('/b', 'found', '')").run()

    migrate(d)

    expect(d.prepare('select project, step from project_setup order by project').all()).toEqual([
      { project: '/a', step: 'mcp' },
      { project: '/b', step: 'found' },
    ])
  })
})

describe('the step renamed workflows', () => {
  it('moves a tunnel left on « Les outils de l’IA » to « Les workflows »', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('set-up step tools renamed workflows'))
    d.prepare("insert into project_setup (project, step, updated_at) values ('/a', 'tools', ''), ('/b', 'mcp', '')").run()

    migrate(d)

    expect(d.prepare('select project, step from project_setup order by project').all()).toEqual([
      { project: '/a', step: 'workflows' },
      { project: '/b', step: 'mcp' },
    ])
  })
})

describe("a project's set-up", () => {
  it('has none for a project imported before the tunnel', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    declareProject('/old', 'o/old', 'old')
    expect(setupOf('/old')).toBeNull()
  })

  it('remembers the step reached, then that it is finished', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    declareProject('/new', 'o/new', 'new')
    setSetupStep('/new', 'found')
    expect(setupOf('/new')).toEqual({ step: 'found', finished: false })
    setSetupStep('/new', 'workflows')
    expect(setupOf('/new')).toEqual({ step: 'workflows', finished: false })
    finishSetup('/new')
    expect(setupOf('/new')).toEqual({ step: 'workflows', finished: true })
  })

  it('stores the choices on sub-projects, replaced as a whole', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    setScopeChoices('/p', [
      { path: 'apps/mobile/', kept: true, kind: 'app', added: false },
      { path: 'packages/ui/', kept: false, kind: 'library', added: false },
    ])
    setScopeChoices('/p', [{ path: 'tools/', kept: true, kind: 'app', added: true }])
    expect(scopeChoices('/p')).toEqual([{ path: 'tools/', kept: true, kind: 'app', added: true }])
  })

  it('is forgotten with its project', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    declareProject('/gone', 'o/gone', 'gone')
    setSetupStep('/gone', 'found')
    setScopeChoices('/gone', [{ path: 'a/', kept: true, kind: 'app', added: false }])
    forgetProject('/gone')
    expect(setupOf('/gone')).toBeNull()
    expect(scopeChoices('/gone')).toEqual([])
  })
})

describe("a project's workflows", () => {
  it('has no choice until one is made: the project keeps every sheet', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    expect(workflowChoice('/none')).toBeNull()
  })

  it('stores the checked sheets and the default, replaced as a whole', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    setWorkflowChoice('/w', { enabled: ['superpowers', 'tdd'], byDefault: 'superpowers' })
    setWorkflowChoice('/w', { enabled: ['mattpocock', 'tdd'], byDefault: 'tdd' })
    expect(workflowChoice('/w')).toEqual({ enabled: ['mattpocock', 'tdd'], byDefault: 'tdd' })
  })

  it('is forgotten with its project', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    declareProject('/wgone', 'o/wgone', 'wgone')
    setWorkflowChoice('/wgone', { enabled: ['tdd'], byDefault: 'tdd' })
    forgetProject('/wgone')
    expect(workflowChoice('/wgone')).toBeNull()
  })
})

describe('the project creation draft', () => {
  it('adds its tables to an existing base, empty', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('project creation draft: decisions and their state'))
    d.prepare("insert into project (path, slug, name, added_at) values ('/basta', 'Les-Ignobles/basta', 'basta', '')").run()

    migrate(d)

    expect(d.prepare('select path from project').all()).toEqual([{ path: '/basta' }])
    expect(d.prepare('select * from creation').all()).toEqual([])
    expect(d.prepare('select * from creation_decision').all()).toEqual([])
  })

  it('keeps one open draft, found again when you come back', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const a = openCreation()
    expect(a).toMatchObject({ state: 'open', session: '', folder: '' })
    expect(openCreation().id).toBe(a.id)
    setCreationSession(a.id, 's1', '/data/creations/creation-1')
    expect(openCreation()).toMatchObject({ id: a.id, session: 's1', folder: '/data/creations/creation-1' })
  })

  it('keeps a decision you corrected, by you, without the AI’s why', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const c = openCreation()
    open(dbPath())
      .prepare(
        `insert into creation_decision (creation, key, label, value, why, state, by, position, updated_at)
         values (?, 'project.name', '', 'fitcoach', 'tiré de ta description', 'proposed', 'ai', 1, ''),
                (?, 'part.mobile', 'App mobile', 'apps/mobile', 'les clients', 'proposed', 'ai', 2, '')`,
      )
      .run(c.id, c.id)
    expect(creationDecisions(c.id).map((x) => x.key)).toEqual(['project.name', 'part.mobile'])
    keepDecision(c.id, 'project.name', 'coachfit')
    expect(creationDecisions(c.id)[0]).toMatchObject({ value: 'coachfit', state: 'kept', by: 'you', why: '' })
  })

  it('is abandoned, and the next one starts empty', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const c = openCreation()
    abandonCreation(c.id)
    const next = openCreation()
    expect(next.id).not.toBe(c.id)
    expect(creationDecisions(next.id)).toEqual([])
  })
})

describe('the project creation run', () => {
  it('adds its tables and columns to an existing base, keeping the drafts', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('project creation run: steps, boxes and proofs'))
    d.prepare("insert into creation (state, session, folder, created_at, updated_at) values ('open', 's', '', '', '')").run()
    d.prepare("insert into creation_decision (creation, key, value, updated_at) values (1, 'project.name', 'x', '')").run()

    migrate(d)

    expect(d.prepare('select project, github from creation').all()).toEqual([{ project: '', github: 1 }])
    expect(d.prepare('select proof from creation_decision').all()).toEqual([{ proof: '' }])
  })

  it('keeps each step with its state and code, and the boxes left to you', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const c = openCreation()
    const step = { id: 'git-init', kind: 'run' as const, label: 'git', command: 'git init', argv: ['git', 'init'], cwd: '.', paths: [] }
    saveCreationRun(c.id, [step, { ...step, id: 'commit' }], [{ id: 'sheet', label: 'La fiche', command: '' }])
    setCreationStep(c.id, 0, { state: 'done', code: 0, output: 'ok', started_at: 'a', ended_at: 'b' })
    setCreationTodo(c.id, 'sheet', true)
    const r = creationRun(c.id)!
    expect(r.steps.map((x) => [x.id, x.state, x.code])).toEqual([['git-init', 'done', 0], ['commit', 'todo', null]])
    expect(r.todos).toEqual([{ id: 'sheet', label: 'La fiche', command: '', done: true }])
  })

  it('stays the screen’s draft while creating and once created, until closed', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const c = openCreation()
    setCreationState(c.id, 'creating', { project: '/p', github: false })
    expect(openCreation()).toMatchObject({ id: c.id, state: 'creating', project: '/p', github: 0 })
    setCreationStep(c.id, 0, { state: 'running', code: null, output: '' })
    recoverInterruptedCreations('interrompue')
    expect(openCreation()).toMatchObject({ id: c.id, state: 'open' })
    setCreationState(c.id, 'created')
    expect(openCreation().id).toBe(c.id)
    setCreationState(c.id, 'closed')
    expect(openCreation().id).not.toBe(c.id)
  })
})

describe('the import draft (ticket 17)', () => {
  it('adds the mode and the folder to drafts already there, as creations', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('creation draft: import mode and its folder'))
    d.prepare("insert into creation (state, session, folder, created_at, updated_at) values ('open', 's1', '', '', '')").run()
    migrate(d)
    expect(d.prepare('select mode, project from creation').all()).toEqual([{ mode: 'create', project: '' }])
  })

  it('keeps one open draft per departure', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const create = openCreation()
    const imported = openCreation('import')
    expect(imported).toMatchObject({ mode: 'import', project: '', state: 'open' })
    expect(imported.id).not.toBe(create.id)
    expect(openCreation('import').id).toBe(imported.id)
    expect(openCreation().id).toBe(create.id)
  })

  it('seeds the draft from the folder, again from scratch when the folder changes', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const c = openCreation('import')
    setCreationProject(c.id, '/tmp/pol')
    seedDecisions(c.id, [
      { key: 'project.name', label: '', value: 'pol', why: 'le dossier', state: 'proposed', by: 'ai', data: '' },
      { key: 'part.apps-mobile', label: 'mobile', value: 'apps/mobile', why: 'pubspec.yaml', state: 'proposed', by: 'ai', data: '{"scope":"apps/mobile/"}' },
    ])
    expect(openCreation('import').project).toBe('/tmp/pol')
    expect(creationDecisions(c.id).map((x) => [x.key, x.position])).toEqual([['project.name', 1], ['part.apps-mobile', 2]])
    seedDecisions(c.id, [{ key: 'project.name', label: '', value: 'site', why: '', state: 'proposed', by: 'ai', data: '' }])
    expect(creationDecisions(c.id).map((x) => x.value)).toEqual(['site'])
    // A folder you check comes after.
    addDecisions(c.id, [{ key: 'part.tools', label: 'tools', value: 'tools', why: '', state: 'kept', by: 'you', data: '' }])
    expect(creationDecisions(c.id).map((x) => [x.key, x.position])).toEqual([['project.name', 1], ['part.tools', 2]])
  })

  it('sets a sub-project aside as your decision, and accepts a proposal as it is', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const c = openCreation('import')
    seedDecisions(c.id, [
      { key: 'part.tools', label: 'tools', value: 'tools', why: 'sous tools/', state: 'proposed', by: 'ai', data: '{"scope":"tools/","kept":true}' },
      { key: 'sheet.launch', label: '', value: 'pnpm dev', why: 'le README', state: 'proposed', by: 'ai', data: '' },
    ])
    setDecisionData(c.id, 'part.tools', '{"scope":"tools/","kept":false}')
    expect(creationDecisions(c.id)[0]).toMatchObject({ state: 'kept', by: 'you', data: '{"scope":"tools/","kept":false}', why: 'sous tools/' })
    acceptDecision(c.id, 'sheet.launch')
    expect(creationDecisions(c.id)[1]).toMatchObject({ state: 'kept', by: 'ai', value: 'pnpm dev', why: 'le README' })
  })

  it('is closed once the project is added: its decisions stay, the next import starts empty', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const c = openCreation('import')
    seedDecisions(c.id, [{ key: 'manifest.product', label: '', value: 'Une app.', why: '', state: 'proposed', by: 'ai', data: '' }])
    closeCreation(c.id)
    expect(creationDecisions(c.id)).toHaveLength(1)
    expect(openCreation('import').id).not.toBe(c.id)
  })
})

describe('Figma accounts (ticket 18)', () => {
  it('keeps the links already there, without account, and adds the accounts and the screen looked at', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('figma accounts: display and MCP access, a link keeps its account'))
    d.prepare(
      "insert into figma_file (project, name, link, added_at) values ('/basta', 'Basta', 'https://www.figma.com/design/AAA/Basta', '')",
    ).run()
    migrate(d)
    expect(d.prepare('select name, link, account from figma_file').all()).toEqual([
      { name: 'Basta', link: 'https://www.figma.com/design/AAA/Basta', account: null },
    ])
    expect(d.prepare('select * from figma_account').all()).toEqual([])
    expect(d.prepare('select * from figma_view').all()).toEqual([])
  })
})
