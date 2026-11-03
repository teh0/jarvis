// How a question's choices show, one per look (questionForms.mjs).
import type { Look } from '../../../../shared/questionForms.mjs'
import type { AskQuestion } from '@/components/question/ask'
import StackLogo, { hasLogo } from '@/components/project/stackLogo'
import { PhonePreview } from '@/components/question/phone'

type Option = AskQuestion['options'][number]

/**
 * Each look, what it adds to the rows of words every choice has: `art` before an option's name, `aside` beside the
 * whole list, for the option lit (pointed, or chosen). Adding a look is adding its line here, its line in LOOKS and
 * its example in the kit; `questionForms.test.ts` checks all three.
 */
export const OPTION_LOOKS: Record<Look, { art?: (o: Option) => React.ReactNode; aside?: (o: Option | undefined) => React.ReactNode }> = {
  text: {},
  logo: { art: Logos },
  preview: { aside: (o) => (o?.preview ? <PhonePreview key={o.preview} name={o.preview} className="w-40 shrink-0" /> : null) },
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
