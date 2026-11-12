/** A secret of Jarvis's: this project's only, or every project's (see vault.mjs). */
export type VaultScope = 'project' | 'global'
export const PROJECT: 'project'
export const GLOBAL: 'global'
/** A scope as a session gives it, the old words (`studio`, `all`) meaning global. */
export function scopeOf(s: unknown): VaultScope
/** What a requested value is: pasted text, a file's path, or a file's text (see vault.mjs). */
export type ValueKind = 'text' | 'file-path' | 'file-contents'
export const VALUE_KINDS: ValueKind[]
export function valueKindOf(s: unknown): ValueKind
