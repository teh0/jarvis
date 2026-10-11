import { useEffect, useState } from 'react'
import { ChevronRight, GitCommitHorizontal, SquareArrowOutUpRight } from 'lucide-react'
import { cn } from 'cn'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Copyable, RelativeTime } from '@/components/langage/divers'
import type { BranchDiff, ChangedFile } from '../../shared/types'
import { openAtLine, useEditors } from './lib/editeurs'

/**
 * L'onglet Modifs : le diff de la branche du ticket, comme « Files changed »
 * sur une PR GitHub. Les totaux (commits, `+N −M`) sont dans l'en-tête du
 * ticket ; ils ne se répètent ni dans l'onglet ni ici. Les commits depuis la base, puis les fichiers avec leur
 * `+N −M`, chacun dépliable vers son diff ; ce qui n'est pas commité vient à
 * part, et seulement s'il y en a. Voir docs/design/langage.md, « Diff ».
 *
 * Il sert à VÉRIFIER : le plan dit ce qu'il touchera, cet écran dit ce qui a
 * bougé pour de vrai, lu par `git` — la même vérité que celle de l'agent.
 */
export default function Changes({ cwd }: { cwd: string }): React.JSX.Element {
  const [d, setD] = useState<BranchDiff | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!cwd) return
    let alive = true
    const read = (): void => {
      void window.atelier.repoBranchDiff(cwd).then((r) => {
        if (!alive) return
        setD(r)
        setLoaded(true)
      })
    }
    read()
    const t = setInterval(read, 5000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [cwd])

  if (!loaded) return <Notice>Lecture du dépôt…</Notice>
  if (!d) return <Notice>Pas de dépôt git dans ce dossier.</Notice>

  const empty = d.commits.length === 0 && d.files.length === 0 && d.uncommitted.length === 0

  return (
    <ScrollArea className="min-h-0 w-full flex-1">
      {empty && <Notice>Rien de changé depuis {d.base}.</Notice>}

      {d.commits.length > 0 && (
        <Section title="Commits" n={d.commits.length} note={`depuis ${d.base}`}>
          {d.commits.map((c) => (
            <div key={c.hash} className="flex h-8 items-center gap-2.5 px-4 hover:bg-accent/50">
              <GitCommitHorizontal className="size-3.5 shrink-0 text-trait" aria-hidden />
              <Copyable text={c.hash} title="Copier le hash complet" className="-mx-1 shrink-0">
                {c.short}
              </Copyable>
              <span className="min-w-0 flex-1 truncate text-ui">{c.subject}</span>
              <RelativeTime date={c.date} />
            </div>
          ))}
        </Section>
      )}

      {d.files.length > 0 && (
        <Section
          title="Fichiers modifiés"
          n={d.files.length}
          note={d.commits.length === 0 ? `depuis ${d.base}` : undefined}
        >
          {d.files.map((f) => (
            <FileRow key={f.path} cwd={cwd} f={f} source="branche" />
          ))}
        </Section>
      )}

      {d.uncommitted.length > 0 && (
        <Section title="Non commité" n={d.uncommitted.length}>
          {d.uncommitted.map((f) => (
            <FileRow key={f.path} cwd={cwd} f={f} source="travail" />
          ))}
        </Section>
      )}
    </ScrollArea>
  )
}

/** Un état vide ou un message : une ligne sobre. */
function Notice({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="px-4 py-3 text-ui text-muted-foreground">{children}</p>
}

function Section({
  title: title,
  n,
  note,
  children,
}: {
  title: string
  n: number
  /** à droite de l'en-tête : la base de comparaison */
  note?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section>
      <h3 className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b bg-muted px-4 text-note font-medium">
        {title}
        <span className="font-mono font-normal tabular-nums text-muted-foreground">{n}</span>
        {note && <span className="ml-auto font-normal text-muted-foreground">{note}</span>}
      </h3>
      <div className="flex flex-col">{children}</div>
    </section>
  )
}

/** `+12 −3`, le vert et le rouge du diff — leur seul usage hors des états. */
function DiffStat({ additions: additions, deletions: deletions }: { additions: number; deletions: number }): React.JSX.Element {
  return (
    <span className="inline-flex shrink-0 gap-1.5 font-mono text-note tabular-nums">
      <span className="text-diff-ajout-texte">+{additions}</span>
      <span className="text-diff-retrait-texte">−{deletions}</span>
    </span>
  )
}

const STATUS_LABEL: Record<ChangedFile['status'], string> = {
  A: 'ajouté',
  M: 'modifié',
  D: 'supprimé',
  '?': 'non suivi',
}

function FileRow({
  cwd,
  f,
  source: source,
}: {
  cwd: string
  f: ChangedFile
  source: 'branche' | 'travail'
}): React.JSX.Element {
  const [expanded, setExpanded] = useState(false)
  const dir = f.path.split('/').slice(0, -1).join('/')
  const name = f.path.split('/').pop()
  // La ligne du premier changement, lue à la demande : un fichier replié n'a
  // pas encore son diff.
  const openAtFirstChange = async (): Promise<void> => {
    const r = await window.atelier.repoFileDiff(cwd, f.path, source)
    const firstLine = parseDiff(r.text).find((l) => l.target !== undefined)?.target ?? 1
    void openAtLine(`${cwd}/${f.path}`, firstLine)
  }
  return (
    <div className="border-b last:border-b-0">
      <div className="group/fichier flex h-8 items-center pr-2 hover:bg-accent/50">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          title={f.path}
          className="flex h-8 min-w-0 flex-1 items-center gap-2 pl-4 pr-2 text-left outline-none focus-visible:bg-accent"
        >
          <ChevronRight
            className={cn('size-3.5 shrink-0 text-trait transition-transform', expanded && 'rotate-90')}
            aria-hidden
          />
          <span
            className="w-3 shrink-0 font-mono text-note text-muted-foreground"
            title={STATUS_LABEL[f.status]}
            aria-label={STATUS_LABEL[f.status]}
          >
            {f.status === '?' ? 'U' : f.status}
          </span>
          <span
            className={cn(
              'min-w-0 flex-1 truncate font-mono text-note',
              f.status === 'D' && 'text-muted-foreground line-through',
            )}
          >
            {dir && <span className="text-muted-foreground">{dir}/</span>}
            {name}
          </span>
          <DiffStat additions={f.additions} deletions={f.deletions} />
        </button>
        {f.status !== 'D' && <EditorButton line={null} onClick={() => void openAtFirstChange()} groupe="fichier" />}
      </div>
      {expanded && <DiffBlock cwd={cwd} path={f.path} source={source} refreshKey={`${f.additions}:${f.deletions}`} />}
    </div>
  )
}

type DiffLine = {
  oldLine: number | null
  newLine: number | null
  kind: ' ' | '+' | '-' | '@'
  text: string
  /** sur un en-tête de bloc : la ligne du nouveau fichier où commence le changement */
  target?: number
}

/** Le diff unifié en lignes numérotées ; chaque en-tête de bloc sait où mène son premier changement. */
function parseDiff(text: string): DiffLine[] {
  const lines: DiffLine[] = []
  if (!text.startsWith('@@')) return lines
  let a = 0
  let n = 0
  let hunk: DiffLine | null = null
  for (const l of text.split('\n')) {
    if (l.startsWith('@@')) {
      const m = /@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(l)
      a = m ? Number(m[1]) : a
      n = m ? Number(m[2]) : n
      hunk = { oldLine: null, newLine: null, kind: '@', text: l, target: n }
      lines.push(hunk)
      continue
    }
    if (l.startsWith('\\')) continue
    // Le premier + ou − du bloc : c'est là qu'on veut atterrir, pas sur le
    // contexte qui le précède.
    if (hunk && (l.startsWith('+') || l.startsWith('-'))) {
      hunk.target = Math.max(1, n)
      hunk = null
    }
    if (l.startsWith('+')) lines.push({ oldLine: null, newLine: n++, kind: '+', text: l.slice(1) })
    else if (l.startsWith('-')) lines.push({ oldLine: a++, newLine: null, kind: '-', text: l.slice(1) })
    else lines.push({ oldLine: a++, newLine: n++, kind: ' ', text: l.slice(1) })
  }
  return lines
}

/**
 * « Ouvrir dans l'éditeur » : un bouton-icône qui n'apparaît qu'au survol de sa
 * ligne (ou au clavier), vers l'éditeur par défaut et à la bonne ligne quand
 * il sait s'y rendre (`code -g`, `zed f:l`, `webstorm --line`).
 */
function EditorButton({
  line: line,
  onClick: onClick,
  groupe,
}: {
  line: number | null
  onClick: () => void
  groupe: 'fichier' | 'bloc'
}): React.JSX.Element | null {
  const { defaultEditor: defaultEditor } = useEditors()
  if (!defaultEditor) return null
  const title =
    `Ouvrir dans ${defaultEditor.name}` +
    (defaultEditor.opensAtLine ? (line === null ? ' au premier changement' : ` à la ligne ${line}`) : '')
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      title={title}
      aria-label={title}
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded font-sans text-muted-foreground opacity-0 outline-none hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/50',
        groupe === 'fichier' ? 'group-hover/fichier:opacity-100' : 'size-5 group-hover/bloc:opacity-100',
      )}
    >
      <SquareArrowOutUpRight className="size-3.5" aria-hidden />
    </button>
  )
}

/**
 * Le diff unifié d'un fichier, lu quand on le déplie : numéros de ligne
 * ancien / nouveau, fond vert ou rouge discret, l'en-tête de bloc en gris.
 */
function DiffBlock({
  cwd,
  path: path,
  source: source,
  refreshKey: refreshKey,
}: {
  cwd: string
  path: string
  source: 'branche' | 'travail'
  /** change quand le fichier bouge : on relit */
  refreshKey: string
}): React.JSX.Element {
  const [r, setR] = useState<{ text: string; truncated: boolean } | null>(null)
  useEffect(() => {
    let alive = true
    void window.atelier.repoFileDiff(cwd, path, source).then((x) => alive && setR(x))
    return () => {
      alive = false
    }
  }, [cwd, path, source, refreshKey])

  if (!r) return <p className="px-4 pb-2 text-note text-muted-foreground">Lecture…</p>
  if (r.text === '') return <p className="px-4 pb-2 text-note text-muted-foreground">Pas de diff texte.</p>
  if (!r.text.startsWith('@@'))
    return <p className="px-4 pb-2 text-note text-muted-foreground">{r.text}</p>

  const lines = parseDiff(r.text)
  const filePath = `${cwd}/${path}`

  return (
    <div className="overflow-x-auto border-t bg-background font-mono text-note">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((l, i) => (
            <tr
              key={i}
              className={cn(
                l.kind === '+' && 'bg-diff-ajout-fond',
                l.kind === '-' && 'bg-diff-retrait-fond',
                l.kind === '@' && 'bg-muted text-muted-foreground',
              )}
            >
              <td className="w-10 select-none px-2 text-right align-top text-muted-foreground">{l.oldLine ?? ''}</td>
              <td className="w-10 select-none px-2 text-right align-top text-muted-foreground">{l.newLine ?? ''}</td>
              <td
                className={cn(
                  'w-4 select-none text-center align-top',
                  l.kind === '+' && 'text-diff-ajout-texte',
                  l.kind === '-' && 'text-diff-retrait-texte',
                )}
              >
                {l.kind === '@' || l.kind === ' ' ? '' : l.kind === '-' ? '−' : '+'}
              </td>
              <td className="whitespace-pre pr-4 leading-5">
                {l.kind === '@' ? (
                  <span className="group/bloc flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate">{l.text}</span>
                    {l.target !== undefined && (
                      <EditorButton
                        line={l.target}
                        onClick={() => void openAtLine(filePath, l.target ?? 1)}
                        groupe="bloc"
                      />
                    )}
                  </span>
                ) : (
                  l.text
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.truncated && (
        <p className="border-t px-4 py-1.5 font-sans text-note text-muted-foreground">
          Diff coupé à 1 500 lignes.
        </p>
      )}
    </div>
  )
}
