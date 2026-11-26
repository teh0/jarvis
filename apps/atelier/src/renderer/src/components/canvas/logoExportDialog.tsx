// The logo's variants for the app's code: from which mark, in which colours, as a zip or a folder.
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { frameUrl } from '../../../../shared/canvas'
import { isHex, LOGO_DEFAULTS } from '../../../../shared/logoExport'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { run } from './exportActions'

/** What the export writes, as the person finds it in the folder (shared/logoExport.ts `logoPlan`). */
const MADE = [
  'ios/AppIcon.appiconset/ · Contents.json, Icon-1024.png…',
  'android/mipmap-*/ · ic_launcher, _round, _foreground',
  'web/ · favicon.ico, icon.svg, apple-touch-icon.png',
  'logo.svg',
]

/** A label above its field, as the dialogs' fields are. */
function Labelled({ label, children }: { label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-default">{label}</span>
      {children}
    </div>
  )
}

/** A colour said in hex, its square beside it. */
function HexField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }): React.JSX.Element {
  return (
    <span className="flex items-center gap-2">
      <span className="size-7 shrink-0 rounded-control border border-normal" style={{ background: isHex(value) ? value : 'transparent' }} aria-hidden />
      <Input value={value} onChange={(e) => onChange(e.target.value.trim())} aria-label={label} aria-invalid={!isHex(value) || undefined} spellCheck={false} className="w-28 font-mono" />
    </span>
  )
}

/** Choices on one line, a radio each, as a dialog's. */
function Choices<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; name: React.ReactNode }[]; label: string }): React.JSX.Element {
  return (
    <RadioGroup value={value} onValueChange={(v) => onChange(v as T)} aria-label={label} className="flex flex-wrap gap-x-5 gap-y-2">
      {items.map((x) => (
        <label key={x.id} className="flex cursor-pointer items-center gap-2 text-sm text-default">
          <RadioGroupItem value={x.id} />
          {x.name}
        </label>
      ))}
    </RadioGroup>
  )
}

/**
 * The mark (its SVG in `logo/`, `logo.svg` first — the logo skill's chosen one —, a choice only when there are several),
 * its colour on the icons (its own, or one colour over every shape), the icons' ground; what it shows an icon as; then
 * the save dialog, a zip or a folder (main/designExport.ts). The iOS icons come out opaque, as the App Store wants.
 */
export function LogoExportDialog({ project, slug, onClose }: { project: string; slug: string; onClose: () => void }): React.JSX.Element {
  const [marks, setMarks] = useState<string[] | null>(null)
  const [file, setFile] = useState('')
  const [tint, setTint] = useState<'own' | 'tinted'>('own')
  const [mark, setMark] = useState(LOGO_DEFAULTS.mark)
  const [ground, setGround] = useState(LOGO_DEFAULTS.ground)
  const [as, setAs] = useState<'zip' | 'folder'>('zip')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void window.atelier.designExport.logoMarks(project).then((m) => {
      setMarks(m)
      setFile(m[0] ?? '')
    })
  }, [project])
  const ok = !!file && isHex(ground) && (tint === 'own' || isHex(mark))
  const go = async (): Promise<void> => {
    setBusy(true)
    await run(file, true, () => window.atelier.designExport.logo(project, { file, mark: tint === 'own' ? null : mark, ground, as }))
    setBusy(false)
    onClose()
  }
  const src = file && frameUrl(slug, { file, kind: 'image', stamp: 'logo' })
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent heading={t('canvas.export.logo.heading')} className="w-dialog" bodyClassName="gap-5">
        <DialogDescription className="text-sm text-muted">{t('canvas.export.logo.lead')}</DialogDescription>
        {marks && marks.length === 0 && <p className="text-sm text-muted">{t('canvas.export.logo.none')}</p>}
        {marks && marks.length > 1 && (
          <Labelled label={t('canvas.export.logo.mark')}>
            <Choices value={file} onChange={setFile} label={t('canvas.export.logo.mark')} items={marks.map((m) => ({ id: m, name: <code className="font-mono text-xs">{m}</code> }))} />
          </Labelled>
        )}
        {src && (
          <div className="flex items-end gap-4" aria-hidden>
            {[96, 48, 24].map((size) => (
              <span key={size} className="grid place-items-center border border-subtle" style={{ width: size, height: size, background: isHex(ground) ? ground : undefined }}>
                <span
                  className={cn('block', tint === 'own' && 'bg-contain bg-center bg-no-repeat')}
                  style={{
                    width: size * 0.62,
                    height: size * 0.62,
                    ...(tint === 'own'
                      ? { backgroundImage: `url("${src}")` }
                      : { background: isHex(mark) ? mark : undefined, mask: `url("${src}") center / contain no-repeat`, WebkitMask: `url("${src}") center / contain no-repeat` }),
                  }}
                />
              </span>
            ))}
          </div>
        )}
        <Labelled label={t('canvas.export.logo.colour')}>
          <span className="flex flex-wrap items-center gap-4">
            <Choices value={tint} onChange={setTint} label={t('canvas.export.logo.colour')} items={[{ id: 'own', name: t('canvas.export.logo.own') }, { id: 'tinted', name: t('canvas.export.logo.tinted') }]} />
            {tint === 'tinted' && <HexField value={mark} onChange={setMark} label={t('canvas.export.logo.colour')} />}
          </span>
        </Labelled>
        <Labelled label={t('canvas.export.logo.ground')}>
          <HexField value={ground} onChange={setGround} label={t('canvas.export.logo.ground')} />
        </Labelled>
        <Labelled label={t('canvas.export.logo.made')}>
          <ul className="flex min-w-0 flex-col gap-0.5 font-mono text-xs text-muted">
            {MADE.map((line) => (
              <li key={line} className="truncate">
                {line}
              </li>
            ))}
          </ul>
        </Labelled>
        <Labelled label={t('canvas.export.logo.as')}>
          <Choices value={as} onChange={setAs} label={t('canvas.export.logo.as')} items={[{ id: 'zip', name: t('canvas.export.logo.zip') }, { id: 'folder', name: t('canvas.export.logo.folder') }]} />
        </Labelled>
        <DialogFooter showCloseButton>
          <Button variant="primary" size="sm" disabled={!ok || busy} onClick={() => void go()}>
            {t('canvas.export.logo.export')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
