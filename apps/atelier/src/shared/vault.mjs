/**
 * Jarvis's vault, in one rule by who reads the value (2026-11-12):
 *   - the person's app → the repo's own `.env` file, git-ignored, written by Jarvis (shared/envFile.mjs);
 *   - Jarvis and its tools, for this project → the vault, scope `project`;
 *   - Jarvis and its tools, everywhere → the vault, scope `global`: every project, the ones added later too, but
 *     those that switched it off.
 * A session's environment gets the global secrets first, then the project's: a name in both, the project's wins. A
 * `.env` reaches no session: the command that needs it loads it.
 *
 * Plain JavaScript, shared by the MCP server (what a session may say) and the main process (what is stored).
 */

export const PROJECT = 'project'
export const GLOBAL = 'global'

/**
 * A scope as a session gives it. `global` and `project` are the words; before 2026-11-12 secret_set said `studio` and
 * secret_request and mcp_add said `all` for the same reach: a session started then still may, it means global.
 */
export function scopeOf(s) {
  return s === GLOBAL || s === 'studio' || s === 'all' ? GLOBAL : PROJECT
}

/**
 * What the value is, said by the session, never guessed from the name: `text` (pasted), `file-path` (a file the
 * person picks; its absolute path is the value) or `file-contents` (a file the person picks; its text is the value,
 * read by the main process — a PEM key an app reads from a variable).
 */
export const VALUE_KINDS = ['text', 'file-path', 'file-contents']
export function valueKindOf(s) {
  return VALUE_KINDS.includes(s) ? s : 'text'
}
