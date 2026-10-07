import { useEffect, useState } from 'react'
import { ArrowLeft, CircleAlert, FolderGit2, GitBranch, Plug } from 'lucide-react'
import type { Project, RepoLink } from '../../shared/types'
import StackLogo from './StackLogo'
import PathChip from './PathChip'
import McpSection from './McpSection'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * La page d'un projet. Elle rassemble ce qu'il faut savoir avant de lancer une
 * session dessus : où il est, ce qu'il contient, et ce qu'il déclare comme
 * connexions — car depuis le 2026-10-07 une session ne reçoit que ça.
 */
export default function ProjectPage({
  project,
  link,
  back,
  remove,
}: {
  project: Project
  link: RepoLink | undefined
  back: () => void
  remove: () => void
}): React.JSX.Element {
  const [servers, setServers] = useState(0)

  useEffect(() => {
    void window.atelier
      .readMcp(project.path)
      .then((r) => setServers(Object.keys(r.servers).length))
  }, [project.path])

  const moved = project.git.dirty + project.git.ahead + project.git.behind

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <Button variant="ghost" size="sm" onClick={back} className="-ml-2 mb-4">
        <ArrowLeft />
        Les projets
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2.5 text-[32px] font-medium leading-tight">
            {project.name}
            {project.monorepo && <Badge variant="secondary">monorepo</Badge>}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
            <code className="font-mono text-[13px] text-muted-foreground">{project.slug}</code>
            <PathChip path={project.path} />
          </div>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="sm" onClick={remove}>
              Retirer
            </Button>
          </TooltipTrigger>
          <TooltipContent>Retirer de l&apos;atelier — le dépôt n&apos;est pas touché</TooltipContent>
        </Tooltip>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Stat icon={<GitBranch />} value={project.git.branch} label={moved ? `${moved} à pousser` : 'à jour'} />
        <Stat
          icon={<FolderGit2 />}
          value={String(project.scopes.length)}
          label={`périmètre${project.scopes.length > 1 ? 's' : ''}`}
        />
        <Stat
          icon={<Plug />}
          value={String(servers)}
          label={`serveur${servers > 1 ? 's' : ''} MCP`}
        />
        {link?.openIssues !== null && link?.openIssues !== undefined && (
          <Stat value={String(link.openIssues)} label="issues ouvertes" />
        )}
      </div>

      <Tabs defaultValue="scopes" className="mt-7">
        <TabsList>
          <TabsTrigger value="scopes">Les périmètres</TabsTrigger>
          <TabsTrigger value="mcp">Les connexions</TabsTrigger>
        </TabsList>

        <TabsContent value="scopes" className="mt-4">
          <Card className="overflow-hidden py-0">
            <Table>
              <TableBody>
                {project.scopes.map((s) => (
                  <TableRow key={s.path} className={s.isLibrary ? 'opacity-60' : ''}>
                    <TableCell className="w-[180px]">
                      <PathChip
                        path={project.path + (s.path === '.' ? '' : '/' + s.path.replace(/\/$/, ''))}
                        label={s.path}
                      />
                    </TableCell>
                    <TableCell className="w-[160px]">
                      <span className="flex items-center gap-2 text-[13px]">
                        <StackLogo stack={s.stack} />
                        {s.stack}
                      </span>
                    </TableCell>
                    <TableCell>
                      {s.skill !== '—' &&
                        (s.skillInstalled ? (
                          <code className="font-mono text-xs text-muted-foreground">{s.skill}</code>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Badge variant="destructive" className="font-mono font-normal">
                                <CircleAlert />
                                {s.skill} manquant
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              Ce skill n&apos;est posé nulle part : un agent ne pourra pas le charger.
                            </TooltipContent>
                          </Tooltip>
                        ))}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[11px] text-muted-foreground">
                      d&apos;après {s.evidence}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="mcp" className="mt-4">
          <McpSection repo={project.path} onCount={setServers} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Stat({
  icon,
  value,
  label,
}: {
  icon?: React.ReactNode
  value: string
  label: string
}): React.JSX.Element {
  return (
    <Card className="min-w-40 flex-1 gap-0 py-4">
      <CardContent className="px-4">
        <CardTitle className="flex items-center gap-2 text-[20px] font-medium">
          {icon && <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>}
          <span className="truncate font-mono">{value}</span>
        </CardTitle>
        <CardDescription className="mt-1 text-xs">{label}</CardDescription>
      </CardContent>
    </Card>
  )
}
