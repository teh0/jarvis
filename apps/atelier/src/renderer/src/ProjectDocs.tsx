import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { cn } from 'cn'
import type { Memory, Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { fullDate, relativeTime } from '../../shared/format'
import { RowGroup, EmptyRow } from '@/components/design/settings'
import { Prose } from '@/components/design/prose'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Book, Notebook, Pencil, Trash2 } from '@/components/design/icons'
import { RowIcon } from '@/components/bureau/pane'
import { cardClass } from '@/components/ui/card'

type Decision = Awaited<ReturnType<typeof window.atelier.decisions>>[number]

/**
 * A project's decisions (its ADRs, `docs/adr/`), readable: the list on the
 * left — number, title, status — the decision on the right, as a document.
 * Written by the `domain-modeling` skill when a hard-to-reverse choice is made.
 */
export function ProjectDecisions({ project, onCount }: { project: Project; onCount?: (n: number) => void }): React.JSX.Element {
  const [list, setList] = useState<Decision[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => {
    if (typeof window.atelier.decisions !== 'function') return setList([])
    void window.atelier.decisions(project.path).then((l) => {
      setList(l)
      onCount?.(l.length)
      setOpen((o) => o ?? l.at(-1)?.file ?? null)
    })
  }, [project.path, onCount])
  if (!list) return <div />
  if (list.length === 0)
    return (
      <RowGroup>
        <EmptyRow>{t('projectDocs.noDecisions')}</EmptyRow>
      </RowGroup>
    )
  const shown = list.find((d) => d.file === open) ?? list.at(-1)!
  return (
    <div className="grid grid-cols-[minmax(240px,320px)_1fr] gap-4">
      <RowGroup className="self-start">
        {[...list].reverse().map((d) => (
          <button
            key={d.file}
            onClick={() => setOpen(d.file)}
            className="bureau-rang flex min-h-11 w-full items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 py-1.5 text-left"
            data-on={d.file === shown.file ? '' : undefined}
          >
            <RowIcon icon={Book} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-medium text-[var(--strong-foreground)]">{d.title}</span>
              <span className="block truncate text-small text-muted-foreground"><span className="font-mono tabular-nums">{String(d.number).padStart(3, '0')}</span>{d.status && <> · {d.status}</>}</span>
            </span>
          </button>
        ))}
      </RowGroup>
      <article className={cn(cardClass, 'doc min-w-0 px-6 py-5 text-[14px] leading-[23px]')}>
        <div className="mb-3 font-mono text-small text-muted-foreground">{shown.file}</div>
        <ReactMarkdown>{shown.body}</ReactMarkdown>
      </article>
    </div>
  )
}

/** A project's glossary: its domains and their ubiquitous language (decision 020), as a document. */
export function ProjectGlossary({ project }: { project: Project }): React.JSX.Element {
  const [g, setG] = useState<{ file: string; text: string } | null | undefined>(undefined)
  useEffect(() => {
    if (typeof window.atelier.glossary !== 'function') return setG(null)
    void window.atelier.glossary(project.path).then(setG).catch(() => setG(null))
  }, [project.path])
  if (g === undefined) return <div />
  if (g === null)
    return (
      <RowGroup>
        <EmptyRow>{t('projectDocs.noGlossary')}</EmptyRow>
      </RowGroup>
    )
  return (
    <article className={cn(cardClass, 'doc max-w-[820px] px-6 py-5 text-[14px] leading-[23px]')}>
      <div className="mb-3 font-mono text-small text-muted-foreground">{g.file}</div>
      <ReactMarkdown>{g.text}</ReactMarkdown>
    </article>
  )
}

const MEMORY_TYPES: Record<string, string> = {
  user: t('projectDocs.memoryTypes.user'),
  feedback: t('projectDocs.memoryTypes.feedback'),
  project: t('projectDocs.memoryTypes.project'),
  reference: t('projectDocs.memoryTypes.reference'),
}

/**
 * A project's memory (Theo, 2026-10-14): what its sessions learnt while working — a remark per
 * file, as Claude Code keeps it, shared by every session of the project. The list on the left,
 * the remark on the right: to read it, correct it (its whole file), or remove it.
 */
export function ProjectMemory({ project, onCount }: { project: Project; onCount?: (n: number) => void }): React.JSX.Element {
  const [list, setList] = useState<Memory[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [removing, setRemoving] = useState(false)
  const read = (): void =>
    void window.atelier.memories(project.path).then((l) => {
      setList(l)
      onCount?.(l.length)
    })
  useEffect(read, [project.path])
  if (!list) return <div />
  if (list.length === 0)
    return (
      <RowGroup>
        <EmptyRow>{t('projectDocs.noMemory')}</EmptyRow>
      </RowGroup>
    )
  const shown = list.find((m) => m.file === open) ?? list[0]
  const pick = (file: string): void => {
    setOpen(file)
    setEditing(null)
    setRemoving(false)
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body text-muted-foreground">{t('projectDocs.memoryHint')}</p>
      <div className="grid grid-cols-[minmax(240px,320px)_1fr] gap-4">
        <RowGroup className="self-start">
          {list.map((m) => (
            <button
              key={m.file}
              onClick={() => pick(m.file)}
              className="bureau-rang flex min-h-11 w-full items-center gap-3 rounded-[var(--bureau-r-entree)] px-3 py-1.5 text-left"
              data-on={m.file === shown.file ? '' : undefined}
            >
              <RowIcon icon={Notebook} />
              {/* Its description reads as a sentence; its name is an identifier. */}
              <span className="flex min-w-0 flex-1 items-start gap-2">
                <span className="line-clamp-2 min-w-0 flex-1 text-body leading-snug text-[var(--strong-foreground)]">{m.description || m.name}</span>
                <span className="mt-0.5 flex shrink-0 flex-col items-end gap-0.5 text-caption text-muted-foreground">
                  {MEMORY_TYPES[m.type] && <span>{MEMORY_TYPES[m.type]}</span>}
                  {m.updated > 0 && <span title={fullDate(m.updated)}>{relativeTime(m.updated)}</span>}
                </span>
              </span>
            </button>
          ))}
        </RowGroup>
        <article className={cn(cardClass, 'min-w-0 px-6 py-5')}>
          <div className="mb-3 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-small text-muted-foreground">
              <span className="font-mono">{shown.file}</span>
              {shown.updated > 0 && <> · {t('projectDocs.memoryUpdated', { date: fullDate(shown.updated) })}</>}
            </span>
            {editing === null ? (
              <>
                <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-body" onClick={() => setEditing(shown.text)}>
                  <Pencil className="size-3.5" />
                  {t('projectDocs.edit')}
                </Button>
                {removing ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-7 text-body"
                    onClick={() =>
                      void window.atelier.removeMemory(project.path, shown.file).then(() => {
                        setRemoving(false)
                        setOpen(null)
                        read()
                      })
                    }
                  >
                    {t('projectDocs.confirmRemove')}
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-body text-muted-foreground" onClick={() => setRemoving(true)}>
                    <Trash2 className="size-3.5" />
                    {t('projectDocs.remove')}
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" className="h-7 text-body" onClick={() => setEditing(null)}>
                  {t('common.cancel')}
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-body"
                  onClick={() =>
                    void window.atelier.writeMemory(project.path, shown.file, editing).then(() => {
                      setEditing(null)
                      read()
                    })
                  }
                >
                  {t('projectDocs.save')}
                </Button>
              </>
            )}
          </div>
          {editing === null ? (
            <>
              {shown.description && <h3 className="mb-3 text-[15px] leading-[22px] font-semibold">{shown.description}</h3>}
              {/* Sessions wrap their remarks by hand: the breaks join, as Markdown says. */}
              <Prose text={shown.body} wrapped />
            </>
          ) : (
            <Textarea value={editing} onChange={(e) => setEditing(e.target.value)} rows={18} className="font-mono text-small" autoFocus />
          )}
        </article>
      </div>
    </div>
  )
}
