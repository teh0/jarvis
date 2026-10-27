import * as React from "react"

/**
 * The kit's clickable surface: a native button with no look of its own (`type="button"` by default), for what is
 * clicked but is not a Button — a row, a card, a tab, a thumbnail. Row, Card and Tabs are built on it; a screen reaches
 * for it only when none of them fits.
 */
function Pressable({ type = "button", ...props }: React.ComponentProps<"button">) {
  return <button data-slot="pressable" type={type} {...props} />
}

export { Pressable }
