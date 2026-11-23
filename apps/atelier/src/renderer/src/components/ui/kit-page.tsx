import { Fragment, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { ROLES } from '../../../../shared/roles'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { EmptyState } from '@/components/ui/empty-state'
import { ART_KINDS } from '@/components/ui/emptyArt'
import { Input, InputFrame } from '@/components/ui/input'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { Kbd } from '@/components/ui/kbd'
import { Avatar } from '@/components/ui/avatar'
import { Plate } from '@/components/ui/plate'
import { Count, Pill, type PillTone } from '@/components/ui/pill'
import { Progress, ProgressRing, ShareBar } from '@/components/ui/progress'
import { LiveCard } from '@/components/ui/scene'
import { Gauge, Meter } from '@/components/ui/gauge'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Row } from '@/components/ui/row'
import { SectionHeader } from '@/components/ui/section-header'
import { StateDot, type DotState } from '@/components/ui/state-dot'
import { Tabs } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Grid } from '@/components/ui/icons'
import { Mention } from '@/components/ui/mention'
import { AttachmentCard } from '@/components/ui/attachment'
import { ReplyLine } from '@/components/ui/reply-line'
import { AuthorAvatar, ROLES as MEMBERS, roleName } from '@/components/conversation/members'
import { IndexCard } from '@/components/canvas/indexCard'
import { DELIVERABLE_ARTS } from '@/components/canvas/deliverableArt'
import { MODEL_TIERS, modelLabel } from '../../../../shared/models'
import { KitQuestions } from '@/components/question/kitQuestions'
import { KitConversation } from '@/components/conversation/kitConversation'
import { KitWorking } from '@/components/conversation/kitWorking'
import { FlowColumn, useFlow } from '@/components/setup/flowColumn'

const THEMES = ['ash', 'dark', 'onyx'] as const
const BUTTONS = ['primary', 'secondary', 'danger', 'ghost', 'quiet', 'link'] as const
const PILLS: PillTone[] = ['neutral', 'active', 'attention', 'success', 'danger']
const DOTS: DotState[] = ['neutral', 'todo', 'active', 'attention', 'success', 'danger']
/** The type scale (index.css), each class with its size and where it goes (`kit.type.*`). */
const TYPE = [
  ['text-xs', '12/16', 'xs'],
  ['text-sm', '13/18', 'sm'],
  ['text-sm font-medium', '13/18 · 500', 'smMedium'],
  ['text-md', '14/21', 'md'],
  ['text-md font-medium', '14/21 · 500', 'mdMedium'],
  ['text-lg', '18/24', 'lg'],
  ['heading-sm', '14/18 · 600', 'headingSm'],
  ['heading-md', '16/20 · 600', 'headingMd'],
  ['heading-lg', '18/24 · 600', 'headingLg'],
  ['heading-xl', '22/28 · 600', 'headingXl'],
] as const
/** The faces at the sizes they show: a reply's, a line's, a rail's, a message's. */
const FACE_SIZES = [16, 24, 32, 40] as const
/** A model of each rank, the frames' samples: '' for none known. */
const MODELS = ['', 'claude-haiku-4-5-20251001', 'claude-sonnet-5-5', 'claude-opus-5-5', 'claude-fable-5-1'] as const

/** The roles that are shadows, drawn through their utility. */
const SHADOWS: Record<string, string> = {
  '--relief-raised': 'shadow-relief-raised',
  '--relief-selected': 'shadow-relief-selected',
  '--relief-sunken': 'shadow-relief-sunken',
  '--elevation-low': 'shadow-low',
  '--elevation-menu': 'shadow-menu',
  '--elevation-float': 'shadow-float',
  '--elevation-high': 'shadow-high',
}

/**
 * The kit page, in development only (⌘K 'Kit'): every piece of components/ui and every colour role, drawn side by
 * side in Ash, Dark and Onyx — each column under its theme's class — to see at a glance what a theme breaks; the
 * logo's relief on its own, on the few pieces that take it (the mark, the squares, the gauge, the keys), beside the
 * flat cards and field.
 */
export function KitPage(): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-4 p-4">
      <div className="grid min-w-0 grid-cols-3 gap-4">
        {THEMES.map((theme) => (
          <Column key={theme} theme={theme} />
        ))}
      </div>
      <SectionHeader>{t('kit.timeline')}</SectionHeader>
      <KitTimelines />
      <SectionHeader>{t('kit.questions')}</SectionHeader>
      <KitQuestions />
      <KitConversation />
      <KitWorking />
      <SectionHeader count={ART_KINDS.length}>{t('kit.empties')}</SectionHeader>
      <div className="grid grid-cols-4 gap-4">
        {ART_KINDS.map((kind) => (
          <Card key={kind} tone="sunken" className="flex">
            <EmptyState art={kind}>
              <span className="font-mono text-xs">{kind}</span>
            </EmptyState>
          </Card>
        ))}
      </div>
      <SectionHeader count={DELIVERABLE_ARTS.length}>{t('kit.deliverables')}</SectionHeader>
      <div className="grid grid-cols-4 gap-4">
        {DELIVERABLE_ARTS.map((art) => (
          <IndexCard key={art} frame={{ art }} name={art} lines={<span className="text-xs text-muted">{t('canvas.index.state.todo')}</span>} onOpen={() => undefined} />
        ))}
      </div>
    </div>
  )
}

/**
 * The step timeline as a setup's column draws it, on the real setup workflow (`foundation`): at work on a step done per
 * part, what I do under it; then a question waiting on the person's step — amber, the only colour.
 */
function KitTimelines(): React.JSX.Element | null {
  const flow = useFlow('foundation')
  if (!flow) return null
  const parts = [t('kit.sample.partApp'), t('kit.sample.partServer')]
  return (
    <div className="flex h-140 gap-4">
      <FlowColumn flow={flow} at="tech/layers" each={{ step: 'tech/layers', items: parts, at: parts[1] }} waiting={false} now={t('kit.sample.now')} />
      <FlowColumn flow={flow} at="tech/stack-ok" waiting />
      <FlowColumn flow={flow} at="tidy" waiting={false} over />
    </div>
  )
}

function Column({ theme }: { theme: (typeof THEMES)[number] }): React.JSX.Element {
  const [tab, setTab] = useState<'one' | 'two'>('one')
  return (
    <section className={cn(`theme-${theme}`, 'flex min-w-0 flex-col gap-5 rounded-card border border-subtle bg-base-lower p-4 text-sm text-default')}>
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
          <Switch defaultChecked aria-label={t('kit.sample.check')} />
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
        {/* A scene's living card (scene.tsx): its light, its rim and its tilt under the pointer. */}
        <LiveCard className="flex flex-col gap-1 p-3">
          <span className="text-sm font-medium text-strong">{t('shell.addProject')}</span>
          <span className="text-xs text-muted">{t('shell.recap.addLead')}</span>
        </LiveCard>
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
          <ProgressRing value={3} total={5} tone="active" turning />
          <ProgressRing value={0} total={0} tone="active" turning />
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <Gauge value={72} size="sm" />
          <Gauge value={88} size="sm" />
          <Gauge value={97} size="sm" />
          <Meter value={60} />
          <ShareBar
            className="flex-1"
            shares={[
              { key: 'a', value: 5, color: 'var(--chart-2)', label: 'a' },
              { key: 'b', value: 3, color: 'var(--chart-5)', label: 'b' },
              { key: 'c', value: 2, color: 'var(--text-muted)', label: 'c' },
            ]}
          />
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
        <div className="flex flex-col pl-16">
          <ReplyLine avatar={<Avatar name={t('kit.sample.row')} color="var(--accent)" size={16} />} name={t('kit.sample.row')} color="var(--accent)" excerpt={t('kit.sample.sub')} label={t('kit.sample.row')} onJump={() => undefined} />
          <span className="text-md">
            <Mention name={t('kit.sample.row')} color="var(--chart-7)" /> <Mention name={t('kit.sample.selected')} you />
          </span>
        </div>
        <AttachmentCard name={t('kit.sample.card')} meta={t('kit.sample.sub')} onOpen={() => undefined} />
      </div>

      <div className="flex flex-col gap-3">
        <SectionHeader>{t('kit.relief')}</SectionHeader>
        <div className="flex items-center gap-3">
          <JarvisMark size={48} />
          <Plate className="size-12 rounded-2xl bg-surface-higher font-semibold text-default">{t('kit.sample.row').charAt(0)}</Plate>
          <Plate selected className="size-12 rounded-2xl bg-surface-higher font-semibold text-default">{t('kit.sample.selected').charAt(0)}</Plate>
          <Gauge value={60} size="sm" />
        </div>
        <div className="flex flex-wrap gap-2">
          {BUTTONS.slice(0, 3).map((v) => (
            <Button key={v} variant={v}>
              {v}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Card tone="raised" className="h-16 px-3 py-2">
            {t('kit.sample.card')}
          </Card>
          <Card tone="top" className="h-16 px-3 py-2">
            {t('kit.sample.card')}
          </Card>
        </div>
        <InputFrame className="flex h-11 items-center px-4 text-faint">{t('kit.sample.composer')}</InputFrame>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <SectionHeader count={MODEL_TIERS.length}>{t('kit.faces')}</SectionHeader>
        <div className="flex flex-wrap items-center gap-3">
          <AuthorAvatar author={{ kind: 'jarvis' }} size={32} />
          {MEMBERS.map((role) => (
            <AuthorAvatar key={role} author={{ kind: 'agent', role }} size={32} />
          ))}
        </div>
        {/* Wider than a theme's column: the rows scroll in place rather than run over the next column. */}
        <div className="-mx-1 flex min-w-0 flex-col gap-3 overflow-x-auto px-1 py-1">
          {MODELS.map((model) => (
            <div key={model} className="flex shrink-0 items-center gap-4">
              <span className="w-14 shrink-0 font-mono text-xs text-muted">{model ? modelLabel(model).split(' ')[0] : t('kit.noModel')}</span>
              {FACE_SIZES.map((size) => (
                <AuthorAvatar key={size} author={{ kind: 'agent', role: 'planner', model }} size={size} />
              ))}
              <AuthorAvatar author={{ kind: 'agent', role: 'reviewer', model }} size={40} />
              <AuthorAvatar author={{ kind: 'jarvis', model }} size={40} />
              <AuthorAvatar author={{ kind: 'agent', role: 'builder', model }} size={40} />
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <SectionHeader count={MEMBERS.length + 1}>{t('kit.states')}</SectionHeader>
        {/* Each member at rest and at work, as the thread shows them: its look goes side to side while it works. */}
        <div className="grid grid-cols-[auto_auto_auto] items-center justify-start gap-x-6 gap-y-2">
          <span />
          <span className="text-xs font-medium text-muted">{t('kit.state.idle')}</span>
          <span className="text-xs font-medium text-muted">{t('kit.state.work')}</span>
          {[{ kind: 'jarvis' } as const, ...MEMBERS.map((role) => ({ kind: 'agent', role }) as const)].map((author) => (
            <Fragment key={author.kind === 'agent' ? author.role : author.kind}>
              <span className="text-xs whitespace-nowrap text-muted">{author.kind === 'agent' ? roleName(author.role) : t('shell.workspace')}</span>
              <AuthorAvatar author={author} size={32} />
              <AuthorAvatar author={author} size={32} working />
            </Fragment>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <SectionHeader>{t('kit.type.title')}</SectionHeader>
        {TYPE.map(([cls, size, use]) => (
          <span key={cls} className="flex min-w-0 flex-col">
            <span className={cn('truncate text-default', cls)}>{t(`kit.type.${use}`)}</span>
            <span className="truncate font-mono text-xs text-muted">
              {cls} · {size}
            </span>
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        <SectionHeader count={ROLES.length}>{t('kit.roles')}</SectionHeader>
        {ROLES.map((role) => (
          <span key={role} className="flex items-center gap-2">
            <i aria-hidden className={cn('size-5 shrink-0 rounded-xs border border-subtle', SHADOWS[role])} style={SHADOWS[role] ? undefined : { background: `var(${role})` }} />
            <span className="truncate font-mono text-xs text-muted">{role}</span>
          </span>
        ))}
      </div>
    </section>
  )
}
