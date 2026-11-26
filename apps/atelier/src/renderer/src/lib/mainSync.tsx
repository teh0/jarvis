// A project's default branch against its remote, as the screens show it, and « Mettre à jour main » from any of them.
import { useEffect, useState } from 'react'
import { poll, useSteady } from '@/lib/poll'
import { toast } from 'sonner'
import type { MainSync, UpdateRefusal } from '../../../shared/mainSync'
import { t } from '../../../shared/i18n'
import { DesktopToast } from '@/components/ui/toast'
import { SETUP_APPLIED } from '@/components/setup/useSetup'

/** Said on the window when a project's default branch moved: every reading of it asks again. */
export const MAIN_UPDATED = 'jarvis:main-updated'

/**
 * A project's default branch as the main process last read it (it asks the remote at most once a minute), read again
 * every `every` ms and whenever it moved; the remote asked at once when the window comes back (from merging the PR on
 * GitHub, say). Null while unknown or without a project.
 */
export function useMainSync(project: string | null, every = 15_000): MainSync | null {
  const [sync, setSync] = useSteady<MainSync | null>(null)
  useEffect(() => {
    setSync(null)
    if (!project) return
    let alive = true
    const read = (force = false): void => void window.atelier.mainSync(project, force).then((s) => alive && setSync(s), () => undefined)
    const stop = poll(read, every)
    const moved = (): void => read()
    const back = (): void => read(true)
    window.addEventListener(MAIN_UPDATED, moved)
    window.addEventListener('focus', back)
    return () => {
      alive = false
      stop()
      window.removeEventListener(MAIN_UPDATED, moved)
      window.removeEventListener('focus', back)
    }
  }, [project, every])
  return sync
}

/** Why it can't be brought up to date, in words. */
export const refusalOf = (r: UpdateRefusal, name: string, s: MainSync): string => (r ? t(`mainSync.refusal.${r}`, { name, base: s.base, current: s.current }) : '')

/** What « Mettre à jour main » did, in words: done, or why not — and git's own words when it refused itself. */
export type Updated = { ok: boolean; said: string; reason: string }

/**
 * « Mettre à jour main » on a click: a fast-forward of the default branch, or why not — said in a toast unless the
 * screen that asked says it itself (`toastIt` false); then every reading of it asks again.
 */
export async function updateMain(project: string, name: string, toastIt = true): Promise<Updated> {
  const r = await window.atelier.updateMain(project).catch((e: unknown) => ({ ok: false, refusal: '' as const, reason: String(e), sync: null }))
  const base = r.sync?.base ?? 'main'
  const said = r.ok ? t('mainSync.done', { base }) : r.refusal && r.sync ? refusalOf(r.refusal, name, r.sync) : t('mainSync.failed', { base })
  // In a toast, what happened in its title, short; why under it, on two lines at most.
  const title = r.ok ? said : r.refusal ? t('mainSync.untouched', { base }) : said
  const line = r.ok ? name : r.refusal ? said : r.reason || name
  if (toastIt)
    void toast.custom(
      (id) => <DesktopToast title={title} tone={r.ok ? 'success' : 'attention'} line={line} onOpen={() => toast.dismiss(id)} onClose={() => toast.dismiss(id)} />,
      { duration: 6000, unstyled: true },
    )
  window.dispatchEvent(new Event(MAIN_UPDATED))
  // The setup's foundation is now in the repo: the sidebar reads it again at once.
  if (r.ok) window.dispatchEvent(new Event(SETUP_APPLIED))
  return { ok: r.ok, said, reason: r.reason }
}

/** « Mettre à jour main » as a button needs it: while it runs, what it did last, and the click. */
export function useUpdateMain(project: string, name: string, toastIt = true): { busy: boolean; last: Updated | null; run: () => Promise<Updated> } {
  const [busy, setBusy] = useState(false)
  const [last, setLast] = useState<Updated | null>(null)
  const run = async (): Promise<Updated> => {
    setBusy(true)
    try {
      const r = await updateMain(project, name, toastIt)
      setLast(r)
      return r
    } finally {
      setBusy(false)
    }
  }
  return { busy, last, run }
}
