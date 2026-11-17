import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { declaredProjects, dropLegacyFigmaFile, figmaFileAccounts, legacyFigmaFiles, setFigmaFileAccount } from './db.js'
import { parseFoundation } from './foundation.js'
import { addFigmaEntry, removeFigmaEntry } from './foundationFigma.js'
import { fileKeyOf, isFigmaLink, nameFromLink, nodeIdOf, type FigmaFile } from '../shared/figma.js'
import { t } from '../shared/i18n/index.js'

/**
 * A project's Figma files, one list: its foundation's `figma:` (`.jarvis/jarvis.yaml`, in the repo, shared with the
 * team and read by the sessions). Jarvis keeps only what is the person's: which of their Figma accounts reads which
 * file (`figma_file_account`, by file key). Settings › Project › Figma edits the yaml (main/foundationFigma.ts: the
 * entry's lines only), left uncommitted like any change of the project's files.
 *
 * The links Jarvis kept in its base before (`figma_file`) are copied into the project's `jarvis.yaml` once, when it
 * has one, then leave the base; a project without one keeps them there, shown and read as before, until it has.
 */

const foundationFile = (project: string): string => join(project, '.jarvis', 'jarvis.yaml')

const isDeclared = (project: string): boolean => declaredProjects().some((p) => p.path === project)

/** Write the file whole or not at all. */
function writeFoundation(project: string, text: string): void {
  const file = foundationFile(project)
  const tmp = `${file}.jarvis-${process.pid}.tmp`
  writeFileSync(tmp, text)
  renameSync(tmp, file)
}

/** Is the link already in the list: the same url, or the whole file it points into. */
const listed = (entries: { url: string }[], link: string): boolean =>
  entries.some((e) => e.url === link.trim() || (fileKeyOf(e.url) !== '' && fileKeyOf(e.url) === fileKeyOf(link) && !nodeIdOf(link)))

/**
 * Copy the project's links of before into its `jarvis.yaml`, those it misses, with their account; then forget them.
 * Once: nothing is left to copy after. Without a `jarvis.yaml`, or one that doesn't read, they stay where they are.
 */
export function migrateFigmaLinks(project: string, log: (line: string) => void = (l) => console.log(l)): void {
  const rows = legacyFigmaFiles(project)
  if (rows.length === 0 || !isDeclared(project) || !existsSync(foundationFile(project))) return
  try {
    const before = readFileSync(foundationFile(project), 'utf8')
    let text = before
    const chosen = figmaFileAccounts()
    const copied: string[] = []
    for (const r of rows) {
      if (!listed(parseFoundation(text).figma, r.link)) {
        text = addFigmaEntry(text, { name: r.name || nameFromLink(r.link), url: r.link, note: '' })
        copied.push(r.name || r.link)
      }
      const key = fileKeyOf(r.link)
      if (key && r.account != null && !chosen.has(key)) setFigmaFileAccount(key, r.account)
    }
    if (text !== before) writeFoundation(project, text)
    for (const r of rows) dropLegacyFigmaFile(r.id)
    log(`[atelier] figma: ${rows.length} link(s) of the base for ${project} — ${copied.length > 0 ? `copied into .jarvis/jarvis.yaml: ${copied.join(', ')}` : 'already in .jarvis/jarvis.yaml'}`)
  } catch (e) {
    log(`[atelier] figma: the links of ${project} stay in the base, jarvis.yaml untouched: ${e instanceof Error ? e.message : String(e)}`)
  }
}

/** Every declared project's links of before, at start. */
export function migrateAllFigmaLinks(log?: (line: string) => void): void {
  for (const project of new Set(legacyFigmaFiles().map((r) => r.project))) migrateFigmaLinks(project, log)
}

/** The project's Figma files: its `jarvis.yaml`'s, each with the account that reads it; then any link of before still waiting. */
export function projectFigmaFiles(project: string): FigmaFile[] {
  if (!project) return []
  migrateFigmaLinks(project)
  const chosen = figmaFileAccounts()
  const accountOf = (link: string): number | null => chosen.get(fileKeyOf(link)) ?? null
  let entries: { name: string; url: string; note: string }[] = []
  try {
    const file = foundationFile(project)
    entries = existsSync(file) ? parseFoundation(readFileSync(file, 'utf8')).figma : []
  } catch {
    entries = []
  }
  return [
    ...entries.map((e) => ({ name: e.name || nameFromLink(e.url), link: e.url, note: e.note, account: accountOf(e.url) })),
    ...legacyFigmaFiles(project).map((r) => ({ name: r.name, link: r.link, note: '', account: accountOf(r.link) ?? r.account, pending: true })),
  ]
}

/** Link a Figma file to the project: an entry of its `jarvis.yaml`, and the account that reads it. */
export function addProjectFigmaFile(project: string, name: string, link: string, account: number | null): FigmaFile[] {
  const url = link.trim()
  if (!isFigmaLink(url)) throw new Error(t('main.db.notFigmaLink'))
  if (!isDeclared(project) || !existsSync(foundationFile(project))) throw new Error(t('main.figmaLinks.noFoundation'))
  const before = readFileSync(foundationFile(project), 'utf8')
  const after = addFigmaEntry(before, { name: name.trim() || nameFromLink(url), url, note: '' })
  if (after !== before) writeFoundation(project, after)
  if (account !== null && fileKeyOf(url)) setFigmaFileAccount(fileKeyOf(url), account)
  return projectFigmaFiles(project)
}

/** Unlink a file: out of the project's `jarvis.yaml` (or the base, for a link of before). The account chosen stays: it is the person's. */
export function removeProjectFigmaFile(project: string, link: string): FigmaFile[] {
  for (const r of legacyFigmaFiles(project)) if (r.link === link) dropLegacyFigmaFile(r.id)
  const file = foundationFile(project)
  if (isDeclared(project) && existsSync(file)) {
    const before = readFileSync(file, 'utf8')
    const after = removeFigmaEntry(before, link)
    if (after !== before) writeFoundation(project, after)
  }
  return projectFigmaFiles(project)
}

/** The account that reads a file, chosen by the person. */
export function chooseFigmaAccount(link: string, account: number | null): void {
  const key = fileKeyOf(link)
  if (key) setFigmaFileAccount(key, account)
}
