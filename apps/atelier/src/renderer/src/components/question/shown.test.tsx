// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import type { QuestionVisuals } from '../../../../shared/questionVisuals'
import type { AskQuestion } from '@/components/question/ask'
import { QuestionView } from '@/components/question/view'
import { QuestionWhere } from '@/components/question/visuals'

afterEach(cleanup)

const board = '.jarvis/design/benchmark/board.html'
const read = vi.fn()
/** What main reads of the question in its project (main/questionVisuals.ts). */
const visuals = (place = true): QuestionVisuals => ({
  slug: 'p',
  visuals: {
    [board]: { path: board, url: 'atelier://design/p/benchmark/board.html?v=1', frame: { id: `q:${board}`, file: 'benchmark/board.html', kind: 'html', title: 'board.html', width: 1440, height: 900, x: 0, y: 0, missing: false, stamp: '1' } },
    'docs/plan.md': { path: 'docs/plan.md', frame: null, url: '', file: true },
  },
  place: place ? { deliverable: 'benchmark', name: 'Benchmark', frames: ['benchmark/board.html'] } : null,
})
beforeEach(() => {
  read.mockReset()
  ;(window as unknown as { atelier: unknown }).atelier = {
    questionVisuals: read,
    repoFileContent: async () => ({ kind: 'text', text: '# Le plan\nUne ligne', truncated: false, added: [], modified: [] }),
    designSnapshot: async () => null,
  }
})

const verdict: AskQuestion = {
  header: 'Benchmark',
  question: 'La planche est-elle bonne pour passer au moodboard ?',
  shows: [board, 'docs/plan.md'],
  canvas: { deliverable: 'benchmark' },
  options: [{ label: 'Validé', recommended: true }, { label: 'À revoir' }],
}
const show = (q: AskQuestion): ReturnType<typeof render> =>
  render(
    <QuestionWhere.Provider value={{ project: '/p/app', cwd: '/p/app' }}>
      <QuestionView q={q} frame="card" keys={false} onAnswer={() => undefined} onSkip={() => undefined} onDecide={() => undefined} />
    </QuestionWhere.Provider>,
  )

describe('a question about one thing', () => {
  it('shows it above its choices, and links to the canvas without any option’s pictures', async () => {
    read.mockResolvedValue(visuals())
    show(verdict)
    const shown = await waitFor(() => document.querySelector(`[aria-label="${t('questionCard.visual.shown')}"]`)!)
    expect(read).toHaveBeenCalledWith('/p/app', '/p/app', [board, 'docs/plan.md'], { deliverable: 'benchmark' })
    // Above the choices: the group comes before the first choice in the card.
    const choice = document.querySelector('[role="radio"]')!
    expect(shown.compareDocumentPosition(choice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(shown.textContent).toContain('board.html')
    await waitFor(() => expect(shown.textContent).toContain('Une ligne'))
    // Each opens whole on a click: the board in the viewer, the plan in the wide reader.
    expect(shown.querySelector(`[aria-label="${t('questionCard.visual.enlarge', { name: 'board.html' })}"]`)).not.toBeNull()
    expect(shown.querySelector(`[aria-label="${t('questionCard.visual.enlarge', { name: 'plan.md' })}"]`)).not.toBeNull()
    expect(document.body.textContent).toContain(t('questionCard.visual.onCanvas'))
    expect(document.body.textContent).toContain('Benchmark')
  })

  it('links to the canvas when the question names it, though it shows nothing', async () => {
    read.mockResolvedValue({ ...visuals(), visuals: {} })
    show({ ...verdict, shows: undefined })
    await waitFor(() => expect(document.body.textContent).toContain(t('questionCard.visual.onCanvas')))
    expect(read).toHaveBeenCalledWith('/p/app', '/p/app', [], { deliverable: 'benchmark' })
    expect(document.querySelector(`[aria-label="${t('questionCard.visual.shown')}"]`)).toBeNull()
  })

  it('draws a question of before — no `shows`, no canvas — as it was, reading nothing', () => {
    show({ header: 'Base', question: 'Quelle base ?', options: [{ label: 'Supabase' }, { label: 'Firebase' }] })
    expect(read).not.toHaveBeenCalled()
    expect(document.querySelector(`[aria-label="${t('questionCard.visual.shown')}"]`)).toBeNull()
    expect(document.body.textContent).not.toContain(t('questionCard.visual.onCanvas'))
    expect(document.querySelectorAll('[role="radio"]')).toHaveLength(2)
  })
})
