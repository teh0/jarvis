import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import type { Bloc, Evenement } from '../partage/session.js'

export type { Bloc, Evenement }

/**
 * Une session Claude pilotée par l'atelier.
 *
 * On passe par le binaire `claude` en mode flux : entrée et sortie en JSON par
 * ligne. C'est ce qui permet de RENDRE ce que la session dit au lieu de le
 * laisser défiler dans un terminal — et ça tourne sur l'abonnement, vérifié le
 * 2026-10-07 (`apiKeySource: "none"`).
 */

/**
 * Les sept variables qui prennent le pas sur le login d'abonnement. Si l'une
 * d'elles traîne dans l'environnement — un `.zshrc`, un autre outil — la
 * facturation bascule à la clé API. Le CLI prévient sur sa sortie d'erreur,
 * que personne ne lit. Constaté, pas supposé.
 */
const IDENTIFIANTS = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_TOKEN',
  'AWS_BEARER_TOKEN_BEDROCK',
  'ANTHROPIC_FOUNDRY_API_KEY',
  'ANTHROPIC_FOUNDRY_AUTH_TOKEN',
  'ANTHROPIC_AWS_API_KEY',
]

function environnementPropre(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const k of IDENTIFIANTS) delete env[k]
  return env
}

type Session = {
  fils: ChildProcessWithoutNullStreams
  reste: string
  arrete: boolean
}

const vivantes = new Map<string, Session>()

/**
 * Démarre une session dans un dossier donné, avec un rôle et une liste d'outils
 * fermée. `--bare` n'est jamais passé : c'est le seul mode qui refuse
 * l'abonnement, et la doc annonce qu'il deviendra le défaut de `-p`.
 */
export function demarre(
  id: string,
  d: { cwd: string; role: string; outils: string[]; dossiersEnPlus?: string[] },
  emettre: (e: Evenement) => void,
): void {
  arrete(id)

  const args = [
    '-p',
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--verbose',
    '--append-system-prompt', d.role,
    '--allowedTools', d.outils.join(','),
    ...(d.dossiersEnPlus ?? []).flatMap((x) => ['--add-dir', x]),
  ]

  let fils: ChildProcessWithoutNullStreams
  try {
    fils = spawn('claude', args, { cwd: d.cwd, env: environnementPropre() })
  } catch (e) {
    emettre({ quoi: 'panne', motif: (e as Error).message })
    return
  }

  const s: Session = { fils, reste: '', arrete: false }
  vivantes.set(id, s)

  fils.stdout.setEncoding('utf8')
  fils.stdout.on('data', (morceau: string) => {
    s.reste += morceau
    const lignes = s.reste.split('\n')
    s.reste = lignes.pop() ?? ''
    for (const l of lignes) if (l.trim()) lis(l, emettre)
  })

  fils.stderr.setEncoding('utf8')
  fils.stderr.on('data', (m: string) => {
    // Le CLI avertit ici quand une clé API prend le pas sur l'abonnement.
    if (/API_KEY|precedence/i.test(m)) emettre({ quoi: 'panne', motif: m.trim() })
  })

  fils.on('error', (e) => emettre({ quoi: 'panne', motif: e.message }))
  fils.on('close', (code) => {
    vivantes.delete(id)
    emettre({ quoi: 'fin', code })
  })
}

/** Traduit une ligne du flux en évènement, en ignorant ce qu'on ne sait pas lire. */
function lis(ligne: string, emettre: (e: Evenement) => void): void {
  let d: Record<string, unknown>
  try {
    d = JSON.parse(ligne)
  } catch {
    return
  }

  if (d.type === 'system' && d.subtype === 'init') {
    const source = String(d.apiKeySource ?? '')
    emettre({
      quoi: 'demarre',
      session: String(d.session_id ?? ''),
      modele: String(d.model ?? ''),
      source,
    })
    // Le troisième verrou : si ce n'est pas l'abonnement, on le dit tout de suite.
    if (source !== 'none')
      emettre({
        quoi: 'panne',
        motif: `Cette session ne tourne pas sur l'abonnement (apiKeySource : ${source || 'inconnu'}).`,
      })
    return
  }

  if (d.type === 'assistant') {
    const m = d.message as { content?: Record<string, unknown>[] } | undefined
    for (const b of m?.content ?? []) {
      if (b.type === 'text' && String(b.text ?? '').trim())
        emettre({ quoi: 'texte', texte: String(b.text) })
      else if (b.type === 'thinking' && String(b.thinking ?? '').trim())
        emettre({ quoi: 'reflexion', texte: String(b.thinking) })
      else if (b.type === 'tool_use')
        emettre(
          b.name === 'AskUserQuestion'
            ? { quoi: 'question', id: String(b.id), entree: b.input }
            : { quoi: 'outil', nom: String(b.name), entree: b.input, id: String(b.id) },
        )
    }
    return
  }

  if (d.type === 'user') {
    const m = d.message as { content?: Record<string, unknown>[] } | undefined
    for (const b of m?.content ?? []) {
      if (b.type !== 'tool_result') continue
      const c = b.content
      const sortie =
        typeof c === 'string'
          ? c
          : Array.isArray(c)
            ? c.map((x) => String((x as { text?: string }).text ?? '')).join('\n')
            : ''
      emettre({
        quoi: 'resultat',
        id: String(b.tool_use_id ?? ''),
        sortie,
        erreur: b.is_error === true,
      })
    }
    return
  }

  if (d.type === 'result')
    emettre({
      quoi: 'tour',
      cout: typeof d.total_cost_usd === 'number' ? d.total_cost_usd : null,
      erreur: d.is_error === true,
    })
}

/** Envoie un message à une session vivante. Les images partent en base64. */
export function envoie(id: string, blocs: Bloc[]): boolean {
  const s = vivantes.get(id)
  if (!s || s.arrete) return false
  const contenu = blocs.map((b) =>
    b.type === 'texte'
      ? { type: 'text', text: b.texte }
      : { type: 'image', source: { type: 'base64', media_type: b.media, data: b.donnees } },
  )
  s.fils.stdin.write(
    JSON.stringify({ type: 'user', message: { role: 'user', content: contenu } }) + '\n',
  )
  return true
}

export function arrete(id: string): void {
  const s = vivantes.get(id)
  if (!s) return
  s.arrete = true
  s.fils.stdin.end()
  s.fils.kill('SIGTERM')
  vivantes.delete(id)
}

export const tourne = (id: string): boolean => vivantes.has(id)
export const arreteTout = (): void => [...vivantes.keys()].forEach(arrete)
