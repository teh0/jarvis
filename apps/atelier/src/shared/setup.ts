import type { Scope } from './types.js'

/**
 * The project's sub-projects, as a session reads them: where each part lives
 * and its stack, so an agent knows where to look from the first minute. They
 * come from the detection alone, so they are given as a hint: the repo itself
 * is the truth. Empty for a project in one piece: there is nothing to point at.
 */
export function subProjectsRole(scopes: Scope[]): string {
  if (scopes.length === 0 || (scopes.length === 1 && scopes[0].path === '.')) return ''
  return [
    'The parts Jarvis detects in this repo (a hint: the repo itself is the truth):',
    ...scopes.map((s) => `- ${s.path}: ${s.stacks.map((h) => h.stack).join(' + ')} (${s.kind})`),
  ].join('\n')
}
