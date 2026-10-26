/**
 * An agent's kind at a glance (Theo, 2026-10-26: « des emoji pour illustrer le type des agents »): one emoji per
 * role, in the journal and in the conversation alike. A role not listed is a robot; the mission's brain, a brain.
 */
const BY_ROLE: Record<string, string> = {
  brain: '🧠',
  planner: '🧭',
  implementer: '🛠️',
  builder: '🧱',
  reviewer: '🔍',
  demo: '🎬',
  release: '🚀',
  researcher: '📚',
  investigator: '🕵️',
  'foundation-updater': '🏗️',
  explore: '🔭',
}

export const agentEmoji = (role: string | undefined): string => BY_ROLE[(role ?? '').toLowerCase()] ?? '🤖'
