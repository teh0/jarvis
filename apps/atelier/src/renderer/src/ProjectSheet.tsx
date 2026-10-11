import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { StateLabel } from '@/components/design/state'
import { RelativeTime } from '@/components/design/misc'
import { RowGroup, SettingsRow } from '@/components/design/settings'
import {
  SHEET_FIELDS,
  SHEET_PARTS,
  hasPlainSecret,
  isSheetPart,
  type ProjectSheet as Sheet,
  type SheetHistoryEntry,
  type SheetText,
} from '../../shared/demo'
import { t } from '../../shared/i18n'

const EMPTY = Object.fromEntries(SHEET_PARTS.map((p) => [p, ''])) as SheetText
const textOf = (f: Sheet): SheetText => Object.fromEntries(SHEET_PARTS.map((p) => [p, f[p] ?? ''])) as SheetText

/**
 * A project's sheet (decision 012), laid out like the settings: what the AI
 * needs to know to launch the app, see it, sign in, verify it, not break it
 * and ship it. The project's first demo fills it in with you and tries it;
 * here you read it and correct it.
 *
 * Every part is free text (ticket 13): « Voir » no longer has a fixed value,
 * the local address is written in « Lancer ». A monorepo has a paragraph per
 * sub-project in each part.
 */
export default function ProjectSheet({ project }: { project: string }): React.JSX.Element {
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [fields, setFields] = useState<SheetText>(EMPTY)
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
      setFields(f ? textOf(f) : EMPTY)
      setLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [project, version])

  const updateField = (k: keyof SheetText, v: string): void => {
    setFields((c) => ({ ...c, [k]: v }))
    setDirty(true)
  }
  const secret = SHEET_PARTS.some((p) => hasPlainSecret(fields[p]))
  /** A part's name in the history; rows of the old « Adresse » keep theirs. */
  const partName = (field: string): string =>
    SHEET_FIELDS.find((c) => c.id === field)?.name ?? (field === 'url' ? t('projectSheet.address') : field)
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
            {history.map((m) => (
              <div key={m.id} className="group flex min-h-8 items-center gap-3 px-3 py-1.5 text-ui">
                <span className="w-24 shrink-0 font-medium">{partName(m.field)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-note" title={m.value_after}>
                    {m.value_after || <span className="text-muted-foreground">{t('projectSheet.emptied')}</span>}
                  </span>
                  {m.reason && <span className="block truncate text-note text-muted-foreground">{m.reason}</span>}
                </span>
                <span className="shrink-0 text-note text-muted-foreground">{m.author}</span>
                <RelativeTime date={m.at} className="w-16 text-right" />
                {/* A row of the old « Adresse » is not reverted: the address is in « Lancer » now. */}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!isSheetPart(m.field)}
                  className={
                    isSheetPart(m.field)
                      ? 'h-6 px-2 text-note opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                      : 'invisible h-6 px-2 text-note'
                  }
                  title={
                    m.value_before
                      ? t('projectSheet.revertTo', { value: m.value_before })
                      : t('projectSheet.revertToEmpty')
                  }
                  onClick={() => void window.atelier.revertChange(m.id).then(() => setVersion((v) => v + 1))}
                >
                  {t('projectSheet.revert')}
                </Button>
              </div>
            ))}
          </RowGroup>
        </section>
      )}
    </form>
  )
}
