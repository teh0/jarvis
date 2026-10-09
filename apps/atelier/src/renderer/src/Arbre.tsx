import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { ChevronDown, ChevronRight, Hammer, Sparkles, Terminal, X } from 'lucide-react'
import ServiceMark, { marqueDe } from './ServiceMark'
import type { Agent, Geste } from '../../shared/entities'

/**
 * Qui travaille, et à quoi.
 *
 * Le terminal dit ce qui DÉFILE — une seule voix, celle de l'agent au premier
 * plan. Dès qu'il délègue, le travail se fait ailleurs et on n'en voit plus
 * rien : trois sous-agents en vol, c'est trois fenêtres qu'on ne regarde pas.
 * Ce panneau les montre tous, chacun avec son dernier geste.
 *
 * Il se lit à côté du terminal, pas dans son flux : un bloc ajouté au
 * défilement remonte et disparaît, et c'est précisément ce qu'on veut éviter.
 */

const duree = (ms: number): string => {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60}`
}

/** Depuis combien de temps, en une syllabe. */
const depuis = (quand: string): string => {
  if (quand === '') return ''
  const ms = Date.now() - Date.parse(quand)
  if (!Number.isFinite(ms) || ms < 0) return ''
  return duree(ms)
}

/** Le logo du serveur MCP, ou rien pour un outil de la maison. */
function Marque({ g }: { g: Geste }): React.JSX.Element {
  if (g.skill) return <Sparkles className="size-3 shrink-0 text-muted-foreground" />
  if (g.serveur === '') return <Terminal className="size-3 shrink-0 text-muted-foreground/50" />
  if (g.serveur === 'atelier') return <Hammer className="size-3 shrink-0 text-primary" />
  const m = marqueDe(g.serveur)
  return <ServiceMark icon={m.icon} tint={m.tint} size={12} />
}

/**
 * Un agent et ses gestes, puis ses enfants en dessous.
 *
 * Les gestes du plus récent au plus ancien : on vient ici pour savoir ce qu'il
 * fait MAINTENANT. Le premier de la liste est donc le seul qui compte vraiment,
 * et il est écrit plus fort que les autres.
 */
function Noeud({
  a,
  etage,
  travaille,
}: {
  a: Agent
  etage: number
  /** Vrai pour la mère quand les hooks disent qu'elle a un tour en cours. */
  travaille?: boolean
}): React.JSX.Element {
  const [ouvert, setOuvert] = useState(true)
  const mere = a.cle === ''
  const vif = mere ? !!travaille : a.vivant
  const part = a.fenetre > 0 ? Math.min(1, a.jetons / a.fenetre) : 0

  return (
    <div className={cn('flex flex-col', etage > 0 && 'border-l border-border/60 pl-2.5')}>
      <div className="flex min-w-0 items-start gap-1.5 py-1">
        <button
          onClick={() => setOuvert((v) => !v)}
          className="mt-0.5 shrink-0 text-muted-foreground/60 transition-colors hover:text-foreground"
          title={ouvert ? 'Replier' : 'Déplier'}
        >
          {ouvert ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
        </button>

        {/* L'état en pastille, et c'est la seule chose qui bouge : un panneau où
            tout clignote ne dit plus rien. */}
        {vif ? (
          <span className="relative mt-1 flex size-1.5 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
          </span>
        ) : (
          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-muted-foreground/30" />
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className={cn('truncate text-ui', mere && 'font-medium')}>
              {mere ? 'La session' : a.quoi || a.type || 'un agent'}
            </span>
            {!mere && a.type !== '' && (
              <span className="shrink-0 rounded bg-muted px-1 text-micro text-muted-foreground">
                {a.type}
              </span>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-2 text-micro text-muted-foreground/70">
            <span>{a.duree > 0 ? duree(a.duree) : depuis(a.debut)}</span>
            <span>·</span>
            <span>
              {a.total} geste{a.total > 1 ? 's' : ''}
            </span>
            {a.fenetre > 0 && (
              <>
                <span>·</span>
                {/* Le remplissage, parce que c'est lui qui prédit le compactage —
                    donc le moment où cet agent oubliera ce qu'il a lu. */}
                <span className={cn(part > 0.75 && 'text-amber-500')}>
                  {Math.round(part * 100)} %
                </span>
              </>
            )}
            {a.modele !== '' && <span className="truncate">· {a.modele}</span>}
          </div>
        </div>
      </div>

      {ouvert && (
        <div className="flex flex-col pl-[1.1rem]">
          {a.gestes.length === 0 && a.enfants.length === 0 && (
            <span className="py-0.5 text-micro text-muted-foreground/50">Rien encore.</span>
          )}
          {a.gestes.map((g, i) => (
            <div
              key={`${g.quand}-${i}`}
              className={cn(
                'flex min-w-0 items-center gap-1.5 py-[0.1rem] text-note',
                // Le dernier geste est le seul qui dise le présent. Les autres
                // sont là pour le contexte, et s'effacent.
                i === 0 ? 'text-foreground' : 'text-muted-foreground/60',
              )}
            >
              <Marque g={g} />
              <span className="shrink-0 font-mono text-micro">{g.nom}</span>
              <span className="min-w-0 truncate text-micro">{g.quoi}</span>
            </div>
          ))}
          {a.enfants.map((e) => (
            <Noeud key={e.cle} a={e} etage={etage + 1} />
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Combien d'agents travaillent, à tous les étages.
 *
 * Pour la mère on croit les hooks de Claude Code plutôt que la date de son
 * fichier : le fichier bouge aussi quand on tape. Pour les sous-agents on n'a
 * que le fichier, et c'est bien assez — un sous-agent ne tape pas.
 */
function compte(n: Agent | null, travaille: boolean): number {
  if (n === null) return 0
  const sien = n.cle === '' ? (travaille ? 1 : 0) : n.vivant ? 1 : 0
  return sien + n.enfants.reduce((t, e) => t + compte(e, travaille), 0)
}

export default function Arbre({
  session,
  travaille,
  fermer,
}: {
  session: string
  travaille: boolean
  fermer: () => void
}): React.JSX.Element {
  const [a, setA] = useState<Agent | null>(null)
  // La largeur se retient : on l'a réglée une fois, pour de bonnes raisons.
  const [largeur, setLargeur] = useState(
    () => Number(localStorage.getItem('atelier.arbre.largeur')) || 320,
  )
  const tire = useRef(false)

  useEffect(() => {
    if (!session) {
      setA(null)
      return
    }
    let vif = true
    const lire = (): void => {
      void window.atelier.arbre(session).then((r) => {
        if (vif) setA(r)
      })
    }
    lire()
    // Plus vite que l'usage : c'est un panneau de direct. La lecture est
    // incrémentale côté processus principal — on ne relit que ce qui s'est
    // ajouté — donc deux secondes ne coûtent presque rien.
    const t = setInterval(lire, 2000)
    return () => {
      vif = false
      clearInterval(t)
    }
  }, [session])

  /* On tire depuis le bord gauche. Les écouteurs vivent sur la FENÊTRE, pas sur
     la poignée : la souris sort de ces quelques pixels dès qu'on va un peu vite,
     et le glissement s'arrêtait net au milieu du geste. */
  useEffect(() => {
    const bouge = (e: MouseEvent): void => {
      if (!tire.current) return
      setLargeur(Math.min(680, Math.max(260, window.innerWidth - e.clientX)))
    }
    const lache = (): void => {
      if (!tire.current) return
      tire.current = false
      document.body.style.cursor = ''
      localStorage.setItem('atelier.arbre.largeur', String(largeur))
    }
    window.addEventListener('mousemove', bouge)
    window.addEventListener('mouseup', lache)
    return () => {
      window.removeEventListener('mousemove', bouge)
      window.removeEventListener('mouseup', lache)
    }
  }, [largeur])

  /** Combien d'agents sont en vol, la mère comprise. */
  const enVol = compte(a, travaille)

  return (
    <div
      className="flex shrink-0 overflow-hidden border-l bg-card"
      style={{ width: largeur }}
    >
      {/* La poignée. Large de quatre pixels, elle s'épaissit de couleur au
          survol plutôt que de place : une poignée qui pousse le contenu en
          s'approchant est une poignée qu'on rate. */}
      <div
        onMouseDown={() => {
          tire.current = true
          document.body.style.cursor = 'col-resize'
        }}
        className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-primary/40"
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-3">
          <span className="min-w-0 flex-1 truncate text-ui">
            {enVol > 1 ? `${enVol} agents en vol` : enVol === 1 ? 'Un agent en vol' : 'Au repos'}
          </span>
          <button
            onClick={fermer}
            title="Fermer"
            className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>

        {a === null ? (
          <p className="p-5 text-center text-note text-muted-foreground/60">
            Rien à montrer : cette session n&apos;a pas encore tourné.
          </p>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
            <Noeud a={a} etage={0} travaille={travaille} />
          </div>
        )}
      </div>
    </div>
  )
}
