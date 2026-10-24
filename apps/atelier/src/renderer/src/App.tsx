import { useEffect, useRef, useState } from 'react'
import { claimed } from './ticketClaims'
import type { Survey, Project, RepoLink, GhState } from '../../shared/types'
import LinkChooser from './LinkChooser'
import Desktop from './Desktop'
import { Balloon } from '@/components/bureau/balloon'
import { Og } from '@/components/bureau/og'
import { ErrorDialog } from '@/components/bureau/errorDialog'
import { desktopSurface } from '@/components/bureau/windows'
import { gigabytes } from '../../shared/format'
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import ProjectPage from './ProjectPage'
import System from './System'
import { FOUNDATION_VERSION } from '../../shared/foundationVersion'
import { SetupAssistant, SetupStart } from './SetupWizard'
import SecretRequests from './SecretRequests'
import Settings, { openSettings, useUpdateState } from './Settings'
import { newer } from '../../shared/update'
import Palette from './Palette'
import { t } from '../../shared/i18n'

/** « Plus tard » on the version balloon, remembered per project for the version it was said for. */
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
 * Jarvis is its desktop (langage.md, « Le bureau »; Theo, 2026-10-24: « il faut que le bureau soit la seule
 * interface »): this reads the projects, listens to what the main process says, and draws the desktop, every screen
 * in a window of it, with what floats over it — ⌘K, the balloons, the error box, a session's secret request.
 */
export default function App(): React.JSX.Element {
  // A newer Jarvis.app to install: Windows Update's balloon over the notification area (docs/design/references-xp.md),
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
        <Balloon
          icon={<Og name="shield--exclamation" size={16} />}
          title={t('app.updateTitle')}
          onOpen={() => {
            seen(id)
            openSettings('jarvis')
          }}
          onClose={() => seen(id)}
        >
          {u.phase === 'ready' ? t('app.updateReadyLine', { version }) : t('app.updateLine', { version })} {t('app.updateBalloon')}
        </Balloon>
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
    const desk = desktopSurface.current
    if (!desk) return
    if (session && !fresh) desk.openMission(project, session)
    else desk.startMission(project)
  }
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Bringing a project in, or analysing it again, is the setup assistant's window (langage.md, « Le bureau »).
  const newProject = (): void => desktopSurface.current?.openApp('setup')
  const setUp = (p: Project, revision = false): void => desktopSurface.current?.openApp(revision ? 'revise' : 'setup', p.path)
  // « Fais la mise en place » in a discussion: its setup opens.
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
  // offers to analyse the project again, once per project and per version — its ✕ is « plus tard », remembered for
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
            <Balloon
              icon={<Og name="exclamation" size={16} />}
              title={t('app.versionTitle', { name: p.name })}
              onOpen={() => {
                toast.dismiss(id)
                setUp(p, true)
              }}
              onClose={() => {
                rememberLater(p.path)
                toast.dismiss(id)
              }}
            >
              {t('app.versionLine')} {t('app.versionBalloon')}
            </Balloon>
          ),
          { duration: Infinity, unstyled: true },
        )
      })
    }
  }, [projects])

  /**
   * A ticket opens in its mission: the mission's window, whose explorer then opens the ticket once it has read its
   * tickets (it claims them, ticketClaims.ts) — or, if it never does, the ticket's own window beside it. A ticket of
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
        const desk = desktopSurface.current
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
  // A ticket named anywhere (« jarvis://ticket/… », a « LAR-4 » link, its preview): its mission's window, brought to
  // the front, which opens it in its explorer.
  useEffect(() => {
    const open = (e: Event): void => openMissionOf((e as CustomEvent<string>).detail)
    window.addEventListener('jarvis:open-ticket', open)
    return () => window.removeEventListener('jarvis:open-ticket', open)
  }, [])
  // A ticket's notification, clicked: its mission's window. A page or a device a session shows: a window of its own.
  useEffect(
    () =>
      window.atelier.onScreenOpen((r) => {
        if (r.what === 'mission' && r.project && r.session) return showMission(r.project, r.session)
        if ((r.what !== 'url' && r.what !== 'device') || !r.url) return
        const desk = desktopSurface.current
        if (!desk) return
        if (r.what === 'device') desk.showDevice(r.url, r.project ?? '')
        else desk.openUrl(r.url, r.project ?? '')
      }),
    [],
  )
  // Ticket folders that could go: XP's balloon over the notification area (docs/design/references-xp.md); a click
  // opens the trash, where what goes is seen before it goes.
  useEffect(
    () =>
      window.atelier.onPurgeOffer?.((o) =>
        toast.custom(
          (id) => (
            <Balloon
              icon={<Og name="bin-full" size={16} />}
              title={t('bureau.trashBalloon')}
              onOpen={() => {
                toast.dismiss(id)
                desktopSurface.current?.openApp('trash')
              }}
              onClose={() => toast.dismiss(id)}
            >
              {t('bureau.trashBalloonLine', { count: o.count, size: gigabytes(o.bytes) })}
            </Balloon>
          ),
          { duration: 20_000, unstyled: true },
        ),
      ),
    [],
  )
  // A session kept a remark in a project's memory: XP's balloon, quietly; a click opens the project's memory.
  useEffect(
    () =>
      window.atelier.onMemoryWritten?.((m) =>
        toast.custom(
          (id) => (
            <Balloon
              icon={<Og name="brain" size={16} />}
              title={t('app.remembered', { project: m.projectName })}
              onOpen={() => {
                toast.dismiss(id)
                desktopSurface.current?.openApp('memory', m.project)
              }}
              onClose={() => toast.dismiss(id)}
            >
              {m.text}
            </Balloon>
          ),
          { duration: 6000, unstyled: true },
        ),
      ),
    [],
  )
  // The command palette, ⌘K.
  const [palette, setPalette] = useState(false)
  const [gh, setGh] = useState<GhState | null>(null)
  const [repoLinks, setRepoLinks] = useState<Map<string, RepoLink>>(new Map())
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

  // The keys are listened to once: they read the project of the moment here, not the one of the first render.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey)) return
      const k = e.key.toLowerCase()
      if (k === 'n' && e.shiftKey) {
        // ⇧⌘N: a new mission, in the project of the moment.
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
        desktopSurface.current?.openApp('settings')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // repoLinks follow the project list, without blocking it.
  useEffect(() => {
    const slugs = (projects ?? []).map((p) => p.slug)
    if (slugs.length === 0) return
    window.atelier.repoLinks(slugs).then((l) => setRepoLinks(new Map(l.map((x) => [x.slug, x]))))
  }, [projects])

  return (
    <div className="relative h-full">
      <LinkChooser />

      <Desktop
        projects={projects ?? []}
        onSearch={() => setPalette(true)}
        renderApp={(app, p, close) =>
          app === 'settings' ? (
            <Settings gh={gh} reloadGh={() => window.atelier.gh().then(setGh)} reloadProjects={reload} survey={survey} />
          ) : app === 'system' ? (
            <System />
          ) : app === 'setup' && !p ? (
            // The assistant's first page, the code; the project made, the same window goes on to its interview.
            <SetupStart
              onClose={close}
              onDone={(made) => {
                close()
                reload()
                desktopSurface.current?.openApp('setup', made.path)
              }}
            />
          ) : (app === 'setup' || app === 'revise') && p ? (
            <SetupAssistant key={p.path} project={p} revision={app === 'revise'} onClose={close} />
          ) : p && app !== 'tasks' && app !== 'device' && app !== 'setup' && app !== 'revise' && app !== 'trash' ? (
            <ProjectPage
              key={`${p.path}:${app}`}
              project={p}
              section={app}
              link={repoLinks.get(p.slug)}
              remove={() => {
                close()
                setProjects((l) => (l ?? []).filter((x) => x.path !== p.path))
                window.atelier.remove(p.path)
              }}
            />
          ) : null
        }
      />

      {/* Projects that couldn't be read: XP's error box over the desktop, the machine's words in it, « Réessayer ». */}
      <ErrorDialog open={error !== null} title={t('app.readFailed')} line={t('app.readFailedLine')} detail={error ?? undefined} onRetry={reload} onClose={() => setError(null)} />

      {/* A session asked for a secret: its card, wherever you are. */}
      <SecretRequests projectName={(path) => (projects ?? []).find((p) => p.path === path)?.name ?? path.split('/').pop() ?? path} />

      {/* Above the taskbar, not over it. */}
      <Toaster offset={{ bottom: 44, right: 16 }} />

      <Palette open={palette} onClose={() => setPalette(false)} onNewProject={newProject} projects={projects ?? []} />
    </div>
  )
}
