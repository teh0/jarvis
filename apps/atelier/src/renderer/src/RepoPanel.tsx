import { useEffect, useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ChevronRight, ChevronDown, File, Folder } from 'lucide-react'

/** L'arborescence du dépôt, dépliée à la demande. */
export function RepoTree({ cwd }: { cwd: string }): React.JSX.Element {
  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      <TreeFolder cwd={cwd} sub="" depth={0} />
    </ScrollArea>
  )
}

function TreeFolder({
  cwd,
  sub,
  depth: depth,
}: {
  cwd: string
  sub: string
  depth: number
}): React.JSX.Element {
  const [entries, setEntries] = useState<{ name: string; dir: boolean }[] | null>(null)
  const [expanded, setExpanded] = useState<string[]>([])

  useEffect(() => {
    if (!cwd) return
    void window.atelier.repoTree(cwd, sub).then(setEntries)
  }, [cwd, sub])

  if (entries === null) return <></>

  return (
    <div className="flex flex-col">
      {entries.map((e) => {
        const childPath = sub ? `${sub}/${e.name}` : e.name
        const isOpen = expanded.includes(e.name)
        return (
          <div key={e.name} className="flex flex-col">
            <button
              onClick={() =>
                e.dir &&
                setExpanded((l) => (isOpen ? l.filter((x) => x !== e.name) : [...l, e.name]))
              }
              style={{ paddingLeft: 8 + depth * 12 }}
              className="flex items-center gap-1.5 py-1 pr-2 text-left hover:bg-accent/40"
            >
              {e.dir ? (
                isOpen ? (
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
                <File className="size-3.5 shrink-0 text-trait" />
              )}
              <span className="min-w-0 truncate text-ui">{e.name}</span>
            </button>
            {e.dir && isOpen && <TreeFolder cwd={cwd} sub={childPath} depth={depth + 1} />}
          </div>
        )
      })}
    </div>
  )
}
