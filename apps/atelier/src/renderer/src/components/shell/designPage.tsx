// A project's Design page: the design tool on its file, under what `.jarvis/design/` already holds.
import { useEffect, useState } from 'react'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Loader2, PopOut } from '@/components/ui/icons'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/section-header'
import Browser from '@/components/shell/browser'
import type { Panel } from '@/components/shell/place'

/**
 * The design tool in the person's language: its own settings (OpenPencil keeps them in the page's storage) get
 * `fr` once, when no language was ever chosen there; a choice made in the tool afterwards stays.
 */
const SETUP = `(() => {
  const key = 'openpencil-rust-web-settings::anon'
  let s = {}
  try { s = JSON.parse(localStorage.getItem(key) || '{}') } catch {}
  if (s.locale) return false
  localStorage.setItem(key, JSON.stringify({ version: 1, ...s, locale: 'fr' }))
  return true
})()`

/** Where the design lives in the project, as its strip names it. */
const DIR = '.jarvis/design'

/** The pieces of `.jarvis/design/` a person looks at, by the file that holds each, the page that shows it first. */
const PIECES: ['decisions' | 'moodboard' | 'directions' | 'brand' | 'tokens' | 'components', string[]][] = [
  ['decisions', ['design.md']],
  ['moodboard', ['moodboard/index.html', 'moodboard.md']],
  ['directions', ['directions/index.html']],
  ['brand', ['brand.html', 'brand.md']],
  ['tokens', ['tokens/index.html', 'tokens/semantic.tokens.json']],
  ['components', ['components.md']],
]

/**
 * The Design page (Theo, 2026-11-05: « avoir un Design dans le scope du projet »): the design tool — OpenPencil, on
 * `.jarvis/design/design.op` — over the whole page, a canvas needing the room; above it, what the design already
 * holds, each piece opened beside; its own window from the head. A session that draws opens this page.
 */
export function DesignPage({ project, onOpen }: { project: Project; onOpen: (p: Panel) => void }): React.JSX.Element {
  const [at, setAt] = useState<{ url: string } | { missing: true } | { failed: true } | null>(null)
  const [files, setFiles] = useState<string[]>([])
  useEffect(() => {
    let live = true
    setAt(null)
    void window.atelier.openDesign(project.path).then((r) => live && setAt(r))
    const read = (): void => void window.atelier.designFiles(project.path).then((f) => live && setFiles(f)).catch(() => undefined)
    read()
    const timer = setInterval(read, 3000)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [project.path])
  const pieces = PIECES.flatMap(([id, paths]) => {
    const file = paths.find((p) => files.includes(p))
    return file ? [{ id, file }] : []
  })
  const url = at && 'url' in at ? at.url : ''
  return (
    <>
      <PageHeader
        size="shell"
        mark={<PAGE_ICON.design />}
        title={t('shell.design')}
        sub={project.name}
        right={
          url && (
            <Button variant="quiet" size="icon-sm" type="button" onClick={() => void window.atelier.popOut(url, `${t('shell.design')} · ${project.name}`, 'design')} title={t('shell.panel.popOut')} aria-label={t('shell.panel.popOut')}>
              <PopOut className="size-4" />
            </Button>
          )
        }
      />
      {pieces.length > 0 && (
        <nav aria-label={t('designPage.pieces')} className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-subtle px-3 [scrollbar-width:none]">
          <span className="mr-1 shrink-0 text-xs text-faint">{DIR}</span>
          {pieces.map((p) => (
            <Button key={p.id} variant="quiet" size="xs" type="button" className="shrink-0" title={p.file} onClick={() =>
                // A text is read (its Markdown), a page is shown.
                onOpen(p.file.endsWith('.md') ? { kind: 'doc', project: project.path, file: `${DIR}/${p.file}`, title: t(`designPage.piece.${p.id}`) } : { kind: 'page', url: `file://${project.path}/${DIR}/${p.file}`, project: project.path })
              }>
              {t(`designPage.piece.${p.id}`)}
            </Button>
          ))}
        </nav>
      )}
      <div className="flex min-h-0 flex-1 flex-col">
        {url ? (
          <Browser url={url} bare setup={SETUP} ticket="discussion-design" />
        ) : (
          <EmptyState icon={at ? PAGE_ICON.design : Loader2}>{!at ? t('shell.panel.designStarting') : 'failed' in at ? t('shell.panel.designFailed') : t('shell.panel.designMissing')}</EmptyState>
        )}
      </div>
    </>
  )
}
