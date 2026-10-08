import { useEffect, useRef, useState } from 'react'
import {
  X,
  CircleAlert,
  Code2,
  Eye,
  FileText,
  ListChecks,
  MessageCircleQuestion,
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

/** Les sections d'un ticket, dans l'ordre où elles se remplissent. */
type Section = 'ticket' | 'plan' | 'questions'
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
import { Separator } from '@/components/ui/separator'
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
  const [view, setVue] = useState<'lu' | 'raw'>('lu')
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
  // Une question qui arrive prend la main : elle bloque l'agent, donc elle passe
  // devant ce qu'on était en train de lire. On ne la range pas derrière un
  // onglet qu'il faudrait penser à ouvrir.
  useEffect(() => {
    if (asks.length > 0) setOnglet('questions')
  }, [asks.length])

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


  // Échap referme, comme une boîte de dialogue — sans en être une.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') leave()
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
        className={`absolute inset-0 bg-black/40 ${
          closing ? 'animate-[part_.22s_ease-out_forwards]' : 'animate-[voile_.22s_ease-out]'
        }`}
      />
      <div
        role="dialog"
        aria-label="Le ticket"
        className={`relative m-5 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-background shadow-2xl ${
          closing
            ? 'animate-[recule_.16s_ease-in_forwards]'
            : 'animate-[approche_.22s_cubic-bezier(.16,1,.3,1)]'
        }`}
      >
      <div className="shrink-0 gap-3 border-b px-3 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Fermer est à GAUCHE. Et le titre de la feuille, c'est le ticket
                lui-même — « Un nouveau ticket » ne se lit nulle part dans un
                outil de gestion, et il mentait dès la deuxième ouverture. */}
            <div className="flex min-w-0 items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={leave}
                title={started ? 'Fermer — la session continue' : 'Fermer'}
                aria-label="Fermer"
              >
                <X />
              </Button>
              <span className="min-w-0 truncate text-[12px] text-muted-foreground">
                {project?.name ?? ''}
                {project && ' · '}
                {m.name}
                {' · '}
                {PHASES[phase]}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!done && (
                <Button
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
              )}
            </div>
          </div>

          {failure && (
            <Alert variant="destructive" className="mt-3">
              <CircleAlert />
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          )}
      </div>

        {/* Le ticket en haut, la session en bas. C'est la bande du bas qui
            grandira : jetons consommés, sous-agents en vol, leur fenêtre. */}
        <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
          <ResizablePanel defaultSize="54" minSize="20" className="min-h-0 overflow-hidden">
           <div className="flex h-full min-h-0">
            {/* Le rail des sections. Il montre tout ce qui existe avant qu'on
                clique : le plan s'allume quand il y en a un, les questions
                passent en ambre quand on t'attend. Deux onglets en bas de
                panneau cachaient autant qu'ils montraient. */}
            <nav className="flex w-[52px] shrink-0 flex-col items-center gap-1 border-r bg-card py-3">
              <Onglet
                actif={onglet === 'ticket'}
                sur={() => setOnglet('ticket')}
                nom="Le ticket"
                icone={<FileText className="size-4" />}
              />
              <Onglet
                actif={onglet === 'plan'}
                sur={() => setOnglet('plan')}
                nom="Le plan"
                icone={<ListChecks className="size-4" />}
                marque={counted.total > 0 ? `${counted.done}/${counted.total}` : undefined}
                eteint={plan.trim() === ''}
              />
              <Onglet
                actif={onglet === 'questions'}
                sur={() => setOnglet('questions')}
                nom="Les questions"
                icone={<MessageCircleQuestion className="size-4" />}
                marque={asks.length > 0 ? String(asks[0].questions.length) : undefined}
                alerte={asks.length > 0}
                eteint={asks.length === 0}
              />
            </nav>

            <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${writing ? 'volet-ecrit' : ''}`}>
              <ScrollArea className="min-h-0 w-full flex-1">
                <div className="min-w-0 max-w-full px-7 py-6">
                  {/* L'agent écrit tout, titre compris. On le regarde faire et on
                      le corrige en lui parlant, pas en tapant par-dessus. */}
                  <h2 className="min-h-9 text-[24px] font-semibold leading-snug">
                    {title.trim() || <span className="text-muted-foreground/50">{m.hint}</span>}
                  </h2>

                  <dl className="mt-5 flex flex-col gap-1.5">
                    <Prop label="Type">
                      <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={type}
                        onValueChange={(v) => v && !started && setType(v as TicketType)}
                        disabled={started}
                      >
                        {TEMPLATES.map((x) => (
                          <ToggleGroupItem key={x.id} value={x.id} className="gap-2 px-3">
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ background: x.tint }}
                            />
                            {x.name}
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </Prop>

                    <Prop label="Dépôt">
                      <Select
                        value={project?.path ?? ''}
                        onValueChange={(v) => setProjet(projects.find((p) => p.path === v) ?? null)}
                        disabled={started}
                      >
                        <SelectTrigger size="sm" className="w-[300px] font-mono">
                          <SelectValue placeholder="Choisis un dépôt" />
                        </SelectTrigger>
                        <SelectContent>
                          {projects.map((p) => (
                            <SelectItem key={p.path} value={p.path} className="font-mono">
                              {p.slug}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Prop>

                    <Prop label="Session">
                      {session ? (
                        <code className="font-mono text-[12px] text-muted-foreground">
                          {session.slice(0, 8)}
                          {started && (
                            <span className="ml-2 text-primary">· en cours</span>
                          )}
                        </code>
                      ) : (
                        <span className="text-[12px] text-muted-foreground">
                          pas encore démarrée
                        </span>
                      )}
                    </Prop>
                  </dl>

                  <Separator className="my-6" />

                  {/* Une page blanche. Rien n'annonce ce qui vient : on regarde
                      le ticket apparaître. Le gabarit, lui, est dans le prompt. */}
                  {onglet === 'questions' ? (
                    asks.length > 0 && id ? (
                      <Questions
                        key={asks[0].qid}
                        ask={asks[0]}
                        onReply={(answer) => {
                          void window.atelier.replyAsk(id, asks[0].qid, answer)
                          setAsks((l) => l.slice(1))
                          setOnglet(phase === 'plan' ? 'plan' : 'ticket')
                        }}
                      />
                    ) : (
                      <p className="text-[13px] leading-relaxed text-muted-foreground/50">
                        Rien ne t&apos;attend. Les questions de l&apos;agent apparaîtront ici.
                      </p>
                    )
                  ) : onglet === 'plan' ? (
                    plan.trim() === '' ? (
                      <p className="text-[13px] leading-relaxed text-muted-foreground/50">
                        {started
                          ? 'Il lit le ticket et le dépôt. Les étapes apparaîtront ici.'
                          : 'Lance la session de plan : elle découpera ce ticket en étapes.'}
                      </p>
                    ) : (
                      <Issue text={plan} agentVersion={agentVersion} />
                    )
                  ) : view === 'lu' ? (
                    body.trim() === '' ? (
                      <p className="text-[13px] leading-relaxed text-muted-foreground/50">
                        {started
                          ? 'Donne-lui la demande à droite — il lira le dépôt et écrira le ticket ici.'
                          : "Lance une session : c'est elle qui rédigera le ticket, ici même."}
                      </p>
                    ) : (
                      <Issue text={body} agentVersion={agentVersion} />
                    )
                  ) : (
                    <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed">
                      {file}
                    </pre>
                  )}
                </div>
              </ScrollArea>

              <div className="flex shrink-0 items-center justify-between gap-3 border-t px-5 py-2">
                <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  {writing ? (
                    <span className="flex items-center gap-1.5 text-primary">
                      <span className="size-1.5 animate-pulse rounded-full bg-primary" />
                      il écrit
                    </span>
                  ) : (
                    'écrit par vous deux'
                  )}
                </span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={view}
                  onValueChange={(v) => v && setVue(v as 'lu' | 'raw')}
                >
                  <ToggleGroupItem value="lu" className="px-3" aria-label="Lecture">
                    <Eye />
                  </ToggleGroupItem>
                  <ToggleGroupItem value="raw" className="px-3" aria-label="Markdown brut">
                    <Code2 />
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>

           </div>
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize="46" minSize="15" className="min-h-0 overflow-hidden">
            {id && !started && (
              <div className="flex h-full flex-col items-center justify-center gap-4 bg-card p-6 text-center">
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
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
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
      title={nom}
      aria-label={nom}
      aria-current={actif}
      className={`relative flex size-9 items-center justify-center rounded-lg transition-colors ${
        actif
          ? 'bg-accent text-foreground'
          : eteint
            ? 'text-muted-foreground/40 hover:bg-accent hover:text-muted-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-foreground'
      } ${alerte ? 'text-amber-500' : ''}`}
    >
      {icone}
      {marque && (
        <span
          className={`absolute -right-0.5 -top-0.5 min-w-4 rounded-full px-1 text-[9px] font-medium leading-4 ${
            alerte ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground'
          }`}
        >
          {marque}
        </span>
      )}
    </button>
  )
}

function Prop({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-3">
      <dt className="w-[92px] shrink-0 text-[12px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}
