import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import { Plus } from '@/components/design/icons'
import { Input } from '@/components/ui/input'

const LINE =
  'border-b border-foreground/15 py-2 placeholder:text-muted-foreground/70 focus-visible:border-b focus-visible:border-foreground/50'

/** A Figma link says its file's name, in its address. */
const nameOf = (url: string): string => {
  const named = url.match(/figma\.com\/(?:design|file|proto)\/[^/]+\/([^/?#]+)/)?.[1]
  try {
    return named ? decodeURIComponent(named).replace(/-/g, ' ') : ''
  } catch {
    return ''
  }
}

/**
 * An answer as one reads it back: links given by LinkField (« name : link » lines) said by their
 * names, a bare link by its site — not a wall of addresses. Any other answer as it is.
 */
export function readable(answer: string): string {
  const lines = answer.split('\n').map((l) => l.trim()).filter(Boolean)
  if (!lines.some((l) => /https?:\/\//.test(l))) return answer
  return lines
    .map((l) => {
      const named = l.match(/^(.+?)\s*:\s*(https?:\/\/\S+)$/)
      if (named) return named[1]
      const bare = l.match(/^https?:\/\/([^/\s]+)/)
      return bare ? bare[1].replace(/^www\./, '') : l
    })
    .join(' · ')
}

/**
 * The answer to a question that asks for a link, the same wherever a question shows (Theo,
 * 2026-10-16: « pouvoir ajouter plusieurs liens avec des noms », then « qu'on veille à une
 * uniformisation »): several links, each with its name — the dashboard's mockup, the app's —, a
 * Figma link naming itself after its file unless a name was typed. The answer, one « name : link »
 * line each; to empty it, the question remounts it (its `key`).
 */
export default function LinkField({
  placeholder,
  onChange,
  onEnter,
  large = false,
}: {
  placeholder: string
  onChange: (answer: string) => void
  /** ↵ in a link: the answer goes, when the question wants it so */
  onEnter?: () => void
  /** the question up front (the setup's interview): its lines larger */
  large?: boolean
}): React.JSX.Element {
  const [links, setLinks] = useState([{ name: '', url: '' }])
  const change = (next: { name: string; url: string }[]): void => {
    setLinks(next)
    onChange(
      next
        .filter((l) => l.url.trim())
        .map((l) => (l.name.trim() ? `${l.name.trim()} : ${l.url.trim()}` : l.url.trim()))
        .join('\n'),
    )
  }
  const set = (k: number, patch: { name?: string; url?: string }): void => change(links.map((x, i) => (i === k ? { ...x, ...patch } : x)))

  return (
    <div className="flex flex-col gap-1">
      {links.map((l, k) => (
        <div key={k} className="flex items-end gap-4">
          <Input
            value={l.name}
            onChange={(e) => set(k, { name: e.target.value })}
            placeholder={t('questionDialog.linkName')}
            variant="bare"
            className={cn(LINE, 'w-[190px] shrink-0', large ? 'text-[16px]' : 'text-body')}
          />
          <Input
            value={l.url}
            autoFocus={k === links.length - 1}
            onChange={(e) => {
              const url = e.target.value
              set(k, { url, ...(!l.name.trim() && nameOf(url) ? { name: nameOf(url) } : {}) })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onEnter && l.url.trim()) {
                e.preventDefault()
                onEnter()
              }
            }}
            placeholder={placeholder}
            variant="bare"
            className={cn(LINE, 'h-auto min-w-0 flex-1', large ? 'text-[18px]' : 'text-reading')}
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() => change([...links, { name: '', url: '' }])}
        className="mt-2 flex items-center gap-1.5 self-start text-body text-muted-foreground hover:text-foreground"
      >
        <Plus className="size-3.5" />
        {t('questionDialog.addLink')}
      </button>
    </div>
  )
}
