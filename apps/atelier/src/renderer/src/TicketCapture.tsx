import { useEffect, useRef, useState } from 'react'
import {
  X,
  ChevronUp,
  CircleAlert,
  Terminal as TerminalIcon,
  FileText,
  ListChecks,
} from 'lucide-react'
import type { Project } from '../../shared/types'
import {
  TEMPLATES,
  model,
  split,
  readyToPlan,
  criteria,
  type TicketType,
} from '../../shared/templates'
import { PHASES, previousPhase, termKey, type Ask, type TicketPhase } from '../../shared/entities'
import Questions from './Questions'

/** Les sections d'un ticket. Les questions n'en sont pas une : elles
 *  appartiennent à la conversation, donc au bloc de la session. */
type Section = 'ticket' | 'plan'
import Terminal from './Terminal'
import Issue from './TicketBody'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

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
  create,
}: {
  projects: Project[]
  /** un ticket déjà commencé, dont la session tourne peut-être encore */
  onResume?: {
    id: string
    type: TicketType
    project: string
    session?: string
    phase?: TicketPhase
  } | null
  onClose: () => void
  create: (id: string) => void
}): React.JSX.Element {
  const [id, setId] = useState<string | null>(onResume?.id ?? null)
  const [type, setType] = useState<TicketType>(onResume?.type ?? 'feature')
  const [project, setProjet] = useState<Project | null>(
    (onResume && projects.find((p) => p.path === onResume.project)) ?? projects[0] ?? null,
  )
  // Le fichier entier. Titre et corps en sont extraits : l'agent écrit les deux.
  const [file, setFichier] = useState('')
  const [plan, setPlan] = useState('')
  // Les témoins écrits par l'agent quand il estime avoir fini, un par phase.
  const [declared, setDeclared] = useState({ normalize: '', plan_state: '' })
  // Les questions que l'agent pose. Un hook les détourne avant le terminal ;
  // tant qu'on n'a pas répondu, il attend.
  const [asks, setAsks] = useState<Ask[]>([])
  const [failure, setPanne] = useState<string | null>(null)
  // Les sections du calque. Le rail les montre toutes d'un coup : on voit ce qui
  // existe avant de cliquer, là où deux onglets en bas de panneau cachaient
  // autant qu'ils montraient.
  const [onglet, setOnglet] = useState<Section>(
    (onResume?.phase ?? 'normalize') === 'normalize' ? 'ticket' : 'plan',
  )
  // Incrémenté quand l'agent écrit — et seulement lui. C'est ce qui distingue
  // « ça vient d'arriver » de « je suis en train de taper ».
  const [agentVersion, setVersionAgent] = useState(0)
  const [writing, setEcrit] = useState(false)
  // L'identifiant de la session de la phase courante. Pas celui du ticket :
  // cette colonne garde la DERNIÈRE session, qui peut être d'une autre phase.
  const [session, setSession] = useState('')
  const [started, setDemarree] = useState(false)
  // La feuille redescend avant de disparaître. Sans ça elle s'évanouit d'un
  // coup, et on ne sait plus d'où elle venait ni où elle est repartie.
  const [closing, setFerme] = useState(false)
  // Une question posée ne doit JAMAIS enfermer : elle se replie, et le terminal
  // reprend toute la place. Ce qui bloque l'agent ne doit pas nous bloquer aussi.
  const [replie, setReplie] = useState(false)
  // La session se montre et se cache. Visible par défaut : c'est elle qui
  // travaille. Mais quand on lit un plan on n'en a pas besoin, et elle prenait
  // la moitié de l'écran même quand rien ne tournait.
  const [session_visible, setSessionVisible] = useState(
    () => localStorage.getItem('atelier.session') !== 'cachee',
  )
  // …sauf si on t'attend : une question vit dans ce bloc, la cacher nous
  // enfermerait autrement.
  const sessionOuverte = session_visible || asks.length > 0
  // La phase vit ici : passer au plan ne ferme pas la carte, il la fait changer
  // de métier sous les yeux. On reste devant, la session suivante démarre.
  const [phase, setPhase] = useState<TicketPhase>(onResume?.phase ?? 'normalize')
  // Ce que cette phase a fini de produire : on relit, on ne réécrit pas.
  const done = phase !== 'normalize' && phase !== 'plan'
  // Ce que l'atelier vient d'écrire, pour ne pas se réveiller sur son propre écho.
  const ours = useRef('')

  // Un identifiant, un dossier, un brouillon posé au gabarit — ou la reprise
  // d'un ticket commencé, dont la session tourne peut-être toujours.
  useEffect(() => {
    let vivant = true
    const openPanel = async (quel: string): Promise<void> => {
      const d = await window.atelier.openDraft(quel)
      if (!vivant) return
      ours.current = d.ticket
      setFichier(d.ticket)
      setPlan(d.plan)
      setDeclared({ normalize: d.normalize, plan_state: d.plan_state })
      setAsks(d.asks)
      setId(quel)
      // La session de CETTE phase, et d'aucune autre : celle d'une autre a un
      // autre métier, et son rôle ne change plus. On l'affiche même si elle ne
      // tourne plus, pour que le panneau dise la vérité.
      const sienne = onResume?.phase ?? 'normalize'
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
    if (onResume) void openPanel(onResume.id)
    else
      void window.atelier.newDraftId().then(async (newId) => {
        if (!vivant) return
        await openPanel(newId)
        // Le ticket existe sur le tableau dès sa capture, pas à l'enregistrement.
        if (vivant && project)
          void window.atelier.putTicket({
            id: newId,
            project: project.path,
            slug: project.slug,
            type,
            title: '',
            phase: 'normalize',
          })
      })
    return () => {
      vivant = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Le fichier change — parce que Claude l'a écrit — l'écran suit.
  useEffect(() => {
    return window.atelier.onDraftChange((quel, d) => {
      if (quel !== id) return
      setDeclared({ normalize: d.normalize, plan_state: d.plan_state })
      setAsks(d.asks)
      setPlan(d.plan)
      if (d.ticket === ours.current) return
      ours.current = d.ticket
      setFichier(d.ticket)
      setVersionAgent((n) => n + 1)
      setEcrit(true)
      setTimeout(() => setEcrit(false), 1600)
    })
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

  const { title, body } = split(file)
  const m = model(type)
  // Le ticket est complet quand ses sections y sont. Il passe « prêt pour le
  // plan » tout seul si l'agent l'a DÉCLARÉ en plus — sinon c'est le bouton qui
  // tranche. Une session reprise n'entend pas les nouvelles consignes
  // (`systemPrompt.snapshot`) : la déclaration ne peut pas être la seule voie.
  const complete = readyToPlan(file, type)
  const ready =
    phase === 'plan'
      ? declared.plan_state === 'pret' && plan.trim().length > 0
      : declared.normalize === 'pret' && complete

  // Le brouillon change : on range ce qui s'y lit — titre et critères — SANS
  // toucher à la phase. Une écriture de l'agent ne doit jamais faire reculer un
  // ticket déjà promu : c'est ce qui écrasait « plan » par « capture » une
  // fraction de seconde après le clic.
  const counted = criteria(file)
  useEffect(() => {
    if (!id) return
    void window.atelier.touchTicket(id, title, counted.done, counted.total)
  }, [id, title, counted.done, counted.total])

  // La promotion, elle, est à sens unique : quand l'agent déclare avoir fini et
  // que ses sections y sont, le ticket passe « prêt pour le plan » tout seul.
  const next: TicketPhase = phase === 'plan' ? 'implement' : 'plan'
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
  const advance = (to: TicketPhase): void => {
    if (!id) return
    void persist(to).then(() => {
      window.atelier.closeTerminal(term)
      // La session de la phase suivante n'est pas celle d'avant : on repart d'un
      // identifiant vide, c'est le processus principal qui en posera un neuf.
      setSession('')
      setPhase(to)
      setOnglet(to === 'plan' ? 'plan' : 'ticket')
      // Le terminal change de clé avec la phase : il se démonte et se remonte
      // sur la nouvelle, où il n'a rien à reprendre — donc il ouvre.
      if (to === 'plan') setDemarree(true)
      else exit(() => create(id))
    })
  }

  useEffect(() => {
    if (!id || !project || !ready) return
    advance(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, id])

  // Le jugement est à l'humain sur la QUALITÉ : on ne lui refuse pas de promouvoir
  // un ticket parce que ses sections ne collent plus au gabarit du jour. Mais une
  // phase qui n'a RIEN produit n'a pas eu lieu, et la quitter n'a pas de sens —
  // on se retrouve en implémentation avec un plan vide, sans écran et sans retour.
  const produced = phase === 'plan' ? plan.trim().length > 0 : title.trim().length > 0
  const finish = (): void => {
    if (produced) advance(next)
  }

  // Avancer est à sens unique, mais pas irréversible : on doit pouvoir redescendre
  // d'une phase. Sans ça, un clic de trop enferme le ticket dans une phase qui n'a
  // pas encore d'écran. On ne touche à rien d'autre : les sessions de chaque phase
  // restent en base, donc revenir, c'est retrouver la sienne.
  const back = previousPhase(phase)
  const goBack = (): void => {
    if (!back) return
    void persist(back).then(() => {
      window.atelier.closeTerminal(term)
      setSession('')
      setDemarree(false)
      setPhase(back)
      setOnglet(back === 'normalize' ? 'ticket' : 'plan')
    })
  }

  /** Montrer ou cacher le bloc de la session, et s'en souvenir. */
  const basculeSession = (): void => {
    setSessionVisible((v) => {
      localStorage.setItem('atelier.session', v ? 'cachee' : 'ouverte')
      return !v
    })
  }

  /** Laisser la feuille redescendre, puis seulement disparaître. */
  const exit = (then: () => void): void => {
    setFerme(true)
    setTimeout(then, 220)
  }

  // Quitter n'arrête rien : la session continue, et la phase ne bouge pas.
  const leave = (): void => {
    if (closing) return
    if (id) void window.atelier.touchTicket(id, title, counted.done, counted.total)
    exit(onClose)
  }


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
    /* Un calque qui vient SE POSER sur le tableau.
       La feuille pleine page se justifiait tant qu'un panneau restait visible à
       côté ; il n'y en a plus. On voit donc le tableau au travers, le clic à
       l'extérieur referme, et le voile dit que c'est un moment, pas un endroit.
       L'arrivée ne glisse pas : elle s'approche — un souffle d'échelle et une
       opacité, comme les calques de Discord. Un glissement raconte un tiroir,
       une approche raconte un calque, et c'est un calque. */
    <div className="absolute inset-0 z-30 flex items-stretch">
      <div
        onClick={leave}
        className={`absolute inset-0 bg-black/85 ${
          closing ? 'animate-[part_.22s_ease-out_forwards]' : 'animate-[voile_.22s_ease-out]'
        }`}
      />
      <div
        role="dialog"
        aria-label="Le ticket"
        className={`relative flex min-h-0 flex-1 gap-5 p-5 ${
          closing
            ? 'animate-[recule_.16s_ease-in_forwards]'
            : 'animate-[approche_.22s_cubic-bezier(.16,1,.3,1)]'
        }`}
      >
       <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">

        {/* Deux blocs posés l'un sur l'autre, pas deux moitiés d'une même
            surface : le ticket et la session sont deux choses, et l'espace entre
            eux le dit mieux qu'un trait. La poignée EST cet espace — elle se
            saisit toujours, elle ne se peint plus. C'est le bloc du bas qui
            grandira : jetons consommés, sous-agents en vol, leur fenêtre. */}
        <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
          <ResizablePanel
            defaultSize={sessionOuverte ? '54' : '100'}
            minSize="20"
            className="min-h-0 overflow-hidden"
          >
           <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-lg">
            {/* La barre du bloc : fermer, et le titre du ticket. Le titre quitte
                le corps pour venir ici — un bloc qui porte son nom se reconnaît
                sans être lu, et le corps redevient du contenu, rien d'autre. */}
            <div className="flex shrink-0 items-start gap-2 px-3 pb-3 pt-3">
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
              <h2 className="min-w-0 flex-1 pt-px text-[20px] font-semibold leading-snug">
                {title.trim() || <span className="text-muted-foreground/40">{m.hint}</span>}
              </h2>
            </div>

            {/* Les sections du ticket, dans le bloc du ticket : c'est lui
                qu'elles font changer. La fiche de droite décrit l'état, elle ne
                le pilote pas. */}
            <div className="flex shrink-0 items-center gap-1 border-b px-2.5 pb-1.5">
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
                eteint={plan.trim() === ''}
              />

              <span className="flex-1" />

              <button
                onClick={basculeSession}
                title={`${sessionOuverte ? 'Masquer' : 'Afficher'} la session  ⌘J`}
                aria-label="Afficher ou masquer la session"
                className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[12.5px] transition-colors hover:bg-accent ${
                  asks.length > 0
                    ? 'text-amber-500'
                    : sessionOuverte
                      ? 'text-foreground'
                      : 'text-muted-foreground'
                }`}
              >
                <TerminalIcon className="size-3.5" />
                {asks.length > 0 && (
                  <span className="min-w-4 rounded-full bg-amber-500 px-1 text-[10px] font-medium leading-4 text-white">
                    {asks[0].questions.length}
                  </span>
                )}
              </button>
            </div>

            <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${writing ? 'volet-ecrit' : ''}`}>
              <ScrollArea className="min-h-0 w-full flex-1">
                <div className="min-w-0 max-w-full px-7 py-6">
                  {/* Une page blanche. Rien n'annonce ce qui vient : on regarde
                      le ticket apparaître. Le gabarit, lui, est dans le prompt. */}
                  {onglet === 'plan' ? (
                    plan.trim() === '' ? (
                      <p className="text-[13px] leading-relaxed text-muted-foreground/50">
                        {started
                          ? 'Il lit le ticket et le dépôt. Les étapes apparaîtront ici.'
                          : 'Lance la session de plan : elle découpera ce ticket en étapes.'}
                      </p>
                    ) : (
                      <Issue text={plan} agentVersion={agentVersion} />
                    )
                  ) : body.trim() === '' ? (
                      <p className="text-[13px] leading-relaxed text-muted-foreground/50">
                        {started
                          ? 'Donne-lui la demande à droite — il lira le dépôt et écrira le ticket ici.'
                          : "Lance une session : c'est elle qui rédigera le ticket, ici même."}
                      </p>
                  ) : (
                    <Issue text={body} agentVersion={agentVersion} />
                  )}
                </div>
              </ScrollArea>

            </div>

           </div>
          </ResizablePanel>

          {/* L'espace entre les blocs, et rien d'autre. Il passe par le style en
              ligne : les classes de variante de la poignée sur son orientation
              l'emportent sur une hauteur posée en classe, et une marge sur les
              blocs les faisait déborder de leur panneau — d'où le défilement
              fantôme de six pixels. */}
          {sessionOuverte && (
           <>
            <ResizableHandle style={{ height: 20 }} className="border-0 bg-transparent" />

            <ResizablePanel defaultSize="46" minSize="15" className="min-h-0 overflow-hidden">
             <div className="flex h-full flex-col overflow-hidden rounded-xl border bg-card shadow-lg">
              <div className="min-h-0 flex-1">
              {id && !started && (
                <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
                  <p className="max-w-[42ch] text-sm text-muted-foreground">
                    {done
                      ? `Ce ticket est en phase « ${PHASES[phase]} ». Cette phase n'a pas encore son écran.`
                      : phase === 'plan'
                        ? 'Le ticket est écrit. Cette session le découpera en étapes — elle lit, elle ne touche pas au code.'
                        : "Choisis un dépôt, puis démarre la session : c'est le dossier qui lui donne son contexte."}
                  </p>
                  {!done && (
                    <Button onClick={launch} disabled={!project}>
                      {phase === 'plan' ? 'Lancer le plan' : 'Démarrer la session'}
                    </Button>
                  )}
                  {back && (
                    <Button variant="ghost" size="sm" onClick={goBack}>
                      Revenir à « {PHASES[back]} »
                    </Button>
                  )}
                </div>
              )}
              {id && started && (
                <Terminal
                  id={term}
                  cwd={project?.path ?? ''}
                  slug={project?.slug ?? ''}
                  type={type}
                  phase={phase}
                  active={started && !!project}
                  session={session || undefined}
                  onSession={setSession}
                />
              )}

              </div>

              {/* La question se pose EN BAS de la session, comme le tour qui
                  attend — pas par-dessus. Recouvrir le terminal enfermait : on ne
                  pouvait plus lire ce que l'agent venait de dire, alors que c'est
                  justement là qu'est le contexte de sa question. Elle se replie en
                  une ligne, et le terminal reprend tout. */}
              {asks.length > 0 && id && (
                <div className="flex max-h-[62%] shrink-0 flex-col border-t">
                  {replie ? (
                    <button
                      onClick={() => setReplie(false)}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-accent"
                    >
                      <ChevronUp className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="flex-1 text-[12px] font-medium text-amber-600 dark:text-amber-500">
                        {asks[0].questions.length > 1
                          ? `${asks[0].questions.length} questions en attente`
                          : 'Une question en attente'}
                      </span>
                      <span className="text-[11px] text-muted-foreground">répondre</span>
                    </button>
                  ) : (
                    <Questions
                      key={asks[0].qid}
                      ask={asks[0]}
                      onReplie={() => setReplie(true)}
                      onReply={(answer) => {
                        void window.atelier.replyAsk(id, asks[0].qid, answer)
                        setAsks((l) => l.slice(1))
                        setReplie(false)
                      }}
                    />
                  )}
                </div>
              )}
             </div>
            </ResizablePanel>
           </>
          )}
        </ResizablePanelGroup>
       </div>

       {/* Le troisième bloc, sur toute la hauteur : ce qu'on consulte sans le
           lire. Les propriétés quittent le corps du ticket, qui redevient le
           ticket — un titre et du texte, rien d'autre. */}
       <aside className="flex w-[300px] shrink-0 flex-col overflow-hidden rounded-xl border bg-card shadow-lg">
         <div className="shrink-0 border-b px-4 py-3">
           <span className="text-[12px] font-medium text-muted-foreground">En bref</span>
         </div>
         <ScrollArea className="min-h-0 w-full flex-1">
           {failure && (
             <Alert variant="destructive" className="mx-4 mt-4 w-auto">
               <CircleAlert />
               <AlertDescription>{failure}</AlertDescription>
             </Alert>
           )}
           <dl className="flex flex-col gap-4 px-4 py-4">
             <Fiche label="Type">
               <ToggleGroup
                 type="single"
                 variant="outline"
                 size="sm"
                 value={type}
                 onValueChange={(v) => v && !started && setType(v as TicketType)}
                 disabled={started}
                 className="w-full"
               >
                 {TEMPLATES.map((x) => (
                   <ToggleGroupItem key={x.id} value={x.id} className="flex-1 gap-2 px-2">
                     <span
                       className="size-2 shrink-0 rounded-full"
                       style={{ background: x.tint }}
                     />
                     {x.name}
                   </ToggleGroupItem>
                 ))}
               </ToggleGroup>
             </Fiche>

             <Fiche label="Dépôt">
               <Select
                 value={project?.path ?? ''}
                 onValueChange={(v) => setProjet(projects.find((p) => p.path === v) ?? null)}
                 disabled={started}
               >
                 <SelectTrigger size="sm" className="w-full font-mono text-[12px]">
                   <SelectValue placeholder="Choisis un dépôt" />
                 </SelectTrigger>
                 <SelectContent>
                   {projects.map((p) => (
                     <SelectItem key={p.path} value={p.path} className="font-mono text-[12px]">
                       {p.slug}
                     </SelectItem>
                   ))}
                 </SelectContent>
               </Select>
             </Fiche>

             <Fiche label="Phase">
               <span className="text-[12px]">{PHASES[phase]}</span>
             </Fiche>

             <Fiche label="Session">
               {session ? (
                 <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                   {session.slice(0, 8)}
                 </code>
               ) : (
                 <span className="text-[12px] text-muted-foreground">pas encore démarrée</span>
               )}
             </Fiche>
           </dl>
         </ScrollArea>

         {/* Faire avancer le ticket est une action sur son ÉTAT : sa place est
             au pied de la fiche qui décrit cet état, pas dans une bande flottante
             au-dessus de tout. */}
         {!done && (
           <div className="shrink-0 border-t p-3">
             <Button
               className="w-full"
               onClick={finish}
               disabled={!id || !project || !produced}
               title={
                 produced
                   ? undefined
                   : phase === 'plan'
                     ? "Le plan est vide : il n'y a rien à implémenter."
                     : 'Le ticket est vide.'
               }
             >
               {phase === 'plan' ? 'Le plan est prêt' : 'Passer au plan'}
             </Button>
           </div>
         )}
       </aside>
      </div>
    </div>
  )
}

/** Une ligne de la fiche : l'intitulé au-dessus, la valeur dessous. */
function Fiche({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground/70">{label}</dt>
      <dd className="min-w-0">{children}</dd>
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
}: {
  actif: boolean
  sur: () => void
  nom: string
  icone: React.ReactNode
  marque?: string
  alerte?: boolean
  eteint?: boolean
}): React.JSX.Element {
  return (
    <button
      onClick={sur}
      aria-current={actif}
      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors ${
        actif
          ? 'bg-accent text-foreground'
          : eteint
            ? 'text-muted-foreground/40 hover:bg-accent hover:text-muted-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground'
      } ${alerte ? 'text-amber-500' : ''}`}
    >
      {icone}
      {nom}
      {marque && (
        <span
          className={`min-w-4 rounded-full px-1 text-[10px] font-medium leading-4 ${
            alerte ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground'
          }`}
        >
          {marque}
        </span>
      )}
    </button>
  )
}


