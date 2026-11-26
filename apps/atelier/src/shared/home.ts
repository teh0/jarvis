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
  shipped: boolean
  /** when its mission marked it shipped */
  shippedAt: string | null
  createdAt: string
  lifeNote: string
  /** tokens it went through, its subagents' included, and theirs alone */
  tokens: number
  subagentTokens: number
  /** what the API would have billed: a measure of weight, the sessions go through the subscription */
  cost: number
}

/** A mission, as the home page lists it: where it stands and whether its brain works or waits on you. */
export type HomeMission = {
  id: string
  project: string
  projectName: string
  /** its brain's session: the mission's page */
  session: string
  title: string
  status: 'discussion' | 'running' | 'paused' | 'done'
  shipped: number
  total: number
  /** the ticket at work and its step, '' when none */
  current: string
  step: string
  /** its brain: at work, waiting on your answer, or free */
  state: 'working' | 'asks' | ''
  /** tokens its brain and its agents went through, and what the API would have billed */
  tokens: number
  cost: number
}

export type HomeData = {
  tickets: HomeTicket[]
  missions: HomeMission[]
  /** what waits on you, by mission: its brain's question, one of its tickets, or a shipment awaiting your yes */
  waiting: { kind: 'question' | 'demo' | 'release'; mission: string; project: string; session: string; label: string; projectName: string; detail: string; /** the brain's questions waiting, by id: a new one is told, the same one never twice */ asks?: string }[]
  discussions: { session: string; project: string; projectName: string; title: string; updatedAt: string; alive: boolean }[]
  /** Jarvis's answers by `YYYY-MM-DD|hour`, over the last fourteen days */
  activity: Record<string, number>
  /** what the sessions consumed by `YYYY-MM-DD`, subagents included, cache reads aside, over the last fourteen days */
  tokens: Record<string, number>
  /** the same, by project path, summed over the fourteen days; absent from a main process older than the window */
  projectTokens?: Record<string, number>
}
