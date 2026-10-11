import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readdirSync, existsSync, mkdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import type { Commit, DiffBranche, FichierModifie } from '../shared/types.js'

export type { DiffBranche }

const run = promisify(execFile)

/**
 * L'état d'un dépôt, lu à la demande.
 *
 * Tout passe par la commande `git`, jamais par une bibliothèque : c'est la même
 * vérité que celle que l'agent voit dans son terminal, et elle ne peut pas
 * diverger. On lit, on n'écrit jamais — cet écran sert à vérifier ce que l'agent
 * raconte, pas à committer à sa place.
 */
export type Change = {
  path: string
  /** le code à deux lettres de `git status --porcelain` : « M », « A », « ?? »… */
  code: string
  added: number
  removed: number
}

export type RepoState = {
  branch: string
  ahead: number
  behind: number
  upstream: string | null
  changes: Change[]
}

const git = async (cwd: string, args: string[]): Promise<string> => {
  const { stdout } = await run('git', args, { cwd, maxBuffer: 8 * 1024 * 1024 })
  return stdout
}

export async function state(cwd: string): Promise<RepoState | null> {
  try {
    const branch = (await git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim()

    let upstream: string | null = null
    let ahead = 0
    let behind = 0
    try {
      upstream = (
        await git(cwd, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
      ).trim()
      const counts = (await git(cwd, ['rev-list', '--left-right', '--count', '@{u}...HEAD'])).trim()
      const [b, a] = counts.split(/\s+/).map(Number)
      behind = b || 0
      ahead = a || 0
    } catch {
      // pas de branche distante : ce n'est pas une erreur, c'est une branche neuve
    }

    // Les lignes ajoutées et retirées, pour ce qui est suivi. Un fichier non
    // suivi n'a pas de diff : il compte zéro, et son code le dit déjà.
    const lignes = new Map<string, { added: number; removed: number }>()
    for (const l of (await git(cwd, ['diff', '--numstat', 'HEAD'])).split('\n')) {
      const [a, r, p] = l.split('\t')
      if (!p) continue
      lignes.set(p, { added: Number(a) || 0, removed: Number(r) || 0 })
    }

    const changes: Change[] = []
    for (const l of (await git(cwd, ['status', '--porcelain'])).split('\n')) {
      if (l.trim() === '') continue
      const code = l.slice(0, 2).trim()
      const path = l.slice(3).trim()
      const n = lignes.get(path) ?? { added: 0, removed: 0 }
      changes.push({ path, code, ...n })
    }

    return { branch, ahead, behind, upstream, changes }
  } catch {
    // pas un dépôt, ou git absent : l'écran le dira, il ne plantera pas
    return null
  }
}

/** Ce que la branche d'un ticket apporte par rapport à sa base : ses chiffres de PR. */
export type Branche = {
  base: string
  commits: number
  ajouts: number
  retraits: number
  /** le premier commit propre à la branche, pour dater le travail */
  premier: string | null
  dernier: string | null
}

/**
 * Les chiffres d'une branche, comme l'en-tête d'une PR GitHub : commits et
 * `+N −M` depuis le point de départ (la base distante si elle existe, sinon la
 * locale). Le diff compte aussi ce qui n'est pas encore commité : c'est le
 * travail du ticket, commité ou non.
 */
export async function branche(cwd: string): Promise<Branche | null> {
  try {
    const { base, depart } = await pointDeDepart(cwd)
    const commits = Number((await git(cwd, ['rev-list', '--count', `${depart}..HEAD`])).trim()) || 0
    let ajouts = 0
    let retraits = 0
    for (const f of lireNumstat(await git(cwd, ['diff', '--numstat', '--no-renames', depart]))) {
      ajouts += f.ajouts
      retraits += f.retraits
    }
    const dates = commits > 0 ? (await git(cwd, ['log', '--format=%cI', `${depart}..HEAD`])).trim().split('\n') : []
    return {
      base,
      commits,
      ajouts,
      retraits,
      premier: dates.at(-1) ?? null,
      dernier: dates[0] ?? null,
    }
  } catch {
    return null
  }
}

/**
 * D'où part la branche : la base distante si elle existe, sinon la locale, et
 * leur ancêtre commun avec HEAD. C'est le même point que celui d'une PR.
 */
async function pointDeDepart(cwd: string): Promise<{ base: string; depart: string }> {
  const nom = await defaultBranch(cwd)
  let base = nom
  for (const essai of [`origin/${nom}`, nom]) {
    try {
      await git(cwd, ['rev-parse', '--verify', '--quiet', essai])
      base = essai
      break
    } catch {
      /* le suivant */
    }
  }
  const depart = (await git(cwd, ['merge-base', base, 'HEAD'])).trim()
  return { base: nom, depart }
}

/** Les lignes de `git diff --numstat` : un binaire compte « - », donc zéro. */
export function lireNumstat(brut: string): { chemin: string; ajouts: number; retraits: number }[] {
  const out: { chemin: string; ajouts: number; retraits: number }[] = []
  for (const l of brut.split('\n')) {
    const [a, r, ...reste] = l.split('\t')
    const chemin = reste.join('\t')
    if (!chemin) continue
    out.push({ chemin, ajouts: Number(a) || 0, retraits: Number(r) || 0 })
  }
  return out
}

/** Assemble `--numstat` et `--name-status` : l'un donne les chiffres, l'autre la nature. */
export function fusionner(numstat: string, nameStatus: string): FichierModifie[] {
  const statuts = new Map<string, FichierModifie['statut']>()
  for (const l of nameStatus.split('\n')) {
    const [s, ...reste] = l.split('\t')
    const chemin = reste.join('\t')
    if (!chemin) continue
    statuts.set(chemin, s.startsWith('A') ? 'A' : s.startsWith('D') ? 'D' : 'M')
  }
  return lireNumstat(numstat).map((f) => ({ ...f, statut: statuts.get(f.chemin) ?? 'M' }))
}

/** Les lignes d'un fichier non suivi : tout est ajout. Un gros fichier n'est pas compté. */
function lignesDe(chemin: string): number {
  try {
    if (statSync(chemin).size > 2_000_000) return 0
    const t = readFileSync(chemin, 'utf8')
    if (t === '') return 0
    return t.split('\n').length - (t.endsWith('\n') ? 1 : 0)
  } catch {
    return 0
  }
}

/**
 * Le diff de la branche d'un ticket, façon « Files changed » : les commits
 * depuis la base, les fichiers qu'ils touchent, et à part ce qui traîne sans
 * être commité. Lu par `git`, comme le reste : la vérité de l'agent.
 */
export async function diffBranche(cwd: string): Promise<DiffBranche | null> {
  try {
    const { base, depart } = await pointDeDepart(cwd)
    const log = (await git(cwd, ['log', '--format=%H%x09%h%x09%cI%x09%s', `${depart}..HEAD`])).trim()
    const commits: Commit[] = log
      ? log.split('\n').map((l) => {
          const [hash, court, date, ...sujet] = l.split('\t')
          return { hash, court, date, sujet: sujet.join('\t') }
        })
      : []
    const fichiers = fusionner(
      await git(cwd, ['diff', '--numstat', '--no-renames', depart, 'HEAD']),
      await git(cwd, ['diff', '--name-status', '--no-renames', depart, 'HEAD']),
    )
    const nonCommite = fusionner(
      await git(cwd, ['diff', '--numstat', '--no-renames', 'HEAD']),
      await git(cwd, ['diff', '--name-status', '--no-renames', 'HEAD']),
    )
    for (const chemin of (await git(cwd, ['ls-files', '--others', '--exclude-standard']))
      .split('\n')
      .filter(Boolean)) {
      nonCommite.push({ chemin, statut: '?', ajouts: lignesDe(join(cwd, chemin)), retraits: 0 })
    }
    return { base, commits, fichiers, nonCommite }
  } catch {
    return null
  }
}

/** Au-delà, le diff d'un fichier se coupe : on ne relit pas 10 000 lignes ici. */
const LIGNES_MAX = 1500

/**
 * Le diff d'un fichier, lu à la demande quand on le déplie. `depuis` vaut
 * « branche » (base → HEAD) ou « travail » (HEAD → disque). Un fichier non
 * suivi se compare à /dev/null ; git sort alors en code 1, ce n'est pas une
 * erreur.
 */
export async function diffFichier(
  cwd: string,
  chemin: string,
  depuis: 'branche' | 'travail',
): Promise<{ texte: string; coupe: boolean }> {
  let texte = ''
  try {
    if (depuis === 'branche') {
      const { depart } = await pointDeDepart(cwd)
      texte = await git(cwd, ['diff', '--no-renames', depart, 'HEAD', '--', chemin])
    } else {
      texte = await git(cwd, ['diff', '--no-renames', 'HEAD', '--', chemin])
      if (texte.trim() === '') texte = await git(cwd, ['diff', '--no-index', '--', '/dev/null', chemin])
    }
  } catch (e) {
    texte = (e as { stdout?: string }).stdout ?? ''
  }
  const lignes = texte.split('\n')
  // L'en-tête de git (diff --git, index, ---, +++) ne dit rien de plus que la ligne du fichier.
  const debut = lignes.findIndex((l) => l.startsWith('@@'))
  const corps = debut === -1 ? lignes : lignes.slice(debut)
  if (debut === -1 && /Binary files/.test(texte)) return { texte: 'Fichier binaire', coupe: false }
  return { texte: corps.slice(0, LIGNES_MAX).join('\n').trimEnd(), coupe: corps.length > LIGNES_MAX }
}

export type Entry = { name: string; dir: boolean }

/** Le contenu d'un dossier du dépôt, trié dossiers d'abord. */
export function tree(cwd: string, sub: string): Entry[] {
  try {
    return readdirSync(join(cwd, sub), { withFileTypes: true })
      .filter((e) => e.name !== '.git' && e.name !== 'node_modules')
      .map((e) => ({ name: e.name, dir: e.isDirectory() }))
      .sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1))
  } catch {
    return []
  }
}

// ── Le worktree d'un ticket ─────────────────────────────────────────────────
//
// Un ticket = une branche = un worktree = une PR. Le worktree est créé au
// passage au PLAN, et pas à l'implémentation : l'agent du plan LIT le dépôt, donc
// il voit tout ce qui traîne sur la branche courante. Un chantier sans rapport,
// en cours sur `main`, se retrouvait dans son analyse.
//
// Le dossier vit hors du dépôt, dans les données de l'atelier : un worktree
// dans le dépôt se retrouverait dans les recherches, les builds et les .gitignore
// de tout le monde.

/**
 * Les sujets des derniers commits de la base, les plus récents d'abord : de quoi
 * lire la convention du dépôt pour le titre d'une PR. La base distante d'abord,
 * puisque c'est elle qui reçoit la PR.
 */
export async function sujetsDeLaBase(cwd: string, n = 30): Promise<string[]> {
  const nom = await defaultBranch(cwd)
  for (const ref of [`origin/${nom}`, nom]) {
    try {
      const out = await git(cwd, ['log', '-n', String(n), '--no-merges', '--format=%s', ref])
      return out.split('\n').filter((l) => l.trim() !== '')
    } catch {
      /* la suivante */
    }
  }
  return []
}

/** La branche par défaut du dépôt, celle d'où partent les tickets. */
export async function defaultBranch(cwd: string): Promise<string> {
  for (const essai of [
    ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'],
    ['rev-parse', '--abbrev-ref', 'HEAD'],
  ]) {
    try {
      const out = (await git(cwd, essai)).trim()
      if (out) return out.replace(/^origin\//, '')
    } catch {
      /* on essaie le suivant */
    }
  }
  return 'main'
}

/**
 * Le texte d'un fichier `info/exclude` avec ces motifs en plus. Ceux qui y sont
 * déjà ne sont pas répétés : on l'appelle à chaque lancement.
 */
export function ajouterExclusions(texte: string, motifs: string[]): string {
  const deja = new Set(texte.split('\n').map((l) => l.trim()))
  const manque = motifs.filter((m) => !deja.has(m))
  if (manque.length === 0) return texte
  const base = texte === '' || texte.endsWith('\n') ? texte : `${texte}\n`
  return `${base}# Ajouté par l'atelier : les documents du workflow restent hors du dépôt.\n${manque.join('\n')}\n`
}

/**
 * Exclure des chemins de git LOCALEMENT, pour tous les worktrees du dépôt.
 *
 * Par `info/exclude` et pas par le `.gitignore` : celui-là est un fichier suivi,
 * et le dépôt du client ne reçoit que du code (décision 013). Le fichier vit dans
 * le dossier git COMMUN — celui d'un worktree n'est lu par personne.
 */
export async function exclureLocalement(cwd: string, motifs: string[]): Promise<void> {
  const commun = resolve(cwd, (await git(cwd, ['rev-parse', '--git-common-dir'])).trim())
  const fichier = join(commun, 'info', 'exclude')
  let texte = ''
  try {
    texte = readFileSync(fichier, 'utf8')
  } catch {
    /* pas encore de fichier : git n'en crée pas toujours un */
  }
  const neuf = ajouterExclusions(texte, motifs)
  if (neuf === texte) return
  mkdirSync(dirname(fichier), { recursive: true })
  writeFileSync(fichier, neuf, 'utf8')
}

/** Un nom de branche lisible, tiré du titre du ticket. */
export function branchName(type: string, title: string, id: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  // L'identifiant du ticket ferme le nom : deux tickets au titre voisin ne se
  // disputent pas la même branche, et on remonte au ticket depuis la PR.
  return `${type === 'bug' ? 'fix' : 'feat'}/${base || 'ticket'}-${id}`
}

export type Worktree = { path: string; branch: string }

/**
 * Crée le worktree d'un ticket, ou rend celui qui existe déjà.
 *
 * La branche part de la branche par défaut À JOUR si une distante existe, pas
 * de l'endroit où le dépôt se trouve en ce moment : un ticket ne doit pas hériter
 * du chantier en cours de quelqu'un d'autre.
 */
export async function worktree(cwd: string, path: string, branch: string): Promise<Worktree> {
  try {
    // Déjà là : on le rend tel quel, sans rien recréer.
    const liste = await git(cwd, ['worktree', 'list', '--porcelain'])
    if (liste.includes(`worktree ${path}\n`)) return { path, branch }
  } catch {
    /* pas encore de worktree du tout */
  }

  const base = await defaultBranch(cwd)
  let depart = base
  try {
    await git(cwd, ['fetch', '--quiet', 'origin', base])
    depart = `origin/${base}`
  } catch {
    // Pas de distante, ou pas de réseau : on part du local, et c'est dit.
  }

  try {
    await git(cwd, ['worktree', 'add', '-b', branch, path, depart])
  } catch (e) {
    // La branche existe déjà : on s'y rattache au lieu d'échouer.
    const msg = e instanceof Error ? e.message : String(e)
    if (!/already exists/i.test(msg)) throw e
    await git(cwd, ['worktree', 'add', path, branch])
  }
  return { path, branch }
}

/**
 * Le dossier d'une livraison : une copie du dépôt sur la branche principale À
 * JOUR, DÉTACHÉE. Le dossier du projet est souvent déjà sur main, et git refuse
 * une même branche dans deux worktrees ; la livraison pousse donc par
 * `git push origin HEAD:main`. Aucune branche à ranger ensuite.
 */
export async function worktreeDeLivraison(cwd: string, path: string): Promise<string> {
  const base = await defaultBranch(cwd)
  let depart = base
  try {
    await git(cwd, ['fetch', '--quiet', 'origin', base])
    depart = `origin/${base}`
  } catch {
    // Pas de distante, ou pas de réseau : on part du local.
  }
  await git(cwd, ['worktree', 'add', '--detach', path, depart])
  return path
}

/** Retire le worktree d'un ticket. La branche, elle, reste. */
/**
 * Ce qu'un worktree porte et qui n'est pas commité.
 *
 * On le demande AVANT de proposer une suppression : « 3 fichiers modifiés » dit
 * ce qu'on va perdre, « voulez-vous supprimer ? » ne dit rien.
 */
export async function worktreeSale(
  path: string,
): Promise<{ combien: number; fichiers: string[] }> {
  try {
    const brut = await git(path, ['status', '--porcelain'])
    const l = brut.split('\n').filter((x) => x.trim() !== '')
    return { combien: l.length, fichiers: l.slice(0, 6).map((x) => x.slice(3)) }
  } catch {
    return { combien: 0, fichiers: [] }
  }
}

/**
 * Ce que porte la branche d'un ticket, et si elle est seule à le porter.
 *
 * Le test n'est pas « combien de commits depuis main » — un `main` local
 * périmé en annonce des dizaines qui existent déjà ailleurs. On demande à git
 * QUELLES AUTRES BRANCHES contiennent sa pointe : s'il y en a une, cette
 * branche ne porte rien d'unique et la supprimer ne perd rien.
 */
export async function brancheEtat(
  cwd: string,
  branche: string,
): Promise<{ seule: boolean; ailleurs: string[] }> {
  if (!branche) return { seule: false, ailleurs: [] }
  try {
    const brut = await git(cwd, ['branch', '-a', '--contains', branche])
    const autres = brut
      .split('\n')
      .map((l) => l.replace(/^[*+ ]+/, '').trim())
      .filter((l) => l !== '' && l !== branche && !l.includes('HEAD ->'))
    return { seule: autres.length === 0, ailleurs: autres.slice(0, 3) }
  } catch {
    return { seule: false, ailleurs: [] }
  }
}

/** Renommer une branche. Le worktree suit : il pointe la référence, pas le nom. */
export async function renameBranch(cwd: string, avant: string, apres: string): Promise<boolean> {
  if (!avant || !apres || avant === apres) return false
  try {
    await git(cwd, ['branch', '-m', avant, apres])
    return true
  } catch {
    return false
  }
}

/** Supprimer une branche. `-D` parce qu'on a déjà dit à l'écran ce qu'elle porte. */
export async function removeBranch(cwd: string, branche: string): Promise<void> {
  try {
    await git(cwd, ['branch', '-D', branche])
  } catch {
    /* déjà partie, ou jamais créée */
  }
}

/**
 * Retirer le worktree d'un ticket.
 *
 * `force` n'est PAS le défaut : sans lui, git refuse de supprimer un dossier qui
 * porte du travail non commité, et ce refus est un filet qu'on ne coupe que sur
 * ordre explicite. La branche, elle, survit toujours — ce qui a été commité
 * n'est jamais perdu par ce geste.
 */
export async function removeWorktree(
  cwd: string,
  path: string,
  force = false,
): Promise<{ ok: boolean; raison: string }> {
  try {
    await git(cwd, ['worktree', 'remove', ...(force ? ['--force'] : []), path])
    return { ok: true, raison: '' }
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    // Déjà parti : ce n'est pas un échec, c'est le résultat voulu.
    if (/not a working tree|No such file|is not a valid/i.test(m)) return { ok: true, raison: '' }
    return { ok: false, raison: m }
  }
}

/**
 * Greffer sur un worktree neuf ce que git ne lui donne pas.
 *
 * `git worktree add` ne pose que les fichiers SUIVIS. Un dépôt réel ne démarre
 * pas sans ce qui est justement ignoré : les variables d'environnement, et les
 * dépendances installées. Sans elles, l'agent hérite d'un dossier qui ne compile
 * pas et qui ne sait rien de Supabase ou de Firebase.
 *
 * On lit la liste des fichiers ignorés par git lui-même — `--others --ignored
 * --directory` replie un dossier entier en une entrée — plutôt que de deviner
 * des chemins : un monorepo a plusieurs `node_modules`, à des profondeurs qu'on
 * ne connaît pas d'avance.
 *
 * Les dépendances sont CLONÉES au sens APFS (`cp -c`) : les blocs sont partagés
 * avec l'original, donc 1,5 Go se copie en cinq secondes et ne prend pas de
 * place. Un lien symbolique irait plus vite, mais une installation faite dans le
 * worktree écrirait alors dans le dépôt d'origine.
 */
/**
 * Ce qu'un worktree emporte, et c'est TRÈS PEU : les variables d'environnement.
 *
 * Il emportait aussi les dépendances installées — node_modules, Pods,
 * .dart_tool — et jusqu'aux sorties de compilation. Mesuré sur basta : 24 102
 * fichiers pour `app/build` et 31 091 pour `Pods`, soit dix secondes à la
 * création et huit à la suppression, pour des dossiers qu'une commande
 * régénère. Un ticket qui ne sera jamais implémenté payait tout ça pour rien.
 *
 * Reste ce qu'aucune commande ne régénère : un `.env` ne se recrée pas, il se
 * demande à quelqu'un. Le reste s'ajoute à la main dans les réglages, par
 * projet, pour qui en a vraiment besoin.
 */
const DEPENDANCES = new Set<string>()

export type Greffe = { fichiers: number; dossiers: number; erreurs: string[] }

export async function graft(cwd: string, wt: string, extras: string[] = []): Promise<Greffe> {
  const bilan: Greffe = { fichiers: 0, dossiers: 0, erreurs: [] }
  let liste = ''
  try {
    liste = await git(cwd, ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory'])
  } catch (e) {
    bilan.erreurs.push(e instanceof Error ? e.message : String(e))
    return bilan
  }

  const porte = (base: string): boolean =>
    base.startsWith('.env') || extras.includes(base) || DEPENDANCES.has(base)

  for (const brut of liste.split('\n')) {
    const rel = brut.trim().replace(/\/$/, '')
    if (!rel) continue
    const base = rel.split('/').pop() ?? ''
    if (!porte(base)) continue

    const de = join(cwd, rel)
    const vers = join(wt, rel)
    if (!existsSync(de) || existsSync(vers)) continue

    try {
      mkdirSync(dirname(vers), { recursive: true })
      const dossier = statSync(de).isDirectory()
      // `-c` demande le clone APFS ; sans lui ce serait une vraie copie.
      await run('cp', dossier ? ['-cR', de, vers] : ['-c', de, vers])
      if (dossier) bilan.dossiers += 1
      else bilan.fichiers += 1
    } catch (e) {
      bilan.erreurs.push(`${rel} : ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return bilan
}
