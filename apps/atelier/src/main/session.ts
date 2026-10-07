import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Block, Event } from '../shared/session.js'

export type { Block, Event }

/**
 * Une session Claude pilotée par l'atelier.
 *
 * On passe par le binaire `claude` en mode flux : entrée et onData en JSON par
 * row. C'est ce qui permet de RENDRE ce que la session dit au lieu de le
 * laisser défiler dans un terminal — et ça isRunning sur l'subscription, vérifié le
 * 2026-10-07 (`apiKeySource: "none"`).
 */

/**
 * Les sept variables qui prennent le pas sur le login d'subscription. Si l'une
 * d'elles traîne dans l'environnement — un `.zshrc`, un autre tool — la
 * facturation toggle à la clé API. Le CLI prévient sur sa onData d'error,
 * que personne ne lit. Constaté, pas supposé.
 */
const CREDENTIAL_VARS = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_TOKEN',
  'AWS_BEARER_TOKEN_BEDROCK',
  'ANTHROPIC_FOUNDRY_API_KEY',
  'ANTHROPIC_FOUNDRY_AUTH_TOKEN',
  'ANTHROPIC_AWS_API_KEY',
]

function cleanEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const k of CREDENTIAL_VARS) delete env[k]
  return env
}

type Session = {
  fils: ChildProcessWithoutNullStreams
  buffer: string
  stop: boolean
}

const sessions = new Map<string, Session>()

/**
 * Démarre une session dans un dossier donné, avec un rôle et une list d'outils
 * fermée. `--bare` n'est jamais passé : c'est le seul mode qui refuse
 * l'subscription, et la doc annonce qu'il deviendra le défaut de `-p`.
 */
export function start(
  id: string,
  d: { cwd: string; role: string; outils: string[]; dossiersEnPlus?: string[] },
  emit: (e: Event) => void,
): void {
  stop(id)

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
    fils = spawn('claude', args, { cwd: d.cwd, env: cleanEnv() })
  } catch (e) {
    emit({ kind: 'failure', reason: (e as Error).message })
    return
  }

  const s: Session = { fils, buffer: '', stop: false }
  sessions.set(id, s)

  fils.stdout.setEncoding('utf8')
  fils.stdout.on('data', (morceau: string) => {
    s.buffer += morceau
    const rows = s.buffer.split('\n')
    s.buffer = rows.pop() ?? ''
    for (const l of rows) if (l.trim()) read(l, emit)
  })

  fils.stderr.setEncoding('utf8')
  fils.stderr.on('data', (m: string) => {
    // Le CLI avertit ici quand une clé API prend le pas sur l'subscription.
    if (/API_KEY|precedence/i.test(m)) emit({ kind: 'failure', reason: m.trim() })
  })

  fils.on('error', (e) => emit({ kind: 'failure', reason: e.message }))
  fils.on('close', (code) => {
    sessions.delete(id)
    emit({ kind: 'onExit', code })
  })
}

/** Traduit une ligne du flux en évènement, en ignorant ce qu'on ne sait pas lire. */
function read(row: string, emit: (e: Event) => void): void {
  let d: Record<string, unknown>
  try {
    d = JSON.parse(row)
  } catch {
    return
  }

  if (d.type === 'system' && d.subtype === 'init') {
    const source = String(d.apiKeySource ?? '')
    emit({
      kind: 'start',
      session: String(d.session_id ?? ''),
      model: String(d.model ?? ''),
      source,
    })
    // Le troisième verrou : si ce n'est pas l'subscription, on le dit tout de suite.
    if (source !== 'none')
      emit({
        kind: 'failure',
        reason: `Cette session ne isRunning pas sur l'subscription (apiKeySource : ${source || 'inconnu'}).`,
      })
    return
  }

  if (d.type === 'assistant') {
    const m = d.message as { content?: Record<string, unknown>[] } | undefined
    for (const b of m?.content ?? []) {
      if (b.type === 'text' && String(b.text ?? '').trim())
        emit({ kind: 'text', text: String(b.text) })
      else if (b.type === 'thinking' && String(b.thinking ?? '').trim())
        emit({ kind: 'thinking', text: String(b.thinking) })
      else if (b.type === 'tool_use')
        emit(
          b.name === 'AskUserQuestion'
            ? { kind: 'question', id: String(b.id), input: b.input }
            : { kind: 'tool', name: String(b.name), input: b.input, id: String(b.id) },
        )
    }
    return
  }

  if (d.type === 'user') {
    const m = d.message as { content?: Record<string, unknown>[] } | undefined
    for (const b of m?.content ?? []) {
      if (b.type !== 'tool_result') continue
      const c = b.content
      const onData =
        typeof c === 'string'
          ? c
          : Array.isArray(c)
            ? c.map((x) => String((x as { text?: string }).text ?? '')).join('\n')
            : ''
      emit({
        kind: 'result',
        id: String(b.tool_use_id ?? ''),
        onData,
        error: b.is_error === true,
      })
    }
    return
  }

  if (d.type === 'result')
    emit({
      kind: 'turn',
      cost: typeof d.total_cost_usd === 'number' ? d.total_cost_usd : null,
      error: d.is_error === true,
    })
}

/** Envoie un message à une session vivante. Les images partent en base64. */
export function send(id: string, blocs: Block[]): boolean {
  const s = sessions.get(id)
  if (!s || s.stop) return false
  const contenu = blocs.map((b) =>
    b.type === 'text'
      ? { type: 'text', text: b.text }
      : { type: 'image', source: { type: 'base64', media_type: b.media, data: b.data } },
  )
  s.fils.stdin.write(
    JSON.stringify({ type: 'user', message: { role: 'user', content: contenu } }) + '\n',
  )
  return true
}

export function stop(id: string): void {
  const s = sessions.get(id)
  if (!s) return
  s.stop = true
  s.fils.stdin.end()
  s.fils.kill('SIGTERM')
  sessions.delete(id)
}

export const isRunning = (id: string): boolean => sessions.has(id)
export const stopAll = (): void => [...sessions.keys()].forEach(stop)

/**
 * La transcription d'une session existe-t-elle sur le disque ? C'est la seule
 * façon de savoir si `--resume` a quelque chose à reprendre : un identifiant
 * frappé puis jamais utilisé — session tuée avant son premier tour — ferait
 * échouer la reprise.
 *
 * Claude Code range les transcriptions sous ~/.claude/projects/<cwd aplati>/,
 * nommées d'après l'identifiant.
 */
export function transcriptExists(id: string): boolean {
  const racine = join(homedir(), '.claude', 'projects')
  try {
    return readdirSync(racine).some((d) => existsSync(join(racine, d, `${id}.jsonl`)))
  } catch {
    return false
  }
}
