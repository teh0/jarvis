import { ProjectIcon } from '@/components/design/projectIcon'
import { StateIcon } from '@/components/design/state'
import type { Statut } from './missionPicture'

/**
 * A mission's icon wherever it shows (Theo, 2026-10-24: « le carré, c'est assez abstrait », « je préfère qu'on affiche
 * le logo du projet »): its project's logo, the landmark you know from the desktop, and its state as a jewel in the
 * corner — ✓ done, ▶ at work, ! waits on you.
 */
export function MissionIcon({ project, name, statut, size }: { project: string; name: string; statut: Statut; size: number }): React.JSX.Element {
  const state = statut === 'attention' ? 'waitingOnYou' : statut === 'actif' ? 'active' : statut === 'termine' ? 'done' : statut === 'danger' ? 'error' : 'pending'
  const jewel = Math.max(10, Math.round(size * 0.42))
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <ProjectIcon project={project} name={name} size={size} />
      <span className="absolute grid place-items-center rounded-full bg-[var(--bureau-fenetre)] shadow-[0_0_0_1.5px_var(--bureau-fenetre)]" style={{ right: -jewel / 3, bottom: -jewel / 3 }}>
        <StateIcon state={state} size={jewel} />
      </span>
    </span>
  )
}
