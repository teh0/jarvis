// The kit's questions: one of each answer form and look, as a conversation draws them.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { lookOf } from '../../../../shared/questionForms.mjs'
import type { AskQuestion } from '@/components/question/ask'
import { QuestionView } from '@/components/question/view'
import { QuestionWhere } from '@/components/question/visuals'
import examples from './examples.json'

/** Every example of `examples.json`, in its card: what each form and look gives, side by side. */
export const QUESTION_EXAMPLES = examples as AskQuestion[]

/**
 * The examples in their cards; a question with pictures, or showing what it asks about, across the whole width, its
 * pictures read in the first project Jarvis knows (where a missing one shows as missing).
 */
export function KitQuestions(): React.JSX.Element {
  const [project, setProject] = useState('')
  useEffect(() => void window.atelier.projects().then((list) => setProject(list[0]?.path ?? '')).catch(() => undefined), [])
  return (
    <QuestionWhere.Provider value={project ? { project, cwd: project } : null}>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {QUESTION_EXAMPLES.map((q) => (
          <div key={q.header} data-kit-question={q.header} className={cn('rounded-card border border-subtle bg-base-lower p-4', (lookOf(q) === 'visual' || !!q.shows?.length) && 'col-span-full max-w-thread')}>
            <QuestionView q={q} frame="card" keys={false} onAnswer={() => undefined} onSkip={() => undefined} onDecide={() => undefined} />
          </div>
        ))}
      </div>
    </QuestionWhere.Provider>
  )
}
