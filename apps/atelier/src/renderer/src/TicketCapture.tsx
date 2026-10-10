import { useCallback, useEffect, useRef, useState } from 'react'
import {
  X,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  FolderGit2,
  Hash,
  Tag,
  Circle,
  Milestone,
  Play,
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
  split,
  join as joindre,
  criteria,
  type TicketType,
} from '../../shared/templates'
import {
  PHASES,
  PHASES_SUIVI,
  PHASE_ORDER,
  shellKey,
  termKey,
  WORKFLOW,
  type Ask,
  type SessionPhase,
  type TicketPhase,
} from '../../shared/entities'

/** Ce que le workflow a écrit, tel que `ticket:contenu` le rend. */
type LectureWorkflow = Awaited<ReturnType<Window['atelier']['contenu']>>['workflow']

/**
 * Ce qu'une phase doit avoir produit pour qu'on puisse la quitter.
 *
 * Écrit en toutes lettres plutôt que deviné à un bouton grisé : un refus qui ne
 * se justifie pas ressemble à une panne.
 */
const EXIGENCES: Record<TicketPhase, string> = {
  brut: "le ticket doit être écrit — sans lui, il n'y a rien à découper",
  plan: "le plan doit être écrit — sans lui, il n'y a rien à implémenter",
  implement: "l'implémentation doit avoir produit quelque chose à relire",
  review: 'la relecture doit être finie',
  deploy: '',
}

/**
 * Le texte tel qu'il se lit : ce qui a été validé, puis ce qui a été découvert
 * en route — avec la phase qui l'a trouvé.
 *
 * Les deux restent distincts à l'écran parce qu'ils le sont en base : on doit
 * pouvoir relire un ticket en voyant ce qui était spécifié et ce qui a été
 * rattrapé.
 */
function rendu(
  base: string,
  ajouts: { cible: string; phase: string; texte: string; quand: string }[],
  cible: 'ticket' | 'plan',
): string {
  const siens = ajouts.filter((a) => a.cible === cible)
  if (siens.length === 0) return base
  const suite = siens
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

/**
 * Le bouton qui démarre une phase, et ce qu'il dit.
 *
 * Seulement son libellé : la consigne de départ, elle, appartient au processus
 * principal (`kickoffFor`), qui la passe en argument de la commande. Elle a
 * vécu ici, sous forme de commande de skill tapée dans la saisie — et c'est
 * comme ça qu'une session de plan se retrouvait à invoquer une skill qui
 * n'existe plus. Deux endroits pour une même consigne, c'est un de trop.
 */
const AMORCES: Record<TicketPhase, { label: string } | null> = {
  brut: { label: 'Créer le ticket' },
  plan: { label: 'Créer le plan' },
  implement: { label: 'Dérouler le plan' },
  review: { label: 'Lancer la relecture' },
  deploy: null,
}

import QuestionDialog from './QuestionDialog'
import Navigateur from './Navigateur'
import Document from './Document'
import RepoPanel, { RepoTree } from './RepoPanel'
import Tableau from './Tableau'
import { ICONES, NOMS_PHASE } from './phases'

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
  // Le type et le dépôt sont posés à la création et ne bougent plus.
  const type = onResume.type
  const project = projects.find((p) => p.path === onResume.project) ?? null
  // Le fichier entier. Titre et corps en sont extraits : l'agent écrit les deux.
  const [file, setFichier] = useState('')
  const [plan, setPlan] = useState('')
  // Les témoins écrits par l'agent quand il estime avoir fini, un par phase.
  // Les phases qui ont appelé « phase_done ». Une déclaration ne s'efface pas :
  // c'est une ligne d'amendement, donc rouvrir le ticket la retrouve, et une
  // phase déclarée finie pendant que l'atelier était éteint passera à
  // l'ouverture suivante.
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
  // Le sondage du contenu vit dans un effet monté une fois : sans cette
  // référence il comparerait toujours à la phase du PREMIER rendu.
  const phaseRef = useRef<TicketPhase>(onResume.phase ?? 'brut')
  /** Le titre tel qu'il est en base : celui qu'on a saisi à la création. */
  const [titreBase, setTitreBase] = useState('')
  // Les questions que l'agent pose. Un hook les détourne avant le terminal ;
  // tant qu'on n'a pas répondu, il attend.
  const [asks, setAsks] = useState<Ask[]>([])
  const [failure, setPanne] = useState<string | null>(null)
  // Les sections du calque. Le rail les montre toutes d'un coup : on voit ce qui
  // existe avant de cliquer, là où deux onglets en bas de panneau cachaient
  // autant qu'ils montraient.
  const [onglet, setOnglet] = useState<Section>(
    (onResume.phase ?? 'brut') === 'brut' ? 'ticket' : 'plan',
  )
  // Incrémenté quand l'agent écrit — et seulement lui. C'est ce qui distingue
  // « ça vient d'arriver » de « je suis en train de taper ».
  const [writing, setEcrit] = useState(false)
  // Le dernier plan qu'on a vu. Sans lui, on ne savait pas DIRE que le plan
  // venait de changer : on ne comparait que le corps du ticket.
  const notrePlan = useRef('')
  // Le PREMIER relevé d'un ticket qu'on ouvre n'est pas une écriture : c'est ce
  // qui était déjà là. Se fier au vide ne suffisait pas — un plan écrit pour la
  // première fois part bien du vide, et c'est justement là qu'on veut le voir
  // apparaître.
  const amorce = useRef(true)
  const voile = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** Le voile de frappe : « ça vient d'arriver », par opposition à « c'était là ». */
  const clignote = (): void => {
    setEcrit(true)
    if (voile.current) clearTimeout(voile.current)
    voile.current = setTimeout(() => setEcrit(false), 1600)
  }
  // L'identifiant de la session de la phase courante. Pas celui du ticket :
  // cette colonne garde la DERNIÈRE session, qui peut être d'une autre phase.
  const [session, setSession] = useState('')
  const [started, setDemarree] = useState(false)
  // La feuille redescend avant de disparaître. Sans ça elle s'évanouit d'un
  // coup, et on ne sait plus d'où elle venait ni où elle est repartie.
  const [closing, setFerme] = useState(false)
  // Les sessions du ticket, une par phase. Chacune a son terminal, son rôle et
  // sa transcription : les mélanger dans un seul écran effaçait le fait qu'une
  // session de normalisation et une session de plan ne font pas le même métier.
  const [sessions, setSessions] = useState<
    { id: string; phase: SessionPhase; started_at: string; ended_at: string | null }[]
  >([])
  const [etats, setEtats] = useState<{ id: string; alive: boolean; busy: boolean }[]>([])
  const [ongletSession, setOngletSession] = useState<TicketPhase | string>(
    onResume.phase ?? 'brut',
  )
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
  // ne tue rien — l'icône de la phase, dans le panneau, le ramène.
  const [ranges, setRanges] = useState<SessionPhase[]>([])
  const [cote, setCote] = useState<'phases' | 'modifs' | 'fichiers'>('phases')
  // Les phases dépliées. Plusieurs à la fois : on compare ce que la
  // normalisation a conclu avec ce que le plan en a fait, et un accordéon qui
  // referme le précédent oblige à faire l'aller-retour de mémoire.
  const [depliees, setDepliees] = useState<TicketPhase[]>([onResume.phase ?? 'brut'])
  // Les réponses retenues, par tour puis par question. Elles vivent ici et non
  // dans la popup : la popup ne montre qu'une question à la fois, et la liste de
  // côté doit savoir ce qui est déjà répondu.
  const [reponses, setReponses] = useState<Record<string, Record<number, string>>>({})
  // La question ouverte en ce moment : son tour et son rang.
  const [ouverte, setOuverte] = useState<{ qid: string; i: number } | null>(null)
  // La session se montre et se cache. Visible par défaut : c'est elle qui
  // travaille. Mais quand on lit un plan on n'en a pas besoin, et elle prenait
  // la moitié de l'écran même quand rien ne tournait.
  // Ouvrir un ticket ouvre le terminal de sa phase courante. Le repli ne se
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
   * L'autre document continue de vivre.
   */
  const [edition, setEdition] = useState<'ticket' | 'plan' | null>(null)
  const editionRef = useRef<'ticket' | 'plan' | null>(null)
  editionRef.current = edition

  // La phase vit ici : passer au plan ne ferme pas la carte, il la fait changer
  // de métier sous les yeux. On reste devant, la session suivante démarre.
  const [phase, setPhase] = useState<TicketPhase>(onResume.phase ?? 'brut')

  // Ce que cette phase a fini de produire : on relit, on ne réécrit pas.
  const done = phase !== 'brut' && phase !== 'plan'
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

      // La session de CETTE phase, et d'aucune autre : celle d'une autre a un
      // autre métier, et son rôle ne change plus. On l'affiche même si elle ne
      // tourne plus, pour que le panneau dise la vérité.
      const sienne = onResume.phase ?? 'brut'
      const past = await window.atelier.sessionForPhase(quel, sienne)
      if (!vivant) return
      if (past) setSession(past.id)

      // Son terminal tourne encore : on se rebranche.
      const running = await window.atelier.liveTerminals()
      if (!vivant) return
      if (running.includes(termKey(quel, sienne))) {
        setDemarree(true)
        return
      }

      // Sinon, une conversation sur le disque reprend d'elle-même : rouvrir un
      // ticket, c'est vouloir continuer, pas regarder un bouton. Si la phase n'a
      // pas encore de session, le bouton reste — c'est à toi de la lancer.
      if (!past) return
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
   * Le ticket et le plan viennent de la BASE, relus régulièrement.
   *
   * L'agent les écrit par le serveur MCP de l'atelier, pas en posant des
   * fichiers : une écriture en base ne fait pas frémir un surveillant de dossier,
   * donc on vient voir. Ce qu'on voit changer déclenche le voile de frappe —
   * c'est ce qui distingue « ça vient d'arriver » de « c'était déjà là ».
   */
  useEffect(() => {
    if (!id) return
    let vivant = true
    amorce.current = true
    notrePlan.current = ''
    const lire = (): void => {
      void window.atelier.contenu(id).then((c) => {
        if (!vivant) return
        setApercus(c.apercus)
        setWf(c.workflow)
        // La base fait autorité sur la phase. Une session qui appelle phase_done
        // la fait avancer elle-même, et un ticket « petit » saute la découpe —
        // deux mouvements que cet écran ne peut pas deviner. On ne suit QUE vers
        // l'avant : une lecture en retard ne doit jamais ramener un ticket qu'on
        // vient de promouvoir d'un clic.
        if (PHASE_ORDER.indexOf(c.phase) > PHASE_ORDER.indexOf(phaseRef.current)) {
          suivre(c.phase)
        }
        // Chaque document se compare à LUI-MÊME. On sortait ici dès que le
        // corps du ticket n'avait pas bougé — donc toute la phase de découpe,
        // où seul le plan s'écrit, se déroulait sans la moindre animation.
        const neuf = !amorce.current
        const p = rendu(c.plan, c.decouvertes, 'plan')
        if (p !== notrePlan.current && editionRef.current !== 'plan') {
          notrePlan.current = p
          setPlan(p)
          if (neuf) clignote()
        }
        const corps = rendu(c.body, c.decouvertes, 'ticket')
        if (corps !== ours.current && editionRef.current !== 'ticket') {
          ours.current = corps
          setFichier(corps)
          if (neuf) clignote()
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

  // Démarrer la session de la phase où l'on est. On réenregistre le ticket au
  // passage — c'est ici qu'il gagne son dépôt et son type — mais SA phase, pas
  // une phase en dur : écrire « normalize » depuis l'écran de plan ramenait le
  // ticket dans « À faire », et la réouverture suivante reprenait la session de
  // normalisation puisque la base disait qu'on en était là.
  const launch = (): void => {
    if (!id || !project) return
    setPanne(null)
    setDemarree(true)
    void persist(phase)
  }

  const persist = (phase: TicketPhase): Promise<void> => {
    if (!id || !project) return Promise.resolve()
    const c = criteria(file)
    return window.atelier.putTicket({
      id,
      project: project.path,
      slug: project.slug,
      type,
      title: split(file).title,
      phase,
      criteria_done: c.done,
      criteria_total: c.total,
    })
  }

  const { title: titreDuCorps, body } = split(file)
  // Le corps fait autorité dès qu'il porte un titre : c'est celui que l'agent a
  // écrit, et il remplace le provisoire.
  const title = titreDuCorps.trim() || titreBase
  const m = model(type)
  // Le ticket est complet quand ses sections y sont. Il passe « prêt pour le
  // plan » tout seul si l'agent l'a DÉCLARÉ en plus — sinon c'est le bouton qui
  // tranche. Une session reprise n'entend pas les nouvelles consignes
  // (`systemPrompt.snapshot`) : la déclaration ne peut pas être la seule voie.
  // Le jugement est à l'humain sur la QUALITÉ : on ne lui refuse pas de promouvoir
  // un ticket parce que ses sections ne collent plus au gabarit du jour. Mais une
  // phase qui n'a RIEN produit n'a pas eu lieu, et la quitter n'a pas de sens —
  // on se retrouve en implémentation avec un plan vide, sans écran et sans retour.
  const produced = phase === 'plan' ? plan.trim().length > 0 : title.trim().length > 0

  // Le brouillon change : on range ce qui s'y lit — titre et critères — SANS
  // toucher à la phase. Une écriture de l'agent ne doit jamais faire reculer un
  // ticket déjà promu : c'est ce qui écrasait « plan » par « capture » une
  // fraction de seconde après le clic.
  // Une question qui arrive fait monter la session et déplie son panneau — elle
  // bloque l'agent, donc elle passe devant. Sans verrouiller ni l'un ni l'autre.
  // La maintenir ouverte de force rendait le bouton inerte — il suffisait d'une
  // question en attente pour que cacher la session devienne impossible, sans
  // qu'aucun écran ne le dise.
  // On n'ouvre que sur une question NEUVE, repérée par son identifiant. Se fier
  // au nombre rouvrait le panneau dès que le dossier du brouillon notifiait :
  // le replier semblait alors sans effet, parce qu'il se dépliait aussitôt.
  const dernierAsk = useRef<string | null>(null)
  useEffect(() => {
    const q = asks[0]?.qid ?? null
    if (q === null || q === dernierAsk.current) return
    dernierAsk.current = q
    setSessionVisible(true)
    // Une question qui arrive déplie sa phase dans le panneau : elle apparaît
    // dans la liste de ce qui t'attend, sans rien couvrir.
    const p = phaseQuiAttend(asks[0])
    if (p && p !== WORKFLOW) setDepliees((l) => (l.includes(p) ? l : [...l, p]))
    setCote('phases')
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

  // La promotion, elle, est à sens unique : quand l'agent déclare avoir fini et
  // que ses sections y sont, le ticket passe « prêt pour le plan » tout seul.
  // Un terminal par phase, pas par ticket. Sinon rouvrir un ticket rebranche sur
  // la session de la phase précédente, restée vivante — et son rôle, enregistré,
  // lui fait continuer le métier d'avant.
  const term = id ? termKey(id, phase) : ''

  /**
   * Passer à la phase suivante, sans quitter la carte.
   *
   * On arrête la session d'avant — son rôle est enregistré, elle ne saurait rien
   * faire d'autre que son métier — et on ouvre celle de la phase suivante, qui
   * part avec sa première consigne. Enchaîner ici plutôt que renvoyer au tableau
   * évite d'avoir à rouvrir le ticket pour appuyer sur un second bouton.
   */
  /** Revenir à une phase déjà traversée. On ne détruit rien : ses sessions, son
   *  plan et son ticket restent, et y revenir c'est les retrouver. */
  const reculerVers = (vers: TicketPhase): void => {
    void persist(vers).then(() => {
      window.atelier.closeTerminal(term)
      setSession('')
      setDemarree(false)
      setPhase(vers)
      setOngletSession(vers)
      setOnglet(vers === 'brut' ? 'ticket' : 'plan')
    })
  }

  /**
   * Emboîter le pas à la base : la phase a changé ailleurs — une session a
   * appelé phase_done — et l'écran s'aligne. Il ne persiste RIEN ici : il
   * n'est pas l'auteur du mouvement, il le constate.
   */
  const suivre = (to: TicketPhase): void => {
    /* On ferme la session de la phase QU'ON QUITTE, nommée explicitement.
       `term` était calculé au rendu où ce sondage a été monté : au bout de deux
       changements de phase il désignait une autre session que celle qui venait
       de finir, et la mise au propre restait en vie pour toujours — affichée
       « en attente » alors qu'elle n'attendait plus rien. Une session qui a
       passé la main n'a plus rien à faire. */
    if (id) window.atelier.closeTerminal(termKey(id, phaseRef.current))
    phaseRef.current = to
    setSession('')
    setPhase(to)
    setOngletSession(to)
    setOnglet(to === 'brut' ? 'ticket' : 'plan')
    // ON NE DÉMARRE PAS LA PHASE SUIVANTE. `demarree` monte le terminal, qui
    // ouvre la session, qui part aussitôt sur la consigne de la phase : la mise
    // au propre enchaînait donc sur la découpe sans que personne l'ait demandé.
    // Le ticket attend dans sa colonne, et c'est toi qui ouvres l'entretien.
    setDemarree(false)
  }


  const advance = (to: TicketPhase): void => {
    if (!id) return
    phaseRef.current = to
    void persist(to).then(async () => {
      window.atelier.closeTerminal(term)
      // La session de la phase suivante n'est pas celle d'avant : on repart d'un
      // identifiant vide, c'est le processus principal qui en posera un neuf.
      setSession('')
      setPhase(to)
      setOngletSession(to)
      setOnglet(to === 'brut' ? 'ticket' : 'plan')
      // Déplacer un ticket ne le fait pas travailler : on arrive sur la phase,
      // son écran dit ce qu'elle attend, et on lance quand on veut.
      setDemarree(false)
    })
  }


  // Avancer est à sens unique, mais pas irréversible : on doit pouvoir redescendre
  // d'une phase. Sans ça, un clic de trop enferme le ticket dans une phase qui n'a
  // pas encore d'écran. On ne touche à rien d'autre : les sessions de chaque phase
  // restent en base, donc revenir, c'est retrouver la sienne.
  // Les onglets de session : les phases déjà traversées, plus celle d'aujourd'hui.
  const ongletsPhases: SessionPhase[] = PHASES_SUIVI.filter(
    (p) => !ranges.includes(p) && (p === phase || sessions.some((x) => x.phase === p)),
  )

  /**
   * Un bloc de session sans onglet n'a pas de raison d'être à l'écran.
   *
   * On rangeait le dernier onglet et le terminal restait là, sous une barre
   * vide : la sortie du dernier onglet retombait sur la phase courante, qui est
   * toujours un onglet valide. Le bloc se DÉDUIT maintenant de ce qu'il
   * contient, au lieu d'être éteint à la main à chaque fermeture.
   */
  /**
   * Le bloc de session est-il VRAIMENT à l'écran ?
   *
   * Pas pendant la mise au propre : elle tourne seule, en quelques secondes, et
   * n'attend rien de personne. Lui donner la moitié de l'écran, c'était montrer
   * un terminal qu'on ne lit pas à la place du ticket qu'on attend. L'icône de
   * la phase, dans le panneau de droite, le rouvre pour qui veut regarder.
   */


  // Incrémenté pour forcer le remontage du terminal : se rebrancher sur une
  // session morte rend son dernier écran, pas un processus neuf.
  const [relance, setRelance] = useState(0)
  // Le dossier de travail isolé du ticket et sa branche, dès qu'ils existent.
  const [worktree, setWorktree] = useState<{ path: string; branch: string } | null>(null)
  /** Le processus de cette phase vit-il ? Et travaille-t-il vraiment ? */
  const vit = (p: SessionPhase): boolean =>
    etats.some((e) => e.id === termKey(id ?? '', p) && e.alive)
  const travaille = (p: SessionPhase): boolean =>
    etats.some((e) => e.id === termKey(id ?? '', p) && e.busy)

  /** La phase de la session qui a posé une question, pour la marquer. */
  const phaseQuiAttend = (a: Ask): SessionPhase | null =>
    sessions.find((x) => x.id === a.session)?.phase ?? null

  /**
   * La phase sous laquelle une question se range dans le panneau. Celles du
   * workflow n'ont pas de phase à elles : elles vont sous la phase courante, là
   * où l'on regarde — sinon elles n'apparaîtraient nulle part.
   */
  const rangeeSous = (a: Ask): TicketPhase => {
    const p = phaseQuiAttend(a)
    return p && p !== WORKFLOW ? p : phase
  }

  /** L'identifiant de la session de l'onglet courant, pour lire sa fenêtre. */
  const sessionDeLOnglet =
    ongletSession === phase
      ? session
      : (sessions.find((x) => x.phase === ongletSession)?.id ?? '')

  /** La clé du terminal affiché : celle d'une phase, ou celle d'un shell. */
  const cle = (o: SessionPhase | string): string =>
    typeof o === 'string' && o.startsWith('shell')
      ? shellKey(id ?? '', Number(o.slice(5)))
      : termKey(id ?? '', o as SessionPhase)

  /** Cette phase a-t-elle déjà eu une session ? Alors on peut la rouvrir. */
  const aSession = (p: SessionPhase): boolean => sessions.some((x) => x.phase === p)

  /** La session du workflow : existe-t-elle, et est-elle close ? */
  const aWorkflow = aSession(WORKFLOW) || vit(WORKFLOW) || voirWorkflow
  const workflowClos =
    !vit(WORKFLOW) && (sessions.find((x) => x.phase === WORKFLOW)?.ended_at ?? null) !== null

  // Les onglets de session : les phases, puis le workflow quand il a été lancé.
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
   * Il faut que la phase COURANTE ait une session, et qu'elle ne soit pas la
   * mise au propre. Sans ça, un ticket qui venait d'être mis au propre ouvrait
   * un bloc vide sur « Lancer une session » — un deuxième endroit où cliquer, à
   * côté du bouton de la phase qui le dit déjà et qui bat. Ouvrir une session à
   * la main l'emporte sur tout ça.
   */
  const montreBloc =
    session_visible &&
    aDesOnglets &&
    (demandeVue ||
      shells.length > 0 ||
      // Les phases qui écrivent un document — la mise au propre, la découpe —
      // ne montrent pas leur console : on regarde le document se remplir.
      (phase !== 'brut' && phase !== 'plan' && (aSession(phase) || vit(phase))) ||
      // Le workflow, lui, se montre dès qu'il est lancé : son terminal est
      // l'endroit où il travaille, et où il rend la main.
      aWorkflow ||
      lancement)

  // Ouvrir l'onglet d'une phase SUFFIT à retrouver sa session. Reprendre ne la
  // fait rien exécuter : elle rouvre sa conversation à son prompt, et la consigne
  // d'ouverture n'est posée que pour une session neuve. Un bouton de plus pour
  // ça ne protégeait de rien.
  const estShell = typeof ongletSession === 'string' && ongletSession.startsWith('shell')
  const montreTerminal =
    estShell ||
    // Le workflow ne se rouvre pas tout seul une fois clos : monter son terminal
    // le reprendrait, et un ticket « à vérifier » repartirait sans qu'on l'ait
    // demandé. On le montre vivant, ouvert, ou quand on a cliqué pour reprendre.
    (ongletSession === WORKFLOW
      ? !lancement && (vit(WORKFLOW) || voirWorkflow || (aSession(WORKFLOW) && !workflowClos))
      : (ongletSession === phase && started) ||
        vit(ongletSession as SessionPhase) ||
        aSession(ongletSession as SessionPhase))

  // Stable d'un rendu à l'autre : le terminal se remonte si ses props changent
  // d'identité, et une fonction en ligne en change à chaque fois.
  const retientSession = useCallback(
    (s: string, wt: string, branche: string) => {
      if (ongletSession === phase) setSession(s)
      // Le worktree naît à l'ouverture de la session qui en a besoin, pas avant :
      // c'est elle qui nous le rend.
      if (wt) setWorktree({ path: wt, branch: branche })
    },
    [ongletSession, phase],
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

  // Quitter n'arrête rien : la session continue, et la phase ne bouge pas.
  const leave = (): void => {
    if (closing) return
    if (!id) return exit(onClose)
    if (vide) void window.atelier.deleteTicket(id)
    else void window.atelier.touchTicket(id, title, counted.done, counted.total)
    exit(onClose)
  }


  /**
   * La fiche de droite : les phases, les modifications, les fichiers.
   *
   * Posée dans une variable parce qu'elle change de PLACE selon la disposition.
   * Session en bas : elle vit dans le panneau du haut, et le terminal prend
   * toute la largeur de la fenêtre. Session à côté : elle reprend sa place à
   * droite de l'ensemble.
   */
  const fiche = panneauDroit ? (
       <aside className="flex w-[340px] shrink-0 flex-col overflow-hidden border-l bg-card">
         {/* Le panneau utilitaire ne décrit QUE le dépôt : c'est là qu'on
             vérifie ce que l'agent raconte. Ce qui décrit le ticket est resté
             dans le ticket, sous son titre — on ne va pas chercher dans un
             panneau de côté le type de la chose qu'on a sous les yeux. */}
         <div className="flex shrink-0 items-center border-b">
           <Onglet
             actif={cote === 'phases'}
             sur={() => setCote('phases')}
             nom="Phases"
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
           {/* On regarde le worktree du ticket quand il existe : c'est là que le
               travail se fait, et le dépôt d'origine ne dirait rien de ce ticket. */}
           {/* Les phases ET leurs sessions, au même endroit. C'était flou parce
               que la suite du ticket se lisait en bas à droite et ses sessions en
               onglets sous le terminal : deux vues d'une même chose, qu'il
               fallait recoudre de tête. Ici une phase se déplie sur ce qu'elle a
               fait tourner. */}
           {cote === 'phases' && (
             <ScrollArea className="min-h-0 w-full flex-1">
               <div className="flex flex-col py-1">
                 {PHASES_SUIVI.map((p, i) => {
                   const rang = PHASES_SUIVI.indexOf(phase)
                   const passee = i < rang
                   const courante = i === rang
                   const suivante = i === rang + 1
                   // Pourquoi cette phase n'est pas atteignable. Null quand elle
                   // l'est, ou qu'elle est derrière nous.
                   const barree =
                     passee || courante
                       ? null
                       : suivante
                         ? `Pour passer à « ${PHASES[p]} », ${EXIGENCES[phase]}.`
                         : `« ${NOMS_PHASE[p]} » vient après « ${NOMS_PHASE[PHASES_SUIVI[i - 1]]} ». Il faut y passer d'abord.`
                   const deplie = depliees.includes(p)
                   return (
                     <div key={p}>
                       {/* Une bande claire porte le groupe, et ce qu'il contient
                           se pose dessous à plat. Un cadre autour de chaque
                           groupe empilait des boîtes dans une boîte.
                           Elle a gagné de la hauteur : c'est la ligne qu'on
                           parcourt pour savoir où en est le ticket, et elle se
                           lisait comme un élément de liste parmi d'autres. La
                           phase COURANTE se détache en plus par son fond — à
                           onze pixels de différence, la graisse seule ne suffit
                           pas à dire « c'est ici ». */}
                       <div
                         className={cn(
                           'flex items-center gap-1.5 border-y pr-3',
                           courante ? 'bg-primary/10' : 'bg-muted/40',
                         )}
                       >
                         <button
                           onClick={() =>
                             setDepliees((l) => (deplie ? l.filter((x) => x !== p) : [...l, p]))
                           }
                           className="flex min-w-0 flex-1 items-center gap-2.5 px-3 py-3.5 text-left hover:bg-accent/40"
                         >
                           {deplie ? (
                             <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                           ) : (
                             <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                           )}
                           {(() => {
                             const I = ICONES[p]
                             return (
                               <I
                                 className={`size-4 shrink-0 ${
                                   passee
                                     ? 'text-teal-500'
                                     : courante
                                       ? 'text-primary'
                                       : 'text-muted-foreground/35'
                                 }`}
                               />
                             )
                           })()}
                           <span
                             className={`min-w-0 flex-1 truncate text-lecture ${
                               courante ? 'font-semibold' : 'text-muted-foreground'
                             }`}
                           >
                             {NOMS_PHASE[p]}
                           </span>
                           {/* Ce qui se passe DANS la phase, en toutes lettres.
                               Une nuance de couleur sur une icône de terminal se
                               rate ; un mot et un rond qui bat, non. */}
                           {travaille(p) ? (
                             <span className="flex shrink-0 items-center gap-1.5 text-micro text-primary">
                               <span className="relative flex size-1.5">
                                 <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                                 <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
                               </span>
                               travaille
                             </span>
                           ) : vit(p) ? (
                             <span className="flex shrink-0 items-center gap-1.5 text-micro text-muted-foreground">
                               <span className="size-1.5 rounded-full bg-primary/50" />
                               en attente
                             </span>
                           ) : null}
                         </button>
                         {/* Ouvrir le terminal de cette phase. Une carte de
                             session dans l'accordéon répétait ce que l'onglet du
                             terminal dit déjà ; une icône suffit à y aller. */}
                         {/* Ce qu'il reste à faire, là où on lit où on en est.
                             Le halo ne sert qu'à la phase courante sans session :
                             c'est le seul bouton de la colonne qui soit « la
                             prochaine chose », et le dire évite de chercher. */}
                         {/* Après la mise au propre, plus de bouton par phase :
                             c'est le workflow qui enchaîne, d'un seul bouton en
                             tête du ticket. */}
                         {p === 'brut' && p === phase && !aSession(p) && !vit(p) && AMORCES[p] && (
                           <button
                             onClick={() => {
                               // On regarde le DOCUMENT se remplir, pas la
                               // console : la session part sans écran, et
                               // l'icône à côté l'ouvre pour qui veut voir.
                               setOnglet(p === 'brut' ? 'ticket' : 'plan')
                               setOngletSession(p)
                               setRanges((l) => l.filter((x) => x !== p))
                               setDemarree(true)
                               if (id) void window.atelier.lancerPhase(id, p)
                             }}
                             title={AMORCES[p]?.label}
                             className="halo-attente mr-1 flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-primary px-2.5 text-micro font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                           >
                             <Play className="size-3 fill-current" />
                             {AMORCES[p]?.label}
                           </button>
                         )}
                         <button
                           onClick={() => {
                             if (!aSession(p) && p !== phase) return
                             // Déjà à l'écran sur cette phase : on referme. C'est
                             // la seule main sur le bloc de session depuis que le
                             // bouton de la barre d'onglets est parti.
                             if (montreBloc && ongletSession === p) setSessionVisible(false)
                             else {
                               setDemandeVue(true)
                               setRanges((l) => l.filter((x) => x !== p))
                               setOngletSession(p)
                               setSessionVisible(true)
                             }
                           }}
                           title={
                             montreBloc && ongletSession === p
                               ? 'Masquer le terminal  ⌘J'
                               : aSession(p)
                                 ? `Ouvrir la session de ${PHASES[p]}  ⌘J`
                                 : p === phase
                                   ? 'Ouvrir le terminal de cette phase  ⌘J'
                                   : barree
                                     ? barree
                                     : "Cette phase n'a jamais eu de session : son terminal s'ouvrira quand le ticket y sera."
                           }
                           /* Un bouton doit se voir : posé à plat sur la bande,
                              il se confondait avec elle. Il a son fond et son
                              contour, et de l'air avant le bord du panneau. */
                           className={`flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                             montreBloc && ongletSession === p
                               ? 'border-primary/40 bg-primary/10 text-primary'
                               : travaille(p)
                                 ? 'border-primary/30 bg-background text-primary hover:bg-accent'
                                 : vit(p)
                                   ? 'border-border bg-background text-primary/70 hover:bg-accent'
                                   : aSession(p) || p === phase
                                     ? 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                                     : 'border-transparent text-muted-foreground/25'
                           }`}
                         >
                           <TerminalIcon className="size-3.5" />
                         </button>

                         {/* Aucune main sur la phase ici. Cette bande dit OÙ EN
                             EST le ticket et ce qui t'attend dans chaque phase ;
                             le déplacer est une propriété du ticket, et c'est
                             dans ses propriétés que ça se change. Surtout, ce
                             n'est plus ton geste ordinaire : une session qui a
                             fini appelle phase_done et le ticket part tout seul.
                             Le menu de la propriété « Phase » reste pour les cas
                             où elle ne le fait pas. */}
                       </div>

                       {deplie && (
                         <div className="flex flex-col">
                           {/* Un refus qui ne se justifie pas ressemble à une
                               panne : on dit ce qui manque, pas seulement qu'on
                               ne peut pas. */}
                           {barree && (
                             <p className="border-b py-2.5 pl-7 pr-3 text-note leading-relaxed text-muted-foreground">
                               {barree}
                             </p>
                           )}
                           {!barree &&
                             asks.filter((a) => rangeeSous(a) === p).length === 0 && (
                               <p className="border-b py-2.5 pl-7 pr-3 text-note text-muted-foreground/50">
                                 Rien ne t&apos;attend ici.
                               </p>
                             )}
                           {/* Ce qui t'attend d'abord : une question bloque un
                               agent, une session terminée n'attend personne. */}
                           {asks
                             .filter((a) => rangeeSous(a) === p)
                             .map((a) => {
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
                                       {/* LA QUESTION, pas son étiquette. L'agent
                                           nomme ses en-têtes comme il veut — on a
                                           vu « Attendu », qui ne dit rien. La
                                           question, elle, dit toujours de quoi il
                                           s'agit. Tronquée : la liste sert à voir
                                           ce qui reste, la boîte à lire. */}
                                       <span
                                         className="min-w-0 flex-1 truncate text-ui leading-snug"
                                         title={q.question}
                                       >
                                         {q.question || q.header || `Question ${i + 1}`}
                                       </span>
                                     </button>
                                   ))}
                                   <div className="border-b px-3 py-2">
                                     <Button
                                       size="sm"
                                       className="w-full"
                                       disabled={!toutes}
                                       onClick={() => envoyer(a)}
                                     >
                                       Répondre {toutes ? '' : `(${faites}/${a.questions.length})`}
                                     </Button>
                                   </div>
                                 </div>
                               )
                             })}

                         </div>
                       )}
                     </div>
                   )
                 })}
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
              <span className="flex-1" />
              {/* Où en est le workflow, en toutes lettres. La colonne du tableau
                  dit ce que TU as à faire ; ceci dit ce que LUI fait. */}
              {wf && (
                <span className="mr-2 text-note text-muted-foreground">
                  {wf.nom} · {wf.progression.libelle}
                </span>
              )}
              {/* UN bouton pour tout le reste du ticket : la session du workflow
                  enchaîne d'elle-même l'entretien, le plan et le code. Il
                  n'apparaît qu'une fois le ticket mis au propre. */}
              {phase !== 'brut' && !aWorkflow && nomWorkflow && (
                <Button size="sm" onClick={lancerWorkflow} disabled={lancement || !project}>
                  <Sparkles />
                  {lancement ? 'Préparation…' : `Lancer ${nomWorkflow}`}
                </Button>
              )}
              {/* Une session de Claude ne s'arrête jamais d'elle-même : elle rend
                  la main et attend. C'est toi qui dis qu'elle a fini — le ticket
                  passe alors « à vérifier ». */}
              {vit(WORKFLOW) && !travaille(WORKFLOW) && asks.length === 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  title="Arrête la session du workflow : le ticket passe « à vérifier »"
                  onClick={() => {
                    setVoirWorkflow(false)
                    if (id) void window.atelier.closeTerminal(cle(WORKFLOW))
                  }}
                >
                  <Check />
                  Terminer
                </Button>
              )}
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
                eteint={wf ? !wf.plan : plan.trim() === ''}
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
                      {/* Des faits, pas des champs : le type et le dépôt se
                          choisissent à la création, et ils ont servi à lancer un
                          agent. */}
                      <Propriete icone={<Tag className="size-3.5" />} nom="Type">
                        <span className="flex items-center gap-1.5 text-ui">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: m.tint }}
                          />
                          {m.name}
                        </span>
                      </Propriete>

                      <Propriete icone={<FolderGit2 className="size-3.5" />} nom="Dépôt">
                        <span className="font-mono text-ui">{project?.slug ?? ''}</span>
                      </Propriete>

                      {/* La phase est une propriété, et une propriété se
                          change là où elle se lit. C'est la voie de secours :
                          le chemin normal, c'est l'agent qui appelle phase_done
                          en finissant. */}
                      <Propriete icone={<Milestone className="size-3.5" />} nom="Phase">
                        <DropdownMenu>
                          <DropdownMenuTrigger className="-mx-1.5 flex items-center gap-1.5 rounded px-1.5 py-0.5 text-ui outline-none transition-colors hover:bg-accent">
                            {PHASES[phase]}
                            <ChevronDown className="size-3 text-muted-foreground" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-64">
                            {PHASES_SUIVI.map((p, i) => {
                              const rang = PHASES_SUIVI.indexOf(phase)
                              const enArriere = i < rang
                              const suivante = i === rang + 1
                              // En arrière, librement : rien n'est détruit. En
                              // avant, d'un cran, et seulement si cette phase a
                              // produit quelque chose — sinon on atterrit en
                              // implémentation avec un plan vide.
                              const possible = enArriere || (suivante && produced)
                              return (
                                <DropdownMenuItem
                                  key={p}
                                  disabled={!possible || i === rang}
                                  onSelect={() => (enArriere ? reculerVers(p) : advance(p))}
                                  className="flex items-center justify-between gap-3"
                                >
                                  <span>{NOMS_PHASE[p]}</span>
                                  {i === rang ? (
                                    <Check className="size-3.5 shrink-0" />
                                  ) : suivante && !produced ? (
                                    <span className="shrink-0 text-note text-muted-foreground">
                                      rien produit
                                    </span>
                                  ) : null}
                                </DropdownMenuItem>
                              )
                            })}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </Propriete>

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
                  ) : onglet === 'plan' ? (
                    plan.trim() === '' ? (
                      travaille('plan') ? (
                        <Redaction quoi="Découpe en cours…" />
                      ) : (
                        <p className="text-ui leading-relaxed text-muted-foreground/50">
                          {aSession('plan') || vit('plan')
                            ? "La session de découpe est ouverte mais au repos. Son terminal, à droite, dira ce qu'elle attend."
                            : 'Lance la découpe : elle lira le ticket et le dépôt, et les étapes apparaîtront ici.'}
                        </p>
                      )
                    ) : (
                      <Document
                        texte={plan}
                        placeholder="Les étapes apparaîtront ici."
                        surFocus={(a) => setEdition(a ? 'plan' : null)}
                        surChangement={(md) => {
                          notrePlan.current = md
                          if (id) void window.atelier.ecrirePlan(id, md)
                        }}
                      />
                    )
                  ) : body.trim() === '' ? (
                    travaille('brut') ? (
                      <Redaction quoi="Mise au propre…" />
                    ) : (
                      <p className="text-ui leading-relaxed text-muted-foreground/50">
                        {aSession('brut') || vit('brut')
                          ? "La session de mise au propre est ouverte mais au repos. Son terminal, à droite, dira ce qu'elle attend."
                          : "Lance une session : c'est elle qui rédigera le ticket, ici même."}
                      </p>
                    )
                  ) : (
                    <Document
                      texte={body}
                      placeholder="Écris le ticket…"
                      surFocus={(a) => setEdition(a ? 'ticket' : null)}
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
              {/* Un onglet par phase. Chaque phase a SA session, son rôle et sa
                  transcription — une session de normalisation et une session de
                  plan ne font pas le même métier, et les montrer dans un seul
                  écran effaçait ça. On peut donc relire ce que la normalisation
                  a dit pendant qu'on découpe. */}
              <div className="flex h-9 shrink-0 items-center border-b">
                {ongletsSession.map((p) => {
                  const attend = asks.some((a) => phaseQuiAttend(a) === p)
                  return (
                    <Onglet
                      key={p}
                      actif={ongletSession === p}
                      sur={() => setOngletSession(p)}
                      nom={p === WORKFLOW ? wf?.nom || nomWorkflow || NOMS_PHASE[p] : NOMS_PHASE[p]}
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
                      eteint={!sessions.some((x) => x.phase === p) && p !== phase}
                      fermerTitre="Retirer cet onglet — la session continue"
                      fermer={() => {
                        // On RANGE l'onglet, on ne ferme pas la session : elle
                        // continue, et l'icône de sa phase dans le panneau la
                        // ramène.
                        setRanges((l) => [...l, p])
                        if (ongletSession === p) {
                          // Vers un onglet qui RESTE — une phase encore là, ou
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
                      if (ongletSession === `shell${n}`) setOngletSession(phase)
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
                   Rien d'autre : se déplacer entre les phases a son endroit, le
                   suivi à droite, et le répéter ici ajoutait du cadre là où on
                   voulait de la souplesse. */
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
                    {ongletSession !== phase
                      ? "Cette phase n'a pas eu de session."
                      : project
                        ? 'Aucune session ici pour le moment.'
                        : "Choisis un dépôt : c'est lui qui donne son contexte à la session."}
                  </p>
                  {/* On ne lance une session QUE sur la phase où l'on est : une
                      session appartient à une phase, et en ouvrir une dans une
                      phase qu'on a quittée ne veut rien dire. */}
                  {ongletSession === phase && !done && phase === 'brut' && (
                    <Button onClick={launch} disabled={!project}>
                      Lancer une session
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
                  type={type}
                  phase={estShell ? undefined : (ongletSession as SessionPhase)}
                  active={!!project}
                  session={ongletSession === phase ? session || undefined : undefined}
                  onSession={retientSession}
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
