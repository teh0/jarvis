/**
 * The setup's chapters (Theo, 2026-10-16: a minimum of structure): the same, under the same
 * names, in the same order at every setup — an import without `Créer`, a new project without
 * `Lecture du projet`. Each has its proof: the piece committed on the setup's branch; Jarvis checks
 * it, so a chapter declared done without its piece shows as such. The foundation skill holds the same
 * table (a test keeps the two in step).
 */
export type SetupChapter = {
  name: string
  /** what it is for: an import, a new project, or every project */
  for: 'import' | 'new' | 'every'
  /** its piece, as a path in the repo; 'skeleton' for `Créer`; null when there is none to check */
  proof: string | null
}

export const SETUP_CHAPTERS: SetupChapter[] = [
  { name: 'Lecture du projet', for: 'import', proof: null },
  { name: 'Produit', for: 'every', proof: '.jarvis/product.md' },
  { name: 'Règles', for: 'every', proof: '.jarvis/guardrails.md' },
  { name: 'Technique', for: 'every', proof: '.jarvis/architecture.md' },
  { name: 'Se connecter', for: 'every', proof: '.jarvis/test-accounts.md' },
  { name: 'Livrer', for: 'every', proof: '.jarvis/release.md' },
  { name: 'En local', for: 'every', proof: '.jarvis/local.md' },
  // Last before the tidy-up: the skeleton waits for every answer (Theo, 2026-10-26: create only once
  // every answer is in).
  { name: 'Créer', for: 'new', proof: 'skeleton' },
  { name: 'Rangement', for: 'every', proof: 'AGENTS.md' },
]

export const proofOf = (chapter: string): string | null => SETUP_CHAPTERS.find((c) => c.name === chapter)?.proof ?? null
