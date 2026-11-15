import { useEffect, useRef, useState } from 'react'
import { claimed } from './components/mission/ticketClaims'
import type { Survey, Project, GhState } from '../../shared/types'
import LinkChooser from './components/shell/linkChooser'
import Shell from './components/shell/shell'
import { DesktopToast } from '@/components/ui/toast'
import { ErrorDialog } from '@/components/shell/errorDialog'
import { navigation, isProjectTool, OPEN_TICKET } from '@/lib/navigation'
import { gigabytes } from '../../shared/format'
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import ProjectPage from './components/project/page'
import { FOUNDATION_VERSION } from '../../shared/foundationVersion'
import { SetupAssistant } from './components/setup/wizard'
import { SetupStart } from '@/components/setup/start'
import ClaudeOffline from './components/shell/claudeOffline'
import SettingsWindow, { openSettings } from './components/settings/window'
import { useUpdateState } from '@/components/settings/jarvis'
import { newer } from '../../shared/update'
import CommandPalette from './components/shell/commandPalette'
import { nameToGreet } from './components/shell/homeSay'
import { t } from '../../shared/i18n'
import { shouldShowOnboarding } from '../../shared/onboarding'
import { Onboarding } from '@/components/onboarding/onboarding'
import { showDesignEditor } from '@/components/shell/designPage'

/** 'Later' on the version balloon, remembered per project for the version it was said for. */
const LATER = 'jarvis.foundationVersion.later'
const laterFor = (path: string): number => {
  try {
    return Number((JSON.parse(localStorage.getItem(LATER) ?? '{}') as Record<string, number>)[path] ?? 0)
  } catch {
    return 0
  }
}
const rememberLater = (path: string): void => {
  try {
    const m = JSON.parse(localStorage.getItem(LATER) ?? '{}') as Record<string, number>
    localStorage.setItem(LATER, JSON.stringify({ ...m, [path]: FOUNDATION_VERSION }))
  } catch {
    /* nothing to remember */
  }
}

/** The version whose update balloon was clicked or closed: it isn't told again. */
const UPDATE_SEEN = 'jarvis.update.balloon'
const updateSeen = (): string | null => {
  try {
    return localStorage.getItem(UPDATE_SEEN)
  } catch {
    return null
  }
}
const rememberUpdate = (version: string): void => {
  try {
    localStorage.setItem(UPDATE_SEEN, version)
  } catch {
    /* told again next time */
  }
}

/**
 * Jarvis in one window shaped as Discord (GLOSSARY.md, 'The screen', 2026-10-27; the desktop of 2026-10-24 is no longer
 * mounted): this reads the projects, listens to what the main process says, and draws the shell (shell/shell.tsx), with what
 * floats over it — ⌘K, the balloons, the error box.
 */
export default function App(): React.JSX.Element {
  // A newer Jarvis.app to install: a toast over the bar,
  // once per version — its ✕ or a click is remembered for that version; a click opens the settings on Jarvis's update.
  const updateState = useUpdateState()
  const updateDue = !!(updateState?.phase === 'ready' || (updateState?.latest && !updateState.dev && newer(updateState.latest, updateState.current.version)))
  const updateTold = useRef<string | null>(null)
  useEffect(() => {
    const u = updateState
    if (!u?.latest || !updateDue) return
    const version = `v${u.latest}`
    if (updateTold.current === version || updateSeen() === version) return
    updateTold.current = version
    const seen = (id: string | number): void => {
      rememberUpdate(version)
      toast.dismiss(id)
    }
    toast.custom(
      (id) => (
        <DesktopToast
          title={t('app.updateTitle')}
          line={`${u.phase === 'ready' ? t('app.updateReadyLine', { version }) : t('app.updateLine', { version })} ${t('app.updateBalloon')}`}
          onOpen={() => {
            seen(id)
            openSettings('jarvis')
          }}
          onClose={() => seen(id)}
        />
      ),
      { duration: 30_000, unstyled: true },
    )
  }, [updateDue])

  // The project of the moment, for ⇧⌘N: the one of the last mission opened. Remembered.
  const projectPath = useRef<string | null>(
    (() => {
      try {
        return localStorage.getItem('atelier.project')
      } catch {
        return null
      }
    })(),
  )
  // A mission is its window; a new one, a new mission's.
  const showMission = (project: string, session: string | null, fresh = false): void => {
    try {
      localStorage.setItem('atelier.project', project)
    } catch {
      /* private window: not remembered */
    }
    projectPath.current = project
    const desk = navigation.current
    if (!desk) return
    if (session && !fresh) desk.openMission(project, session)
    else desk.startDiscussion(project)
  }
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Bringing a project in, or analysing it again, is the setup assistant's window (langage.md, 'The desktop').
  const newProject = (): void => navigation.current?.openApp('setup')
  const setUp = (p: Project, revision = false): void => navigation.current?.openApp(revision ? 'revise' : 'setup', p.path)
  // 'Do the setup' in a discussion: its setup opens.
  useEffect(
    () =>
      window.atelier.onSetupOpen((path) => {
        void window.atelier.projects().then((l) => {
          const p = l.find((x) => x.path === path)
          if (p) setUp(p)
        })
      }),
    [],
  )
  // A foundation written for an older version of what Jarvis expects (shared/foundationVersion.ts): XP's balloon
  // offers to analyse the project again, once per project and per version — its ✕ is 'later', remembered for
  // that version.
  const versionChecked = useRef(new Set<string>())
  useEffect(() => {
    for (const p of projects ?? []) {
      if (versionChecked.current.has(p.path)) continue
      versionChecked.current.add(p.path)
      void window.atelier.foundation(p.path).then((r) => {
        const v = r.foundation?.version ?? 0
        if (r.source !== 'repo' || !r.foundation || v >= FOUNDATION_VERSION) return
        if (laterFor(p.path) >= FOUNDATION_VERSION) return
        toast.custom(
          (id) => (
            <DesktopToast
              title={t('app.versionTitle', { name: p.name })}
              line={`${t('app.versionLine')} ${t('app.versionBalloon')}`}
              onOpen={() => {
                toast.dismiss(id)
                setUp(p, true)
              }}
              onClose={() => {
                rememberLater(p.path)
                toast.dismiss(id)
              }}
            />
          ),
          { duration: Infinity, unstyled: true },
        )
      })
    }
  }, [projects])

  /**
   * A ticket opens in its mission: the mission's window, whose explorer then opens the ticket once it has read its
   * tickets (it claims them, mission/ticketClaims.ts) — or, if it never does, the ticket's own window beside it. A ticket of
   * no mission opens nothing.
   */
  const openMissionOf = (id: string): void => {
    void window.atelier.mission.ofTicket(id).then((m) => {
      if (!m) return
      showMission(m.project, m.session)
      let tries = 0
      const claim = (): void => {
        if (claimed(id)) return
        if (++tries <= 20) return void setTimeout(claim, 200)
        const desk = navigation.current
        if (!desk) return
        // Its name for the window's title: the ticket's own, read from its mission.
        void window.atelier.mission
          .ofSession(m.session)
          .then((v) => v?.tickets.find((x) => x.id === id)?.title || id)
          .catch(() => id)
          .then((label) => desk.openTicket(m.project, m.session, id, label))
      }
      setTimeout(claim, 200)
    })
  }
  // A ticket named anywhere ('jarvis://ticket/…', a 'LAR-4' link, its preview): its mission's window, brought to
  // the front, which opens it in its explorer.
  useEffect(() => {
    const open = (e: Event): void => openMissionOf((e as CustomEvent<string>).detail)
    window.addEventListener(OPEN_TICKET, open)
    return () => window.removeEventListener(OPEN_TICKET, open)
  }, [])
  // A ticket's notification, clicked: its mission's window. A page or a device a session shows: a window of its own.
  useEffect(
    () =>
      window.atelier.onScreenOpen((r) => {
        if (r.what === 'mission' && r.project && r.session) return showMission(r.project, r.session)
        if ((r.what !== 'url' && r.what !== 'device' && r.what !== 'phone' && r.what !== 'design') || !r.url) return
        const desk = navigation.current
        if (!desk) return
        // A session drawing in the design tool: its Design page on the tool, not the canvas.
        if (r.what === 'design') return void (showDesignEditor(r.project ?? ''), desk.showDesign?.(r.url, r.project ?? ''))
        if (r.what === 'device' || r.what === 'phone') desk.showDevice(r.url, r.project ?? '', r.what === 'phone')
        else desk.openUrl(r.url, r.project ?? '')
      }),
    [],
  )
  // Folders that could go: a toast over the bar; a click opens the worktrees' list (Réglages › Dossiers), where what goes is seen before it goes.
  useEffect(
    () =>
      window.atelier.onPurgeOffer?.((o) =>
        toast.custom(
          (id) => (
            <DesktopToast
              title={t('desktop.trashBalloon')}
              line={t('desktop.trashBalloonLine', { count: o.count, size: gigabytes(o.bytes) })}
              onOpen={() => {
                toast.dismiss(id)
                openSettings('folders')
                navigation.current?.openApp('settings')
              }}
              onClose={() => toast.dismiss(id)}
            />
          ),
          { duration: 20_000, unstyled: true },
        ),
      ),
    [],
  )
  // A session kept a remark in a project's memory: a toast, quietly; a click opens the project's memory.
  useEffect(
    () =>
      window.atelier.onMemoryWritten?.((m) =>
        toast.custom(
          (id) => (
            <DesktopToast
              title={t('app.remembered', { project: m.projectName })}
              line={m.text}
              onOpen={() => {
                toast.dismiss(id)
                navigation.current?.openApp('memory', m.project)
              }}
              onClose={() => toast.dismiss(id)}
            />
          ),
          { duration: 6000, unstyled: true },
        ),
      ),
    [],
  )
  // The command palette, ⌘K.
  const [palette, setPalette] = useState(false)
  const [gh, setGh] = useState<GhState | null>(null)
  const projectsNow = useRef(projects)
  projectsNow.current = projects

  const reload = (): void => {
    setError(null)
    Promise.all([window.atelier.survey(), window.atelier.projects()])
      .then(([r, p]) => {
        setSurvey(r)
        setProjects(p)
      })
      .catch((e: Error) => setError(e.message))

    // GitHub is queried separately: it's network, the disk doesn't wait.
    window.atelier.gh().then(setGh)
  }

  useEffect(reload, [])

  // The welcome, at first launch: no project yet and never gone through (shared/onboarding.ts); ⌘K brings it back.
  const [welcome, setWelcome] = useState(false)
  const welcomeChecked = useRef(false)
  useEffect(() => {
    if (projects === null || welcomeChecked.current) return
    welcomeChecked.current = true
    void window.atelier.onboarding.done().then((done) => setWelcome(shouldShowOnboarding(projects.length, done)))
  }, [projects])

  // The keys are listened to once: they read the project of the moment here, not the one of the first render.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey)) return
      const k = e.key.toLowerCase()
      if (k === 'n' && e.shiftKey) {
        // ⇧⌘N: a new discussion, in the project of the moment — a mission is born from one, by @mission.
        e.preventDefault()
        const l = projectsNow.current ?? []
        const p = l.find((x) => x.path === projectPath.current) ?? l[0]
        if (p) showMission(p.path, null, true)
      } else if (k === 'k') {
        // ⌘K everywhere (Linear, VS Code).
        e.preventDefault()
        setPalette((v) => !v)
      } else if (k === ',') {
        // ⌘, : the settings' window, as any of the desktop's applications.
        e.preventDefault()
        navigation.current?.openApp('settings')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="relative h-full">
      <LinkChooser />

      <Shell
        projects={projects ?? []}
        account={gh?.account ?? null}
        you={nameToGreet(gh?.name, gh?.account)}
        onSearch={() => setPalette(true)}
        removeProject={(p) => {
          setProjects((l) => (l ?? []).filter((x) => x.path !== p.path))
          window.atelier.remove(p.path)
        }}
        renderApp={(app, p, close) =>
          app === 'settings' ? (
            <SettingsWindow gh={gh} reloadGh={() => window.atelier.gh().then(setGh)} reloadProjects={reload} survey={survey} />
          ) : app === 'setup' && !p ? (
            // The assistant's first page, the code; the project made, the same window goes on to its interview.
            <SetupStart
              onClose={close}
              onDone={(made, then, first) => {
                close()
                reload()
                // Added as it is (a repo already set up): its window; a pass again: the revision; a remake: its
                // discussion, its first message sent; else the setup.
                if (then === 'project') navigation.current?.openProject(made.path)
                // The discussion once the project is in the list: a place whose project isn't known yet goes back Home.
                else if (then === 'discussion')
                  void window.atelier.projects().then((l) => (setProjects(l), navigation.current?.startDiscussion(made.path, first, true)))
                else navigation.current?.openApp(then === 'revise' ? 'revise' : 'setup', made.path)
              }}
            />
          ) : (app === 'setup' || app === 'revise') && p ? (
            <SetupAssistant key={p.path} project={p} revision={app === 'revise'} onClose={close} />
          ) : p && isProjectTool(app) ? (
            <ProjectPage key={`${p.path}:${app}`} project={p} section={app} />
          ) : null
        }
      />

      {/* Projects that couldn't be read: XP's error box over the desktop, the machine's words in it, 'Retry'. */}
      <ErrorDialog open={error !== null} title={t('app.readFailed')} line={t('app.readFailedLine')} detail={error ?? undefined} onRetry={reload} onClose={() => setError(null)} />

      {/* During the welcome, its Claude step says it: no second word over it. */}
      {!welcome && <ClaudeOffline />}

      <Toaster offset={{ bottom: 16, right: 16 }} />

      <CommandPalette open={palette} onClose={() => setPalette(false)} onNewProject={newProject} onWelcome={() => setWelcome(true)} projects={projects ?? []} />

      {welcome && <Onboarding onClose={() => (setWelcome(false), reload())} onAddProject={newProject} />}
    </div>
  )
}
