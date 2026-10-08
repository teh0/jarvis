import { useEffect, useRef, useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Wrench, User } from 'lucide-react'
import Issue from './TicketBody'
import type { Tour } from '../../shared/entities'

/**
 * Ce qui s'est DIT, par opposition à ce qui s'affiche.
 *
 * Le terminal montre la TUI entière — les outils, leurs sorties, les redessins.
 * C'est la transparence, et elle a sa place. Mais pour savoir où en est un agent,
 * on n'a pas besoin de lire mille lignes de sortie de commande : on a besoin de
 * ses phrases, et d'une ligne par geste.
 *
 * Tout vient de la transcription que Claude Code écrit sur le disque. On la LIT,
 * on ne l'écrit pas — et ce qu'on n'y reconnaît pas est ignoré plutôt que de
 * casser l'affichage : son format ne nous appartient pas.
 */
export default function Conversation({ session }: { session: string }): React.JSX.Element {
  const [tours, setTours] = useState<Tour[] | null>(null)
  const bas = useRef<HTMLDivElement>(null)
  const dernier = useRef(0)

  useEffect(() => {
    if (!session) return
    dernier.current = 0
    let vivant = true
    const lire = (): void => {
      void window.atelier.conversation(session, dernier.current).then((r) => {
        if (!vivant || r.tours === null) return
        dernier.current = r.quand
        setTours(r.tours)
      })
    }
    lire()
    const t = setInterval(lire, 1500)
    return () => {
      vivant = false
      clearInterval(t)
    }
  }, [session])

  // On suit le fil : une conversation qui s'allonge sans qu'on la suive oblige à
  // faire défiler soi-même à chaque tour.
  useEffect(() => {
    bas.current?.scrollIntoView({ block: 'end' })
  }, [tours])

  if (tours === null)
    return (
      <p className="p-6 text-center text-[13px] text-muted-foreground/60">
        Rien n&apos;est encore enregistré pour cette session.
      </p>
    )

  return (
    <ScrollArea className="h-full w-full">
      <div className="mx-auto flex max-w-[820px] flex-col gap-4 px-6 py-5">
        {tours.map((t, i) =>
          t.quoi === 'outil' ? (
            <p
              key={i}
              className="flex items-baseline gap-2 text-[12px] text-muted-foreground"
              title={t.nom}
            >
              <Wrench className="size-3 shrink-0 translate-y-0.5" />
              <span className="min-w-0 truncate">{t.resume}</span>
            </p>
          ) : t.quoi === 'humain' ? (
            <div key={i} className="flex gap-2.5">
              <User className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1 rounded-lg bg-muted/60 px-3.5 py-2.5 text-[13.5px] leading-relaxed">
                {t.texte}
              </div>
            </div>
          ) : (
            <div key={i} className="min-w-0">
              <Issue text={t.texte} agentVersion={0} />
            </div>
          ),
        )}
        <div ref={bas} />
      </div>
    </ScrollArea>
  )
}
