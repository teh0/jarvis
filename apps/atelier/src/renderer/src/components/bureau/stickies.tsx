import { useEffect, useState } from 'react'
import { Rnd } from 'react-rnd'
import { t } from '../../../../shared/i18n'

/**
 * Sticky notes on the desktop (Windows 7's « Pense-bêtes »; langage.md, « Le bureau »): yellow, written in place,
 * moved by their top, sized by their corner, each on its own desktop; empty and closed, they go. Remembered here, on
 * this Mac — a note for you, not for the AI.
 */
export type Sticky = { id: string; x: number; y: number; w: number; h: number; text: string; desk: number }
const KEY = 'jarvis.bureau.stickies'

export function useStickies(): { list: Sticky[]; add: (desk: number, x: number, y: number) => void; patch: (id: string, p: Partial<Sticky>) => void; remove: (id: string) => void } {
  const [list, setList] = useState<Sticky[]>(() => {
    try {
      const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Sticky[]
      return Array.isArray(l) ? l : []
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list))
    } catch {
      /* not remembered */
    }
  }, [list])
  return {
    list,
    add: (desk, x, y) => setList((l) => [...l, { id: `s${Date.now().toString(36)}`, x, y, w: 210, h: 190, text: '', desk }]),
    patch: (id, p) => setList((l) => l.map((s) => (s.id === id ? { ...s, ...p } : s))),
    remove: (id) => setList((l) => l.filter((s) => s.id !== id)),
  }
}

export function StickyNote({ note, onPatch, onRemove }: { note: Sticky; onPatch: (p: Partial<Sticky>) => void; onRemove: () => void }): React.JSX.Element {
  return (
    <Rnd
      bounds="parent"
      position={{ x: note.x, y: note.y }}
      size={{ width: note.w, height: note.h }}
      minWidth={140}
      minHeight={110}
      dragHandleClassName="pense-tete"
      onDragStop={(_e, d) => onPatch({ x: d.x, y: d.y })}
      onResizeStop={(_e, _d, ref, _delta, pos) => onPatch({ w: ref.offsetWidth, h: ref.offsetHeight, x: pos.x, y: pos.y })}
      style={{ zIndex: 6 }}
      className="bureau-postit group pointer-events-auto flex flex-col"
    >
      <div className="pense-tete flex h-5 shrink-0 cursor-move items-center justify-end px-1">
        <button
          type="button"
          onClick={onRemove}
          className="grid size-4 place-items-center text-[12px] text-[var(--bureau-ambre-encre-douce)] opacity-0 transition-opacity group-hover:opacity-100 hover:text-[var(--bureau-postit-encre)]"
          aria-label={t('bureau.stickyRemove')}
          title={t('bureau.stickyRemove')}
        >
          ×
        </button>
      </div>
      <textarea
        autoFocus={note.text === ''}
        value={note.text}
        onChange={(e) => onPatch({ text: e.target.value })}
        placeholder={t('bureau.stickyPlaceholder')}
        className="min-h-0 flex-1 resize-none bg-transparent px-3 pb-3 text-[13px] leading-snug text-[var(--bureau-postit-encre)] outline-none placeholder:text-[var(--bureau-postit-encre-pale)]"
        style={{ fontFamily: "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', var(--bureau-ui)" }}
      />
    </Rnd>
  )
}
