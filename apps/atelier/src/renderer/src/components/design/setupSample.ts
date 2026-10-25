import { chatOf, type ChatState } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import type { InstallerStep } from '../bureau/installer'

/**
 * A project's installer for the System page, in the pieces a real one is drawn from: eight steps (two done, the
 * reading under way, the chapter where a question waits with its amber dot, the rest to come), the facts read in
 * the folder, what Jarvis understood as prose, and the reading itself as transcript records played through the chat's
 * own reducer (shared/chat.ts) — the live line and the rows come out as the window draws them. Beside projectSample.ts.
 */
export function sampleSetup(): { title: string; steps: InstallerStep[]; facts: [string, string][]; understood: string; reading: ChatState; since: number; cwd: string } {
  const cwd = '/Users/theo/Sites/basta'
  let n = 0
  const uuid = (): string => `installeur-${++n}`
  const call = (id: string, name: string, input: Record<string, unknown>): Record<string, unknown> => ({ type: 'assistant', uuid: uuid(), message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input }] } })
  const result = (id: string, content: string): Record<string, unknown> => ({ type: 'user', uuid: uuid(), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content }] } })
  const file = (p: string): string => `${cwd}/${p}`
  const records: Record<string, unknown>[] = [
    call('r1', 'Read', { file_path: file('package.json') }),
    result('r1', '{ "name": "basta" … }'),
    call('r2', 'Read', { file_path: file('README.md') }),
    result('r2', '# Basta …'),
    call('g1', 'Glob', { pattern: 'apps/*/package.json' }),
    result('g1', 'apps/web/package.json'),
    call('r3', 'Read', { file_path: file('apps/web/package.json') }),
    result('r3', '{ "dependencies": { "next": … } }'),
    call('b1', 'Bash', { command: 'git remote -v', description: 'Lit le dépôt distant' }),
    result('b1', 'origin git@github.com:theo/basta.git'),
    call('r4', 'Read', { file_path: file('supabase/migrations/0001_init.sql') }),
  ]
  const reading = chatOf(records)
  reading.busy = true
  const step = (name: string, look: InstallerStep['look'], waiting = false): InstallerStep => ({ name, look, waiting, onGo: look === 'done' ? () => undefined : undefined })
  return {
    title: t('assistant.title.import'),
    steps: [
      step(t('assistant.step.welcome'), 'done'),
      step(t('assistant.step.code'), 'done'),
      step(t('assistant.step.reading'), 'current'),
      step(t('assistant.step.understood'), 'later'),
      step(t('system.setupSample.step5'), 'later', true),
      step(t('system.setupSample.step6'), 'later'),
      step(t('system.setupSample.step7'), 'later'),
      step(t('system.setupSample.step8'), 'later'),
    ],
    facts: [
      [t('assistant.fact.folder'), t('system.setupSample.path')],
      [t('assistant.fact.branch'), t('system.setupSample.branch')],
      [t('assistant.fact.stacks'), t('system.setupSample.stacks')],
      ['scripts', t('system.setupSample.scripts')],
      ['remote', t('system.setupSample.remote')],
    ],
    understood: t('system.setupSample.understood'),
    reading,
    since: Date.now() - 12_000,
    cwd,
  }
}
