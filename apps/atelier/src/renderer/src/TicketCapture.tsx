import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  X,
  CirclePlay,
  CornerDownRight,
  FileText,
  FolderTree,
  Frame,
  GitCompareArrows,
  ListChecks,
  PenLine,
  ScrollText,
  Smartphone,
  Check,
  Clipboard,
  EyeOff,
  FolderOpen,
  GitBranch,
  Globe,
  Maximize2,
  MoreHorizontal,
  PanelBottom,
  PanelRight,
  Play,
  Plus,
  RotateCcw,
  Square,
  SquareArrowOutUpRight,
  Terminal as TerminalIcon,
  ListX,
  ArrowRightToLine,
  ArrowLeftToLine,
  ArrowLeftRight,
  Columns2,
  Undo2,
  GitPullRequest,
  type LucideIcon,
  GitCommitHorizontal,
  Clock,
  AlignLeft,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import {
  model,
  TEMPLATES,
  split,
  join as join,
  criteria,
  type TicketType,
} from '../../shared/templates'
import {
  DEMO,
  CLEANUP,
  shellKey,
  termKey,
  WORKFLOW,
  type Ask,
  type SessionPhase,
  type TicketPhase,
} from '../../shared/entities'
import type { BoardStatus } from '../../shared/gestion'
import { formatDuration, shortId, formatTokens } from '../../shared/format'
import { splitLiveAsks } from '../../shared/questions'
import { Copyable, Ident, Shortcut } from '@/components/langage/divers'
import { StateLabel, StateIcon, prStateOf, type StateName } from '@/components/langage/etat'
import { StageProgress } from '@/components/langage/progression'
import { Banner } from '@/components/langage/banniere'
import { PropertyGroup, Property } from '@/components/langage/proprietes'
import { TypeIcon } from '@/components/langage/type'
import { OpenWithItems } from '@/components/langage/ouvrir'
import { submitOnCmdEnter } from '@/components/langage/dialogue'

/** Ce que le workflow a écrit, tel que `ticket:contenu` le rend. */
type WorkflowRead = Awaited<ReturnType<Window['atelier']['ticketContent']>>['workflow']

/**
 * Le ticket tel qu'il se lit : ce qui a été validé, puis ce qui a été découvert
 * en route du temps des anciennes phases — avec la phase qui l'a trouvé.
 */
function withAmendments(base: string, amendments: { phase: string; text: string; at: string }[]): string {
  if (amendments.length === 0) return base
  const lines = amendments
    .map((a) => `- **${a.phase}**, ${a.at.slice(0, 16).replace('T', ' ')} — ${a.text}`)
    .join('\n')
  return `${base}\n\n## Découvert en route\n\n${lines}\n`
}

/** Les deux sessions d'un ticket, à l'écran : leur nom. */
const SESSION_NAMES: Record<SessionPhase, string> = { cleanup: 'Mise au propre', workflow: 'Workflow', demo: 'Démo' }
/** Ce qui reste après l'arrêt d'une session, dit avant de couper. */
const AFTER_STOP: Record<SessionPhase, string> = {
  workflow: 'Le ticket passe « à vérifier ». Les commits et le dossier de travail restent.',
  demo: 'Les étapes déjà jouées restent dans l’onglet Démo.',
  cleanup: 'Ce qui est déjà écrit dans le ticket reste.',
}

import QuestionDialog from './QuestionDialog'
import PrDialog from './DialoguePR'
import Browser from './Navigateur'
import Document from './Document'
import ReadableView from './VueLisible'
import { RepoTree } from './RepoPanel'
import Changes from './Modifs'
import Demo from './Demo'
import FigmaView from './FigmaVue'
import { Dock, TabPane, type ViewDef, type MenuEntry, type Tool } from './Onglets'
import { useFigmaFiles, isFigmaAvailable } from './lib/figma'
import {
  DOCUMENTS,
  DOCUMENT_NAMES,
  activatePane,
  active,
  autoOpen,
  toggleSplit,
  closable,
  closeView,
  closeNeighbors,
  paneOf,
  initialLayout,
  readLayout,
  pruneViews,
  openViews,
  openView,
  placeView,
  documentShortcut,
  resizePanes,
  reopenView,
  splitView,
  moveToOtherPane,
  visible,
  neighbors,
  type Layout,
  type Document as TicketDocument,
  type View,
} from '../../shared/disposition'
import { figmaChoices, isDevice, isFigmaLink, nameFromLink, isMobileProject, isWebProject } from '../../shared/outils'
import { registerTicket, type TicketContext } from './lib/actionsTicket'
import { ContextGauge, dollars, useSessionUsage, useContextWindow } from './Tableau'

/** Les sections d'un ticket. Les questions n'en sont pas une : elles
 *  appartiennent à la conversation, donc au bloc de la session. */
/** De quoi nommer un onglet d'aperçu quand la session n'a pas donné de titre. */
const hostOf = (url: string): string => {
  try {
    const u = new URL(url)
    return u.port ? `${u.hostname}:${u.port}` : u.hostname
  } catch {
    return url
  }
}

import Terminal from './Terminal'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'

/**
 * Un ticket se capture ici : son brouillon à gauche, la session qui le
 * remplit à droite. Les deux écrivent le MÊME fichier — Claude avec Write et
 * Edit, toi en tapant dedans. C'est ce qui permet de voir le ticket se remplir
 * sans inventer de protocole.
 *
 * Le ticket reste local. Il n'arrive sur GitHub qu'à la fin, comme trace.
 */
export default function TicketCapture({
  projects,
  onResume,
  onClose,
  panneauDroit: rightPanel,
}: {
  projects: Project[]
  /** le ticket ouvert — il existe toujours, on ne l'ouvre plus pour le créer */
  onResume: {
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  }
  onClose: () => void
  /** le panneau de droite, piloté depuis la barre du haut */
  panneauDroit: boolean
}): React.JSX.Element {
  const [id, setId] = useState<string | null>(onResume.id ?? null)
  // Le dépôt est posé à la création. Le type, lui, peut changer en route : la
  // mise au propre le corrige d'après la demande, et on le change à la main. Il
  // se relit en base avec le ticket.
  const [type, setType] = useState<TicketType>(onResume.type)
  const project = projects.find((p) => p.path === onResume.project) ?? null
  // Le fichier entier. Titre et corps en sont extraits : l'agent écrit les deux.
  const [file, setFile] = useState('')
  // Les pages qu'une session a mises à l'écran. Elles viennent de la base par le
  // même sondage que le ticket : un onglet apparaît tout seul quand l'agent
  // appelle `apercu`, sans qu'on ait rien à écouter.
  const [previews, setPreviews] = useState<
    { id: number; url: string; title: string; phase: string }[]
  >([])
  // Ce que le workflow a écrit dans le dossier de travail — son plan, son
  // journal, sa progression —, relu par le même sondage que le ticket. Nul tant
  // qu'aucun workflow n'a été lancé sur ce ticket.
  const [wf, setWf] = useState<WorkflowRead>(null)
  // Vrai dès le premier relevé : avant, l'absence d'un aperçu ne prouve rien.
  const [previewsLoaded, setPreviewsLoaded] = useState(false)
  // La colonne du tableau et la progression, lues sur des faits par le
  // processus principal (décision 010).
  const [boardState, setBoardState] = useState<BoardStatus | null>(null)
  // La PR, une fois ouverte : le ticket est livré (décision 015).
  const [pr, setPr] = useState<Awaited<ReturnType<Window['atelier']['ticketContent']>>['pr']>(null)
  const [prDialogOpen, setPrDialogOpen] = useState(false)
  // Le nom du workflow que le bouton lance : celui de la première fiche.
  const [workflowName, setWorkflowName] = useState('')
  useEffect(() => {
    void window.atelier.workflowSheetNames().then((l) => setWorkflowName(l[0] ?? ''))
  }, [])
  // Le lancement prépare le dossier de travail avant d'ouvrir la session : le
  // terminal ne se monte qu'après, sinon il ouvrirait une seconde session.
  const [launching, setLaunching] = useState(false)
  // Montrer le terminal du workflow même si sa session est close : on a cliqué
  // pour la reprendre.
  const [showWorkflow, setShowWorkflow] = useState(false)
  /** Le titre tel qu'il est en base : celui qu'on a saisi à la création. */
  const [storedTitle, setStoredTitle] = useState('')
  // Son numéro dans le projet : avec le préfixe, « BAS-12 ».
  const [ticketNumber, setTicketNumber] = useState<number | null>(null)
  // Les questions que l'agent pose. Un hook les détourne avant le terminal ;
  // tant qu'on n'a pas répondu, il attend.
  // Brutes : telles que le dossier les donne. Voir `asks`, plus bas.
  const [rawAsks, setAsks] = useState<Ask[]>([])
  const [failure, setFailure] = useState<string | null>(null)
  // La disposition des onglets du ticket (#24) : les vues ouvertes, une ou deux
  // moitiés, la pile des fermées. Chaque ticket retient la sienne, dans ce
  // navigateur : c'est une affaire d'écran, pas de données.
  const layoutKey = `atelier.disposition.${onResume.id}`
  const [disp, setDisp] = useState<Layout>(() => {
    try {
      return readLayout(localStorage.getItem(layoutKey))
    } catch {
      return initialLayout()
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(layoutKey, JSON.stringify(disp))
    } catch {
      /* stockage indisponible : la disposition vaut pour cette ouverture */
    }
  }, [layoutKey, disp])
  /** Ouvrir une vue, ou la montrer là où elle est. */
  const show = (v: View): void => setDisp((d) => openView(d, v))
  /** Un onglet ou une icône glisse : les moitiés deviennent des cibles. */
  const [dragging, setDragging] = useState(false)
  // La zone de travail trop basse (session agrandie) : le dock se resserre.
  const [workArea, setWorkArea] = useState<HTMLDivElement | null>(null)
  const [dockCompact, setDockCompact] = useState(false)
  useEffect(() => {
    if (!workArea) return
    const ro = new ResizeObserver(() => setDockCompact(workArea.clientHeight < 280))
    ro.observe(workArea)
    return () => ro.disconnect()
  }, [workArea])
  // L'écran Figma du ticket, la fiche du projet et ses fichiers Figma : ils
  // décident des outils du bas de la barre.
  const [figmaLink, setFigmaLink] = useState('')
  const [projectSheet, setProjectSheet] = useState<{ view: string; url: string } | null>(null)
  const projectFigmaFiles = useFigmaFiles(onResume.project)
  useEffect(() => {
    void window.atelier
      .projectSheet(onResume.project)
      .then((f) => setProjectSheet(f ? { view: f.view, url: f.url } : null))
      .catch(() => setProjectSheet(null))
  }, [onResume.project])
  // Incrémenté quand l'agent écrit — et seulement lui. C'est ce qui distingue
  // « ça vient d'arriver » de « je suis en train de taper ».
  const [writing, setWriting] = useState(false)
  // Le PREMIER relevé d'un ticket qu'on ouvre n'est pas une écriture : c'est ce
  // qui était déjà là.
  const firstRead = useRef(true)
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Le voile de frappe : « ça vient d'arriver », par opposition à « c'était là ». */
  const flash = (): void => {
    setWriting(true)
    if (flashTimer.current) clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setWriting(false), 1600)
  }
  // L'identifiant de la session de mise au propre. Pas celui du ticket : cette
  // colonne garde la DERNIÈRE session, qui peut être celle du workflow.
  const [session, setSession] = useState('')
  // La mise au propre est-elle partie (ou à reprendre) ? Monte son terminal.
  const [started, setStarted] = useState(false)
  // La feuille redescend avant de disparaître. Sans ça elle s'évanouit d'un
  // coup, et on ne sait plus d'où elle venait ni où elle est repartie.
  const [closing, setClosing] = useState(false)
  // Les sessions du ticket : sa mise au propre, puis son workflow. Chacune a son
  // terminal, son rôle et sa transcription.
  const [sessions, setSessions] = useState<
    { id: string; phase: SessionPhase; started_at: string; ended_at: string | null }[]
  >([])
  const [termStates, setTermStates] = useState<{ id: string; alive: boolean; busy: boolean }[]>([])
  // Une question dont la session est close n'attend plus personne : ni carte,
  // ni « Répondre », ni « t'attend ». Le dossier ne bouge pas forcément à la
  // mort d'une session ; la liste des sessions, relue toutes les 1,5 s, si.
  const asks = useMemo(
    () =>
      splitLiveAsks(
        rawAsks,
        new Set(sessions.filter((x) => x.ended_at !== null).map((x) => x.id)),
      ).live,
    [rawAsks, sessions],
  )
  const [sessionTab, setSessionTab] = useState<SessionPhase | string>(CLEANUP)
  // Chaque session de l'atelier se montre en clair (« Lisible ») ou brute
  // (« Terminal ») : la même session, deux lectures. Lisible par défaut, et le
  // choix tient par session tant que l'écran est ouvert. Un shell n'a que son
  // terminal.
  const [modes, setModes] = useState<Partial<Record<SessionPhase, 'lisible' | 'terminal'>>>({})
  // Les terminaux libres ouverts sur ce ticket : des shells dans son worktree,
  // pour tout ce qui se fait à la main.
  const [shells, setShells] = useState<number[]>([])
  // Deux lectures d'une même session : ce qui s'affiche, et ce qui s'est dit. La
  // seconde se résume, la première ne cache rien. Le choix se retient.
  /**
   * Où la session se pose : sous le ticket, à côté, ou selon la place.
   *
   * « auto » n'est pas un refus de choisir — c'est le bon réglage par défaut sur
   * un portable qu'on branche parfois à un grand écran. Sous les 1500 px, deux
   * colonnes donnent un terminal de soixante caractères, où les lignes de
   * l'agent se replient toutes.
   */
  const [placement, setPlacement] = useState<'auto' | 'bas' | 'droite'>(
    () => (localStorage.getItem('atelier.dispo') as 'auto' | 'bas' | 'droite') || 'auto',
  )
  const [wide, setWide] = useState(() => window.innerWidth >= 1500)
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1500px)')
    const f = (): void => setWide(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  const sideBySide = placement === 'droite' || (placement === 'auto' && wide)

  // Les onglets retirés de la barre. La session continue : on range l'onglet, on
  // ne tue rien — l'icône de la session, dans le panneau, le ramène.
  const [stowed, setStowed] = useState<SessionPhase[]>([])
  // Les réponses retenues, par tour puis par question. Elles vivent ici et non
  // dans la popup : la popup ne montre qu'une question à la fois, et la liste de
  // côté doit savoir ce qui est déjà répondu.
  const [answers, setAnswers] = useState<Record<string, Record<number, string>>>({})
  // La question ouverte en ce moment : son tour et son rang.
  const [openAsk, setOpenAsk] = useState<{ qid: string; i: number } | null>(null)
  // La session se montre et se cache. Visible par défaut : c'est elle qui
  // travaille. Mais quand on lit un plan on n'en a pas besoin, et elle prenait
  // la moitié de l'écran même quand rien ne tournait.
  // Ouvrir un ticket ouvre le terminal de sa session courante. Le repli ne se
  // retient plus d'une ouverture à l'autre : il nous a fait croire deux fois
  // qu'une session ne démarrait pas, alors qu'elle tournait derrière un panneau
  // fermé la veille. Cacher le terminal vaut pour le moment où on le cache.
  const [session_visible, setSessionVisible] = useState(true)
  // Mis à vrai dès qu'on ouvre la session à la main : le choix l'emporte sur la
  // règle qui cache le terminal pendant la mise au propre.
  const [viewRequested, setViewRequested] = useState(false)
  /**
   * Le document qu'on est en train de corriger à la main, et son brouillon.
   *
   * Tant qu'il est ouvert, le sondage N'ÉCRASE PLUS ce document : un agent qui
   * écrit pendant qu'on corrige ferait disparaître la phrase sous le curseur.
   */
  const [editing, setEditing] = useState(false)
  const editingRef = useRef(false)
  editingRef.current = editing

  // Mis au propre ou non. La base fait autorité : c'est la mise au propre qui
  // le pose en appelant phase_done, et l'écran suit.
  const [phase, setPhase] = useState<TicketPhase>(onResume.phase === 'raw' ? 'raw' : 'ready')
  // Ce que l'atelier vient d'écrire, pour ne pas se réveiller sur son propre écho.
  const ours = useRef('')

  // Un identifiant, un dossier, un brouillon posé au gabarit — ou la reprise
  // d'un ticket commencé, dont la session tourne peut-être toujours.
  useEffect(() => {
    let alive = true
    const openPanel = async (ticketId: string): Promise<void> => {
      const d = await window.atelier.openDraft(ticketId)
      if (!alive) return
      setAsks(d.asks)
      setId(ticketId)
      // Un ticket rouvert retrouve son worktree : il est en base, pas dans l'écran.
      void window.atelier.ticket(ticketId).then((t) => {
        if (!alive || !t) return
        // Le titre saisi à la création vit en base, pas dans le corps du ticket
        // — qui est vide tant que la mise au propre n'a pas écrit. Sans ça, on
        // ouvrait son propre ticket sur un titre absent.
        setStoredTitle(t.title)
        setTicketNumber(t.number ?? null)
        setFigmaLink(t.figma ?? '')
        if (t.worktree) setWorktree({ path: t.worktree, branch: t.branch })

        // Une demande en réserve ouvre sa session d'emblée, consigne posée dans
        // le prompt : on vient de l'écrire, il serait absurde de redemander un
        // clic pour voir le terminal où elle attend. Et on la MONTRE, quel que
        // soit le repli retenu avant — sinon elle s'ouvre derrière un panneau
        // fermé, et rien ne semble se passer.
        if (t.request.trim() !== '') setStarted(true)
      })
      // Un ticket dont le workflow a été lancé s'ouvre sur SA session : c'est
      // elle qui travaille, de l'entretien au code.
      const existingWorkflow = await window.atelier.sessionForPhase(ticketId, WORKFLOW)
      if (!alive) return
      if (existingWorkflow) setSessionTab(WORKFLOW)
      // Une démo qui tourne passe devant : c'est elle qui travaille.
      const demo = await window.atelier.sessionForPhase(ticketId, DEMO)
      if (!alive) return
      if (demo && demo.ended_at === null) setSessionTab(DEMO)

      // La mise au propre. On l'affiche même si elle ne tourne plus, pour que
      // le panneau dise la vérité.
      const past = await window.atelier.sessionForPhase(ticketId, CLEANUP)
      if (!alive) return
      if (past) setSession(past.id)

      // Son terminal tourne encore : on se rebranche.
      const running = await window.atelier.liveTerminals()
      if (!alive) return
      if (running.includes(termKey(ticketId, CLEANUP))) {
        setStarted(true)
        return
      }

      // Sinon, une mise au propre interrompue reprend d'elle-même : rouvrir un
      // ticket encore brut, c'est vouloir qu'il se finisse. Finie, elle ne se
      // rouvre que sur demande.
      if (!past || onResume.phase !== 'raw') return
      const ok = await window.atelier.canResumeSession(past.id)
      if (alive && ok) setStarted(true)
    }
    void openPanel(onResume.id)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Les questions arrivent par le dossier : un hook les y dépose.
  useEffect(() => {
    return window.atelier.onDraftChange((ticketId, d) => {
      if (ticketId === id) setAsks(d.asks)
    })
  }, [id])

  /**
   * Le ticket vient de la BASE, relu régulièrement.
   *
   * L'agent l'écrit par le serveur MCP de l'atelier, pas en posant des
   * fichiers : une écriture en base ne fait pas frémir un surveillant de dossier,
   * donc on vient voir. Ce qu'on voit changer déclenche le voile de frappe —
   * c'est ce qui distingue « ça vient d'arriver » de « c'était déjà là ».
   */
  useEffect(() => {
    if (!id) return
    let alive = true
    firstRead.current = true
    const poll = (): void => {
      void window.atelier.ticketContent(id).then((c) => {
        if (!alive) return
        setPreviews(c.previews)
        setPreviewsLoaded(true)
        setWf(c.workflow)
        setBoardState(c.boardState)
        setPr(c.pr ?? null)
        // Mis au propre : c'est la mise au propre qui le dit en appelant
        // phase_done, et le processus principal ferme sa session une fois son
        // tour fini. L'écran ne fait que suivre.
        setPhase(c.phase)
        setType(c.type)
        const rendered = withAmendments(c.body, c.amendments)
        if (rendered !== ours.current && !editingRef.current) {
          ours.current = rendered
          setFile(rendered)
          if (!firstRead.current) flash()
        }
        firstRead.current = false
      })
    }
    poll()
    const t = setInterval(poll, 1200)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [id])

  /** Lancer la mise au propre, sans montrer son terminal : on regarde le ticket se remplir. */
  const startCleanup = (): void => {
    if (!id || !project) return
    setFailure(null)
    show('ticket')
    setSessionTab(CLEANUP)
    setStowed((l) => l.filter((x) => x !== CLEANUP))
    setStarted(true)
    void window.atelier.startCleanup(id)
  }

  const { title: bodyTitle, body } = split(file)
  // Le corps fait autorité dès qu'il porte un titre : c'est celui que l'agent a
  // écrit, et il remplace le provisoire.
  const title = bodyTitle.trim() || storedTitle
  const m = model(type)

  // Une question qui arrive fait monter la session — elle bloque l'agent, donc
  // elle passe devant, et la bannière la signale. Sans rien verrouiller.
  // On n'ouvre que sur une question NEUVE, repérée par son identifiant. Se fier
  // au nombre rouvrait le panneau dès que le dossier du brouillon notifiait :
  // le replier semblait alors sans effet, parce qu'il se dépliait aussitôt.
  const lastAsk = useRef<string | null>(null)
  useEffect(() => {
    const q = asks[0]?.qid ?? null
    if (q === null || q === lastAsk.current) return
    lastAsk.current = q
    setSessionVisible(true)
  }, [asks])

  // Les sessions et les terminaux vivants, relus régulièrement : une session
  // peut naître ou mourir sans que cet écran y soit pour quelque chose.
  useEffect(() => {
    if (!id) return
    let alive = true
    const poll = (): void => {
      void window.atelier.ticketSessions(id).then((l) => {
        if (alive)
          setSessions(
            l.map((x) => ({
              id: x.id,
              phase: x.phase as SessionPhase,
              started_at: x.started_at,
              ended_at: x.ended_at,
            })),
          )
      })
      void window.atelier.terminalStates().then((l) => alive && setTermStates(l))
    }
    poll()
    const t = setInterval(poll, 1500)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [id, started])

  const counted = criteria(file)
  useEffect(() => {
    if (!id) return
    // JAMAIS de titre vide : tant que l'agent n'a pas écrit le ticket, son corps
    // l'est, et ranger ce vide effaçait le titre provisoire tiré de la demande.
    // Un ticket sans titre sur le tableau est une carte qu'on ne reconnaît pas.
    if (title.trim() === '') return
    void window.atelier.touchTicket(id, title, counted.done, counted.total)
  }, [id, title, counted.done, counted.total])

  // L'onglet de la mise au propre : dès qu'elle a une session, ou tant que le
  // ticket est brut.
  const phaseTabs: SessionPhase[] =
    !stowed.includes(CLEANUP) &&
    (phase === 'raw' || sessions.some((x) => x.phase === CLEANUP))
      ? [CLEANUP]
      : []

  // Incrémenté pour forcer le remontage du terminal : se rebrancher sur une
  // session morte rend son dernier écran, pas un processus neuf.
  const [restartCount, setRestartCount] = useState(0)
  // Le dossier de travail isolé du ticket et sa branche, dès qu'ils existent.
  const [worktree, setWorktree] = useState<{ path: string; branch: string } | null>(null)
  /** Le processus de cette session vit-il ? Et travaille-t-il vraiment ? */
  const isAlive = (p: SessionPhase): boolean =>
    termStates.some((e) => e.id === termKey(id ?? '', p) && e.alive)
  const isBusy = (p: SessionPhase): boolean =>
    termStates.some((e) => e.id === termKey(id ?? '', p) && e.busy)

  /** La session qui a posé une question, pour la marquer. */
  const waitingPhase = (a: Ask): SessionPhase | null =>
    sessions.find((x) => x.id === a.session)?.phase ?? null

  /**
   * La section du suivi sous laquelle une question se range. Une question dont
   * la session n'est pas (encore) connue va sous le workflow s'il est lancé —
   * c'est lui qui pose les questions —, sinon sous la mise au propre.
   */
  const filedUnder = (a: Ask): SessionPhase =>
    waitingPhase(a) ?? (hasSession(WORKFLOW) ? WORKFLOW : CLEANUP)

  /** L'identifiant de la session de l'onglet courant, pour lire sa fenêtre. */
  const tabSessionId =
    sessions.filter((x) => x.phase === sessionTab).at(-1)?.id ??
    (sessionTab === CLEANUP ? session : '')

  /** La clé du terminal affiché : celle d'une session, ou celle d'un shell. */
  const keyOf = (o: SessionPhase | string): string =>
    typeof o === 'string' && o.startsWith('shell')
      ? shellKey(id ?? '', Number(o.slice(5)))
      : termKey(id ?? '', o as SessionPhase)

  /** Cette session a-t-elle déjà existé ? Alors on peut la rouvrir. */
  const hasSession = (p: SessionPhase): boolean => sessions.some((x) => x.phase === p)

  /** La session du workflow : existe-t-elle, et est-elle close ? */
  const hasWorkflow = hasSession(WORKFLOW) || isAlive(WORKFLOW) || showWorkflow
  const workflowClosed =
    !isAlive(WORKFLOW) && (sessions.find((x) => x.phase === WORKFLOW)?.ended_at ?? null) !== null

  // Les onglets de session : la mise au propre, puis le workflow quand il a été lancé.
  const sessionTabs: SessionPhase[] = [
    ...phaseTabs,
    ...(hasWorkflow && !stowed.includes(WORKFLOW) ? [WORKFLOW] : []),
    // La démo, dès qu'elle a eu une session : c'est la file qui l'ouvre.
    ...(hasSession(DEMO) && !stowed.includes(DEMO) ? [DEMO] : []),
  ]
  const hasTabs = sessionTabs.length > 0 || shells.length > 0

  /**
   * Lancer le workflow : le processus principal prépare le dossier de travail
   * et ouvre la session ; le terminal se monte ENSUITE et s'y rebranche. Monté
   * avant, il en aurait ouvert une seconde.
   */
  const startWorkflow = (): void => {
    if (!id || launching) return
    setFailure(null)
    setLaunching(true)
    setStowed((l) => l.filter((x) => x !== WORKFLOW))
    setSessionTab(WORKFLOW)
    setSessionVisible(true)
    void window.atelier.startWorkflow(id).then(async (r) => {
      setLaunching(false)
      if (!r.ok) {
        setFailure(r.reason)
        return
      }
      setShowWorkflow(true)
      const t = await window.atelier.ticket(id)
      if (t?.worktree) setWorktree({ path: t.worktree, branch: t.branch })
    })
  }

  /**
   * Le bloc de session est-il à l'écran ?
   *
   * Pas pour la mise au propre : elle tourne seule, en quelques secondes, et on
   * regarde le ticket se remplir, pas sa console. L'icône de son terminal, dans
   * le suivi, le rouvre pour qui veut regarder. Le workflow, lui, se montre dès
   * qu'il est lancé : son terminal est l'endroit où il travaille, et où il rend
   * la main.
   */
  const sessionBlockShown =
    session_visible &&
    hasTabs &&
    (viewRequested || shells.length > 0 || hasWorkflow || launching)

  // Ouvrir l'onglet d'une session SUFFIT à la retrouver. Reprendre ne la
  // fait rien exécuter : elle rouvre sa conversation à son prompt, et la consigne
  // d'ouverture n'est posée que pour une session neuve. Un bouton de plus pour
  // ça ne protégeait de rien.
  const isShell = typeof sessionTab === 'string' && sessionTab.startsWith('shell')
  const mode = isShell ? 'terminal' : (modes[sessionTab as SessionPhase] ?? 'lisible')
  const terminalShown =
    isShell ||
    // Le workflow ne se rouvre pas tout seul une fois clos : monter son terminal
    // le reprendrait, et un ticket « à vérifier » repartirait sans qu'on l'ait
    // demandé. On le montre vivant, ouvert, ou quand on a cliqué pour reprendre.
    (sessionTab === DEMO
      ? // Une démo ne se rouvre jamais depuis l'écran : seulement vivante.
        isAlive(DEMO)
      : sessionTab === WORKFLOW
      ? !launching && (isAlive(WORKFLOW) || showWorkflow || (hasSession(WORKFLOW) && !workflowClosed))
      : (sessionTab === CLEANUP && started) ||
        isAlive(sessionTab as SessionPhase) ||
        hasSession(sessionTab as SessionPhase))

  // Stable d'un rendu à l'autre : le terminal se remonte si ses props changent
  // d'identité, et une fonction en ligne en change à chaque fois.
  const rememberSession = useCallback(
    (s: string, wt: string, branch: string) => {
      if (sessionTab === CLEANUP) setSession(s)
      // Le worktree naît à l'ouverture de la session qui en a besoin, pas avant :
      // c'est elle qui nous le rend.
      if (wt) setWorktree({ path: wt, branch: branch })
    },
    [sessionTab],
  )

  /** Ce qui est déjà répondu dans un tour. */
  const answered = (qid: string): Record<number, string> => answers[qid] ?? {}

  /** Un tour complet part tout seul : l'agent attend, il n'y a rien à confirmer. */
  const sendAnswers = (a: Ask): void => {
    if (!id) return
    const r = answered(a.qid)
    const text = a.questions
      .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`)
      .join('\n\n')
    void window.atelier.replyAsk(id, a.qid, text)
    setAsks((l) => l.filter((x) => x.qid !== a.qid))
    setAnswers((m) => {
      const n = { ...m }
      delete n[a.qid]
      return n
    })
  }

  /** Montrer ou cacher le bloc de la session, le temps qu'on reste dessus. */
  const toggleSession = (): void => setSessionVisible((v) => !v)

  /** Laisser la feuille redescendre, puis seulement disparaître. */
  const exit = (then: () => void): void => {
    setClosing(true)
    setTimeout(then, 220)
  }

  /**
   * Un ticket qu'on n'a pas commencé n'est pas un ticket.
   *
   * Pas de titre, pas de texte, aucune session : il ne reste rien à relire et il
   * encombrerait le tableau. On l'efface en sortant — avec son dossier, qui ne
   * sert plus à personne.
   */
  const isEmpty =
    title.trim() === '' &&
    file.trim().replace(/^#\s*$/, '') === '' &&
    sessions.length === 0

  // Quitter n'arrête rien : la session continue.
  const leave = (): void => {
    if (closing) return
    if (!id) return exit(onClose)
    if (isEmpty) void window.atelier.deleteTicket(id)
    else void window.atelier.touchTicket(id, title, counted.done, counted.total)
    exit(onClose)
  }


  /**
   * Arrêter la session qu'on a confirmée. Le workflow arrêté fait passer le
   * ticket « à vérifier » ; la démo et la mise au propre gardent ce qu'elles ont fait.
   */
  const stopSession = (): void => {
    const p = stopRequest
    setStopRequest(null)
    if (!p || !id) return
    if (p === WORKFLOW) setShowWorkflow(false)
    void window.atelier.closeTerminal(keyOf(p))
  }
  // Le workflow part une fois le ticket mis au propre, et une seule fois.
  const canLaunch = phase !== 'raw' && !hasWorkflow && workflowName !== ''
  // Arrêter, c'est couper : le bouton n'existe que si la session tourne, et il
  // demande confirmation en disant ce qui sera coupé. « Terminer » laissait
  // croire à une fin propre ; il fermait la session en plein travail.
  // Dans l'en-tête et la palette : le workflow. Dans la barre des sessions :
  // celle de l'onglet, QUEL QUE SOIT SON ÉTAT — occupée, au repos, ou qui
  // t'attend sur une question. Une session qui attend tourne toujours.
  const canStop = isAlive(WORKFLOW)
  /** La session dont on confirme l'arrêt, ou null. */
  const [stopRequest, setStopRequest] = useState<SessionPhase | null>(null)
  const workflowLabel = wf?.name || workflowName || SESSION_NAMES[WORKFLOW]
  const sessionName = (p: SessionPhase): string => (p === WORKFLOW ? workflowLabel : SESSION_NAMES[p])

  /** Ce que l'arrêt coupera, en toutes lettres, d'après l'état réel. */
  const stopTarget = stopRequest ?? WORKFLOW
  const stopConsequences: string[] = [
    ...(isBusy(stopTarget) ? ['la session est en train de répondre : son tour en cours s’arrête net'] : []),
    ...(stopTarget === WORKFLOW && (boardState?.subagents ?? 0) > 0
      ? [
          boardState!.subagents > 1
            ? `${boardState!.subagents} sous-agents travaillent pour elle : ils s’arrêtent aussi`
            : 'un sous-agent travaille pour elle : il s’arrête aussi',
        ]
      : []),
    ...(asks.some((a) => waitingPhase(a) === stopTarget)
      ? ['ses questions sans réponse disparaissent']
      : []),
  ]

  /** Ouvrir le bloc d'une session (depuis les propriétés), ou le masquer s'il est déjà là. */
  const toggleTerminal = (p: SessionPhase): void => {
    if (sessionBlockShown && sessionTab === p) {
      setSessionVisible(false)
      return
    }
    setViewRequested(true)
    setStowed((l) => l.filter((x) => x !== p))
    setSessionTab(p)
    setSessionVisible(true)
  }

  /**
   * L'état d'une session, dans le vocabulaire fermé du langage : elle t'attend
   * (une question), elle travaille (elle ou un de ses sous-agents), elle est
   * ouverte au repos, close après son travail, arrêtée en route, ou pas née.
   */
  const sessionState = (p: SessionPhase): StateName => {
    if (asks.some((a) => filedUnder(a) === p)) return 't_attend'
    if (isBusy(p) || (p === WORKFLOW && isAlive(p) && (boardState?.subagents ?? 0) > 0)) return 'actif'
    if (isAlive(p)) return 'en_attente'
    if (p === CLEANUP) return phase !== 'raw' ? 'fini' : hasSession(p) ? 'arrete' : 'en_attente'
    if (!hasSession(p)) return 'en_attente'
    if (p === DEMO) return 'fini'
    return workflowClosed ? 'fini' : 'arrete'
  }
  const SESSION_LABELS: Partial<Record<StateName, string>> = { en_attente: 'Au repos', fini: 'Close' }

  // ── Les chiffres de l'en-tête, comme une page de PR ────────────────────────
  const workflowSession = sessions.filter((x) => x.phase === WORKFLOW).at(-1)
  const workflowContext = useContextWindow(workflowSession?.id ?? '')
  const usage = useSessionUsage(workflowSession?.id ?? '')
  /** Ce que le modèle a lu ou écrit pour la première fois, hors relectures du cache. */
  const freshTokens = (u: { input: number; cache: number; output: number }): number => u.input + u.cache + u.output
  const tabContext = useContextWindow(isShellTab(sessionTab) ? '' : tabSessionId)
  const [branchInfo, setBranchInfo] = useState<Awaited<ReturnType<Window['atelier']['repoBranch']>>>(null)
  useEffect(() => {
    if (!worktree?.path) return
    let alive = true
    const poll = (): void => {
      void window.atelier.repoBranch(worktree.path).then((b) => alive && setBranchInfo(b))
    }
    poll()
    const t = setInterval(poll, 6000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [worktree?.path])
  // La durée du travail : celle de la session du workflow, de son ouverture à sa
  // fermeture (ou à maintenant si elle vit encore).
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!workflowSession || workflowSession.ended_at) return
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [workflowSession?.id, workflowSession?.ended_at])
  const workDuration = workflowSession
    ? Date.parse(workflowSession.ended_at ?? '') - Date.parse(workflowSession.started_at) ||
      now - Date.parse(workflowSession.started_at)
    : null

  const stats: { key: string; content: React.ReactNode; title: string }[] = [
    ...(branchInfo && branchInfo.commits > 0
      ? [
          {
            key: 'commits',
            content: (
              <span className="inline-flex items-center gap-1">
                <GitCommitHorizontal className="size-3 text-trait" aria-hidden />
                {`${branchInfo.commits} commit${branchInfo.commits > 1 ? 's' : ''}`}
              </span>
            ),
            title: `depuis ${branchInfo.base}`,
          },
        ]
      : []),
    ...(branchInfo && (branchInfo.additions > 0 || branchInfo.deletions > 0)
      ? [
          {
            key: 'diff',
            content: (
              // Le vert et le rouge du diff, comme sur une PR GitHub : la seule
              // exception aux couleurs d'état (langage.md, motif « Diff »).
              <span className="inline-flex gap-1">
                <span className="text-[var(--diff-ajout-texte)]">+{branchInfo.additions}</span>
                <span className="text-[var(--diff-retrait-texte)]">−{branchInfo.deletions}</span>
              </span>
            ),
            title: `lignes changées depuis ${branchInfo.base}, commitées ou non`,
          },
        ]
      : []),
    ...(workDuration !== null && Number.isFinite(workDuration) && workDuration > 0
      ? [
          {
            key: 'duree',
            content: (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3 text-trait" aria-hidden />
                {formatDuration(workDuration)}
              </span>
            ),
            title: 'durée de la session du workflow',
          },
        ]
      : []),
    // Le TOTAL consommé par la session, sous-agents compris ; la fenêtre de
    // contexte, elle, reste dans la jauge de la barre des onglets de session.
    ...(usage && usage.total > 0
      ? [
          {
            key: 'jetons',
            content: `${formatTokens(usage.total)} jetons`,
            title:
              `consommés par la session du workflow : ${formatTokens(freshTokens(usage.main))} pour la session` +
              (usage.subagentCount > 0
                ? `, ${formatTokens(freshTokens(usage.subagents))} pour ${usage.subagentCount} sous-agent${usage.subagentCount > 1 ? 's' : ''}`
                : '') +
              ` · ${formatTokens(usage.main.cacheRead + usage.subagents.cacheRead)} relus du cache en plus`,
          },
        ]
      : []),
    ...(workflowContext && workflowContext.cost > 0
      ? [{ key: 'cout', content: dollars(workflowContext.cost), title: "ce que l'API aurait facturé — l'abonnement le couvre" }]
      : []),
  ]

  // ── La démo (décision 015) ────────────────────────────────────────────────
  const demoFacts = boardState?.demo ?? null
  const hasDemo = !!demoFacts && demoFacts.state !== 'aucune'

  // ── Les vues qui apparaissent d'elles-mêmes ───────────────────────────────
  // Un aperçu qu'une session pose, le journal quand le code commence, la démo
  // quand elle se met en file : chacun s'ouvre une fois, sans passer devant.
  // Fermé, il ne revient pas seul — la barre d'outils et « + » le rouvrent.
  const previewIds = previews.map((a) => a.id).join(',')
  useEffect(() => {
    if (!previewsLoaded) return
    const existing = new Set(previews.map((a) => `vue:${a.id}`))
    setDisp((d0) => {
      let d = pruneViews(d0, (v) => !v.startsWith('vue:') || existing.has(v))
      for (const v of existing) d = autoOpen(d, v)
      if (wf?.journal) d = autoOpen(d, 'journal')
      if (hasDemo) d = autoOpen(d, 'demo')
      return JSON.stringify(d) === JSON.stringify(d0) ? d0 : d
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewsLoaded, previewIds, !!wf?.journal, hasDemo])

  /** Revenir à la disposition de départ, sans faire réapparaître ce qu'on a fermé. */
  const resetLayout = (): void => setDisp((d) => ({ ...initialLayout(), known: d.known }))
  /** Une vue existe-t-elle encore ? Un aperçu peut avoir été effacé. */
  const viewExists = (v: View): boolean => !v.startsWith('vue:') || previews.some((a) => `vue:${a.id}` === v)
  const demoRunning = demoFacts?.state === 'en_cours' || demoFacts?.state === 'au_repos'
  // Elle se lance à la main dès que le ticket a son dossier de travail ; elle
  // passe alors devant la file, sans couper celle qui tourne.
  const canLaunchDemo = !!worktree && !demoRunning
  const startDemo = (): void => {
    if (!id) return
    show('demo')
    void window.atelier.startDemo(id).then((r) => !r.ok && setFailure(r.reason))
  }

  // ── La PR (décision 015) ──────────────────────────────────────────────────
  // À vérifier, démo passée — ou ticket d'avant la démo, qui n'en a pas —, et
  // pas encore de PR : c'est l'action principale du ticket.
  const canShip =
    !!id && !!worktree && !pr && boardState?.state === 'a_verifier' && (demoFacts?.state === 'passee' || !hasDemo)
  const prButton = (
    <Button size="sm" className="h-7" onClick={() => setPrDialogOpen(true)} title="Pousser la branche et ouvrir la PR">
      <GitPullRequest className="size-3.5" />
      Valider et ouvrir la PR
    </Button>
  )

  // ── Les questions : une bannière sous l'en-tête, où qu'on soit ─────────────
  const turn = asks[0]
  const questionCount = asks.reduce((n, a) => n + a.questions.length, 0)
  const answeredInTurn = turn ? turn.questions.filter((_, i) => answered(turn.qid)[i]).length : 0
  const turnComplete = !!turn && answeredInTurn === turn.questions.length
  const nextQuestion = turn ? turn.questions.findIndex((_, i) => !answered(turn.qid)[i]) : -1
  const banner = turn ? (
    <Banner
      title={
        questionCount > 1 ? `${questionCount} questions t'attendent` : "1 question t'attend"
      }
      detail={
        turnComplete
          ? 'Toutes répondues : envoie-les, l’agent reprend.'
          : (turn.questions[nextQuestion]?.question ?? '') +
            (turn.questions.length > 1 ? ` (${answeredInTurn}/${turn.questions.length} répondues)` : '')
      }
      action={
        turnComplete ? (
          <Button size="sm" className="h-7" onClick={() => sendAnswers(turn)}>
            Envoyer les réponses
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="h-7"
            onClick={() => setOpenAsk({ qid: turn.qid, i: Math.max(0, nextQuestion) })}
          >
            Répondre
          </Button>
        )
      }
    />
  ) : demoFacts?.state === 't_attend' ? (
    /* La démo bloquée, ou ratée deux fois : le ticket t'attend, et on dit
       sur quelle étape — sans avoir à ouvrir l'onglet pour le savoir. */
    <Banner
      title={demoFacts.step?.status === 'failed' ? 'La démo a échoué deux fois' : 'La démo est bloquée'}
      detail={
        demoFacts.step
          ? `Étape ${demoFacts.step.n} — ${demoFacts.step.note || demoFacts.step.action}`
          : demoFacts.reason
      }
      action={
        <Button size="sm" variant="outline" className="h-7" onClick={() => show('demo')}>
          Voir la démo
        </Button>
      }
    />
  ) : demoFacts?.state === 'au_repos' ? (
    <Banner
      title="La démo s’est arrêtée en route"
      detail="Sa session a rendu la main sans rapporter toutes ses étapes."
      action={
        <Button size="sm" variant="outline" className="h-7" onClick={() => toggleTerminal(DEMO)}>
          Voir la session
        </Button>
      }
    />
  ) : null

  // ── Les actions du moment, à droite de l'en-tête ──────────────────────────
  const canCleanup = phase === 'raw' && !hasSession(CLEANUP) && !isAlive(CLEANUP)
  const launchButton = (
    <Button
      size="sm"
      className="h-7"
      onClick={startWorkflow}
      disabled={launching || !project}
      title={`Lancer le workflow ${workflowName} sur ce ticket`}
    >
      <Play className="size-3 fill-current" />
      {launching ? 'Préparation…' : 'Lancer'}
      {!launching && <span className="lueur font-normal">{workflowName}</span>}
    </Button>
  )
  const stopButton = (p: SessionPhase): React.ReactNode => (
    <Button
      size="sm"
      variant="ghost"
      className="h-7 shrink-0 whitespace-nowrap px-2 text-note"
      title={`Arrête la session ${sessionName(p)} : ${AFTER_STOP[p]}`}
      aria-label="Arrêter"
      onClick={() => setStopRequest(p)}
    >
      <Square className="size-2.5 fill-current" />
      {/* Dans la barre des sessions étroite, l'icône seule (l'infobulle dit le reste). */}
      <span className="@max-[640px]:hidden">Arrêter</span>
    </Button>
  )
  const workDir = worktree?.path ?? project?.path ?? ''


  const headerBar = (
    <header className="shrink-0 border-b">
      <div className="flex h-11 items-center gap-2 pl-2 pr-3">
        <Button
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
          onClick={leave}
          title={started ? 'Fermer — la session continue  (Esc)' : 'Fermer  (Esc)'}
          aria-label="Fermer"
        >
          <X className="size-4" />
        </Button>
        <Ident className="text-ui" title="Identifiant du ticket">
          {shortId(project?.name ?? onResume.project.split('/').pop() ?? '', ticketNumber)}
        </Ident>
        <h1 className="min-w-0 flex-1 truncate text-page font-medium" title={title}>
          {title.trim() || <span className="text-muted-foreground">{m.hint}</span>}
        </h1>
        <div className="flex shrink-0 items-center gap-1.5">
          {canCleanup && (
            <Button size="sm" className="h-7" onClick={startCleanup} disabled={!project}>
              <Play className="size-3 fill-current" />
              Mettre au propre
            </Button>
          )}
          {canLaunch && launchButton}
          {canShip && prButton}
          {canStop && !sessionBlockShown && stopButton(WORKFLOW)}
          {hasTabs && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-note"
              onClick={toggleSession}
              title={sessionBlockShown ? 'Masquer la session' : 'Montrer la session'}
            >
              {sessionBlockShown ? 'Masquer la session' : 'Session'}
              <Shortcut keys="⌘J" />
            </Button>
          )}
          {workDir && <OpenMenu chemin={workDir} />}
        </div>
      </div>
      {/* La rangée des faits : l'état de gestion, le type, le projet, la
          branche, la progression, puis les chiffres quand ils existent. Une
          ligne, comme le sous-titre d'une PR GitHub. */}
      <div className="flex h-7 min-w-0 items-center gap-3 overflow-hidden pb-1 pl-[46px] pr-4 text-note text-muted-foreground">
        {pr ? (
          /* Livré : le ticket a quitté les colonnes, c'est l'état de la PR qui
             compte, relu sur GitHub. Le numéro ouvre la PR dans le navigateur. */
          <>
            <StateLabel state={prStateOf(pr.state).state} label={prStateOf(pr.state).word} />
            <a
              href={pr.url}
              target="_blank"
              rel="noreferrer"
              className="flex shrink-0 items-center gap-1 font-mono text-foreground hover:underline"
              title={`Ouvrir la PR sur GitHub — ${pr.url}`}
            >
              <GitPullRequest className="size-3 text-trait" aria-hidden />#{pr.number}
            </a>
          </>
        ) : (
          <StateLabel state={boardState?.state ?? 'a_faire'} />
        )}
        <TypeMenu
          type={type}
          initial={onResume.type}
          changer={(t) => {
            if (!id || t === type) return
            setType(t)
            void window.atelier.setTicketType(id, t)
          }}
        />
        {project && (
          <span className="shrink-0 truncate" title={project.slug}>
            {project.name}
          </span>
        )}
        {worktree?.branch && (
          <span className="flex min-w-0 items-center gap-0.5">
            <GitBranch className="size-3 shrink-0 text-trait" aria-hidden />
            <Copyable text={worktree.branch} className="max-w-[320px]" />
          </span>
        )}
        {boardState?.progress && <StageProgress p={boardState.progress} />}
        {stats.length > 0 && <span className="h-3 w-px shrink-0 bg-border" aria-hidden />}
        {stats.map((c, i) => (
          <span key={c.key} className="flex shrink-0 items-center gap-2">
            {i > 0 && (
              <span className="text-trait" aria-hidden>
                ·
              </span>
            )}
            <span className="font-mono tabular-nums" title={c.title}>
              {c.content}
            </span>
          </span>
        ))}
      </div>
    </header>
  )

  /**
   * Le panneau de propriétés, à droite (le bouton de la barre du haut le
   * replie). Ce que l'en-tête ne dit pas, et rien de ce qu'il dit : les
   * sessions et leur accès, les sous-agents, la base, le dossier de travail.
   * L'étape du workflow est dans l'en-tête (la progression), son nom dans
   * l'onglet de session, le dépôt en info-bulle du projet. Façon Linear : libellé gris, valeur, mono
   * pour la machine.
   */
  const propertiesPanel = rightPanel ? (
    <aside className="flex w-[264px] shrink-0 flex-col overflow-y-auto border-l bg-surface-panneau">
      <PropertyGroup title="Sessions">
        {([CLEANUP, WORKFLOW, ...(hasSession(DEMO) ? [DEMO] : [])] as SessionPhase[]).map((p) => {
          const openable = p === WORKFLOW ? hasWorkflow : p === DEMO ? true : phase === 'raw' || hasSession(p)
          const shown = sessionBlockShown && sessionTab === p
          const e = sessionState(p)
          return (
            <Property key={p} name={SESSION_NAMES[p]}>
              <StateLabel state={e} label={SESSION_LABELS[e]} muted />
              <span className="flex-1" />
              <button
                onClick={() => openable && toggleTerminal(p)}
                disabled={!openable}
                title={
                  shown
                    ? 'Masquer la session  ⌘J'
                    : openable
                      ? 'Montrer la session  ⌘J'
                      : 'Pas encore de session'
                }
                aria-pressed={shown}
                className={cn(
                  'flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent',
                  shown && 'bg-accent text-foreground',
                )}
              >
                <TerminalIcon className="size-3.5" />
              </button>
            </Property>
          )
        })}
        {boardState && boardState.subagents > 0 && (
          <Property name="Sous-agents" mono>
            {boardState.subagents}
          </Property>
        )}
      </PropertyGroup>
      <PropertyGroup title="Maquette">
        <Property name="Figma" title={figmaLink || undefined}>
          <FigmaLinkField
            lien={figmaLink}
            ouvrir={() => show('figma')}
            changer={(l) => {
              if (!id) return
              setFigmaLink(l)
              void window.atelier.linkTicketFigma(id, l)
              if (l) show('figma')
            }}
          />
        </Property>
      </PropertyGroup>
      <PropertyGroup title="Dépôt">
        {branchInfo && (
          <Property name="Base" mono>
            {branchInfo.base}
          </Property>
        )}
        {worktree && (
          <Property name="Worktree" mono title={worktree.path}>
            <Copyable text={worktree.path} className="-mx-1">
              {worktree.path.replace(/^\/Users\/[^/]+/, '~')}
            </Copyable>
          </Property>
        )}
        <Property name="Session" mono>
          {session ? (
            <Copyable text={session} className="-mx-1">
              {session.slice(0, 8)}
            </Copyable>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </Property>
      </PropertyGroup>
      {failure && (
        <PropertyGroup>
          <Property name="Erreur">
            <span className="text-etat-danger-texte">{failure}</span>
          </Property>
        </PropertyGroup>
      )}
    </aside>
  ) : null

  // Échap referme, comme une boîte de dialogue — sans en être une. ⌘J bascule la
  // session, comme dans tous les éditeurs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // Une boîte ouverte se ferme d'abord : Échap ne doit pas quitter le ticket.
      // Celles du ticket se lisent dans son état ; les autres — la création
      // ouverte par ⌘N par-dessus, la palette — dans le DOM, où elles sont
      // encore au moment où Échap les ferme.
      const meta = e.metaKey || e.ctrlKey
      // ⌘W ferme un onglet, jamais la fenêtre : le menu par défaut d'Electron
      // la fermerait si on le laissait passer, boîte ouverte ou non.
      if (meta && !e.altKey && e.key.toLowerCase() === 'w') e.preventDefault()
      if (stopRequest !== null || openAsk) return
      if (document.querySelector('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]')) return
      // Un menu ouvert (« + », Ouvrir, le type) se ferme d'abord : Échap ne
      // doit pas quitter le ticket par-dessus lui.
      if (e.defaultPrevented || document.querySelector('[data-slot="dropdown-menu-content"], [data-slot="select-content"]'))
        return
      if (meta && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'w') {
        setDisp((d) => closeView(d, active(d)))
        return
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault()
        setDisp((d) => reopenView(d, viewExists))
        return
      }
      if (meta && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault()
        setDisp(toggleSplit)
        return
      }
      // ⌥1…⌥6 : les documents. Pas dans un champ, où ⌥ tape un caractère.
      if (e.altKey && !meta && /^Digit[1-6]$/.test(e.code) && !editable(e.target)) {
        e.preventDefault()
        show(DOCUMENTS[Number(e.code.slice(5)) - 1])
        return
      }
      if (e.key === 'Escape') leave()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        toggleSession()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /**
   * Une session arrêtée le DIT, dans les deux lectures, avec l'action pour
   * repartir : on n'a pas à passer en Terminal pour comprendre qu'elle ne
   * travaille plus.
   */
  const stopNotice = (() => {
    if (!id || isShell) return null
    const p = sessionTab as SessionPhase
    if (p === WORKFLOW && launching) return null
    // Une démo finie ne se reprend pas : la suivante est une session neuve.
    if (p === DEMO) return null
    if (p === WORKFLOW && workflowClosed && !showWorkflow)
      return {
        state: 'fini' as StateName,
        text: 'Session close : le code est fini. La démo prend la suite.',
        buttonLabel: 'Reprendre la conversation',
        run: () => {
          // Le terminal mort est encore en mémoire : on le retire, pour que le
          // remontage reprenne la session.
          void window.atelier.closeTerminal(keyOf(WORKFLOW)).then(() => {
            setShowWorkflow(true)
            setRestartCount((n) => n + 1)
          })
        },
      }
    if (terminalShown && !isAlive(p))
      return {
        state: 'arrete' as StateName,
        text: 'La session s’est arrêtée.',
        buttonLabel: 'Repartir de sa conversation',
        run: () => {
          void window.atelier.closeTerminal(keyOf(sessionTab))
          setRestartCount((n) => n + 1)
        },
      }
    return null
  })()

  /** Le ticket, le plan ou le journal, en largeur de lecture. */
  const readingPane = (tab: 'ticket' | 'plan' | 'journal'): React.ReactNode => (
    <ScrollArea className="min-h-0 w-full flex-1">
      {/* La largeur de lecture, pas celle de la fenêtre. */}
      <div className="mesure min-w-0 px-6 py-5">
        {wf && (tab === 'plan' || tab === 'journal') ? (
          /* Les documents du WORKFLOW, en lecture seule : l'atelier
             les lit, il ne les réécrit pas (décision 011). */
          (() => {
            const doc = tab === 'plan' ? wf.plan : wf.journal
            if (!doc)
              return (
                <p className="text-ui text-muted-foreground">
                  {tab === 'plan'
                    ? "Pas encore de plan : il s'écrit après l'entretien."
                    : 'Pas encore de journal : il commence avec le code.'}
                </p>
              )
            return (
              <>
                <p className="mb-4 flex items-center gap-2 text-note text-muted-foreground">
                  <Copyable text={doc.path} className="-mx-1">
                    {doc.path.replace(/^\/Users\/[^/]+/, '~')}
                  </Copyable>
                  {wf.journal?.isCopy && tab === 'journal' && (
                    <span>copie gardée par l&apos;atelier, l&apos;original a été effacé</span>
                  )}
                </p>
                <Document
                  key={tab}
                  /* Un journal est une ligne par événement, sans
                     ligne vide : en Markdown, elles se fondraient
                     en un paragraphe. */
                  text={
                    tab === 'journal'
                      ? doc.text.replace(/\n(?=[^\n])/g, '\n\n')
                      : doc.text
                  }
                  readOnly
                  onChange={() => {}}
                />
              </>
            )
          })()
        ) : tab === 'plan' || tab === 'journal' ? (
          <p className="text-ui text-muted-foreground">
            {phase === 'raw'
              ? 'Le plan viendra du workflow, une fois le ticket mis au propre.'
              : `Le plan viendra du workflow : lance ${workflowLabel}.`}
          </p>
        ) : body.trim() === '' ? (
          isBusy(CLEANUP) ? (
            <WritingPlaceholder quoi="Mise au propre…" />
          ) : (
            <p className="text-ui text-muted-foreground">
              {hasSession(CLEANUP) || isAlive(CLEANUP)
                ? 'La mise au propre est ouverte mais au repos. Sa session dira ce qu’elle attend.'
                : 'Lance la mise au propre : c’est elle qui rédigera le ticket, ici même.'}
            </p>
          )
        ) : (
          <Document
            text={body}
            placeholder="Écris le ticket…"
            onFocusChange={setEditing}
            onChange={(md) => {
              /* ON RECOUD LE TITRE. L'éditeur ne reçoit que le
                 CORPS — le titre vit dans l'en-tête. Écrire le
                 corps seul effaçait la première ligne du ticket. */
              const full = join(title, md)
              ours.current = full
              if (id) void window.atelier.writeTicket(id, full)
            }}
          />
        )}
      </div>
    </ScrollArea>
  )

  // ── Les vues, les onglets, la barre d'outils (#24) ──────────────────────
  const devices = previews.filter(isDevice)
  const pages = previews.filter((a) => !isDevice(a))
  const stacks = project?.scopes.map((x) => x.stack) ?? []
  const mobile = isMobileProject(projectSheet?.view ?? '', stacks, previews)
  const web = isWebProject(projectSheet?.view ?? '', projectSheet?.url ?? '', stacks, previews)
  const designs = figmaChoices(figmaLink, projectFigmaFiles)

  /** Ce qu'il faut pour montrer une vue : son nom, son icône, ce qu'elle garde monté. */
  const viewDef = (v: View): ViewDef => {
    if ((DOCUMENTS as readonly string[]).includes(v)) {
      const d = v as TicketDocument
      const dimmed =
        d === 'plan' ? !wf?.plan : d === 'journal' ? !wf?.journal : d === 'demo' ? !hasDemo : false
      return {
        id: v,
        name: DOCUMENT_NAMES[d],
        Icon: DOCUMENT_ICONS[d],
        shortcut: documentShortcut(d),
        category: 'document',
        dimmed: dimmed,
        badge:
          d === 'demo' && demoFacts && demoFacts.state !== 'aucune' && demoFacts.state !== 'a_venir' ? (
            <StateLabel state={DEMO_TAB_STATES[demoFacts.state]} showWord={false} muted />
          ) : undefined,
      }
    }
    if (v === 'figma') return { id: v, name: 'Figma', Icon: Frame, category: 'outil', keepMounted: true }
    if (v === 'navigateur') return { id: v, name: 'Navigateur', Icon: Globe, category: 'outil', keepMounted: true }
    if (v === 'simulateur') return { id: v, name: 'Simulateur', Icon: Smartphone, category: 'outil' }
    const a = previews.find((x) => `vue:${x.id}` === v)
    return {
      id: v,
      name: a ? a.title || hostOf(a.url) : 'Page',
      Icon: a && isDevice(a) ? Smartphone : Globe,
      category: 'apercu',
      keepMounted: true,
    }
  }

  /** Ce que montre une vue. */
  const viewContent = (v: View): React.ReactNode => {
    if (v === 'ticket' || v === 'plan' || v === 'journal') return readingPane(v)
    if (v === 'modifs') return <Changes cwd={workDir} />
    if (v === 'fichiers') return <RepoTree cwd={workDir} />
    if (v === 'demo') return id ? <Demo ticket={id} canLaunch={canLaunchDemo} /> : null
    if (v === 'figma') return <FigmaView choices={designs} />
    if (v === 'navigateur') return <Browser url={projectSheet?.url ?? ''} ticket={id ?? ''} />
    if (v === 'simulateur')
      return (
        <div className="flex flex-1 items-center justify-center p-6">
          <p className="max-w-[60ch] text-center text-ui text-muted-foreground">
            Aucun appareil à l’écran. La démo ou le workflow le démarre avec l’outil appareil.
          </p>
        </div>
      )
    const a = previews.find((x) => `vue:${x.id}` === v)
    return a ? (
      <Browser url={a.url} ticket={id ?? ''} />
    ) : (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-ui text-muted-foreground">Cette page n’est plus ouverte par la session.</p>
      </div>
    )
  }

  const simulatorView: View = devices.at(-1) ? `vue:${devices.at(-1)!.id}` : 'simulateur'
  const browserView: View = pages.at(-1) ? `vue:${pages.at(-1)!.id}` : 'navigateur'
  const openSet = new Set(openViews(disp))
  const isInFront = (v: View): boolean => visible(disp, v)

  /**
   * Le menu du clic droit d'une vue, façon WebStorm. Sur un onglet, on peut
   * aussi fermer ses voisins ; depuis la barre latérale, non. Une entrée qui
   * fermerait le dernier onglet, ou n'aurait rien à faire, est grisée.
   */
  const viewMenu = (v: View, fromTab: boolean): MenuEntry[][] => {
    const scinde = disp.panes.length === 2
    const isOpen = paneOf(disp, v) >= 0
    const closeNeighborsEntry = (q: 'autres' | 'droite' | 'gauche'): MenuEntry => ({
      key: q,
      name: q === 'autres' ? 'Fermer les autres onglets' : q === 'droite' ? 'Fermer les onglets à droite' : 'Fermer les onglets à gauche',
      Icon: q === 'autres' ? ListX : q === 'droite' ? ArrowRightToLine : ArrowLeftToLine,
      disabled: neighbors(disp, v, q).length === 0,
      run: () => setDisp((d) => closeNeighbors(d, v, q)),
    })
    return [
      [
        { key: 'fermer', name: 'Fermer', Icon: X, shortcut: '⌘W', disabled: !closable(disp, v), run: () => setDisp((d) => closeView(d, v)) },
        ...(fromTab ? [closeNeighborsEntry('autres'), closeNeighborsEntry('droite'), closeNeighborsEntry('gauche')] : []),
      ],
      scinde
        ? [
            {
              key: 'deplacer',
              name: "Déplacer dans l'autre moitié",
              Icon: ArrowLeftRight,
              disabled: !isOpen,
              run: () => setDisp((d) => moveToOtherPane(d, v)),
            },
            { key: 'fusionner', name: 'Fusionner les moitiés', Icon: Square, shortcut: '⌘\\', run: () => setDisp(toggleSplit) },
          ]
        : [
            {
              key: 'scinder',
              name: 'Scinder à droite',
              Icon: Columns2,
              shortcut: '⌘\\',
              disabled: splitView(disp, v, 'droite') === disp,
              run: () => setDisp((d) => splitView(d, v, 'droite')),
            },
          ],
      [
        {
          key: 'rouvrir',
          name: "Rouvrir l'onglet fermé",
          Icon: Undo2,
          shortcut: '⌘⇧T',
          disabled: reopenView(disp, viewExists) === disp,
          run: () => setDisp((d) => reopenView(d, viewExists)),
        },
        { key: 'disposition', name: 'Réinitialiser la disposition', Icon: RotateCcw, run: resetLayout },
      ],
    ]
  }

  const documentBar: Tool[] = DOCUMENTS.map((d) => ({
    key: d,
    name: DOCUMENT_NAMES[d],
    Icon: DOCUMENT_ICONS[d],
    shortcut: documentShortcut(d),
    isOpen: openSet.has(d),
    inFront: isInFront(d),
    open: () => show(d),
    view: d,
    menu: viewMenu(d, false),
  }))
  const toolBar: Tool[] = [
    ...(mobile
      ? [
          {
            key: 'simulateur',
            name: 'Simulateur',
            Icon: Smartphone,
            isOpen: openSet.has('simulateur') || devices.some((a) => openSet.has(`view:${a.id}`)),
            inFront: isInFront(simulatorView),
            open: () => show(simulatorView),
            view: simulatorView,
            menu: viewMenu(simulatorView, false),
          },
        ]
      : []),
    ...(web
      ? [
          {
            key: 'navigateur',
            name: 'Navigateur',
            Icon: Globe,
            isOpen: openSet.has('navigateur') || pages.some((a) => openSet.has(`view:${a.id}`)),
            inFront: isInFront(browserView),
            open: () => show(browserView),
            view: browserView,
            menu: viewMenu(browserView, false),
          },
        ]
      : []),
    ...(designs.length > 0
      ? [
          {
            key: 'figma',
            name: 'Figma',
            Icon: Frame,
            isOpen: openSet.has('figma'),
            inFront: isInFront('figma'),
            open: () => show('figma'),
            view: 'figma',
            menu: viewMenu('figma', false),
          },
        ]
      : []),
  ]

  /** Toutes les vues qu'on peut ouvrir, pour le menu « + ». */
  const toutes: ViewDef[] = [
    ...DOCUMENTS.map(viewDef),
    ...(designs.length > 0 ? [viewDef('figma')] : []),
    ...(web ? [viewDef('navigateur')] : []),
    ...(mobile && devices.length === 0 ? [viewDef('simulateur')] : []),
    ...previews.map((a) => viewDef(`vue:${a.id}`)),
  ]

  const tabPane = (i: number): React.ReactNode => (
    <TabPane
      groupe={disp.panes[i]}
      focus={disp.focus === i}
      scinde={disp.panes.length === 2}
      defs={viewDef}
      toutes={toutes}
      ouvertes={openSet}
      fermable={(v) => closable(disp, v)}
      glisse={dragging}
      glisser={setDragging}
      activer={(v) => setDisp((d) => activatePane(d, i, v))}
      ouvrir={(v) => setDisp((d) => openView(d, v, i))}
      fermer={(v) => setDisp((d) => closeView(d, v))}
      poser={(v, k) => setDisp((d) => placeView(d, v, i, k))}
      scinder={(v, side) => setDisp((d) => splitView(d, v, side))}
      basculerScission={() => setDisp(toggleSplit)}
      reinitialiser={resetLayout}
      menu={(v) => viewMenu(v, true)}
      contenu={viewContent}
      classeContenu={writing ? 'volet-ecrit' : ''}
    />
  )

  // ── Les actions du ticket, offertes à ⌘K ─────────────────────────────────
  const ticketIdent = shortId(project?.name ?? onResume.project.split('/').pop() ?? '', ticketNumber)
  const paletteContext = useRef<TicketContext>({ ident: '', worktree: '', actions: [] })
  paletteContext.current = {
    ident: ticketIdent,
    worktree: workDir,
    actions: [
      ...(canCleanup && project
        ? [{ id: 'propre', name: 'Mettre au propre', icon: 'propre' as const, run: startCleanup }]
        : []),
      ...(canLaunch
        ? [{ id: 'lancer', name: `Lancer ${workflowName}`, icon: 'lancer' as const, run: startWorkflow }]
        : []),
      ...(canStop
        ? [{ id: 'arreter', name: 'Arrêter le workflow…', icon: 'arreter' as const, run: () => setStopRequest(WORKFLOW) }]
        : []),
      ...(canShip
        ? [{ id: 'pr', name: 'Valider et ouvrir la PR…', icon: 'pr' as const, run: () => setPrDialogOpen(true) }]
        : []),
      ...(pr
        ? [{ id: 'voir-pr', name: `Ouvrir la PR #${pr.number} sur GitHub`, icon: 'pr' as const, run: () => window.open(pr.url) }]
        : []),
      ...(canLaunchDemo && hasWorkflow
        ? [{ id: 'demo', name: 'Lancer la démo maintenant', icon: 'lancer' as const, run: startDemo }]
        : []),
      ...(turn
        ? [
            {
              id: 'repondre',
              name: questionCount > 1 ? `Répondre aux ${questionCount} questions` : 'Répondre à la question',
              icon: 'repondre' as const,
              run: () => setOpenAsk({ qid: turn.qid, i: Math.max(0, nextQuestion) }),
            },
          ]
        : []),
      ...(hasTabs
        ? [
            {
              id: 'session',
              name: sessionBlockShown ? 'Masquer la session' : 'Montrer la session',
              icon: 'session' as const,
              shortcut: '⌘J',
              run: toggleSession,
            },
          ]
        : []),
      // Les vues, avec leur raccourci, puis la disposition.
      ...DOCUMENTS.map((d) => ({
        id: `vue-${d}`,
        name: OPEN_DOCUMENT_LABELS[d],
        icon: 'vue' as const,
        shortcut: documentShortcut(d),
        run: () => show(d),
      })),
      ...toolBar.map((o) => ({
        id: `outil-${o.key}`,
        name: o.key === 'figma' ? 'Ouvrir Figma' : `Ouvrir le ${o.name.toLowerCase()}`,
        icon: 'vue' as const,
        run: o.open,
      })),
      ...(closable(disp, active(disp))
        ? [
            {
              id: 'fermer-onglet',
              name: `Fermer l’onglet ${viewDef(active(disp)).name}`,
              icon: 'fermer' as const,
              shortcut: '⌘W',
              run: () => setDisp((d) => closeView(d, active(d))),
            },
          ]
        : []),
      ...(disp.closed.some(viewExists)
        ? [
            {
              id: 'rouvrir-onglet',
              name: 'Rouvrir l’onglet fermé',
              icon: 'vue' as const,
              shortcut: '⌘⇧T',
              run: () => setDisp((d) => reopenView(d, viewExists)),
            },
          ]
        : []),
      {
        id: 'scinder',
        name: disp.panes.length === 2 ? 'Rassembler les onglets' : 'Scinder à droite',
        icon: 'scinder' as const,
        shortcut: '⌘\\',
        run: () => setDisp(toggleSplit),
      },
      { id: 'disposition', name: 'Réinitialiser la disposition', icon: 'disposition' as const, run: resetLayout },
      ...(worktree?.branch
        ? [
            {
              id: 'branche',
              name: 'Copier la branche',
              icon: 'copier' as const,
              run: () => window.atelier.copyToClipboard(worktree.branch),
            },
          ]
        : []),
    ],
  }
  useEffect(() => {
    registerTicket(() => paletteContext.current)
    return () => registerTicket(null)
  }, [])

  return (
    /* Un plan de travail, pas un objet posé : tout est collé, les zones se
       partagent un filet, et la place va au contenu plutôt qu'aux marges. */
    <div
      role="dialog"
      aria-label="Le ticket"
      className={`absolute inset-0 z-30 flex bg-background ${
        closing ? 'animate-[part_.14s_ease-in_forwards]' : 'animate-[voile_.16s_ease-out]'
      }`}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {headerBar}
        {banner}

        <ResizablePanelGroup
          orientation={sideBySide ? 'horizontal' : 'vertical'}
          /* La clé force le remontage au changement d'axe : le groupe garde
             sinon les tailles de l'ancien sens. */
          key={sideBySide ? 'cote' : 'bas'}
          className="min-h-0 flex-1"
        >
          <ResizablePanel
            defaultSize={sessionBlockShown ? (sideBySide ? '50' : '52') : '100'}
            minSize="20"
            className="min-h-0 overflow-hidden"
          >
            <div className="flex h-full min-h-0 overflow-hidden">
              {/* Une ou deux moitiés d'onglets (#24), et sous elles le dock des
                  vues du ticket. La barre latérale ne change jamais : ce qui
                  dépend du ticket vit ici. Le dock a sa bande à lui, sous le
                  contenu : il ne cache jamais une ligne, même défilée jusqu'au
                  bout. Modifs et Fichiers sont des onglets comme « Files
                  changed » sur une PR : on les consulte, on ne les garde pas
                  ouverts en permanence. */}
              <div ref={setWorkArea} className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
              <ResizablePanelGroup
                orientation="horizontal"
                className="min-h-0 min-w-0 flex-1 bg-background"
                onLayoutChanged={(l, meta) => {
                  if (meta.isUserInteraction && typeof l.gauche === 'number' && disp.panes.length === 2)
                    setDisp((d) => resizePanes(d, l.gauche))
                }}
              >
                <ResizablePanel
                  id="gauche"
                  defaultSize={disp.panes.length === 2 ? String(disp.size) : '100'}
                  minSize="20"
                  className="min-h-0 min-w-0 overflow-hidden"
                >
                  {tabPane(0)}
                </ResizablePanel>
                {disp.panes.length === 2 && (
                  <>
                    <ResizableHandle />
                    <ResizablePanel
                      id="droite"
                      defaultSize={String(100 - disp.size)}
                      minSize="20"
                      className="min-h-0 min-w-0 overflow-hidden"
                    >
                      {tabPane(1)}
                    </ResizablePanel>
                  </>
                )}
              </ResizablePanelGroup>
              <div className={cn('flex shrink-0 justify-center px-2', dockCompact ? 'py-1' : 'pt-1.5 pb-2.5')}>
                <Dock documents={documentBar} outils={toolBar} glisser={setDragging} compact={dockCompact} />
              </div>
              </div>
              {!sideBySide && propertiesPanel}
            </div>
          </ResizablePanel>

          {sessionBlockShown && (
            <>
              <ResizableHandle />
              <ResizablePanel
                defaultSize={sideBySide ? '50' : '48'}
                minSize="15"
                className="min-h-0 overflow-hidden"
              >
                <div className="flex h-full flex-col overflow-hidden bg-surface-panneau">
                  {/* La barre des onglets de session : un onglet par session,
                      son état avec le composant du langage ; puis la jauge,
                      Lisible / Terminal, Arrêter et le menu. Un onglet ne
                      passe jamais à la ligne : il se tronque, et la rangée
                      défile si elle déborde. À droite, quand la place manque
                      (requêtes de conteneur sur la barre), la jauge passe en
                      pour cent, puis les libellés en icônes. */}
                  <div className="@container flex h-9 shrink-0 items-stretch bg-surface-cadre pr-1.5 shadow-[inset_0_-1px_0_var(--border)]">
                    <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto [scrollbar-width:none]">
                    {sessionTabs.map((p) => {
                      const e = sessionState(p)
                      return (
                        <SessionTab
                          key={p}
                          actif={sessionTab === p}
                          sur={() => setSessionTab(p)}
                          nom={p === WORKFLOW ? workflowLabel : SESSION_NAMES[p]}
                          icone={<StateLabel state={e} showWord={false} label={SESSION_LABELS[e]} muted />}
                          mono={p === WORKFLOW}
                          eteint={!hasSession(p)}
                          fermerTitre="Retirer cet onglet — la session continue"
                          fermer={() => {
                            // On RANGE l'onglet, on ne ferme pas la session : elle
                            // continue, et les propriétés la ramènent.
                            setStowed((l) => [...l, p])
                            if (sessionTab === p) {
                              const other = sessionTabs.find((x) => x !== p)
                              if (other) setSessionTab(other)
                              else if (shells.length > 0) setSessionTab(`shell${shells[0]}`)
                            }
                          }}
                        />
                      )
                    })}

                    {shells.map((n) => (
                      <SessionTab
                        key={n}
                        actif={sessionTab === `shell${n}`}
                        sur={() => setSessionTab(`shell${n}`)}
                        nom={`Terminal ${n}`}
                        icone={<TerminalIcon className="size-3.5 text-trait" />}
                        fermerTitre="Fermer ce terminal"
                        fermer={() => {
                          void window.atelier.closeTerminal(shellKey(id ?? '', n))
                          setShells((l) => l.filter((x) => x !== n))
                          if (sessionTab === `shell${n}`) {
                            const other = shells.find((x) => x !== n)
                            if (other) setSessionTab(`shell${other}`)
                            else if (sessionTabs.length > 0) setSessionTab(sessionTabs[0])
                          }
                        }}
                      />
                    ))}

                    {/* Un shell dans le worktree du ticket, pour ce qui se fait
                        à la main — une installation, un test, un coup de git. */}
                    <button
                      onClick={() => {
                        const n = (shells.at(-1) ?? 0) + 1
                        setShells((l) => [...l, n])
                        setSessionTab(`shell${n}`)
                      }}
                      title="Ouvrir un terminal dans le dossier du ticket"
                      aria-label="Nouveau terminal"
                      className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Plus className="size-3.5" />
                    </button>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 pl-2">
                      {!isShell && <ContextGauge c={tabContext} />}

                      {/* Lisible ou Terminal : la même session, en clair ou
                          brute. Basculer ne touche pas au terminal, qui reste
                          monté dessous. Un shell n'a que son terminal. */}
                      {!isShell && (
                        <div className="flex h-7 items-center rounded-md border p-0.5 text-note">
                          {(
                            [
                              { id: 'lisible', name: 'Lisible', Icon: AlignLeft },
                              { id: 'terminal', name: 'Terminal', Icon: TerminalIcon },
                            ] as const
                          ).map((x) => (
                            <button
                              key={x.id}
                              title={x.name}
                              aria-label={x.name}
                              onClick={() =>
                                setModes((s) => ({ ...s, [sessionTab as SessionPhase]: x.id }))
                              }
                              aria-pressed={mode === x.id}
                              className={cn(
                                'flex h-full items-center whitespace-nowrap rounded px-2 transition-colors @max-[640px]:px-1.5',
                                mode === x.id
                                  ? 'bg-accent font-medium text-foreground'
                                  : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              <x.Icon className="hidden size-3.5 @max-[640px]:block" />
                              <span className="@max-[640px]:hidden">{x.name}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {!isShell &&
                        isAlive(sessionTab as SessionPhase) &&
                        stopButton(sessionTab as SessionPhase)}

                      <DropdownMenu>
                        <DropdownMenuTrigger
                          title="Vue et disposition"
                          aria-label="Vue et disposition"
                          className="flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-accent"
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuLabel className="text-note font-normal text-muted-foreground">
                            Disposition
                          </DropdownMenuLabel>
                          {(
                            [
                              { id: 'auto', name: 'Selon la place', icon: Maximize2 },
                              { id: 'bas', name: 'Sous le ticket', icon: PanelBottom },
                              { id: 'droite', name: 'À côté du ticket', icon: PanelRight },
                            ] as const
                          ).map((d) => (
                            <DropdownMenuItem
                              key={d.id}
                              onSelect={() => {
                                setPlacement(d.id)
                                localStorage.setItem('atelier.dispo', d.id)
                              }}
                              className="flex items-center justify-between gap-3"
                            >
                              <span className="flex items-center gap-2">
                                <d.icon className="size-3.5" />
                                {d.name}
                                {d.id === 'auto' && (
                                  <span className="text-note text-muted-foreground">
                                    {wide ? 'à côté' : 'dessous'}
                                  </span>
                                )}
                              </span>
                              {placement === d.id && <Check className="size-3.5 shrink-0" />}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={toggleSession}>
                            <EyeOff className="size-3.5" />
                            Masquer la session
                            <Shortcut keys="⌘J" className="ml-auto" />
                          </DropdownMenuItem>
                          {/* Une session reprise rejoue le rôle qu'elle avait au
                              démarrage : recommencer est le SEUL moyen de lui
                              faire entendre une consigne corrigée. */}
                          {!isShell && sessionTab !== DEMO && (
                            <DropdownMenuItem
                              onSelect={() => {
                                const p = sessionTab as SessionPhase
                                void window.atelier.forgetSession(id ?? '', p).then(() => {
                                  setSession('')
                                  setRestartCount((n) => n + 1)
                                })
                              }}
                            >
                              <RotateCcw className="size-3.5" />
                              Recommencer à neuf
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {stopNotice && (
                    <div className="flex h-9 shrink-0 items-center gap-2.5 border-b px-4">
                      <StateIcon state={stopNotice.state} muted />
                      <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
                        {stopNotice.text}
                      </span>
                      <Button size="sm" variant="outline" className="h-7" onClick={stopNotice.run}>
                        <RotateCcw className="size-3" />
                        {stopNotice.buttonLabel}
                      </Button>
                    </div>
                  )}

                  {/* L'un OU l'autre, en pleine largeur : on bascule, on ne rogne pas. */}
                  <div className="relative min-h-0 min-w-0 flex-1">
                    {id && !terminalShown && !stopNotice && (
                      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                        {sessionTab === DEMO ? (
                          <p className="text-ui text-muted-foreground">
                            La session de démo est close. Ses étapes sont dans l’onglet Démo.
                          </p>
                        ) : sessionTab === WORKFLOW ? (
                          <p className="text-ui text-muted-foreground">
                            {launching ? 'Préparation du dossier de travail…' : 'Pas de session ouverte.'}
                          </p>
                        ) : (
                          <>
                            <p className="max-w-[44ch] text-ui text-muted-foreground">
                              {project
                                ? 'Pas encore de mise au propre pour ce ticket.'
                                : 'Choisis un dépôt pour ouvrir une session.'}
                            </p>
                            {phase === 'raw' && (
                              <Button size="sm" onClick={startCleanup} disabled={!project}>
                                Mettre au propre
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                    {/* La vue lisible RECOUVRE le terminal, qui reste monté
                        dessous : le démonter détacherait le pseudo-terminal à
                        chaque bascule. */}
                    {id && terminalShown && (
                      <div className="h-full">
                        <Terminal
                          key={`${keyOf(sessionTab)}:${restartCount}`}
                          id={keyOf(sessionTab)}
                          cwd={workDir}
                          slug={project?.slug ?? ''}
                          // Celui de l'ouverture : le processus principal relit le
                          // type en base, et un changement ici remonterait le terminal.
                          type={onResume.type}
                          active={!!project}
                          session={sessionTab === CLEANUP ? session || undefined : undefined}
                          onSession={rememberSession}
                        />
                      </div>
                    )}
                    {id &&
                      !isShell &&
                      mode === 'lisible' &&
                      (terminalShown || hasSession(sessionTab as SessionPhase)) && (
                        <div className="absolute inset-0 z-10">
                          <ReadableView
                            ticket={id}
                            phase={sessionTab as SessionPhase}
                            travaille={isBusy(sessionTab as SessionPhase)}
                          />
                        </div>
                      )}
                  </div>
                </div>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>

      {sideBySide && propertiesPanel}

      {/* Une question, seule, avec toute la place. Retenir une réponse ouvre
          la suivante du tour : on répond d'une traite. */}
      {openAsk &&
        (() => {
          const a = asks.find((x) => x.qid === openAsk.qid)
          const q = a?.questions[openAsk.i]
          if (!a || !q) return null
          return (
            <QuestionDialog
              key={`${a.qid}:${openAsk.i}`}
              q={q}
              position={openAsk.i + 1}
              total={a.questions.length}
              answer={answered(a.qid)[openAsk.i] ?? ''}
              onAnswer={(r) => {
                const answeredSoFar = { ...(answers[a.qid] ?? {}), [openAsk.i]: r }
                setAnswers((x) => ({ ...x, [a.qid]: answeredSoFar }))
                const nextIndex = a.questions.findIndex((_, i) => !answeredSoFar[i])
                setTimeout(() => setOpenAsk(nextIndex >= 0 ? { qid: a.qid, i: nextIndex } : null), 0)
              }}
              onClose={() => setOpenAsk(null)}
            />
          )
        })()}

      {id && (
        <PrDialog
          ticket={id}
          open={prDialogOpen}
          fermer={() => setPrDialogOpen(false)}
          onOpened={(r) => {
            setPrDialogOpen(false)
            setPr({ number: r.number, url: r.url, state: r.state })
          }}
        />
      )}

      {/* Arrêter coupe un travail peut-être en cours : on dit quoi avant. */}
      <AlertDialog open={stopRequest !== null} onOpenChange={(o) => !o && setStopRequest(null)}>
        <AlertDialogContent onKeyDown={submitOnCmdEnter(stopSession)}>
          <AlertDialogHeader>
            <AlertDialogTitle>Arrêter {sessionName(stopTarget)} ?</AlertDialogTitle>
            <AlertDialogDescription>{AFTER_STOP[stopTarget]}</AlertDialogDescription>
          </AlertDialogHeader>
          {stopConsequences.length > 0 && (
            <ul className="flex flex-col gap-1 text-ui">
              {stopConsequences.map((c) => (
                <li key={c} className="flex items-start gap-2">
                  <CornerDownRight className="mt-[3px] size-3.5 shrink-0 text-trait" aria-hidden />
                  <span className="first-letter:uppercase">{c}</span>
                </li>
              ))}
            </ul>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel className="h-7 text-ui">
              Laisser tourner
              <Shortcut keys="Esc" className="text-muted-foreground" />
            </AlertDialogCancel>
            <AlertDialogAction className="h-7 text-ui" onClick={stopSession}>
              Arrêter
              <Shortcut keys="⌘↵" />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

const isShellTab = (o: string): boolean => o.startsWith('shell')

/** Une icône au trait par document, la même dans la barre d'outils, « + » et ⌘K. */
const DOCUMENT_ICONS: Record<TicketDocument, LucideIcon> = {
  ticket: FileText,
  plan: ListChecks,
  journal: ScrollText,
  modifs: GitCompareArrows,
  fichiers: FolderTree,
  demo: CirclePlay,
}

/** Le nom de la commande ⌘K qui ouvre chaque document. */
const OPEN_DOCUMENT_LABELS: Record<TicketDocument, string> = {
  ticket: 'Ouvrir le ticket',
  plan: 'Ouvrir le plan',
  journal: 'Ouvrir le journal',
  modifs: 'Ouvrir les modifs',
  fichiers: 'Ouvrir les fichiers',
  demo: 'Ouvrir la démo',
}

/** Un champ où l'on tape : ⌥ y compose un caractère, il ne doit pas changer d'onglet. */
const editable = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/**
 * L'écran Figma du ticket, dans ses propriétés : son nom (un clic ouvre
 * l'onglet Figma), un crayon pour le changer. Entrée enregistre, Échap renonce,
 * un champ vide l'efface.
 */
function FigmaLinkField({
  lien: link,
  ouvrir: onOpen,
  changer: onChange,
}: {
  lien: string
  ouvrir: () => void
  changer: (l: string) => void
}): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(link)
  if (!isFigmaAvailable()) return <span className="text-note text-muted-foreground">redémarrer l’atelier</span>
  if (editing) {
    const valid = draft.trim() === '' || isFigmaLink(draft)
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setEditing(false)
          }
          if (e.key === 'Enter' && valid) {
            onChange(draft.trim())
            setEditing(false)
          }
        }}
        onBlur={() => setEditing(false)}
        placeholder="https://www.figma.com/design/…"
        aria-label="Lien Figma de l'écran"
        aria-invalid={!valid || undefined}
        className="h-6 min-w-0 flex-1 rounded border bg-background px-1.5 font-mono text-note outline-none focus:ring-1 focus:ring-ring/40 aria-invalid:border-etat-danger"
      />
    )
  }
  return (
    <>
      {link ? (
        <button
          onClick={onOpen}
          className="-mx-1 min-w-0 truncate rounded px-1 text-left hover:bg-accent"
          title="Ouvrir l’onglet Figma"
        >
          {nameFromLink(link)}
        </button>
      ) : (
        <span className="text-muted-foreground">—</span>
      )}
      <span className="flex-1" />
      <button
        onClick={() => {
          setDraft(link)
          setEditing(true)
        }}
        title={link ? 'Changer le lien Figma de l’écran' : 'Lier un écran Figma à ce ticket'}
        aria-label="Lien Figma"
        className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <PenLine className="size-3.5" />
      </button>
    </>
  )
}

/** L'icône de l'onglet Démo : où en est la démo, sans le mot (il est dans l'en-tête). */
const DEMO_TAB_STATES: Record<Exclude<NonNullable<BoardStatus['demo']>['state'], 'aucune' | 'a_venir'>, StateName> = {
  en_file: 'en_attente',
  en_cours: 'actif',
  au_repos: 't_attend',
  retour_code: 'erreur',
  passee: 'fini',
  t_attend: 't_attend',
}

/**
 * Un onglet : un mot, et au besoin une icône (l'état d'une session), une marque
 * (`+81 −3`) et une croix au survol. L'actif se lit au filet d'encre sous le
 * mot ; un onglet sans contenu est éteint, pas caché.
 */
function SessionTab({
  actif: isActive,
  sur: onSelect,
  nom: name,
  icone: icon,
  marque: badge,
  eteint: dimmed,
  mono,
  fermer,
  fermerTitre: closeTitle,
}: {
  actif: boolean
  sur: () => void
  nom: string
  icone?: React.ReactNode
  marque?: string
  eteint?: boolean
  mono?: boolean
  /** ranger cet onglet, si on en a le droit */
  fermer?: () => void
  fermerTitre?: string
}): React.JSX.Element {
  // Le filet de l'actif vit sur le CONTENEUR, pas sur le bouton : avec la
  // croix à côté, il s'arrêtait avant elle et paraissait décalé.
  return (
    <div
      className={cn(
        'group/onglet flex shrink-0 items-center px-0.5 pb-px first:pl-1',
        isActive && 'bg-surface-panneau shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)] first:shadow-[inset_-1px_0_0_var(--border)]',
      )}
    >
      <button
        onClick={onSelect}
        aria-current={isActive}
        title={name}
        className={cn(
          'flex h-7 min-w-0 max-w-[180px] items-center gap-1.5 whitespace-nowrap rounded px-2 text-ui leading-none transition-colors hover:bg-accent',
          isActive ? 'font-medium text-foreground' : dimmed ? 'text-muted-foreground/60' : 'text-muted-foreground',
          fermer && 'pr-1',
        )}
      >
        {icon}
        <span className={cn('min-w-0 truncate', mono && 'font-mono text-note')}>{name}</span>
        {badge && <span className="font-mono text-note font-normal text-muted-foreground">{badge}</span>}
        {fermer && (
          <span
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation()
              fermer()
            }}
            title={closeTitle}
            className="rounded p-0.5 text-muted-foreground opacity-0 hover:bg-background hover:text-foreground group-hover/onglet:opacity-100"
          >
            <X className="size-3" />
          </span>
        )}
      </button>
    </div>
  )
}

/** Le type du ticket, qu'on change à la main : une icône neutre, un mot, sans couleur. */
function TypeMenu({
  type,
  initial,
  changer: onChange,
}: {
  type: TicketType
  initial: TicketType
  changer: (t: TicketType) => void
}): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="-mx-1 flex shrink-0 items-center gap-1 rounded px-1 text-note text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        title={type !== initial ? `Changer le type — créé en ${model(initial).name.toLowerCase()}` : 'Changer le type'}
      >
        <TypeIcon type={type} />
        {model(type).name}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {TEMPLATES.map((t) => {
          return (
            <DropdownMenuItem key={t.id} onSelect={() => onChange(t.id)}>
              <TypeIcon type={t.id} />
              {t.name}
              {t.id === type && <Check className="ml-auto size-3.5" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** « Ouvrir » : le dossier du ticket dans l'éditeur par défaut, un autre, le Finder, ou son chemin copié. */
function OpenMenu({ chemin: path }: { chemin: string }): React.JSX.Element {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 px-2 text-note" title="Ouvrir le dossier du ticket">
          <SquareArrowOutUpRight className="size-3.5" />
          Ouvrir
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="truncate font-mono text-note font-normal text-muted-foreground">
          {path.replace(/^\/Users\/[^/]+/, '~')}
        </DropdownMenuLabel>
        <OpenWithItems path={path} />
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(path)}>
          <FolderOpen className="size-3.5" />
          Révéler dans le Finder
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(path)}>
          <Clipboard className="size-3.5" />
          Copier le chemin
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Le ticket en train d'être écrit : des lignes qui respirent plutôt qu'un
 * tourniquet — elles disent « ça s'écrit », et c'est bien ce qui se passe.
 */
function WritingPlaceholder({ quoi: label }: { quoi: string }): React.JSX.Element {
  const widths = ['92%', '78%', '85%', '45%', '88%', '66%']
  return (
    <div className="flex flex-col gap-5">
      <StateLabel state="actif" label={label} large />
      <div className="flex flex-col gap-3 text-muted-foreground">
        {widths.map((l, i) => (
          <div key={i} className="ligne-fantome" style={{ width: l, animationDelay: `${i * 160}ms` }} />
        ))}
      </div>
    </div>
  )
}
