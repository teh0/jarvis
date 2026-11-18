// The import's pieces after the repo (Theo, 2026-11-18, the scene's model): the repos taken so far, a repo already
// prepared for Jarvis.
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { LiveCard } from '@/components/ui/scene'
import { ArrowRight, Folder, RotateCw, X } from '@/components/ui/icons'
import { ProjectSquare } from '@/components/project/projectSquare'
import { home } from '@/components/setup/repoCards'
import { CardGrid, PageKeys, StartPage } from '@/components/setup/startPage'
import type { Frame } from '@/components/setup/folderPages'

/**
 * The repos taken for the project, as small chips over the page's cards: the primary first, named so (what it means in
 * its tooltip); the others with « Rendre principal » under the pointer and a cross to take them out.
 */
export function ChosenStrip({ paths, onPrimary, onRemove }: { paths: string[]; onPrimary: (path: string) => void; onRemove: (path: string) => void }): React.JSX.Element {
  return (
    <div className="flex w-full max-w-3xl flex-col items-center px-8 pt-4">
      <ul aria-label={t('tunnel.others.chosen')} className="flex flex-wrap justify-center gap-2">
        {paths.map((p, i) => {
          const name = p.split('/').pop() ?? p
          return (
            <li key={p} title={home(p)} className="group/chip scene-arrive flex h-8 items-center gap-2 rounded-full border border-subtle bg-base-low pr-1 pl-1.5">
              <ProjectSquare project={p} name={name} size={20} />
              <span className="text-sm font-medium text-default">{name}</span>
              {i === 0 ? (
                <span className="pr-2 font-mono text-xs text-faint" title={paths.length > 1 ? t('tunnel.code.roles') : undefined}>
                  {t('tunnel.code.primary').toLowerCase()}
                </span>
              ) : (
                <>
                  <Button variant="link" size="inline" className="hidden text-xs group-hover/chip:inline-flex group-focus-within/chip:inline-flex" onClick={() => onPrimary(p)}>
                    {t('tunnel.code.makePrimary')}
                  </Button>
                  <Button variant="quiet" size="icon-xs" className="rounded-full" aria-label={t('tunnel.code.remove')} title={t('tunnel.code.remove')} onClick={() => onRemove(p)}>
                    <X />
                  </Button>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * « Ce projet est déjà préparé pour Jarvis »: what its `.jarvis/` holds, in chips, then the two ways on as cards — add
 * it as it is (its window opens), or make a pass again (the revision); « Précédent » goes back to the repo, for one
 * imported by mistake.
 */
export function PreparedPage({ frame, folder, pieces, making, error, onAsIs, onAgain, onBack, onClose }: { frame: Frame; folder: string; pieces: string[]; making: boolean; error: string; onAsIs: () => void; onAgain: () => void; onBack: () => void; onClose: () => void }): React.JSX.Element {
  const ways = [
    { name: t('tunnel.prepared.asIs'), lead: t('tunnel.prepared.asIsLead'), icon: <ArrowRight className="size-4" />, go: onAsIs },
    { name: t('tunnel.prepared.again'), lead: t('tunnel.prepared.againLead'), icon: <RotateCw className="size-4" />, go: onAgain },
  ]
  return (
    <StartPage
      {...frame}
      heading={t('tunnel.prepared.title')}
      lead={t('tunnel.prepared.lead')}
      onEnter={onAsIs}
      keys={<PageKeys enter={t('tunnel.type.keys.launch')} />}
      buttons={
        <>
          <Button variant="quiet" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="quiet" size="sm" onClick={onBack}>
            {t('assistant.back')}
          </Button>
        </>
      }
    >
      <div className="flex w-full max-w-2xl flex-col items-center px-8 pt-6 pb-3">
        <div className="scene-rise flex flex-col items-center gap-2" style={{ '--i': 0 } as React.CSSProperties}>
          <span className="flex items-center gap-2 font-mono text-xs text-muted">
            <Folder className="size-3.5" aria-hidden />
            {t('tunnel.prepared.folder', { home: home(folder) })}
          </span>
          <ul aria-label={t('tunnel.prepared.found')} className="flex flex-wrap justify-center gap-1.5">
            {pieces.map((p) => (
              <li key={p} className="rounded-full border border-subtle bg-base-low px-2.5 py-0.5 font-mono text-xs text-default">
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <CardGrid narrow label={t('tunnel.prepared.title')}>
        {ways.map((w, i) => (
          <div key={w.name} className="scene-rise" style={{ '--i': i + 1 } as React.CSSProperties}>
            <LiveCard data-card autoFocus={i === 0} disabled={making} onClick={w.go} className="start-card flex h-full w-full min-w-0 flex-col gap-2 p-5">
              <span className="flex items-center gap-2">
                <span className="heading-md text-strong">{w.name}</span>
                <span className="flex-1" />
                <span className="scene-go text-default">{w.icon}</span>
              </span>
              <span className="text-sm text-muted">{w.lead}</span>
            </LiveCard>
          </div>
        ))}
        {error && <p className="col-span-2 text-xs text-danger-text">{error}</p>}
      </CardGrid>
    </StartPage>
  )
}
