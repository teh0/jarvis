import { cn } from 'cn'
import { Pressable } from '@/components/ui/pressable'
import './window-button.css'

/**
 * One of a window's three controls: in the Jarvis skin a 32 px quiet button with a thin 14 px glyph (−, +, ×) in soft
 * ink, lighter under the pointer, the close one on a faint red fond under the pointer, paler on the window without the
 * focus (window-button.css, `.window-control`). Its meaning is in its label and tooltip too.
 */
export function WindowButton({ role, label, className, ...props }: { role: 'close' | 'minimise' | 'maximise'; label: string } & Omit<React.ComponentProps<'button'>, 'role'>): React.JSX.Element {
  return (
    <Pressable className={cn('window-control grid size-8 shrink-0 place-items-center rounded-md', className)} data-ctl={role} aria-label={label} title={props.title ?? label} {...props}>
      <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        {role === 'close' && <path d="M3.8 3.8 8.2 8.2M8.2 3.8 3.8 8.2" />}
        {role === 'minimise' && <path d="M3.2 6h5.6" />}
        {role === 'maximise' && <path d="M6 3.2v5.6M3.2 6h5.6" />}
      </svg>
    </Pressable>
  )
}

