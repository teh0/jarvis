/** Where an app variable goes: a `.env*` file inside the repo, ignored by git (see envFile.mjs). */
export function envFileTarget(repo: string, file: string): { ok: true; path: string; rel: string; reason: '' } | { ok: false; reason: string }
/** `NAME=value`, quoted so dotenv reads the value back exactly; null when no quoting can. */
export function envLine(name: string, value: string): string | null
/** Set `name` in a `.env` file, its line replaced or added (see envFile.mjs). */
export function writeEnvValue(path: string, name: string, value: string): { ok: boolean; reason: string }
/** `.env` or `.env.<anything>`, the examples (`.env.example`, `.sample`, `.template`) aside: a file that may hold values. */
export function isSecretEnvName(name: string): boolean
/** The project's git-ignored `.env` files that may hold values, paths from the project, sorted. */
export function projectEnvFiles(project: string): string[]
/** A `.env` file's variables as dotenv reads them; {} when unreadable. */
export function readEnvFile(path: string): Record<string, string>
