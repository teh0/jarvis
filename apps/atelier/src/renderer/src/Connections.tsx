import { CircleAlert } from 'lucide-react'
import { isExposed, type Survey, type ProjectServers, type Server, type GhState } from '../../shared/types'
import GitHubAccount from './GitHubAccount'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const REASONS: Record<Server['secret'], string> = {
  'en-dur': 'en dur dans le fichier',
  argv: 'en argument — visible par ps',
  variable: '${VAR}',
  aucun: '',
}

function Chip({ s }: { s: Server }): React.JSX.Element {
  const issue = isExposed(s)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant={issue ? 'destructive' : s.secret === 'variable' ? 'default' : 'secondary'}
          className="font-mono font-normal"
        >
          {issue && <CircleAlert />}
          {s.name}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{REASONS[s.secret] || s.scope}</TooltipContent>
    </Tooltip>
  )
}

function Stat({ n, kind, alerte }: { n: number; kind: string; alerte?: boolean }): React.JSX.Element {
  return (
    <Card className="min-w-44 flex-1 gap-0 py-4">
      <CardContent className="px-4">
        <CardTitle
          className={`text-[32px] font-medium tabular-nums ${alerte ? 'text-destructive' : ''}`}
        >
          {n}
        </CardTitle>
        <CardDescription className="mt-1.5 text-xs leading-snug">{kind}</CardDescription>
      </CardContent>
    </Card>
  )
}

function Row({ p }: { p: ProjectServers }): React.JSX.Element {
  const issue = p.servers.some(isExposed)
  const scope = [...new Set(p.servers.map((s) => s.scope))].join(' + ')
  const committed = p.servers.some((s) => s.committed === true)
  return (
    <TableRow>
      <TableCell className="w-[240px] align-top">
        <div className="mb-0.5 flex items-center gap-2">
          <span className={`size-2 shrink-0 rounded-full ${issue ? 'bg-destructive' : 'bg-primary'}`} />
          <span className="truncate text-sm font-semibold">{p.name}</span>
        </div>
        <code className="font-mono text-[11px] text-muted-foreground">
          {scope}
          {committed && ' · commité'}
        </code>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1.5">
          {p.servers.map((s) => (
            <Chip key={s.name + s.scope} s={s} />
          ))}
        </div>
      </TableCell>
    </TableRow>
  )
}

export default function Connections({
  inv,
  gh,
  rechargerGh,
}: {
  inv: Survey
  gh: GhState | null
  rechargerGh: () => void
}): React.JSX.Element {
  const all = inv.projects.flatMap((p) => p.servers)
  const distincts = new Set(all.map((s) => s.name)).size
  const nbEnClair = all.filter(isExposed).length
  const aCorriger = inv.projects.flatMap((p) =>
    p.servers.filter(isExposed).map((s) => ({ project: p.name, s })),
  )

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">Les connexions</h1>
      <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
        Quels servers MCP sont actifs, sur quel project, et d&apos;où vient leur identifiant. Lu dans les{' '}
        <code className="font-mono text-[13px]">.mcp.json</code> des dépôts et dans la configuration de la
        machine.
      </p>

      <h2 className="mb-3 mt-7 text-[22px] font-medium leading-tight">Le account GitHub</h2>
      <GitHubAccount gh={gh} recharger={rechargerGh} />

      <h2 className="mb-3 mt-8 text-[22px] font-medium leading-tight">Les servers MCP</h2>
      <div className="flex flex-wrap gap-3">
        <Stat n={inv.projects.length} kind="projects avec au moins un server" />
        <Stat n={distincts} kind="servers distincts" />
        <Stat n={nbEnClair} kind="identifiants en light" alerte={nbEnClair > 0} />
      </div>

      <Card className="mt-6 overflow-hidden py-0">
        <Table>
          <TableBody>
            {inv.projects.map((p) => (
              <Row key={p.path} p={p} />
            ))}
          </TableBody>
        </Table>
      </Card>

      {aCorriger.length > 0 && (
        <>
          <h2 className="mb-1.5 mt-8 text-[22px] font-medium leading-tight">À corriger</h2>
          <p className="mb-3.5 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
            Un identifiant écrit en light, ou passé en argument de row de command, est lisible par tout
            process de la machine avec <code className="font-mono text-[13px]">ps</code>.
          </p>
          <Card className="overflow-hidden py-0">
            <Table>
              <TableBody>
                {aCorriger.map(({ project, s }) => (
                  <TableRow key={project + s.name}>
                    <TableCell className="w-[240px] text-sm font-medium">{project}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{s.name}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="destructive">
                        <CircleAlert />
                        {REASONS[s.secret]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}

      <p className="mt-6 font-mono text-[11px] text-muted-foreground">
        relevé le {new Date(inv.surveyedAt).toLocaleString('fr-FR')}
      </p>
    </div>
  )
}
