import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Loader2, SquareArrowOutUpRight } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { lienIntegre, visUneFrame, type ChoixFigma } from '../../shared/outils'

/**
 * La maquette, dans un onglet du ticket : le lecteur intégrable de Figma, dans
 * une `<webview>` comme un aperçu (son propre processus, sans notre preload).
 * L'écran du ticket d'abord, sinon le premier fichier du projet ; le menu de la
 * barre passe aux autres. Le stockage est partagé entre tickets : on ne se
 * reconnecte pas à Figma à chaque ticket.
 */
export default function FigmaVue({ choix }: { choix: ChoixFigma[] }): React.JSX.Element {
  const [cle, setCle] = useState(choix[0]?.cle ?? '')
  // Le lien du ticket peut arriver après l'ouverture de l'onglet : on suit le
  // premier choix tant qu'on n'en a pas fait un à la main.
  const aLaMain = useRef(false)
  useEffect(() => {
    if (!aLaMain.current || !choix.some((c) => c.cle === cle)) setCle(choix[0]?.cle ?? '')
  }, [choix, cle])
  const courant = choix.find((c) => c.cle === cle) ?? choix[0]
  const [charge, setCharge] = useState(true)
  const vue = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const v = vue.current
    if (!v) return
    const debut = (): void => setCharge(true)
    const fin = (): void => setCharge(false)
    v.addEventListener('did-start-loading', debut)
    v.addEventListener('did-stop-loading', fin)
    return () => {
      v.removeEventListener('did-start-loading', debut)
      v.removeEventListener('did-stop-loading', fin)
    }
  }, [courant?.lien])

  if (!courant)
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="max-w-[60ch] text-center text-ui text-muted-foreground">
          Aucune maquette : lie un fichier au projet (Réglages › Projet › Figma) ou un écran au ticket.
        </p>
      </div>
    )

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b px-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={choix.length < 2}
            className="flex h-7 min-w-0 items-center gap-1.5 rounded-md px-2 text-ui outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 disabled:hover:bg-transparent"
            title={choix.length < 2 ? courant.lien : 'Choisir une autre maquette'}
          >
            <span className="truncate font-medium">{courant.nom}</span>
            <span className="shrink-0 text-note text-muted-foreground">
              {courant.source === 'ticket' ? 'ticket' : 'projet'}
              {visUneFrame(courant.lien) ? ' · un écran' : ''}
            </span>
            {choix.length > 1 && <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            {choix.some((c) => c.source === 'ticket') && (
              <>
                <DropdownMenuLabel className="text-note font-normal text-muted-foreground">Ce ticket</DropdownMenuLabel>
                {choix
                  .filter((c) => c.source === 'ticket')
                  .map((c) => (
                    <Item key={c.cle} c={c} actif={c.cle === courant.cle} choisir={() => ((aLaMain.current = true), setCle(c.cle))} />
                  ))}
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel className="text-note font-normal text-muted-foreground">Le projet</DropdownMenuLabel>
            {choix
              .filter((c) => c.source === 'projet')
              .map((c) => (
                <Item key={c.cle} c={c} actif={c.cle === courant.cle} choisir={() => ((aLaMain.current = true), setCle(c.cle))} />
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="flex-1" />
        {charge && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-label="Chargement" />}
        <button
          onClick={() => window.open(courant.lien, '_blank')}
          title="Ouvrir dans Figma"
          aria-label="Ouvrir dans Figma"
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <SquareArrowOutUpRight className="size-3.5" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1 bg-muted">
        <webview
          key={courant.lien}
          ref={vue as unknown as React.Ref<HTMLWebViewElement>}
          src={lienIntegre(courant.lien)}
          {...({ partition: 'persist:figma' } as Record<string, string>)}
          className="size-full"
        />
      </div>
    </div>
  )
}

function Item({ c, actif, choisir }: { c: ChoixFigma; actif: boolean; choisir: () => void }): React.JSX.Element {
  return (
    <DropdownMenuItem onSelect={choisir} className="flex items-center gap-2">
      <span className="min-w-0 flex-1 truncate">{c.nom}</span>
      {visUneFrame(c.lien) && <span className="shrink-0 text-note text-muted-foreground">un écran</span>}
      {actif && <Check className="size-3.5 shrink-0" />}
    </DropdownMenuItem>
  )
}
