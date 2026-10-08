import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ChevronRight, ChevronDown, Star, TriangleAlert, Check, Pencil } from 'lucide-react'
import type { Ask } from '../../shared/entities'

/** L'agent colle « (recommandé) » dans le libellé ; on le dit avec une étoile. */
const label = (s: string): string => s.replace(/\s*\((recommand[ée]|recommended)\)\s*$/i, '')

/**
 * Le coût mérite sa propre ligne : c'est l'information qui fait trancher, et
 * noyée en fin de paragraphe elle ne se lit pas.
 *
 * L'agent l'annonce comme il veut — « Coût : », « Ce que ça coûte : », « Le
 * coût : ». On accepte les trois plutôt que d'imposer une formule qu'il
 * oublierait : une skill décrit une intention, elle ne contraint pas une chaîne.
 */
function split(d: string): { why: string; cost: string } {
  const m = d.match(/\s*(?:ce que ça co[uû]te|le co[uû]t|co[uû]t)\s*:\s*/i)
  if (!m || m.index === undefined) return { why: d, cost: '' }
  return { why: d.slice(0, m.index).trim(), cost: d.slice(m.index + m[0].length).trim() }
}

/**
 * Le texte de l'agent porte des accents graves — il parle de colonnes, de types
 * et de fichiers. Affichés tels quels, ils se lisent comme une faute de frappe.
 * On ne rend QUE le code en ligne : le reste est de la prose, et un moteur
 * markdown complet dans une carte de question ouvrirait la porte aux titres et
 * aux listes, qui n'ont rien à y faire.
 */
function Texte({ children }: { children: string }): React.JSX.Element {
  const bouts = children.split(/`([^`]+)`/g)
  return (
    <>
      {bouts.map((b, i) =>
        i % 2 === 1 ? (
          <code
            key={i}
            className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] text-foreground"
          >
            {b}
          </code>
        ) : (
          <span key={i}>{b}</span>
        ),
      )}
    </>
  )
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
      <div className="shrink-0 border-b">
        <div className="mx-auto flex w-full max-w-[820px] items-center gap-3 px-6 py-3">
          <span className="text-[13px] font-medium text-amber-600 dark:text-amber-500">
            On t&apos;attend
          </span>
          {/* D'OÙ elle vient : une question appartient à la session qui l'a
              posée, et savoir laquelle change la réponse. */}
          {depuis && (
            <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">
              {depuis.toLowerCase()}
            </span>
          )}
          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            {/* Où l'on en est, d'un coup d'œil : un compteur se lit, des points
                se voient. */}
            {ask.questions.map((_, i) => (
              <span
                key={i}
                className={`size-1.5 rounded-full ${
                  answer(i) ? 'bg-amber-500' : open === i ? 'bg-amber-500/40' : 'bg-muted'
                }`}
              />
            ))}
            <span className="ml-1 text-[11px] tabular-nums text-muted-foreground">
              {done}/{ask.questions.length}
            </span>
          </span>
        </div>
      </div>

      <ScrollArea className="min-h-0 w-full flex-1">
        <div className="mx-auto flex max-w-[820px] flex-col py-1">
          {ask.questions.map((q, i) => {
            const mine = answer(i)
            const expanded = open === i
            return (
              <div key={i} className="border-b last:border-b-0">
                <button
                  onClick={() => setOpen(expanded ? -1 : i)}
                  className="flex w-full items-center gap-2.5 px-6 py-3.5 text-left hover:bg-accent/40"
                >
                  {expanded ? (
                    <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">
                      {q.header || `Question ${i + 1}`}
                    </span>
                    {!expanded && mine && (
                      <span className="block truncate text-[12px] text-muted-foreground">
                        {mine}
                      </span>
                    )}
                  </span>
                  {mine && <Check className="size-3.5 shrink-0 text-teal-600 dark:text-teal-500" />}
                </button>

                {expanded && (
                  <div className="px-6 pb-7 pl-[46px]">
                    <p className="mb-4 text-[15px] leading-relaxed">
                      <Texte>{q.question}</Texte>
                    </p>

                    <div className="flex flex-col gap-2">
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
                            className={`flex gap-3 rounded-lg border px-4 py-3.5 text-left transition-colors ${
                              chosen
                                ? 'border-primary bg-primary/5'
                                : 'hover:border-foreground/20 hover:bg-accent/40'
                            }`}
                          >
                            {/* Un rond à cocher : sans lui, trois cadres côte à
                                côte ne disent pas qu'on en choisit un. */}
                            <span
                              className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                chosen ? 'border-primary' : 'border-muted-foreground/30'
                              }`}
                            >
                              {chosen && <span className="size-2 rounded-full bg-primary" />}
                            </span>
                            <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-[14px] font-medium leading-snug">
                                <Texte>{label(o.label)}</Texte>
                              </span>
                              {/* La recommandation est la première option : on la
                                  montre, on ne la laisse pas dans le libellé. */}
                              {k === 0 && (
                                <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-600 dark:text-amber-500">
                                  <Star className="size-2.5 fill-current" />
                                  recommandé
                                </span>
                              )}
                            </span>
                            {why && (
                              <span className="mt-2 block text-[13px] leading-[1.6] text-muted-foreground">
                                <Texte>{why}</Texte>
                              </span>
                            )}
                            {cost && (
                              <span className="mt-2.5 flex items-start gap-2 border-t border-dashed pt-2.5 text-[13px] leading-[1.6] text-amber-700 dark:text-amber-500/90">
                                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                                <span>
                                  <span className="font-medium">Ce que ça coûte — </span>
                                  <Texte>{cost}</Texte>
                                </span>
                              </span>
                            )}
                            </span>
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
                        className="mt-1 text-[13px]"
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
        <Button
          size="lg"
          className="mx-auto flex w-full max-w-[820px]"
          onClick={send}
          disabled={!complete}
        >
          <Pencil />
          Répondre {complete ? '' : `(${done}/${ask.questions.length})`}
        </Button>
      </div>
    </div>
  )
}
