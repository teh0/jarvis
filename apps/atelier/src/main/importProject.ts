import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import * as mcp from './mcp.js'
import { addFigmaFile, figmaAccountOfData, closeCreation, creation, creationDecisions, declareProject, setScopeChoices, setWorkflowChoice, workflowChoice } from './db.js'
import { parseKey, type Decision } from '../shared/creation.js'
import { choicesFromParts, manifestFile, manifestMarkdown, serversToWrite } from '../shared/import.js'
import { isFigmaLink } from '../shared/figma.js'

/**
 * What « Ajouter le projet » may write in the imported repo (ticket 17): the
 * manifest in AGENTS.md and the servers in `.mcp.json`, each with its exact
 * content. Nothing is written unless you tick « Écrire dans le dépôt ».
 */

export type RepoWrite = {
  /** the file, relative to the repo */
  file: 'AGENTS.md' | '.mcp.json'
  /** it exists already: what we write keeps what it holds */
  exists: boolean
  /** the file's whole content after the write */
  content: string
}

/** The files the draft would write in the repo, with their exact content; none when nothing changes. */
export function repoWrites(repo: string, decisions: Decision[]): RepoWrite[] {
  const out: RepoWrite[] = []
  const manifest = manifestMarkdown(decisions)
  if (manifest) {
    const path = join(repo, 'AGENTS.md')
    const existing = existsSync(path) ? readFileSync(path, 'utf8') : null
    const content = manifestFile(existing, manifest)
    if (content !== existing) out.push({ file: 'AGENTS.md', exists: existing !== null, content })
  }
  const { servers, raw } = mcp.read(repo)
  const next = serversToWrite(decisions, servers)
  if (Object.keys(next).length > Object.keys(servers).length) {
    try {
      out.push({ file: '.mcp.json', exists: raw !== '', content: mcp.textWith(repo, next) })
    } catch {
      /* a .mcp.json that doesn't parse is fixed by hand, never overwritten */
    }
  }
  return out
}

/** Write them, as shown. */
export function writeRepo(repo: string, writes: RepoWrite[]): void {
  for (const w of writes) writeFileSync(join(repo, w.file), w.content, 'utf8')
}

/**
 * « Ajouter le projet »: the project enters Jarvis with its sub-projects (kept
 * or set aside, as « Ce qu'on a trouvé » stores them), its default workflow
 * and its Figma files; the manifest and `.mcp.json` go into the repo only if
 * you said so. The sheet is already in Jarvis, part by part as you accepted
 * it. The draft is closed: what wasn't written in the repo stays in it.
 */
export function addImportedProject(
  id: number,
  input: { slug: string; workflows: string[]; writeInRepo: boolean },
): { ok: true; written: string[] } | { ok: false; reason: string } {
  // Read again: a draft already added is not added twice.
  const c = creation(id)
  if (!c || c.mode !== 'import' || c.state !== 'open' || !c.project) return { ok: false, reason: 'closed' }
  const decisions = creationDecisions(c.id)
  const path = c.project
  declareProject(path, input.slug, decisions.find((x) => x.key === 'project.name')?.value || basename(path))
  setScopeChoices(path, choicesFromParts(decisions))

  const workflow = decisions.find((x) => x.key === 'project.workflow')?.value ?? ''
  if (input.workflows.includes(workflow)) {
    const before = workflowChoice(path)
    setWorkflowChoice(path, { enabled: [...new Set([...(before?.enabled ?? input.workflows), workflow])], byDefault: workflow })
  }

  // A Figma folder isn't a file of the project: it stays in the draft.
  for (const f of decisions)
    if (parseKey(f.key)?.kind === 'figma' && isFigmaLink(f.value)) addFigmaFile(path, f.label, f.value, figmaAccountOfData(f.data))

  const writes = input.writeInRepo ? repoWrites(path, decisions) : []
  writeRepo(path, writes)
  closeCreation(c.id)
  return { ok: true, written: writes.map((w) => w.file) }
}
