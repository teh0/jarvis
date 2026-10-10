import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, PenLine } from 'lucide-react'
import type { GhState, Project, RepoLink } from '../../shared/types'
import { choisirDefaut, useEditeurs } from './lib/editeurs'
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
import { Etat } from '@/components/langage/etat'
import { IconeType } from '@/components/langage/type'
import { Cadre, LigneReglage, LigneVide, SectionReglage, Segments } from '@/components/langage/reglage'

type SectionId =
  | 'projets'
  | 'apparence'
  | 'github'
  | 'skills'
  | 'prompts'
  | 'dossiers'
  | 'editors'

const SECTIONS: { id: SectionId; title: string; groupe: string }[] = [
  { id: 'projets', title: 'Projets', groupe: 'Atelier' },
  { id: 'apparence', title: 'Apparence', groupe: 'Atelier' },
  { id: 'github', title: 'GitHub', groupe: 'Connexions' },
  { id: 'skills', title: 'Skills', groupe: 'Agents' },
  { id: 'prompts', title: 'Prompts', groupe: 'Agents' },
  { id: 'dossiers', title: 'Dossiers', groupe: 'Machine' },
  { id: 'editors', title: 'Éditeurs', groupe: 'Machine' },
]

/** Les pages de données : elles prennent toute la largeur. */
const PLEINE_LARGEUR: SectionId[] = ['projets']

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
            {SECTIONS.filter((x) => x.groupe === g).map((x) => (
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
        <div className={cn('w-full px-8 py-6', !PLEINE_LARGEUR.includes(section) && 'max-w-[720px]')}>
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
            <SectionReglage titre="GitHub">
              <GitHubAccount gh={gh} recharger={rechargerGh} />
            </SectionReglage>
          )}
          {section === 'skills' && <SkillsSection />}
          {section === 'prompts' && <Prompts />}
          {section === 'dossiers' && (
            <>
              <FoldersSection rechargerProjets={rechargerProjets} />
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
    <SectionReglage titre="Apparence">
      <Cadre>
        <LigneReglage libelle="Thème" description="« Système » suit le réglage du Mac.">
          <Segments
            etiquette="Thème"
            valeur={theme}
            options={[
              { id: 'light', nom: 'Clair' },
              { id: 'dark', nom: 'Sombre' },
              { id: 'systeme', nom: 'Système' },
            ]}
            surChoix={(v: TypeTheme) => persist(v)}
          />
        </LigneReglage>
      </Cadre>
    </SectionReglage>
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
    <>
      {missing.length > 0 && (
        <SectionReglage titre="Stacks sans skill">
          <Cadre>
            {missing.map(([stack, f]) => (
              <LigneReglage
                key={stack}
                libelle={
                  <span className="flex items-center gap-2">
                    <StackLogo stack={stack} size={14} />
                    {stack}
                  </span>
                }
                description={<span className="font-mono">{f.skill}</span>}
              >
                <Etat etat="erreur" libelle="Absent" />
              </LigneReglage>
            ))}
          </Cadre>
        </SectionReglage>
      )}
      <SectionReglage titre="Skills posés">
        <Cadre>
          {(poses ?? []).map((s) => (
            <LigneReglage key={s.name} libelle={s.name} mono>
              <span className="text-note text-muted-foreground">{s.ou}</span>
            </LigneReglage>
          ))}
          {poses && poses.length === 0 && <LigneVide>Aucun skill posé.</LigneVide>}
          {!poses && <LigneVide>Lecture…</LigneVide>}
        </Cadre>
      </SectionReglage>
    </>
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
    <SectionReglage titre="Où chercher les dépôts">
      <Cadre>
        {(roots ?? []).map((r) => (
          <LigneReglage key={r} libelle={<PathChip path={r} />}>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-ui"
              onClick={() => persist((roots ?? []).filter((x) => x !== r))}
            >
              Retirer
            </Button>
          </LigneReglage>
        ))}
        {roots && roots.length === 0 && <LigneVide>Aucun dossier.</LigneVide>}
        {!roots && <LigneVide>Lecture…</LigneVide>}
        <form
          className="flex items-center gap-2 px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!adding.trim()) return
            persist([...(roots ?? []), adding.trim()])
            setAjout('')
          }}
        >
          <Input
            value={adding}
            onChange={(e) => setAjout(e.target.value)}
            placeholder="/Users/…/un-dossier"
            aria-label="Dossier à ajouter"
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!adding.trim()}>
            Ajouter
          </Button>
        </form>
      </Cadre>
    </SectionReglage>
  )
}

/**
 * Où les worktrees se posent, et ce qu'un worktree neuf emporte. C'est une
 * question de machine, pas de produit : chacun range son code où il veut.
 * `git worktree add` ne pose que les fichiers suivis ; les `.env*` sont
 * emportés d'office, le reste s'ajoute ici.
 */
function WorktreesSection(): React.JSX.Element {
  const [value, setValeur] = useState('')
  const [effectif, setEffectif] = useState('')
  const [touche, setTouche] = useState(false)
  const [greffe, setGreffe] = useState('')
  const [greffeTouchee, setGreffeTouchee] = useState(false)

  useEffect(() => {
    void window.atelier.worktreesRoot().then((r) => {
      setValeur(r.value)
      setEffectif(r.effectif)
    })
    void window.atelier.greffe().then(setGreffe)
  }, [])

  return (
    <SectionReglage titre="Worktrees">
      <Cadre>
        <LigneReglage
          libelle="Dossier des worktrees"
          description={
            <>
              Utilisé : <span className="font-mono">{effectif || '…'}/&lt;dépôt&gt;/&lt;ticket&gt;</span>
            </>
          }
        />
        <form
          className="flex items-center gap-2 px-3 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            void window.atelier.setWorktreesRoot(value).then((r) => {
              setEffectif(r)
              setTouche(false)
            })
          }}
        >
          <Input
            value={value}
            onChange={(e) => {
              setValeur(e.target.value)
              setTouche(true)
            }}
            placeholder="~/.ignobles/worktrees"
            aria-label="Dossier des worktrees"
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!touche}>
            Enregistrer
          </Button>
        </form>
        <LigneReglage
          libelle="Emporter en plus"
          description="Ce qu'aucune commande ne régénère. Les .env* le sont toujours."
        />
        <form
          className="flex items-center gap-2 px-3 pb-2"
          onSubmit={(e) => {
            e.preventDefault()
            void window.atelier.setGreffe(greffe).then(() => setGreffeTouchee(false))
          }}
        >
          <Input
            value={greffe}
            onChange={(e) => {
              setGreffe(e.target.value)
              setGreffeTouchee(true)
            }}
            placeholder="serviceAccount.json, .npmrc"
            aria-label="Fichiers à emporter"
            className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
          />
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!greffeTouchee}>
            Enregistrer
          </Button>
        </form>
      </Cadre>
    </SectionReglage>
  )
}

/**
 * Les éditeurs trouvés, et celui qu'on ouvre d'office — ⌘K, le bouton
 * « Ouvrir » d'un ticket, le diff. Les autres restent un cran plus bas.
 */
function EditorsSection(): React.JSX.Element {
  const { liste, defaut } = useEditeurs()
  const [lu, setLu] = useState(false)
  useEffect(() => {
    void window.atelier.editors().then(() => setLu(true))
  }, [])
  return (
    <SectionReglage titre="Éditeurs">
      <Cadre>
        {liste.map((e) => (
          <LigneReglage
            key={e.id}
            libelle={e.name}
            description={
              <span className="font-mono">
                {e.path.replace(/^\/Users\/[^/]+/, '~')}
                {e.ligne ? '' : ' · sans ouverture à la ligne'}
              </span>
            }
          >
            {e.id === defaut?.id ? (
              <span className="flex h-7 items-center gap-1.5 px-2 text-ui text-muted-foreground">
                <Check className="size-3.5" aria-hidden />
                Par défaut
              </span>
            ) : (
              <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => void choisirDefaut(e.id)}>
                Choisir par défaut
              </Button>
            )}
          </LigneReglage>
        ))}
        {lu && liste.length === 0 && <LigneVide>Aucun éditeur connu installé.</LigneVide>}
        {!lu && <LigneVide>Lecture…</LigneVide>}
      </Cadre>
    </SectionReglage>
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
    { nom: string; role: string; consigne: string; outils: string; ecrit: boolean }[]
  >([])
  const [ouvert, setOuvert] = useState<string | null>('Mise au propre')

  useEffect(() => {
    void window.atelier.promptsApercu(type).then(setTout)
  }, [type])

  return (
    <SectionReglage
      titre="Prompts des sessions"
      action={
        <Segments
          etiquette="Type de ticket"
          valeur={type}
          options={TEMPLATES.map((x) => ({ id: x.id, nom: x.name, icone: <IconeType type={x.id} className="size-3" /> }))}
          surChoix={setType}
        />
      }
    >
      {/* Le rôle part en prompt système : il ne se lit nulle part ailleurs. */}
      <Cadre>
        {tout.map((r) => {
          const deplie = ouvert === r.nom
          return (
            <div key={r.nom}>
              <button
                onClick={() => setOuvert(deplie ? null : r.nom)}
                aria-expanded={deplie}
                className="flex h-10 w-full items-center gap-2.5 px-3 text-left hover:bg-accent/50"
              >
                <ChevronRight
                  className={cn('size-3.5 shrink-0 text-trait transition-transform', deplie && 'rotate-90')}
                />
                <span className="flex-1 text-ui font-medium">{r.nom}</span>
                {/* Qui peut écrire dans le dépôt : l'information la plus lourde
                    de conséquence de toute cette page. */}
                {r.ecrit && (
                  <span className="flex items-center gap-1 text-note text-muted-foreground">
                    <PenLine className="size-3" />
                    écrit dans le dépôt
                  </span>
                )}
                <span className="w-24 text-right font-mono text-note text-muted-foreground">
                  {r.role.length.toLocaleString('fr-FR')} signes
                </span>
              </button>

              {deplie && (
                <div className="flex flex-col gap-3 border-t px-3 py-3">
                  {r.consigne !== '' ? (
                    <Bout titre="Consigne de départ (argument)">{r.consigne}</Bout>
                  ) : (
                    <p className="text-note text-muted-foreground">Pas de consigne de départ.</p>
                  )}
                  <Bout titre="Rôle (prompt système)">{r.role}</Bout>
                  <Bout titre="Outils autorisés">{r.outils}</Bout>
                </div>
              )}
            </div>
          )
        })}
      </Cadre>
    </SectionReglage>
  )
}

function Bout({ titre, children }: { titre: string; children: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-note text-muted-foreground">{titre}</span>
      <pre className="max-h-[22rem] overflow-auto whitespace-pre-wrap break-words rounded-md border bg-muted px-3 py-2 font-mono text-note">
        {children}
      </pre>
    </div>
  )
}
