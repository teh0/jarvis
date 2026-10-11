import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ChevronRight, Frame, ImagePlus, Loader2, Paperclip, X } from 'lucide-react'
import { isFigmaLink } from '../../shared/figma'
import { isFigmaAvailable } from './lib/figma'
import { cn } from 'cn'
import { Shortcut } from '@/components/design/misc'
import { TypeIcon } from '@/components/design/type'
import { Segments } from '@/components/design/settings'
import type { Project } from '../../shared/types'
import { TEMPLATES, type TicketType } from '../../shared/templates'
import { t } from '../../shared/i18n'

/**
 * The dialog that makes a ticket: the repo, the type, and the need spelled
 * out. That's all it does.
 *
 * It used to also hold the conversation and the ticket being written — a
 * duplicate of the ticket screen. You phrase it here, you work there:
 * confirming opens the ticket with its cleanup session already started, and
 * the request sent.
 */
export default function NewTicketDialog({
  projects,
  initialProject,
  onClose,
  onCreate,
}: {
  projects: Project[]
  /** the project to start on (« Créer le premier ticket » at the end of the set-up) */
  initialProject?: string
  onClose: () => void
  onCreate: (d: {
    id: string
    type: TicketType
    project: string
  }) => void
}): React.JSX.Element {
  const [type, setType] = useState<TicketType>('feature')
  const [project, setProject] = useState<Project | null>(
    projects.find((p) => p.path === initialProject) ?? projects[0] ?? null,
  )
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  // The request stays ONE text, as before: the title on the first line, the
  // description below. That's what the cleanup reads.
  const request = [title.trim(), description.trim()].filter(Boolean).join('\n\n')
  const [dragOver, setDragOver] = useState(false)
  // Screenshots stay in memory until the ticket exists: we write nothing to
  // disk for a request that may be abandoned.
  const [images, setImages] = useState<{ name: string; data: Uint8Array; preview: string }[]>([])
  const [busy, setBusy] = useState(false)
  // The feature's Figma screen, optional: the Figma tab will open on it and
  // the agent will know which design to follow.
  const [withFigma, setWithFigma] = useState(false)
  const [figma, setFigma] = useState('')
  const figmaValid = figma.trim() === '' || isFigmaLink(figma)

  const attach = async (files: FileList | File[]): Promise<void> => {
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/')) continue
      const data = new Uint8Array(await f.arrayBuffer())
      // The preview is a `data:` URL, not a `blob:`: our CSP allows the former
      // and not the latter, so the image stayed broken and its alt text sprawled
      // in its place. And an object URL must be revoked, which we never did.
      const preview = await new Promise<string>((resolve) => {
        const l = new FileReader()
        l.onload = () => resolve(String(l.result ?? ''))
        l.onerror = () => resolve('')
        l.readAsDataURL(f)
      })
      setImages((l) => [...l, { name: f.name || 'capture.png', data, preview }])
    }
  }

  /**
   * Enough to make a ticket.
   *
   * Not necessarily text: a screenshot is ENOUGH, and it's even the most common
   * case — you paste the bug's screen and have nothing to add. The agent reads it.
   * Typing a sentence to unlock the button was a formality, so a sentence
   * written for nothing.
   */
  const canCreate =
    project !== null && (request.trim() !== '' || images.length > 0) && figmaValid

  const create = (): void => {
    if (!canCreate || busy) return
    setBusy(true)
    void window.atelier.newDraftId().then(async (id) => {
      await window.atelier.putTicket({
        id,
        project: project.path,
        slug: project.slug,
        type,
        title: '',
        phase: 'raw',
      })
      if (figma.trim() !== '' && isFigmaAvailable()) await window.atelier.linkTicketFigma(id, figma.trim())
      // Screenshots are written to the ticket's folder, and the request carries
      // their PATHS: an agent doesn't receive attachments, it opens a file with
      // Read. The folder is already accessible to it.
      const paths: string[] = []
      for (const img of images) paths.push(await window.atelier.attachImage(id, img.name, img.data))
      const stated = request.trim() === '' ? 'Pas de texte : tout est dans les images.' : request
      const text =
        paths.length > 0
          ? `${stated}\n\nImages jointes. LIS-LES avec Read — elles font partie de la demande, et ce qu'elles montrent doit se retrouver dans le ticket. Puis pose-les en pièces jointes, à ces adresses exactes :\n${paths
              .map((c) => `- ${c}`)
              .join('\n')}`
          : stated
      // The request is stored on the ticket: the cleanup session starts with it,
      // within a second.
      await window.atelier.setRequest(id, text)
      // Yours if there is one; otherwise the request's first line stands in as
      // the title on the board until the agent writes one. A card without a
      // title can't be recognized on the board.
      const provisionalTitle = request.trim().split('\n')[0].slice(0, 90) || 'Capture à mettre au propre'
      await window.atelier.touchTicket(id, provisionalTitle, 0, 0)
      // We WAIT for the worktree and the session to exist before opening the
      // ticket. Without this both started at once: the screen reopened the
      // terminal the background task had just created, and the kickoff was
      // typed twice.
      try {
        await window.atelier.startCleanup(id)
      } finally {
        // Even if the setup fails, the ticket EXISTS: leaving the dialog open on
        // an already created ticket invites creating it twice.
        setBusy(false)
        onCreate({ id, type, project: project.path })
      }
    })
  }

  const handleShortcuts = (e: React.KeyboardEvent): void => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      create()
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      {/* Like Linear's "New issue": the context as chips, a title, a
          description, and the button with its shortcut. No instructions: a
          dialog opened ten times a day is only read once. */}
      <DialogContent
        showCloseButton={false}
        onKeyDown={handleShortcuts}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDragOver(true)
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragOver(false)
        }}
        onDrop={(e) => {
          setDragOver(false)
          if (e.dataTransfer.files.length === 0) return
          e.preventDefault()
          void attach(e.dataTransfer.files)
        }}
        onPaste={(e) => {
          if (e.clipboardData.files.length > 0) void attach(e.clipboardData.files)
        }}
        className={cn(
          'top-[14%] w-[min(640px,92vw)] translate-y-0 gap-0 p-0 sm:max-w-[640px]',
          dragOver && 'ring-2 ring-ring/50',
        )}
      >
        <DialogTitle className="sr-only">{t('tickets.newTicket')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('newTicketDialog.description')}
        </DialogDescription>

        <div className="flex h-11 items-center gap-1.5 px-4">
          <Select
            value={project?.path ?? ''}
            onValueChange={(v) => setProject(projects.find((p) => p.path === v) ?? null)}
          >
            <SelectTrigger
              size="sm"
              className="h-6 gap-1.5 border-input px-2 font-mono text-note shadow-none py-0 data-[size=sm]:h-6 [&_svg]:size-3"
              aria-label={t('newTicketDialog.project')}
            >
              <SelectValue placeholder={t('newTicketDialog.project')} />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.path} value={p.path} className="font-mono text-note">
                  {p.slug}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ChevronRight className="size-3 text-trait" aria-hidden />
          <span className="text-note text-muted-foreground">{t('tickets.newTicket')}</span>
          <span className="flex-1" />
          <Segments
            label={t('newTicketDialog.type')}
            value={type}
            options={TEMPLATES.map((x) => ({ id: x.id, name: x.name, icon: <TypeIcon type={x.id} className="size-3" /> }))}
            onChoose={setType}
          />
        </div>

        <div className="flex flex-col gap-1 px-4 pb-3">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('newTicketDialog.titlePlaceholder')}
            aria-label={t('newTicketDialog.titleLabel')}
            className="h-8 w-full bg-transparent text-page font-medium outline-none placeholder:text-muted-foreground"
          />
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('newTicketDialog.descriptionPlaceholder')}
            aria-label={t('newTicketDialog.descriptionLabel')}
            className="field-sizing-content max-h-[40vh] min-h-[96px] w-full resize-none bg-transparent text-ui outline-none placeholder:text-muted-foreground"
          />

          {images.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {images.map((img, i) => (
                <div key={i} className="group/img relative">
                  <div
                    title={img.name}
                    className="flex size-14 items-center justify-center overflow-hidden rounded-md border bg-muted"
                  >
                    {img.preview ? (
                      <img src={img.preview} alt="" className="size-full object-cover" />
                    ) : (
                      <ImagePlus className="size-4 text-trait" />
                    )}
                  </div>
                  <button
                    onClick={() => setImages((l) => l.filter((_, k) => k !== i))}
                    title={t('newTicketDialog.removeCapture')}
                    aria-label={t('newTicketDialog.removeCapture')}
                    className="absolute -right-1.5 -top-1.5 rounded-full border bg-background p-0.5 opacity-0 transition-opacity group-hover/img:opacity-100 focus-visible:opacity-100"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {withFigma && (
          <div className="flex items-center gap-2 border-t px-4 py-2">
            <Frame className="size-3.5 shrink-0 text-trait" aria-hidden />
            <input
              autoFocus
              value={figma}
              onChange={(e) => setFigma(e.target.value)}
              placeholder={t('newTicketDialog.figmaPlaceholder')}
              aria-label={t('newTicketDialog.figmaLabel')}
              aria-invalid={!figmaValid || undefined}
              className="h-7 min-w-0 flex-1 bg-transparent font-mono text-note outline-none placeholder:font-sans placeholder:text-muted-foreground aria-invalid:text-etat-danger-texte"
            />
          </div>
        )}

        <div className="flex h-12 items-center gap-2 border-t px-3">
          <label
            className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-note text-muted-foreground hover:bg-accent hover:text-foreground"
            title={t('newTicketDialog.attachHint')}
          >
            <Paperclip className="size-3.5" />
            {images.length > 0 ? t('newTicketDialog.captures', { count: images.length }) : t('newTicketDialog.attach')}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && void attach(e.target.files)}
            />
          </label>
          {isFigmaAvailable() && !withFigma && (
            <button
              type="button"
              onClick={() => setWithFigma(true)}
              title={t('newTicketDialog.figmaHint')}
              className="flex h-7 items-center gap-1.5 rounded-md px-2 text-note text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Frame className="size-3.5" />
              {t('newTicketDialog.figma')}
            </button>
          )}
          <span className="flex-1" />
          {/* Setting up the worktree takes several seconds: without showing it,
              the click seemed to do nothing. */}
          <Button size="sm" className="h-7 gap-2 text-ui" disabled={!canCreate || busy} onClick={create}>
            {busy && <Loader2 className="animate-spin" />}
            {busy ? t('newTicketDialog.preparing') : t('newTicketDialog.create')}
            {!busy && <Shortcut keys="⌘↵" />}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
