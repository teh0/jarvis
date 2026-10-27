import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { ROLES } from '../../../../shared/roles'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Kbd } from '@/components/ui/kbd'
import { Count, Pill, type PillTone } from '@/components/ui/pill'
import { Progress, ProgressRing } from '@/components/ui/progress'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Row } from '@/components/ui/row'
import { SectionHeader } from '@/components/ui/section-header'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { Tabs } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Grid } from '@/components/ui/icons'

const THEMES = ['ash', 'dark', 'onyx'] as const
const BUTTONS = ['primary', 'secondary', 'danger', 'ghost', 'quiet', 'link'] as const
const PILLS: PillTone[] = ['neutral', 'active', 'attention', 'success', 'danger']
const DOTS: DotState[] = ['neutral', 'todo', 'active', 'attention', 'success', 'danger']

/**
 * The kit page, in development only (⌘K 'Kit'): every piece of components/ui and every colour role, drawn side by
 * side in Ash, Dark and Onyx — each column under its theme's class — to see at a glance what a theme breaks.
 */
export function KitPage(): React.JSX.Element {
  return (
    <div className="grid min-w-0 grid-cols-3 gap-4 p-4">
      {THEMES.map((theme) => (
        <Column key={theme} theme={theme} />
      ))}
    </div>
  )
}

function Column({ theme }: { theme: (typeof THEMES)[number] }): React.JSX.Element {
  const [tab, setTab] = useState<'one' | 'two'>('one')
  return (
    <section className={cn(`theme-${theme}`, 'flex min-w-0 flex-col gap-5 rounded-card border border-subtle bg-base-lower p-4 text-body text-default')}>
      <SectionHeader count={t(`kit.theme.${theme}`)}>{t('kit.theme.title')}</SectionHeader>

      <div className="flex flex-col gap-2">
        <SectionHeader>{t('kit.pieces')}</SectionHeader>
        <div className="flex flex-wrap gap-2">
          {BUTTONS.map((v) => (
            <Button key={v} variant={v} size="sm">
              {v}
            </Button>
          ))}
        </div>
        <Input placeholder={t('kit.sample.field')} />
        <Textarea placeholder={t('kit.sample.field')} />
        <div className="flex items-center gap-4">
          <Checkbox defaultChecked aria-label={t('kit.sample.check')} />
          <RadioGroup defaultValue="a" className="flex gap-2" aria-label={t('kit.sample.check')}>
            <RadioGroupItem value="a" />
            <RadioGroupItem value="b" />
          </RadioGroup>
          <Kbd>⌘K</Kbd>
          <Count n={3} tone="alert" />
          <Count n={12} />
          <JarvisMark size={24} />
        </div>
        <Tabs tabs={[{ id: 'one', name: t('kit.sample.tab1') }, { id: 'two', name: t('kit.sample.tab2'), count: 2 }]} value={tab} onChange={setTab} label={t('kit.pieces')} />
        <div className="flex flex-wrap items-center gap-2">
          {PILLS.map((p) => (
            <Pill key={p} tone={p} dot>
              {p}
            </Pill>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {DOTS.map((d) => (
            <StateDot key={d} state={d} size="md" />
          ))}
          <Progress value={60} tone="active" className="flex-1" />
          <ProgressRing value={3} total={5} tone="active" />
        </div>
        <div className="flex flex-col">
          <Row mark={<Grid />}>{t('kit.sample.row')}</Row>
          <Row mark={<Grid />} selected>
            {t('kit.sample.selected')}
          </Row>
          <Row mark={<Grid />} sub={t('kit.sample.sub')}>
            {t('kit.sample.row')}
          </Row>
        </div>
        {(['sunken', 'raised', 'top'] as const).map((tone) => (
          <Card key={tone} tone={tone} className="px-3 py-2">
            {tone}
          </Card>
        ))}
        <EmptyState inline>{t('kit.sample.empty')}</EmptyState>
      </div>

      <div className="flex flex-col gap-1">
        <SectionHeader count={ROLES.length}>{t('kit.roles')}</SectionHeader>
        {ROLES.map((role) => (
          <span key={role} className="flex items-center gap-2">
            <i aria-hidden className="size-5 shrink-0 rounded-xs border border-subtle" style={role.startsWith('--elevation') ? { boxShadow: `var(${role})` } : { background: `var(${role})` }} />
            <span className="truncate font-mono text-small text-muted">{role}</span>
          </span>
        ))}
      </div>
    </section>
  )
}
