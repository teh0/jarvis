import { useEffect, useState } from 'react'
import { cn } from 'cn'

type LoadedIcon = { source: 'image' | 'depot'; url: string } | null

/**
 * Les icônes déjà lues, par projet. Une page en affiche des dizaines (une par
 * carte) : on ne relit le dépôt qu'une fois, et on prévient tout le monde
 * quand l'image change.
 */
const loaded = new Map<string, Promise<LoadedIcon>>()
const subscribers = new Set<() => void>()

function readIcon(project: string): Promise<LoadedIcon> {
  let p = loaded.get(project)
  if (!p) {
    // Un atelier lancé avant cette fonction n'a pas encore l'appel : l'initiale suffit.
    p = window.atelier.projectIcon
      ? window.atelier.projectIcon(project).catch(() => null)
      : Promise.resolve(null)
    loaded.set(project, p)
  }
  return p
}

/** À appeler après avoir posé ou retiré une image : chaque icône se relit. */
export function notifyIconChanged(project: string): void {
  loaded.delete(project)
  for (const f of subscribers) f()
}

export function useProjectIcon(project: string): LoadedIcon {
  const [icon, setIcon] = useState<LoadedIcon>(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const f = (): void => setVersion((v) => v + 1)
    subscribers.add(f)
    return () => {
      subscribers.delete(f)
    }
  }, [])
  useEffect(() => {
    let alive = true
    void readIcon(project).then((i) => alive && setIcon(i))
    return () => {
      alive = false
    }
  }, [project, version])
  return icon
}

/**
 * L'icône d'un projet : l'image choisie, sinon l'icône de l'app trouvée dans le
 * dépôt, sinon son initiale sur un carré neutre. Rayon de 4 px (les puces), sans
 * couleur ajoutée : c'est une identité, pas un état. Le nom est en info-bulle.
 */
export function ProjectIcon({
  project: project,
  name: name,
  size: size = 16,
  className,
}: {
  project: string
  name: string
  size?: number
  className?: string
}): React.JSX.Element {
  const icon = useProjectIcon(project)
  const style = { width: size, height: size }
  if (icon)
    return (
      <img
        src={icon.url}
        alt={name}
        title={name}
        style={style}
        className={cn('shrink-0 rounded-[4px] object-cover', className)}
        draggable={false}
      />
    )
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      style={{ ...style, fontSize: Math.max(9, Math.round(size * 0.55)) }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[4px] bg-muted font-medium uppercase leading-none text-muted-foreground',
        className,
      )}
    >
      {name.trim().charAt(0) || '?'}
    </span>
  )
}
