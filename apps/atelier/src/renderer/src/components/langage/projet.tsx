import { useEffect, useState } from 'react'
import { cn } from 'cn'

type Icone = { source: 'image' | 'depot'; url: string } | null

/**
 * Les icônes déjà lues, par projet. Une page en affiche des dizaines (une par
 * carte) : on ne relit le dépôt qu'une fois, et on prévient tout le monde
 * quand l'image change.
 */
const lues = new Map<string, Promise<Icone>>()
const abonnes = new Set<() => void>()

function lire(projet: string): Promise<Icone> {
  let p = lues.get(projet)
  if (!p) {
    // Un atelier lancé avant cette fonction n'a pas encore l'appel : l'initiale suffit.
    p = window.atelier.iconeProjet
      ? window.atelier.iconeProjet(projet).catch(() => null)
      : Promise.resolve(null)
    lues.set(projet, p)
  }
  return p
}

/** À appeler après avoir posé ou retiré une image : chaque icône se relit. */
export function iconeChangee(projet: string): void {
  lues.delete(projet)
  for (const f of abonnes) f()
}

export function useIconeProjet(projet: string): Icone {
  const [icone, setIcone] = useState<Icone>(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const f = (): void => setVersion((v) => v + 1)
    abonnes.add(f)
    return () => {
      abonnes.delete(f)
    }
  }, [])
  useEffect(() => {
    let vivant = true
    void lire(projet).then((i) => vivant && setIcone(i))
    return () => {
      vivant = false
    }
  }, [projet, version])
  return icone
}

/**
 * L'icône d'un projet : l'image choisie, sinon l'icône de l'app trouvée dans le
 * dépôt, sinon son initiale sur un carré neutre. Rayon de 4 px (les puces), sans
 * couleur ajoutée : c'est une identité, pas un état. Le nom est en info-bulle.
 */
export function IconeProjet({
  projet,
  nom,
  taille = 16,
  className,
}: {
  projet: string
  nom: string
  taille?: number
  className?: string
}): React.JSX.Element {
  const icone = useIconeProjet(projet)
  const style = { width: taille, height: taille }
  if (icone)
    return (
      <img
        src={icone.url}
        alt={nom}
        title={nom}
        style={style}
        className={cn('shrink-0 rounded-[4px] object-cover', className)}
        draggable={false}
      />
    )
  return (
    <span
      role="img"
      aria-label={nom}
      title={nom}
      style={{ ...style, fontSize: Math.max(9, Math.round(taille * 0.55)) }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[4px] bg-muted font-medium uppercase leading-none text-muted-foreground',
        className,
      )}
    >
      {nom.trim().charAt(0) || '?'}
    </span>
  )
}
