// A project's Design page: the canvas of what `.jarvis/design/` holds, or the design tool on its file.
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
import { Tabs } from '@/components/ui/tabs'
import { CanvasPane } from '@/components/canvas/canvasPane'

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

type View = 'canvas' | 'editor'
/** The view each project's Design page was left on, for this launch; a session drawing in the tool asks for it. */
const views = new Map<string, View>()
const asked = new Set<() => void>()
/** The project's Design page on the design tool: a session draws there (main/designEditor.ts's relay). */
export function showDesignEditor(project: string): void {
  views.set(project, 'editor')
  for (const f of asked) f()
}

/**
 * The Design page (Theo, 2026-11-05: « avoir un Design dans le scope du projet »), on two views: the canvas
 * (components/canvas/, docs/design/canvas.md) — the pages, images and tokens a session put in `.jarvis/design/`, side by
 * side —, the default; the design tool — OpenPencil on `.jarvis/design/design.op` — while the design skill still draws
 * there (Theo, 2026-11-15: « la toile doit rester ultra flexible en fonction de ce que Jarvis crée »).
 */
export function DesignPage({ project, onOpen }: { project: Project; onOpen: (p: Panel) => void }): React.JSX.Element {
  const [view, setView] = useState<View>(views.get(project.path) ?? 'canvas')
  useEffect(() => {
    const f = (): void => setView(views.get(project.path) ?? 'canvas')
    asked.add(f)
    return () => void asked.delete(f)
  }, [project.path])
  const choose = (v: View): void => {
    views.set(project.path, v)
    setView(v)
  }
  const tabs = (
    <Tabs<View> label={t('canvas.views')} role="radio" value={view} onChange={choose} tabs={[{ id: 'canvas', name: t('canvas.view.canvas') }, { id: 'editor', name: t('canvas.view.editor') }]} />
  )
  if (view === 'editor') return <DesignEditor project={project} onOpen={onOpen} tabs={tabs} />
  return (
    <>
      <PageHeader size="shell" mark={<PAGE_ICON.design />} title={t('shell.design')} sub={project.name} right={tabs} />
      <CanvasPane project={project} onOpen={onOpen} />
    </>
  )
}

/** The design tool over the whole page, a canvas needing the room; above it, what the design already holds, each piece opened beside. */
function DesignEditor({ project, onOpen, tabs }: { project: Project; onOpen: (p: Panel) => void; tabs: React.ReactNode }): React.JSX.Element {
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
          <div className="flex items-center gap-2">
            {tabs}
            {url && (
              <Button variant="quiet" size="icon-sm" type="button" onClick={() => void window.atelier.popOut(url, `${t('shell.design')} · ${project.name}`, 'design')} title={t('shell.panel.popOut')} aria-label={t('shell.panel.popOut')}>
                <PopOut className="size-4" />
              </Button>
            )}
          </div>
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
