import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { Check, Monitor, RefreshCw, TriangleAlert } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu'

/**
 * Une fenêtre du Mac, filmée, dans un onglet de l'atelier.
 *
 * Elle existe pour le simulateur iOS et l'émulateur Android : une session qui
 * lance l'app n'a aucun moyen de nous la montrer, et on finit par chercher la
 * fenêtre derrière l'atelier pendant que l'agent travaille.
 *
 * C'est ainsi que Claude Desktop s'y prend, vérifié dans son paquet : son module
 * natif filme une fenêtre avec ScreenCaptureKit, et son panneau s'ouvre quand
 * l'agent lance un `simctl`. Il ne pilote pas le simulateur, il le REGARDE. Nous
 * faisons la même chose avec `desktopCapturer`, qui est dans Electron et ne
 * demande aucun code natif.
 *
 * Conséquence, et elle est heureuse : rien ici n'est spécifique à iOS. La même
 * mécanique filme l'émulateur Android, un navigateur externe, ou l'app Xcode.
 */
export default function Ecran({
  /** La fenêtre retenue pour ce ticket, pour y revenir sans la rechoisir. */
  choix,
  surChoix,
}: {
  choix: string
  surChoix: (id: string) => void
}): React.JSX.Element {
  const video = useRef<HTMLVideoElement>(null)
  const flux = useRef<MediaStream | null>(null)
  const [fenetres, setFenetres] = useState<{ id: string; nom: string; appareil: boolean }[]>([])
  const [refuse, setRefuse] = useState(false)
  const [panne, setPanne] = useState('')

  /* La liste se rafraîchit : une fenêtre de simulateur naît et meurt pendant
     qu'on travaille, et celle qu'on filmait peut disparaître sous nos yeux. */
  useEffect(() => {
    let vif = true
    const lire = (): void => {
      void window.atelier.sourcesEcran().then((r) => {
        if (!vif) return
        setRefuse(r.refuse)
        setFenetres(r.fenetres)
      })
    }
    lire()
    const t = setInterval(lire, 3000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [])

  // Celle qu'on filme : le choix retenu s'il est toujours là, sinon le premier
  // appareil qu'on voit. Sans ça, redémarrer un simulateur laissait un écran
  // noir avec un identifiant de fenêtre qui n'existait plus.
  const vivante = fenetres.some((f) => f.id === choix)
  const cible = vivante ? choix : (fenetres.find((f) => f.appareil)?.id ?? '')

  useEffect(() => {
    const couper = (): void => {
      flux.current?.getTracks().forEach((t) => t.stop())
      flux.current = null
    }
    couper()
    if (cible === '') return
    let vif = true
    setPanne('')
    void navigator.mediaDevices
      .getUserMedia({
        audio: false,
        // La forme imposée par Electron pour filmer une fenêtre précise. Elle
        // n'est pas dans les types du DOM, d'où l'élargissement.
        video: {
          mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: cible },
        } as unknown as MediaTrackConstraints,
      })
      .then((s) => {
        if (!vif) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        flux.current = s
        if (video.current) video.current.srcObject = s
      })
      .catch((e: Error) => {
        if (vif) setPanne(e.message)
      })
    return () => {
      vif = false
      couper()
    }
  }, [cible])

  const nomDe = (id: string): string => fenetres.find((f) => f.id === id)?.nom ?? ''
  const appareils = fenetres.filter((f) => f.appareil)
  const autres = fenetres.filter((f) => !f.appareil)

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b px-3 py-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1 text-[12px] outline-none transition-colors hover:bg-accent data-[state=open]:bg-accent">
            <Monitor className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 truncate">
              {cible ? nomDe(cible) : 'Aucune fenêtre'}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-80 w-80 overflow-y-auto">
            {appareils.length > 0 && (
              <>
                <DropdownMenuLabel className="text-[11px] font-normal uppercase tracking-wide text-muted-foreground">
                  Appareils
                </DropdownMenuLabel>
                {appareils.map((f) => (
                  <DropdownMenuItem
                    key={f.id}
                    onSelect={() => surChoix(f.id)}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="min-w-0 truncate">{f.nom}</span>
                    {cible === f.id && <Check className="size-3.5 shrink-0" />}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
              </>
            )}
            {/* Toutes les autres fenêtres restent choisissables : la mécanique
                n'est pas réservée aux simulateurs, et notre reconnaissance par
                le titre se trompe forcément de temps en temps. */}
            <DropdownMenuLabel className="text-[11px] font-normal uppercase tracking-wide text-muted-foreground">
              Autres fenêtres
            </DropdownMenuLabel>
            {autres.map((f) => (
              <DropdownMenuItem
                key={f.id}
                onSelect={() => surChoix(f.id)}
                className="flex items-center justify-between gap-3"
              >
                <span className="min-w-0 truncate">{f.nom}</span>
                {cible === f.id && <Check className="size-3.5 shrink-0" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="flex-1" />
        <span className="text-[11px] text-muted-foreground/60">
          {fenetres.length} fenêtre{fenetres.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-neutral-950 p-3">
        {refuse ? (
          <Aide
            titre="macOS refuse l'enregistrement de l'écran."
            dit="Réglages Système → Confidentialité et sécurité → Enregistrement de l'écran, et coche l'atelier. Il faudra le relancer ensuite."
          />
        ) : panne !== '' ? (
          <Aide titre="La fenêtre n'a pas pu être filmée." dit={panne} />
        ) : cible === '' ? (
          <Aide
            titre="Aucun appareil à l'écran."
            dit="Lance le simulateur ou l'émulateur — l'image apparaîtra ici toute seule. Tu peux aussi choisir n'importe quelle autre fenêtre dans la liste."
          />
        ) : (
          <video
            ref={video}
            autoPlay
            muted
            playsInline
            className={cn('max-h-full max-w-full object-contain')}
          />
        )}
      </div>
    </div>
  )
}

function Aide({ titre, dit }: { titre: string; dit: string }): React.JSX.Element {
  return (
    <div className="flex max-w-[46ch] flex-col items-center gap-2 text-center">
      <TriangleAlert className="size-5 text-muted-foreground/40" />
      <p className="text-[13px] text-neutral-300">{titre}</p>
      <p className="text-[12px] leading-relaxed text-neutral-500">{dit}</p>
      <RefreshCw className="mt-1 size-3 animate-spin text-neutral-700" />
    </div>
  )
}
