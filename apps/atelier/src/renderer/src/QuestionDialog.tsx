import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Star, TriangleAlert } from 'lucide-react'

type Question = {
  question: string
  header: string
  multiSelect?: boolean
  options: { label: string; description?: string }[]
}

/** L'agent colle « (recommandé) » dans le libellé ; on le dit par le dessin. */
const label = (s: string): string => s.replace(/\s*\((recommand[ée]|recommended)\)\s*$/i, '')

/**
 * Le coût mérite sa propre ligne : c'est l'information qui fait trancher.
 * L'agent l'annonce comme il veut — on accepte les trois formules plutôt que
 * d'en imposer une qu'il oublierait.
 */
function split(d: string): { why: string; cost: string } {
  const m = d.match(/\s*(?:ce que ça co[uû]te|le co[uû]t|co[uû]t)\s*:\s*/i)
  if (!m || m.index === undefined) return { why: d, cost: '' }
  return { why: d.slice(0, m.index).trim(), cost: d.slice(m.index + m[0].length).trim() }
}

/** Le texte de l'agent porte des accents graves : on rend le code en ligne. */
function Texte({ children }: { children: string }): React.JSX.Element {
  const bouts = children.split(/`([^`]+)`/g)
  return (
    <>
      {bouts.map((b, i) =>
        i % 2 === 1 ? (
          <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">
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
 * Une question, seule, dans une boîte qui lui donne toute la place.
 *
 * Elle était à l'étroit partout où on l'a mise — colonne de 440 px, tiroir sous
 * le terminal, moitié de bloc. Une question à trois options longues demande une
 * largeur de lecture et du calme ; une popup les donne, et on ne lui vole rien
 * puisqu'elle ne dure que le temps de répondre.
 */
export default function QuestionDialog({
  q,
  rang,
  total,
  reponse,
  onReponse,
  onClose,
}: {
  q: Question
  rang: number
  total: number
  reponse: string
  onReponse: (r: string) => void
  onClose: () => void
}): React.JSX.Element {
  const [choisi, setChoisi] = useState(reponse)
  const [libre, setLibre] = useState(
    reponse && !q.options.some((o) => label(o.label) === reponse) ? reponse : '',
  )
  const retenu = libre.trim() || choisi

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[86vh] w-[min(820px,92vw)] max-w-none overflow-y-auto sm:max-w-none">
        <DialogHeader>
          <span className="text-[11px] uppercase tracking-wide text-amber-600 dark:text-amber-500">
            {q.header || `Question ${rang}`} · {rang} sur {total}
          </span>
          <DialogTitle className="text-[17px] leading-snug">
            <Texte>{q.question}</Texte>
          </DialogTitle>
          <DialogDescription className="sr-only">Une question posée par l&apos;agent.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          {q.options.map((o, k) => {
            const pris = !libre.trim() && choisi === label(o.label)
            const { why, cost } = split(o.description ?? '')
            return (
              <button
                key={o.label}
                onClick={() => {
                  setChoisi(label(o.label))
                  setLibre('')
                }}
                className={`flex gap-3 rounded-lg border px-4 py-3.5 text-left transition-colors ${
                  pris ? 'border-primary bg-primary/5' : 'hover:border-foreground/20 hover:bg-accent/40'
                }`}
              >
                {/* Un rond à cocher : sans lui, trois cadres côte à côte ne
                    disent pas qu'on en choisit un. */}
                <span
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${
                    pris ? 'border-primary' : 'border-muted-foreground/30'
                  }`}
                >
                  {pris && <span className="size-2 rounded-full bg-primary" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-medium leading-snug">
                      <Texte>{label(o.label)}</Texte>
                    </span>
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

          {/* La bonne réponse n'est pas forcément dans la liste qu'il a imaginée. */}
          <Textarea
            rows={2}
            value={libre}
            onChange={(e) => setLibre(e.target.value)}
            placeholder="…ou réponds dans tes mots."
            className="mt-1 text-[13px]"
          />
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Plus tard
          </Button>
          <Button
            disabled={!retenu}
            onClick={() => {
              onReponse(retenu)
              onClose()
            }}
          >
            Retenir cette réponse
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
