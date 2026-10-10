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
  join as joindre,
  criteria,
  type TicketType,
} from '../../shared/templates'
import {
  DEMO,
  MISE_AU_PROPRE,
  shellKey,
  termKey,
  WORKFLOW,
  type Ask,
  type SessionPhase,
  type TicketPhase,
} from '../../shared/entities'
import type { Gestion } from '../../shared/gestion'
import { duree, identifiant, jetons } from '../../shared/format'
import { questionsVivantes } from '../../shared/questions'
import { Copiable, Ident, Raccourci } from '@/components/langage/divers'
import { Etat, IconeEtat, etatDePR, type NomEtat } from '@/components/langage/etat'
import { Progression } from '@/components/langage/progression'
import { Banniere } from '@/components/langage/banniere'
import { GroupeProprietes, Propriete } from '@/components/langage/proprietes'
import { IconeType } from '@/components/langage/type'
import { ItemsOuvrir } from '@/components/langage/ouvrir'
import { surValider } from '@/components/langage/dialogue'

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

/** Les deux sessions d'un ticket, à l'écran : leur nom. */
const NOMS: Record<SessionPhase, string> = { brut: 'Mise au propre', workflow: 'Workflow', demo: 'Démo' }
/** Ce qui reste après l'arrêt d'une session, dit avant de couper. */
const CE_QUE_L_ARRET_LAISSE: Record<SessionPhase, string> = {
  workflow: 'Le ticket passe « à vérifier ». Les commits et le dossier de travail restent.',
  demo: 'Les étapes déjà jouées restent dans l’onglet Démo.',
  brut: 'Ce qui est déjà écrit dans le ticket reste.',
}

import QuestionDialog from './QuestionDialog'
import DialoguePR from './DialoguePR'
import Navigateur from './Navigateur'
import Document from './Document'
import VueLisible from './VueLisible'
import { RepoTree } from './RepoPanel'
import Modifs from './Modifs'
import Demo from './Demo'
import FigmaVue from './FigmaVue'
import { Dock, ZoneOnglets, type DefVue, type EntreeMenu, type Outil } from './Onglets'
import { useFichiersFigma, figmaDisponible } from './lib/figma'
import {
  DOCUMENTS,
  NOMS_DOCUMENTS,
  activer,
  active,
  apparaitre,
  basculerScission,
  fermable,
  fermer,
  fermerVoisins,
  groupeDe,
  initiale,
  lire as lireDisposition,
  nettoyer,
  ouvertes,
  ouvrir,
  poser,
  raccourciDocument,
  redimensionner,
  rouvrir,
  scinder,
  versAutreMoitie,
  visible,
  voisins,
  type Disposition,
  type Document as DocumentTicket,
  type Vue,
} from '../../shared/disposition'
import { choixFigma, estAppareil, estLienFigma, nomDuLien, projetMobile, projetWeb } from '../../shared/outils'
import { declarerTicket, type ContexteTicket } from './lib/actionsTicket'
import { JaugeContexte, dollars, useConsommation, useContexte } from './Tableau'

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
  // Vrai dès le premier relevé : avant, l'absence d'un aperçu ne prouve rien.
  const [apercusLus, setApercusLus] = useState(false)
  // La colonne du tableau et la progression, lues sur des faits par le
  // processus principal (décision 010).
  const [gestion, setGestion] = useState<Gestion | null>(null)
  // La PR, une fois ouverte : le ticket est livré (décision 015).
  const [pr, setPr] = useState<Awaited<ReturnType<Window['atelier']['contenu']>>['pr']>(null)
  const [dialoguePR, setDialoguePR] = useState(false)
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
  // Brutes : telles que le dossier les donne. Voir `asks`, plus bas.
  const [asksBrutes, setAsks] = useState<Ask[]>([])
  const [failure, setPanne] = useState<string | null>(null)
  // La disposition des onglets du ticket (#24) : les vues ouvertes, une ou deux
  // moitiés, la pile des fermées. Chaque ticket retient la sienne, dans ce
  // navigateur : c'est une affaire d'écran, pas de données.
  const cleDisposition = `atelier.disposition.${onResume.id}`
  const [disp, setDisp] = useState<Disposition>(() => {
    try {
      return lireDisposition(localStorage.getItem(cleDisposition))
    } catch {
      return initiale()
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(cleDisposition, JSON.stringify(disp))
    } catch {
      /* stockage indisponible : la disposition vaut pour cette ouverture */
    }
  }, [cleDisposition, disp])
  /** Ouvrir une vue, ou la montrer là où elle est. */
  const montrer = (v: Vue): void => setDisp((d) => ouvrir(d, v))
  /** Un onglet ou une icône glisse : les moitiés deviennent des cibles. */
  const [glisse, setGlisse] = useState(false)
  // La zone de travail trop basse (session agrandie) : le dock se resserre.
  const [zoneTravail, setZoneTravail] = useState<HTMLDivElement | null>(null)
  const [dockCompact, setDockCompact] = useState(false)
  useEffect(() => {
    if (!zoneTravail) return
    const ro = new ResizeObserver(() => setDockCompact(zoneTravail.clientHeight < 280))
    ro.observe(zoneTravail)
    return () => ro.disconnect()
  }, [zoneTravail])
  // L'écran Figma du ticket, la fiche du projet et ses fichiers Figma : ils
  // décident des outils du bas de la barre.
  const [lienFigma, setLienFigma] = useState('')
  const [fiche, setFiche] = useState<{ voir: string; url: string } | null>(null)
  const fichiersDuProjet = useFichiersFigma(onResume.project)
  useEffect(() => {
    void window.atelier
      .ficheProjet(onResume.project)
      .then((f) => setFiche(f ? { voir: f.voir, url: f.url } : null))
      .catch(() => setFiche(null))
  }, [onResume.project])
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
  // Une question dont la session est close n'attend plus personne : ni carte,
  // ni « Répondre », ni « t'attend ». Le dossier ne bouge pas forcément à la
  // mort d'une session ; la liste des sessions, relue toutes les 1,5 s, si.
  const asks = useMemo(
    () =>
      questionsVivantes(
        asksBrutes,
        new Set(sessions.filter((x) => x.ended_at !== null).map((x) => x.id)),
      ).vivantes,
    [asksBrutes, sessions],
  )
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
        setLienFigma(t.figma ?? '')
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
      // Une démo qui tourne passe devant : c'est elle qui travaille.
      const demo = await window.atelier.sessionForPhase(quel, DEMO)
      if (!vivant) return
      if (demo && demo.ended_at === null) setOngletSession(DEMO)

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
        setApercusLus(true)
        setWf(c.workflow)
        setGestion(c.gestion)
        setPr(c.pr ?? null)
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
    montrer('ticket')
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

  // Une question qui arrive fait monter la session — elle bloque l'agent, donc
  // elle passe devant, et la bannière la signale. Sans rien verrouiller.
  // On n'ouvre que sur une question NEUVE, repérée par son identifiant. Se fier
  // au nombre rouvrait le panneau dès que le dossier du brouillon notifiait :
  // le replier semblait alors sans effet, parce qu'il se dépliait aussitôt.
  const dernierAsk = useRef<string | null>(null)
  useEffect(() => {
    const q = asks[0]?.qid ?? null
    if (q === null || q === dernierAsk.current) return
    dernierAsk.current = q
    setSessionVisible(true)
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
    // La démo, dès qu'elle a eu une session : c'est la file qui l'ouvre.
    ...(aSession(DEMO) && !ranges.includes(DEMO) ? [DEMO] : []),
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
    (ongletSession === DEMO
      ? // Une démo ne se rouvre jamais depuis l'écran : seulement vivante.
        vit(DEMO)
      : ongletSession === WORKFLOW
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


  /**
   * Arrêter la session qu'on a confirmée. Le workflow arrêté fait passer le
   * ticket « à vérifier » ; la démo et la mise au propre gardent ce qu'elles ont fait.
   */
  const arreterSession = (): void => {
    const p = confirmeArret
    setConfirmeArret(null)
    if (!p || !id) return
    if (p === WORKFLOW) setVoirWorkflow(false)
    void window.atelier.closeTerminal(cle(p))
  }
  // Le workflow part une fois le ticket mis au propre, et une seule fois.
  const peutLancer = phase !== 'brut' && !aWorkflow && nomWorkflow !== ''
  // Arrêter, c'est couper : le bouton n'existe que si la session tourne, et il
  // demande confirmation en disant ce qui sera coupé. « Terminer » laissait
  // croire à une fin propre ; il fermait la session en plein travail.
  // Dans l'en-tête et la palette : le workflow. Dans la barre des sessions :
  // celle de l'onglet, QUEL QUE SOIT SON ÉTAT — occupée, au repos, ou qui
  // t'attend sur une question. Une session qui attend tourne toujours.
  const peutArreter = vit(WORKFLOW)
  /** La session dont on confirme l'arrêt, ou null. */
  const [confirmeArret, setConfirmeArret] = useState<SessionPhase | null>(null)
  const nomDuWorkflow = wf?.nom || nomWorkflow || NOMS[WORKFLOW]
  const nomDeSession = (p: SessionPhase): string => (p === WORKFLOW ? nomDuWorkflow : NOMS[p])

  /** Ce que l'arrêt coupera, en toutes lettres, d'après l'état réel. */
  const arretVise = confirmeArret ?? WORKFLOW
  const coupe: string[] = [
    ...(travaille(arretVise) ? ['la session est en train de répondre : son tour en cours s’arrête net'] : []),
    ...(arretVise === WORKFLOW && (gestion?.sousAgents ?? 0) > 0
      ? [
          gestion!.sousAgents > 1
            ? `${gestion!.sousAgents} sous-agents travaillent pour elle : ils s’arrêtent aussi`
            : 'un sous-agent travaille pour elle : il s’arrête aussi',
        ]
      : []),
    ...(asks.some((a) => phaseQuiAttend(a) === arretVise)
      ? ['ses questions sans réponse disparaissent']
      : []),
  ]

  /** Ouvrir le bloc d'une session (depuis les propriétés), ou le masquer s'il est déjà là. */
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
   * L'état d'une session, dans le vocabulaire fermé du langage : elle t'attend
   * (une question), elle travaille (elle ou un de ses sous-agents), elle est
   * ouverte au repos, close après son travail, arrêtée en route, ou pas née.
   */
  const etatSession = (p: SessionPhase): NomEtat => {
    if (asks.some((a) => rangeeSous(a) === p)) return 't_attend'
    if (travaille(p) || (p === WORKFLOW && vit(p) && (gestion?.sousAgents ?? 0) > 0)) return 'actif'
    if (vit(p)) return 'en_attente'
    if (p === MISE_AU_PROPRE) return phase !== 'brut' ? 'fini' : aSession(p) ? 'arrete' : 'en_attente'
    if (!aSession(p)) return 'en_attente'
    if (p === DEMO) return 'fini'
    return workflowClos ? 'fini' : 'arrete'
  }
  const MOT_SESSION: Partial<Record<NomEtat, string>> = { en_attente: 'Au repos', fini: 'Close' }

  // ── Les chiffres de l'en-tête, comme une page de PR ────────────────────────
  const sessionWorkflow = sessions.filter((x) => x.phase === WORKFLOW).at(-1)
  const contexteWorkflow = useContexte(sessionWorkflow?.id ?? '')
  const consommation = useConsommation(sessionWorkflow?.id ?? '')
  /** Ce que le modèle a lu ou écrit pour la première fois, hors relectures du cache. */
  const neuf = (u: { entree: number; cache: number; sortie: number }): number => u.entree + u.cache + u.sortie
  const contexteOnglet = useContexte(estShellOnglet(ongletSession) ? '' : sessionDeLOnglet)
  const [branche, setBranche] = useState<Awaited<ReturnType<Window['atelier']['repoBranche']>>>(null)
  useEffect(() => {
    if (!worktree?.path) return
    let vif = true
    const lire = (): void => {
      void window.atelier.repoBranche(worktree.path).then((b) => vif && setBranche(b))
    }
    lire()
    const t = setInterval(lire, 6000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [worktree?.path])
  // La durée du travail : celle de la session du workflow, de son ouverture à sa
  // fermeture (ou à maintenant si elle vit encore).
  const [maintenant, setMaintenant] = useState(() => Date.now())
  useEffect(() => {
    if (!sessionWorkflow || sessionWorkflow.ended_at) return
    const t = setInterval(() => setMaintenant(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [sessionWorkflow?.id, sessionWorkflow?.ended_at])
  const dureeTravail = sessionWorkflow
    ? Date.parse(sessionWorkflow.ended_at ?? '') - Date.parse(sessionWorkflow.started_at) ||
      maintenant - Date.parse(sessionWorkflow.started_at)
    : null

  const chiffres: { cle: string; texte: React.ReactNode; title: string }[] = [
    ...(branche && branche.commits > 0
      ? [
          {
            cle: 'commits',
            texte: (
              <span className="inline-flex items-center gap-1">
                <GitCommitHorizontal className="size-3 text-trait" aria-hidden />
                {`${branche.commits} commit${branche.commits > 1 ? 's' : ''}`}
              </span>
            ),
            title: `depuis ${branche.base}`,
          },
        ]
      : []),
    ...(branche && (branche.ajouts > 0 || branche.retraits > 0)
      ? [
          {
            cle: 'diff',
            texte: (
              // Le vert et le rouge du diff, comme sur une PR GitHub : la seule
              // exception aux couleurs d'état (langage.md, motif « Diff »).
              <span className="inline-flex gap-1">
                <span className="text-[var(--diff-ajout-texte)]">+{branche.ajouts}</span>
                <span className="text-[var(--diff-retrait-texte)]">−{branche.retraits}</span>
              </span>
            ),
            title: `lignes changées depuis ${branche.base}, commitées ou non`,
          },
        ]
      : []),
    ...(dureeTravail !== null && Number.isFinite(dureeTravail) && dureeTravail > 0
      ? [
          {
            cle: 'duree',
            texte: (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3 text-trait" aria-hidden />
                {duree(dureeTravail)}
              </span>
            ),
            title: 'durée de la session du workflow',
          },
        ]
      : []),
    // Le TOTAL consommé par la session, sous-agents compris ; la fenêtre de
    // contexte, elle, reste dans la jauge de la barre des onglets de session.
    ...(consommation && consommation.total > 0
      ? [
          {
            cle: 'jetons',
            texte: `${jetons(consommation.total)} jetons`,
            title:
              `consommés par la session du workflow : ${jetons(neuf(consommation.principal))} pour la session` +
              (consommation.nbSousAgents > 0
                ? `, ${jetons(neuf(consommation.sousAgents))} pour ${consommation.nbSousAgents} sous-agent${consommation.nbSousAgents > 1 ? 's' : ''}`
                : '') +
              ` · ${jetons(consommation.principal.relu + consommation.sousAgents.relu)} relus du cache en plus`,
          },
        ]
      : []),
    ...(contexteWorkflow && contexteWorkflow.cout > 0
      ? [{ cle: 'cout', texte: dollars(contexteWorkflow.cout), title: "ce que l'API aurait facturé — l'abonnement le couvre" }]
      : []),
  ]

  // ── La démo (décision 015) ────────────────────────────────────────────────
  const faitsDemo = gestion?.demo ?? null
  const demoExiste = !!faitsDemo && faitsDemo.etat !== 'aucune'

  // ── Les vues qui apparaissent d'elles-mêmes ───────────────────────────────
  // Un aperçu qu'une session pose, le journal quand le code commence, la démo
  // quand elle se met en file : chacun s'ouvre une fois, sans passer devant.
  // Fermé, il ne revient pas seul — la barre d'outils et « + » le rouvrent.
  const idsApercus = apercus.map((a) => a.id).join(',')
  useEffect(() => {
    if (!apercusLus) return
    const existe = new Set(apercus.map((a) => `vue:${a.id}`))
    setDisp((d0) => {
      let d = nettoyer(d0, (v) => !v.startsWith('vue:') || existe.has(v))
      for (const v of existe) d = apparaitre(d, v)
      if (wf?.journal) d = apparaitre(d, 'journal')
      if (demoExiste) d = apparaitre(d, 'demo')
      return JSON.stringify(d) === JSON.stringify(d0) ? d0 : d
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apercusLus, idsApercus, !!wf?.journal, demoExiste])

  /** Revenir à la disposition de départ, sans faire réapparaître ce qu'on a fermé. */
  const reinitialiser = (): void => setDisp((d) => ({ ...initiale(), connues: d.connues }))
  /** Une vue existe-t-elle encore ? Un aperçu peut avoir été effacé. */
  const existeVue = (v: Vue): boolean => !v.startsWith('vue:') || apercus.some((a) => `vue:${a.id}` === v)
  const demoTourne = faitsDemo?.etat === 'en_cours' || faitsDemo?.etat === 'au_repos'
  // Elle se lance à la main dès que le ticket a son dossier de travail ; elle
  // passe alors devant la file, sans couper celle qui tourne.
  const peutLancerDemo = !!worktree && !demoTourne
  const lancerDemo = (): void => {
    if (!id) return
    montrer('demo')
    void window.atelier.lancerDemo(id).then((r) => !r.ok && setPanne(r.raison))
  }

  // ── La PR (décision 015) ──────────────────────────────────────────────────
  // À vérifier, démo passée — ou ticket d'avant la démo, qui n'en a pas —, et
  // pas encore de PR : c'est l'action principale du ticket.
  const peutLivrer =
    !!id && !!worktree && !pr && gestion?.etat === 'a_verifier' && (faitsDemo?.etat === 'passee' || !demoExiste)
  const boutonPR = (
    <Button size="sm" className="h-7" onClick={() => setDialoguePR(true)} title="Pousser la branche et ouvrir la PR">
      <GitPullRequest className="size-3.5" />
      Valider et ouvrir la PR
    </Button>
  )

  // ── Les questions : une bannière sous l'en-tête, où qu'on soit ─────────────
  const tour = asks[0]
  const nbQuestions = asks.reduce((n, a) => n + a.questions.length, 0)
  const faitesDuTour = tour ? tour.questions.filter((_, i) => repondu(tour.qid)[i]).length : 0
  const tourComplet = !!tour && faitesDuTour === tour.questions.length
  const prochaine = tour ? tour.questions.findIndex((_, i) => !repondu(tour.qid)[i]) : -1
  const banniere = tour ? (
    <Banniere
      titre={
        nbQuestions > 1 ? `${nbQuestions} questions t'attendent` : "1 question t'attend"
      }
      detail={
        tourComplet
          ? 'Toutes répondues : envoie-les, l’agent reprend.'
          : (tour.questions[prochaine]?.question ?? '') +
            (tour.questions.length > 1 ? ` (${faitesDuTour}/${tour.questions.length} répondues)` : '')
      }
      action={
        tourComplet ? (
          <Button size="sm" className="h-7" onClick={() => envoyer(tour)}>
            Envoyer les réponses
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="h-7"
            onClick={() => setOuverte({ qid: tour.qid, i: Math.max(0, prochaine) })}
          >
            Répondre
          </Button>
        )
      }
    />
  ) : faitsDemo?.etat === 't_attend' ? (
    /* La démo bloquée, ou ratée deux fois : le ticket t'attend, et on dit
       sur quelle étape — sans avoir à ouvrir l'onglet pour le savoir. */
    <Banniere
      titre={faitsDemo.etape?.statut === 'echec' ? 'La démo a échoué deux fois' : 'La démo est bloquée'}
      detail={
        faitsDemo.etape
          ? `Étape ${faitsDemo.etape.n} — ${faitsDemo.etape.note || faitsDemo.etape.action}`
          : faitsDemo.raison
      }
      action={
        <Button size="sm" variant="outline" className="h-7" onClick={() => montrer('demo')}>
          Voir la démo
        </Button>
      }
    />
  ) : faitsDemo?.etat === 'au_repos' ? (
    <Banniere
      titre="La démo s’est arrêtée en route"
      detail="Sa session a rendu la main sans rapporter toutes ses étapes."
      action={
        <Button size="sm" variant="outline" className="h-7" onClick={() => basculeTerminal(DEMO)}>
          Voir la session
        </Button>
      }
    />
  ) : null

  // ── Les actions du moment, à droite de l'en-tête ──────────────────────────
  const peutMettreAuPropre = phase === 'brut' && !aSession(MISE_AU_PROPRE) && !vit(MISE_AU_PROPRE)
  const boutonLancer = (
    <Button
      size="sm"
      className="h-7"
      onClick={lancerWorkflow}
      disabled={lancement || !project}
      title={`Lancer le workflow ${nomWorkflow} sur ce ticket`}
    >
      <Play className="size-3 fill-current" />
      {lancement ? 'Préparation…' : 'Lancer'}
      {!lancement && <span className="font-normal opacity-60">{nomWorkflow}</span>}
    </Button>
  )
  const boutonArreter = (p: SessionPhase): React.ReactNode => (
    <Button
      size="sm"
      variant="ghost"
      className="h-7 shrink-0 whitespace-nowrap px-2 text-note"
      title={`Arrête la session ${nomDeSession(p)} : ${CE_QUE_L_ARRET_LAISSE[p]}`}
      aria-label="Arrêter"
      onClick={() => setConfirmeArret(p)}
    >
      <Square className="size-2.5 fill-current" />
      {/* Dans la barre des sessions étroite, l'icône seule (l'infobulle dit le reste). */}
      <span className="@max-[640px]:hidden">Arrêter</span>
    </Button>
  )
  const dossier = worktree?.path ?? project?.path ?? ''


  const enTete = (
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
          {identifiant(project?.name ?? onResume.project.split('/').pop() ?? '', numero)}
        </Ident>
        <h1 className="min-w-0 flex-1 truncate text-page font-medium" title={title}>
          {title.trim() || <span className="text-muted-foreground">{m.hint}</span>}
        </h1>
        <div className="flex shrink-0 items-center gap-1.5">
          {peutMettreAuPropre && (
            <Button size="sm" className="h-7" onClick={lancerMiseAuPropre} disabled={!project}>
              <Play className="size-3 fill-current" />
              Mettre au propre
            </Button>
          )}
          {peutLancer && boutonLancer}
          {peutLivrer && boutonPR}
          {peutArreter && !montreBloc && boutonArreter(WORKFLOW)}
          {aDesOnglets && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-note"
              onClick={basculeSession}
              title={montreBloc ? 'Masquer la session' : 'Montrer la session'}
            >
              {montreBloc ? 'Masquer la session' : 'Session'}
              <Raccourci touches="⌘J" />
            </Button>
          )}
          {dossier && <MenuOuvrir chemin={dossier} />}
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
            <Etat etat={etatDePR(pr.etat).etat} libelle={etatDePR(pr.etat).mot} />
            <a
              href={pr.url}
              target="_blank"
              rel="noreferrer"
              className="flex shrink-0 items-center gap-1 font-mono text-foreground hover:underline"
              title={`Ouvrir la PR sur GitHub — ${pr.url}`}
            >
              <GitPullRequest className="size-3 text-trait" aria-hidden />#{pr.numero}
            </a>
          </>
        ) : (
          <Etat etat={gestion?.etat ?? 'a_faire'} />
        )}
        <MenuType
          type={type}
          initial={onResume.type}
          changer={(t) => {
            if (!id || t === type) return
            setType(t)
            void window.atelier.changerType(id, t)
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
            <Copiable texte={worktree.branch} className="max-w-[320px]" />
          </span>
        )}
        {gestion?.progression && <Progression p={gestion.progression} />}
        {chiffres.length > 0 && <span className="h-3 w-px shrink-0 bg-border" aria-hidden />}
        {chiffres.map((c, i) => (
          <span key={c.cle} className="flex shrink-0 items-center gap-2">
            {i > 0 && (
              <span className="text-trait" aria-hidden>
                ·
              </span>
            )}
            <span className="font-mono tabular-nums" title={c.title}>
              {c.texte}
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
  const proprietes = panneauDroit ? (
    <aside className="flex w-[264px] shrink-0 flex-col overflow-y-auto border-l bg-surface-panneau">
      <GroupeProprietes titre="Sessions">
        {([MISE_AU_PROPRE, WORKFLOW, ...(aSession(DEMO) ? [DEMO] : [])] as SessionPhase[]).map((p) => {
          const ouvrable = p === WORKFLOW ? aWorkflow : p === DEMO ? true : phase === 'brut' || aSession(p)
          const affiche = montreBloc && ongletSession === p
          const e = etatSession(p)
          return (
            <Propriete key={p} nom={NOMS[p]}>
              <Etat etat={e} libelle={MOT_SESSION[e]} neutre />
              <span className="flex-1" />
              <button
                onClick={() => ouvrable && basculeTerminal(p)}
                disabled={!ouvrable}
                title={
                  affiche
                    ? 'Masquer la session  ⌘J'
                    : ouvrable
                      ? 'Montrer la session  ⌘J'
                      : 'Pas encore de session'
                }
                aria-pressed={affiche}
                className={cn(
                  'flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent',
                  affiche && 'bg-accent text-foreground',
                )}
              >
                <TerminalIcon className="size-3.5" />
              </button>
            </Propriete>
          )
        })}
        {gestion && gestion.sousAgents > 0 && (
          <Propriete nom="Sous-agents" mono>
            {gestion.sousAgents}
          </Propriete>
        )}
      </GroupeProprietes>
      <GroupeProprietes titre="Maquette">
        <Propriete nom="Figma" title={lienFigma || undefined}>
          <LienFigma
            lien={lienFigma}
            ouvrir={() => montrer('figma')}
            changer={(l) => {
              if (!id) return
              setLienFigma(l)
              void window.atelier.lierFigmaTicket(id, l)
              if (l) montrer('figma')
            }}
          />
        </Propriete>
      </GroupeProprietes>
      <GroupeProprietes titre="Dépôt">
        {branche && (
          <Propriete nom="Base" mono>
            {branche.base}
          </Propriete>
        )}
        {worktree && (
          <Propriete nom="Worktree" mono title={worktree.path}>
            <Copiable texte={worktree.path} className="-mx-1">
              {worktree.path.replace(/^\/Users\/[^/]+/, '~')}
            </Copiable>
          </Propriete>
        )}
        <Propriete nom="Session" mono>
          {session ? (
            <Copiable texte={session} className="-mx-1">
              {session.slice(0, 8)}
            </Copiable>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </Propriete>
      </GroupeProprietes>
      {failure && (
        <GroupeProprietes>
          <Propriete nom="Erreur">
            <span className="text-etat-danger-texte">{failure}</span>
          </Propriete>
        </GroupeProprietes>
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
      if (confirmeArret !== null || ouverte) return
      if (document.querySelector('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]')) return
      // Un menu ouvert (« + », Ouvrir, le type) se ferme d'abord : Échap ne
      // doit pas quitter le ticket par-dessus lui.
      if (e.defaultPrevented || document.querySelector('[data-slot="dropdown-menu-content"], [data-slot="select-content"]'))
        return
      if (meta && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'w') {
        setDisp((d) => fermer(d, active(d)))
        return
      }
      if (meta && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault()
        setDisp((d) => rouvrir(d, existeVue))
        return
      }
      if (meta && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault()
        setDisp(basculerScission)
        return
      }
      // ⌥1…⌥6 : les documents. Pas dans un champ, où ⌥ tape un caractère.
      if (e.altKey && !meta && /^Digit[1-6]$/.test(e.code) && !editable(e.target)) {
        e.preventDefault()
        montrer(DOCUMENTS[Number(e.code.slice(5)) - 1])
        return
      }
      if (e.key === 'Escape') leave()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        basculeSession()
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
  const ligneArret = (() => {
    if (!id || estShell) return null
    const p = ongletSession as SessionPhase
    if (p === WORKFLOW && lancement) return null
    // Une démo finie ne se reprend pas : la suivante est une session neuve.
    if (p === DEMO) return null
    if (p === WORKFLOW && workflowClos && !voirWorkflow)
      return {
        etat: 'fini' as NomEtat,
        texte: 'Session close : le code est fini. La démo prend la suite.',
        bouton: 'Reprendre la conversation',
        faire: () => {
          // Le terminal mort est encore en mémoire : on le retire, pour que le
          // remontage reprenne la session.
          void window.atelier.closeTerminal(cle(WORKFLOW)).then(() => {
            setVoirWorkflow(true)
            setRelance((n) => n + 1)
          })
        },
      }
    if (montreTerminal && !vit(p))
      return {
        etat: 'arrete' as NomEtat,
        texte: 'La session s’est arrêtée.',
        bouton: 'Repartir de sa conversation',
        faire: () => {
          void window.atelier.closeTerminal(cle(ongletSession))
          setRelance((n) => n + 1)
        },
      }
    return null
  })()

  /** Le ticket, le plan ou le journal, en largeur de lecture. */
  const lecture = (onglet: 'ticket' | 'plan' | 'journal'): React.ReactNode => (
    <ScrollArea className="min-h-0 w-full flex-1">
      {/* La largeur de lecture, pas celle de la fenêtre. */}
      <div className="mesure min-w-0 px-6 py-5">
        {wf && (onglet === 'plan' || onglet === 'journal') ? (
          /* Les documents du WORKFLOW, en lecture seule : l'atelier
             les lit, il ne les réécrit pas (décision 011). */
          (() => {
            const doc = onglet === 'plan' ? wf.plan : wf.journal
            if (!doc)
              return (
                <p className="text-ui text-muted-foreground">
                  {onglet === 'plan'
                    ? "Pas encore de plan : il s'écrit après l'entretien."
                    : 'Pas encore de journal : il commence avec le code.'}
                </p>
              )
            return (
              <>
                <p className="mb-4 flex items-center gap-2 text-note text-muted-foreground">
                  <Copiable texte={doc.chemin} className="-mx-1">
                    {doc.chemin.replace(/^\/Users\/[^/]+/, '~')}
                  </Copiable>
                  {wf.journal?.copie && onglet === 'journal' && (
                    <span>copie gardée par l&apos;atelier, l&apos;original a été effacé</span>
                  )}
                </p>
                <Document
                  key={onglet}
                  /* Un journal est une ligne par événement, sans
                     ligne vide : en Markdown, elles se fondraient
                     en un paragraphe. */
                  texte={
                    onglet === 'journal'
                      ? doc.texte.replace(/\n(?=[^\n])/g, '\n\n')
                      : doc.texte
                  }
                  lecture
                  surChangement={() => {}}
                />
              </>
            )
          })()
        ) : onglet === 'plan' || onglet === 'journal' ? (
          <p className="text-ui text-muted-foreground">
            {phase === 'brut'
              ? 'Le plan viendra du workflow, une fois le ticket mis au propre.'
              : `Le plan viendra du workflow : lance ${nomDuWorkflow}.`}
          </p>
        ) : body.trim() === '' ? (
          travaille(MISE_AU_PROPRE) ? (
            <Redaction quoi="Mise au propre…" />
          ) : (
            <p className="text-ui text-muted-foreground">
              {aSession(MISE_AU_PROPRE) || vit(MISE_AU_PROPRE)
                ? 'La mise au propre est ouverte mais au repos. Sa session dira ce qu’elle attend.'
                : 'Lance la mise au propre : c’est elle qui rédigera le ticket, ici même.'}
            </p>
          )
        ) : (
          <Document
            texte={body}
            placeholder="Écris le ticket…"
            surFocus={setEdition}
            surChangement={(md) => {
              /* ON RECOUD LE TITRE. L'éditeur ne reçoit que le
                 CORPS — le titre vit dans l'en-tête. Écrire le
                 corps seul effaçait la première ligne du ticket. */
              const entier = joindre(title, md)
              ours.current = entier
              if (id) void window.atelier.ecrireTicket(id, entier)
            }}
          />
        )}
      </div>
    </ScrollArea>
  )

  // ── Les vues, les onglets, la barre d'outils (#24) ──────────────────────
  const appareils = apercus.filter(estAppareil)
  const pages = apercus.filter((a) => !estAppareil(a))
  const stacks = project?.scopes.map((x) => x.stack) ?? []
  const mobile = projetMobile(fiche?.voir ?? '', stacks, apercus)
  const web = projetWeb(fiche?.voir ?? '', fiche?.url ?? '', stacks, apercus)
  const maquettes = choixFigma(lienFigma, fichiersDuProjet)

  /** Ce qu'il faut pour montrer une vue : son nom, son icône, ce qu'elle garde monté. */
  const defVue = (v: Vue): DefVue => {
    if ((DOCUMENTS as readonly string[]).includes(v)) {
      const d = v as DocumentTicket
      const eteint =
        d === 'plan' ? !wf?.plan : d === 'journal' ? !wf?.journal : d === 'demo' ? !demoExiste : false
      return {
        id: v,
        nom: NOMS_DOCUMENTS[d],
        Icone: ICONES_DOCUMENTS[d],
        raccourci: raccourciDocument(d),
        famille: 'document',
        eteint,
        marque:
          d === 'demo' && faitsDemo && faitsDemo.etat !== 'aucune' && faitsDemo.etat !== 'a_venir' ? (
            <Etat etat={ETAT_ONGLET_DEMO[faitsDemo.etat]} mot={false} neutre />
          ) : undefined,
      }
    }
    if (v === 'figma') return { id: v, nom: 'Figma', Icone: Frame, famille: 'outil', garde: true }
    if (v === 'navigateur') return { id: v, nom: 'Navigateur', Icone: Globe, famille: 'outil', garde: true }
    if (v === 'simulateur') return { id: v, nom: 'Simulateur', Icone: Smartphone, famille: 'outil' }
    const a = apercus.find((x) => `vue:${x.id}` === v)
    return {
      id: v,
      nom: a ? a.titre || hote(a.url) : 'Page',
      Icone: a && estAppareil(a) ? Smartphone : Globe,
      famille: 'apercu',
      garde: true,
    }
  }

  /** Ce que montre une vue. */
  const contenuVue = (v: Vue): React.ReactNode => {
    if (v === 'ticket' || v === 'plan' || v === 'journal') return lecture(v)
    if (v === 'modifs') return <Modifs cwd={dossier} />
    if (v === 'fichiers') return <RepoTree cwd={dossier} />
    if (v === 'demo') return id ? <Demo ticket={id} peutLancer={peutLancerDemo} /> : null
    if (v === 'figma') return <FigmaVue choix={maquettes} />
    if (v === 'navigateur') return <Navigateur url={fiche?.url ?? ''} ticket={id ?? ''} />
    if (v === 'simulateur')
      return (
        <div className="flex flex-1 items-center justify-center p-6">
          <p className="max-w-[60ch] text-center text-ui text-muted-foreground">
            Aucun appareil à l’écran. La démo ou le workflow le démarre avec l’outil appareil.
          </p>
        </div>
      )
    const a = apercus.find((x) => `vue:${x.id}` === v)
    return a ? (
      <Navigateur url={a.url} ticket={id ?? ''} />
    ) : (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-ui text-muted-foreground">Cette page n’est plus ouverte par la session.</p>
      </div>
    )
  }

  const vueSimulateur: Vue = appareils.at(-1) ? `vue:${appareils.at(-1)!.id}` : 'simulateur'
  const vueNavigateur: Vue = pages.at(-1) ? `vue:${pages.at(-1)!.id}` : 'navigateur'
  const ouv = new Set(ouvertes(disp))
  const devant = (v: Vue): boolean => visible(disp, v)

  /**
   * Le menu du clic droit d'une vue, façon WebStorm. Sur un onglet, on peut
   * aussi fermer ses voisins ; depuis la barre latérale, non. Une entrée qui
   * fermerait le dernier onglet, ou n'aurait rien à faire, est grisée.
   */
  const menuVue = (v: Vue, depuisOnglet: boolean): EntreeMenu[][] => {
    const scinde = disp.groupes.length === 2
    const ouverte = groupeDe(disp, v) >= 0
    const voisinsDe = (q: 'autres' | 'droite' | 'gauche'): EntreeMenu => ({
      cle: q,
      nom: q === 'autres' ? 'Fermer les autres onglets' : q === 'droite' ? 'Fermer les onglets à droite' : 'Fermer les onglets à gauche',
      Icone: q === 'autres' ? ListX : q === 'droite' ? ArrowRightToLine : ArrowLeftToLine,
      desactive: voisins(disp, v, q).length === 0,
      faire: () => setDisp((d) => fermerVoisins(d, v, q)),
    })
    return [
      [
        { cle: 'fermer', nom: 'Fermer', Icone: X, raccourci: '⌘W', desactive: !fermable(disp, v), faire: () => setDisp((d) => fermer(d, v)) },
        ...(depuisOnglet ? [voisinsDe('autres'), voisinsDe('droite'), voisinsDe('gauche')] : []),
      ],
      scinde
        ? [
            {
              cle: 'deplacer',
              nom: "Déplacer dans l'autre moitié",
              Icone: ArrowLeftRight,
              desactive: !ouverte,
              faire: () => setDisp((d) => versAutreMoitie(d, v)),
            },
            { cle: 'fusionner', nom: 'Fusionner les moitiés', Icone: Square, raccourci: '⌘\\', faire: () => setDisp(basculerScission) },
          ]
        : [
            {
              cle: 'scinder',
              nom: 'Scinder à droite',
              Icone: Columns2,
              raccourci: '⌘\\',
              desactive: scinder(disp, v, 'droite') === disp,
              faire: () => setDisp((d) => scinder(d, v, 'droite')),
            },
          ],
      [
        {
          cle: 'rouvrir',
          nom: "Rouvrir l'onglet fermé",
          Icone: Undo2,
          raccourci: '⌘⇧T',
          desactive: rouvrir(disp, existeVue) === disp,
          faire: () => setDisp((d) => rouvrir(d, existeVue)),
        },
        { cle: 'disposition', nom: 'Réinitialiser la disposition', Icone: RotateCcw, faire: reinitialiser },
      ],
    ]
  }

  const barreDocuments: Outil[] = DOCUMENTS.map((d) => ({
    cle: d,
    nom: NOMS_DOCUMENTS[d],
    Icone: ICONES_DOCUMENTS[d],
    raccourci: raccourciDocument(d),
    ouverte: ouv.has(d),
    devant: devant(d),
    ouvrir: () => montrer(d),
    vue: d,
    menu: menuVue(d, false),
  }))
  const barreOutils: Outil[] = [
    ...(mobile
      ? [
          {
            cle: 'simulateur',
            nom: 'Simulateur',
            Icone: Smartphone,
            ouverte: ouv.has('simulateur') || appareils.some((a) => ouv.has(`vue:${a.id}`)),
            devant: devant(vueSimulateur),
            ouvrir: () => montrer(vueSimulateur),
            vue: vueSimulateur,
            menu: menuVue(vueSimulateur, false),
          },
        ]
      : []),
    ...(web
      ? [
          {
            cle: 'navigateur',
            nom: 'Navigateur',
            Icone: Globe,
            ouverte: ouv.has('navigateur') || pages.some((a) => ouv.has(`vue:${a.id}`)),
            devant: devant(vueNavigateur),
            ouvrir: () => montrer(vueNavigateur),
            vue: vueNavigateur,
            menu: menuVue(vueNavigateur, false),
          },
        ]
      : []),
    ...(maquettes.length > 0
      ? [
          {
            cle: 'figma',
            nom: 'Figma',
            Icone: Frame,
            ouverte: ouv.has('figma'),
            devant: devant('figma'),
            ouvrir: () => montrer('figma'),
            vue: 'figma',
            menu: menuVue('figma', false),
          },
        ]
      : []),
  ]

  /** Toutes les vues qu'on peut ouvrir, pour le menu « + ». */
  const toutes: DefVue[] = [
    ...DOCUMENTS.map(defVue),
    ...(maquettes.length > 0 ? [defVue('figma')] : []),
    ...(web ? [defVue('navigateur')] : []),
    ...(mobile && appareils.length === 0 ? [defVue('simulateur')] : []),
    ...apercus.map((a) => defVue(`vue:${a.id}`)),
  ]

  const zoneOnglets = (i: number): React.ReactNode => (
    <ZoneOnglets
      groupe={disp.groupes[i]}
      focus={disp.focus === i}
      scinde={disp.groupes.length === 2}
      defs={defVue}
      toutes={toutes}
      ouvertes={ouv}
      fermable={(v) => fermable(disp, v)}
      glisse={glisse}
      glisser={setGlisse}
      activer={(v) => setDisp((d) => activer(d, i, v))}
      ouvrir={(v) => setDisp((d) => ouvrir(d, v, i))}
      fermer={(v) => setDisp((d) => fermer(d, v))}
      poser={(v, k) => setDisp((d) => poser(d, v, i, k))}
      scinder={(v, cote) => setDisp((d) => scinder(d, v, cote))}
      basculerScission={() => setDisp(basculerScission)}
      reinitialiser={reinitialiser}
      menu={(v) => menuVue(v, true)}
      contenu={contenuVue}
      classeContenu={writing ? 'volet-ecrit' : ''}
    />
  )

  // ── Les actions du ticket, offertes à ⌘K ─────────────────────────────────
  const identTicket = identifiant(project?.name ?? onResume.project.split('/').pop() ?? '', numero)
  const pourPalette = useRef<ContexteTicket>({ ident: '', dossier: '', actions: [] })
  pourPalette.current = {
    ident: identTicket,
    dossier,
    actions: [
      ...(peutMettreAuPropre && project
        ? [{ id: 'propre', nom: 'Mettre au propre', icone: 'propre' as const, faire: lancerMiseAuPropre }]
        : []),
      ...(peutLancer
        ? [{ id: 'lancer', nom: `Lancer ${nomWorkflow}`, icone: 'lancer' as const, faire: lancerWorkflow }]
        : []),
      ...(peutArreter
        ? [{ id: 'arreter', nom: 'Arrêter le workflow…', icone: 'arreter' as const, faire: () => setConfirmeArret(WORKFLOW) }]
        : []),
      ...(peutLivrer
        ? [{ id: 'pr', nom: 'Valider et ouvrir la PR…', icone: 'pr' as const, faire: () => setDialoguePR(true) }]
        : []),
      ...(pr
        ? [{ id: 'voir-pr', nom: `Ouvrir la PR #${pr.numero} sur GitHub`, icone: 'pr' as const, faire: () => window.open(pr.url) }]
        : []),
      ...(peutLancerDemo && aWorkflow
        ? [{ id: 'demo', nom: 'Lancer la démo maintenant', icone: 'lancer' as const, faire: lancerDemo }]
        : []),
      ...(tour
        ? [
            {
              id: 'repondre',
              nom: nbQuestions > 1 ? `Répondre aux ${nbQuestions} questions` : 'Répondre à la question',
              icone: 'repondre' as const,
              faire: () => setOuverte({ qid: tour.qid, i: Math.max(0, prochaine) }),
            },
          ]
        : []),
      ...(aDesOnglets
        ? [
            {
              id: 'session',
              nom: montreBloc ? 'Masquer la session' : 'Montrer la session',
              icone: 'session' as const,
              raccourci: '⌘J',
              faire: basculeSession,
            },
          ]
        : []),
      // Les vues, avec leur raccourci, puis la disposition.
      ...DOCUMENTS.map((d) => ({
        id: `vue-${d}`,
        nom: OUVRIR_DOCUMENT[d],
        icone: 'vue' as const,
        raccourci: raccourciDocument(d),
        faire: () => montrer(d),
      })),
      ...barreOutils.map((o) => ({
        id: `outil-${o.cle}`,
        nom: o.cle === 'figma' ? 'Ouvrir Figma' : `Ouvrir le ${o.nom.toLowerCase()}`,
        icone: 'vue' as const,
        faire: o.ouvrir,
      })),
      ...(fermable(disp, active(disp))
        ? [
            {
              id: 'fermer-onglet',
              nom: `Fermer l’onglet ${defVue(active(disp)).nom}`,
              icone: 'fermer' as const,
              raccourci: '⌘W',
              faire: () => setDisp((d) => fermer(d, active(d))),
            },
          ]
        : []),
      ...(disp.fermes.some(existeVue)
        ? [
            {
              id: 'rouvrir-onglet',
              nom: 'Rouvrir l’onglet fermé',
              icone: 'vue' as const,
              raccourci: '⌘⇧T',
              faire: () => setDisp((d) => rouvrir(d, existeVue)),
            },
          ]
        : []),
      {
        id: 'scinder',
        nom: disp.groupes.length === 2 ? 'Rassembler les onglets' : 'Scinder à droite',
        icone: 'scinder' as const,
        raccourci: '⌘\\',
        faire: () => setDisp(basculerScission),
      },
      { id: 'disposition', nom: 'Réinitialiser la disposition', icone: 'disposition' as const, faire: reinitialiser },
      ...(worktree?.branch
        ? [
            {
              id: 'branche',
              nom: 'Copier la branche',
              icone: 'copier' as const,
              faire: () => window.atelier.copyToClipboard(worktree.branch),
            },
          ]
        : []),
    ],
  }
  useEffect(() => {
    declarerTicket(() => pourPalette.current)
    return () => declarerTicket(null)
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
        {enTete}
        {banniere}

        <ResizablePanelGroup
          orientation={aCote ? 'horizontal' : 'vertical'}
          /* La clé force le remontage au changement d'axe : le groupe garde
             sinon les tailles de l'ancien sens. */
          key={aCote ? 'cote' : 'bas'}
          className="min-h-0 flex-1"
        >
          <ResizablePanel
            defaultSize={montreBloc ? (aCote ? '50' : '52') : '100'}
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
              <div ref={setZoneTravail} className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
              <ResizablePanelGroup
                orientation="horizontal"
                className="min-h-0 min-w-0 flex-1 bg-background"
                onLayoutChanged={(l, meta) => {
                  if (meta.isUserInteraction && typeof l.gauche === 'number' && disp.groupes.length === 2)
                    setDisp((d) => redimensionner(d, l.gauche))
                }}
              >
                <ResizablePanel
                  id="gauche"
                  defaultSize={disp.groupes.length === 2 ? String(disp.taille) : '100'}
                  minSize="20"
                  className="min-h-0 min-w-0 overflow-hidden"
                >
                  {zoneOnglets(0)}
                </ResizablePanel>
                {disp.groupes.length === 2 && (
                  <>
                    <ResizableHandle />
                    <ResizablePanel
                      id="droite"
                      defaultSize={String(100 - disp.taille)}
                      minSize="20"
                      className="min-h-0 min-w-0 overflow-hidden"
                    >
                      {zoneOnglets(1)}
                    </ResizablePanel>
                  </>
                )}
              </ResizablePanelGroup>
              <div className={cn('flex shrink-0 justify-center px-2', dockCompact ? 'py-1' : 'pt-1.5 pb-2.5')}>
                <Dock documents={barreDocuments} outils={barreOutils} glisser={setGlisse} compact={dockCompact} />
              </div>
              </div>
              {!aCote && proprietes}
            </div>
          </ResizablePanel>

          {montreBloc && (
            <>
              <ResizableHandle />
              <ResizablePanel
                defaultSize={aCote ? '50' : '48'}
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
                    {ongletsSession.map((p) => {
                      const e = etatSession(p)
                      return (
                        <Onglet
                          key={p}
                          actif={ongletSession === p}
                          sur={() => setOngletSession(p)}
                          nom={p === WORKFLOW ? nomDuWorkflow : NOMS[p]}
                          icone={<Etat etat={e} mot={false} libelle={MOT_SESSION[e]} neutre />}
                          mono={p === WORKFLOW}
                          eteint={!aSession(p)}
                          fermerTitre="Retirer cet onglet — la session continue"
                          fermer={() => {
                            // On RANGE l'onglet, on ne ferme pas la session : elle
                            // continue, et les propriétés la ramènent.
                            setRanges((l) => [...l, p])
                            if (ongletSession === p) {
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
                        icone={<TerminalIcon className="size-3.5 text-trait" />}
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

                    {/* Un shell dans le worktree du ticket, pour ce qui se fait
                        à la main — une installation, un test, un coup de git. */}
                    <button
                      onClick={() => {
                        const n = (shells.at(-1) ?? 0) + 1
                        setShells((l) => [...l, n])
                        setOngletSession(`shell${n}`)
                      }}
                      title="Ouvrir un terminal dans le dossier du ticket"
                      aria-label="Nouveau terminal"
                      className="ml-0.5 flex size-7 shrink-0 items-center justify-center self-center mb-px rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Plus className="size-3.5" />
                    </button>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 pl-2">
                      {!estShell && <JaugeContexte c={contexteOnglet} />}

                      {/* Lisible ou Terminal : la même session, en clair ou
                          brute. Basculer ne touche pas au terminal, qui reste
                          monté dessous. Un shell n'a que son terminal. */}
                      {!estShell && (
                        <div className="flex h-7 items-center rounded-md border p-0.5 text-note">
                          {(
                            [
                              { id: 'lisible', nom: 'Lisible', Icone: AlignLeft },
                              { id: 'terminal', nom: 'Terminal', Icone: TerminalIcon },
                            ] as const
                          ).map((x) => (
                            <button
                              key={x.id}
                              title={x.nom}
                              aria-label={x.nom}
                              onClick={() =>
                                setModes((s) => ({ ...s, [ongletSession as SessionPhase]: x.id }))
                              }
                              aria-pressed={mode === x.id}
                              className={cn(
                                'flex h-full items-center whitespace-nowrap rounded px-2 transition-colors @max-[640px]:px-1.5',
                                mode === x.id
                                  ? 'bg-accent font-medium text-foreground'
                                  : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              <x.Icone className="hidden size-3.5 @max-[640px]:block" />
                              <span className="@max-[640px]:hidden">{x.nom}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      {!estShell &&
                        vit(ongletSession as SessionPhase) &&
                        boutonArreter(ongletSession as SessionPhase)}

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
                            <EyeOff className="size-3.5" />
                            Masquer la session
                            <Raccourci touches="⌘J" className="ml-auto" />
                          </DropdownMenuItem>
                          {/* Une session reprise rejoue le rôle qu'elle avait au
                              démarrage : recommencer est le SEUL moyen de lui
                              faire entendre une consigne corrigée. */}
                          {!estShell && ongletSession !== DEMO && (
                            <DropdownMenuItem
                              onSelect={() => {
                                const p = ongletSession as SessionPhase
                                void window.atelier.oublierSession(id ?? '', p).then(() => {
                                  setSession('')
                                  setRelance((n) => n + 1)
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

                  {ligneArret && (
                    <div className="flex h-9 shrink-0 items-center gap-2.5 border-b px-4">
                      <IconeEtat etat={ligneArret.etat} neutre />
                      <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
                        {ligneArret.texte}
                      </span>
                      <Button size="sm" variant="outline" className="h-7" onClick={ligneArret.faire}>
                        <RotateCcw className="size-3" />
                        {ligneArret.bouton}
                      </Button>
                    </div>
                  )}

                  {/* L'un OU l'autre, en pleine largeur : on bascule, on ne rogne pas. */}
                  <div className="relative min-h-0 min-w-0 flex-1">
                    {id && !montreTerminal && !ligneArret && (
                      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                        {ongletSession === DEMO ? (
                          <p className="text-ui text-muted-foreground">
                            La session de démo est close. Ses étapes sont dans l’onglet Démo.
                          </p>
                        ) : ongletSession === WORKFLOW ? (
                          <p className="text-ui text-muted-foreground">
                            {lancement ? 'Préparation du dossier de travail…' : 'Pas de session ouverte.'}
                          </p>
                        ) : (
                          <>
                            <p className="max-w-[44ch] text-ui text-muted-foreground">
                              {project
                                ? 'Pas encore de mise au propre pour ce ticket.'
                                : 'Choisis un dépôt pour ouvrir une session.'}
                            </p>
                            {phase === 'brut' && (
                              <Button size="sm" onClick={lancerMiseAuPropre} disabled={!project}>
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
                    {id && montreTerminal && (
                      <div className="h-full">
                        <Terminal
                          key={`${cle(ongletSession)}:${relance}`}
                          id={cle(ongletSession)}
                          cwd={dossier}
                          slug={project?.slug ?? ''}
                          // Celui de l'ouverture : le processus principal relit le
                          // type en base, et un changement ici remonterait le terminal.
                          type={onResume.type}
                          active={!!project}
                          session={ongletSession === MISE_AU_PROPRE ? session || undefined : undefined}
                          onSession={retientSession}
                        />
                      </div>
                    )}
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
                  </div>
                </div>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>

      {aCote && proprietes}

      {/* Une question, seule, avec toute la place. Retenir une réponse ouvre
          la suivante du tour : on répond d'une traite. */}
      {ouverte &&
        (() => {
          const a = asks.find((x) => x.qid === ouverte.qid)
          const q = a?.questions[ouverte.i]
          if (!a || !q) return null
          return (
            <QuestionDialog
              key={`${a.qid}:${ouverte.i}`}
              q={q}
              rang={ouverte.i + 1}
              total={a.questions.length}
              reponse={repondu(a.qid)[ouverte.i] ?? ''}
              onReponse={(r) => {
                const deja = { ...(reponses[a.qid] ?? {}), [ouverte.i]: r }
                setReponses((x) => ({ ...x, [a.qid]: deja }))
                const suivante = a.questions.findIndex((_, i) => !deja[i])
                setTimeout(() => setOuverte(suivante >= 0 ? { qid: a.qid, i: suivante } : null), 0)
              }}
              onClose={() => setOuverte(null)}
            />
          )
        })()}

      {id && (
        <DialoguePR
          ticket={id}
          ouverte={dialoguePR}
          fermer={() => setDialoguePR(false)}
          ouverteLe={(r) => {
            setDialoguePR(false)
            setPr({ numero: r.numero, url: r.url, etat: r.etat })
          }}
        />
      )}

      {/* Arrêter coupe un travail peut-être en cours : on dit quoi avant. */}
      <AlertDialog open={confirmeArret !== null} onOpenChange={(o) => !o && setConfirmeArret(null)}>
        <AlertDialogContent onKeyDown={surValider(arreterSession)}>
          <AlertDialogHeader>
            <AlertDialogTitle>Arrêter {nomDeSession(arretVise)} ?</AlertDialogTitle>
            <AlertDialogDescription>{CE_QUE_L_ARRET_LAISSE[arretVise]}</AlertDialogDescription>
          </AlertDialogHeader>
          {coupe.length > 0 && (
            <ul className="flex flex-col gap-1 text-ui">
              {coupe.map((c) => (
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
              <Raccourci touches="Esc" className="text-muted-foreground" />
            </AlertDialogCancel>
            <AlertDialogAction className="h-7 text-ui" onClick={arreterSession}>
              Arrêter
              <Raccourci touches="⌘↵" />
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

const estShellOnglet = (o: string): boolean => o.startsWith('shell')

/** Une icône au trait par document, la même dans la barre d'outils, « + » et ⌘K. */
const ICONES_DOCUMENTS: Record<DocumentTicket, LucideIcon> = {
  ticket: FileText,
  plan: ListChecks,
  journal: ScrollText,
  modifs: GitCompareArrows,
  fichiers: FolderTree,
  demo: CirclePlay,
}

/** Le nom de la commande ⌘K qui ouvre chaque document. */
const OUVRIR_DOCUMENT: Record<DocumentTicket, string> = {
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
function LienFigma({
  lien,
  ouvrir,
  changer,
}: {
  lien: string
  ouvrir: () => void
  changer: (l: string) => void
}): React.JSX.Element {
  const [edition, setEdition] = useState(false)
  const [saisie, setSaisie] = useState(lien)
  if (!figmaDisponible()) return <span className="text-note text-muted-foreground">redémarrer l’atelier</span>
  if (edition) {
    const valide = saisie.trim() === '' || estLienFigma(saisie)
    return (
      <input
        autoFocus
        value={saisie}
        onChange={(e) => setSaisie(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setEdition(false)
          }
          if (e.key === 'Enter' && valide) {
            changer(saisie.trim())
            setEdition(false)
          }
        }}
        onBlur={() => setEdition(false)}
        placeholder="https://www.figma.com/design/…"
        aria-label="Lien Figma de l'écran"
        aria-invalid={!valide || undefined}
        className="h-6 min-w-0 flex-1 rounded border bg-background px-1.5 font-mono text-note outline-none focus:ring-1 focus:ring-ring/40 aria-invalid:border-etat-danger"
      />
    )
  }
  return (
    <>
      {lien ? (
        <button
          onClick={ouvrir}
          className="-mx-1 min-w-0 truncate rounded px-1 text-left hover:bg-accent"
          title="Ouvrir l’onglet Figma"
        >
          {nomDuLien(lien)}
        </button>
      ) : (
        <span className="text-muted-foreground">—</span>
      )}
      <span className="flex-1" />
      <button
        onClick={() => {
          setSaisie(lien)
          setEdition(true)
        }}
        title={lien ? 'Changer le lien Figma de l’écran' : 'Lier un écran Figma à ce ticket'}
        aria-label="Lien Figma"
        className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <PenLine className="size-3.5" />
      </button>
    </>
  )
}

/** L'icône de l'onglet Démo : où en est la démo, sans le mot (il est dans l'en-tête). */
const ETAT_ONGLET_DEMO: Record<Exclude<NonNullable<Gestion['demo']>['etat'], 'aucune' | 'a_venir'>, NomEtat> = {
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
function Onglet({
  actif,
  sur,
  nom,
  icone,
  marque,
  eteint,
  mono,
  fermer,
  fermerTitre,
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
        actif && 'bg-surface-panneau shadow-[inset_1px_0_0_var(--border),inset_-1px_0_0_var(--border)] first:shadow-[inset_-1px_0_0_var(--border)]',
      )}
    >
      <button
        onClick={sur}
        aria-current={actif}
        title={nom}
        className={cn(
          'flex h-7 min-w-0 max-w-[180px] items-center gap-1.5 whitespace-nowrap rounded px-2 text-ui leading-none transition-colors hover:bg-accent',
          actif ? 'font-medium text-foreground' : eteint ? 'text-muted-foreground/60' : 'text-muted-foreground',
          fermer && 'pr-1',
        )}
      >
        {icone}
        <span className={cn('min-w-0 truncate', mono && 'font-mono text-note')}>{nom}</span>
        {marque && <span className="font-mono text-note font-normal text-muted-foreground">{marque}</span>}
        {fermer && (
          <span
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation()
              fermer()
            }}
            title={fermerTitre}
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
function MenuType({
  type,
  initial,
  changer,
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
        <IconeType type={type} />
        {model(type).name}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {TEMPLATES.map((t) => {
          return (
            <DropdownMenuItem key={t.id} onSelect={() => changer(t.id)}>
              <IconeType type={t.id} />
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
function MenuOuvrir({ chemin }: { chemin: string }): React.JSX.Element {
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
          {chemin.replace(/^\/Users\/[^/]+/, '~')}
        </DropdownMenuLabel>
        <ItemsOuvrir chemin={chemin} />
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(chemin)}>
          <FolderOpen className="size-3.5" />
          Révéler dans le Finder
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(chemin)}>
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
function Redaction({ quoi }: { quoi: string }): React.JSX.Element {
  const largeurs = ['92%', '78%', '85%', '45%', '88%', '66%']
  return (
    <div className="flex flex-col gap-5">
      <Etat etat="actif" libelle={quoi} grand />
      <div className="flex flex-col gap-3 text-muted-foreground">
        {largeurs.map((l, i) => (
          <div key={i} className="ligne-fantome" style={{ width: l, animationDelay: `${i * 160}ms` }} />
        ))}
      </div>
    </div>
  )
}
