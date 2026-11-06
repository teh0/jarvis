// The files a mission's agents write, read live from git.
import { useEffect, useMemo, useState } from 'react'
import { onGitChange } from '@/lib/gitWatch'
import type { TrailEvent } from '../../../../shared/trail'
import type { MissionView } from '../../../../shared/entities'
import { t } from '../../../../shared/i18n'
import { ChangeCard } from '@/components/conversation/changes'
import { rowStates } from '@/components/ui/row'
import { Pressable } from '@/components/ui/pressable'
import { EmptyState } from '@/components/ui/empty-state'
import { cn } from 'cn'

/**
 * A feed line opened: a small terminal — its command with the paths made short and its result in words, its
 * output in a dark frame of its own —, or a file's change with its lines, green and red as in Modifs.
 */
/**
 * The files the mission's agents are writing, live (Theo, 2026-10-22: shown as Jarvis already shows them,
 * no need to show everything): each change as the conversation shows one — the file, its count, its first lines
 * coloured —, the newest on top, with who wrote it and when.
 */
/** A path outside the mission's folder, as one reads it: its repository's folder and on, the home and worktrees folders cut. */
const shortPath = (p: string): string => p.replace(/^\/Users\/[^/]+\//, '~/').replace(/^~\/\.jarvis[^/]*\/worktrees\//, '').replace(/^~\/Sites\/(?:[^/]+\/)*?(?=[^/]+\/(?:src|apps|packages|terraform|k8s|docs|\.jarvis)\b)/, '')

export function LiveFiles({ mission: m, events, cwd }: { mission: MissionView; events: TrailEvent[]; cwd: string }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd, events, m.session)
  if (files.length === 0) return <EmptyState inline className="px-4">{t('mission.filesEmpty')}</EmptyState>
  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto px-4 py-4">
      {files.map((x) => (
        <div key={x.path} className="anim-arrive flex min-w-0 flex-col">
          <span className="pb-1 text-xs text-subtle tabular-nums">
            {x.at ? new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : t('mission.filesBefore')}
            {' · '}
            {x.outside ? t('mission.filesElsewhere') : x.committed ? t('mission.filesCommitted') : t('mission.filesUncommitted')}
          </span>
          <ChangeCard file={x.outside ? shortPath(x.path) : x.path} path={x.outside ? x.path : `${m.folder || cwd}/${x.path}`} lines={x.lines} />
        </div>
      ))}
    </div>
  )
}

/**
 * The files the mission changed, one row each — its path in mono, its `+n −m` in the diff's colours, when —, the
 * newest on top: the live pane's right side, every change in sight; a click opens it whole in 'Files'.
 */
export function LiveFileList({ mission: m, cwd, events, onOpen }: { mission: MissionView; cwd: string; events?: TrailEvent[]; onOpen: () => void }): React.JSX.Element {
  const files = useLiveFiles(m.folder || cwd, events, m.session)
  if (files.length === 0) return <EmptyState inline className="px-4">{t('mission.filesEmptyShort')}</EmptyState>
  return <FileRows files={files.map((x) => ({ path: x.outside ? shortPath(x.path) : x.path, title: x.path, plus: x.lines.filter((l) => l.sign === '+').length, minus: x.lines.filter((l) => l.sign === '-').length, at: x.at }))} onOpen={() => onOpen()} />
}

/** The rows of changed files (see LiveFileList, a turn's changes): the path, its count, its time; no icon. `current`: the one open beside. */
export function FileRows({ files, onOpen, current }: { files: { path: string; title?: string; plus: number; minus: number; at: number }[]; onOpen?: (path: string) => void; current?: string }): React.JSX.Element {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto py-1">
      {files.map((x) => (
        <Pressable key={x.path} onClick={() => onOpen?.(x.path)} title={x.title ?? x.path} aria-current={current === x.path || undefined} className={cn(rowStates(current === x.path), 'anim-arrive flex h-7 min-w-0 shrink-0 items-center gap-2 px-4 text-left font-mono text-xs text-default')}>
          <span className="min-w-0 flex-1 truncate">{x.path}</span>
          <span className="shrink-0 tabular-nums">
            <span className="text-success-text">+{x.plus}</span> <span className="text-danger-text">−{x.minus}</span>
          </span>
          {x.at > 0 && <span className="shrink-0 text-faint tabular-nums">{new Date(x.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>}
        </Pressable>
      ))}
    </div>
  )
}

type LiveFile = { path: string; at: number; committed: boolean; lines: { sign: '+' | '-' | ' '; text: string }[]; /** written outside the mission's folder (another repository): `path` is absolute */ outside?: boolean }

/**
 * The files the mission changed, read from its folder and git, not from the agents' tools (Theo, 2026-10-23: no
 * changed file showed live; make it robust): an agent that writes through a script, a
 * formatter or a generator changes files all the same. Each time its git moves (lib/gitWatch.ts), the branch against main
 * and what lies uncommitted;
 * a file whose count of lines changed is seen anew goes on top with the time it was seen. Its lines: what is
 * uncommitted when there is some — the work as it happens —, else what the branch brings.
 */
function useLiveFiles(cwd: string, events: TrailEvent[] = [], session = ''): LiveFile[] {
  const fromGit = useGitFiles(cwd)
  // What the agents wrote outside the mission's folder — another repository of the project, a worktree of it —, which
  // its git can't see (Theo, 2026-10-24: the files, live): told by the hooks, each file its last change.
  const outside = useMemo(() => {
    const byFile = new Map<string, LiveFile>()
    for (const e of events) {
      if (e.kind !== 'edit' || !e.file || (cwd && e.file.startsWith(`${cwd}/`)) || (session && e.session && e.session !== session)) continue
      const lines = (e.hunks ?? []).flatMap((h) => h.lines.map((l) => ({ sign: (l[0] === '+' || l[0] === '-' ? l[0] : ' ') as '+' | '-' | ' ', text: l.slice(1) })))
      const was = byFile.get(e.file)
      byFile.set(e.file, { path: e.file, at: e.at, committed: false, outside: true, lines: was ? [...was.lines, ...lines].slice(-400) : lines })
    }
    return [...byFile.values()]
  }, [events, cwd, session])
  return useMemo(() => [...fromGit, ...outside].sort((a, b) => b.at - a.at || a.path.localeCompare(b.path)), [fromGit, outside])
}

/** The mission's folder against its base, read again when its git moves: see useLiveFiles. */
function useGitFiles(cwd: string): LiveFile[] {
  const [files, setFiles] = useState<LiveFile[]>([])
  useEffect(() => {
    if (!cwd) return
    let alive = true
    const seen = new Map<string, { sig: string; at: number; lines: LiveFile['lines']; committed: boolean }>()
    let first = true
    const read = async (): Promise<void> => {
      const d = await window.atelier.repoBranchDiff(cwd).catch(() => null)
      if (!alive || !d) return
      const now = Date.now()
      const loose = new Map(d.uncommitted.map((f) => [f.path, f]))
      const all = new Set([...d.files.map((f) => f.path), ...loose.keys()])
      const branch = new Map(d.files.map((f) => [f.path, f]))
      for (const path of all.keys()) {
        const u = loose.get(path)
        const c = branch.get(path)
        const sig = `${c ? `${c.additions}/${c.deletions}` : ''}|${u ? `${u.additions}/${u.deletions}` : ''}`
        const was = seen.get(path)
        if (was && was.sig === sig) continue
        const diff = await window.atelier.repoFileDiff(cwd, path, u ? 'worktree' : 'branch').catch(() => ({ text: '' }))
        if (!alive) return
        const lines = diff.text
          .split('\n')
          .filter((l) => !l.startsWith('@@') && !l.startsWith('\\'))
          .map((l) => ({ sign: (l[0] === '+' || l[0] === '-' ? l[0] : ' ') as '+' | '-' | ' ', text: l.slice(1) }))
        seen.set(path, { sig, at: first ? 0 : now, lines, committed: !u })
      }
      for (const path of [...seen.keys()]) if (!all.has(path)) seen.delete(path)
      first = false
      setFiles(
        [...seen.entries()]
          .map(([path, x]) => ({ path, at: x.at, committed: x.committed, lines: x.lines }))
          .sort((a, b) => b.at - a.at || a.path.localeCompare(b.path)),
      )
    }
    void read()
    const off = onGitChange(cwd, () => void read())
    return () => {
      alive = false
      off()
    }
  }, [cwd])
  return files
}
