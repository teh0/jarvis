import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { progression, type Progression, type MotifsProgression } from '../shared/progression.js'
import { capturer } from './capture.js'
import { derniereVersion } from './documents.js'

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
export type LectureWorkflow = {
  progression: Progression
  /** `copie` : l'original a disparu du dossier de travail, on lit ce que l'atelier en a gardé */
  plan: { chemin: string; texte: string; copie: boolean } | null
  journal: { chemin: string; texte: string; copie: boolean } | null
}

export function lireWorkflow(d: {
  ticket: string
  /** le dossier de travail du ticket, vide s'il n'existe pas */
  worktree: string
  onglets: { plan: string; journal: string }
  /** les motifs à garder ; les onglets en font toujours partie */
  garder?: string[]
  /** où compter la progression ; sans motifs, la carte dit « en cours » */
  progression?: MotifsProgression | null
  terminee: boolean
}): LectureWorkflow {
  // Le rattrapage : ce qui s'est écrit sans passer par le hook (un script shell)
  // entre en base avant qu'on lise. La base est donc toujours à jour, et on y
  // lit tout, que l'original existe encore ou non.
  if (d.worktree) capturer(d.ticket, d.worktree, { onglets: d.onglets, garder: d.garder ?? [] })

  const lire = (motif: string): LectureWorkflow['plan'] => {
    const v = derniereVersion(d.ticket, motif)
    if (!v) return null
    return {
      chemin: v.chemin,
      texte: v.contenu,
      copie: !d.worktree || !existsSync(join(d.worktree, v.chemin)),
    }
  }
  const plan = lire(d.onglets.plan)
  const journal = lire(d.onglets.journal)

  return {
    progression: progression({
      plan: plan?.texte ?? null,
      journal: journal?.texte ?? null,
      terminee: d.terminee,
      motifs: d.progression,
    }),
    plan,
    journal,
  }
}
