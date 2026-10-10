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
import Markdown from 'react-markdown'
import { Etat } from '@/components/langage/etat'
import { Raccourci } from '@/components/langage/divers'
import { surValider } from '@/components/langage/dialogue'
import remarkGfm from 'remark-gfm'

type Question = {
  question: string
  contexte?: string
  header: string
  multiSelect?: boolean
  options: { label: string; description?: string }[]
}

/**
 * Séparer la question de son exposé, quand l'agent a tout mis dans le même sac.
 *
 * Le champ « contexte » existe et le rôle l'impose, mais un rôle est figé au
 * démarrage d'une session : celles qui tournent déjà ne l'entendront jamais, et
 * une version de Claude peut l'ignorer. Plutôt que d'afficher un pavé de quinze
 * lignes où la question est noyée à la fin, on la récupère : c'est la DERNIÈRE
 * phrase interrogative, et tout ce qui la précède est son contexte.
 *
 * On ne touche à rien quand la question est déjà courte, ni quand le contexte a
 * été fourni — l'agent qui se tient bien garde la main sur sa mise en page.
 */
function demeler(q: Question): { question: string; contexte: string } {
  const brut = q.question.trim()
  if (q.contexte?.trim()) return { question: brut, contexte: q.contexte.trim() }
  if (brut.length < 180) return { question: brut, contexte: '' }
  const i = brut.lastIndexOf('?')
  if (i === -1) return { question: brut, contexte: '' }
  // Le début de cette dernière phrase : après le point, le point-virgule ou le
  // guillemet fermant qui la précède.
  const avant = brut.slice(0, i)
  const d = Math.max(avant.lastIndexOf('. '), avant.lastIndexOf('» '), avant.lastIndexOf('; '))
  if (d === -1) return { question: brut, contexte: '' }
  return { question: brut.slice(d + 2, i + 1).trim(), contexte: brut.slice(0, d + 1).trim() }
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
  const { question, contexte } = demeler(q)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-h-[86vh] w-[min(760px,92vw)] max-w-none gap-0 overflow-y-auto p-0 sm:max-w-none"
        onKeyDown={surValider(() => {
          onReponse(retenu)
          onClose()
        }, !!retenu)}
      >
        {/* Un en-tête compact : l'état, l'étiquette de l'agent, le rang. */}
        <DialogHeader className="gap-2 border-b px-4 pb-3 pt-3 pr-12">
          <span className="flex items-center gap-2 text-note text-muted-foreground">
            <Etat etat="t_attend" />
            <span aria-hidden>·</span>
            <span className="truncate">{q.header || `Question ${rang}`}</span>
            {total > 1 && (
              <span className="font-mono tabular-nums">
                {rang}/{total}
              </span>
            )}
          </span>
          <DialogTitle className="text-page font-medium leading-snug">
            <Texte>{question}</Texte>
          </DialogTitle>
          <DialogDescription className="sr-only">Une question posée par l&apos;agent.</DialogDescription>
        </DialogHeader>

        {/* Ce qu'il faut savoir pour trancher, sous la question et pas dedans.
            En Markdown : une découpe en trois étapes est une LISTE, pas une
            phrase de quinze lignes avec des numéros au milieu. */}
        {contexte !== '' && (
          <div className="prose prose-sm max-w-none border-b px-4 py-3 text-ui leading-relaxed text-muted-foreground prose-headings:text-ui prose-headings:text-foreground prose-p:my-1.5 prose-li:my-0.5 prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-mono prose-code:text-[0.9em] prose-code:before:content-none prose-code:after:content-none dark:prose-invert">
            <Markdown remarkPlugins={[remarkGfm]}>{contexte}</Markdown>
          </div>
        )}

        {/* Les options en lignes, séparées d'un filet, comme une liste de
            réglages : un rond à cocher, le libellé, puis le pourquoi et le
            coût en texte secondaire. La recommandée le dit d'un mot. */}
        <div role="radiogroup" className="flex flex-col">
          {q.options.map((o, k) => {
            const pris = !libre.trim() && choisi === label(o.label)
            const { why, cost } = split(o.description ?? '')
            return (
              <button
                key={o.label}
                role="radio"
                aria-checked={pris}
                onClick={() => {
                  setChoisi(label(o.label))
                  setLibre('')
                }}
                className={`flex gap-3 border-b px-4 py-3 text-left transition-colors ${
                  pris ? 'bg-accent' : 'hover:bg-accent/50'
                }`}
              >
                <span
                  className={`mt-[3px] flex size-3.5 shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                    pris ? 'border-foreground' : 'border-trait'
                  }`}
                >
                  {pris && <span className="size-1.5 rounded-full bg-foreground" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-ui font-medium">
                      <Texte>{label(o.label)}</Texte>
                    </span>
                    {k === 0 && <span className="text-note text-muted-foreground">recommandé</span>}
                  </span>
                  {why && (
                    <span className="mt-1 block text-ui leading-[1.55] text-muted-foreground">
                      <Texte>{why}</Texte>
                    </span>
                  )}
                  {cost && (
                    <span className="mt-1.5 block text-note leading-[1.5] text-muted-foreground">
                      <span className="font-medium text-foreground/80">Coût : </span>
                      <Texte>{cost}</Texte>
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>

        {/* La bonne réponse n'est pas forcément dans la liste qu'il a imaginée. */}
        <div className="px-4 pt-3">
          <Textarea
            rows={2}
            value={libre}
            onChange={(e) => setLibre(e.target.value)}
            placeholder="…ou réponds dans tes mots."
            className="text-ui"
          />
        </div>

        <DialogFooter className="px-4 py-3">
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose}>
            Plus tard
            <Raccourci touches="Esc" className="text-muted-foreground" />
          </Button>
          <Button
            size="sm"
            className="h-7 text-ui"
            disabled={!retenu}
            onClick={() => {
              onReponse(retenu)
              onClose()
            }}
          >
            Retenir cette réponse
            <Raccourci touches="⌘↵" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
