// A file a message names, a link: a click opens it in the wide reader, over the window.
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { FileReaderSheet, type OpenFile } from '@/components/project/fileReaderSheet'
import type { ChatItem } from '../../../../shared/chat'
import { foldersOf, namesFile, placesOf } from './fileLinkModel'

/** What a thread gives its messages' files: its folder, and opening one (`FileLinksHost`). None outside a thread: no link. */
const FileLinks = createContext<{ cwd: string; folders: readonly string[]; open: (path: string) => void } | null>(null)

/** The folders the message being drawn names a file in (fileLinkModel.ts, `foldersOf`). */
export const MessageFolders = createContext<readonly string[]>([])

/**
 * Where each name was found, for this run of the app: a message is drawn again on each frame of the one being written,
 * and asks the Mac once. '' when it is not a file.
 */
const located = new Map<string, Promise<string>>()
const locate = (places: string[]): Promise<string> => {
  const key = places.join('\n')
  let found = located.get(key)
  if (!found) {
    found = window.atelier.locateFile(places).catch(() => '')
    located.set(key, found)
  }
  return found
}

/**
 * The thread's files opened in the wide reader (Theo, 2026-12-07: « qu'on puisse cliquer dessus pour l'ouvrir »): any
 * file a message names, in the project or elsewhere on the Mac, read from its own folder. A name alone is looked for in
 * the folders the whole conversation named too: a path given in full once, then shortened (`scratchpad/x.json`).
 */
export function FileLinksHost({ cwd, items, children }: { cwd: string; items: readonly ChatItem[]; children: React.ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState<string | null>(null)
  const said = items.map((i) => (i.kind === 'ai' || i.kind === 'you' ? i.text : '')).join('\n')
  const folders = useMemo(() => foldersOf(said).reverse(), [said])
  const file: OpenFile | null = open ? { path: open.slice(open.lastIndexOf('/') + 1), against: 'worktree', view: 'content' } : null
  return (
    <FileLinks.Provider value={{ cwd, folders, open: setOpen }}>
      {children}
      <FileReaderSheet cwd={open ? open.slice(0, open.lastIndexOf('/')) : cwd} file={file} onClose={() => setOpen(null)} />
    </FileLinks.Provider>
  )
}

/** Inline code: a link to the file it names when that file is on the Mac, else as it is. */
export function InlineCode({ children, node: _node, ...props }: React.ComponentProps<'code'> & { node?: unknown }): React.JSX.Element {
  const links = useContext(FileLinks)
  const folders = useContext(MessageFolders)
  const text = typeof children === 'string' ? children : Array.isArray(children) && children.every((c) => typeof c === 'string') ? children.join('') : ''
  const named = !!links && !!text && namesFile(text)
  const [path, setPath] = useState('')
  const places = named && links ? placesOf(text, links.cwd, [...folders, ...links.folders]) : []
  const key = places.join('\n')
  useEffect(() => {
    if (!key) return
    let alive = true
    void locate(key.split('\n')).then((p) => alive && setPath(p))
    return () => {
      alive = false
    }
  }, [key])
  if (!links || !path) return <code {...props}>{children}</code>
  return (
    <code {...props} role="link" tabIndex={0} title={t('conversation.openFile', { path })} data-file-link=""
      onClick={() => links.open(path)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        links.open(path)
      }}
      className="cursor-pointer underline decoration-text-faint decoration-dotted underline-offset-3 transition-colors duration-120 hover:text-strong hover:decoration-current"
    >
      {children}
    </code>
  )
}
