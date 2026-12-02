import type { ChatItem, ToolCall } from '../../../../shared/chat'
import { answerOf } from '../../../../shared/reply'
import { t } from '../../../../shared/i18n'

/**
 * A conversation as plain text, to keep or pass on (Theo, 2026-10-26: a button to export a conversation, a raw
 * format or even a .txt will do): its title, then each thing said under who said it and when; what I
 * did in between, one line a call, indented; a question with its answer. Thinking stays out: it was never said.
 */
export function chatText(items: ChatItem[], title: string, call: (c: ToolCall) => string, now = new Date()): string {
  const out = [`${title} — ${when(now.toISOString(), true)}`, '']
  const said = (who: string, at: string | undefined, text: string): void => {
    out.push(`── ${who}${at ? ` · ${when(at)}` : ''}`, text.trim(), '')
  }
  const aside = (line: string): void => {
    out.push(`   ${line.replace(/\s*\n\s*/g, ' ')}`)
  }
  for (const item of items) {
    switch (item.kind) {
      case 'you':
        said(t('conversation.export.you'), item.at, item.text + (item.images.length ? `\n[${t('conversation.export.images', { count: item.images.length })}]` : ''))
        break
      case 'ai':
        said('Jarvis', item.at, item.text)
        break
      case 'tools':
        for (const c of item.calls) aside(`· ${call(c)}${c.status === 'error' ? t('conversation.export.callFailed') : ''}`)
        out.push('')
        break
      case 'agent':
        aside(`[Agent] ${typeof item.call.input.description === 'string' ? item.call.input.description : item.call.name}`)
        out.push('')
        break
      case 'agentDone':
        aside(`[Agent ${t(item.failed ? 'conversation.export.agentFailed' : 'conversation.export.agentBack')}] ${item.name} : ${item.summary}`)
        out.push('')
        break
      case 'question': {
        for (const q of item.questions) aside(`[Question] ${q.header ? `${q.header} — ` : ''}${q.question}`)
        const { reply } = answerOf(item.call.answer ?? item.call.result)
        if (reply) out.push(...reply.split('\n').map((l) => `   ${l}`))
        out.push('')
        break
      }
      case 'todos':
        for (const x of item.todos) aside(`${x.status === 'completed' ? '[x]' : '[ ]'} ${x.content}`)
        out.push('')
        break
      case 'note':
        aside(`[${item.tone === 'error' ? t('conversation.export.error') : 'Note'}] ${item.text}`)
        out.push('')
        break
      case 'memory':
        aside(`[${t('conversation.export.memory')}] ${item.text}`)
        out.push('')
        break
      case 'noted':
        aside(`${t('chatView.noted')} ${item.text}`)
        out.push('')
        break
      case 'elicited':
        aside(t(item.action === 'accept' ? 'elicitation.accepted' : 'elicitation.declined', { server: item.label }) + (item.title ? ` · ${item.title}` : ''))
        out.push('')
        break
    }
  }
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`
}

/** '26 oct. 2026, 17:02', or the hour alone. */
function when(iso: string, full = false): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('fr-FR', full ? { dateStyle: 'medium', timeStyle: 'short' } : { hour: '2-digit', minute: '2-digit' })
}

/** The file's name: the title in plain characters, and the day. */
export function exportName(title: string, now = new Date()): string {
  const slug = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
  return `${slug || 'conversation'}-${now.toISOString().slice(0, 10)}.txt`
}

/** The text handed to the browser as a download: Electron asks where to save it. */
export function saveText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
