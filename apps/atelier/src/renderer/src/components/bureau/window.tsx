import { useRef } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { LOGO } from './missionPicture'

export type WindowPlace = { x: number; y: number; w: number; h: number }

/** Jarvis's mark at title-bar size: the glider's five cells, glossy green. */
export function TitleMark({ light = false }: { light?: boolean }): React.JSX.Element {
  return (
    <span className="grid shrink-0 grid-cols-3 gap-px" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn(
            'size-1 rounded-[1px]',
            LOGO.some(([r, c]) => r * 3 + c === i) ? (light ? 'bg-white' : 'bg-[linear-gradient(#5fbf4a,#2d8a1f)]') : 'bg-transparent',
          )}
        />
      ))}
    </span>
  )
}

/**
 * A desktop window (langage.md, « Le bureau »): its frame and title bar, moved by the bar, reduced into the taskbar,
 * maximised to the whole desktop for serious work (rule 6), closed. Its place is the desktop's to keep; the window
 * reports where it is dragged to. Every button does what it says (rule 1).
 */
export function DesktopWindow({
  title,
  place,
  z,
  active,
  maximised,
  onFocus,
  onMove,
  onMinimise,
  onMaximise,
  onClose,
  children,
}: {
  title: string
  place: WindowPlace
  z: number
  active: boolean
  maximised: boolean
  onFocus: () => void
  onMove: (x: number, y: number) => void
  onMinimise: () => void
  onMaximise: () => void
  onClose: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const drag = useRef<{ dx: number; dy: number } | null>(null)
  return (
    <section
      className={cn('bureau-fenetre absolute flex flex-col overflow-hidden', maximised && 'rounded-none')}
      style={maximised ? { inset: 0, zIndex: z } : { left: place.x, top: place.y, width: place.w, height: place.h, zIndex: z }}
      data-inactive={active ? undefined : ''}
      onPointerDown={onFocus}
      aria-label={title}
    >
      <div
        className="bureau-titre flex h-7 shrink-0 cursor-default items-center gap-2 pr-1.5 pl-2.5 select-none"
        onDoubleClick={onMaximise}
        onPointerDown={(e) => {
          if (maximised || (e.target as HTMLElement).closest('button')) return
          drag.current = { dx: e.clientX - place.x, dy: e.clientY - place.y }
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (d) onMove(Math.max(-place.w + 120, e.clientX - d.dx), Math.max(0, e.clientY - d.dy))
        }}
        onPointerUp={() => (drag.current = null)}
      >
        <TitleMark />
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{title}</span>
        <span className="flex gap-0.5">
          <button type="button" className="bureau-ctl grid h-[18px] w-6 place-items-center text-[10px]" onClick={onMinimise} aria-label={t('bureau.minimise')}>
            –
          </button>
          <button type="button" className="bureau-ctl grid h-[18px] w-6 place-items-center text-[10px]" onClick={onMaximise} aria-label={maximised ? t('bureau.restore') : t('bureau.maximise')}>
            {maximised ? '❐' : '□'}
          </button>
          <button type="button" className="bureau-ctl bureau-ctl-fermer grid h-[18px] w-6 place-items-center text-[11px]" onClick={onClose} aria-label={t('bureau.close')}>
            ×
          </button>
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)]">{children}</div>
    </section>
  )
}
