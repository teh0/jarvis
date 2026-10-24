import { useEffect, useState } from 'react'
import { cn } from 'cn'

type LoadedIcon = { source: 'image' | 'repo'; url: string } | null

/**
 * Icons already read, by project. A page shows dozens of them (one per card):
 * the repo is read only once, and everyone is notified when the image changes.
 */
const loaded = new Map<string, Promise<LoadedIcon>>()
const subscribers = new Set<() => void>()

function readIcon(project: string): Promise<LoadedIcon> {
  let p = loaded.get(project)
  if (!p) {
    // An atelier started before this function doesn't have the call yet: the initial is enough.
    p = window.atelier.projectIcon
      ? window.atelier.projectIcon(project).catch(() => null)
      : Promise.resolve(null)
    loaded.set(project, p)
  }
  return p
}

/** Call after setting or removing an image: every icon reads itself again. */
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
 * A project's icon: the chosen image, else the app icon found in the repo, else its initial on a folder's yellow,
 * glossy, as the desktop's folders (langage.md, « Le bureau »). The name is the tooltip.
 */
export function ProjectIcon({
  project,
  name,
  size = 16,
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
        className={cn('shrink-0 rounded-[var(--bureau-r-icone-projet)] object-cover shadow-[var(--bureau-ombre-image)]', className)}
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
        'inline-flex shrink-0 items-center justify-center rounded-[var(--bureau-r-icone-projet)] bg-[image:var(--bureau-lettre-projet)] font-bold uppercase leading-none text-[var(--bureau-lettre-projet-encre)] shadow-[var(--bureau-lettre-projet-ombre)]',
        className,
      )}
    >
      {name.trim().charAt(0) || '?'}
    </span>
  )
}
