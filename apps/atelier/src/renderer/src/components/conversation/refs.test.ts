import { describe, expect, it } from 'vitest'
import { buildRefs, refsPlugin } from './refs'
import type { TicketRow } from '../../../../shared/entities'

const ticket = (id: string, number: number, prs: TicketRow['prs'] = []): TicketRow => ({ id, number, prs, project: '/p/appwin' }) as unknown as TicketRow
const pr = (repo: string, number: number, own: boolean): TicketRow['prs'][number] => ({ repo, number, url: `https://github.com/${repo}/pull/${number}`, state: 'OPEN', ci: '', checks: [], own })

describe('what a conversation names of the board', () => {
  const refs = buildRefs([ticket('k14', 14, [pr('o/appwin-v2', 165, true), pr('o/appwin-infra', 46, false)]), ticket('k17', 17)], 'appwin-v2')
  const run = (text: string) => {
    const tree = { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', value: text }] }] }
    refsPlugin({ refs })(tree)
    return tree.children[0].children
  }

  it("makes the board's tickets and PRs links, the infra's whole before a bare number", () => {
    expect(run('APP-14 attend #165 et appwin-infra#46.')).toEqual([
      { type: 'link', url: 'jarvis://ticket/k14', children: [{ type: 'text', value: 'APP-14' }] },
      { type: 'text', value: ' attend ' },
      { type: 'link', url: 'https://github.com/o/appwin-v2/pull/165', children: [{ type: 'text', value: '#165' }] },
      { type: 'text', value: ' et ' },
      { type: 'link', url: 'https://github.com/o/appwin-infra/pull/46', children: [{ type: 'text', value: 'appwin-infra#46' }] },
      { type: 'text', value: '.' },
    ])
  })

  it('leaves what the board has not, and what is part of a word', () => {
    expect(run('APP-99, #3, APP-140 et XAPP-14')).toEqual([{ type: 'text', value: 'APP-99, #3, APP-140 et XAPP-14' }])
  })

  it('makes a workflow command a chip, in the text or as code, and nothing it is not', () => {
    const commands = buildRefs([], '', ['mission'])
    const tree = { type: 'root', children: [{ type: 'paragraph', children: [
      { type: 'text', value: 'Tape @mission ou @missions, pas a@mission. ' },
      { type: 'inlineCode', value: '@mission' },
      { type: 'inlineCode', value: '@autre' },
    ] }] }
    refsPlugin({ refs: commands })(tree)
    const chip = { type: 'link', url: 'jarvis://command/mission', children: [{ type: 'text', value: '@mission' }] }
    expect(tree.children[0].children).toEqual([
      { type: 'text', value: 'Tape ' },
      chip,
      { type: 'text', value: ' ou @missions, pas a@mission. ' },
      chip,
      { type: 'inlineCode', value: '@autre' },
    ])
  })
})
