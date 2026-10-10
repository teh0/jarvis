import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { migrate } from './db.js'

describe('la migration « la mise au propre, puis le workflow »', () => {
  it('ramène les anciennes phases à « prêt » et garde « brut »', () => {
    const d = new DatabaseSync(':memory:')
    migrate(d)
    const [{ user_version: version }] = d.prepare('pragma user_version').all() as {
      user_version: number
    }[]
    const phases = ['brut', 'plan', 'implement', 'review', 'deploy']
    for (const [i, phase] of phases.entries())
      d.prepare(
        `insert into ticket (id, project, slug, type, title, phase, created_at, updated_at)
         values (?, '/p', 'p', 'bug', 't', ?, '', '')`,
      ).run(`t${i}`, phase)
    d.prepare("insert into session (id, ticket, phase, started_at) values ('s', 't1', 'plan', '')").run()

    // On rejoue le dernier pas, comme sur une base installée avant lui.
    d.exec(`pragma user_version = ${version - 1}`)
    migrate(d)

    const lu = d.prepare('select id, phase from ticket order by id').all() as { phase: string }[]
    expect(lu.map((t) => t.phase)).toEqual(['brut', 'pret', 'pret', 'pret', 'pret'])
    // Les sessions des anciennes phases restent, comme historique.
    expect(d.prepare("select phase from session where id = 's'").get()).toEqual({ phase: 'plan' })
  })
})
