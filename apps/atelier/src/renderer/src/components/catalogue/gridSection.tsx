// A grid of an analysis — its onboarding, a paywall —: what the analysis skills said of it, field by field.
import { t, type MessageKey } from '../../../../shared/i18n'
import { codeWord, fieldName, orderedFields, valueLines, type CatalogueField, type CatalogueGrid, type CatalogueScreen } from '../../../../shared/catalogue'
import { PhoneShot } from '@/components/catalogue/catalogueParts'
import { RowGroup } from '@/components/settings/section'
import { Pressable } from '@/components/ui/pressable'
import { SectionHeader } from '@/components/ui/section-header'

const SUMMARY: { key: 'good' | 'bad' | 'take'; label: MessageKey }[] = [
  { key: 'good', label: 'catalogue.summary.good' },
  { key: 'bad', label: 'catalogue.summary.bad' },
  { key: 'take', label: 'catalogue.summary.take' },
]

/**
 * A grid: its title, its three summary lines — what works, what doesn't, what to take — each under its word, then its
 * fields in one frame as a settings section's rows (settings/section.tsx): the field's name in French — its code, as
 * the grids and the search's tags name it, on the pointer —, its value, its quote, its note in grey; at the right « déduit » when it was inferred, and
 * how many screenshots show it, a click opening the first in the viewer. Beside it all, its leading capture large (`lead`),
 * held in view while the fields scroll: the paywall one opened from its card, its words beside it.
 */
export function GridSection({ grid, title, lead, onScreen }: { grid: CatalogueGrid; title: string; lead: CatalogueScreen | null; onScreen: (file: string) => void }): React.JSX.Element {
  const summary = SUMMARY.filter((s) => grid.summary?.[s.key])
  return (
    <section className="flex min-w-0 items-start gap-8">
      {lead && (
        <Pressable onClick={() => onScreen(lead.file)} title={lead.file} className="group sticky top-6 shrink-0 cursor-zoom-in outline-none">
          <PhoneShot screen={lead} className="w-56 transition-colors duration-120 group-hover:border-strong" />
        </Pressable>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <SectionHeader>{title}</SectionHeader>
        {summary.length > 0 && (
          <dl className="flex flex-col gap-3 px-1 pb-1">
            {summary.map((s) => (
              <div key={s.key} className="flex flex-col gap-0.5">
                <dt className="text-xs font-medium text-muted">{t(s.label)}</dt>
                <dd className="max-w-[78ch] text-sm text-default">{grid.summary?.[s.key]}</dd>
              </div>
            ))}
          </dl>
        )}
        <RowGroup>
          {orderedFields(grid.fields).map(([name, field]) => (
            <FieldRow key={name} name={name} field={field} onScreen={onScreen} />
          ))}
        </RowGroup>
      </div>
    </section>
  )
}

function FieldRow({ name, field, onScreen }: { name: string; field: CatalogueField; onScreen: (file: string) => void }): React.JSX.Element {
  const lines = valueLines(field)
  const screens = field.screens ?? []
  return (
    <div className="flex min-h-row-xl items-start gap-3 px-3 py-2.5">
      <span title={name} className="w-40 shrink-0 text-sm text-muted">
        {fieldName(name)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {lines.length > 0 ? lines.map((l, k) => <span key={k} className="text-sm text-default">{l}</span>) : <span className="text-sm text-muted">{t('catalogue.none')}</span>}
        {field.quote && <span className="text-sm text-default italic">{t('catalogue.quote', { quote: field.quote })}</span>}
        {field.note && <span className="text-xs text-muted">{field.note}</span>}
      </div>
      {(field.confidence || screens.length > 0) && (
        <span className="flex shrink-0 items-center gap-3 pt-0.5">
          {field.confidence && <span className="text-xs text-faint">{codeWord(field.confidence)}</span>}
          {screens.length > 0 && (
            <Pressable
              onClick={() => onScreen(screens[0])}
              title={screens.join('\n')}
              aria-label={t('catalogue.seeCaptures', { field: fieldName(name) })}
              className="font-mono text-xs text-muted tabular-nums transition-colors duration-120 hover:text-default"
            >
              {t('catalogue.captures', { count: screens.length })}
            </Pressable>
          )}
        </span>
      )}
    </div>
  )
}
