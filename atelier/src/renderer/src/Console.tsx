import { useEffect, useRef, useState } from 'react'
import { CircleAlert, CornerDownLeft, ImageIcon, Square, X } from 'lucide-react'
import type { Bloc, Evenement } from '../../partage/session'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'

type Ligne = { cle: number } & Evenement

/**
 * La console d'une session. Elle n'imite pas un terminal : elle rend le flux
 * structuré que la session émet, ce qui est plus lisible qu'une TUI et ce qui
 * permettra d'y poser des cartes par-dessus quand une question arrive.
 */
export default function Console({
  id,
  demarree,
  onPanne,
}: {
  id: string
  demarree: boolean
  onPanne?: (motif: string) => void
}): React.JSX.Element {
  const [lignes, setLignes] = useState<Ligne[]>([])
  const [saisie, setSaisie] = useState('')
  const [images, setImages] = useState<{ media: string; donnees: string }[]>([])
  const [occupe, setOccupe] = useState(false)
  const bas = useRef<HTMLDivElement>(null)
  const compteur = useRef(0)

  useEffect(() => {
    return window.atelier.surSession((quel, e) => {
      if (quel !== id) return
      setLignes((l) => [...l, { cle: compteur.current++, ...e }])
      if (e.quoi === 'panne') onPanne?.(e.motif)
      if (e.quoi === 'tour' || e.quoi === 'fin') setOccupe(false)
    })
  }, [id, onPanne])

  useEffect(() => {
    bas.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lignes])

  const envoyer = (): void => {
    const texte = saisie.trim()
    if (!texte && images.length === 0) return
    const blocs: Bloc[] = [
      ...images.map((i) => ({ type: 'image' as const, media: i.media, donnees: i.donnees })),
      ...(texte ? [{ type: 'texte' as const, texte }] : []),
    ]
    window.atelier.envoyerALaSession(id, blocs)
    setLignes((l) => [
      ...l,
      {
        cle: compteur.current++,
        quoi: 'texte',
        texte: `▸ ${texte || `${images.length} image(s)`}`,
      } as Ligne,
    ])
    setSaisie('')
    setImages([])
    setOccupe(true)
  }

  // Une capture collée part telle quelle à la session, sans passer par le disque.
  const coller = (e: React.ClipboardEvent): void => {
    for (const f of Array.from(e.clipboardData.files)) {
      if (!f.type.startsWith('image/')) continue
      e.preventDefault()
      const r = new FileReader()
      r.onload = () =>
        setImages((l) => [
          ...l,
          { media: f.type, donnees: String(r.result).split(',')[1] ?? '' },
        ])
      r.readAsDataURL(f)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-2 p-4 font-mono text-[12px] leading-relaxed">
          {lignes.length === 0 && (
            <p className="text-muted-foreground">
              {demarree ? 'La session démarre…' : 'Choisis un dépôt pour démarrer la session.'}
            </p>
          )}
          {lignes.map((l) => (
            <Ligne key={l.cle} l={l} />
          ))}
          <div ref={bas} />
        </div>
      </ScrollArea>

      <div className="shrink-0 border-t p-3">
        {images.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {images.map((im, i) => (
              <Badge key={i} variant="secondary" className="gap-1.5">
                <ImageIcon />
                {im.media.replace('image/', '')}
                <button
                  type="button"
                  onClick={() => setImages((l) => l.filter((_, j) => j !== i))}
                  aria-label="Retirer"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            onPaste={coller}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                envoyer()
              }
            }}
            disabled={!demarree}
            rows={2}
            placeholder="Colle la demande, une capture, ou réponds — ⌘↵ pour envoyer"
            className="min-h-0 resize-none text-[13px]"
          />
          <Button size="icon" onClick={envoyer} disabled={!demarree || occupe} aria-label="Envoyer">
            {occupe ? <Square /> : <CornerDownLeft />}
          </Button>
        </div>
      </div>
    </div>
  )
}

function Ligne({ l }: { l: Ligne }): React.JSX.Element | null {
  if (l.quoi === 'demarre')
    return (
      <p className="text-muted-foreground">
        session {l.session.slice(0, 8)} · {l.modele} ·{' '}
        <span className={l.source === 'none' ? '' : 'text-destructive'}>
          {l.source === 'none' ? 'abonnement' : `clé : ${l.source}`}
        </span>
      </p>
    )

  if (l.quoi === 'texte')
    return <p className="whitespace-pre-wrap font-sans text-[13px]">{l.texte}</p>

  if (l.quoi === 'reflexion')
    return <p className="whitespace-pre-wrap italic text-muted-foreground">{l.texte}</p>

  if (l.quoi === 'outil') {
    const e = l.entree as Record<string, unknown>
    const quoi = String(e?.file_path ?? e?.pattern ?? e?.path ?? e?.command ?? '')
    return (
      <p className="text-muted-foreground">
        <span className="text-foreground">{l.nom}</span>
        {quoi && ` ${quoi.replace(/^\/Users\/[^/]+/, '~')}`}
      </p>
    )
  }

  if (l.quoi === 'resultat' && l.erreur)
    return <p className="whitespace-pre-wrap text-destructive">{l.sortie.slice(0, 400)}</p>

  if (l.quoi === 'question')
    return (
      <Badge variant="outline" className="w-fit">
        une question arrive
      </Badge>
    )

  if (l.quoi === 'panne')
    return (
      <p className="flex items-start gap-1.5 text-destructive">
        <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
        {l.motif}
      </p>
    )

  if (l.quoi === 'fin') return <p className="text-muted-foreground">— session terminée</p>

  return null
}
