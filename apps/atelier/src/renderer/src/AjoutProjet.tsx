import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { Candidat } from '../../partage/types'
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

export default function AjoutProjet({
  fermer,
  ajoute,
}: {
  fermer: () => void
  ajoute: (c: Candidat) => void
}): React.JSX.Element {
  const [tous, setTous] = useState<Candidat[] | null>(null)
  const [choisi, setChoisi] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.candidats().then(setTous)
  }, [])

  // Groupés par organisation, la plus fournie en premier.
  const groupes = useMemo(() => {
    const par = new Map<string, Candidat[]>()
    for (const c of tous ?? []) {
      const org = c.slug.split('/')[0]
      par.set(org, [...(par.get(org) ?? []), c])
    }
    return [...par.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [tous])

  const retenu = tous?.find((c) => c.chemin === choisi) ?? null

  return (
    <Dialog open onOpenChange={(o) => !o && fermer()}>
      <DialogContent className="flex max-h-[80vh] flex-col gap-4 sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Ajouter un projet</DialogTitle>
          <DialogDescription>
            Les dépôts trouvés sur cette machine qui ont un remote GitHub. Les périmètres seront lus au moment
            de l&apos;ajout.
          </DialogDescription>
        </DialogHeader>

        <Command className="min-h-0 rounded-md border">
          <CommandInput
            placeholder={tous ? `Chercher parmi ${tous.length} dépôts` : 'Lecture du disque…'}
          />
          <CommandList className="max-h-[48vh]">
            <CommandEmpty>
              {tous ? 'Aucun dépôt ne correspond.' : 'Lecture du disque…'}
            </CommandEmpty>
            {groupes.map(([org, liste]) => (
              <CommandGroup key={org} heading={org}>
                {liste.map((c) => (
                  <CommandItem
                    key={c.chemin}
                    value={`${c.slug} ${c.chemin}`}
                    onSelect={() => setChoisi(c.chemin)}
                    className="gap-3"
                  >
                    <Check
                      className={c.chemin === choisi ? 'opacity-100' : 'opacity-0'}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[13px]">{c.slug}</span>
                      <span className="block font-mono text-[11px] text-muted-foreground">
                        {c.chemin.replace(/^\/Users\/[^/]+/, '~')} · {c.branche}
                      </span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>

        <DialogFooter className="sm:justify-between">
          <Button variant="outline" onClick={fermer}>
            Annuler
          </Button>
          <Button disabled={!retenu} onClick={() => retenu && ajoute(retenu)}>
            {retenu ? `Ajouter ${retenu.nom}` : 'Choisis un dépôt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
