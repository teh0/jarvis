import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ChevronRight, ChevronDown, Star, TriangleAlert, Check, Pencil } from 'lucide-react'
import type { Ask } from '../../shared/entities'

/** L'agent colle « (recommandé) » dans le libellé ; on le dit avec une étoile. */
const label = (s: string): string => s.replace(/\s*\((recommand[ée]|recommended)\)\s*$/i, '')

/**
 * « Ce que ça coûte : … » mérite sa propre ligne : c'est l'information qui fait
 * trancher, et noyée en fin de paragraphe elle ne se lit pas.
 */
function split(d: string): { why: string; cost: string } {
  const m = d.match(/\s*(?:Ce que ça co[uû]te|Le co[uû]t)\s*:\s*/i)
  if (!m || m.index === undefined) return { why: d, cost: '' }
  return { why: d.slice(0, m.index).trim(), cost: d.slice(m.index + m[0].length).trim() }
}

/**
 * Les questions de l'agent, en colonne à côté du ticket.
 *
 * Côte à côte parce qu'on répond AVEC le ticket sous les yeux : la plupart des
 * questions se tranchent par une contrainte qui y est écrite. Une seule question
 * ouverte à la fois, les autres repliées sur leur titre — quatre questions aux
 * descriptions longues, dépliées d'un coup, font un mur qu'on ne lit pas.
 *
 * Tant qu'on n'a pas répondu, l'agent attend : le hook bloque.
 */
export default function Questions({
  ask,
  onReply,
  depuis,
}: {
  ask: Ask
  onReply: (answer: string) => void
  /** le nom de la phase dont la session a posé ces questions */
  depuis: string | null
}): React.JSX.Element {
  const [picked, setPicked] = useState<Record<number, string>>({})
  const [free, setFree] = useState<Record<number, string>>({})
  const [open, setOpen] = useState(0)

  // Un tour neuf s'ouvre sur sa première question.
  useEffect(() => {
    setPicked({})
    setFree({})
    setOpen(0)
  }, [ask.qid])

  const answer = (i: number): string => picked[i] ?? free[i]?.trim() ?? ''
  const done = ask.questions.filter((_, i) => answer(i).length > 0).length
  const complete = done === ask.questions.length

  /** Répondre fait avancer : la question suivante encore ouverte se déplie. */
  const advance = (from: number): void => {
    const next = ask.questions.findIndex((_, i) => i !== from && answer(i).length === 0)
    setOpen(next === -1 ? from : next)
  }

  const send = (): void => {
    if (!complete) return
    onReply(
      ask.questions
        .map((q, i) => `${q.header || `Q${i + 1}`} — ${q.question}\nRéponse : ${answer(i)}`)
        .join('\n\n'),
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex w-full shrink-0 items-center gap-2 border-b px-4 py-2.5">
        <span className="flex-1 text-[12px] font-medium text-amber-600 dark:text-amber-500">
          {ask.questions.length > 1 ? `${ask.questions.length} questions` : 'Une question'}
          {/* D'OÙ elle vient : une question appartient à la session qui l'a
              posée, et savoir laquelle change la réponse. */}
          {depuis && (
            <span className="ml-2 font-normal text-muted-foreground">
              posées par la session de {depuis.toLowerCase()}
            </span>
          )}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {done} sur {ask.questions.length}
        </span>
      </div>

      <ScrollArea className="min-h-0 w-full flex-1">
        <div className="mx-auto flex max-w-[760px] flex-col py-1">
          {ask.questions.map((q, i) => {
            const mine = answer(i)
            const expanded = open === i
            return (
              <div key={i} className="border-b last:border-b-0">
                <button
                  onClick={() => setOpen(expanded ? -1 : i)}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-accent"
                >
                  {expanded ? (
                    <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">
                      {q.header || `Question ${i + 1}`}
                    </span>
                    {!expanded && mine && (
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {mine}
                      </span>
                    )}
                  </span>
                  {mine && <Check className="size-3.5 shrink-0 text-teal-600 dark:text-teal-500" />}
                </button>

                {expanded && (
                  <div className="px-3 pb-3">
                    <p className="mb-2.5 text-[13px] leading-relaxed">{q.question}</p>

                    <div className="flex flex-col gap-1.5">
                      {q.options.map((o, k) => {
                        const chosen = picked[i] === label(o.label)
                        const { why, cost } = split(o.description ?? '')
                        return (
                          <button
                            key={o.label}
                            onClick={() => {
                              setPicked((p) => ({ ...p, [i]: label(o.label) }))
                              setFree((p) => ({ ...p, [i]: '' }))
                              advance(i)
                            }}
                            className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                              chosen ? 'border-primary bg-primary/5' : 'hover:bg-accent'
                            }`}
                          >
                            <span className="flex items-start gap-1.5">
                              {/* La recommandation est la première option : on la
                                  montre, on ne la laisse pas dans le libellé. */}
                              {k === 0 && (
                                <Star className="mt-0.5 size-3 shrink-0 fill-amber-500 text-amber-500" />
                              )}
                              <span className="text-[12.5px] font-medium leading-snug">
                                {label(o.label)}
                              </span>
                            </span>
                            {why && (
                              <span className="mt-1 block text-[11.5px] leading-relaxed text-muted-foreground">
                                {why}
                              </span>
                            )}
                            {cost && (
                              <span className="mt-1 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-amber-700 dark:text-amber-500">
                                <TriangleAlert className="mt-0.5 size-3 shrink-0" />
                                <span>{cost}</span>
                              </span>
                            )}
                          </button>
                        )
                      })}

                      {/* La bonne réponse n'est pas forcément dans la liste que
                          l'agent a imaginée. */}
                      <Textarea
                        rows={2}
                        value={free[i] ?? ''}
                        onChange={(e) => {
                          setFree((p) => ({ ...p, [i]: e.target.value }))
                          setPicked((p) => {
                            const n = { ...p }
                            delete n[i]
                            return n
                          })
                        }}
                        placeholder="…ou réponds dans tes mots."
                        className="mt-0.5 text-[12.5px]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </ScrollArea>

      <div className="shrink-0 border-t p-3">
        <Button className="mx-auto flex w-full max-w-[760px]" onClick={send} disabled={!complete}>
          <Pencil />
          Répondre {complete ? '' : `(${done}/${ask.questions.length})`}
        </Button>
      </div>
    </div>
  )
}
