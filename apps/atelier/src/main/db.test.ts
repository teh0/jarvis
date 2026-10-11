import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { ETAPES, localTickets, migrate, prendreDemande, putTicket, setDemande } from './db.js'

/**
 * The historical steps already ran on every real base; what can still break is
 * the last one. A base is rebuilt as it was just before it, filled the old way,
 * then migrated.
 */
describe('the English migration', () => {
  it('renames tables, columns and stored values, and keeps the data', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d, ETAPES.indexOf('english names for tables, columns and values'))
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
    expect(d.prepare('select view, launch, guardrails, release_process from project_sheet').get()).toEqual({
      view: 'ios-simulator',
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
    setDemande('r1', 'le panier se vide')
    expect(prendreDemande('r1')).toBe('le panier se vide')
    expect(prendreDemande('r1')).toBe('')
  })
})
