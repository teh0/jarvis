// A project's « À faire » as a page (Theo, 2026-12-02): what the person jots to do later while working with me, a line
// each, as Linear's list — the field to add at its top, the lines to do, the done ones folded at the bottom.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import type { TodoItem } from '../../../../shared/todos.mjs'
import { t } from '../../../../shared/i18n'
import { PAGE_ICON } from '@/components/shell/placeIcon'
import type { Place } from '@/components/shell/place'
import { Chat, ChevronRight, Plus, Trash2 } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Shortcut } from '@/components/ui/kbd'
import { Pressable } from '@/components/ui/pressable'
import { rowStates } from '@/components/ui/row'
import { PageHeader } from '@/components/ui/section-header'
import { useSteady } from '@/lib/poll'

/**
 * A project's lines, read at once then again each time its list moves — from its page, from another window, or a
 * session noting one at the person's word (main's `todos:changed`); null before the first reading.
 */
export function useTodos(project: string): TodoItem[] | null {
  const [todos, setTodos] = useSteady<TodoItem[] | null>(null)
  useEffect(() => {
    let alive = true
    const read = (): void => void window.atelier.todos.list(project).then((l) => alive && setTodos(l)).catch(() => undefined)
    read()
    const off = window.atelier.todos.onChange((p) => p === project && read())
    return () => {
      alive = false
      off()
    }
  }, [project, setTodos])
  return todos
}

/**
 * The page: its head, then its list (`TodoList`). `add`: opened by the sidebar's « + », its field takes the keyboard.
 */
export function TodoPage({
  project,
  add,
  titleOf,
  go,
}: {
  project: Project
  add?: number
  /** a conversation's title; '' when it no longer exists */
  titleOf: (session: string) => string
  go: (p: Place) => void
}): React.JSX.Element {
  const todos = useTodos(project.path)
  const open = (todos ?? []).filter((x) => !x.done_at)
  return (
    <>
      <PageHeader
        size="shell"
        mark={<PAGE_ICON.todos />}
        sub={project.name}
        title={
          <>
            {t('shell.todos')}
            {open.length > 0 && <span className="ml-2 font-normal text-muted tabular-nums">{open.length}</span>}
          </>
        }
      />
      <TodoList project={project} focus={add} titleOf={titleOf} go={go} className="px-3 pb-space-md" />
    </>
  )
}

/**
 * A project's list, on its page or in the window ⌘J opens from anywhere (Theo, 2026-12-09: « je suis obligé de changer
 * de page »): its field, Enter adds and keeps the keyboard; the lines to do, the newest first; « Faites », folded, the
 * last done first. A tick moves a line between the two, a click on its text writes it again in place; under the
 * pointer, a discussion started on it and its removal. A line I noted says the conversation it comes from, a click away.
 * `focus`: changed, its field takes the keyboard.
 */
export function TodoList({
  project,
  focus,
  titleOf,
  go,
  className,
}: {
  project: Project
  focus?: number
  titleOf: (session: string) => string
  go: (p: Place) => void
  className?: string
}): React.JSX.Element {
  const todos = useTodos(project.path)
  const [text, setText] = useState('')
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focus) field.current?.focus()
  }, [focus])
  const open = (todos ?? []).filter((x) => !x.done_at)
  const done = (todos ?? []).filter((x) => x.done_at)
  const submit = (): void => {
    if (!text.trim()) return
    setText('')
    void window.atelier.todos.add(project.path, text)
  }
  const line = (x: TodoItem): React.JSX.Element => (
    <TodoLine
      key={x.id}
      todo={x}
      origin={x.session ? titleOf(x.session) : ''}
      onOrigin={() => go({ kind: 'channel', project: project.path, session: x.session })}
      onDiscuss={() => go({ kind: 'new', project: project.path, n: Date.now(), draft: x.text })}
    />
  )
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto', className)}>
      <label className="mt-space-sm flex h-9 shrink-0 items-center gap-2 rounded-control border border-subtle px-2.5 text-muted transition-colors duration-120 focus-within:border-strong focus-within:text-default hover:border-normal">
        <Plus className="size-4 shrink-0" />
        <Input
          ref={field}
          variant="bare"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            submit()
          }}
          placeholder={t('todos.add')}
          aria-label={t('todos.add')}
          className="min-w-0 flex-1 text-sm text-default"
        />
        <Shortcut keys="↵" />
      </label>
      {todos === null ? null : todos.length === 0 ? (
        <EmptyState art="write">{t('todos.empty')}</EmptyState>
      ) : (
        <>
          {open.length > 0 ? <div className="flex flex-col gap-px pt-space-sm">{open.map(line)}</div> : <EmptyState inline className="mt-space-sm">{t('todos.allDone')}</EmptyState>}
          {done.length > 0 && (
            <Collapsible className="pt-space-sm">
              <CollapsibleTrigger asChild>
                <Pressable className="group/done flex h-8 w-full items-center gap-1.5 rounded-control px-2 text-xs font-medium text-muted transition-colors duration-120 select-none hover:text-default">
                  <ChevronRight className="size-3.5 shrink-0 transition-transform duration-150 group-data-[state=open]/done:rotate-90" aria-hidden />
                  {t('todos.done')}
                  <span className="font-normal text-faint tabular-nums">{done.length}</span>
                </Pressable>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="flex flex-col gap-px">{done.map(line)}</div>
              </CollapsibleContent>
            </Collapsible>
          )}
        </>
      )}
    </div>
  )
}

/** One line: its box, its text — written again in place on a click —, where I noted it from, its gestures under the pointer. */
function TodoLine({ todo, origin, onOrigin, onDiscuss }: { todo: TodoItem; origin: string; onOrigin: () => void; onDiscuss: () => void }): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  // Escape leaves the line as it was: the field that goes may still say it lost the keyboard, and that is no save.
  const cancelled = useRef(false)
  const done = todo.done_at !== null
  const save = (value: string): void => {
    setEditing(false)
    if (cancelled.current || !value.trim() || value.trim() === todo.text) return
    void window.atelier.todos.update(todo.id, { text: value })
  }
  return (
    <div className={cn('group/row flex min-h-row-xl items-center gap-2.5 rounded-control px-2.5 py-1.5 text-sm', rowStates())}>
      <Checkbox
        checked={done}
        onCheckedChange={(on) => void window.atelier.todos.update(todo.id, { done: on === true })}
        aria-label={t(done ? 'todos.uncheck' : 'todos.check', { text: todo.text })}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        {editing ? (
          <Input
            variant="bare"
            autoFocus
            defaultValue={todo.text}
            aria-label={t('todos.edit')}
            onBlur={(e) => save(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') {
                e.stopPropagation()
                cancelled.current = true
                setEditing(false)
              }
            }}
            className="text-sm text-default"
          />
        ) : (
          <Pressable
            onClick={() => {
              cancelled.current = false
              setEditing(true)
            }}
            title={todo.text}
            className={cn('min-w-0 truncate text-left', done ? 'text-muted' : 'text-default')}
          >
            {todo.text}
          </Pressable>
        )}
        {origin && (
          <Pressable onClick={onOrigin} className="w-fit max-w-full truncate text-left text-xs text-faint transition-colors duration-120 hover:text-muted">
            {t('todos.from', { title: origin })}
          </Pressable>
        )}
      </span>
      <span className={cn('hidden shrink-0 items-center gap-1', !editing && 'group-focus-within/row:flex group-hover/row:flex')}>
        {!done && (
          <Button variant="quiet" size="sm" type="button" onClick={onDiscuss}>
            <Chat />
            {t('todos.discuss')}
          </Button>
        )}
        <Button variant="quiet" size="icon-md" type="button" onClick={() => void window.atelier.todos.remove(todo.id)} title={t('todos.remove')} aria-label={t('todos.remove')}>
          <Trash2 />
        </Button>
      </span>
    </div>
  )
}
