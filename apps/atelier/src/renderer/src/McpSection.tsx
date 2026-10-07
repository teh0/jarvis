import { useEffect, useMemo, useState } from 'react'
import * as icons from 'simple-icons'
import { CircleAlert, Plus, ShieldCheck, Trash2, Variable } from 'lucide-react'
import {
  CATALOGUE,
  catalogueOf,
  secretKind,
  varsOf,
  type Catalogue,
  type McpServer,
  type SecretKind,
} from '../../shared/mcp'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

type Brand = { path: string; hex: string; title: string }

/** Le logo d'un service. Une marque inconnue rend un carré neutre, pas un trou. */
function ServiceMark({
  icon,
  tint,
  size = 18,
}: {
  icon?: string
  tint?: string
  size?: number
}): React.JSX.Element {
  const b = icon ? ((icons as unknown as Record<string, Brand>)[icon] ?? null) : null
  if (!b)
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className="inline-block shrink-0 rounded-[3px] bg-muted-foreground/30"
      />
    )
  const n = parseInt(b.hex, 16)
  const dark = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 60
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={b.title}
      style={{ '--brand': tint ?? `#${b.hex}` } as React.CSSProperties}
      className={`shrink-0 fill-[var(--brand)] ${dark ? 'dark:fill-foreground' : ''}`}
    >
      <path d={b.path} />
    </svg>
  )
}

const LABELS: Record<SecretKind, { text: string; variant: 'default' | 'secondary' | 'destructive' }> =
  {
    none: { text: 'sans secret', variant: 'secondary' },
    variable: { text: 'variable', variant: 'default' },
    inline: { text: 'secret en clair', variant: 'destructive' },
    argv: { text: 'secret en argument', variant: 'destructive' },
  }

/**
 * Les serveurs MCP d'un dépôt, édités dans l'interface plutôt que dans le
 * fichier. L'aperçu montre exactement ce qui sera écrit : l'atelier n'a pas de
 * format à lui, il écrit le même `.mcp.json` que « claude mcp add ».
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
  const risky = Object.entries(servers).filter(([, s]) =>
    ['inline', 'argv'].includes(secretKind(s)),
  )
  const changed = loaded && preview !== initial

  const add = (c: Catalogue): void =>
    setServers((l) => ({ ...l, [c.id]: structuredClone(c.template) }))

  const drop = (name: string): void =>
    setServers((l) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== name)))

  return (
    <div className="flex flex-col gap-4">
      <Tabs defaultValue="servers">
        <TabsList className="w-fit">
          <TabsTrigger value="servers">Serveurs</TabsTrigger>
          <TabsTrigger value="file">Le fichier</TabsTrigger>
        </TabsList>

        <TabsContent value="servers" className="mt-4 flex flex-col gap-4">
          {risky.length > 0 && (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>
                {risky.length} serveur{risky.length > 1 ? 's portent' : ' porte'} son identifiant en
                clair. Un secret dans un fichier commité suit le dépôt partout ; en argument de
                commande, il est lisible par tout process avec <code className="font-mono">ps</code>.
              </AlertDescription>
            </Alert>
          )}

          {Object.keys(servers).length === 0 && (
            <p className="text-sm text-muted-foreground">
              Aucun serveur déclaré. Les sessions de ce projet tourneront sans MCP — ce qui allège
              leur prompt système d&apos;autant.
            </p>
          )}

          {Object.entries(servers).map(([name, s]) => {
            const c = catalogueOf(name)
            const k = secretKind(s)
            const l = LABELS[k]
            return (
              <div key={name} className="flex items-start gap-3 rounded-lg border p-3">
                <ServiceMark icon={c?.icon} tint={c?.tint} size={20} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{c?.name ?? name}</span>
                    <Badge variant="secondary" className="font-mono font-normal">
                      {'type' in s && s.type ? s.type : 'stdio'}
                    </Badge>
                    <Badge variant={l.variant}>
                      {k === 'variable' ? <ShieldCheck /> : k === 'none' ? null : <CircleAlert />}
                      {l.text}
                    </Badge>
                  </div>
                  <code className="mt-1 block truncate font-mono text-[11px] text-muted-foreground">
                    {'url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`}
                  </code>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" onClick={() => drop(name)}>
                      <Trash2 />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Retirer de ce dépôt</TooltipContent>
                </Tooltip>
              </div>
            )
          })}

          <Separator />

          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
              Ajouter
            </div>
            <div className="flex flex-wrap gap-2">
              {CATALOGUE.filter((c) => !(c.id in servers)).map((c) => (
                <Tooltip key={c.id}>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={() => add(c)}>
                      <ServiceMark icon={c.icon} tint={c.tint} size={14} />
                      {c.name}
                      <Plus />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[46ch]">
                    {c.note ?? `Ajoute ${c.name} à ce dépôt.`}
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>

          {vars.length > 0 && (
            <>
              <Separator />
              <div>
                <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                  <Variable className="size-3.5" />
                  Les variables attendues
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {vars.map((v) => (
                    <Badge key={v} variant="outline" className="font-mono font-normal">
                      {v}
                    </Badge>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Le fichier porte la forme, jamais la valeur. Ces variables seront fournies à la
                  session au lancement — l&apos;écran qui les range dans le trousseau n&apos;existe
                  pas encore.
                </p>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="file" className="mt-4">
          <Card className="overflow-hidden py-0">
            <ScrollArea className="max-h-[50vh]">
              <pre className="p-4 font-mono text-[12px] leading-relaxed">{preview}</pre>
            </ScrollArea>
          </Card>
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <span className="font-mono text-[11px] text-muted-foreground">
          {repo.replace(/^\/Users\/[^/]+/, '~')}/.mcp.json
        </span>
        <Button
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
    </div>
  )
}
