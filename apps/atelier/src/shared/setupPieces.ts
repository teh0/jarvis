/**
 * The pieces of a project's foundation (`.jarvis/`), as its page shows them.
 * Each has one skill that writes it (decision 025): the setup asks, the steps complete.
 */
import { t } from './i18n/index.js'

export type Piece = { id: string; file: string; name: string; title: string; optional: boolean }

export const PIECES: Piece[] = [
  { id: 'guardrails', file: '.jarvis/guardrails.md', name: t('projectPiece.name.guardrails'), title: t('projectPiece.title.guardrails'), optional: false },
  { id: 'product', file: '.jarvis/product.md', name: t('projectPiece.name.product'), title: t('projectPiece.title.product'), optional: true },
  // Domain-driven (decision 020): the domains and their ubiquitous language. Grows with the tickets.
  { id: 'glossary', file: '.jarvis/glossary.md', name: t('projectPiece.name.glossary'), title: t('projectPiece.title.glossary'), optional: true },
  // The model domain, how one domain is filed (decision 020): written by the first ticket that shapes it.
  { id: 'architecture', file: '.jarvis/architecture.md', name: t('projectPiece.name.architecture'), title: t('projectPiece.title.architecture'), optional: false },
  { id: 'signin', file: '.jarvis/test-accounts.md', name: t('projectPiece.name.signin'), title: t('projectPiece.title.signin'), optional: true },
  { id: 'release', file: '.jarvis/release.md', name: t('projectPiece.name.release'), title: t('projectPiece.title.release'), optional: true },
  // The tidy-up: what doesn't fit Jarvis's mould goes, moves or is renamed, in one commit. Its list is a
  // draft shown for validation, never committed: git history is the record.
  { id: 'tidy', file: '.jarvis/cleanup.md', name: t('projectPiece.name.tidy'), title: t('projectPiece.title.tidy'), optional: true },
  { id: 'agents', file: 'AGENTS.md', name: 'AGENTS.md', title: t('projectPiece.title.agents'), optional: false },
]
