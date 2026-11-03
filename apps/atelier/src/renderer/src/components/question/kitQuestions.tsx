// The kit's questions: one of each answer form and look, as a conversation draws them.
import type { AskQuestion } from '@/components/question/ask'
import { QuestionView } from '@/components/question/view'
import examples from './examples.json'

/** Every example of `examples.json`, in its card: what each form and look gives, side by side. */
export const QUESTION_EXAMPLES = examples as AskQuestion[]

export function KitQuestions(): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
      {QUESTION_EXAMPLES.map((q) => (
        <div key={q.header} className="rounded-card border border-subtle bg-base-lower p-4">
          <QuestionView q={q} frame="card" keys={false} onAnswer={() => undefined} onSkip={() => undefined} onDecide={() => undefined} />
        </div>
      ))}
    </div>
  )
}
