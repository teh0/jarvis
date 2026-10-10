import { useEffect, useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { GitBranch, ChevronRight, ChevronDown, File, Folder, ArrowUp, ArrowDown } from 'lucide-react'

type State = {
  branch: string
  ahead: number
  behind: number
  upstream: string | null
  changes: { path: string; code: string; added: number; removed: number }[]
}

/**
 * Le code de `git status`, en gris : la couleur est réservée aux états de
 * l'atelier (docs/design/langage.md), et l'ambre à ce qui t'attend. Un fichier
 * modifié n'attend rien de toi ; la lettre suffit (M, A, D, ??).
 */
function tint(code: string): string {
  return code.startsWith('D') ? 'text-muted-foreground line-through' : 'text-muted-foreground'
}

/**
 * L'état du dépôt, à côté du ticket.
 *
 * Il sert à VÉRIFIER : le plan affirme qu'il touchera tel fichier, cet écran dit
 * ce qui a bougé pour de vrai. Tout passe par la commande `git`, donc c'est la
 * même vérité que celle de l'agent dans son terminal, et elle ne peut pas
 * diverger. On ne commite rien d'ici — c'est le travail de la phase
 * d'implémentation, pas d'un panneau de côté.
 */
export default function RepoPanel({ cwd }: { cwd: string }): React.JSX.Element {
  const [state, setState] = useState<State | null>(null)
  const [lu, setLu] = useState(false)

  useEffect(() => {
    if (!cwd) return
    let vivant = true
    const lire = (): void => {
      void window.atelier.repoState(cwd).then((s) => {
        if (!vivant) return
        setState(s)
        setLu(true)
      })
    }
    lire()
    const t = setInterval(lire, 2000)
    return () => {
      vivant = false
      clearInterval(t)
    }
  }, [cwd])

  if (!lu) return <p className="px-4 py-3 text-ui text-muted-foreground">Lecture…</p>
  if (!state)
    return (
      <p className="px-4 py-3 text-ui text-muted-foreground">
        Ce dossier n&apos;est pas un dépôt git.
      </p>
    )

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b px-4 py-2.5">
        <div className="flex items-center gap-2">
          <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate font-mono text-ui">{state.branch}</span>
          {state.ahead > 0 && (
            <span className="flex items-center text-note tabular-nums text-muted-foreground">
              <ArrowUp className="size-3" />
              {state.ahead}
            </span>
          )}
          {state.behind > 0 && (
            <span className="flex items-center text-note tabular-nums text-muted-foreground">
              <ArrowDown className="size-3" />
              {state.behind}
            </span>
          )}
        </div>
        {state.upstream === null && (
          <p className="mt-1 text-note text-muted-foreground/70">Pas encore poussée.</p>
        )}
      </div>

      <ScrollArea className="min-h-0 w-full flex-1">
        {state.changes.length === 0 ? (
          <p className="px-4 py-3 text-ui text-muted-foreground">
            Rien de modifié. Le dépôt est propre.
          </p>
        ) : (
          <div className="flex flex-col py-1">
            {state.changes.map((c) => {
              const dir = c.path.split('/').slice(0, -1).join('/')
              const nom = c.path.split('/').pop()
              return (
                <div
                  key={c.path}
                  title={c.path}
                  className="flex items-baseline gap-2 px-3 py-1 hover:bg-accent/40"
                >
                  <span className={`w-4 shrink-0 font-mono text-micro ${tint(c.code)}`}>
                    {c.code || '~'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-ui">
                    {nom}
                    {dir && (
                      <span className="ml-1.5 text-micro text-muted-foreground/60">{dir}</span>
                    )}
                  </span>
                  {c.added > 0 && (
                    <span className="shrink-0 font-mono text-micro tabular-nums text-muted-foreground">
                      +{c.added}
                    </span>
                  )}
                  {c.removed > 0 && (
                    <span className="shrink-0 font-mono text-micro tabular-nums text-muted-foreground">
                      −{c.removed}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}

/** L'arborescence du dépôt, dépliée à la demande. */
export function RepoTree({ cwd }: { cwd: string }): React.JSX.Element {
  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      <Dossier cwd={cwd} sub="" niveau={0} />
    </ScrollArea>
  )
}

function Dossier({
  cwd,
  sub,
  niveau,
}: {
  cwd: string
  sub: string
  niveau: number
}): React.JSX.Element {
  const [entries, setEntries] = useState<{ name: string; dir: boolean }[] | null>(null)
  const [ouverts, setOuverts] = useState<string[]>([])

  useEffect(() => {
    if (!cwd) return
    void window.atelier.repoTree(cwd, sub).then(setEntries)
  }, [cwd, sub])

  if (entries === null) return <></>

  return (
    <div className="flex flex-col">
      {entries.map((e) => {
        const chemin = sub ? `${sub}/${e.name}` : e.name
        const ouvert = ouverts.includes(e.name)
        return (
          <div key={e.name} className="flex flex-col">
            <button
              onClick={() =>
                e.dir &&
                setOuverts((l) => (ouvert ? l.filter((x) => x !== e.name) : [...l, e.name]))
              }
              style={{ paddingLeft: 8 + niveau * 12 }}
              className="flex items-center gap-1.5 py-1 pr-2 text-left hover:bg-accent/40"
            >
              {e.dir ? (
                ouvert ? (
                  <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
                )
              ) : (
                <span className="size-3 shrink-0" />
              )}
              {e.dir ? (
                <Folder className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <File className="size-3.5 shrink-0 text-muted-foreground/60" />
              )}
              <span className="min-w-0 truncate text-ui">{e.name}</span>
            </button>
            {e.dir && ouvert && <Dossier cwd={cwd} sub={chemin} niveau={niveau + 1} />}
          </div>
        )
      })}
    </div>
  )
}
