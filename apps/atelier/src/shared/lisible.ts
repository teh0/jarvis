import type { Evenement } from './fil.js'

/**
 * La vue lisible d'une session : son fil (`evenements`) rangé en trois niveaux.
 *
 * 1. Les **chapitres** : une skill invoquée par la session principale ouvre un
 *    chapitre ; ce qui précède la première va dans « Préparation ».
 * 2. Les **cartes** : un sous-agent, dans le chapitre où il a été lancé.
 * 3. Le **détail** : commandes, lectures, fichiers, replié sous son chapitre ou
 *    sous sa carte.
 *
 * Ce qui compte remonte sans déplier : questions, décisions, commits, documents
 * du workflow. Rien ici ne connaît un workflow : skills et sous-agents, Claude
 * Code les connaît pour tous. La fiche n'apporte que des libellés (`etapes`) et
 * des repères, tous deux facultatifs (décisions 011 et 014).
 */

export type Role = 'implementation' | 'relecture' | 'autre'

/** Un sous-agent, tel que sa carte le montre. */
export type Carte = {
  nom: string
  role: Role
  sorte: string
  modele: string
  description: string
  debut: string
  /** l'heure de sa fin, nulle tant qu'il travaille */
  fin: string | null
  /** son issue quand il n'a pas fini normalement (« arrêté avec la session ») */
  statut: string
  duree: number | null
  jetons: number | null
  /** les fichiers qu'il a écrits, sans doublon */
  fichiers: string[]
  /** ses tests : `ok` si la dernière commande de test n'a pas d'échec visible, `neutre` sinon */
  tests: 'ok' | 'neutre' | null
  /** les hash courts de ses commits */
  commits: string[]
  /** tout ce qu'il a fait, pour le détail */
  actions: Evenement[]
}

/** Ce qui remonte dans un chapitre sans déplier, dans l'ordre du temps. */
export type Fait =
  | { genre: 'carte'; quand: string; carte: Carte }
  | { genre: 'question'; quand: string; texte: string; reponse: string | null }
  | { genre: 'commit'; quand: string; hash: string; texte: string }
  | { genre: 'document'; quand: string; libelle: string; chemin: string; taches: number | null }
  /** la démo : le plan (`n` = 0, `etapes`), puis chaque étape rapportée avec son issue */
  | { genre: 'verification'; quand: string; n: number; statut: string; texte: string; etapes: number }

export type Chapitre = {
  /** stable d'un rafraîchissement à l'autre : le rang et la skill */
  cle: string
  /** « Entretien », ou le nom de la skill sans préfixe, ou « Préparation » */
  libelle: string
  /** le nom technique de la skill ; nul pour la préparation */
  skill: string | null
  debut: string
  fin: string
  enCours: boolean
  faits: Fait[]
  /** les repères de la fiche (« Ruling: … ») */
  decisions: Evenement[]
  /** le détail de la session principale : commandes, lectures, fichiers, textes */
  actions: Evenement[]
  /** la dernière phrase de la session principale dans ce chapitre */
  dernierTexte: string | null
}

/** Le rôle d'un sous-agent, d'après sa sorte ou sa description. */
export function role(sorte: string, description: string): Role {
  const t = `${sorte} ${description}`.toLowerCase()
  if (/review|relec|relis|verif|vérif|audit|check|critique/.test(t)) return 'relecture'
  if (/implement|impl[ée]ment|code|coder|fix|corrig|build|écri|write|refactor|task|tâche/.test(t))
    return 'implementation'
  return 'autre'
}

/** « superpowers:writing-plans » → « Plan » d'après la table de la fiche, sinon « writing-plans ». */
export function libelleEtape(skill: string, etapes: Record<string, string> = {}): string {
  const court = skill.split(':').pop() ?? skill
  return etapes[court] ?? etapes[skill] ?? court
}

/**
 * Range un fil en chapitres. `travaille` : la session principale est en plein
 * tour (le dernier chapitre est alors en cours même sans sous-agent actif).
 */
export function structurer(
  evenements: Evenement[],
  o: { etapes?: Record<string, string>; travaille?: boolean } = {},
): Chapitre[] {
  // Les sous-agents se lisent après la session : on remet l'ordre du temps.
  const fil = evenements
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.quand.localeCompare(b.e.quand) || a.i - b.i)
    .map((x) => x.e)

  const chapitres: Chapitre[] = []
  const cartes = new Map<string, Carte>()
  const questions = new Map<string, Extract<Fait, { genre: 'question' }>>()

  const ouvrir = (quand: string, skill: string | null): Chapitre => {
    const c: Chapitre = {
      cle: `${chapitres.length}:${skill ?? ''}`,
      libelle: skill ? libelleEtape(skill, o.etapes) : 'Préparation',
      skill,
      debut: quand,
      fin: quand,
      enCours: false,
      faits: [],
      decisions: [],
      actions: [],
      dernierTexte: null,
    }
    chapitres.push(c)
    return c
  }
  const courant = (quand: string): Chapitre => chapitres.at(-1) ?? ouvrir(quand, null)

  for (const e of fil) {
    const carte = e.agent === 'main' ? undefined : cartes.get(e.agent)

    if (e.genre === 'skill' && e.agent === 'main') {
      ouvrir(e.quand, e.texte)
      continue
    }
    if (e.genre === 'lance') {
      const c: Carte = {
        nom: e.agent,
        role: role(e.sorte ?? '', e.description ?? ''),
        sorte: e.sorte ?? '',
        modele: e.modele ?? '',
        description: e.description ?? '',
        debut: e.quand,
        fin: null,
        statut: '',
        duree: null,
        jetons: null,
        fichiers: [],
        tests: null,
        commits: [],
        actions: [],
      }
      cartes.set(e.agent, c)
      courant(e.quand).faits.push({ genre: 'carte', quand: e.quand, carte: c })
      continue
    }
    if (e.genre === 'fini' && carte) {
      carte.fin = e.quand
      carte.statut = e.statut ?? ''
      const ecart = Date.parse(e.quand) - Date.parse(carte.debut)
      carte.duree = e.duree ?? (Number.isFinite(ecart) ? Math.max(0, ecart) : null)
      carte.jetons = e.jetons ?? null
      continue
    }
    // Les décisions remontent, d'où qu'elles viennent.
    if (e.genre === 'repere') {
      courant(e.quand).decisions.push(e)
      continue
    }
    if (e.genre === 'reponse') {
      const q = e.appel ? questions.get(e.appel) : undefined
      if (q) q.reponse = e.texte
      continue
    }
    if (e.genre === 'question') {
      const q = { genre: 'question' as const, quand: e.quand, texte: e.texte, reponse: null }
      if (e.appel) questions.set(e.appel, q)
      courant(e.quand).faits.push(q)
      continue
    }

    if (carte) {
      // Ce que fait un sous-agent reste sous sa carte, résumé.
      if (e.genre === 'test') carte.tests = e.ok ? 'ok' : 'neutre'
      else if (e.genre === 'ecrit' || e.genre === 'document') {
        const f = e.chemin ?? e.texte
        if (!carte.fichiers.includes(f)) carte.fichiers.push(f)
        if (e.genre === 'ecrit') carte.actions.push(e)
      } else {
        if (e.genre === 'commit' && e.hash) carte.commits.push(e.hash)
        carte.actions.push(e)
      }
      continue
    }

    const ch = courant(e.quand)
    if (e.genre === 'commit') {
      ch.faits.push({ genre: 'commit', quand: e.quand, hash: e.hash ?? e.texte.split(' ')[0], texte: e.texte })
    } else if (e.genre === 'verification') {
      ch.faits.push({
        genre: 'verification',
        quand: e.quand,
        n: e.n ?? 0,
        statut: e.statut ?? '',
        texte: e.texte,
        etapes: e.etapes ?? 0,
      })
    } else if (e.genre === 'document') {
      // Un document réécrit dans le même chapitre : sa dernière version seulement.
      const chemin = e.chemin ?? e.texte
      ch.faits = ch.faits.filter((f) => !(f.genre === 'document' && f.chemin === chemin))
      ch.faits.push({ genre: 'document', quand: e.quand, libelle: e.libelle ?? '', chemin, taches: e.taches ?? null })
    } else if (e.genre !== 'test') {
      ch.actions.push(e)
      if (e.genre === 'texte' && e.agent === 'main') ch.dernierTexte = e.texte
    }
  }

  // Les heures et l'état de chaque chapitre.
  chapitres.forEach((c, i) => {
    const suivant = chapitres[i + 1]
    const heures = [
      c.debut,
      ...c.actions.map((a) => a.quand),
      ...c.decisions.map((a) => a.quand),
      ...c.faits.flatMap((f) => (f.genre === 'carte' ? [f.quand, f.carte.fin ?? f.quand] : [f.quand])),
    ].filter(Boolean)
    const dernier = heures.reduce((a, b) => (b > a ? b : a), c.debut)
    c.fin = suivant ? suivant.debut : dernier
    const actifs = c.faits.some((f) => f.genre === 'carte' && f.carte.fin === null)
    c.enCours = actifs || (!suivant && o.travaille === true)
  })
  return chapitres
}
