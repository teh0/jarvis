import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { flowCommands, type FlowCommand } from '../../../../shared/flow'
import { Rocket } from '@/components/ui/icons'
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

/** The commands a message being written calls for: it starts with `@` and what follows is the start of a name. */
export function commandsFor(text: string, commands: FlowCommand[]): FlowCommand[] {
  const typed = /^@([a-z-]*)$/.exec(text)?.[1]
  return typed === undefined ? [] : commands.filter((c) => c.name.startsWith(typed))
}

/**
 * The workflows offered above the box as soon as a message starts with `@` (Theo, 2026-11-04: a workflow starts by its
 * command, the brain suggests which): each its command and its title, the one lit picked by Enter or Tab, leaning a
 * little towards you (composer.css).
 */
export function CommandMenu({ commands, lit, onPick, onLight }: { commands: FlowCommand[]; lit: number; onPick: (c: FlowCommand) => void; onLight: (k: number) => void }): React.JSX.Element {
  return (
    <div role="listbox" aria-label={t('conversation.commands.title')} className={cn(MENU_PANEL, 'composer-menu absolute right-0 bottom-full left-0 z-20 mb-2 max-w-sm')}>
      <div className={MENU_LABEL}>{t('conversation.commands.title')}</div>
      {commands.map((c, k) => (
        <div
          key={c.name}
          role="option"
          aria-selected={k === lit}
          onMouseEnter={() => onLight(k)}
          // Taken on the press: the box keeps its focus.
          onMouseDown={(e) => {
            e.preventDefault()
            onPick(c)
          }}
          className={cn(MENU_ROW, k === lit && 'bg-active')}
        >
          <Rocket />
          <span className="font-medium text-strong">@{c.name}</span>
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
