import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Evenement, GenreEvenement } from '../../shared/fil'

/**
 * Le fil en direct d'un ticket : une ligne par événement, une couleur par
 * agent, comme un chat. Il vient de Claude Code (la transcription de la session
 * et de ses sous-agents), pas du workflow : il marche avec n'importe lequel.
 *
 * Un clic sur un agent ne garde que ses lignes ; un second clic rend tout.
 */

/** Le signe de chaque sorte d'événement, en tête de son texte. */
const SIGNES: Record<GenreEvenement, string> = {
  skill: '▸',
  lance: '▶',
  fini: '■',
  bash: '$',
  ecrit: '✎',
  commit: '●',
  question: '❓',
  texte: '',
  repere: '📝',
}

/**
 * Les couleurs des sous-agents. Pas d'ambre : dans l'atelier, il veut dire
 * « ça t'attend », et un agent qui travaille n'attend rien.
 */
const PALETTE = ['#0EA5E9', '#14B8A6', '#F97316', '#A855F7', '#EC4899', '#84CC16', '#EF4444', '#06B6D4']

/** La couleur d'un agent : la même pour un même nom, d'une ouverture à l'autre. */
function couleur(agent: string): string {
  if (agent === 'main') return '#6366F1'
  let h = 0
  for (const c of agent) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

const heure = (iso: string): string => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

export default function FilEnDirect({ ticket }: { ticket: string }): React.JSX.Element {
  const [lignes, setLignes] = useState<Evenement[]>([])
  const [filtre, setFiltre] = useState<string | null>(null)
  const zone = useRef<HTMLDivElement>(null)
  // Collé en bas tant qu'on n'est pas remonté lire : on suit le fil, sans
  // arracher la lecture de quelqu'un qui regarde plus haut.
  const colle = useRef(true)

  useEffect(() => {
    let vivant = true
    let generation = ''
    let recus = 0
    const lire = (): void => {
      void window.atelier.lireFil(ticket, recus).then((r) => {
        if (!vivant) return
        if (r.generation !== generation) {
          // Le fil est reparti de zéro (réécrit, ou une autre session) : on
          // relit tout depuis le début au prochain passage.
          const neuf = generation === '' && recus === 0
          generation = r.generation
          if (!neuf) {
            recus = 0
            setLignes([])
            return
          }
        }
        recus = r.total
        if (r.evenements.length === 0) return
        // Les sous-agents se lisent après la session dans un même passage : on
        // remet tout dans l'ordre du temps (tri stable).
        setLignes((l) => [...l, ...r.evenements].sort((a, b) => a.quand.localeCompare(b.quand)))
      })
    }
    lire()
    const t = setInterval(lire, 1500)
    return () => {
      vivant = false
      clearInterval(t)
    }
  }, [ticket])

  const visibles = filtre ? lignes.filter((l) => l.agent === filtre) : lignes

  useLayoutEffect(() => {
    const z = zone.current
    if (z && colle.current) z.scrollTop = z.scrollHeight
  }, [visibles.length])

  const agents = [...new Set(lignes.map((l) => l.agent))]
  const basculer = (a: string): void => {
    colle.current = true
    setFiltre((f) => (f === a ? null : a))
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {agents.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-7 py-2 text-note">
          {agents.map((a) => (
            <button
              key={a}
              onClick={() => basculer(a)}
              className={`font-mono font-medium transition-opacity ${
                filtre && filtre !== a ? 'opacity-35 hover:opacity-70' : ''
              }`}
              style={{ color: couleur(a) }}
              title={filtre === a ? 'Tout voir' : `Ne voir que ${a}`}
            >
              {a}
            </button>
          ))}
          {filtre && (
            <button
              onClick={() => setFiltre(null)}
              className="ml-auto text-muted-foreground hover:text-foreground"
            >
              tout voir
            </button>
          )}
        </div>
      )}
      <div
        ref={zone}
        onScroll={(e) => {
          const z = e.currentTarget
          colle.current = z.scrollHeight - z.scrollTop - z.clientHeight < 24
        }}
        className="min-h-0 flex-1 overflow-y-auto px-7 py-4 font-mono text-note"
      >
        {visibles.length === 0 ? (
          <p className="font-sans text-ui text-muted-foreground/60">
            Rien pour l’instant : le fil commence quand le workflow travaille.
          </p>
        ) : (
          visibles.map((l, i) => (
            <div
              key={i}
              className={`flex gap-3 py-0.5 leading-relaxed ${l.genre === 'texte' ? 'text-muted-foreground' : ''}`}
            >
              <span className="shrink-0 text-muted-foreground/60" title={l.quand}>
                {heure(l.quand)}
              </span>
              <button
                onClick={() => basculer(l.agent)}
                className="w-28 shrink-0 truncate text-left font-medium hover:underline"
                style={{ color: couleur(l.agent) }}
                title={filtre === l.agent ? 'Tout voir' : `Ne voir que ${l.agent}`}
              >
                {l.agent}
              </button>
              <span
                className={`min-w-0 flex-1 break-words ${l.genre === 'repere' || l.genre === 'question' ? 'font-sans font-medium' : ''}`}
                title={l.libelle || undefined}
              >
                {SIGNES[l.genre] && <span className="mr-1.5 text-muted-foreground">{SIGNES[l.genre]}</span>}
                {l.genre === 'question' ? `question : ${l.texte}` : l.texte}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
