import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, FileJson, Plus, Trash2 } from 'lucide-react'
import ServiceMark from './ServiceMark'
import {
  CATALOGUE,
  catalogueOf,
  secretKind,
  varsOf,
  type Catalogue,
  type McpServer,
  type SecretKind,
} from '../../shared/mcp'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Etat } from '@/components/langage/etat'
import { Cadre, LigneVide } from '@/components/langage/reglage'

/**
 * Les serveurs MCP d'un dépôt. Une seule carte, pas d'onglets : la liste est le
 * sujet, le fichier se déplie en dessous pour qui veut le voir.
 *
 * L'atelier n'a pas de format à lui — il écrit le même `.mcp.json` que
 * « claude mcp add --scope project », lisible et modifiable à la main.
 */
export default function McpSection({
  repo,
  onCount,
}: {
  repo: string
  onCount?: (n: number) => void
}): React.JSX.Element {
  const [servers, setServers] = useState<Record<string, McpServer>>({})
  const [initial, setInitial] = useState('')
  const [preview, setPreview] = useState('')
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    void window.atelier.readMcp(repo).then((r) => {
      setServers(r.servers)
      setInitial(r.raw)
      setLoaded(true)
      onCount?.(Object.keys(r.servers).length)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo])

  useEffect(() => {
    if (loaded) void window.atelier.previewMcp(servers).then(setPreview)
  }, [servers, loaded])

  const vars = useMemo(() => [...new Set(Object.values(servers).flatMap(varsOf))].sort(), [servers])
  const risky = Object.entries(servers).filter(([, s]) => ['inline', 'argv'].includes(secretKind(s)))
  const changed = loaded && preview !== initial
  const absents = CATALOGUE.filter((c) => !(c.id in servers))

  const add = (c: Catalogue): void =>
    setServers((l) => ({ ...l, [c.id]: structuredClone(c.template) }))

  const drop = (name: string): void =>
    setServers((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== name)))

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-7 items-center gap-2">
        <span className="flex-1 text-note text-muted-foreground">
          {risky.length > 0
            ? `${risky.length} identifiant${risky.length > 1 ? 's' : ''} en clair`
            : 'Les sessions lancées ici reçoivent ces serveurs, et rien de la machine.'}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-7 text-ui" disabled={absents.length === 0}>
              <Plus />
              Ajouter un serveur
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-note text-muted-foreground">Services connus</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {absents.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => add(c)} className="items-start gap-2.5 text-ui">
                <ServiceMark icon={c.icon} tint={c.tint} size={15} />
                <span className="flex flex-col gap-0.5">
                  <span>{c.name}</span>
                  {c.note && <span className="text-note leading-snug text-muted-foreground">{c.note}</span>}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Cadre>
        {Object.keys(servers).length === 0 && <LigneVide>Aucun serveur déclaré.</LigneVide>}
        {Object.entries(servers).map(([name, s]) => {
          const c = catalogueOf(name)
          const k = secretKind(s)
          return (
            <div key={name} className="flex min-h-11 items-center gap-3 px-3 py-2">
              <ServiceMark icon={c?.icon} tint={c?.tint} size={16} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-ui font-medium">{c?.name ?? name}</span>
                  <span className="font-mono text-note text-muted-foreground">
                    {'type' in s && s.type ? s.type : 'stdio'}
                  </span>
                </div>
                <code className="block truncate font-mono text-note text-muted-foreground">
                  {'url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`}
                </code>
              </div>
              <Risque k={k} />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="size-7" onClick={() => drop(name)} aria-label="Retirer de ce dépôt">
                    <Trash2 />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Retirer de ce dépôt</TooltipContent>
              </Tooltip>
            </div>
          )
        })}
        {vars.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2">
            <span className="text-note text-muted-foreground">Variables attendues</span>
            {vars.map((v) => (
              <code key={v} className="rounded border bg-muted px-1 font-mono text-note">
                {v}
              </code>
            ))}
          </div>
        )}
      </Cadre>

      <Collapsible>
        <div className="flex items-center justify-between gap-3">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="-ml-2 h-7 font-mono text-note text-muted-foreground">
              <FileJson />
              {repo.replace(/^\/Users\/[^/]+/, '~')}/.mcp.json
              <ChevronDown />
            </Button>
          </CollapsibleTrigger>
          <Button
            size="sm"
            className="h-7 text-ui"
            disabled={!changed}
            onClick={() =>
              void window.atelier.writeMcp(repo, servers).then((t) => {
                setInitial(t)
                onCount?.(Object.keys(servers).length)
              })
            }
          >
            {changed ? 'Écrire le fichier' : 'Rien à écrire'}
          </Button>
        </div>
        <CollapsibleContent>
          <Cadre className="mt-2">
            <ScrollArea className="max-h-[42vh]">
              <pre className="p-3 font-mono text-note">{preview}</pre>
            </ScrollArea>
          </Cadre>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

/**
 * Le risque d'une déclaration, avec le vocabulaire des états : un secret en
 * clair ou en argument est une erreur à corriger ; une variable, c'est bien.
 */
export function Risque({ k }: { k: SecretKind }): React.JSX.Element {
  if (k === 'inline') return <Etat etat="erreur" libelle="Secret en clair" />
  if (k === 'argv') return <Etat etat="erreur" libelle="Secret en argument" />
  if (k === 'variable') return <Etat etat="fini" libelle="Variable" />
  return <Etat etat="en_attente" libelle="Sans secret" />
}
