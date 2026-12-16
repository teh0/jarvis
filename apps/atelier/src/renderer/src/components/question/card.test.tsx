// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import type { Ask } from '../../../../shared/entities'
import QuestionCard from './card'

afterEach(cleanup)

const replied = vi.fn()
beforeEach(() => {
  replied.mockReset()
  ;(window as unknown as { atelier: unknown }).atelier = { replyAsk: replied, dismissAsk: vi.fn(), pathForFile: () => '' }
})

const question = (header: string, form?: 'link'): Ask['questions'][number] => ({
  header,
  question: `${header} ?`,
  answer: form,
  options: form ? [] : [{ label: 'Supabase', recommended: true }, { label: 'Firebase' }, { label: 'PocketBase' }],
})
let n = 0
const asked = (...questions: Ask['questions']): Ask => ({ qid: `q${n++}`, session: 's', questions })

/** The card shown in a conversation, as the thread draws it — gone when you open another one. */
const show = (ask: Ask): ReturnType<typeof render> => render(<QuestionCard key={ask.qid} ask={ask} folderId="f" />)
const field = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>('textarea[data-own]')!
const button = (label: string): HTMLButtonElement => [...document.querySelectorAll('button')].find((b) => b.textContent?.startsWith(label))!
/** A row taken, then « Répondre ». */
const answer = (k: number): void => {
  fireEvent.click(document.querySelectorAll('[role="radio"]')[k])
  fireEvent.click(button(t('questionCard.send')))
}
const picked = (): string[] => [...document.querySelectorAll('[aria-checked="true"]')].map((el) => el.textContent ?? '')

describe('a question waiting, when you come back to its conversation', () => {
  it('still has what you picked, and what you wrote in its field', () => {
    const ask = asked(question('Base'))
    show(ask)
    fireEvent.click(document.querySelectorAll('[role="radio"]')[1])
    cleanup()
    show(ask)
    expect(picked()).toHaveLength(1)
    expect(picked()[0]).toContain('Firebase')

    fireEvent.change(field(), { target: { value: 'Plutôt notre propre Postgres' } })
    cleanup()
    show(ask)
    expect(field().value).toBe('Plutôt notre propre Postgres')
    // The words go before a pick: no row stands taken while the field holds them.
    expect(picked()).toHaveLength(0)
  })

  it('opens at the question of the round you were on, the ones before still answered', () => {
    const ask = asked(question('Base'), question('Auth'))
    show(ask)
    answer(2)
    expect(document.body.textContent).toContain('Auth ?')
    cleanup()

    show(ask)
    expect(document.body.textContent).toContain('Auth ?')
    answer(0)
    expect(replied).toHaveBeenCalledTimes(1)
    expect(replied.mock.calls[0][2]).toContain('PocketBase')
  })

  it('keeps the links written', () => {
    const ask = asked(question('Maquette', 'link'))
    show(ask)
    fireEvent.change(document.querySelector('input[data-own]')!, { target: { value: 'https://figma.com/x' } })
    cleanup()
    show(ask)
    expect(document.querySelector<HTMLInputElement>('input[data-own]')!.value).toBe('https://figma.com/x')
  })

  it('starts empty again once answered or skipped', async () => {
    const ask = asked(question('Base'))
    show(ask)
    fireEvent.change(field(), { target: { value: 'Notre Postgres' } })
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(replied).toHaveBeenCalledWith('f', ask.qid, expect.stringContaining('Notre Postgres'))
    await act(async () => undefined)
    cleanup()
    show(ask)
    expect(field().value).toBe('')
    cleanup()

    const other = asked(question('Auth'))
    show(other)
    fireEvent.change(field(), { target: { value: 'Magic link' } })
    fireEvent.click(button(t('questionCard.skip')))
    await act(async () => undefined)
    cleanup()
    show(other)
    expect(field().value).toBe('')
  })
})

describe('words written beside the choices', () => {
  it('tell the session they are the person’s own, a choice does not', () => {
    show(asked(question('Base')))
    fireEvent.change(field(), { target: { value: 'C’est quoi la différence entre les deux ?' } })
    fireEvent.click(button(t('questionCard.send')))
    expect(replied.mock.calls[0][2]).toContain('Réponse : C’est quoi la différence entre les deux ?')
    expect(replied.mock.calls[0][2]).toContain('Own words: Base')
    cleanup()
    show(asked(question('Base')))
    answer(1)
    expect(replied.mock.calls[1][2]).not.toContain('Own words')
  })
})
