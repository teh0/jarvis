/**
 * Les boîtes de dialogue ont la forme du reste (docs/design/langage.md,
 * « Dialogue ») : un titre de 15 px, une ligne de 13 px s'il faut, les actions
 * à droite avec leur raccourci — `Esc` pour renoncer, `⌘↵` pour valider.
 *
 * `surValider(f)` se pose en `onKeyDown` sur le contenu de la boîte : ⌘↵ (ou
 * Ctrl↵) valide d'où que soit le focus, même dans un champ de texte.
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
