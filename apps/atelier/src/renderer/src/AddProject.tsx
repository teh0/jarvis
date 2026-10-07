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

export default function AddProject({
  onClose,
  onAdd,
}: {
  onClose: () => void
  onAdd: (c: Candidate) => void
}): React.JSX.Element {
  const [all, setTous] = useState<Candidate[] | null>(null)
  const [pickedPath, setPickedPath] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.candidates().then(setTous)
  }, [])

  // Groupés par organisation, la plus fournie en premier.
  const groups = useMemo(() => {
    const par = new Map<string, Candidate[]>()
    for (const c of all ?? []) {
      const org = c.slug.split('/')[0]
      par.set(org, [...(par.get(org) ?? []), c])
    }
    return [...par.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [all])

  const picked = all?.find((c) => c.path === pickedPath) ?? null

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[80vh] flex-col gap-4 sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Ajouter un project</DialogTitle>
          <DialogDescription>
            Les dépôts trouvés sur cette machine qui ont un remote GitHub. Les périmètres seront lus au moment
            de l&apos;adding.
          </DialogDescription>
        </DialogHeader>

        <Command className="min-h-0 rounded-md border">
          <CommandInput
            placeholder={all ? `Chercher parmi ${all.length} dépôts` : 'Lecture du disque…'}
          />
          <CommandList className="max-h-[48vh]">
            <CommandEmpty>
              {all ? 'Aucun dépôt ne correspond.' : 'Lecture du disque…'}
            </CommandEmpty>
            {groups.map(([org, list]) => (
              <CommandGroup key={org} heading={org}>
                {list.map((c) => (
                  <CommandItem
                    key={c.path}
                    value={`${c.slug} ${c.path}`}
                    onSelect={() => setPickedPath(c.path)}
                    className="gap-3"
                  >
                    <Check
                      className={c.path === pickedPath ? 'opacity-100' : 'opacity-0'}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[13px]">{c.slug}</span>
                      <span className="block font-mono text-[11px] text-muted-foreground">
                        {c.path.replace(/^\/Users\/[^/]+/, '~')} · {c.branche}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>

        <DialogFooter className="sm:justify-between">
          <Button variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button disabled={!picked} onClick={() => picked && onAdd(picked)}>
            {picked ? `Ajouter ${picked.name}` : 'Choisis un dépôt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
