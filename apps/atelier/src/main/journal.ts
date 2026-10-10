import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { progression, type Progression } from '../shared/progression.js'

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
  plan: { chemin: string; texte: string } | null
  /** `copie` : l'original a disparu, on lit ce que l'atelier en a gardé */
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
 * Garde le journal et les rapports des sous-agents dans le dossier du ticket,
 * sous le nom du dossier du plan. Un fichier n'est recopié que s'il a changé :
 * le tableau relit toutes les secondes et demie.
 */
function copier(journal: string, dossierCopie: string): void {
  const source = dirname(journal)
  const cible = join(dossierCopie, basename(source))
  let noms: string[]
  try {
    noms = readdirSync(source).filter(
      (n) => n === basename(journal) || /^task-.*-report\.md$/.test(n),
    )
  } catch {
    return
  }
  mkdirSync(cible, { recursive: true })
  for (const n of noms) {
    try {
      const de = statSync(join(source, n))
      let vers = -1
      try {
        vers = statSync(join(cible, n)).mtimeMs
      } catch {
        /* pas encore copié */
      }
      if (de.mtimeMs > vers) copyFileSync(join(source, n), join(cible, n))
    } catch {
      /* effacé entre-temps : la copie d'avant reste */
    }
  }
}

export function lireWorkflow(d: {
  /** le dossier de travail du ticket, vide s'il n'existe pas */
  worktree: string
  /** le dossier de données du ticket, où vit la copie du journal */
  dossierTicket: string
  onglets: { plan: string; journal: string }
  terminee: boolean
}): LectureWorkflow {
  const copies = join(d.dossierTicket, 'journal')

  const [planChemin] = d.worktree ? chercher(d.worktree, d.onglets.plan) : []
  const plan = planChemin ? { chemin: planChemin, texte: lire(planChemin) } : null

  let journal: LectureWorkflow['journal'] = null
  const [original] = d.worktree ? chercher(d.worktree, d.onglets.journal) : []
  if (original) {
    copier(original, copies)
    journal = { chemin: original, texte: lire(original), copie: false }
  } else {
    const [copie] = chercher(copies, `*/${basename(d.onglets.journal)}`)
    if (copie) journal = { chemin: copie, texte: lire(copie), copie: true }
  }

  return {
    progression: progression({
      plan: plan?.texte ?? null,
      journal: journal?.texte ?? null,
      terminee: d.terminee,
    }),
    plan,
    journal,
  }
}
