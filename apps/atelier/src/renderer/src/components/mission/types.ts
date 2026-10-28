// The types a mission's screens share: where its conversation is, and a ticket's tabs.
import type { MissionReleases } from '../../../../shared/releases'

/** Where the mission's conversation is: what a ticket's live work is read from. */
export type Ctx = { chatKey: string; project: string; projectName: string; cwd: string; openInside: (url: string) => void; /** an agent's work, live in the feed */ showAgent?: (run: string) => void; /** words sent to the brain, as if typed */ say?: (text: string) => void; /** its releases as given (the sample mission's), instead of read */ releases?: MissionReleases }

export type PeekTab = 'ticket' | 'plan' | 'demo' | 'release'
