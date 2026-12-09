// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { t } from '../../../../shared/i18n'
import type { Elicitation } from '../../../../shared/elicitation'
import { AnsweredElicitation, ElicitationCard } from './elicitations'

afterEach(cleanup)

const base: Elicitation = {
  id: 1,
  key: 'appwin:discussion',
  session: 's1',
  server: 'supabase',
  label: 'Supabase',
  site: '',
  mode: 'form',
  title: 'Apply migration',
  description: 'Runs on the production database',
  message: 'Apply this migration?\n\n```sql\ndrop table users;\n```',
  url: '',
  fields: [],
  created_at: '2026-11-23T10:00:00Z',
}

const form: Elicitation = {
  ...base,
  server: 'acme',
  label: 'acme',
  title: '',
  description: '',
  message: 'Name the project',
  fields: [
    { name: 'name', label: 'Nom', description: '', kind: 'text', required: true },
    { name: 'size', label: 'Taille', description: '', kind: 'integer', required: false, default: 3 },
    { name: 'public', label: 'Public', description: '', kind: 'boolean', required: false, default: false },
    { name: 'region', label: 'Région', description: '', kind: 'choice', required: true, choices: [{ value: 'eu', label: 'Europe' }, { value: 'us', label: 'États-Unis' }] },
  ],
}

describe('ElicitationCard', () => {
  it('says who asks, what, the SQL in mono; « Confirmer » accepts, « Refuser » declines', () => {
    const onAnswer = vi.fn()
    const { getByText, getByRole, container } = render(<ElicitationCard ask={base} onAnswer={onAnswer} />)
    expect(getByText(t('elicitation.head', { server: 'Supabase' }))).not.toBeNull()
    expect(getByText('Apply migration')).not.toBeNull()
    expect(getByText('Runs on the production database')).not.toBeNull()
    expect(container.querySelector('pre')?.textContent).toContain('drop table users;')
    expect(container.querySelector('[data-question]')).not.toBeNull()
    fireEvent.click(getByRole('button', { name: t('elicitation.confirm') }))
    expect(onAnswer).toHaveBeenLastCalledWith('accept', {})
    cleanup()
    const again = render(<ElicitationCard ask={base} onAnswer={onAnswer} />)
    fireEvent.click(again.getByRole('button', { name: t('elicitation.refuse') }))
    expect(onAnswer).toHaveBeenLastCalledWith('decline', {})
  })

  it("draws a form's fields, sends nothing while a required one is empty, then its values", () => {
    const onAnswer = vi.fn()
    const { getByLabelText, getByRole, getByText } = render(<ElicitationCard ask={form} onAnswer={onAnswer} />)
    expect((getByLabelText('Taille') as HTMLInputElement).value).toBe('3')
    fireEvent.click(getByRole('button', { name: t('elicitation.confirm') }))
    expect(onAnswer).not.toHaveBeenCalled()
    expect(getByText(t('elicitation.missing'))).not.toBeNull()
    fireEvent.change(getByLabelText('Nom'), { target: { value: 'appwin' } })
    fireEvent.click(getByRole('radio', { name: 'États-Unis' }))
    fireEvent.click(getByRole('switch', { name: 'Public' }))
    fireEvent.click(getByRole('button', { name: t('elicitation.confirm') }))
    expect(onAnswer).toHaveBeenLastCalledWith('accept', { name: 'appwin', size: '3', public: true, region: 'us' })
  })

  it('a confirmation shows what its statement does, in words, then the statement', () => {
    const code = "delete from auth.users u where u.is_anonymous returning u.id;"
    const { container } = render(<ElicitationCard ask={{ ...base, call: { tool: 'execute_sql', code, lang: 'sql' } }} onAnswer={vi.fn()} />)
    expect(container.textContent).toContain(t('elicitation.effects'))
    expect(container.textContent).toContain(t('elicitation.deleteWhere', { target: 'auth.users', where: 'u.is_anonymous' }))
    expect(container.textContent).toContain(code)
  })

  it('a form too complex to draw: said, and only « Refuser »', () => {
    const { getByText, queryByRole, getByRole } = render(<ElicitationCard ask={{ ...form, fields: null }} onAnswer={vi.fn()} />)
    expect(getByText(t('elicitation.tooComplex'))).not.toBeNull()
    expect(queryByRole('button', { name: t('elicitation.confirm') })).toBeNull()
    expect(getByRole('button', { name: t('elicitation.refuse') })).not.toBeNull()
  })

  it('a page to open: « Ouvrir » opens it in the browser, « C’est fait » accepts', () => {
    const onAnswer = vi.fn()
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    const ask: Elicitation = { ...base, mode: 'url', url: 'https://acme.io/auth', message: 'Sign in to Acme', fields: [] }
    const { getByText, getByRole } = render(<ElicitationCard ask={ask} onAnswer={onAnswer} />)
    expect(getByText('https://acme.io/auth')).not.toBeNull()
    fireEvent.click(getByRole('button', { name: t('elicitation.open') }))
    expect(open).toHaveBeenCalledWith('https://acme.io/auth', '_blank')
    fireEvent.click(getByRole('button', { name: t('elicitation.done') }))
    expect(onAnswer).toHaveBeenLastCalledWith('accept', {})
    open.mockRestore()
  })
})

describe('AnsweredElicitation', () => {
  const item = { kind: 'elicited' as const, id: 'e1', call: 't1', server: 'supabase', label: 'Supabase', title: 'Apply migration', message: 'Apply it?', answers: [] }

  it('folds to one line saying what was answered', () => {
    const { container, queryByRole, rerender } = render(<AnsweredElicitation item={{ ...item, action: 'decline' }} />)
    expect(container.textContent).toContain(t('elicitation.declined', { server: 'Supabase' }))
    expect(container.textContent).toContain('Apply migration')
    expect(queryByRole('button', { name: t('elicitation.confirm') })).toBeNull()
    rerender(<AnsweredElicitation item={{ ...item, action: 'accept', title: '', message: 'Name the project\n\nmore', answers: [{ label: 'Nom', value: 'appwin' }, { label: 'Public', value: true }] }} />)
    expect(container.textContent).toContain(t('elicitation.accepted', { server: 'Supabase' }))
    expect(container.textContent).toContain('Name the project')
    expect(container.textContent).toContain('Nom')
    expect(container.textContent).toContain('appwin')
    expect(container.textContent).toContain(t('elicitation.yes'))
  })
})
