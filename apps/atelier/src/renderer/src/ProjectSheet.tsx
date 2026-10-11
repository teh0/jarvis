import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { StateLabel } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { RowGroup, SettingsRow } from '@/components/design/settings'
import {
  SHEET_FIELDS,
  VIEWER_NAMES,
  VIEWERS,
  hasPlainSecret,
  readViewers,
  type ProjectSheet as Sheet,
  type SheetHistoryEntry,
  type Viewer,
} from '../../shared/demo'
import { t } from '../../shared/i18n'

type EditableFields = Pick<Sheet, 'view' | 'launch' | 'url' | 'sign_in' | 'verify' | 'guardrails' | 'release_process'>
const EMPTY: EditableFields = { view: [], launch: '', url: '', sign_in: '', verify: '', guardrails: '', release_process: '' }

/**
 * A project's sheet (decision 012), laid out like the settings: what the AI
 * needs to know to launch the app, see it, sign in, verify it and not break
 * it. The project's first demo fills it in with you and tries it; here you
 * read it and correct it.
 *
 * Only one fixed field, "Voir", because the atelier opens the matching panel;
 * the rest is free text (decision 014). "Voir" is a list: an app and its
 * back-office are seen in the simulator AND the browser (decision 012).
 */
export default function ProjectSheet({ project }: { project: string }): React.JSX.Element {
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [fields, setFields] = useState<EditableFields>(EMPTY)
  const [dirty, setDirty] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [history, setHistory] = useState<(SheetHistoryEntry & { author: string })[]>([])
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let alive = true
    // An atelier started before the history existed lacks the call: the sheet shows without it.
    void (window.atelier.sheetHistory?.(project) ?? Promise.resolve([])).then((h) => alive && setHistory(h))
    void window.atelier.projectSheet(project).then((f) => {
      if (!alive) return
      setSheet(f)
      setFields(f ? { view: f.view, launch: f.launch, url: f.url, sign_in: f.sign_in, verify: f.verify, guardrails: f.guardrails, release_process: f.release_process ?? '' } : EMPTY)
      setLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [project, version])

  const updateField = (k: Exclude<keyof EditableFields, 'view'>, v: string): void => {
    setFields((c) => ({ ...c, [k]: v }))
    setDirty(true)
  }
  /** « Aucun » stands alone: picking it clears the others, and the reverse. */
  const updateViewers = (next: string[]): void => {
    const added = next.find((v) => !fields.view.includes(v as Viewer))
    const views = (added === 'none' ? ['none'] : next.filter((v) => v !== 'none')) as Viewer[]
    setFields((c) => ({ ...c, view: views }))
    setDirty(true)
  }
  const secret = [fields.url, ...SHEET_FIELDS.map((c) => fields[c.id])].some((v) => hasPlainSecret(v))
  /** A history value as read: « Voir » by its names, the rest as written. */
  const shown = (field: string, value: string): string =>
    field === 'view' ? readViewers(value).map((v) => VIEWER_NAMES[v]).join(', ') : value
  const save = (): void => {
    void window.atelier.writeProjectSheet(project, fields).then(() => {
      setDirty(false)
      setVersion((v) => v + 1)
    })
  }

  if (!loaded) return <RowGroup className="h-40">{null}</RowGroup>

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!secret) save()
      }}
    >
      <RowGroup>
        <SettingsRow
          label={t('projectSheet.state')}
          description={
            sheet?.tried_at
              ? sheet.trial || t('projectSheet.triedByDemo')
              : t('projectSheet.firstDemo')
          }
        >
          {sheet?.tried_at ? (
            <>
              <StateLabel state="done" label={t('projectSheet.tried')} />
              <RelativeTime date={sheet.tried_at} />
            </>
          ) : (
            <StateLabel state="pending" label={sheet ? t('projectSheet.neverTried') : t('projectSheet.toWrite')} />
          )}
        </SettingsRow>

        <SettingsRow label={t('projectSheet.view')} description={t('projectSheet.viewHelp')}>
          <ToggleGroup
            type="multiple"
            size="sm"
            value={fields.view}
            onValueChange={updateViewers}
            aria-label={t('projectSheet.viewLabel')}
          >
            {VIEWERS.map((v) => (
              <ToggleGroupItem key={v} value={v} className="h-6 px-2 text-note">
                {VIEWER_NAMES[v]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </SettingsRow>

        {fields.view.includes('browser') && (
          <>
            <SettingsRow label={t('projectSheet.address')} description={t('projectSheet.addressHelp')} />
            <div className="px-3 pb-2">
              <Input
                value={fields.url}
                onChange={(e) => updateField('url', e.target.value)}
                placeholder="http://localhost:5173"
                aria-label={t('projectSheet.address')}
                className="h-7 font-mono text-note md:text-note"
              />
            </div>
          </>
        )}

        {SHEET_FIELDS.map((c) => (
          <div key={c.id}>
            <SettingsRow
              label={c.name}
              description={c.id === 'sign_in' ? t('projectSheet.signInHelp', { help: c.help }) : c.help}
            />
            <div className="px-3 pb-2">
              <Textarea
                value={fields[c.id]}
                onChange={(e) => updateField(c.id, e.target.value)}
                aria-label={c.name}
                aria-invalid={hasPlainSecret(fields[c.id]) || undefined}
                rows={2}
                className="min-h-14 resize-none py-1.5"
              />
              {hasPlainSecret(fields[c.id]) && (
                <p className="mt-1 text-note text-etat-danger-texte">
                  {t('projectSheet.plainSecret')}
                </p>
              )}
            </div>
          </div>
        ))}

        <div className="flex h-11 items-center justify-end gap-2 px-3">
          {sheet && (
            <span className="mr-auto text-note text-muted-foreground">
              {t('projectSheet.modified')} <RelativeTime date={sheet.updated_at} className="inline" />
            </span>
          )}
          <Button type="submit" size="sm" variant="outline" className="h-7 text-ui" disabled={!dirty || secret}>
            {t('settings.save')}
          </Button>
        </div>
      </RowGroup>

      {/* What changed, and who proposed it: nothing changes without your
          consent, but sometimes you accept too fast. Reverting adds a row. */}
      {history.length > 0 && (
        <section className="mt-6 flex flex-col gap-2">
          <h3 className="text-ui font-medium">{t('projectSheet.history')}</h3>
          <RowGroup>
            {history.map((m) => {
              const fieldName = m.field === 'view' ? t('projectSheet.view') : (SHEET_FIELDS.find((c) => c.id === m.field)?.name ?? m.field)
              return (
                <div key={m.id} className="group flex min-h-8 items-center gap-3 px-3 py-1.5 text-ui">
                  <span className="w-24 shrink-0 font-medium">{fieldName}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-note" title={shown(m.field, m.value_after)}>
                      {shown(m.field, m.value_after) || <span className="text-muted-foreground">{t('projectSheet.emptied')}</span>}
                    </span>
                    {m.reason && <span className="block truncate text-note text-muted-foreground">{m.reason}</span>}
                  </span>
                  <span className="shrink-0 text-note text-muted-foreground">{m.author}</span>
                  <RelativeTime date={m.at} className="w-16 text-right" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-note opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    title={
                      shown(m.field, m.value_before)
                        ? t('projectSheet.revertTo', { value: shown(m.field, m.value_before) })
                        : t('projectSheet.revertToEmpty')
                    }
                    onClick={() => void window.atelier.revertChange(m.id).then(() => setVersion((v) => v + 1))}
                  >
                    {t('projectSheet.revert')}
                  </Button>
                </div>
              )
            })}
          </RowGroup>
        </section>
      )}
    </form>
  )
}
