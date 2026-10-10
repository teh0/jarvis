import { useCallback, useEffect, useRef, useState } from 'react'
import {
  X,
  CheckCircle2,
  FolderGit2,
  Hash,
  Tag,
  Circle,
  Milestone,
  Play,
  Square,
  Check,
  Plus,
  CircleAlert,
  GitBranch,
  FolderTree,
  Globe,
  RotateCcw,
  MoreHorizontal,
  Maximize2,
  PanelBottom,
  PanelRight,
  EyeOff,
  Terminal as TerminalIcon,
  FileText,
  ListChecks,
  ScrollText,
  Sparkles,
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
  join as joindre,
  criteria,
  type TicketType,
} from '../../shared/templates'
import {
  MISE_AU_PROPRE,
  shellKey,
  termKey,
  WORKFLOW,
  type Ask,
  type SessionPhase,
  type TicketPhase,
} from '../../shared/entities'
import { COLONNES, type Gestion } from '../../shared/gestion'
import { identifiant } from '../../shared/format'
import { Ident } from '@/components/langage/divers'

/** Ce que le workflow a écrit, tel que `ticket:contenu` le rend. */
type LectureWorkflow = Awaited<ReturnType<Window['atelier']['contenu']>>['workflow']

/**
 * Le ticket tel qu'il se lit : ce qui a été validé, puis ce qui a été découvert
 * en route du temps des anciennes phases — avec la phase qui l'a trouvé.
 */
function rendu(base: string, ajouts: { phase: string; texte: string; quand: string }[]): string {
  if (ajouts.length === 0) return base
  const suite = ajouts
    .map((a) => `- **${a.phase}**, ${a.quand.slice(0, 16).replace('T', ' ')} — ${a.texte}`)
    .join('\n')
  return `${base}\n\n## Découvert en route\n\n${suite}\n`
}

/** Une propriété du ticket : son intitulé à gauche, sa valeur à droite. */
function Propriete({
  icone,
  nom,
  children,
}: {
  icone: React.ReactNode
  nom: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex min-h-8 items-center gap-3">
      <dt className="flex w-[130px] shrink-0 items-center gap-2 text-ui text-muted-foreground">
        {icone}
        {nom}
      </dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  )
}

/** Les deux sessions d'un ticket, à l'écran : leur icône et leur nom. */
const ICONES: Record<SessionPhase, typeof FileText> = { brut: FileText, workflow: Sparkles }
const NOMS: Record<SessionPhase, string> = { brut: 'Mise au propre', workflow: 'Workflow' }

import QuestionDialog from './QuestionDialog'
import Navigateur from './Navigateur'
import Document from './Document'
import VueLisible from './VueLisible'
import RepoPanel, { RepoTree } from './RepoPanel'
import Tableau from './Tableau'

/** Les sections d'un ticket. Les questions n'en sont pas une : elles
 *  appartiennent à la conversation, donc au bloc de la session. */
/** De quoi nommer un onglet d'aperçu quand la session n'a pas donné de titre. */
const hote = (url: string): string => {
  try {
    const u = new URL(url)
    return u.port ? `${u.hostname}:${u.port}` : u.hostname
  } catch {
    return url
  }
}

/** Le ticket, le plan, le journal du workflow, ou un aperçu web ouvert par une session (`vue:<id>`). */
type Section = 'ticket' | 'plan' | 'journal' | `vue:${number}`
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
  panneauDroit,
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
  const [file, setFichier] = useState('')
  // Les pages qu'une session a mises à l'écran. Elles viennent de la base par le
  // même sondage que le ticket : un onglet apparaît tout seul quand l'agent
  // appelle `apercu`, sans qu'on ait rien à écouter.
  const [apercus, setApercus] = useState<
    { id: number; url: string; titre: string; phase: string }[]
  >([])
  // Ce que le workflow a écrit dans le dossier de travail — son plan, son
  // journal, sa progression —, relu par le même sondage que le ticket. Nul tant
  // qu'aucun workflow n'a été lancé sur ce ticket.
  const [wf, setWf] = useState<LectureWorkflow>(null)
  // La colonne du tableau et la progression, lues sur des faits par le
  // processus principal (décision 010).
  const [gestion, setGestion] = useState<Gestion | null>(null)
  // Le nom du workflow que le bouton lance : celui de la première fiche.
  const [nomWorkflow, setNomWorkflow] = useState('')
  useEffect(() => {
    void window.atelier.fichesNoms().then((l) => setNomWorkflow(l[0] ?? ''))
  }, [])
  // Le lancement prépare le dossier de travail avant d'ouvrir la session : le
  // terminal ne se monte qu'après, sinon il ouvrirait une seconde session.
  const [lancement, setLancement] = useState(false)
  // Montrer le terminal du workflow même si sa session est close : on a cliqué
  // pour la reprendre.
  const [voirWorkflow, setVoirWorkflow] = useState(false)
  /** Le titre tel qu'il est en base : celui qu'on a saisi à la création. */
  const [titreBase, setTitreBase] = useState('')
  // Son numéro dans le projet : avec le préfixe, « BAS-12 ».
  const [numero, setNumero] = useState<number | null>(null)
  // Les questions que l'agent pose. Un hook les détourne avant le terminal ;
  // tant qu'on n'a pas répondu, il attend.
  const [asks, setAsks] = useState<Ask[]>([])
  const [failure, setPanne] = useState<string | null>(null)
  // Les sections du calque. Le rail les montre toutes d'un coup : on voit ce qui
  // existe avant de cliquer, là où deux onglets en bas de panneau cachaient
  // autant qu'ils montraient.
  const [onglet, setOnglet] = useState<Section>('ticket')
  // Incrémenté quand l'agent écrit — et seulement lui. C'est ce qui distingue
  // « ça vient d'arriver » de « je suis en train de taper ».
  const [writing, setEcrit] = useState(false)
  // Le PREMIER relevé d'un ticket qu'on ouvre n'est pas une écriture : c'est ce
  // qui était déjà là.
  const amorce = useRef(true)
  const voile = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Le voile de frappe : « ça vient d'arriver », par opposition à « c'était là ». */
  const clignote = (): void => {
    setEcrit(true)
    if (voile.current) clearTimeout(voile.current)
    voile.current = setTimeout(() => setEcrit(false), 1600)
  }
  // L'identifiant de la session de mise au propre. Pas celui du ticket : cette
  // colonne garde la DERNIÈRE session, qui peut être celle du workflow.
  const [session, setSession] = useState('')
  // La mise au propre est-elle partie (ou à reprendre) ? Monte son terminal.
  const [started, setDemarree] = useState(false)
  // La feuille redescend avant de disparaître. Sans ça elle s'évanouit d'un
  // coup, et on ne sait plus d'où elle venait ni où elle est repartie.
  const [closing, setFerme] = useState(false)
  // Les sessions du ticket : sa mise au propre, puis son workflow. Chacune a son
  // terminal, son rôle et sa transcription.
  const [sessions, setSessions] = useState<
    { id: string; phase: SessionPhase; started_at: string; ended_at: string | null }[]
  >([])
  const [etats, setEtats] = useState<{ id: string; alive: boolean; busy: boolean }[]>([])
  const [ongletSession, setOngletSession] = useState<SessionPhase | string>(MISE_AU_PROPRE)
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
  const [dispo, setDispo] = useState<'auto' | 'bas' | 'droite'>(
    () => (localStorage.getItem('atelier.dispo') as 'auto' | 'bas' | 'droite') || 'auto',
  )
  const [large, setLarge] = useState(() => window.innerWidth >= 1500)
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1500px)')
    const f = (): void => setLarge(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  const aCote = dispo === 'droite' || (dispo === 'auto' && large)

  // Les onglets retirés de la barre. La session continue : on range l'onglet, on
  // ne tue rien — l'icône de la session, dans le panneau, le ramène.
  const [ranges, setRanges] = useState<SessionPhase[]>([])
  const [cote, setCote] = useState<'suivi' | 'modifs' | 'fichiers'>('suivi')
  // Les réponses retenues, par tour puis par question. Elles vivent ici et non
  // dans la popup : la popup ne montre qu'une question à la fois, et la liste de
  // côté doit savoir ce qui est déjà répondu.
  const [reponses, setReponses] = useState<Record<string, Record<number, string>>>({})
  // La question ouverte en ce moment : son tour et son rang.
  const [ouverte, setOuverte] = useState<{ qid: string; i: number } | null>(null)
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
  const [demandeVue, setDemandeVue] = useState(false)
  /**
   * Le document qu'on est en train de corriger à la main, et son brouillon.
   *
   * Tant qu'il est ouvert, le sondage N'ÉCRASE PLUS ce document : un agent qui
   * écrit pendant qu'on corrige ferait disparaître la phrase sous le curseur.
   */
  const [edition, setEdition] = useState(false)
  const editionRef = useRef(false)
  editionRef.current = edition

  // Mis au propre ou non. La base fait autorité : c'est la mise au propre qui
  // le pose en appelant phase_done, et l'écran suit.
  const [phase, setPhase] = useState<TicketPhase>(onResume.phase === 'brut' ? 'brut' : 'pret')
  // Ce que l'atelier vient d'écrire, pour ne pas se réveiller sur son propre écho.
  const ours = useRef('')

  // Un identifiant, un dossier, un brouillon posé au gabarit — ou la reprise
  // d'un ticket commencé, dont la session tourne peut-être toujours.
  useEffect(() => {
    let vivant = true
    const openPanel = async (quel: string): Promise<void> => {
      const d = await window.atelier.openDraft(quel)
      if (!vivant) return
      setAsks(d.asks)
      setId(quel)
      // Un ticket rouvert retrouve son worktree : il est en base, pas dans l'écran.
      void window.atelier.ticket(quel).then((t) => {
        if (!vivant || !t) return
        // Le titre saisi à la création vit en base, pas dans le corps du ticket
        // — qui est vide tant que la mise au propre n'a pas écrit. Sans ça, on
        // ouvrait son propre ticket sur un titre absent.
        setTitreBase(t.title)
        setNumero(t.numero ?? null)
        if (t.worktree) setWorktree({ path: t.worktree, branch: t.branch })

        // Une demande en réserve ouvre sa session d'emblée, consigne posée dans
        // le prompt : on vient de l'écrire, il serait absurde de redemander un
        // clic pour voir le terminal où elle attend. Et on la MONTRE, quel que
        // soit le repli retenu avant — sinon elle s'ouvre derrière un panneau
        // fermé, et rien ne semble se passer.
        if (t.demande.trim() !== '') setDemarree(true)
      })
      // Un ticket dont le workflow a été lancé s'ouvre sur SA session : c'est
      // elle qui travaille, de l'entretien au code.
      const flux = await window.atelier.sessionForPhase(quel, WORKFLOW)
      if (!vivant) return
      if (flux) setOngletSession(WORKFLOW)

      // La mise au propre. On l'affiche même si elle ne tourne plus, pour que
      // le panneau dise la vérité.
      const past = await window.atelier.sessionForPhase(quel, MISE_AU_PROPRE)
      if (!vivant) return
      if (past) setSession(past.id)

      // Son terminal tourne encore : on se rebranche.
      const running = await window.atelier.liveTerminals()
      if (!vivant) return
      if (running.includes(termKey(quel, MISE_AU_PROPRE))) {
        setDemarree(true)
        return
      }

      // Sinon, une mise au propre interrompue reprend d'elle-même : rouvrir un
      // ticket encore brut, c'est vouloir qu'il se finisse. Finie, elle ne se
      // rouvre que sur demande.
      if (!past || onResume.phase !== 'brut') return
      const ok = await window.atelier.canResumeSession(past.id)
      if (vivant && ok) setDemarree(true)
    }
    void openPanel(onResume.id)
    return () => {
      vivant = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Les questions arrivent par le dossier : un hook les y dépose.
  useEffect(() => {
    return window.atelier.onDraftChange((quel, d) => {
      if (quel === id) setAsks(d.asks)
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
    let vivant = true
    amorce.current = true
    const lire = (): void => {
      void window.atelier.contenu(id).then((c) => {
        if (!vivant) return
        setApercus(c.apercus)
        setWf(c.workflow)
        setGestion(c.gestion)
        // Mis au propre : c'est la mise au propre qui le dit en appelant
        // phase_done, et le processus principal ferme sa session une fois son
        // tour fini. L'écran ne fait que suivre.
        setPhase(c.phase)
        setType(c.type)
        const corps = rendu(c.body, c.decouvertes)
        if (corps !== ours.current && !editionRef.current) {
          ours.current = corps
          setFichier(corps)
          if (!amorce.current) clignote()
        }
        amorce.current = false
      })
    }
    lire()
    const t = setInterval(lire, 1200)
    return () => {
      vivant = false
      clearInterval(t)
    }
  }, [id])

  /** Lancer la mise au propre, sans montrer son terminal : on regarde le ticket se remplir. */
  const lancerMiseAuPropre = (): void => {
    if (!id || !project) return
    setPanne(null)
    setOnglet('ticket')
    setOngletSession(MISE_AU_PROPRE)
    setRanges((l) => l.filter((x) => x !== MISE_AU_PROPRE))
    setDemarree(true)
    void window.atelier.lancerMiseAuPropre(id)
  }

  const { title: titreDuCorps, body } = split(file)
  // Le corps fait autorité dès qu'il porte un titre : c'est celui que l'agent a
  // écrit, et il remplace le provisoire.
  const title = titreDuCorps.trim() || titreBase
  const m = model(type)

  // Une question qui arrive fait monter la session et ouvre le suivi — elle
  // bloque l'agent, donc elle passe devant. Sans verrouiller ni l'un ni l'autre.
  // On n'ouvre que sur une question NEUVE, repérée par son identifiant. Se fier
  // au nombre rouvrait le panneau dès que le dossier du brouillon notifiait :
  // le replier semblait alors sans effet, parce qu'il se dépliait aussitôt.
  const dernierAsk = useRef<string | null>(null)
  useEffect(() => {
    const q = asks[0]?.qid ?? null
    if (q === null || q === dernierAsk.current) return
    dernierAsk.current = q
    setSessionVisible(true)
    setCote('suivi')
  }, [asks])

  // Les sessions et les terminaux vivants, relus régulièrement : une session
  // peut naître ou mourir sans que cet écran y soit pour quelque chose.
  useEffect(() => {
    if (!id) return
    let vivant = true
    const lire = (): void => {
      void window.atelier.ticketSessions(id).then((l) => {
        if (vivant)
          setSessions(
            l.map((x) => ({
              id: x.id,
              phase: x.phase as SessionPhase,
              started_at: x.started_at,
              ended_at: x.ended_at,
            })),
          )
      })
      void window.atelier.terminalStates().then((l) => vivant && setEtats(l))
    }
    lire()
    const t = setInterval(lire, 1500)
    return () => {
      vivant = false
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
  const ongletsPhases: SessionPhase[] =
    !ranges.includes(MISE_AU_PROPRE) &&
    (phase === 'brut' || sessions.some((x) => x.phase === MISE_AU_PROPRE))
      ? [MISE_AU_PROPRE]
      : []

  // Incrémenté pour forcer le remontage du terminal : se rebrancher sur une
  // session morte rend son dernier écran, pas un processus neuf.
  const [relance, setRelance] = useState(0)
  // Le dossier de travail isolé du ticket et sa branche, dès qu'ils existent.
  const [worktree, setWorktree] = useState<{ path: string; branch: string } | null>(null)
  /** Le processus de cette session vit-il ? Et travaille-t-il vraiment ? */
  const vit = (p: SessionPhase): boolean =>
    etats.some((e) => e.id === termKey(id ?? '', p) && e.alive)
  const travaille = (p: SessionPhase): boolean =>
    etats.some((e) => e.id === termKey(id ?? '', p) && e.busy)

  /** La session qui a posé une question, pour la marquer. */
  const phaseQuiAttend = (a: Ask): SessionPhase | null =>
    sessions.find((x) => x.id === a.session)?.phase ?? null

  /**
   * La section du suivi sous laquelle une question se range. Une question dont
   * la session n'est pas (encore) connue va sous le workflow s'il est lancé —
   * c'est lui qui pose les questions —, sinon sous la mise au propre.
   */
  const rangeeSous = (a: Ask): SessionPhase =>
    phaseQuiAttend(a) ?? (aSession(WORKFLOW) ? WORKFLOW : MISE_AU_PROPRE)

  /** L'identifiant de la session de l'onglet courant, pour lire sa fenêtre. */
  const sessionDeLOnglet =
    sessions.filter((x) => x.phase === ongletSession).at(-1)?.id ??
    (ongletSession === MISE_AU_PROPRE ? session : '')

  /** La clé du terminal affiché : celle d'une session, ou celle d'un shell. */
  const cle = (o: SessionPhase | string): string =>
    typeof o === 'string' && o.startsWith('shell')
      ? shellKey(id ?? '', Number(o.slice(5)))
      : termKey(id ?? '', o as SessionPhase)

  /** Cette session a-t-elle déjà existé ? Alors on peut la rouvrir. */
  const aSession = (p: SessionPhase): boolean => sessions.some((x) => x.phase === p)

  /** La session du workflow : existe-t-elle, et est-elle close ? */
  const aWorkflow = aSession(WORKFLOW) || vit(WORKFLOW) || voirWorkflow
  const workflowClos =
    !vit(WORKFLOW) && (sessions.find((x) => x.phase === WORKFLOW)?.ended_at ?? null) !== null

  // Les onglets de session : la mise au propre, puis le workflow quand il a été lancé.
  const ongletsSession: SessionPhase[] = [
    ...ongletsPhases,
    ...(aWorkflow && !ranges.includes(WORKFLOW) ? [WORKFLOW] : []),
  ]
  const aDesOnglets = ongletsSession.length > 0 || shells.length > 0

  /**
   * Lancer le workflow : le processus principal prépare le dossier de travail
   * et ouvre la session ; le terminal se monte ENSUITE et s'y rebranche. Monté
   * avant, il en aurait ouvert une seconde.
   */
  const lancerWorkflow = (): void => {
    if (!id || lancement) return
    setPanne(null)
    setLancement(true)
    setRanges((l) => l.filter((x) => x !== WORKFLOW))
    setOngletSession(WORKFLOW)
    setSessionVisible(true)
    void window.atelier.lancerWorkflow(id).then(async (r) => {
      setLancement(false)
      if (!r.ok) {
        setPanne(r.raison)
        return
      }
      setVoirWorkflow(true)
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
  const montreBloc =
    session_visible &&
    aDesOnglets &&
    (demandeVue || shells.length > 0 || aWorkflow || lancement)

  // Ouvrir l'onglet d'une session SUFFIT à la retrouver. Reprendre ne la
  // fait rien exécuter : elle rouvre sa conversation à son prompt, et la consigne
  // d'ouverture n'est posée que pour une session neuve. Un bouton de plus pour
  // ça ne protégeait de rien.
  const estShell = typeof ongletSession === 'string' && ongletSession.startsWith('shell')
  const mode = estShell ? 'terminal' : (modes[ongletSession as SessionPhase] ?? 'lisible')
  const montreTerminal =
    estShell ||
    // Le workflow ne se rouvre pas tout seul une fois clos : monter son terminal
    // le reprendrait, et un ticket « à vérifier » repartirait sans qu'on l'ait
    // demandé. On le montre vivant, ouvert, ou quand on a cliqué pour reprendre.
    (ongletSession === WORKFLOW
      ? !lancement && (vit(WORKFLOW) || voirWorkflow || (aSession(WORKFLOW) && !workflowClos))
      : (ongletSession === MISE_AU_PROPRE && started) ||
        vit(ongletSession as SessionPhase) ||
        aSession(ongletSession as SessionPhase))

  // Stable d'un rendu à l'autre : le terminal se remonte si ses props changent
  // d'identité, et une fonction en ligne en change à chaque fois.
  const retientSession = useCallback(
    (s: string, wt: string, branche: string) => {
      if (ongletSession === MISE_AU_PROPRE) setSession(s)
      // Le worktree naît à l'ouverture de la session qui en a besoin, pas avant :
      // c'est elle qui nous le rend.
      if (wt) setWorktree({ path: wt, branch: branche })
    },
    [ongletSession],
  )

  /** Ce qui est déjà répondu dans un tour. */
  const repondu = (qid: string): Record<number, string> => reponses[qid] ?? {}

  /** Un tour complet part tout seul : l'agent attend, il n'y a rien à confirmer. */
  const envoyer = (a: Ask): void => {
    if (!id) return
    const r = repondu(a.qid)
    const texte = a.questions
      .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${r[i]}`)
      .join('\n\n')
    void window.atelier.replyAsk(id, a.qid, texte)
    setAsks((l) => l.filter((x) => x.qid !== a.qid))
    setReponses((m) => {
      const n = { ...m }
      delete n[a.qid]
      return n
    })
  }

  /** Montrer ou cacher le bloc de la session, le temps qu'on reste dessus. */
  const basculeSession = (): void => setSessionVisible((v) => !v)

  /** Laisser la feuille redescendre, puis seulement disparaître. */
  const exit = (then: () => void): void => {
    setFerme(true)
    setTimeout(then, 220)
  }

  /**
   * Un ticket qu'on n'a pas commencé n'est pas un ticket.
   *
   * Pas de titre, pas de texte, aucune session : il ne reste rien à relire et il
   * encombrerait le tableau. On l'efface en sortant — avec son dossier, qui ne
   * sert plus à personne.
   */
  const vide =
    title.trim() === '' &&
    file.trim().replace(/^#\s*$/, '') === '' &&
    sessions.length === 0

  // Quitter n'arrête rien : la session continue.
  const leave = (): void => {
    if (closing) return
    if (!id) return exit(onClose)
    if (vide) void window.atelier.deleteTicket(id)
    else void window.atelier.touchTicket(id, title, counted.done, counted.total)
    exit(onClose)
  }


  /** Arrêter la session du workflow : le ticket passe « à vérifier ». */
  const arreterWorkflow = (): void => {
    setConfirmeArret(false)
    setVoirWorkflow(false)
    if (id) void window.atelier.closeTerminal(cle(WORKFLOW))
  }
  // Le workflow part une fois le ticket mis au propre, et une seule fois.
  const peutLancer = phase !== 'brut' && !aWorkflow && nomWorkflow !== ''
  // Arrêter, c'est couper : le bouton n'existe que si la session tourne, et il
  // demande confirmation en disant ce qui sera coupé. « Terminer » laissait
  // croire à une fin propre ; il fermait la session en plein travail.
  const peutArreter = vit(WORKFLOW)
  const [confirmeArret, setConfirmeArret] = useState(false)
  const nomDuWorkflow = wf?.nom || nomWorkflow || NOMS[WORKFLOW]
  const colonne = COLONNES.find((c) => c.id === (gestion?.etat ?? 'a_faire'))

  /** Ce que l'arrêt coupera, en toutes lettres, d'après l'état réel. */
  const coupe: string[] = [
    ...(travaille(WORKFLOW) ? ['la session est en train de répondre : son tour en cours s’arrête net'] : []),
    ...((gestion?.sousAgents ?? 0) > 0
      ? [
          gestion!.sousAgents > 1
            ? `${gestion!.sousAgents} sous-agents travaillent pour elle : ils s’arrêtent aussi`
            : 'un sous-agent travaille pour elle : il s’arrête aussi',
        ]
      : []),
    ...(asks.length > 0 ? ['ses questions sans réponse disparaissent'] : []),
  ]

  const boutonLancer = (
    <Button size="sm" onClick={lancerWorkflow} disabled={lancement || !project}>
      <Sparkles />
      {lancement ? 'Préparation…' : `Lancer ${nomWorkflow}`}
    </Button>
  )
  const boutonArreter = (
    <Button
      size="sm"
      variant="outline"
      title="Arrête la session du workflow : le ticket passe « à vérifier »"
      onClick={() => setConfirmeArret(true)}
    >
      <Square className="fill-current" />
      Arrêter
    </Button>
  )

  /** Ouvrir le terminal d'une session depuis le suivi, ou le masquer s'il est déjà là. */
  const basculeTerminal = (p: SessionPhase): void => {
    if (montreBloc && ongletSession === p) {
      setSessionVisible(false)
      return
    }
    setDemandeVue(true)
    setRanges((l) => l.filter((x) => x !== p))
    setOngletSession(p)
    setSessionVisible(true)
  }

  /**
   * Une section du suivi : la session, ce qu'elle fait, l'accès à son terminal,
   * puis ses questions en attente et ce qu'on peut y faire.
   */
  const section = (
    p: SessionPhase,
    nom: string,
    detail: string,
    ouvrable: boolean,
    actions: React.ReactNode,
  ): React.JSX.Element => {
    const I = ICONES[p]
    const siennes = asks.filter((a) => rangeeSous(a) === p)
    const affiche = montreBloc && ongletSession === p
    return (
      <div key={p}>
        <div className="flex items-center gap-2.5 border-y bg-muted/40 py-3 pl-3 pr-3">
          <I className={`size-4 shrink-0 ${vit(p) || aSession(p) ? 'text-primary' : 'text-muted-foreground/50'}`} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-lecture font-semibold">{nom}</span>
            {detail && <span className="truncate text-note text-muted-foreground">{detail}</span>}
          </span>
          {/* Ce qui se passe DANS la session, en toutes lettres. Une nuance de
              couleur sur une icône se rate ; un mot et un rond qui bat, non.
              Au repos, on dit seulement que son terminal est ouvert : « en
              attente » se lisait « t'attend », même une étape faite. Ce qui
              t'attend vraiment est dans la ligne du dessous et dans les
              questions. */}
          {travaille(p) || (p === WORKFLOW && vit(p) && (gestion?.sousAgents ?? 0) > 0) ? (
            <span className="flex shrink-0 items-center gap-1.5 text-micro text-primary">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
              </span>
              {travaille(p) ? 'travaille' : 'un sous-agent travaille'}
            </span>
          ) : vit(p) ? (
            <span className="shrink-0 text-micro text-muted-foreground">terminal ouvert</span>
          ) : null}
          <button
            onClick={() => ouvrable && basculeTerminal(p)}
            disabled={!ouvrable}
            title={
              affiche
                ? 'Masquer le terminal  ⌘J'
                : ouvrable
                  ? 'Ouvrir son terminal  ⌘J'
                  : "Pas encore de session : son terminal s'ouvrira quand elle partira."
            }
            className={`flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
              affiche
                ? 'border-primary/40 bg-primary/10 text-primary'
                : ouvrable
                  ? 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                  : 'border-transparent text-muted-foreground/25'
            }`}
          >
            <TerminalIcon className="size-3.5" />
          </button>
        </div>

        {/* Ce qui t'attend d'abord : une question bloque un agent. */}
        {siennes.map((a) => {
          const r = repondu(a.qid)
          const faites = a.questions.filter((_, i) => r[i]).length
          const toutes = faites === a.questions.length
          return (
            <div key={a.qid}>
              {a.questions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => setOuverte({ qid: a.qid, i })}
                  className="flex w-full items-center gap-2 border-b py-2 pl-7 pr-3 text-left hover:bg-accent/40"
                >
                  {r[i] ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-teal-500" />
                  ) : (
                    <Circle className="size-3.5 shrink-0 text-amber-500" />
                  )}
                  {/* LA QUESTION, pas son étiquette : l'agent nomme ses en-têtes
                      comme il veut, la question dit toujours de quoi il s'agit. */}
                  <span className="min-w-0 flex-1 truncate text-ui leading-snug" title={q.question}>
                    {q.question || q.header || `Question ${i + 1}`}
                  </span>
                </button>
              ))}
              <div className="border-b px-3 py-2">
                <Button size="sm" className="w-full" disabled={!toutes} onClick={() => envoyer(a)}>
                  Répondre {toutes ? '' : `(${faites}/${a.questions.length})`}
                </Button>
              </div>
            </div>
          )
        })}
        {actions && <div className="flex flex-wrap gap-2 border-b px-3 py-2.5">{actions}</div>}
      </div>
    )
  }

  /**
   * La fiche de droite : le suivi, les modifications, les fichiers.
   *
   * Posée dans une variable parce qu'elle change de PLACE selon la disposition.
   * Session en bas : elle vit dans le panneau du haut, et le terminal prend
   * toute la largeur de la fenêtre. Session à côté : elle reprend sa place à
   * droite de l'ensemble.
   */
  const fiche = panneauDroit ? (
       <aside className="flex w-[340px] shrink-0 flex-col overflow-hidden border-l bg-card">
         <div className="flex shrink-0 items-center border-b">
           <Onglet
             actif={cote === 'suivi'}
             sur={() => setCote('suivi')}
             nom="Suivi"
             icone={<Milestone className="size-3.5" />}
             marque={asks.length > 0 ? String(asks.reduce((n, a) => n + a.questions.length, 0)) : undefined}
             alerte={asks.length > 0}
           />
           <Onglet
             actif={cote === 'modifs'}
             sur={() => setCote('modifs')}
             nom="Modifs"
             icone={<GitBranch className="size-3.5" />}
           />
           <Onglet
             actif={cote === 'fichiers'}
             sur={() => setCote('fichiers')}
             nom="Fichiers"
             icone={<FolderTree className="size-3.5" />}
           />
         </div>

         <div className="flex min-h-0 flex-1 flex-col">
           {/* Le flux d'un ticket, dans l'ordre : sa mise au propre, puis son
               workflow. Chacune avec ce qu'elle fait, son terminal, et ce
               qu'elle attend de toi. */}
           {cote === 'suivi' && (
             <ScrollArea className="min-h-0 w-full flex-1">
               <div className="flex flex-col py-1">
                 {section(
                   MISE_AU_PROPRE,
                   NOMS[MISE_AU_PROPRE],
                   phase !== 'brut'
                     ? 'faite'
                     : travaille(MISE_AU_PROPRE)
                       ? 'en cours'
                       : aSession(MISE_AU_PROPRE) || vit(MISE_AU_PROPRE)
                         ? 'ouverte, au repos'
                         : 'pas commencée',
                   phase === 'brut' || aSession(MISE_AU_PROPRE),
                   phase === 'brut' && !aSession(MISE_AU_PROPRE) && !vit(MISE_AU_PROPRE) ? (
                     <button
                       onClick={lancerMiseAuPropre}
                       disabled={!project}
                       className="halo-attente flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-micro font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                     >
                       <Play className="size-3 fill-current" />
                       Créer le ticket
                     </button>
                   ) : null,
                 )}
                 {section(
                   WORKFLOW,
                   nomDuWorkflow,
                   aWorkflow
                     ? [colonne?.title, gestion?.progression?.libelle].filter(Boolean).join(' · ')
                     : phase === 'brut'
                       ? 'partira une fois le ticket mis au propre'
                       : 'pas encore lancé',
                   aWorkflow,
                   peutLancer ? boutonLancer : peutArreter ? boutonArreter : null,
                 )}
               </div>
             </ScrollArea>
           )}
           {cote === 'modifs' && <RepoPanel cwd={worktree?.path ?? project?.path ?? ''} />}
           {cote === 'fichiers' && <RepoTree cwd={worktree?.path ?? project?.path ?? ''} />}
         </div>

       </aside>
  ) : null

  // Échap referme, comme une boîte de dialogue — sans en être une. ⌘J bascule la
  // session, comme dans tous les éditeurs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // Une boîte ouverte se ferme d'abord : Échap ne doit pas quitter le ticket.
      if (confirmeArret) return
      if (e.key === 'Escape') leave()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        basculeSession()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    /* Un plan de travail, pas un objet posé.
       Les blocs flottants, arrondis, séparés par du vide, demandaient à l'œil de
       recoudre trois surfaces alors qu'il n'y a qu'une seule chose à faire : un
       ticket. Tout est collé, les zones se partagent un filet, et la place va au
       contenu plutôt qu'aux marges. C'est la disposition d'un éditeur, et c'est
       un outil de travail. */
    <div
      role="dialog"
      aria-label="Le ticket"
      className={`absolute inset-0 z-30 flex bg-background ${
        closing ? 'animate-[part_.14s_ease-in_forwards]' : 'animate-[voile_.16s_ease-out]'
      }`}
    >
       <div className="flex min-h-0 min-w-0 flex-1 flex-col">

        {/* Deux blocs posés l'un sur l'autre, pas deux moitiés d'une même
            surface : le ticket et la session sont deux choses, et l'espace entre
            eux le dit mieux qu'un trait. La poignée EST cet espace — elle se
            saisit toujours, elle ne se peint plus. C'est le bloc du bas qui
            grandira : jetons consommés, sous-agents en vol, leur fenêtre. */}
        <ResizablePanelGroup
          orientation={aCote ? 'horizontal' : 'vertical'}
          /* La clé force le remontage au changement d'axe : le groupe garde
             sinon les tailles de l'ancien sens, et le ticket se retrouvait à
             46 % de la LARGEUR après être passé à droite. */
          key={aCote ? 'cote' : 'bas'}
          className="min-h-0 flex-1"
        >
          <ResizablePanel
            defaultSize={montreBloc ? (aCote ? '58' : '54') : '100'}
            minSize="20"
            className="min-h-0 overflow-hidden"
          >
           <div className="flex h-full min-h-0 overflow-hidden">
            <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-background">
            {/* UNE RANGÉE POUR LES BOUTONS, UNE POUR LE TITRE. Côte à côte, la
                croix repoussait le titre de trente pixels et il ne commençait
                plus à la même colonne que le texte en dessous — c'est ce
                décalage qui faisait que la page ne tenait pas ensemble. */}
            <div className="flex shrink-0 items-center gap-1 px-4 pt-3">
              <Button
                variant="ghost"
                size="icon"
                className="size-7 shrink-0"
                onClick={leave}
                title={started ? 'Fermer — la session continue' : 'Fermer'}
                aria-label="Fermer"
              >
                <X />
              </Button>
              {/* L'identifiant court, le même que dans le tableau et ⌘K. La
                  refonte de cet en-tête est pour la vague 2. */}
              <Ident className="ml-1" title="Identifiant du ticket">
                {identifiant(project?.name ?? onResume.project.split('/').pop() ?? '', numero)}
              </Ident>
              <span className="flex-1" />
              {/* Où en est le workflow, en toutes lettres. La colonne du tableau
                  dit ce que TU as à faire ; ceci dit ce que LUI fait. */}
              {wf && (
                <span className="mr-2 text-note text-muted-foreground">
                  {wf.nom} · {wf.progression.libelle}
                </span>
              )}
              {/* Lancer et Arrêter vivent dans le suivi, à droite. Panneau
                  fermé, ils remontent ici : on ne doit jamais avoir à ouvrir un
                  panneau pour faire avancer un ticket. */}
              {!panneauDroit && peutLancer && boutonLancer}
              {!panneauDroit && peutArreter && boutonArreter}
            </div>
            <div className="shrink-0 px-7 pb-5 pt-2">
              <h2 className="text-affiche font-semibold leading-tight tracking-tight">
                {title.trim() || <span className="text-muted-foreground/40">{m.hint}</span>}
              </h2>
            </div>


            {/* Les sections du ticket, dans le bloc du ticket : c'est lui
                qu'elles font changer. La fiche de droite décrit l'état, elle ne
                le pilote pas. */}
            <div className="flex shrink-0 items-center border-b px-4">
              <Onglet
                actif={onglet === 'ticket'}
                sur={() => setOnglet('ticket')}
                nom="Le ticket"
                icone={<FileText className="size-3.5" />}
              />
              <Onglet
                actif={onglet === 'plan'}
                sur={() => setOnglet('plan')}
                nom="Le plan"
                icone={<ListChecks className="size-3.5" />}
                eteint={!wf?.plan}
              />
              {/* Le journal du workflow : ce qu'il a fait, et les décisions
                  qu'il a prises sans toi. */}
              {wf && (
                <Onglet
                  actif={onglet === 'journal'}
                  sur={() => setOnglet('journal')}
                  nom="Le journal"
                  icone={<ScrollText className="size-3.5" />}
                  eteint={!wf.journal}
                />
              )}
              {/* Les aperçus web. Une session qui lance un serveur l'annonce
                  avec l'outil `apercu`, et il arrive ici — plutôt qu'une URL
                  écrite dans un terminal, qu'il faut aller ouvrir à côté et
                  retrouver à chaque fois. */}
              {apercus.map((a) => (
                <Onglet
                  key={a.id}
                  actif={onglet === `vue:${a.id}`}
                  sur={() => setOnglet(`vue:${a.id}`)}
                  nom={a.titre || hote(a.url)}
                  icone={<Globe className="size-3.5" />}
                  fermer={() => {
                    void window.atelier.fermerApercu(a.id)
                    setApercus((l) => l.filter((x) => x.id !== a.id))
                    if (onglet === `vue:${a.id}`) setOnglet('ticket')
                  }}
                  fermerTitre="Ranger cet aperçu"
                />
              ))}
            </div>

            <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${writing ? 'volet-ecrit' : ''}`}>
              {/* Un aperçu prend tout le volet : une page web dans une zone qui
                  défile déjà défilerait deux fois. Les onglets restent montés
                  pour garder leur historique et ne pas recharger un serveur de
                  développement à chaque aller-retour. */}
              {apercus.map((a) => (
                <div
                  key={a.id}
                  className={cn(
                    'min-h-0 flex-1',
                    onglet === `vue:${a.id}` ? 'flex' : 'hidden',
                  )}
                >
                  <Navigateur url={a.url} ticket={id ?? ''} />
                </div>
              ))}
              {onglet.startsWith('vue:') ? null : (
              <ScrollArea className="min-h-0 w-full flex-1">
                {/* La largeur de lecture, pas celle de la fenêtre. Une ligne de
                    120 signes fait perdre le début de la suivante à chaque
                    retour — c'est le défaut le plus coûteux d'un écran large, et
                    le seul qu'on ne voit pas en le regardant. */}
                <div className="mesure min-w-0 px-7 py-7">
                  {/* Une page blanche. Rien n'annonce ce qui vient : on regarde
                      le ticket apparaître. Le gabarit, lui, est dans le prompt. */}
                  {/* Les propriétés du ticket, une par ligne, comme Notion : un
                      intitulé à gauche, sa valeur à droite. Sur une seule ligne,
                      elles se lisaient comme une phrase et la hiérarchie
                      disparaissait. Elles défilent avec le contenu — on les
                      consulte en arrivant, pas en permanence. */}
                  {/* Sur les DEUX onglets. Elles décrivent le ticket, pas son
                      corps : les cacher en passant au plan faisait perdre le
                      dépôt, la branche et le worktree au moment précis où on en
                      a besoin. */}
                  {!onglet.startsWith('vue:') && (
                    <dl className="mb-7 flex flex-col gap-1 border-b pb-6">
                      {/* Le type se change à la main ; la mise au propre peut
                          aussi l'avoir corrigé d'après la demande, et on le dit. */}
                      <Propriete icone={<Tag className="size-3.5" />} nom="Type">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              className="-mx-1.5 flex items-center gap-1.5 rounded px-1.5 py-0.5 text-ui hover:bg-accent"
                              title="Changer le type"
                            >
                              <span
                                className="size-2 shrink-0 rounded-full"
                                style={{ background: m.tint }}
                              />
                              {m.name}
                              {type !== onResume.type && (
                                <span className="text-muted-foreground">
                                  · créé en {model(onResume.type).name.toLowerCase()}
                                </span>
                              )}
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            {TEMPLATES.map((t) => (
                              <DropdownMenuItem
                                key={t.id}
                                onClick={() => {
                                  if (!id || t.id === type) return
                                  setType(t.id)
                                  void window.atelier.changerType(id, t.id)
                                }}
                              >
                                <span
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ background: t.tint }}
                                />
                                {t.name}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </Propriete>

                      <Propriete icone={<FolderGit2 className="size-3.5" />} nom="Dépôt">
                        <span className="font-mono text-ui">{project?.slug ?? ''}</span>
                      </Propriete>

                      {/* Ce que TU as à faire sur ce ticket — la colonne du
                          tableau —, puis où en est son workflow. */}
                      <Propriete icone={<Milestone className="size-3.5" />} nom="État">
                        <span className="flex items-center gap-1.5 text-ui">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: colonne?.tint }}
                          />
                          {colonne?.title}
                          {phase === 'brut' && (
                            <span className="text-muted-foreground">· mise au propre</span>
                          )}
                        </span>
                      </Propriete>

                      {gestion?.progression && (
                        <Propriete icone={<Sparkles className="size-3.5" />} nom="Progression">
                          <span className="text-ui">
                            {nomDuWorkflow} · {gestion.progression.libelle}
                          </span>
                        </Propriete>
                      )}

                      {worktree && (
                        <>
                          <Propriete icone={<FolderGit2 className="size-3.5" />} nom="Worktree">
                            <span className="font-mono text-ui" title={worktree.path}>
                              {worktree.path.replace(/^\/Users\/[^/]+/, '~')}
                            </span>
                          </Propriete>
                          <Propriete icone={<GitBranch className="size-3.5" />} nom="Branche">
                            <span className="font-mono text-ui">{worktree.branch}</span>
                          </Propriete>
                        </>
                      )}

                      <Propriete icone={<Hash className="size-3.5" />} nom="Session">
                        {session ? (
                          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-ui">
                            {session.slice(0, 8)}
                          </code>
                        ) : (
                          <span className="text-ui text-muted-foreground/60">
                            pas encore démarrée
                          </span>
                        )}
                      </Propriete>

                      {failure && (
                        <Propriete icone={<CircleAlert className="size-3.5" />} nom="Erreur">
                          <span className="text-ui text-destructive">{failure}</span>
                        </Propriete>
                      )}
                    </dl>
                  )}

                  {wf && (onglet === 'plan' || onglet === 'journal') ? (
                    /* Les documents du WORKFLOW, tels qu'il les écrit dans le
                       dossier de travail. En lecture seule : l'atelier les lit,
                       il ne les traduit ni ne les réécrit (décision 011). */
                    (() => {
                      const doc = onglet === 'plan' ? wf.plan : wf.journal
                      if (!doc)
                        return (
                          <p className="text-ui leading-relaxed text-muted-foreground/50">
                            {onglet === 'plan'
                              ? "Pas encore de plan : il s'écrit après l'entretien."
                              : "Pas encore de journal : il commence avec le code."}
                          </p>
                        )
                      return (
                        <>
                          <p className="mb-4 font-mono text-note text-muted-foreground/70">
                            {doc.chemin.replace(/^\/Users\/[^/]+/, '~')}
                            {wf.journal?.copie && onglet === 'journal'
                              ? " — copie gardée par l'atelier, l'original a été effacé"
                              : ''}
                          </p>
                          <Document
                            key={onglet}
                            /* Un journal est une ligne par événement, sans ligne
                               vide : en Markdown, elles se fondraient en un
                               paragraphe. */
                            texte={
                              onglet === 'journal' ? doc.texte.replace(/\n(?=[^\n])/g, '\n\n') : doc.texte
                            }
                            lecture
                            surChangement={() => {}}
                          />
                        </>
                      )
                    })()
                  ) : onglet === 'plan' || onglet === 'journal' ? (
                    <p className="text-ui leading-relaxed text-muted-foreground/50">
                      {phase === 'brut'
                        ? "Le plan viendra du workflow, une fois le ticket mis au propre."
                        : `Le plan viendra du workflow : lance ${nomDuWorkflow}.`}
                    </p>
                  ) : body.trim() === '' ? (
                    travaille(MISE_AU_PROPRE) ? (
                      <Redaction quoi="Mise au propre…" />
                    ) : (
                      <p className="text-ui leading-relaxed text-muted-foreground/50">
                        {aSession(MISE_AU_PROPRE) || vit(MISE_AU_PROPRE)
                          ? "La mise au propre est ouverte mais au repos. Son terminal, dans le suivi, dira ce qu'elle attend."
                          : "Lance la mise au propre : c'est elle qui rédigera le ticket, ici même."}
                      </p>
                    )
                  ) : (
                    <Document
                      texte={body}
                      placeholder="Écris le ticket…"
                      surFocus={setEdition}
                      surChangement={(md) => {
                        /* ON RECOUD LE TITRE. L'éditeur ne reçoit que le CORPS —
                           le titre vit en haut de l'écran, pas dans le document.
                           Écrire le corps seul effaçait donc la première ligne du
                           ticket, et le « ## » suivant devenait son titre. */
                        const entier = joindre(title, md)
                        ours.current = entier
                        if (id) void window.atelier.ecrireTicket(id, entier)
                      }}
                    />
                  )}
                </div>
              </ScrollArea>
              )}

            </div>

            </div>
            {!aCote && fiche}
           </div>
          </ResizablePanel>

          {/* L'espace entre les blocs, et rien d'autre. Il passe par le style en
              ligne : les classes de variante de la poignée sur son orientation
              l'emportent sur une hauteur posée en classe, et une marge sur les
              blocs les faisait déborder de leur panneau — d'où le défilement
              fantôme de six pixels. */}
          {montreBloc && (
           <>
            <ResizableHandle />

            <ResizablePanel
              defaultSize={aCote ? '42' : '46'}
              minSize="15"
              className="min-h-0 overflow-hidden"
            >
             {/* Deux blocs côte à côte : la session aux deux tiers, son tableau
                 de bord au tiers. La barre d'onglets appartient au terminal et
                 s'arrête donc au tableau — elle ne le survole pas. */}
             <ResizablePanelGroup orientation="horizontal" className="h-full">
             <ResizablePanel defaultSize="66" minSize="30" className="min-w-0">
             <div className="flex h-full flex-col overflow-hidden bg-card">
              {/* Un onglet par session : la mise au propre et le workflow ont
                  chacun leur rôle et leur transcription, et ne font pas le même
                  métier. */}
              <div className="flex h-9 shrink-0 items-center border-b">
                {ongletsSession.map((p) => {
                  const attend = asks.some((a) => phaseQuiAttend(a) === p)
                  return (
                    <Onglet
                      key={p}
                      actif={ongletSession === p}
                      sur={() => setOngletSession(p)}
                      nom={p === WORKFLOW ? nomDuWorkflow : NOMS[p]}
                      alerte={attend}
                      icone={
                        /* L'icône dit la phase, la pastille dit l'état — on
                           t'attend (ambre), elle travaille (le battement), elle
                           est là mais au repos, elle n'est plus. Un rond qui bat
                           pendant qu'une session attend au prompt ment. */
                        <span className="relative flex shrink-0 items-center">
                          {(() => {
                            const I = ICONES[p]
                            return <I className="size-3.5" />
                          })()}
                          <span
                            className={`absolute -right-1 -top-0.5 size-1.5 rounded-full ${
                              attend
                                ? 'bg-amber-500'
                                : travaille(p)
                                  ? 'animate-pulse bg-primary'
                                  : vit(p)
                                    ? 'bg-primary/50'
                                    : 'bg-transparent'
                            }`}
                          />
                        </span>
                      }
                      eteint={!aSession(p)}
                      fermerTitre="Retirer cet onglet — la session continue"
                      fermer={() => {
                        // On RANGE l'onglet, on ne ferme pas la session : elle
                        // continue, et l'icône de son terminal dans le suivi la
                        // ramène.
                        setRanges((l) => [...l, p])
                        if (ongletSession === p) {
                          // Vers un onglet qui RESTE — une session encore là, ou
                          // un shell. S'il n'en reste aucun, le bloc disparaît
                          // de lui-même et il n'y a rien à désigner.
                          const autre = ongletsSession.find((x) => x !== p)
                          if (autre) setOngletSession(autre)
                          else if (shells.length > 0) setOngletSession(`shell${shells[0]}`)
                        }
                      }}
                    />
                  )
                })}

                {shells.map((n) => (
                  <Onglet
                    key={n}
                    actif={ongletSession === `shell${n}`}
                    sur={() => setOngletSession(`shell${n}`)}
                    nom={`Terminal ${n}`}
                    icone={<TerminalIcon className="size-3.5" />}
                    fermerTitre="Fermer ce terminal"
                    fermer={() => {
                      void window.atelier.closeTerminal(shellKey(id ?? '', n))
                      setShells((l) => l.filter((x) => x !== n))
                      if (ongletSession === `shell${n}`) {
                        const autre = shells.find((x) => x !== n)
                        if (autre) setOngletSession(`shell${autre}`)
                        else if (ongletsSession.length > 0) setOngletSession(ongletsSession[0])
                      }
                    }}
                  />
                ))}

                {/* Un shell dans le worktree du ticket. Dès qu'un ticket a son
                    propre dossier, on veut y lancer des choses à la main — une
                    installation, un test, un coup d'œil au git — sans aller
                    retrouver le chemin dans un terminal d'ailleurs. */}
                <button
                  onClick={() => {
                    const n = (shells.at(-1) ?? 0) + 1
                    setShells((l) => [...l, n])
                    setOngletSession(`shell${n}`)
                  }}
                  title="Ouvrir un terminal dans le dossier du ticket"
                  className="rounded px-2 py-2 text-muted-foreground transition-colors hover:bg-accent/40 hover:text-foreground"
                >
                  <Plus className="size-3.5" />
                </button>

                <span className="flex-1" />

                {/* Lisible ou Terminal : la même session, en clair ou brute.
                    Basculer ne touche pas au terminal, qui reste monté
                    dessous. Un shell n'a que son terminal. */}
                {!estShell && (
                  <div className="mr-1.5 flex items-center rounded-md border p-0.5 text-note">
                    {(
                      [
                        { id: 'lisible', nom: 'Lisible' },
                        { id: 'terminal', nom: 'Terminal' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() =>
                          setModes((x) => ({ ...x, [ongletSession as SessionPhase]: m.id }))
                        }
                        aria-pressed={mode === m.id}
                        className={`rounded px-2 py-0.5 transition-colors ${
                          mode === m.id
                            ? 'bg-accent font-medium text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {m.nom}
                      </button>
                    ))}
                  </div>
                )}

                {/* Un menu plutôt que deux boutons toujours à l'écran. Le
                    terminal montre la TUI entière — c'est la transparence ; la
                    conversation montre ce qui s'est DIT, un geste par ligne. On
                    choisit une fois et on n'y revient pas souvent : deux
                    pastilles permanentes prenaient la place d'un onglet. */}
                <DropdownMenu>
                  <DropdownMenuTrigger
                    title="Vue et disposition"
                    className="mr-1.5 flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent"
                  >
                    <MoreHorizontal className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="text-note font-normal uppercase tracking-wide text-muted-foreground">
                      Disposition
                    </DropdownMenuLabel>
                    {(
                      [
                        { id: 'auto', nom: 'Selon la place', icone: Maximize2 },
                        { id: 'bas', nom: 'Sous le ticket', icone: PanelBottom },
                        { id: 'droite', nom: 'À côté du ticket', icone: PanelRight },
                      ] as const
                    ).map((d) => (
                      <DropdownMenuItem
                        key={d.id}
                        onSelect={() => {
                          setDispo(d.id)
                          localStorage.setItem('atelier.dispo', d.id)
                        }}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="flex items-center gap-2">
                          <d.icone className="size-3.5" />
                          {d.nom}
                          {d.id === 'auto' && (
                            <span className="text-note text-muted-foreground">
                              {large ? 'à côté' : 'dessous'}
                            </span>
                          )}
                        </span>
                        {dispo === d.id && <Check className="size-3.5 shrink-0" />}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={basculeSession}>
                      <span className="flex items-center gap-2">
                        <EyeOff className="size-3.5" />
                        Masquer la session
                      </span>
                    </DropdownMenuItem>
                    {/* Une session reprise rejoue le rôle qu'elle avait au
                        démarrage : aucune consigne corrigée depuis ne
                        l'atteindra jamais. Recommencer est le SEUL moyen, et
                        rien n'est perdu — la transcription reste lisible. */}
                    {!estShell && (
                      <DropdownMenuItem
                        onSelect={() => {
                          const p = ongletSession as SessionPhase
                          void window.atelier.oublierSession(id ?? '', p).then(() => {
                            setSession('')
                            setRelance((n) => n + 1)
                          })
                        }}
                      >
                        <span className="flex items-center gap-2">
                          <RotateCcw className="size-3.5" />
                          Recommencer à neuf
                        </span>
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

               {/* L'un OU l'autre, en pleine largeur. Partagés, les deux étaient
                   à l'étroit : un terminal de 55 % coupe les lignes de l'agent,
                   et 440 px pour une question à trois options longues oblige à
                   lire en colonne. On bascule, on ne rogne pas. */}
               <div className="relative min-h-0 min-w-0 flex-1">
              {id && !montreTerminal && (
                /* Un écran d'attente dit ce qui manque et propose de le faire.
                   Rien d'autre : le suivi, à droite, dit où en est le ticket. */
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                  {ongletSession === WORKFLOW ? (
                    <>
                      <p className="max-w-[44ch] text-ui text-muted-foreground">
                        {lancement
                          ? 'Préparation du dossier de travail…'
                          : 'La session du workflow est close. Le ticket attend que tu vérifies.'}
                      </p>
                      {!lancement && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            // Le terminal mort est encore en mémoire : on le
                            // retire, pour que le remontage reprenne la session.
                            void window.atelier.closeTerminal(cle(WORKFLOW)).then(() => {
                              setVoirWorkflow(true)
                              setRelance((n) => n + 1)
                            })
                          }}
                        >
                          Reprendre sa conversation
                        </Button>
                      )}
                    </>
                  ) : (
                  <>
                  <p className="max-w-[44ch] text-ui text-muted-foreground">
                    {project
                      ? 'Pas encore de mise au propre pour ce ticket.'
                      : "Choisis un dépôt : c'est lui qui donne son contexte à la session."}
                  </p>
                  {phase === 'brut' && (
                    <Button onClick={lancerMiseAuPropre} disabled={!project}>
                      Mettre au propre
                    </Button>
                  )}
                  </>
                  )}
                </div>
              )}
              {/* La conversation RECOUVRE le terminal, qui reste monté dessous :
                  le démonter détacherait le pseudo-terminal à chaque bascule. */}
              {id && montreTerminal && (
                <div className="h-full">
                <Terminal
                  key={`${cle(ongletSession)}:${relance}`}
                  id={cle(ongletSession)}
                  cwd={worktree?.path ?? project?.path ?? ''}
                  slug={project?.slug ?? ''}
                  // Celui de l’ouverture : le processus principal relit le type en base, et
                  // un changement ici remonterait le terminal.
                  type={onResume.type}
                  active={!!project}
                  session={ongletSession === MISE_AU_PROPRE ? session || undefined : undefined}
                  onSession={retientSession}
                />
                </div>
              )}
                {/* La vue lisible RECOUVRE le terminal, comme la conversation :
                    le xterm reste monté et branché dessous, intact au retour. */}
                {id &&
                  !estShell &&
                  mode === 'lisible' &&
                  (montreTerminal || aSession(ongletSession as SessionPhase)) && (
                    <div className="absolute inset-0 z-10">
                      <VueLisible
                        ticket={id}
                        phase={ongletSession as SessionPhase}
                        travaille={travaille(ongletSession as SessionPhase)}
                      />
                    </div>
                  )}
                {/* Une session arrêtée le DIT, et propose de repartir. Sans ça
                    on restait devant un écran figé sans savoir si l'agent
                    travaillait encore — c'est ce qui donnait l'impression que
                    l'atelier n'avait rien vu quand on coupait dans le terminal. */}
                {id && montreTerminal && !estShell && !vit(ongletSession as SessionPhase) && (
                  <div className="flex shrink-0 items-center gap-3 border-t bg-muted/40 px-4 py-2">
                    <span className="flex-1 text-ui text-muted-foreground">
                      La session s&apos;est arrêtée.
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void window.atelier.closeTerminal(cle(ongletSession))
                        setRelance((n) => n + 1)
                      }}
                    >
                      Repartir de sa conversation
                    </Button>
                  </div>
                )}
               </div>
             </div>
             </ResizablePanel>

             {/* Pas pour un shell : un shell n'a ni fenêtre de contexte ni
                 session à suivre, c'est un terminal ordinaire. */}
             {!estShell && (
               <>
                 <ResizableHandle />
                 <ResizablePanel defaultSize="34" minSize="18" className="min-w-0">
                   <Tableau session={sessionDeLOnglet} />
                 </ResizablePanel>
               </>
             )}
             </ResizablePanelGroup>
            </ResizablePanel>
           </>
          )}
        </ResizablePanelGroup>
       </div>

       {/* La fiche vit DANS le panneau du haut quand la session est en bas :
           le terminal prend alors toute la largeur de la fenêtre, et c'est bien
           ce qu'on veut d'un terminal. Côte à côte, elle reprend sa place à
           droite de tout. */}
       {aCote && fiche}

       {/* Une question, seule, avec toute la place. Elle était à l'étroit partout
           où on l'a mise ; une boîte ne vole rien puisqu'elle ne dure que le temps
           de répondre. */}
       {ouverte &&
         (() => {
           const a = asks.find((x) => x.qid === ouverte.qid)
           const q = a?.questions[ouverte.i]
           if (!a || !q) return null
           return (
             <QuestionDialog
               q={q}
               rang={ouverte.i + 1}
               total={a.questions.length}
               reponse={repondu(a.qid)[ouverte.i] ?? ''}
               onReponse={(r) =>
                 setReponses((m) => ({ ...m, [a.qid]: { ...(m[a.qid] ?? {}), [ouverte.i]: r } }))
               }
               onClose={() => setOuverte(null)}
             />
           )
         })()}

       {/* Arrêter coupe un travail peut-être en cours : on dit quoi avant. Une
           boîte de l'app, pas window.confirm, qui fige la page entière. */}
       <AlertDialog open={confirmeArret} onOpenChange={setConfirmeArret}>
         <AlertDialogContent>
           <AlertDialogHeader>
             <AlertDialogTitle>Arrêter {nomDuWorkflow} ?</AlertDialogTitle>
             <AlertDialogDescription>
               La session du workflow s’arrête, et le ticket passe « à vérifier ».
             </AlertDialogDescription>
           </AlertDialogHeader>
           {coupe.length > 0 && (
             <ul className="flex list-disc flex-col gap-1 pl-5 text-ui text-amber-700 dark:text-amber-400">
               {coupe.map((c) => (
                 <li key={c}>{c}</li>
               ))}
             </ul>
           )}
           <p className="text-ui text-muted-foreground">
             Ce qui est commité reste sur la branche, et le reste dans le dossier de travail.
           </p>
           <AlertDialogFooter>
             <AlertDialogCancel>Laisser tourner</AlertDialogCancel>
             <AlertDialogAction onClick={arreterWorkflow}>Arrêter</AlertDialogAction>
           </AlertDialogFooter>
         </AlertDialogContent>
       </AlertDialog>
    </div>
  )
}



/**
 * Une entrée du rail.
 *
 * Éteinte quand la section est vide : on voit qu'elle existe sans croire qu'il
 * s'y passe quelque chose. En ambre quand on t'attend — la seule couleur de
 * l'atelier qui veuille dire ça.
 */
function Onglet({
  actif,
  sur,
  nom,
  icone,
  marque,
  alerte,
  eteint,
  fermer,
  fermerTitre,
}: {
  actif: boolean
  sur: () => void
  nom: string
  icone: React.ReactNode
  marque?: string
  alerte?: boolean
  eteint?: boolean
  /** ranger cet onglet, si on en a le droit */
  fermer?: () => void
  fermerTitre?: string
}): React.JSX.Element {
  // Le filet de l'actif vit sur le CONTENEUR, pas sur le bouton : avec la croix
  // à côté, un filet posé sur le seul bouton s'arrêtait avant elle et paraissait
  // décalé.
  return (
    <div
      className={`group/onglet -mb-px flex items-center border-b-2 transition-colors ${
        actif ? 'border-primary bg-accent/40' : 'border-transparent hover:bg-accent/40'
      }`}
    >
      <button
        onClick={sur}
        aria-current={actif}
        className={`flex items-center gap-2 py-2 pl-3.5 text-ui ${fermer ? 'pr-1.5' : 'pr-3.5'} ${
          actif
            ? 'text-foreground'
            : eteint
              ? 'text-muted-foreground/40'
              : 'text-muted-foreground'
        } ${alerte ? 'text-amber-500' : ''}`}
      >
        {icone}
        {nom}
        {marque && (
          <span
            className={`min-w-4 rounded-full px-1 text-micro font-medium leading-4 ${
              alerte ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground'
            }`}
          >
            {marque}
          </span>
        )}
      </button>
      {fermer && (
        <button
          onClick={fermer}
          title={fermerTitre}
          className="mr-2 rounded p-0.5 text-muted-foreground/50 opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover/onglet:opacity-100"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  )
}

/**
 * Le ticket en train d'être écrit.
 *
 * Des lignes qui respirent plutôt qu'un tourniquet : un tourniquet dit
 * « attends », celles-ci disent « ça s'écrit », et c'est bien ce qui se passe.
 * Elles disparaissent dès la première ligne écrite — à partir de là, c'est
 * l'animation du texte lui-même qui prend le relais.
 */
function Redaction({ quoi }: { quoi: string }): React.JSX.Element {
  const largeurs = ['92%', '78%', '85%', '45%', '88%', '66%']
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2.5 text-ui text-muted-foreground">
        <span className="relative flex size-1.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
          <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
        </span>
        {quoi}
      </div>
      <div className="flex flex-col gap-3 text-muted-foreground">
        {largeurs.map((l, i) => (
          <div
            key={i}
            className="ligne-fantome"
            style={{ width: l, animationDelay: `${i * 160}ms` }}
          />
        ))}
      </div>
    </div>
  )
}
