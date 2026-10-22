/** Where a ticket stands for the person: to do, at work, waiting on them, to review. */
export type BoardState = 'todo' | 'inProgress' | 'waitingOnYou' | 'toReview'

/** What the home page shows (main `home:read`): every project's work, read in one go. */
export type HomeTicket = {
  id: string
  number: number | null
  title: string
  type: string
  project: string
  projectName: string
  board: BoardState
  interrupted: boolean
  /** where its demo stands, if it has one */
  demo: string | null
  prState: string
  shipped: boolean
  /** when its mission marked it shipped */
  shippedAt: string | null
  createdAt: string
  lifeNote: string
  alive: boolean
  /** the subagents working for its live session */
  subagents: number
  /** tokens it went through, its subagents' included, and theirs alone */
  tokens: number
  subagentTokens: number
  /** what the API would have billed: a measure of weight, the sessions go through the subscription */
  cost: number
}

export type HomeData = {
  tickets: HomeTicket[]
  /** what waits on you: a question, a ticket to test; `id` is the ticket's */
  waiting: { kind: 'question' | 'demo'; where: 'ticket'; id: string; label: string; project: string; detail: string }[]
  discussions: { session: string; project: string; projectName: string; title: string; updatedAt: string; alive: boolean }[]
  /** Jarvis's answers by « YYYY-MM-DD|hour », over the last fourteen days */
  activity: Record<string, number>
}
