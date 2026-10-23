import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import type { ProjectSketch } from '../../shared/sketch'
import { formatReply } from '../../shared/reply'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RelativeTime } from '@/components/design/misc'
import { Og } from '@/components/bureau/og'
import { desktopSurface } from '@/components/bureau/windows'
import ChatThread, { MessengerStyle, Words } from './ChatThread'
import { Inline, optionLabel, skippedAnswer, splitContext, splitCost, splitQuestion, withOptions, type AskQuestion } from './AskView'
import { Prose } from '@/components/design/prose'
import StackLogo, { hasLogo } from './StackLogo'
import { readable } from './LinkField'
import { ChangesTool, FileReader } from './ProjectFiles'
import { SetupExplorer, answersOf, nowOf, useApply, usePhases, useSetup } from './SetupView'
import { useChat } from './useChat'

/**
 * Bringing a project into Jarvis, on the desktop (langage.md, « Le bureau »; Theo, 2026-10-24: « la DA OS Windows
 * Vista »): Vista's Aero Wizard — the round back arrow at the top left beside the assistant's name; the main instruction
 * in blue, the one thing this page asks; the content on white; the command area in grey at the bottom, « Suivant » and
 * « Annuler » at the right, where a task ends, and on its left where the setup stands. A choice is a command link: one
 * click answers, as Vista's. While Jarvis works, a light runs through the green bar.
 */

/** The frame of every page of the assistant: the back arrow, the main instruction, the page, the command area. */
function Assistant({
  instruction,
  lead,
  kicker,
  back,
  children,
  details,
  left,
  buttons,
}: {
  /** the main instruction: what this page asks, in blue */
  instruction: React.ReactNode
  lead?: React.ReactNode
  /** beside the back arrow: the step it is at */
  kicker?: React.ReactNode
  back?: { onClick: () => void; disabled: boolean }
  children: React.ReactNode
  /** under the page, when shown: what Jarvis says and what it changed */
  details?: React.ReactNode
  /** the command area's left: where the setup stands, « Afficher les détails » */
  left?: React.ReactNode
  buttons: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-[var(--bureau-encre)]">
      <header className="bureau-assistant-tete flex h-10 shrink-0 items-center gap-2.5 px-3">
        <button type="button" className="bureau-nav-rond grid size-[26px] place-items-center text-[14px] leading-none font-bold" disabled={!back || back.disabled} onClick={back?.onClick} aria-label={t('assistant.back')} title={t('assistant.back')}>
          ←
        </button>
        {/* The window's title bar names the assistant; here, the step it is at. */}
        {kicker && <span className="truncate text-[12.5px]">{kicker}</span>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-11 pt-3 pb-6">
        <div className="flex max-w-[680px] flex-col gap-1.5 pb-5">
          <h2 className="bureau-assistant-consigne text-[16px] leading-snug">{instruction}</h2>
          {lead && <div className="text-[12.5px] leading-relaxed text-[var(--bureau-encre-douce)]">{lead}</div>}
        </div>
        {children}
      </div>
      {details}
      <footer className="bureau-assistant-pied flex h-12 shrink-0 items-center gap-2 px-4">
        {left}
        <span className="flex-1" />
        {buttons}
      </footer>
    </div>
  )
}

/** A Vista command link: a green arrow, the choice in blue, its why under it; one click answers. */
function CommandLink({ title, note, cost, recommended, logos, onClick }: { title: string; note?: string; cost?: string; recommended?: boolean; logos?: string[]; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="bureau-liste-ligne group flex w-full items-start gap-2.5 px-2.5 py-2 text-left">
      <svg width="16" height="16" viewBox="0 0 16 16" className="mt-[2px] shrink-0" aria-hidden>
        <path d="M2 6.5h6.5V3l5.5 5-5.5 5V9.5H2z" fill="#3aa335" stroke="#24751f" strokeWidth="0.8" strokeLinejoin="round" />
      </svg>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-2 text-[14px] text-[#1e3287] group-hover:text-[#0a64d8]">
          {logos?.map((st) => <StackLogo key={st} stack={st} size={14} />)}
          <Inline text={title} />
          {recommended && <span className="text-[12px] text-[var(--bureau-encre-douce)]">({t('assistant.recommended')})</span>}
        </span>
        {note && (
          <span className="text-[12px] leading-relaxed text-[var(--bureau-encre-douce)]">
            <Inline text={note} />
          </span>
        )}
        {cost && (
          <span className="text-[12px] leading-relaxed text-[var(--bureau-encre-douce)]">
            <span className="text-etat-attention-texte">{t('questionDialog.cost')}</span> <Inline text={cost} />
          </span>
        )}
      </span>
    </button>
  )
}

/** A wizard's button: the era's light gel, at least 75 px as Windows set them. */
function WizardButton({ main = false, className, ...props }: React.ComponentProps<typeof Button> & { main?: boolean }): React.JSX.Element {
  return <Button variant={main ? 'gel' : 'outline'} size="sm" className={cn('h-7 min-w-[86px] px-3 text-[12px]', main && 'font-semibold', className)} {...props} />
}

/** XP's progress bar: `of` known, it fills; unknown, its green blocks run through it. */
function Bar({ value, of }: { value?: number; of?: number }): React.JSX.Element {
  const known = value !== undefined && of !== undefined && of > 0
  return (
    <div className="bureau-barre w-full max-w-[420px]" data-defile={known ? undefined : ''} role="progressbar" aria-valuenow={known ? value : undefined} aria-valuemax={known ? of : undefined}>
      <i style={known ? { width: `${Math.round((value / of) * 100)}%` } : undefined} />
    </div>
  )
}

type Repo = { path: string; name: string; touchedAt: number; inJarvis: string | null }
type Chosen = { path: string; name: string; stacks: string[] }
const home = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~')

/**
 * The assistant's first page: where the project's code is. Its repositories on this Mac in a list as the Explorer's,
 * the ones chosen above it — the first is the primary (where the foundation lives) —; « Parcourir… » for another
 * folder, « Nouveau dossier… » for a project not started. « Suivant > » makes the project and goes on to the interview.
 */
export function SetupStart({ onClose, onDone }: { onClose: () => void; onDone: (p: Project) => void }): React.JSX.Element {
  const [repos, setRepos] = useState<Repo[] | null>(null)
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [query, setQuery] = useState('')
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [making, setMaking] = useState(false)

  const load = (): void => void window.atelier.tunnel.repos().then(setRepos)
  useEffect(load, [])

  const choose = (path: string): void => {
    if (chosen.some((c) => c.path === path)) return
    setChosen((l) => [...l, { path, name: path.split('/').pop() ?? path, stacks: [] }])
    void window.atelier.tunnel.stacks(path).then((stacks) => setChosen((l) => l.map((c) => (c.path === path ? { ...c, stacks } : c))))
  }
  const pick = async (): Promise<void> => {
    const f = await window.atelier.tunnel.pick()
    if (!f) return
    if (f.isRepo) return choose(f.path)
    if (f.inside.length > 0) return f.inside.forEach(choose)
    await window.atelier.tunnel.makeRepo(f.path)
    choose(f.path)
  }
  const createFolder = async (): Promise<void> => {
    const r = await window.atelier.tunnel.newFolder(name)
    if (!r.ok) return setError(r.reason)
    setError('')
    setNaming(false)
    setName('')
    choose(r.path)
    load()
  }
  const go = async (): Promise<void> => {
    if (chosen.length === 0 || making) return
    setMaking(true)
    const p = await window.atelier.tunnel.create(chosen[0].path, chosen.slice(1).map((c) => c.path))
    setMaking(false)
    if (p) onDone(p)
    else setError(t('tunnel.failed'))
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (repos ?? []).filter((r) => !chosen.some((c) => c.path === r.path) && (!q || r.path.toLowerCase().includes(q)))
  }, [repos, chosen, query])

  return (
    <div
      className="contents"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void go()
      }}
    >
      <Assistant
        kicker={t('assistant.code')}
        instruction={t('tunnel.code.title')}
        lead={t('tunnel.code.lead')}
        buttons={
          <>
            <WizardButton main disabled={chosen.length === 0 || making} onClick={() => void go()}>
              {making ? t('assistant.making') : t('assistant.next')}
            </WizardButton>
            <WizardButton className="ml-2" onClick={onClose}>
              {t('common.cancel')}
            </WizardButton>
          </>
        }
      >
        <div className="flex max-w-[680px] flex-col gap-5 text-[12.5px]">
          {chosen.length > 0 && (
            <section className="flex flex-col gap-1.5">
              <span className="font-semibold">{t('assistant.chosen')}</span>
              <div className="bureau-liste flex flex-col">
                {chosen.map((c, i) => (
                  <div key={c.path} className="group/row flex min-h-9 items-center gap-2.5 border-b border-[#e3ecf6] px-2.5 py-1.5 last:border-b-0">
                    <Og name="folder" size={16} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">{c.name}</span>
                        {i === 0 && <span className="rounded-[2px] border border-[#9fbbd9] bg-[linear-gradient(#fbfdff,#e3edf8)] px-1.5 text-[10.5px] text-[#1f4f8f]">{t('tunnel.code.primary')}</span>}
                        {c.stacks.map((st) => (
                          <span key={st} className="flex items-center gap-1 text-[11.5px] text-[var(--bureau-encre-douce)]">
                            <StackLogo stack={st} size={12} />
                            {st}
                          </span>
                        ))}
                      </span>
                      <span className="truncate font-mono text-[11px] text-[var(--bureau-encre-douce)]">{home(c.path)}</span>
                    </span>
                    {i > 0 && (
                      <button type="button" className="text-[12px] text-[var(--bureau-lien)] opacity-0 group-hover/row:opacity-100 hover:underline" onClick={() => setChosen((l) => [c, ...l.filter((x) => x.path !== c.path)])}>
                        {t('tunnel.code.makePrimary')}
                      </button>
                    )}
                    <button type="button" className="bureau-ctl grid size-5 place-items-center text-[11px]" aria-label={t('tunnel.code.remove')} title={t('tunnel.code.remove')} onClick={() => setChosen((l) => l.filter((x) => x.path !== c.path))}>
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              {chosen.length > 1 && <p className="text-[12px] text-[var(--bureau-encre-douce)]">{t('tunnel.code.roles')}</p>}
            </section>
          )}

          <section className="flex flex-col gap-1.5">
            <span className="flex items-center gap-3">
              <span className="font-semibold">{t('assistant.onThisMac')}</span>
              <span className="flex-1" />
              <span className="bureau-saisie flex h-6 w-[220px] items-center gap-1.5 px-1.5">
                <Og name="magnifier" size={12} />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('tunnel.code.search')} className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-[var(--bureau-encre-pale)]" />
              </span>
            </span>
            <div className="bureau-liste flex flex-col">
              <div className="bureau-outils grid h-6 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_110px] items-center gap-3 px-2.5 text-[11.5px] text-[var(--bureau-encre-douce)]">
                <span>{t('assistant.col.name')}</span>
                <span>{t('assistant.col.where')}</span>
                <span>{t('assistant.col.touched')}</span>
              </div>
              <div className="flex max-h-[300px] flex-col overflow-y-auto" role="listbox">
                {repos === null ? (
                  <span className="flex items-center gap-3 px-2.5 py-3 text-[var(--bureau-encre-douce)]">
                    {t('tunnel.code.looking')}
                  </span>
                ) : shown.length === 0 ? (
                  <span className="px-2.5 py-3 text-[var(--bureau-encre-douce)] italic">{t('tunnel.code.none')}</span>
                ) : (
                  shown.slice(0, 60).map((r) => (
                    <button
                      key={r.path}
                      type="button"
                      role="option"
                      aria-selected={false}
                      disabled={r.inJarvis !== null}
                      onDoubleClick={() => choose(r.path)}
                      onClick={() => choose(r.path)}
                      title={r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path)}
                      className={cn('bureau-liste-ligne grid h-[26px] shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_110px] items-center gap-3 px-2.5 text-left', r.inJarvis && 'opacity-50')}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Og name="folder" size={14} />
                        <span className="truncate">{r.name}</span>
                      </span>
                      <span className="truncate text-[11.5px] text-[var(--bureau-encre-douce)]">
                        {r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path.slice(0, r.path.lastIndexOf('/') + 1))}
                      </span>
                      <span className="text-[11.5px] text-[var(--bureau-encre-douce)]">{r.touchedAt > 0 ? <RelativeTime date={new Date(r.touchedAt).toISOString()} /> : ''}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
            <span className="flex flex-wrap items-center gap-2 pt-1">
              <WizardButton className="min-w-0 gap-1.5" onClick={() => void pick()}>
                <Og name="folder-open" size={14} />
                {t('assistant.browse')}
              </WizardButton>
              {naming ? (
                <span className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && name.trim()) void createFolder()
                      if (e.key === 'Escape') setNaming(false)
                    }}
                    placeholder={t('tunnel.code.newName')}
                    className="bureau-saisie h-7 w-[200px] px-2 text-[12px] outline-none placeholder:text-[var(--bureau-encre-pale)]"
                  />
                  <WizardButton className="min-w-0" disabled={!name.trim()} onClick={() => void createFolder()}>
                    {t('tunnel.code.create')}
                  </WizardButton>
                </span>
              ) : (
                <WizardButton className="min-w-0 gap-1.5" onClick={() => setNaming(true)}>
                  <Og name="folder--plus" size={14} />
                  {t('assistant.newFolder')}
                </WizardButton>
              )}
            </span>
          </section>
          {error && (
            <p className="flex items-center gap-2 text-[12.5px] text-etat-danger-texte">
              <Og name="exclamation" size={14} />
              {error}
            </p>
          )}
        </div>
      </Assistant>
    </div>
  )
}

/**
 * The interview, page by page: the chapters the session declared down the column, the open one in bold with its points
 * counted; the page is the question on the table — its choices in round buttons, your own words under them —, or what
 * Jarvis is doing with the green blocks running, or the skeleton being laid, or the last page. « Afficher les détails »
 * opens the conversation and the files the setup changed under the page, as an installer shows its log.
 */
export function SetupAssistant({ project, revision = false, onClose }: { project: Project; revision?: boolean; onClose: () => void }): React.JSX.Element {
  const setup = useSetup(project.path, revision)
  const { session, failure, asks, setAsks, sketch, changed, applied, setApplied, start, stop, done } = setup
  const [details, setDetails] = useState(false)
  const [tab, setTab] = useState<'conversation' | 'changes'>('conversation')
  return (
    <MessengerStyle.Provider value>
      {session ? (
        <Interview
          project={project}
          chatKey={session.key}
          cwd={session.cwd}
          folder={session.folder}
          alive={session.alive}
          ask={asks[0] ?? null}
          sketch={sketch}
          done={done}
          changed={changed}
          applied={applied}
          onApplied={setApplied}
          onSent={(qid) => setAsks((l) => l.filter((x) => x.qid !== qid))}
          onResume={start}
          onClose={onClose}
          details={
            details && (
              <section className="flex h-[42%] min-h-[180px] shrink-0 flex-col border-t border-[#a9c1dc] bg-[#f4f8fc]" aria-label={t('assistant.details')}>
                <nav className="bureau-onglets flex h-8 shrink-0 items-end gap-0.5 px-3" role="tablist">
                  {(['conversation', 'changes'] as const).map((v) => (
                    <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className="bureau-onglet flex h-7 items-center gap-1.5 px-3 text-[12px]">
                      <Og name={v === 'conversation' ? 'balloons' : 'document--pencil'} size={14} />
                      {v === 'conversation' ? t('assistant.conversation') : t('assistant.changes', { count: changed })}
                    </button>
                  ))}
                  <span className="flex-1" />
                  <span className="self-center">
                    {session.alive ? (
                      <WizardButton className="h-6 min-w-0" onClick={stop}>
                        {t('discussion.stop')}
                      </WizardButton>
                    ) : (
                      <WizardButton className="h-6 min-w-0" onClick={start}>
                        {t('setupView.resume')}
                      </WizardButton>
                    )}
                  </span>
                </nav>
                <div className="min-h-0 flex-1 overflow-hidden border-t border-[#9fbbd9] bg-white">
                  {tab === 'conversation' ? (
                    <ChatThread chatKey={session.key} project={project.path} cwd={session.cwd} folder={session.folder} ask={null} onOpenInside={(u) => desktopSurface.current?.openUrl(u, project.path)} />
                  ) : (
                    <ChangesTool cwd={session.cwd} live={session.alive} />
                  )}
                </div>
              </section>
            )
          }
          left={
            <button type="button" aria-expanded={details} onClick={() => setDetails((d) => !d)} className="flex items-center gap-1.5 text-[12px] text-[var(--bureau-lien)] hover:underline">
              <span className="bureau-plus">{details ? '−' : '+'}</span>
              {details ? t('assistant.hideDetails') : t('assistant.showDetails')}
            </button>
          }
        />
      ) : (
        <Assistant
          kicker={t('assistant.code')}
          instruction={t('assistant.starting')}
          buttons={<WizardButton onClick={onClose}>{t('common.close')}</WizardButton>}
        >
          {failure ? (
            <p className="flex items-center gap-2 text-[12.5px] text-etat-danger-texte">
              <Og name="exclamation" size={14} />
              {failure}
            </p>
          ) : (
            <div className="flex flex-col gap-3 text-[12.5px]">
              <span>{t('setupView.reading')}</span>
              <Bar />
            </div>
          )}
        </Assistant>
      )}
    </MessengerStyle.Provider>
  )
}

function Interview({
  project,
  chatKey,
  cwd,
  folder,
  alive,
  ask,
  sketch,
  done,
  changed,
  applied,
  onApplied,
  onSent,
  onResume,
  onClose,
  details,
  left,
}: {
  project: Project
  chatKey: string
  cwd: string
  folder: string
  alive: boolean
  ask: { qid: string; questions: AskQuestion[] } | null
  sketch: ProjectSketch
  done: boolean
  changed: number
  applied: string | null
  onApplied: (url: string) => void
  onSent: (qid: string) => void
  onResume: () => void
  onClose: () => void
  details: React.ReactNode
  left: React.ReactNode
}): React.JSX.Element {
  const { s } = useChat(chatKey, project.path)
  const chapters = sketch.chapters.filter((c) => c.state !== 'skipped')
  const active = chapters.find((c) => c.state === 'active')
  const sent = answersOf(s.items)
  usePhases(project.path, sent, active?.name ?? '')

  // The round on the table, one question a page; its answers go out together, as everywhere.
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [look, setLook] = useState<number | null>(null)
  useEffect(() => {
    setI(0)
    setAnswers({})
    setLook(null)
  }, [ask?.qid])
  const q = look === null && ask ? withOptions(ask.questions[i]) : null
  // What « Suivant » sends: your own words, or the boxes ticked when several answers go together. One choice among
  // several is a command link: its click answers.
  const multi = q?.multiSelect === true && !q.input
  const [picked, setPicked] = useState<string[]>([])
  const [own, setOwn] = useState('')
  const [more, setMore] = useState(false)
  useEffect(() => {
    if (!q) return
    setPicked(multi ? q.options.filter((o) => o.recommended === true).map((o) => optionLabel(o.label)) : [])
    setOwn(answers[i] ?? '')
    setMore(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask?.qid, i, look])
  const draft = own.trim() || (multi ? picked.join(' · ') : '')
  const parts = q ? splitQuestion(q) : null
  const context = parts ? splitContext(parts.context) : null
  const qLead = q?.lead?.trim() || context?.lead || ''
  const qRest = q?.lead?.trim() ? (parts?.context ?? '') : (context?.rest ?? '')
  const answer = (r: string): void => {
    if (!ask || !r) return
    const all = { ...answers, [i]: r }
    setAnswers(all)
    const next = ask.questions.findIndex((_, k) => !all[k])
    if (next >= 0) return setI(next)
    void window.atelier.replyAsk(folder, ask.qid, formatReply(ask.questions, all))
    onSent(ask.qid)
  }
  const back = (): void => {
    if (look !== null) return setLook(Math.max(0, look - 1))
    if (q && i > 0) return setI(i - 1)
    if (sent.length) setLook(sent.length - 1)
  }
  const canBack = look !== null ? look > 0 : (q !== null && i > 0) || sent.length > 0
  const forward = (): void => {
    if (look === null) return
    setLook(look + 1 < sent.length ? look + 1 : null)
  }
  const looked = look === null ? null : sent[look]

  const { said, doing, helpers } = nowOf(s.items, cwd)
  const working = s.busy || helpers !== '' || s.items.some((x) => (x.kind === 'tools' && x.calls.some((c) => c.status === 'running')) || (x.kind === 'agent' && x.working === true))
  const first = said.split(/\n\s*\n/)[0] ?? ''
  const creating = chapters.some((c) => c.name === 'Créer' && c.state === 'active')
  const [file, setFile] = useState<string | null>(null)

  // The open chapter's points, ticked as soon as the question naming one is answered.
  const answeredBoxes = new Set(sent.filter((a) => a.box && a.answer).map((a) => a.box as string))
  const pointsOf = (name: string): string | undefined => {
    const boxes = (sketch.boxes ?? []).filter((b) => b.chapter === name)
    if (boxes.length === 0) return undefined
    const filled = boxes.filter((b) => b.state === 'read' || b.state === 'answered' || answeredBoxes.has(b.label)).length
    return t('assistant.points', { filled, total: boxes.length })
  }
  const at = active ? chapters.indexOf(active) + 1 : chapters.filter((c) => c.state === 'done').length
  const finished = chapters.filter((c) => c.state === 'done').length
  // Where the setup stands, in the command area's left as Vista's installers said it: the step, its name, a bar.
  const progress = chapters.length > 0 && (
    <span className="flex min-w-0 items-center gap-2.5 text-[12px] text-[var(--bureau-encre-douce)]" title={chapters.map((c) => `${c.state === 'done' ? '✓' : c.state === 'active' ? '▸' : '·'} ${c.name}`).join('\n')}>
      <span className="w-[110px] shrink-0">
        <Bar value={finished} of={chapters.length} />
      </span>
      <span className="truncate">
        {t('setupView.stage', { n: Math.max(1, at), total: chapters.length })}
        {active && ` : ${active.name}`}
        {active && pointsOf(active.name) && ` (${pointsOf(active.name)})`}
      </span>
    </span>
  )

  // Enter answers, as a wizard's default button.
  const page = useRef<HTMLDivElement>(null)
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'Enter' && !e.shiftKey && q && draft) {
      e.preventDefault()
      answer(draft)
    }
  }

  // Your own words: a wizard has no composer under it, so the field is on the page, labelled; « Suivant » sends it.
  const ownField = q && (
    <label className="flex flex-col gap-1">
              <span className="text-[12px] text-[var(--bureau-encre-douce)]">{q.input?.placeholder ?? (q.options.length ? t('assistant.own') : t('round.own'))}</span>
              <input value={own} autoFocus={Boolean(q.input) || q.options.length === 0} onChange={(e) => setOwn(e.target.value)} className="bureau-saisie h-7 max-w-[520px] px-2 text-[13px] outline-none" />
            </label>
  )
  const finishing = done && !q && look === null
  const apply = useApply(project.path, onApplied)
  const buttons = finishing ? (
    <WizardButton main onClick={onClose}>
      {t('assistant.finish')}
    </WizardButton>
  ) : (
    <>
      {look !== null ? (
        <WizardButton main onClick={forward}>
          {look + 1 < sent.length ? t('assistant.next') : t('setupView.toCurrent')}
        </WizardButton>
      ) : (
        <WizardButton main disabled={!q || !draft} onClick={() => answer(draft)} title={!q ? t('assistant.waitJarvis') : !multi && !draft ? t('assistant.pickOne') : undefined}>
          {t('assistant.next')}
        </WizardButton>
      )}
      <WizardButton className="ml-2" onClick={onClose} title={t('assistant.closeWhy')}>
        {t('common.close')}
      </WizardButton>
    </>
  )

  return (
    <Assistant
      back={{ onClick: back, disabled: !canBack }}
      kicker={finishing ? t('assistant.doneKicker') : looked ? t('assistant.sentKicker') : [active?.name ?? t('setupSession.title'), q && ask && ask.questions.length > 1 ? t('assistant.questionOf', { n: i + 1, total: ask.questions.length }) : ''].filter(Boolean).join(' · ')}
      instruction={finishing ? t('setupView.readyTitle', { name: project.name }) : looked ? <Inline text={looked.question} /> : q && parts ? <Inline text={parts.question} /> : creating ? t('setupView.skeleton.title') : t('assistant.working')}
      lead={finishing ? t('assistant.doneLead') : looked ? t('setupView.sentAnswer') : q ? (qLead ? <Inline text={qLead} /> : undefined) : active?.note ? <Inline text={active.note} /> : undefined}
      details={details}
      left={
        <>
          {progress}
          {left}
        </>
      }
      buttons={buttons}
    >
      <div ref={page} onKeyDown={onKey} className="flex max-w-[680px] flex-col gap-4 text-[12.5px]">
        {looked ? (
          <div className="flex flex-col gap-1 border-l-2 border-[#b8d6fb] pl-3 text-[13px]">
            {(readable(looked.answer) || '—').split(' · ').map((part, k) => (
              <span key={k}>
                <Inline text={part} />
              </span>
            ))}
          </div>
        ) : q ? (
          <div key={`${ask?.qid}:${i}`} className="anim-arrive flex flex-col gap-4">
            {qRest && (
              <div className="flex flex-col gap-2">
                <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className="flex items-center gap-1.5 self-start text-[12px] text-[var(--bureau-lien)] hover:underline">
                  <span className="bureau-plus">{more ? '−' : '+'}</span>
                  {more ? t('round.lessDetail') : t('round.moreDetail')}
                </button>
                {more && <Prose text={qRest} className="text-[12.5px]" />}
              </div>
            )}
            {/* A piece of information asked (a link): its field first, the way in; the choices after, the ways out. */}
            {q.input && ownField}
            {/* One answer: command links, a click answers. Several: boxes to tick, then « Suivant ». */}
            {q.options.length > 0 && (
              <div className="-mx-2.5 flex flex-col gap-0.5">
                {q.options.map((o) => {
                  const name = optionLabel(o.label)
                  const { why, cost } = o.cost ? { why: o.why ?? o.description ?? '', cost: o.cost } : splitCost(o.why ?? o.description ?? '')
                  return multi ? (
                    <label key={o.label} className="bureau-liste-ligne flex cursor-pointer items-start gap-2.5 px-2.5 py-2">
                      <input type="checkbox" className="mt-[3px]" checked={picked.includes(name)} onChange={() => setPicked((l) => (l.includes(name) ? l.filter((x) => x !== name) : [...l, name]))} />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-[13px]">
                          <Inline text={name} />
                          {o.recommended && <span className="ml-1.5 text-[12px] text-[var(--bureau-encre-douce)]">({t('assistant.recommended')})</span>}
                        </span>
                        {why && (
                          <span className="text-[12px] text-[var(--bureau-encre-douce)]">
                            <Inline text={why} />
                          </span>
                        )}
                      </span>
                    </label>
                  ) : (
                    <CommandLink key={o.label} title={name} note={why} cost={cost} recommended={o.recommended === true} logos={(o.stacks ?? []).filter(hasLogo)} onClick={() => answer(name)} />
                  )
                })}
              </div>
            )}
            {!q.input && ownField}
            <button type="button" onClick={() => answer(skippedAnswer(q))} className="flex items-center gap-1.5 self-start text-[12px] text-[var(--bureau-lien)] hover:underline">
              <Og name="information" size={14} />
              {t('assistant.skip')}
            </button>
          </div>
        ) : creating ? (
          <div className="flex flex-col gap-3">
            <span>{t('setupView.skeleton.title')}</span>
            {(() => {
              const laid = sketch.tree.filter((l) => l.state === 'done').length
              const counted = sketch.tree.some((l) => l.state !== 'planned')
              return (
                <>
                  <Bar value={counted ? laid : undefined} of={counted ? sketch.tree.length : undefined} />
                  <span className="truncate text-[12px] text-[var(--bureau-encre-douce)]">{s.busy ? doing : ''}</span>
                </>
              )
            })()}
            <div className="flex items-start gap-3">
              <div className="bureau-liste h-[46vh] w-[340px] shrink-0 overflow-hidden">
                <SetupExplorer project={project.path} s={sketch} open={file} onOpen={setFile} />
              </div>
              {file && (
                <div className="bureau-liste flex h-[46vh] min-w-0 flex-1 flex-col overflow-hidden">
                  <div className="bureau-outils flex h-7 shrink-0 items-center gap-2 px-2 text-[12px]">
                    <span className="min-w-0 flex-1 truncate font-mono">{file}</span>
                    <button type="button" className="bureau-ctl grid size-5 place-items-center text-[11px]" onClick={() => setFile(null)} aria-label={t('common.close')}>
                      ✕
                    </button>
                  </div>
                  <FileReader cwd={cwd} path={file} />
                </div>
              )}
            </div>
          </div>
        ) : finishing ? (
          <div className="flex flex-col gap-5">
            {first && (
              <p className="text-[13px] leading-relaxed">
                <Inline text={first} />
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {chapters
                .filter((c) => c.state === 'done')
                .map((c) => (
                  <li key={c.name} className="flex items-start gap-2">
                    <Og name="tick" size={14} className="mt-[1px]" />
                    <span className="flex min-w-0 flex-col">
                      <span className="font-semibold">{c.name}</span>
                      {c.note && <span className="text-[var(--bureau-encre-douce)]">{c.note}</span>}
                    </span>
                  </li>
                ))}
            </ul>
            {(changed > 0 || applied !== null) && <Apply apply={apply} changed={changed} applied={applied} />}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {first ? (
              <div key={first} className="text-[13px] leading-relaxed">
                <Words text={first} size={13} reveal="stagger" ctx={{ cwd, links: {}, chatKey, project: project.path }} />
              </div>
            ) : (
              <span>{t('setupView.reading')}</span>
            )}
            {alive ? (
              <>
                <Bar />
                <span className="truncate text-[12px] text-[var(--bureau-encre-douce)]" title={helpers || doing}>
                  {helpers ? `${t('setupView.helpers')} ${helpers}` : working ? doing || t('chatView.working') : t('assistant.yourTurn')}
                </span>
              </>
            ) : (
              <span className="flex items-center gap-3">
                <span className="text-[var(--bureau-encre-douce)]">{t('setupView.stopped')}</span>
                <WizardButton className="min-w-0" onClick={onResume}>
                  {t('setupView.resume')}
                </WizardButton>
              </span>
            )}
          </div>
        )}
      </div>
    </Assistant>
  )
}

/** The last page's one thing to do: applying what the setup changed — a pull request, or a new GitHub repository. */
function Apply({ apply: a, changed, applied }: { apply: ReturnType<typeof useApply>; changed: number; applied: string | null }): React.JSX.Element {
  if (applied !== null && changed === 0)
    return (
      <p className="flex items-center gap-2">
        <Og name="tick-circle" size={16} />
        <span className="flex-1">{applied ? t('setupView.applied') : t('setupView.appliedLocal')}</span>
        {applied && (
          <WizardButton className="min-w-0" onClick={() => window.open(applied, '_blank')}>
            {t('setupView.openPr')}
          </WizardButton>
        )}
      </p>
    )
  return (
    <fieldset className="flex flex-col gap-3 rounded-[3px] border border-[#b7cde6] px-4 pt-1 pb-3">
      <legend className="px-1 font-semibold text-[#1f4f8f]">{t('assistant.applyTitle')}</legend>
      {a.step === 'confirm' && a.preview && !a.preview.remote && a.owners.length > 0 ? (
        <>
          <span>{t('setupView.publishTitle')}</span>
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-[var(--bureau-encre-douce)]">{t('setupView.publishOwner')}</span>
            {a.owners.map((o) => (
              <label key={o} className="flex items-center gap-1.5">
                <input type="radio" checked={o === a.owner} onChange={() => a.setOwner(o)} />
                <span className="font-mono text-[12px]">{o}</span>
              </label>
            ))}
          </span>
          <span className="font-mono text-[12px] text-[var(--bureau-encre-douce)]">
            github.com/{a.owner}/{a.name}
          </span>
          <span className="flex flex-wrap items-center gap-3">
            {(['private', 'public'] as const).map((v) => (
              <label key={v} className="flex items-center gap-1.5">
                <input type="radio" checked={v === a.visibility} onChange={() => a.setVisibility(v)} />
                {v === 'private' ? t('setupView.publishPrivate') : t('setupView.publishPublic')}
              </label>
            ))}
            <span className="flex-1" />
            <WizardButton className="min-w-0" onClick={a.apply}>
              {t('setupView.localOnly')}
            </WizardButton>
            <WizardButton main className="min-w-0" disabled={!a.owner} onClick={a.publish}>
              {t('setupView.publish')}
            </WizardButton>
          </span>
        </>
      ) : a.step === 'confirm' && a.preview ? (
        <>
          <span>{a.preview.dirty ? t('setupView.applyDirty') : t('setupView.applyConfirm', { count: a.preview.commits, folders: a.preview.folders.join(', '), base: a.preview.base })}</span>
          <span className="flex justify-end gap-2">
            <WizardButton onClick={() => a.setStep('idle')}>{t('common.cancel')}</WizardButton>
            {!a.preview.dirty && (
              <WizardButton main className="min-w-0" onClick={a.apply}>
                {t('setupView.apply')}
              </WizardButton>
            )}
          </span>
        </>
      ) : (
        <>
          <span className={cn(a.failure && 'text-etat-danger-texte')}>
            {a.step === 'applying' ? (a.preview && !a.preview.remote ? t('setupView.publishing') : t('setupView.applying')) : a.failure || t('setupView.changedCount', { count: changed })}
          </span>
          {a.step === 'applying' ? (
            <Bar />
          ) : (
            <span className="flex justify-end">
              <WizardButton main className="min-w-0" onClick={a.confirm}>
                {t('setupView.applyChanges')}
              </WizardButton>
            </span>
          )}
        </>
      )}
    </fieldset>
  )
}
