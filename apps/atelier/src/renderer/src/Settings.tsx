import { useEffect, useState } from 'react'
import { ArrowLeft, ChevronRight, CircleAlert } from 'lucide-react'
import type { GhState, Editor, Project, RepoLink } from '../../shared/types'
import { STACKS } from '../../shared/stacks'
import GitHubAccount from './GitHubAccount'
import Projects from './Projects'
import StackLogo from './StackLogo'
import PathChip from './PathChip'
import { useTheme, type Theme as TypeTheme } from '@/components/theme'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from '@/components/ui/sidebar'
import { PHASES, type TicketPhase } from '../../shared/entities'
import { TEMPLATES, type TicketType } from '../../shared/templates'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type SectionId =
  | 'projets'
  | 'apparence'
  | 'github'
  | 'skills'
  | 'prompts'
  | 'dossiers'
  | 'editors'

const SECTIONS: { id: SectionId; title: string; groupe: string }[] = [
  { id: 'projets', title: 'Les projets', groupe: "L'atelier" },
  { id: 'apparence', title: 'Apparence', groupe: "L'atelier" },
  { id: 'github', title: 'Compte GitHub', groupe: 'Connexions' },
  { id: 'skills', title: 'Les skills', groupe: 'Les agents' },
  { id: 'prompts', title: 'Les prompts de phase', groupe: 'Les agents' },
  { id: 'dossiers', title: 'Où chercher les dépôts', groupe: 'La machine' },
  { id: 'editors', title: 'Les éditeurs', groupe: 'La machine' },
]

export default function Settings({
  onClose,
  gh,
  rechargerGh,
  rechargerProjets,
  projects,
  repoLinks,
  openAdd,
  removeProject,
}: {
  onClose: () => void
  gh: GhState | null
  rechargerGh: () => void
  rechargerProjets: () => void
  projects: Project[]
  repoLinks: Map<string, RepoLink>
  openAdd: () => void
  removeProject: (path: string) => void
}): React.JSX.Element {
  const [section, setSection] = useState<SectionId>('projets')
  const groups = [...new Set(SECTIONS.map((s) => s.groupe))]

  return (
    <SidebarProvider className="min-h-0 flex-1">
      <Sidebar collapsible="none" className="border-r">
        <SidebarHeader className="p-0">
          <Button variant="ghost" onClick={onClose} className="h-11 justify-start rounded-none border-b">
            <ArrowLeft />
            Retour à l&apos;atelier
          </Button>
        </SidebarHeader>
        <SidebarContent>
          {groups.map((g) => (
            <SidebarGroup key={g}>
              <SidebarGroupLabel>{g}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {SECTIONS.filter((s) => s.groupe === g).map((s) => (
                    <SidebarMenuItem key={s.id}>
                      <SidebarMenuButton isActive={s.id === section} onClick={() => setSection(s.id)}>
                        {s.title}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
      </Sidebar>

      <SidebarInset className="min-h-0 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-8 py-7">
          {section === 'projets' && (
            <Projects
              projects={projects}
              ouvrirAjout={openAdd}
              repoLinks={repoLinks}
              gh={gh}
              remove={removeProject}
            />
          )}
          {section === 'apparence' && <AppearanceSection />}
          {section === 'github' && (
            <Block
              title="Compte GitHub"
              kind="Les agents héritent de ce account pour lire les issues et openPanel les PR."
            >
              <GitHubAccount gh={gh} recharger={rechargerGh} />
            </Block>
          )}
          {section === 'skills' && <SkillsSection />}
          {section === 'prompts' && <Prompts />}
          {section === 'dossiers' && (
            <>
              <FoldersSection rechargerProjets={rechargerProjets} />
              <WorktreesSection />
              <GreffeSection />
            </>
          )}
          {section === 'editors' && <EditorsSection />}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

function Block({
  title,
  kind,
  children,
}: {
  title: string
  kind: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <>
      <h1 className="text-affiche font-medium leading-tight">{title}</h1>
      <p className="mb-6 mt-2 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{kind}</p>
      {children}
    </>
  )
}

function AppearanceSection(): React.JSX.Element {
  const { theme, persist } = useTheme()
  return (
    <Block
      title="AppearanceSection"
      kind="« Celui du système » suit le réglage du Mac, et change avec lui au cours de la journée."
    >
      <div className="flex flex-col gap-2">
        <Label>Thème</Label>
        <ToggleGroup
          type="single"
          variant="outline"
          value={theme}
          onValueChange={(v) => v && persist(v as TypeTheme)}
          className="w-fit"
        >
          <ToggleGroupItem value="light" className="px-4">
            Clair
          </ToggleGroupItem>
          <ToggleGroupItem value="dark" className="px-4">
            Sombre
          </ToggleGroupItem>
          <ToggleGroupItem value="systeme" className="px-4">
            Celui du système
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </Block>
  )
}

function SkillsSection(): React.JSX.Element {
  const [poses, setPoses] = useState<{ name: string; ou: string }[] | null>(null)
  useEffect(() => {
    window.atelier.installedSkills().then(setPoses)
  }, [])

  const noms = new Set((poses ?? []).map((s) => s.name))
  const missing = Object.entries(STACKS).filter(([, f]) => f.skill !== '—' && !noms.has(f.skill))

  return (
    <Block
      title="Les skills"
      kind="Une session charge le skill de la stack du périmètre où elle travaille. Un skill absent, et elle travaille sans mode d'emploi."
    >
      {missing.length > 0 && (
        <Alert variant="destructive" className="mb-5">
          <CircleAlert />
          <AlertTitle>
            {missing.length} stack{missing.length > 1 ? 's' : ''} sans skill
          </AlertTitle>
          <AlertDescription>
            <div className="flex flex-col gap-1.5">
              {missing.map(([stack, f]) => (
                <div key={stack} className="flex items-center gap-2.5 text-ui">
                  <StackLogo stack={stack} size={14} />
                  <span>{stack}</span>
                  <code className="font-mono text-xs opacity-80">{f.skill}</code>
                </div>
              ))}
            </div>
          </AlertDescription>
        </Alert>
      )}

      <Card className="overflow-hidden py-0">
        <Table>
          <TableBody>
            {(poses ?? []).map((s) => (
              <TableRow key={s.name}>
                <TableCell className="font-mono text-ui">{s.name}</TableCell>
                <TableCell className="text-right text-note text-muted-foreground">{s.ou}</TableCell>
              </TableRow>
            ))}
            {poses && poses.length === 0 && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Aucun skill posé.</TableCell>
              </TableRow>
            )}
            {!poses && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Lecture…</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </Block>
  )
}

function FoldersSection({ rechargerProjets }: { rechargerProjets: () => void }): React.JSX.Element {
  const [roots, setRacines] = useState<string[] | null>(null)
  const [adding, setAjout] = useState('')
  useEffect(() => {
    window.atelier.roots().then(setRacines)
  }, [])

  const persist = (l: string[]): void => {
    window.atelier.setRoots(l).then((r) => {
      setRacines(r)
      rechargerProjets()
    })
  }

  return (
    <Block
      title="Où chercher les dépôts"
      kind="Les dossiers parcourus quand tu ajoutes un project. L'app s'arrête au premier .git d'une branch : un dépôt n'en contient pas un autre."
    >
      <Card className="overflow-hidden py-0">
        <Table>
          <TableBody>
            {(roots ?? []).map((r) => (
              <TableRow key={r}>
                <TableCell>
                  <PathChip path={r} />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => persist((roots ?? []).filter((x) => x !== r))}
                  >
                    Retirer
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {!roots && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Lecture…</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <div className="mt-3 flex flex-wrap gap-2">
        <Input
          value={adding}
          onChange={(e) => setAjout(e.target.value)}
          placeholder="/Users/…/un-dossier"
          className="min-w-0 flex-1 font-mono"
        />
        <Button
          disabled={!adding.trim()}
          onClick={() => {
            persist([...(roots ?? []), adding.trim()])
            setAjout('')
          }}
        >
          Ajouter
        </Button>
      </div>
    </Block>
  )
}

/**
 * Où les worktrees se posent. C'est une question de machine, pas de produit :
 * chacun range son code où il veut.
 */
function WorktreesSection(): React.JSX.Element {
  const [value, setValeur] = useState('')
  const [effectif, setEffectif] = useState('')
  const [touche, setTouche] = useState(false)

  useEffect(() => {
    void window.atelier.worktreesRoot().then((r) => {
      setValeur(r.value)
      setEffectif(r.effectif)
    })
  }, [])

  const enregistrer = (): void => {
    void window.atelier.setWorktreesRoot(value).then((e) => {
      setEffectif(e)
      setTouche(false)
    })
  }

  return (
    <Block
      title="Où poser les worktrees"
      kind="Un ticket travaille dans son propre dossier, à partir de la phase de plan. Ni dans le dépôt — il se retrouverait dans les recherches et les builds — ni dans un chemin contenant une espace, qui fait trébucher les outils de compilation. Les tickets déjà créés gardent le leur."
    >
      <div className="flex flex-wrap gap-2">
        <Input
          value={value}
          onChange={(e) => {
            setValeur(e.target.value)
            setTouche(true)
          }}
          placeholder="~/.ignobles/worktrees"
          className="min-w-0 flex-1 font-mono"
        />
        <Button disabled={!touche} onClick={enregistrer}>
          Enregistrer
        </Button>
      </div>
      <p className="mt-2.5 text-ui text-muted-foreground">
        Chemin utilisé : <span className="font-mono">{effectif}</span>
        <span className="ml-1.5">/ &lt;dépôt&gt; / &lt;ticket&gt;</span>
      </p>
    </Block>
  )
}

/**
 * Ce qu'on greffe sur un worktree neuf. `git worktree add` ne pose que les
 * fichiers suivis ; un dépôt réel ne démarre pas sans ce qui est ignoré.
 */
function GreffeSection(): React.JSX.Element {
  const [value, setValeur] = useState('')
  const [touche, setTouche] = useState(false)

  useEffect(() => {
    void window.atelier.greffe().then(setValeur)
  }, [])

  return (
    <Block
      title="Ce qu'un worktree emporte avec lui"
      kind="Les fichiers d'environnement sont ignorés par git, donc absents d'un worktree neuf — et aucune commande ne les régénère : un .env se demande à quelqu'un. Tout ce qui commence par « .env » est donc emporté. Les dépendances installées, elles, ne le sont plus : mesuré sur un dépôt Flutter, Pods et le dossier de build pesaient 55 000 fichiers, dix secondes à la création et huit à la suppression — pour des dossiers qu'une commande recrée. Ajoute ici ce que ton projet ne peut vraiment pas regénérer."
    >
      <div className="flex flex-wrap gap-2">
        <Input
          value={value}
          onChange={(e) => {
            setValeur(e.target.value)
            setTouche(true)
          }}
          placeholder="serviceAccount.json, .npmrc  — un nom par virgule"
          className="min-w-0 flex-1 font-mono"
        />
        <Button
          disabled={!touche}
          onClick={() => {
            void window.atelier.setGreffe(value).then(() => setTouche(false))
          }}
        >
          Enregistrer
        </Button>
      </div>
      <p className="mt-2.5 text-ui text-muted-foreground">
        À emporter en plus, par nom de fichier ou de dossier.
      </p>
    </Block>
  )
}

function EditorsSection(): React.JSX.Element {
  const [list, setListe] = useState<Editor[] | null>(null)
  useEffect(() => {
    window.atelier.editors().then(setListe)
  }, [])
  return (
    <Block
      title="Les éditeurs"
      kind="Ceux trouvés sur cette machine. Ils apparaissent dans le menu d'un path, pour openPanel un dossier d'un clic."
    >
      <Card className="overflow-hidden py-0">
        <Table>
          <TableBody>
            {(list ?? []).map((e) => (
              <TableRow key={e.id}>
                <TableCell className="text-ui font-medium">{e.name}</TableCell>
                <TableCell className="text-right font-mono text-note text-muted-foreground">
                  {e.path.replace('/Applications/', '')}
                </TableCell>
              </TableRow>
            ))}
            {list && list.length === 0 && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">
                  Aucun éditeur connu n&apos;est installé.
                </TableCell>
              </TableRow>
            )}
            {!list && (
              <TableRow>
                <TableCell className="text-sm text-muted-foreground">Lecture…</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
    </Block>
  )
}

/**
 * Ce qu'une session reçoit AVANT de dire un mot.
 *
 * C'est le seul endroit où ça se lit. Le rôle part en prompt système, donc il ne
 * s'affiche nulle part — ni dans le terminal, ni dans la transcription. La
 * consigne part en argument de la commande, donc elle n'apparaît qu'une fois,
 * noyée. On a passé une journée à deviner ce que les sessions lisaient vraiment ;
 * cette page répond à la question en deux secondes.
 */
function Prompts(): React.JSX.Element {
  const [type, setType] = useState<TicketType>('feature')
  const [tout, setTout] = useState<
    { phase: TicketPhase; role: string; consigne: string; outils: string; ecrit: boolean }[]
  >([])
  const [ouvert, setOuvert] = useState<TicketPhase | null>('brut')

  useEffect(() => {
    void window.atelier.rolesApercu('', type).then(setTout)
  }, [type])

  return (
    <Block
      title="Les prompts de phase"
      kind="Chaque phase démarre sa session avec un rôle — posé en prompt système, donc invisible partout ailleurs — et une consigne passée en argument de la commande. C'est ce que l'agent lit avant d'écrire sa première ligne, et c'est ici qu'on le corrige : ces textes vivent dans le code, pas en base."
    >
      <div className="mb-5">
        <ToggleGroup
          type="single"
          size="sm"
          value={type}
          onValueChange={(v) => v && setType(v as TicketType)}
        >
          {TEMPLATES.map((x) => (
            <ToggleGroupItem key={x.id} value={x.id} className="px-3 text-ui">
              {x.name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-2">
        {tout.map((r) => {
          const deplie = ouvert === r.phase
          return (
            <div key={r.phase} className="overflow-hidden rounded-lg border">
              <button
                onClick={() => setOuvert(deplie ? null : r.phase)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/40"
              >
                <ChevronRight
                  className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${
                    deplie ? 'rotate-90' : ''
                  }`}
                />
                <span className="flex-1 text-ui font-medium">{PHASES[r.phase]}</span>
                <span className="text-note text-muted-foreground">
                  {r.role.length.toLocaleString('fr-FR')} signes
                </span>
                {/* Qui peut écrire dans le dépôt : l'information la plus lourde
                    de conséquence de toute cette page. */}
                {r.ecrit && (
                  <span className="rounded-full bg-alerte-fond px-2 py-0.5 text-micro text-alerte-texte">
                    écrit dans le dépôt
                  </span>
                )}
              </button>

              {deplie && (
                <div className="flex flex-col gap-4 border-t px-4 py-4">
                  {r.consigne !== '' && (
                    <Bout titre="La consigne de départ, passée en argument">{r.consigne}</Bout>
                  )}
                  {r.consigne === '' && (
                    <p className="text-note text-muted-foreground">
                      Aucune consigne de départ : cette phase attend qu'on lui parle.
                    </p>
                  )}
                  <Bout titre="Le rôle, posé en prompt système">{r.role}</Bout>
                  <Bout titre="Les outils autorisés">{r.outils}</Bout>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Block>
  )
}

function Bout({ titre, children }: { titre: string; children: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-micro uppercase tracking-wide text-muted-foreground/60">{titre}</span>
      <pre className="max-h-[22rem] overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted px-3 py-2.5 font-mono text-note leading-relaxed">
        {children}
      </pre>
    </div>
  )
}
