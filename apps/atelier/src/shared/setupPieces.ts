/**
 * The pieces of a project's foundation (`.jarvis/`), as its page shows them.
 * Each has one skill that writes it (decision 025): the setup asks, the steps complete.
 */
export type Piece = { id: string; file: string; name: string; title: string; optional: boolean }

export const PIECES: Piece[] = [
  { id: 'guardrails', file: '.jarvis/guardrails.md', name: 'Garde-fous', title: 'Les garde-fous', optional: false },
  { id: 'product', file: '.jarvis/product.md', name: 'Produit', title: 'Le produit', optional: true },
  // Domain-driven (decision 020): the domains and their ubiquitous language. Grows with the tickets.
  { id: 'glossary', file: '.jarvis/glossary.md', name: 'Glossaire', title: 'Les domaines et leurs mots', optional: false },
  // The model domain, how one domain is filed (decision 020): written by the first ticket that shapes it.
  { id: 'architecture', file: '.jarvis/architecture.md', name: 'Architecture', title: 'L’architecture', optional: false },
  { id: 'signin', file: '.jarvis/sign-in.md', name: 'Connexion', title: 'Se connecter à l’app', optional: true },
  { id: 'release', file: '.jarvis/release.md', name: 'Livrer', title: 'La livraison', optional: true },
  // The tidy-up: what doesn't fit Jarvis's mould goes, moves or is renamed, in one commit. Its list is a
  // draft shown for validation, never committed: git history is the record.
  { id: 'tidy', file: '.jarvis/cleanup.md', name: 'Ménage', title: 'Le ménage', optional: true },
  { id: 'agents', file: 'AGENTS.md', name: 'AGENTS.md', title: 'La porte d’entrée', optional: false },
]
