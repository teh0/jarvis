import { useEffect, useState } from 'react'
import {
  CircleAlert,
  Copy,
  FolderOpen,
  GitBranch,
  Layers,
  MoreHorizontal,
  Plug,
  SquareArrowOutUpRight,
  Trash2,
} from 'lucide-react'
import type { Project, RepoLink } from '../../shared/types'
import StackLogo from './StackLogo'
import McpSection from './McpSection'
import { Badge } from '@/components/ui/badge'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * La page d'un projet. Un seul niveau d'onglets : ce qui doit se voir d'un coup
 * est dans l'en-tête, ce qui se parcourt est dans les onglets, et ce qui se
 * replie l'est dans sa section. Deux barres d'onglets empilées font perdre le
 * niveau qu'on manipule.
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
    void window.atelier.readMcp(project.path).then((r) => setServers(Object.keys(r.servers).length))
  }, [project.path])

  const moved = project.git.dirty + project.git.ahead + project.git.behind
  const sansSkill = project.scopes.filter((s) => s.skill !== '—' && !s.skillInstalled).length

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <button type="button" onClick={back}>
                Les projets
              </button>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{project.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2.5 text-[32px] font-medium leading-tight">
            {project.name}
            {project.monorepo && <Badge variant="secondary">monorepo</Badge>}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[12px] text-muted-foreground">
            <span>{project.slug}</span>
            <span aria-hidden>·</span>
            <span className="truncate">{project.path.replace(/^\/Users\/[^/]+/, '~')}</span>
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Actions sur ce projet">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => window.atelier.revealInFinder(project.path)}>
              <FolderOpen />
              Révéler dans le Finder
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.open(`https://github.com/${project.slug}`)}>
              <SquareArrowOutUpRight />
              Ouvrir sur GitHub
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => window.atelier.copyToClipboard(project.path)}>
              <Copy />
              Copier le chemin
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={remove}>
              <Trash2 />
              Retirer de l&apos;atelier
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* Ce qui doit se voir sans cliquer. Une ligne, pas quatre cartes. */}
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border bg-card px-5 py-3.5">
        <Fait icon={<GitBranch />} value={project.git.branch} label={moved ? `${moved} à pousser` : 'à jour'} />
        <Separator orientation="vertical" className="h-8" />
        <Fait icon={<Layers />} value={String(project.scopes.length)} label="périmètres" alert={sansSkill > 0 ? `${sansSkill} sans skill` : undefined} />
        <Separator orientation="vertical" className="h-8" />
        <Fait icon={<Plug />} value={String(servers)} label={`serveur${servers > 1 ? 's' : ''} MCP`} />
        {link?.openIssues != null && (
          <>
            <Separator orientation="vertical" className="h-8" />
            <Fait value={String(link.openIssues)} label="issues ouvertes" />
          </>
        )}
      </div>

      <Tabs defaultValue="scopes" className="mt-7">
        <TabsList>
          <TabsTrigger value="scopes">
            Périmètres
            <Badge variant="secondary" className="ml-1.5">
              {project.scopes.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="mcp">
            Connexions
            <Badge variant="secondary" className="ml-1.5">
              {servers}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="scopes" className="mt-5">
          <Card className="gap-0 py-0">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-[15px]">Ce que le dépôt contient</CardTitle>
              <CardDescription>
                Lu sur le disque, jamais saisi : chaque verdict nomme le fichier qui l&apos;a produit.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <Table>
                <TableBody>
                  {project.scopes.map((s) => (
                    <TableRow key={s.path} className={s.isLibrary ? 'opacity-60' : ''}>
                      <TableCell className="w-[180px] font-mono text-[12px]">{s.path}</TableCell>
                      <TableCell className="w-[150px]">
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
                                  {s.skill}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                Ce skill n&apos;est posé nulle part : un agent ne pourra pas le charger.
                              </TooltipContent>
                            </Tooltip>
                          ))}
                      </TableCell>
                      <TableCell className="text-right font-mono text-[11px] text-muted-foreground">
                        {s.evidence}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mcp" className="mt-5">
          <McpSection repo={project.path} onCount={setServers} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Fait({
  icon,
  value,
  label,
  alert,
}: {
  icon?: React.ReactNode
  value: string
  label: string
  alert?: string
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-2.5">
      {icon && <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>}
      <div>
        <div className="font-mono text-[15px] font-medium leading-tight">{value}</div>
        <div className="text-[11px] leading-tight text-muted-foreground">
          {label}
          {alert && <span className="text-destructive"> · {alert}</span>}
        </div>
      </div>
    </div>
  )
}
