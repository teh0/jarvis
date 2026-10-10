import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { progression, type Progression, type MotifsProgression } from '../shared/progression.js'

/**
 * Ce qu'un workflow a écrit dans le dossier de travail d'un ticket : son plan,
 * son journal, et la progression qui s'en déduit.
 *
 * L'atelier LIT ces fichiers et les affiche ; il ne les traduit jamais dans son
 * propre format (décision 011). Et il en GARDE une copie : superpowers efface
 * son journal à la fin (`rm -rf <workspace>`), alors que c'est là que sont les
 * décisions qu'il a prises sans toi.
 */
export type LectureWorkflow = {
  progression: Progression
  /** `copie` : l'original a disparu, on lit ce que l'atelier en a gardé */
  plan: { chemin: string; texte: string; copie: boolean } | null
  journal: { chemin: string; texte: string; copie: boolean } | null
}

/** Un segment de motif en expression régulière : seul `*` est spécial. */
const segment = (s: string): RegExp =>
  new RegExp(`^${s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`)

/**
 * Les fichiers qui répondent à un motif relatif (`docs/plans/*.md`), le plus
 * récent d'abord. Un `*` vaut dans un seul segment ; pas de `**` : les fiches
 * n'en ont pas besoin, et un parcours récursif d'un dépôt à chaque sondage
 * coûterait cher.
 */
export function chercher(racine: string, motif: string): string[] {
  let ici = [racine]
  for (const s of motif.split('/').filter(Boolean)) {
    if (!s.includes('*')) {
      ici = ici.map((d) => join(d, s))
      continue
    }
    const re = segment(s)
    ici = ici.flatMap((d) => {
      try {
        return readdirSync(d)
          .filter((n) => re.test(n))
          .map((n) => join(d, n))
      } catch {
        return []
      }
    })
  }
  return ici
    .flatMap((p) => {
      try {
        const st = statSync(p)
        return st.isFile() ? [{ p, t: st.mtimeMs }] : []
      } catch {
        return []
      }
    })
    .sort((a, b) => b.t - a.t)
    .map((x) => x.p)
}

const lire = (p: string): string => {
  try {
    return readFileSync(p, 'utf8')
  } catch {
    return ''
  }
}

/**
 * Garde dans le dossier du ticket tout ce que la fiche dit de garder (`garder`),
 * au même chemin relatif. Le dossier de travail disparaîtra un jour, et
 * superpowers efface lui-même son journal : la spec, le plan et le journal d'un
 * ticket restent dans l'atelier (décision 013). Un fichier n'est recopié que
 * s'il a changé : le tableau relit toutes les secondes et demie.
 */
export function garder(worktree: string, motifs: string[], cible: string): void {
  for (const motif of motifs)
    for (const source of chercher(worktree, motif)) {
      const dest = join(cible, relative(worktree, source))
      try {
        let vers = -1
        try {
          vers = statSync(dest).mtimeMs
        } catch {
          /* pas encore gardé */
        }
        if (statSync(source).mtimeMs > vers) {
          mkdirSync(dirname(dest), { recursive: true })
          copyFileSync(source, dest)
        }
      } catch {
        /* effacé entre-temps : la copie d'avant reste */
      }
    }
}

/** Le fichier le plus récent d'un motif : dans le dossier de travail, sinon dans ce que l'atelier a gardé. */
function trouver(
  d: { worktree: string; garde: string; ancienne: string },
  motif: string,
): { chemin: string; texte: string; copie: boolean } | null {
  const [original] = d.worktree ? chercher(d.worktree, motif) : []
  if (original) return { chemin: original, texte: lire(original), copie: false }
  const [copie] = [...chercher(d.garde, motif), ...chercher(d.ancienne, `*/${basename(motif)}`)]
  return copie ? { chemin: copie, texte: lire(copie), copie: true } : null
}

export function lireWorkflow(d: {
  /** le dossier de travail du ticket, vide s'il n'existe pas */
  worktree: string
  /** le dossier de données du ticket, où vit ce que l'atelier garde */
  dossierTicket: string
  onglets: { plan: string; journal: string }
  /** les motifs à garder ; les onglets en font toujours partie */
  garder?: string[]
  /** où compter la progression ; sans motifs, la carte dit « en cours » */
  progression?: MotifsProgression | null
  terminee: boolean
}): LectureWorkflow {
  const garde = join(d.dossierTicket, 'garde')
  if (d.worktree)
    garder(d.worktree, [...new Set([d.onglets.plan, d.onglets.journal, ...(d.garder ?? [])])], garde)
  // `journal/` : là où les premières versions gardaient le seul journal.
  const ou = { worktree: d.worktree, garde, ancienne: join(d.dossierTicket, 'journal') }
  const plan = trouver({ ...ou, ancienne: '' }, d.onglets.plan)
  const journal = trouver(ou, d.onglets.journal)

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
