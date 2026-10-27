// The types a mission's screens share: where its conversation is, and a ticket's tabs.

/** Where the mission's conversation is: what a ticket's live work is read from. */
export type Ctx = { chatKey: string; project: string; projectName: string; cwd: string; openInside: (url: string) => void; /** an agent's work, live in the Flux */ showAgent?: (run: string) => void; /** words sent to the brain, as if typed */ say?: (text: string) => void }

export type PeekTab = 'ticket' | 'plan' | 'demo' | 'release'
