// A setup's conversation alive: the opening before anyone spoke, and what I am doing while I work.
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { SceneTitle, stillMotion } from '@/components/ui/scene'
import { ART } from '@/components/setup/kindArt'
import '@/components/ui/shimmer.css'
import './kindScene.css'
import './setupLive.css'

/**
 * The conversation not begun yet, in the middle of its scene: the mascot at work, the project's name writing itself, one
 * line of what comes. It goes as soon as I say a first thing.
 */
export function SetupOpening({ name, lead, failed = false }: { name: string; lead: string; /** the session could not start: the lead says why, in red */ failed?: boolean }): React.JSX.Element {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 bottom-28 flex flex-col items-center justify-center gap-4 px-8 text-center" role="status">
      <JarvisMark size={48} working={!failed} className="scene-mascot" />
      <div className="flex flex-col items-center gap-2">
        <SceneTitle text={name} typing={!stillMotion()} />
        <p className={cn('scene-lead max-w-[52ch] text-md text-balance', failed ? 'text-danger-text' : 'text-muted')}>{lead}</p>
      </div>
    </div>
  )
}

/**
 * What I am doing, above the box, in the line's place while the setup works (langage.md, 'The installer'): a picture of
 * the work itself — reading the repo, the sheet of code read line by line; building, the app's skeleton laid block by
 * block (the add-project scene's own pictures, kindArt.tsx) — else my face at work; then the sentence, in the first
 * person, shimmering, and under it the call at work or the helpers' in grey. Nothing when I don't work.
 */
export function SetupNow({ phase, step, doing, helpers }: { /** the phase at work's id */ phase: string; /** the step at work's title */ step: string; doing: string; helpers: string }): React.JSX.Element {
  const kind = phase === 'repo' ? 'import' : phase === 'build' ? 'create' : null
  const Art = kind ? ART[kind] : null
  const said = phase === 'repo' ? t('setupLive.reading') : phase === 'build' ? t('setupLive.building') : step ? t('setupLive.on', { step }) : t('setupLive.thinking')
  const detail = helpers || doing
  return (
    <div className="setup-now mx-auto flex w-full max-w-thread items-center gap-3 px-5 pt-1 pb-2" role="status">
      <span className="setup-now-art kind-art-alive" aria-hidden>
        {Art ? <Art /> : <JarvisMark size={26} working />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="shimmer-text truncate text-sm font-medium">{said}</span>
        {detail && <span className="truncate font-mono text-xs text-faint">{detail}</span>}
      </span>
    </div>
  )
}
