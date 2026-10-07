import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { CornerDownLeft } from 'lucide-react'
import type { Ask } from '../../shared/entities'

/**
 * Les questions de l'agent, en cartes.
 *
 * Elles ne viennent pas d'un texte qu'on relirait dans le terminal : un hook
 * intercepte l'appel d'`AskUserQuestion` et nous donne les questions en
 * structure. C'est la raison d'être de l'atelier — le reproche n'a jamais été
 * la profondeur des questions, c'était de devoir les retrouver dans un
 * défilement.
 *
 * Tant qu'on n'a pas répondu, l'agent attend : le hook bloque. Au bout d'une
 * heure il rend la main et la question réapparaît dans le terminal, qui reste
 * la sortie de secours.
 */
export default function Questions({
  ask,
  onReply,
}: {
  ask: Ask
  onReply: (answer: string) => void
}): React.JSX.Element {
  // Une entrée par question : le label choisi, ou le texte libre.
  const [picked, setPicked] = useState<Record<number, string>>({})
  const [free, setFree] = useState<Record<number, string>>({})
  const [open, setOpen] = useState<Record<number, boolean>>({})

  const answered = (i: number): string =>
    open[i] ? free[i]?.trim() ?? '' : picked[i] ?? ''
  const complete = ask.questions.every((_, i) => answered(i).length > 0)

  const send = (): void => {
    if (!complete) return
    onReply(
      ask.questions
        .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${answered(i)}`)
        .join('\n\n'),
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {ask.questions.map((q, i) => (
        <div key={i} className="rounded-xl border bg-card p-4">
          <div className="flex items-baseline gap-2.5">
            <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-primary">
              {q.header || `Q${i + 1}`}
            </span>
            <p className="text-[14px] font-medium leading-snug">{q.question}</p>
          </div>

          <div className="mt-3 flex flex-col gap-1.5">
            {q.options.map((o) => {
              const chosen = !open[i] && picked[i] === o.label
              return (
                <button
                  key={o.label}
                  onClick={() => {
                    setPicked((p) => ({ ...p, [i]: o.label }))
                    setOpen((p) => ({ ...p, [i]: false }))
                  }}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                    chosen ? 'border-primary bg-primary/5' : 'hover:bg-accent'
                  }`}
                >
                  <span className="block text-[13px] font-medium">{o.label}</span>
                  {o.description && (
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-muted-foreground">
                      {o.description}
                    </span>
                  )}
                </button>
              )
            })}

            {/* Toujours une porte de sortie : la bonne réponse n'est pas
                forcément dans la liste que l'agent a imaginée. */}
            <button
              onClick={() => setOpen((p) => ({ ...p, [i]: !p[i] }))}
              className={`rounded-lg border px-3 py-2 text-left text-[13px] transition-colors ${
                open[i] ? 'border-primary bg-primary/5' : 'hover:bg-accent'
              }`}
            >
              Autre — je réponds moi-même
            </button>
            {open[i] && (
              <Textarea
                autoFocus
                rows={3}
                value={free[i] ?? ''}
                onChange={(e) => setFree((p) => ({ ...p, [i]: e.target.value }))}
                placeholder="Ta réponse, dans tes mots."
                className="mt-1"
              />
            )}
          </div>
        </div>
      ))}

      <div className="flex items-center justify-end gap-3">
        <span className="text-[12px] text-muted-foreground">
          {complete ? 'Elle attend ta réponse.' : 'Réponds à chaque question.'}
        </span>
        <Button onClick={send} disabled={!complete}>
          <CornerDownLeft />
          Répondre
        </Button>
      </div>
    </div>
  )
}
