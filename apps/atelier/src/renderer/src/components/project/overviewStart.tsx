// The project overview's start: the discussions' own box, to begin one from here, and a few ways in under it.
import { useRef } from 'react'
import { t } from '../../../../shared/i18n'
import { Composer, type Pasted } from '@/components/conversation/composer'
import { keepDraft } from '@/components/conversation/drafts'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'

/**
 * What one does on the project, asked in the box every discussion has (Theo, 2026-11-17: « démarrer une conversation
 * directement depuis l'aperçu »): its files, its images, its `@` commands; sent, a new discussion opens on those words.
 * Under it, four ways in: a command written in the box for you to finish (`@design`, `@mission`), a bug to describe
 * (the box opened on its first words), the state of the project asked at once.
 */
export function OverviewStart({ project, name, onSend }: { project: string; name: string; onSend: (text: string, images: Pasted[]) => void }): React.JSX.Element {
  const write = useRef<((text: string) => void) | null>(null)
  const draftKey = `overview:${project}`
  // Sent, the page gives way to the discussion before the box can keep itself empty: its draft is emptied here.
  const send = (text: string, images: Pasted[]): void => {
    keepDraft(draftKey, { text: '', images: [], files: [] })
    onSend(text, images)
  }
  const ways: { label: string; hint: string; go: () => void }[] = [
    { label: '@design', hint: t('conversation.commands.write', { name: 'design' }), go: () => write.current?.('@design ') },
    { label: t('overview.start.bug'), hint: t('overview.start.bugHint'), go: () => write.current?.(t('overview.start.bugDraft')) },
    { label: t('overview.start.status'), hint: t('overview.start.statusHint'), go: () => send(t('overview.start.statusMessage', { name }), []) },
    { label: '@mission', hint: t('conversation.commands.write', { name: 'mission' }), go: () => write.current?.('@mission ') },
  ]
  return (
    <section className="flex flex-col gap-3" aria-label={t('overview.start.title')}>
      <Composer draftKey={draftKey} busy={false} onSend={send} onStop={() => undefined} placeholder={t('overview.start.placeholder', { name })} write={write} className="p-0" />
      <div className="flex flex-wrap items-center gap-2">
        {ways.map((w) => (
          <Tooltip key={w.label} label={w.hint}>
            <Button variant="secondary" size="sm" type="button" onClick={w.go} className="rounded-full font-normal text-default">
              {w.label}
            </Button>
          </Tooltip>
        ))}
      </div>
    </section>
  )
}
