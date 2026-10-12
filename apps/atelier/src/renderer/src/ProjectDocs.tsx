import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { RowGroup, EmptyRow } from '@/components/design/settings'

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
            className={cn('flex w-full items-start gap-3 px-3 py-2 text-left hover:bg-accent', d.file === shown.file && 'bg-accent')}
          >
            <span className="w-8 shrink-0 font-mono text-note text-muted-foreground">{String(d.number).padStart(3, '0')}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-ui leading-snug">{d.title}</span>
              {d.status && <span className="mt-0.5 block truncate text-note text-muted-foreground">{d.status}</span>}
            </span>
          </button>
        ))}
      </RowGroup>
      <article className="doc min-w-0 rounded-md border bg-card px-6 py-5 text-[14px] leading-[23px]">
        <div className="mb-3 font-mono text-note text-muted-foreground">{shown.file}</div>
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
    <article className="doc max-w-[820px] rounded-md border bg-card px-6 py-5 text-[14px] leading-[23px]">
      <div className="mb-3 font-mono text-note text-muted-foreground">{g.file}</div>
      <ReactMarkdown>{g.text}</ReactMarkdown>
    </article>
  )
}
