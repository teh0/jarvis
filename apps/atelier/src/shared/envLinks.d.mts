/** Links a working folder's `.env` files to the repo's own (see envLinks.mjs). */
export function linkEnvs(cwd: string, wt: string): { linked: number; kept: string[]; errors: string[] }
