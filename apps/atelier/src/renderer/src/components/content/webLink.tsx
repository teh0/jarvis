import { PrHover } from '@/components/mission/peek'

/** A GitHub pull request's address: what it is shows on hover (mission/peek.tsx). */
export const PR_URL = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+\/?$/

/**
 * A web link outside the Markdown, as the conversation's links are (Theo, 2026-10-30: the releases' links went straight
 * to Jarvis's browser, « pénible »): a real link, so a click asks where to open it — Jarvis's browser or the Mac's, ⌘ for
 * outside (shell/linkChooser.tsx) —; a pull request shows what it is on hover.
 */
export function WebLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }): React.JSX.Element {
  const pr = PR_URL.test(href)
  const link = (
    <a href={href} title={pr ? undefined : href} className={className}>
      {children}
    </a>
  )
  return pr ? <PrHover url={href}>{link}</PrHover> : link
}
