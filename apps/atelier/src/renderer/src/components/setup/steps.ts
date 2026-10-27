// The setup's chapters and the installer's column once the project exists.
import { SETUP_CHAPTERS } from '../../../../shared/setupChapters'
import { t } from '../../../../shared/i18n'
import type { InstallerStep } from '@/components/bureau/installer'

/** The import's first chapter: the installer draws it as its own step, « Analyse du dossier ». */
export const READING = 'Lecture du projet'


/** The chapters every setup goes through, before the session says its own. */
export const EVERY = SETUP_CHAPTERS.filter((c) => c.for === 'every').map((c) => c.name)
/** A new project's chapters: every one, « Créer » (the skeleton) in its place. */
export const NEW = SETUP_CHAPTERS.filter((c) => c.for !== 'import').map((c) => c.name)

/**
 * The setup's column once the project exists (Theo, 2026-10-26: « l'installation devrait être une conversation […] Jarvis
 * mène une véritable enquête »): the installer's pages done — welcome, kind, then the source and the other repos, or
 * the place —, then the chapters of the inquiry as the session declares them (the reading of the folder first for an
 * import), each done, current or to come, the amber dot on the one a question waits in, then the end.
 */
export function journey(chapters: InstallerStep[], created: boolean, ended = false): InstallerStep[] {
  const pre = created ? ['type', 'name'] : ['type', 'source', 'others']
  return [
    { name: t('assistant.step.welcome'), look: 'done' as const },
    ...pre.map((id) => ({ name: t(`tunnel.step.${id}` as 'tunnel.step.type'), look: 'done' as const })),
    ...chapters.map((c) => (ended ? { ...c, look: 'done' as const, waiting: false } : c)),
    { name: t('assistant.step.end'), look: ended ? ('current' as const) : ('later' as const) },
  ]
}

export const later = (names: string[]): InstallerStep[] => names.map((name) => ({ name, look: 'later' as const }))
