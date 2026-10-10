import { useEffect, useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ChevronRight, ChevronDown, File, Folder } from 'lucide-react'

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
