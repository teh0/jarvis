import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { flowCommands, type FlowCommand } from '../../../../shared/flow'
import type { ChatCommand } from '../../../../shared/chat'
import { Book, Rocket } from '@/components/ui/icons'
import { MENU_LABEL, MENU_PANEL, MENU_ROW } from '@/components/ui/menu'
import { Pressable } from '@/components/ui/pressable'

/** The workflows one launches from the chat, read once from the files (shared/flow.ts, `flowCommands`). */
let known: Promise<FlowCommand[]> | null = null
export function useFlowCommands(): FlowCommand[] {
  const [list, setList] = useState<FlowCommand[]>([])
  useEffect(() => {
    let alive = true
    known ??= window.atelier
      .workflows()
      .then((w) => (w ? flowCommands(w) : []))
      .catch(() => [])
    void known.then((l) => alive && setList(l))
    return () => {
      alive = false
    }
  }, [])
  return list
}

/**
 * The skills a conversation's `/` offers (Theo, 2026-12-10: « invoquer les skills avec un /<skill> », as in Claude
 * Code's terminal): its session's, asked of main once the box opens (main/chat.ts, `commandsOf`).
 */
export function useSkillCommands(chatKey: string): ChatCommand[] {
  const [list, setList] = useState<ChatCommand[]>([])
  useEffect(() => {
    let alive = true
    if (typeof window.atelier?.chat?.commands === 'function')
      void window.atelier.chat
        .commands(chatKey)
        .then((l) => alive && setList(l))
        .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [chatKey])
  return list
}

/** A command offered above the box: a workflow by its `@`, a skill by its `/`. */
export type Offer = { sigil: '@' | '/'; name: string; title: string }

/**
 * The commands a message being written calls for: it starts with `@` — the workflows — or `/` — the skills —, and what
 * follows is the start of a name (a skill's anywhere in its name: `/mem` finds `jarvis:memory`).
 */
export function commandsFor(text: string, commands: FlowCommand[], skills: ChatCommand[] = []): Offer[] {
  const flow = /^@([a-z-]*)$/.exec(text)?.[1]
  if (flow !== undefined) return commands.filter((c) => c.name.startsWith(flow)).map((c) => ({ sigil: '@', name: c.name, title: c.title }))
  const skill = /^\/([\w:.-]*)$/.exec(text)?.[1]?.toLowerCase()
  if (skill === undefined) return []
  const named = skills.filter((c) => c.name.toLowerCase().includes(skill))
  // Those whose name starts with what is typed first, then those that hold it.
  return [...named.filter((c) => c.name.toLowerCase().startsWith(skill)), ...named.filter((c) => !c.name.toLowerCase().startsWith(skill))].map((c) => ({ sigil: '/', name: c.name, title: c.description }))
}

/**
 * The commands offered above the box as soon as a message starts with `@` or `/` (Theo, 2026-11-04: a workflow starts
 * by its command, the brain suggests which): each its command and its title, the one lit picked by Enter or Tab, leaning
 * a little towards you (composer.css); a long list scrolls, the one lit kept in sight.
 */
export function CommandMenu({ commands, lit, onPick, onLight }: { commands: Offer[]; lit: number; onPick: (c: Offer) => void; onLight: (k: number) => void }): React.JSX.Element {
  const skills = commands[0]?.sigil === '/'
  return (
    <div role="listbox" aria-label={t(skills ? 'conversation.commands.skills' : 'conversation.commands.title')} className={cn(MENU_PANEL, 'composer-menu absolute right-0 bottom-full left-0 z-20 mb-2 max-h-80 overflow-y-auto', skills ? 'max-w-xl' : 'max-w-sm')}>
      <div className={MENU_LABEL}>{t(skills ? 'conversation.commands.skills' : 'conversation.commands.title')}</div>
      {commands.map((c, k) => (
        <div
          key={c.name}
          role="option"
          aria-selected={k === lit}
          ref={k === lit ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
          onMouseEnter={() => onLight(k)}
          // Taken on the press: the box keeps its focus.
          onMouseDown={(e) => {
            e.preventDefault()
            onPick(c)
          }}
          className={cn(MENU_ROW, k === lit && 'bg-active')}
        >
          {skills ? <Book /> : <Rocket />}
          <span className="shrink-0 font-medium text-strong">
            {c.sigil}
            {c.name}
          </span>
          <span className="truncate text-muted">{c.title}</span>
        </div>
      ))}
    </div>
  )
}

/** What a command clicked in a message asks its thread's box (composer.tsx): the command's name, as `detail`. */
export const COMPOSE = 'jarvis-compose'

/**
 * A command a message names (`@mission`), as the box offers it: a chip in the accent, its rocket, never mistaken for
 * code (Theo, 2026-11-13: « mettre plus en valeur la mention de commande quand Jarvis propose de passer en @mission »).
 * A click writes it at the head of the box, to send with what you add.
 */
export function CommandLink({ name }: { name: string }): React.JSX.Element {
  return (
    <Pressable
      onClick={(e) => e.currentTarget.dispatchEvent(new CustomEvent(COMPOSE, { bubbles: true, detail: name }))}
      title={t('conversation.commands.write', { name })}
      className="mx-px inline-flex items-center gap-1 rounded-xs bg-accent/18 px-1 align-baseline font-medium whitespace-nowrap text-accent-text transition-colors duration-120 hover:bg-accent/30 [&_svg]:size-3.5"
    >
      <Rocket />@{name}
    </Pressable>
  )
}
