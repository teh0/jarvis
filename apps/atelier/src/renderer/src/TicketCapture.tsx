import { useEffect, useRef, useState } from 'react'
import { CircleAlert, Code2, Eye } from 'lucide-react'
import type { Project } from '../../shared/types'
import { TEMPLATES, model, split, type TicketType } from '../../shared/templates'
import type { TicketPhase } from '../../shared/entities'
import Terminal from './Terminal'
import Issue from './TicketBody'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/**
 * Un ticket se capture ici : son draft à gauche, la session qui le remplit
 * à droite. Les deux écrivent le MÊME file — Claude avec Write et Edit, toi
 * en tapant inside. C'est ce qui permet de show le ticket se fill sans
 * inventer de protocole.
 *
 * Le ticket buffer local. Il n'arrive sur GitHub qu'à la onExit, comme trace.
 */
export default function TicketCapture({
  projects,
  onResume,
  onClose,
  create,
}: {
  projects: Project[]
  /** un ticket déjà commencé, dont la session isRunning peut-être encore */
  onResume?: { id: string; type: TicketType; project: string; session?: string } | null
  onClose: () => void
  create: (id: string) => void
}): React.JSX.Element {
  const [id, setId] = useState<string | null>(onResume?.id ?? null)
  const [type, setType] = useState<TicketType>(onResume?.type ?? 'feature')
  const [project, setProjet] = useState<Project | null>(
    (onResume && projects.find((p) => p.path === onResume.project)) ?? projects[0] ?? null,
  )
  // Le file entier. Titre et body en sont extraits : l'agent écrit les deux.
  const [file, setFichier] = useState('')
  const [failure, setPanne] = useState<string | null>(null)
  const [view, setVue] = useState<'lu' | 'raw'>('lu')
  // Incrémenté quand l'agent écrit — et seulement lui. C'est ce qui distingue
  // « ça vient d'arriver » de « je suis en train de taper ».
  const [agentVersion, setVersionAgent] = useState(0)
  const [writing, setEcrit] = useState(false)
  const [session, setSession] = useState(onResume?.session ?? '')
  const [started, setDemarree] = useState(false)
  // Ce que l'atelier vient d'écrire, pour ne pas se réveiller sur son propre écho.
  const ours = useRef('')

  // Un identifiant, un dossier, un draft posé au gabarit — ou la reprise
  // d'un ticket commencé, dont la session isRunning peut-être toujours.
  useEffect(() => {
    let vivant = true
    const openPanel = async (quel: string): Promise<void> => {
      const { text } = await window.atelier.openDraft(quel, type)
      if (!vivant) return
      ours.current = text
      setFichier(text)
      setId(quel)
      const running = await window.atelier.liveTerminals()
      if (vivant && running.includes(quel)) setDemarree(true)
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
            phase: 'capture',
          })
      })
    return () => {
      vivant = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Le file change — parce que Claude l'a écrit — l'écran suit.
  useEffect(() => {
    return window.atelier.onDraftChange((quel, text) => {
      if (quel !== id || text === ours.current) return
      ours.current = text
      setFichier(text)
      setVersionAgent((n) => n + 1)
      setEcrit(true)
      setTimeout(() => setEcrit(false), 1600)
    })
  }, [id])

  const launch = (): void => {
    if (!id || !project) return
    setPanne(null)
    setDemarree(true)
    void persist('capture')
  }

  const persist = (phase: TicketPhase): Promise<void> => {
    if (!id || !project) return Promise.resolve()
    return window.atelier.putTicket({
      id,
      project: project.path,
      slug: project.slug,
      type,
      title: split(file).title,
      phase,
    })
  }

  const { title, body } = split(file)

  const edit = (text: string): void => {
    ours.current = text
    setFichier(text)
    if (id) window.atelier.writeDraft(id, text)
  }

  // Terminer, c'est arrêter la session : le ticket est prêt.
  const finish = (): void => {
    if (!id) return
    void persist('plan').then(() => {
      window.atelier.closeTerminal(id)
      create(id)
    })
  }

  // Quitter n'arrête rien. La session continue, le ticket buffer en rédaction.
  const leave = (): void => {
    void persist(started ? 'capture' : 'capture').then(onClose)
  }

  const m = model(type)

  return (
    <Dialog open onOpenChange={(o) => !o && leave()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[min(760px,88vh)] max-h-none w-[min(1180px,94vw)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <DialogHeader className="shrink-0 gap-3 border-b px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <DialogTitle>Un capture ticket</DialogTitle>
              <DialogDescription>
                Dépose la demande brute à droite. Claude lit le dépôt, te questionne, et remplit le
                ticket à gauche — que tu peux écrire toi-même à tout moment.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={leave}>
                {started ? 'Laisser tourner' : 'Fermer'}
              </Button>
              <Button onClick={finish} disabled={!id || !project || title.trim().length === 0}>
                Le ticket est prêt
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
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
                  <span className="size-2 shrink-0 rounded-full" style={{ background: x.tint }} />
                  {x.name}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <Select
              value={project?.path ?? ''}
              onValueChange={(v) => setProjet(projects.find((p) => p.path === v) ?? null)}
              disabled={started}
            >
              <SelectTrigger size="sm" className="w-[280px] font-mono">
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

            {!started ? (
              <Button size="sm" onClick={launch} disabled={!id || !project}>
                Démarrer la session
              </Button>
            ) : (
              <span className="font-mono text-[11px] text-muted-foreground">
                gabarit {m.name.toLowerCase()} · {project?.slug}
                {session && ` · session ${session.slice(0, 8)}`}
              </span>
            )}
          </div>

          {failure && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          )}
        </DialogHeader>

        <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
          <ResizablePanel defaultSize="52" minSize="30">
            <div className={`flex h-full min-h-0 flex-col ${writing ? 'volet-writing' : ''}`}>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2.5">
                <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                  Le ticket — écrit par vous deux
                  {writing && (
                    <span className="flex items-center gap-1.5 text-primary">
                      <span className="size-1.5 animate-pulse rounded-full bg-primary" />
                      il écrit
                    </span>
                  )}
                </span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={view}
                  onValueChange={(v) => v && setVue(v as 'lu' | 'raw')}
                >
                  <ToggleGroupItem value="lu" className="px-3">
                    <Eye />
                  </ToggleGroupItem>
                  <ToggleGroupItem value="raw" className="px-3">
                    <Code2 />
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              {view === 'lu' ? (
                <ScrollArea className="min-h-0 flex-1">
                  <div className="px-7 py-6">
                    {title.trim() === '' && body.trim() === '' ? (
                      <p className="text-sm text-muted-foreground">{m.hint}</p>
                    ) : (
                      <Issue text={file} edit={edit} agentVersion={agentVersion} />
                    )}
                  </div>
                </ScrollArea>
              ) : (
                <Textarea
                  value={file}
                  onChange={(e) => edit(e.target.value)}
                  spellCheck={false}
                  className="min-h-0 flex-1 resize-none rounded-none border-0 font-mono text-[12px] leading-relaxed focus-visible:ring-0"
                />
              )}
            </div>
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize="48" minSize="25">
            {id && (
              <Terminal
                id={id}
                cwd={project?.path ?? ''}
                slug={project?.slug ?? ''}
                type={type}
                active={started && !!project}
                session={session || undefined}
                onSession={setSession}
              />
            )}
          </ResizablePanel>
        </ResizablePanelGroup>
      </DialogContent>
    </Dialog>
  )
}
