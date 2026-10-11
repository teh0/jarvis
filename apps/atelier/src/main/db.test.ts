import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { ETAPES, localTickets, migrate, putTicket } from './db.js'

describe('la migration « la mise au propre, puis le workflow »', () => {
  it('ramène les anciennes phases à « prêt » et garde « brut »', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d)
    const phases = ['brut', 'plan', 'implement', 'review', 'deploy']
    for (const [i, phase] of phases.entries())
      d.prepare(
        `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at)
         values (?, '/p', 'p', 'bug', 't', ?, '', '')`,
      ).run(`t${i}`, phase)
    d.prepare("insert into session (id, ticket, phase, started_at) values ('s', 't1', 'plan', '')").run()

    // On rejoue ce pas, comme sur une base installée avant lui.
    d.exec(`pragma user_version = ${ETAPES.indexOf('la mise au propre, puis le workflow')}`)
    migrate(d)

    const lu = d.prepare('select id, phase from ticket order by id').all() as { phase: string }[]
    expect(lu.map((t) => t.phase)).toEqual(['brut', 'pret', 'pret', 'pret', 'pret'])
    // Les sessions des anciennes phases restent, comme historique.
    expect(d.prepare("select phase from session where id = 's'").get()).toEqual({ phase: 'plan' })
  })
})

describe('la migration « les documents du workflow »', () => {
  it('crée la table des versions, et se rejoue sans rien casser', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d)
    d.prepare(
      `insert into document (ticket, chemin, type, contenu, empreinte, ecrit_le)
       values ('t', 'docs/plan.md', 'plan', 'x', 'e', '')`,
    ).run()
    d.exec(`pragma user_version = ${ETAPES.indexOf('les documents du workflow, gardés en base, toutes versions')}`)
    migrate(d)
    expect(d.prepare('select count(*) as n from document').get()).toEqual({ n: 1 })
  })
})

describe('la migration « un numéro court par ticket »', () => {
  it('numérote les tickets existants par projet, puis les nouveaux à la suite', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d)
    const ajoute = d.prepare(
      `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at)
       values (?, ?, 'p', 'bug', 't', 'pret', ?, '')`,
    )
    ajoute.run('a2', '/a', '2026-10-02')
    ajoute.run('a1', '/a', '2026-10-01')
    ajoute.run('b1', '/b', '2026-10-03')
    d.exec('update ticket set numero = null')
    d.exec(`pragma user_version = ${ETAPES.indexOf('un numéro court par ticket, séquentiel par projet')}`)
    migrate(d)
    const lu = d.prepare('select id, numero from ticket order by id').all()
    expect(lu).toEqual([
      { id: 'a1', numero: 1 },
      { id: 'a2', numero: 2 },
      { id: 'b1', numero: 1 },
    ])
  })
})

describe('la migration « les garde-fous de la fiche projet »', () => {
  it('renomme « jamais » en « garde_fous », sans perdre ce qui est écrit', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d)
    d.exec('alter table fiche_projet rename column garde_fous to jamais')
    d.prepare("insert into fiche_projet (projet, jamais, maj_le) values ('/p', 'la prod', '')").run()
    d.exec(`pragma user_version = ${ETAPES.indexOf('les garde-fous de la fiche projet')}`)
    migrate(d)
    expect(d.prepare('select garde_fous from fiche_projet').get()).toEqual({ garde_fous: 'la prod' })
  })
})

describe('la migration « le champ Livraison de la fiche projet »', () => {
  it('ajoute le champ, vide, sans toucher au reste de la fiche', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d)
    d.exec('alter table fiche_projet drop column livraison')
    d.prepare("insert into fiche_projet (projet, garde_fous, maj_le) values ('/p', 'la prod', '')").run()
    d.exec(`pragma user_version = ${ETAPES.indexOf('le champ Livraison de la fiche projet')}`)
    migrate(d)
    expect(d.prepare('select garde_fous, livraison from fiche_projet').get()).toEqual({ garde_fous: 'la prod', livraison: '' })
  })
})

describe('la migration « la CI de la PR d’un ticket »', () => {
  it('ajoute l’état de la CI, vide', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d)
    expect((d.prepare('pragma table_info(ticket)').all() as { name: string }[]).some((c) => c.name === 'pr_ci')).toBe(true)
  })
})

describe('un ticket neuf', () => {
  it('prend le numéro suivant de son projet, et le garde', () => {
    process.env['ATELIER_BASE'] = ':memory:'
    const t = { slug: 's', type: 'bug' as const, title: 't', phase: 'brut' as const }
    putTicket({ ...t, id: 'x1', project: '/a' })
    putTicket({ ...t, id: 'x2', project: '/a' })
    putTicket({ ...t, id: 'y1', project: '/b' })
    putTicket({ ...t, id: 'x1', project: '/a', title: 'renommé' })
    const n = Object.fromEntries(localTickets().map((r) => [r.id, r.numero]))
    expect(n).toEqual({ x1: 1, x2: 2, y1: 1 })
  })
})
