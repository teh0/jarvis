import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, PenLine } from 'lucide-react'
import type { GhState, Project, RepoLink } from '../../shared/types'
import { setDefaultEditor, useEditors } from './lib/editeurs'
import { STACKS } from '../../shared/stacks'
import GitHubAccount from './GitHubAccount'
import Projects from './Projects'
import StackLogo from './StackLogo'
import PathChip from './PathChip'
import { useTheme, type Theme as TypeTheme } from '@/components/theme'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TEMPLATES, type TicketType } from '../../shared/templates'
import { cn } from 'cn'
import { StateLabel } from '@/components/langage/etat'
import { TypeIcon } from '@/components/langage/type'
import { RowGroup, SettingsRow, EmptyRow, SettingsSection, Segments } from '@/components/langage/reglage'

type SectionId =
  | 'projets'
  | 'apparence'
  | 'github'
  | 'skills'
  | 'prompts'
  | 'dossiers'
  | 'editors'

const SECTIONS: { id: SectionId; title: string; group: string }[] = [
  { id: 'projets', title: 'Projets', group: 'Atelier' },
  { id: 'apparence', title: 'Apparence', group: 'Atelier' },
  { id: 'github', title: 'GitHub', group: 'Connexions' },
  { id: 'skills', title: 'Skills', group: 'Agents' },
  { id: 'prompts', title: 'Prompts', group: 'Agents' },
  { id: 'dossiers', title: 'Dossiers', group: 'Machine' },
  { id: 'editors', title: 'Éditeurs', group: 'Machine' },
]

/** Les pages de données : elles prennent toute la largeur. */
const FULL_WIDTH_SECTIONS: SectionId[] = ['projets']

export default function Settings({
  onClose,
  gh,
  reloadGh: reloadGh,
  reloadProjects: reloadProjects,
  projects,
  repoLinks,
  openAdd,
  removeProject,
}: {
  onClose: () => void
  gh: GhState | null
  reloadGh: () => void
  reloadProjects: () => void
  projects: Project[]
  repoLinks: Map<string, RepoLink>
  openAdd: () => void
  removeProject: (path: string) => void
}): React.JSX.Element {
  const [section, setSection] = useState<SectionId>('projets')
  const groups = [...new Set(SECTIONS.map((s) => s.group))]

  return (
    <div className="flex min-h-0 flex-1">
      {/* La navigation des réglages, façon Linear : compacte, des groupes en
          gris, une entrée de 28 px par section. */}
      <nav className="flex w-[200px] shrink-0 flex-col gap-3 border-r bg-sidebar px-2 py-2" aria-label="Sections des réglages">
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 items-center gap-2 rounded-md px-2 text-ui text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" />
          Réglages
        </button>
        {groups.map((g) => (
          <div key={g} className="flex flex-col">
            <span className="flex h-6 items-center px-2 text-note text-muted-foreground">{g}</span>
            {SECTIONS.filter((x) => x.group === g).map((x) => (
              <button
                key={x.id}
                type="button"
                aria-current={x.id === section}
                onClick={() => setSection(x.id)}
                className={cn(
                  'flex h-7 items-center rounded-md px-2 text-left text-ui outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/50',
                  x.id === section ? 'bg-sidebar-accent font-medium text-foreground' : 'text-sidebar-foreground',
                )}
              >
                {x.title}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <main className="min-h-0 flex-1 overflow-y-auto">
        {/* Deux largeurs. Une page de réglages simples garde une largeur de
            lecture, calée à gauche contre le menu ; une page de données (un
            projet : périmètres, serveurs MCP, fiche, Figma) prend toute la
            largeur, comme un tableau. */}
        <div className={cn('w-full px-8 py-6', !FULL_WIDTH_SECTIONS.includes(section) && 'max-w-[720px]')}>
          {section === 'projets' && (
            <Projects
              projects={projects}
              openAdd={openAdd}
              repoLinks={repoLinks}
              gh={gh}
              remove={removeProject}
            />
          )}
          {section === 'apparence' && <AppearanceSection />}
          {section === 'github' && (
            <SettingsSection title="GitHub">
              <GitHubAccount gh={gh} reload={reloadGh} />
            </SettingsSection>
          )}
          {section === 'skills' && <SkillsSection />}
          {section === 'prompts' && <Prompts />}
          {section === 'dossiers' && (
            <>
              <FoldersSection reloadProjects={reloadProjects} />
              <WorktreesSection />
            </>
          )}
          {section === 'editors' && <EditorsSection />}
        </div>
      </main>
    </div>
  )
}

function AppearanceSection(): React.JSX.Element {
  const { theme, persist } = useTheme()
  return (
    <SettingsSection title="Apparence">
      <RowGroup>
        <SettingsRow label="Thème" description="« Système » suit le réglage du Mac.">
          <Segments
            label="Thème"
            value={theme}
            options={[
              { id: 'light', name: 'Clair' },
              { id: 'dark', name: 'Sombre' },
              { id: 'systeme', name: 'Système' },
            ]}
            onChoose={(v: TypeTheme) => persist(v)}
          />
        </SettingsRow>
      </RowGroup>
    </SettingsSection>
  )
}

function SkillsSection(): React.JSX.Element {
  const [installedSkills, setInstalledSkills] = useState<{ name: string; origin: string }[] | null>(null)
  useEffect(() => {
    window.atelier.installedSkills().then(setInstalledSkills)
  }, [])

  const installedNames = new Set((installedSkills ?? []).map((s) => s.name))
  const missing = Object.entries(STACKS).filter(([, f]) => f.skill !== '—' && !installedNames.has(f.skill))

  return (
    <>
      {missing.length > 0 && (
        <SettingsSection title="Stacks sans skill">
          <RowGroup>
            {missing.map(([stack, f]) => (
              <SettingsRow
                key={stack}
                label={
                  <span className="flex items-center gap-2">
                    <StackLogo stack={stack} size={14} />
                    {stack}
                  </span>
                }
                description={<span className="font-mono">{f.skill}</span>}
              >
                <StateLabel state="erreur" label="Absent" />
              </SettingsRow>
            ))}
          </RowGroup>
        </SettingsSection>
      )}
      <SettingsSection title="Skills posés">
        <RowGroup>
          {(installedSkills ?? []).map((s) => (
            <SettingsRow key={s.name} label={s.name} mono>
              <span className="text-note text-muted-foreground">{s.origin}</span>
            </SettingsRow>
          ))}
          {installedSkills && installedSkills.length === 0 && <EmptyRow>Aucun skill posé.</EmptyRow>}
          {!installedSkills && <EmptyRow>Lecture…</EmptyRow>}
        </RowGroup>
      </SettingsSection>
    </>
  )
}

function FoldersSection({ reloadProjects: reloadProjects }: { reloadProjects: () => void }): React.JSX.Element {
  const [roots, setRoots] = useState<string[] | null>(null)
  const [adding, setAdding] = useState('')
  useEffect(() => {
    window.atelier.roots().then(setRoots)
  }, [])

  const persist = (l: string[]): void => {
    window.atelier.setRoots(l).then((r) => {
      setRoots(r)
      reloadProjects()
    })
  }

  return (
    <SettingsSection title="Où chercher les dépôts">
      <RowGroup>
        {(roots ?? []).map((r) => (
          <SettingsRow key={r} label={<PathChip path={r} />}>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-ui"
              onClick={() => persist((roots ?? []).filter((x) => x !== r))}
            >
              Retirer
            </Button>
          </SettingsRow>
        ))}
        {roots && roots.length === 0 && <EmptyRow>Aucun dossier.</EmptyRow>}
        {!roots && <EmptyRow>Lecture…</EmptyRow>}
        <form
          className="flex items-center gap-2 px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!adding.trim()) return
            persist([...(roots ?? []), adding.trim()])
            setAdding('')
          }}
        >
          <Input
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            placeholder="/Users/…/un-dossier"
            aria-label="Dossier à ajouter"
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!adding.trim()}>
            Ajouter
          </Button>
        </form>
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * Où les worktrees se posent, et ce qu'un worktree neuf emporte. C'est une
 * question de machine, pas de produit : chacun range son code où il veut.
 * `git worktree add` ne pose que les fichiers suivis ; les `.env*` sont
 * emportés d'office, le reste s'ajoute ici.
 */
function WorktreesSection(): React.JSX.Element {
  const [value, setValue] = useState('')
  const [effective, setEffective] = useState('')
  const [dirty, setDirty] = useState(false)
  const [carryOver, setCarryOver] = useState('')
  const [carryOverDirty, setCarryOverDirty] = useState(false)

  useEffect(() => {
    void window.atelier.worktreesRoot().then((r) => {
      setValue(r.value)
      setEffective(r.effective)
    })
    void window.atelier.graft().then(setCarryOver)
  }, [])

  return (
    <SettingsSection title="Worktrees">
      <RowGroup>
        <SettingsRow
          label="Dossier des worktrees"
          description={
            <>
              Utilisé : <span className="font-mono">{effective || '…'}/&lt;dépôt&gt;/&lt;ticket&gt;</span>
            </>
          }
        />
        <form
          className="flex items-center gap-2 px-3 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            void window.atelier.setWorktreesRoot(value).then((r) => {
              setEffective(r)
              setDirty(false)
            })
          }}
        >
          <Input
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setDirty(true)
            }}
            placeholder="~/.ignobles/worktrees"
            aria-label="Dossier des worktrees"
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!dirty}>
            Enregistrer
          </Button>
        </form>
        <SettingsRow
          label="Emporter en plus"
          description="Ce qu'aucune commande ne régénère. Les .env* le sont toujours."
        />
        <form
          className="flex items-center gap-2 px-3 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            void window.atelier.setGraft(carryOver).then(() => setCarryOverDirty(false))
          }}
        >
          <Input
            value={carryOver}
            onChange={(e) => {
              setCarryOver(e.target.value)
              setCarryOverDirty(true)
            }}
            placeholder="serviceAccount.json, .npmrc"
            aria-label="Fichiers à emporter"
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!carryOverDirty}>
            Enregistrer
          </Button>
        </form>
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * Les éditeurs trouvés, et celui qu'on ouvre d'office — ⌘K, le bouton
 * « Ouvrir » d'un ticket, le diff. Les autres restent un cran plus bas.
 */
function EditorsSection(): React.JSX.Element {
  const { editors: editors, defaultEditor: defaultEditor } = useEditors()
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    void window.atelier.editors().then(() => setLoaded(true))
  }, [])
  return (
    <SettingsSection title="Éditeurs">
      <RowGroup>
        {editors.map((e) => (
          <SettingsRow
            key={e.id}
            label={e.name}
            description={
              <span className="font-mono">
                {e.path.replace(/^\/Users\/[^/]+/, '~')}
                {e.opensAtLine ? '' : ' · sans ouverture à la ligne'}
              </span>
            }
          >
            {e.id === defaultEditor?.id ? (
              <span className="flex h-7 items-center gap-1.5 px-2 text-ui text-muted-foreground">
                <Check className="size-3.5" aria-hidden />
                Par défaut
              </span>
            ) : (
              <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => void setDefaultEditor(e.id)}>
                Choisir par défaut
              </Button>
            )}
          </SettingsRow>
        ))}
        {loaded && editors.length === 0 && <EmptyRow>Aucun éditeur connu installé.</EmptyRow>}
        {!loaded && <EmptyRow>Lecture…</EmptyRow>}
      </RowGroup>
    </SettingsSection>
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
  const [prompts, setPrompts] = useState<
    { name: string; role: string; kickoff: string; tools: string; canWrite: boolean }[]
  >([])
  const [expanded, setExpanded] = useState<string | null>('Mise au propre')

  useEffect(() => {
    void window.atelier.promptsPreview(type).then(setPrompts)
  }, [type])

  return (
    <SettingsSection
      title="Prompts des sessions"
      action={
        <Segments
          label="Type de ticket"
          value={type}
          options={TEMPLATES.map((x) => ({ id: x.id, name: x.name, icon: <TypeIcon type={x.id} className="size-3" /> }))}
          onChoose={setType}
        />
      }
    >
      {/* Le rôle part en prompt système : il ne se lit nulle part ailleurs. */}
      <RowGroup>
        {prompts.map((r) => {
          const isExpanded = expanded === r.name
          return (
            <div key={r.name}>
              <button
                onClick={() => setExpanded(isExpanded ? null : r.name)}
                aria-expanded={isExpanded}
                className="flex h-10 w-full items-center gap-2.5 px-3 text-left hover:bg-accent/50"
              >
                <ChevronRight
                  className={cn('size-3.5 shrink-0 text-trait transition-transform', isExpanded && 'rotate-90')}
                />
                <span className="flex-1 text-ui font-medium">{r.name}</span>
                {/* Qui peut écrire dans le dépôt : l'information la plus lourde
                    de conséquence de toute cette page. */}
                {r.canWrite && (
                  <span className="flex items-center gap-1 text-note text-muted-foreground">
                    <PenLine className="size-3" />
                    écrit dans le dépôt
                  </span>
                )}
                <span className="w-24 text-right font-mono text-note text-muted-foreground">
                  {r.role.length.toLocaleString('fr-FR')} signes
                </span>
              </button>

              {isExpanded && (
                <div className="flex flex-col gap-3 border-t px-3 py-3">
                  {r.kickoff !== '' ? (
                    <PromptBlock title="Consigne de départ (argument)">{r.kickoff}</PromptBlock>
                  ) : (
                    <p className="text-note text-muted-foreground">Pas de consigne de départ.</p>
                  )}
                  <PromptBlock title="Rôle (prompt système)">{r.role}</PromptBlock>
                  <PromptBlock title="Outils autorisés">{r.tools}</PromptBlock>
                </div>
              )}
            </div>
          )
        })}
      </RowGroup>
    </SettingsSection>
  )
}

function PromptBlock({ title: title, children }: { title: string; children: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-note text-muted-foreground">{title}</span>
      <pre className="max-h-[22rem] overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted px-3 py-2 font-mono text-note">
        {children}
      </pre>
    </div>
  )
}
