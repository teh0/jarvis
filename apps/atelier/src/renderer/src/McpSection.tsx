import { useEffect, useMemo, useState } from 'react'
import { FileJson, Plus, Trash2 } from 'lucide-react'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { StateLabel } from '@/components/langage/etat'
import { RowGroup, SettingsRow, EmptyRow } from '@/components/langage/reglage'
import { openAtLine } from './lib/editeurs'

/**
 * Les serveurs MCP d'un dépôt, en lignes de réglage : nom, commande ou URL en
 * mono, état des identifiants. Le fichier est la dernière ligne ; « Modifier
 * le fichier » l'ouvre dans l'éditeur par défaut, et on le relit au retour.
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
    const reload = (): void => {
      void window.atelier.readMcp(repo).then((r) => {
        setServers(r.servers)
        setInitial(r.raw)
        setLoaded(true)
        onCount?.(Object.keys(r.servers).length)
      })
    }
    reload()
    // Le fichier se modifie aussi dans l'éditeur : on le relit au retour.
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo])

  useEffect(() => {
    if (loaded) void window.atelier.previewMcp(servers).then(setPreview)
  }, [servers, loaded])

  const vars = useMemo(() => [...new Set(Object.values(servers).flatMap(varsOf))].sort(), [servers])
  const risky = Object.entries(servers).filter(([, s]) => ['inline', 'argv'].includes(secretKind(s)))
  const changed = loaded && preview !== initial
  const addable = CATALOGUE.filter((c) => !(c.id in servers))

  const add = (c: Catalogue): void =>
    setServers((l) => ({ ...l, [c.id]: structuredClone(c.template) }))

  const drop = (name: string): void =>
    setServers((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== name)))

  const mcpFile = `${repo}/.mcp.json`
  const fileExists = initial !== ''
  const writeFile = (): void =>
    void window.atelier.writeMcp(repo, servers).then((t) => {
      setInitial(t)
      onCount?.(Object.keys(servers).length)
    })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-7 items-center gap-2">
        <span className="flex-1">
          {risky.length > 0 && (
            <StateLabel
              state="erreur"
              label={`${risky.length} identifiant${risky.length > 1 ? 's' : ''} en clair`}
            />
          )}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-7 text-ui" disabled={addable.length === 0}>
              <Plus />
              Ajouter un serveur…
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-note text-muted-foreground">Services connus</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {addable.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => add(c)} className="items-start gap-2.5 text-ui">
                <ServiceMark icon={c.icon} tint={c.tint} size={14} />
                <span className="flex flex-col gap-0.5">
                  <span>{c.name}</span>
                  {c.note && <span className="text-note text-muted-foreground">{c.note}</span>}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Un serveur = une ligne de réglage : le nom, ce qu'il lance ou
          appelle en mono, l'état de ses identifiants. Le fichier lui-même
          est une ligne de plus, en bas, qui s'ouvre dans l'éditeur. */}
      <RowGroup>
        {loaded && Object.keys(servers).length === 0 && <EmptyRow>Aucun serveur déclaré.</EmptyRow>}
        {!loaded && <EmptyRow>Lecture…</EmptyRow>}
        {Object.entries(servers).map(([name, s]) => {
          const c = catalogueOf(name)
          const v = varsOf(s)
          return (
            <SettingsRow
              key={name}
              label={
                <span className="flex items-center gap-2">
                  <ServiceMark icon={c?.icon} tint={c?.tint} size={14} />
                  {c?.name ?? name}
                  <span className="font-mono text-note font-normal text-muted-foreground">
                    {'type' in s && s.type ? s.type : 'stdio'}
                  </span>
                </span>
              }
              description={
                <span className="block truncate font-mono" title={v.length ? `Variables : ${v.join(', ')}` : undefined}>
                  {'url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`}
                </span>
              }
            >
              <SecretRisk k={secretKind(s)} />
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={() => drop(name)}
                title="Retirer de ce dépôt"
                aria-label={`Retirer ${c?.name ?? name} de ce dépôt`}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </SettingsRow>
          )
        })}
        {vars.length > 0 && (
          <SettingsRow
            label="Variables attendues"
            description="Les sessions les lisent dans leur environnement."
          >
            <span className="flex max-w-[280px] flex-wrap justify-end gap-1">
              {vars.map((v) => (
                <code key={v} className="rounded-[4px] border bg-muted px-1 font-mono text-note">
                  {v}
                </code>
              ))}
            </span>
          </SettingsRow>
        )}
        <SettingsRow
          label={
            <span className="flex items-center gap-2">
              <FileJson className="size-3.5 shrink-0 text-trait" aria-hidden />
              {mcpFile.replace(/^\/Users\/[^/]+/, '~')}
            </span>
          }
          mono
          description={changed ? 'Des changements ne sont pas encore écrits.' : undefined}
        >
          {fileExists && (
            <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => void openAtLine(mcpFile, 1)}>
              Modifier le fichier
            </Button>
          )}
          {changed && (
            <Button size="sm" className="h-7 text-ui" onClick={writeFile}>
              Écrire le fichier
            </Button>
          )}
        </SettingsRow>
      </RowGroup>
    </div>
  )
}

/**
 * Le risque d'une déclaration, avec le vocabulaire des états : un secret en
 * clair ou en argument est une erreur à corriger ; une variable, c'est bien.
 */
export function SecretRisk({ k }: { k: SecretKind }): React.JSX.Element {
  if (k === 'inline') return <StateLabel state="erreur" label="Secret en clair" />
  if (k === 'argv') return <StateLabel state="erreur" label="Secret en argument" />
  if (k === 'variable') return <StateLabel state="fini" label="Variable" />
  return <StateLabel state="en_attente" label="Sans secret" />
}
