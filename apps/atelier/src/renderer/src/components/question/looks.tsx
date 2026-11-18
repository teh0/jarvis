// How a question's choices show, one per look (questionForms.mjs).
import { useEffect, useState } from 'react'
import type { Look } from '../../../../shared/questionForms.mjs'
import { QUESTION_PREVIEWS } from '../../../../shared/questionPreviews.mjs'
import { t } from '../../../../shared/i18n'
import type { AskQuestion } from '@/components/question/ask'
import StackLogo, { hasLogo } from '@/components/project/stackLogo'
import { Prose } from '@/components/content/prose'
import { Button } from '@/components/ui/button'
import { ChevronRight } from '@/components/ui/icons'
import { TreePreview } from '@/components/question/tree'
import { PhonePreview } from '@/components/question/phone'

type Option = AskQuestion['options'][number]

/**
 * Each look, what it adds to the rows of words every choice has: `art` before an option's name, `hover` floating
 * beside an option under the pointer (Theo, 2026-11-03: « au hover du choix, pour gagner de la place »), `below`
 * under the list for the option lit (pointed, or chosen). Adding a look is adding its line here, its
 * line in LOOKS and its example in the kit; `forms.test.ts` checks all three.
 */
export const OPTION_LOOKS: Record<Look, { art?: (o: Option) => React.ReactNode; hover?: (o: Option) => React.ReactNode; below?: (o: Option | undefined) => React.ReactNode }> = {
  text: {},
  logo: { art: Logos },
  preview: {
    hover: (o) => {
      const entry = o.preview ? QUESTION_PREVIEWS[o.preview] : undefined
      if (!entry || !o.preview) return null
      return Array.isArray(entry) ? <PhonePreview name={o.preview} className="w-40" /> : <TreePreview lines={entry.tree} className="min-w-56" />
    },
    below: (o) => (o?.guide ? <GuideReader key={o.guide} path={o.guide} /> : null),
  },
  // Its own pictures, from the project: the choices laid out as cards side by side (visuals.tsx), not rows.
  visual: {},
}

/** « Read the guide »: the guide behind the option lit, unfolded in the card, the conversation never left. */
function GuideReader({ path }: { path: string }): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    if (open && text === null) void window.atelier.skillFile(path).then((x) => setText(x ?? ''))
  }, [open, path, text])
  return (
    <div className="flex flex-col gap-2">
      <Button variant="quiet" size="xs" type="button" onClick={() => setOpen((x) => !x)} className="w-fit px-2 text-subtle has-[>svg]:px-2">
        <ChevronRight className={open ? 'size-3.5 rotate-90' : 'size-3.5'} />
        {t(open ? 'questionCard.hideGuide' : 'questionCard.readGuide')}
      </Button>
      {open && text && (
        <div className="max-h-96 overflow-y-auto rounded-control border border-subtle bg-base-lower p-4">
          <Prose text={text} />
        </div>
      )}
    </div>
  )
}

/** A technology's logos, up to three, overlapping. */
function Logos(o: Option): React.ReactNode {
  const stacks = (o.stacks ?? []).filter(hasLogo)
  if (stacks.length === 0) return null
  return (
    <span className="flex shrink-0 items-center -space-x-1">
      {stacks.slice(0, 3).map((st) => (
        <span key={st} className="grid size-7 place-items-center rounded-control border border-muted bg-input">
          <StackLogo stack={st} size={16} />
        </span>
      ))}
    </span>
  )
}
