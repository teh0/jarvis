// The shell's right-hand panel: the browser, the device, a mission's ticket or a subagent's thread.
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { AppIcon } from '@/components/shell/appIcon'
import { X } from '@/components/ui/icons'
import { AgentThread } from '@/components/conversation/agentThread'
import { ChangesPanel } from '@/components/conversation/changes'
import Browser from '@/components/shell/browser'
import { DeviceStart } from '@/components/shell/deviceStart'
import TicketWindow from '@/components/mission/ticketWindow'
import { Button } from '@/components/ui/button'
import type { Panel } from '@/components/shell/place'

/**
 * The right-hand panel (GLOSSARY.md, 'Right-hand panel'): the browser, the device or a mission's ticket beside the
 * main area, one at a time; its head says what it holds, its × closes it.
 */
export function SidePanel({ panel, projectName, projects, onChange, onClose }: { panel: Panel; projectName: string; projects: Project[]; onChange: (p: Panel) => void; onClose: () => void }): React.JSX.Element {
  const host = (u: string): string => {
    try {
      return new URL(u).host
    } catch {
      return u
    }
  }
  const title = panel.kind === 'page' ? panel.title || (panel.url ? host(panel.url) : t('shell.panel.browser')) : panel.kind === 'device' ? t('shell.panel.device') : (panel.kind === 'ticket' && panel.label) || t('shell.panel.ticket')
  const project = panel.kind === 'ticket' ? projects.find((p) => p.path === panel.project) : undefined
  // A subagent's thread brings its own head: its face, its task, who sent it.
  if (panel.kind === 'changes')
    return (
      <aside className="flex w-[min(560px,45%)] shrink-0 flex-col border-l border-region bg-column">
        <ChangesPanel cwd={panel.cwd} head={panel.head} files={panel.files} file={panel.file} onFile={(file) => onChange({ ...panel, file })} onClose={onClose} />
      </aside>
    )
  if (panel.kind === 'agent')
    return (
      <aside className="flex w-[min(520px,42%)] shrink-0 flex-col border-l border-region bg-column">
        <AgentThread key={panel.callId} chatKey={panel.chatKey} project={panel.project} cwd={panel.cwd} callId={panel.callId} known={{ type: panel.type ?? '', task: panel.task ?? '', at: panel.at ?? '' }} onClose={onClose} />
      </aside>
    )
  return (
    <aside className={cn('flex shrink-0 flex-col border-l border-region bg-column', panel.kind === 'device' ? 'w-panel' : 'w-[min(560px,45%)]')}>
      <header className="flex h-11 shrink-0 items-center gap-2.5 border-b border-region pr-2 pl-4 select-none">
        <AppIcon app={panel.kind === 'page' ? 'browser' : panel.kind} className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate heading-sm text-default">{title}</span>
        {projectName && <span className="max-w-[40%] shrink-0 truncate text-xs text-muted">{projectName}</span>}
        <Button variant="quiet" size="icon-sm" type="button" onClick={onClose} title={t('shell.panel.close')} aria-label={t('shell.panel.close')} >
          <X className="size-4" />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {panel.kind === 'ticket' ? (
          project ? <TicketWindow project={project} session={panel.session} ticket={panel.ticket} /> : null
        ) : panel.kind === 'device' && !panel.url ? (
          <DeviceStart onStarted={(url) => onChange({ kind: 'device', url })} />
        ) : (
          <Browser
            key={panel.kind}
            url={panel.url}
            ticket={`discussion:${panel.kind === 'page' ? panel.project : 'device'}`.replace(/[^a-z0-9-]/gi, '-').slice(0, 80)}
            // A new address drops the last one's title: the page's own comes with it (a jump inside the page keeps it).
            onNavigate={(url) => onChange({ ...panel, url, ...(panel.kind === 'page' && url.split('#')[0] !== panel.url.split('#')[0] && { title: '' }) })}
            onTitle={panel.kind === 'page' ? (title) => onChange({ ...panel, title }) : undefined}
          />
        )}
      </div>
    </aside>
  )
}
