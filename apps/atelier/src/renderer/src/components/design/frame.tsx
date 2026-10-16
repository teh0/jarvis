import { Card } from '@/components/ui/card'

/**
 * What is in focus (the setup's open chapter, the ticket's open phase): Jarvis's one card with its
 * padding, and the light round its edge while Jarvis thinks.
 */
export function Frame({ thinking = false, className, children }: { thinking?: boolean; className?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <Card thinking={thinking} className={['p-4', className].filter(Boolean).join(' ')}>
      {children}
    </Card>
  )
}
