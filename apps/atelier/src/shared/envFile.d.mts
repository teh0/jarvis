/** Where an app variable goes: a `.env*` file inside the repo, ignored by git (see envFile.mjs). */
export function envFileTarget(repo: string, file: string): { ok: true; path: string; rel: string; reason: '' } | { ok: false; reason: string }
/** `NAME=value`, quoted so dotenv reads the value back exactly; null when no quoting can. */
export function envLine(name: string, value: string): string | null
/** Set `name` in a `.env` file, its line replaced or added (see envFile.mjs). */
export function writeEnvValue(path: string, name: string, value: string): { ok: boolean; reason: string }
