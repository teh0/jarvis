import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { Candidate } from '../../shared/types'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Shortcut } from '@/components/langage/divers'
import { submitOnCmdEnter } from '@/components/langage/dialogue'

export default function AddProject({
  onClose,
  onAdd,
}: {
  onClose: () => void
  onAdd: (c: Candidate) => void
}): React.JSX.Element {
  const [all, setAll] = useState<Candidate[] | null>(null)
  const [pickedPath, setPickedPath] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.candidates().then(setAll)
  }, [])

  // Groupés par organisation, la plus fournie en premier.
  const groups = useMemo(() => {
    const byOrg = new Map<string, Candidate[]>()
    for (const c of all ?? []) {
      const org = c.slug.split('/')[0]
      byOrg.set(org, [...(byOrg.get(org) ?? []), c])
    }
    return [...byOrg.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [all])

  const picked = all?.find((c) => c.path === pickedPath) ?? null

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="flex max-h-[80vh] flex-col gap-3 sm:max-w-[640px]"
        onKeyDown={submitOnCmdEnter(() => picked && onAdd(picked), !!picked)}
      >
        <DialogHeader>
          <DialogTitle>Ajouter un projet</DialogTitle>
          <DialogDescription className="sr-only">
            Les dépôts de cette machine qui ont un remote GitHub.
          </DialogDescription>
        </DialogHeader>

        <Command className="min-h-0 rounded-md border">
          <CommandInput
            placeholder={all ? `Chercher parmi ${all.length} dépôts` : 'Lecture du disque…'}
            className="text-ui"
          />
          <CommandList className="max-h-[48vh]">
            <CommandEmpty className="py-6 text-center text-ui text-muted-foreground">
              {all ? 'Aucun dépôt ne correspond.' : 'Lecture du disque…'}
            </CommandEmpty>
            {groups.map(([org, list]) => (
              <CommandGroup key={org} heading={org}>
                {list.map((c) => (
                  <CommandItem
                    key={c.path}
                    value={`${c.slug} ${c.path}`}
                    onSelect={() => setPickedPath(c.path)}
                    className="gap-3 text-ui"
                  >
                    <Check
                      className={c.path === pickedPath ? 'opacity-100' : 'opacity-0'}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-note text-foreground">{c.slug}</span>
                      <span className="block font-mono text-note text-muted-foreground">
                        {c.path.replace(/^\/Users\/[^/]+/, '~')} · {c.branch}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>

        <DialogFooter>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose}>
            Annuler
            <Shortcut keys="Esc" className="text-muted-foreground" />
          </Button>
          <Button size="sm" className="h-7 text-ui" disabled={!picked} onClick={() => picked && onAdd(picked)}>
            {picked ? `Ajouter ${picked.name}` : 'Ajouter'}
            <Shortcut keys="⌘↵" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
