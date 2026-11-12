import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import {
  STEP_NAMES, migrate, viewAsSentence, withAddress,
  declareProject, declaredProjects, forgetProject,
} from './db.js'

/**
 * The historical steps already ran on every real base; what can still break is
 * the last one. A base is rebuilt as it was just before it, filled the old way,
 * then migrated.
 *
 * The old creation flow, project sheet and set-up tables are dropped by a later
 * step: their own steps are checked up to it.
 */
const BEFORE_DROP = STEP_NAMES.indexOf('drop the old creation flow and project sheets')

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

    migrate(d, BEFORE_DROP)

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

  it("takes Basta's sheet over without loss: the \"view\" field becomes a sentence, the address joins \"launch\"", () => {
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

    migrate(d, BEFORE_DROP)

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
    // Already in "launch": not repeated. An empty list: an empty part.
    expect(d.prepare('select project, view, launch from project_sheet where project <> ? order by project').all('/basta')).toEqual([
      { project: '/site', view: 'Navigateur', launch: 'pnpm dev, sur http://localhost:3000' },
      { project: '/vide', view: '', launch: '' },
    ])
    // The history is kept, its "view" values readable and revertible as text.
    expect(d.prepare('select field, value_before, value_after, source, reason from sheet_history order by id').all()).toEqual([
      { field: 'view', value_before: '', value_after: 'Simulateur iOS', source: 'demo', reason: 'fiche construite' },
      { field: 'view', value_before: 'Simulateur iOS', value_after: 'Simulateur iOS et navigateur', source: 'main', reason: '' },
      { field: 'url', value_before: '', value_after: 'http://localhost:5173', source: 'main', reason: '' },
      { field: 'launch', value_before: '', value_after: 'flutter run', source: 'demo', reason: '' },
    ])
  })
})

describe('the set-up migration', () => {
  it('adds the set-up tables to an existing base, projects kept and without a set-up', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('project set-up: step reached, choices on sub-projects'))
    d.prepare("insert into project (path, slug, name, added_at) values ('/basta', 'Acme/basta', 'basta', '')").run()

    migrate(d, BEFORE_DROP)

    expect(d.prepare('select path from project').all()).toEqual([{ path: '/basta' }])
    expect(d.prepare('select * from project_setup').all()).toEqual([])
    expect(d.prepare('select * from project_scope').all()).toEqual([])
  })
})

describe('the step renamed mcp', () => {
  it('moves a tunnel left on the connections step to the MCP servers step', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('set-up step connections renamed mcp'))
    d.prepare("insert into project_setup (project, step, updated_at) values ('/a', 'connections', ''), ('/b', 'found', '')").run()

    migrate(d, BEFORE_DROP)

    expect(d.prepare('select project, step from project_setup order by project').all()).toEqual([
      { project: '/a', step: 'mcp' },
      { project: '/b', step: 'found' },
    ])
  })
})

describe('the step renamed workflows', () => {
  it('moves a tunnel left on the AI tools step to the workflows step', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('set-up step tools renamed workflows'))
    d.prepare("insert into project_setup (project, step, updated_at) values ('/a', 'tools', ''), ('/b', 'mcp', '')").run()

    migrate(d, BEFORE_DROP)

    expect(d.prepare('select project, step from project_setup order by project').all()).toEqual([
      { project: '/a', step: 'workflows' },
      { project: '/b', step: 'mcp' },
    ])
  })
})

describe('the creation flow and project sheet tables', () => {
  it('add the creation tables to an existing base, empty', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('project creation draft: decisions and their state'))
    d.prepare("insert into project (path, slug, name, added_at) values ('/basta', 'Acme/basta', 'basta', '')").run()

    migrate(d, BEFORE_DROP)

    expect(d.prepare('select path from project').all()).toEqual([{ path: '/basta' }])
    expect(d.prepare('select * from creation').all()).toEqual([])
    expect(d.prepare('select * from creation_decision').all()).toEqual([])
  })

  it('add the run columns, then the import mode, keeping the drafts', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('project creation run: steps, boxes and proofs'))
    d.prepare("insert into creation (state, session, folder, created_at, updated_at) values ('open', 's', '', '', '')").run()
    d.prepare("insert into creation_decision (creation, key, value, updated_at) values (1, 'project.name', 'x', '')").run()

    migrate(d, BEFORE_DROP)

    expect(d.prepare('select project, github, mode from creation').all()).toEqual([{ project: '', github: 1, mode: 'create' }])
    expect(d.prepare('select proof from creation_decision').all()).toEqual([{ proof: '' }])
  })

  it('are dropped, the projects and their Figma files kept', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, BEFORE_DROP)
    d.prepare("insert into project (path, slug, name, added_at) values ('/basta', 'Acme/basta', 'basta', '')").run()
    d.prepare("insert into project_scope (project, path, kept, kind) values ('/basta', 'app/', 1, 'app')").run()
    d.prepare("insert into creation (state, session, folder, created_at, updated_at) values ('open', 's', '', '', '')").run()

    migrate(d)

    const tables = (d.prepare("select name from sqlite_master where type = 'table'").all() as { name: string }[]).map((r) => r.name)
    for (const gone of [
      'creation', 'creation_decision', 'creation_step', 'creation_todo', 'project_sheet', 'sheet_history',
      'project_workflow', 'project_scope', 'project_setup',
    ])
      expect(tables).not.toContain(gone)
    expect(d.prepare('select path from project').all()).toEqual([{ path: '/basta' }])
  })

  it('are no longer touched when a project is forgotten', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    declareProject('/gone', 'o/gone', 'gone')
    forgetProject('/gone')
    expect(declaredProjects().map((p) => p.path)).not.toContain('/gone')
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

describe('the "view" field as a sentence (the old fixed value, taken over)', () => {
  it('turns the stored list, or an old single value, into a French sentence', () => {
    expect(viewAsSentence('["ios-simulator","browser"]')).toBe('Simulateur iOS et navigateur')
    expect(viewAsSentence('ios-simulator')).toBe('Simulateur iOS')
    expect(viewAsSentence('["ios-simulator","android-emulator","browser"]')).toBe(
      'Simulateur iOS, émulateur Android et navigateur',
    )
    expect(viewAsSentence(['browser'])).toBe('Navigateur')
    expect(viewAsSentence('["none"]')).toBe('Aucun')
    expect(viewAsSentence('[]')).toBe('')
    expect(viewAsSentence('')).toBe('')
  })
  it('keeps free text as written: nothing is lost', () => {
    expect(viewAsSentence("l'app sur le simulateur iOS, le back-office dans le navigateur")).toBe(
      "l'app sur le simulateur iOS, le back-office dans le navigateur",
    )
  })
})

describe('the address joins "launch"', () => {
  it('is added after the launch text, unless already there', () => {
    expect(withAddress('pnpm dev', 'http://localhost:5173')).toBe('pnpm dev\n\nAdresse : http://localhost:5173')
    expect(withAddress('', 'http://localhost:5173')).toBe('Adresse : http://localhost:5173')
    expect(withAddress('pnpm dev, puis http://localhost:5173', 'http://localhost:5173')).toBe(
      'pnpm dev, puis http://localhost:5173',
    )
    expect(withAddress('flutter run', '  ')).toBe('flutter run')
  })
})

describe("a ticket's PRs in their own table", () => {
  const STEP = 'a ticket has its PRs, one per repo'

  it('moves each PR there with its state and CI, and the ticket keeps no PR column', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf(STEP))
    d.prepare(
      `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at, pr, pr_url, pr_state, pr_ci)
       values ('a', '/nowhere', 'a', 'bug', 'A', 'ready', '2026-10-21', '2026-10-21T10:00:00Z', 44, 'https://github.com/o/infra/pull/44', 'OPEN', 'red'),
              ('b', '/nowhere', 'b', 'bug', 'B', 'ready', '2026-10-21', '2026-10-21T11:00:00Z', null, '', '', '')`,
    ).run()
    migrate(d)
    expect(d.prepare('select ticket, repo, number, url, state, ci, own from pull_request').all()).toEqual([
      { ticket: 'a', repo: 'o/infra', number: 44, url: 'https://github.com/o/infra/pull/44', state: 'OPEN', ci: 'red', own: 0 },
    ])
    const columns = (d.prepare('pragma table_info(ticket)').all() as { name: string }[]).map((c) => c.name)
    expect(columns.filter((c) => /^pr(_|$)/.test(c))).toEqual([])
  })
})

describe("a discussion's given title", () => {
  it('joins the discussions already there, empty: their transcript still names them', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf('a discussion keeps the title it was given'))
    d.prepare("insert into discussion (session, project, created_at) values ('s1', '/p', '2026-11-03')").run()
    migrate(d)
    expect(d.prepare('select session, title from discussion').all()).toEqual([{ session: 's1', title: '' }])
    d.prepare("update discussion set title = 'Coupon en centimes' where session = 's1'").run()
    expect(d.prepare('select title from discussion').get()).toEqual({ title: 'Coupon en centimes' })
  })
})

describe('one vault', () => {
  const STEP = "one vault: the studio's secrets become global, switched off where they didn't reach"

  it("makes the studio's secrets global, each keeping the projects it reached, and drops the values waiting in clear", () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, STEP_NAMES.indexOf(STEP))
    for (const p of ['/a', '/b', '/c']) d.prepare("insert into project (path, slug, name, added_at) values (?, ?, ?, '')").run(p, p, p)
    const add = d.prepare("insert into secret (scope, project, name, value, updated_at) values (?, ?, ?, x'00', '')")
    add.run('studio', '', 'EVERYWHERE_TOKEN')
    add.run('studio', '', 'ONLY_A')
    add.run('studio', '', 'NOWHERE')
    add.run('project', '/a', 'OWN')
    d.exec(`
      insert into secret_link (project, name) values ('*', 'EVERYWHERE_TOKEN'), ('/a', 'ONLY_A');
      insert into secret_leak (scope, project, name, session, found_at) values ('studio', '', 'ONLY_A', 's', '');
      insert into secret_request (project, name, scope, created_at) values ('/a', 'X', 'all', '');
      insert into secret_pending (scope, project, name, value, at) values ('studio', '/a', 'Y', 'fake-clear', '');
    `)
    migrate(d)
    expect(d.prepare('select scope, name from secret order by name').all()).toEqual([
      { scope: 'global', name: 'EVERYWHERE_TOKEN' },
      { scope: 'global', name: 'NOWHERE' },
      { scope: 'global', name: 'ONLY_A' },
      { scope: 'project', name: 'OWN' },
    ])
    expect(d.prepare('select project, name from secret_off order by name, project').all()).toEqual([
      { project: '/a', name: 'NOWHERE' },
      { project: '/b', name: 'NOWHERE' },
      { project: '/c', name: 'NOWHERE' },
      { project: '/b', name: 'ONLY_A' },
      { project: '/c', name: 'ONLY_A' },
    ])
    expect(d.prepare('select scope from secret_leak').get()).toEqual({ scope: 'global' })
    expect(d.prepare('select scope from secret_request').get()).toEqual({ scope: 'global' })
    expect(d.prepare('select count(*) as n from secret_pending').get()).toEqual({ n: 0 })
    expect(d.prepare("select count(*) as n from sqlite_master where name = 'secret_link'").get()).toEqual({ n: 0 })
  })
})
