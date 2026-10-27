import { createContext } from 'react'

/**
 * The shell's right-hand panel, as a salon sees it (GLOSSARY.md, « Panneau de droite »): one panel at a time. A
 * mission's salon that opens its own (a ticket, the board) closes the shell's; the shell's opening closes the salon's.
 */
export const ShellPanel = createContext<{ open: boolean; close: () => void }>({ open: false, close: () => undefined })
