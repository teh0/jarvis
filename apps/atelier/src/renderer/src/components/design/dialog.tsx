/**
 * Dialogs share the shape of everything else (docs/design/langage.md,
 * « Dialogue »): a 15 px title, one 13 px line if needed, the actions on the
 * right with their shortcut — `Esc` to cancel, `⌘↵` to confirm.
 *
 * `submitOnCmdEnter(f)` goes on the dialog content's `onKeyDown`: ⌘↵ (or
 * Ctrl↵) confirms wherever the focus is, even inside a text field.
 */
export function submitOnCmdEnter(f: () => void, enabled = true) {
  return (e: React.KeyboardEvent): void => {
    if (!enabled) return
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      f()
    }
  }
}
