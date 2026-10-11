import { Check, FolderOpen, FolderPlus } from 'lucide-react'
import { cn } from 'cn'
import type { SetupMode } from '../../../shared/setup'
import { t } from '../../../shared/i18n'

/** « Départ »: import a folder already on the Mac, or create a project. */
export default function StartStep({
  mode,
  onMode,
}: {
  mode: SetupMode
  onMode: (m: SetupMode) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <ChoiceRow
        icon={<FolderOpen className="size-5" />}
        title={t('setup.start.importTitle')}
        detail={t('setup.start.importDetail')}
        selected={mode === 'import'}
        onSelect={() => onMode('import')}
      />
      <ChoiceRow
        icon={<FolderPlus className="size-5" />}
        title={t('setup.start.createTitle')}
        detail={t('setup.start.createDetail')}
        selected={mode === 'create'}
        onSelect={() => onMode('create')}
      />
    </div>
  )
}

function ChoiceRow({
  icon,
  title,
  detail,
  selected,
  onSelect,
}: {
  icon: React.ReactNode
  title: string
  detail: string
  selected: boolean
  onSelect: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-center gap-3 rounded-md border px-4 py-3 text-left',
        selected ? 'border-foreground/40 bg-accent' : 'hover:bg-accent/50',
      )}
    >
      <span className="text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-ui font-medium">{title}</span>
        <span className="block text-note text-muted-foreground">{detail}</span>
      </span>
      {selected && <Check className="size-4" />}
    </button>
  )
}
