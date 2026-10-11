import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { SettingsSection, RowGroup, EmptyRow, Segments } from '@/components/design/settings'
import StackLogo from '../StackLogo'
import { choicesOf, type FoundRow } from '../../../shared/setup'
import { t } from '../../../shared/i18n'

/**
 * « Ce qu'on a trouvé »: one row per sub-project — checkbox, path, stack and
 * its evidence, App / Librairie — and « Ajouter un dossier… ». Every change is
 * stored at once: it drives the project's sub-projects, and quitting loses nothing.
 */
export default function FoundStep({
  project,
  onChanged,
}: {
  project: string
  /** the project's sub-projects changed */
  onChanged: () => void
}): React.JSX.Element {
  const [rows, setRows] = useState<FoundRow[] | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    void window.atelier.setup.found(project).then(setRows)
  }, [project])

  const save = (next: FoundRow[]): void => {
    setRows(next)
    void window.atelier.setup.setChoices(project, choicesOf(next)).then(onChanged)
  }
  const set = (i: number, patch: Partial<FoundRow>): void => {
    if (rows) save(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  }

  const addFolder = async (): Promise<void> => {
    setMessage(null)
    const r = await window.atelier.setup.addFolder(project)
    if (!r.ok) return setMessage(r.reason)
    setRows(r.rows)
    onChanged()
  }

  return (
    <SettingsSection title={t('setup.found.title', { count: rows?.filter((r) => r.kept).length ?? 0 })}>
      <RowGroup>
        {rows === null && <EmptyRow>{t('setup.found.reading')}</EmptyRow>}
        {rows?.length === 0 && <EmptyRow>{t('setup.found.none')}</EmptyRow>}
        {rows?.map((r, i) => (
          <div key={r.path} className={cn('flex h-11 items-center gap-3 px-3', !r.kept && 'text-muted-foreground')}>
            <Checkbox checked={r.kept} onCheckedChange={(c) => set(i, { kept: c === true })} aria-label={r.path} />
            <span className="w-[180px] truncate font-mono text-note text-foreground">{r.path}</span>
            <span className="flex w-[160px] min-w-0 items-center gap-1.5 text-ui">
              {r.stacks.map((h) => (
                <StackLogo key={h.stack} stack={h.stack} size={14} />
              ))}
              <span className="truncate">{r.stacks.map((h) => h.stack).join(' · ')}</span>
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">
              {[r.kindEvidence, ...r.stacks.map((h) => h.evidence)].filter(Boolean).join(' · ')}
            </span>
            <Segments
              label={t('setup.found.role')}
              value={r.kind}
              onChoose={(v) => set(i, { kind: v })}
              options={[
                { id: 'app' as const, name: t('setup.found.app') },
                { id: 'library' as const, name: t('setup.found.library') },
                { id: 'tool' as const, name: t('setup.found.tool') },
                ...(r.kind === 'example' ? [{ id: 'example' as const, name: t('setup.found.example') }] : []),
              ]}
            />
          </div>
        ))}
        <EmptyRow
          action={
            <Button variant="ghost" size="sm" className="h-7 gap-1 text-ui" onClick={() => void addFolder()}>
              <Plus className="size-3.5" /> {t('setup.found.addFolder')}
            </Button>
          }
        >
          {message ?? t('setup.found.missing')}
        </EmptyRow>
      </RowGroup>
    </SettingsSection>
  )
}
