import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { progressOf, type Progress, type ProgressPatterns } from '../shared/progression.js'
import { captureDocuments } from './capture.js'
import { latestVersion } from './documents.js'

/**
 * Ce qu'un workflow a écrit pour un ticket : son plan, son journal, et la
 * progression qui s'en déduit.
 *
 * L'atelier LIT ces documents et les affiche ; il ne les traduit jamais dans
 * son propre format (décision 011). Il les lit dans SA base, où la capture
 * range chaque version (`capture.ts`) : superpowers efface son journal à la fin,
 * et le dossier de travail disparaîtra, alors que c'est là que sont les
 * décisions qu'il a prises sans toi.
 */
export type WorkflowDocs = {
  progress: Progress
  /** `copie` : l'original a disparu du dossier de travail, on lit ce que l'atelier en a gardé */
  plan: { path: string; text: string; isCopy: boolean } | null
  journal: { path: string; text: string; isCopy: boolean } | null
}

export function readWorkflow(d: {
  ticket: string
  /** le dossier de travail du ticket, vide s'il n'existe pas */
  worktree: string
  tabs: { plan: string; journal: string }
  /** les motifs à garder ; les onglets en font toujours partie */
  keep?: string[]
  /** où compter la progression ; sans motifs, la carte dit « en cours » */
  progress?: ProgressPatterns | null
  finished: boolean
}): WorkflowDocs {
  // Le rattrapage : ce qui s'est écrit sans passer par le hook (un script shell)
  // entre en base avant qu'on lise. La base est donc toujours à jour, et on y
  // lit tout, que l'original existe encore ou non.
  if (d.worktree) captureDocuments(d.ticket, d.worktree, { tabs: d.tabs, keep: d.keep ?? [] })

  const readLatest = (pattern: string): WorkflowDocs['plan'] => {
    const v = latestVersion(d.ticket, pattern)
    if (!v) return null
    return {
      path: v.path,
      text: v.content,
      isCopy: !d.worktree || !existsSync(join(d.worktree, v.path)),
    }
  }
  const plan = readLatest(d.tabs.plan)
  const journal = readLatest(d.tabs.journal)

  return {
    progress: progressOf({
      plan: plan?.text ?? null,
      journal: journal?.text ?? null,
      ended: d.finished,
      patterns: d.progress,
    }),
    plan,
    journal,
  }
}
