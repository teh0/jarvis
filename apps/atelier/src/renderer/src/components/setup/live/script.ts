/**
 * The prototype's sample: a project created from nothing, played by a script so the screen can be judged before
 * anything is wired (Theo, 2026-11-02: « je veux qu'on voie le projet se construire sous nos yeux »). Throwaway.
 */
import type { FolderFile } from '@/components/project/files'

import sample from './sample.json'

export type Domain = { id: string; name: string; question: string; source: 'mockup' | 'docs' | 'studio'; where?: string; options: string[]; previews?: string[]; note?: string }
export type Part = { id: string; name: string; choices: { stack: string; reco?: boolean; why: string }[] }

// The words of the sample live in sample.json: screen text is never written in the code.
export const DRAFT: string = sample.draft
export const PARTS: Part[] = sample.parts
export const PROOF: string[] = sample.proof
export const DOMAINS = sample.domains as Domain[]
export const TALK: Record<string, string> = sample.talk
export const GAPS = sample.gapQs as { question: string; options: [string, string, boolean][] }[]
export const WORDS = new Map(sample.words as [string, { note: string; stack: string }][])


/** What the skeleton lays on the disk, in the order it is written. */
export const SKELETON = [
  'app/pubspec.yaml',
  'app/lib/main.dart',
  'app/lib/domain/booking/booking.dart',
  'app/lib/domain/booking/booking_repository.dart',
  'app/lib/application/book_session.dart',
  'app/lib/infrastructure/supabase_booking_repository.dart',
  'app/lib/presentation/planning/planning_page.dart',
  'app/test/application/book_session_test.dart',
  'app/AGENTS.md',
  'api/supabase/config.toml',
  'api/supabase/migrations/0001_bookings.sql',
  'api/AGENTS.md',
  'web/package.json',
  'web/app/layout.tsx',
  'web/app/page.tsx',
  'web/app/coach/page.tsx',
  'web/AGENTS.md',
  '.github/workflows/ci.yml',
  'AGENTS.md',
  'README.md',
]

/** A file written now: new, lit as the explorer lights a fresh one. */
export const touched = (files: FolderFile[], path: string): FolderFile[] => [
  ...files.filter((f) => f.path !== path),
  { path, mark: 'U', changedAt: Date.now() },
]
