import { chmodSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * A session never reads a `.env` that may hold values: `.env` itself and every `.env.<anything>` — `.env.test`,
 * `.env.staging`, `apps/x/.env.production.local` —, in any folder; the examples (`.env.example`, `.sample`,
 * `.template`) stay readable, names and no values (shared/envFile.mjs isSecretEnvName, the same rule).
 *
 * Claude Code's deny rules can't say « every `.env.*` but the examples » — a deny always wins over an allow — so the
 * rule is this PreToolUse hook on Read and Grep, beside the fixed deny list (draft.SECRET_DENY). Like the other
 * hooks, `sh` and `sed` only: it starts in a few milliseconds.
 */
export const ENV_GUARD_MATCHER = 'Read|Grep'

const DENIED = JSON.stringify({
  hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
    permissionDecisionReason:
      "Jarvis: a .env file holds the app's secrets, it is never read. A command that needs its variables loads it: set -a; . <file>; set +a; <command>. secret_list names what each .env holds.",
  },
})

/** The hook's command, written next to the session's settings. */
export function envGuardHookFile(folder: string): string {
  const path = join(folder, 'hook-env-guard.sh')
  writeFileSync(
    path,
    [
      '#!/bin/sh',
      "# Written by Jarvis. A .env that may hold values is never read (main/envGuard.ts); the examples are.",
      'payload="$(cat)"',
      // Read names `file_path`, Grep `path`: the file's name decides, wherever it is.
      'for key in file_path path; do',
      '  p="$(printf %s "$payload" | sed -n "s/.*\\"$key\\"[[:space:]]*:[[:space:]]*\\"\\([^\\"]*\\)\\".*/\\1/p" | head -n 1)"',
      '  case "${p##*/}" in',
      '    .env.example|.env.sample|.env.template) ;;',
      "    .env|.env.*) cat <<'JSON'",
      DENIED,
      'JSON',
      '      exit 0 ;;',
      '  esac',
      'done',
      'exit 0',
      '',
    ].join('\n'),
    'utf8',
  )
  chmodSync(path, 0o755)
  return path
}
