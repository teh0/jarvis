// The fixed screens the safety net photographs, and how to reach each one from Accueil.
//
// Each `open` receives the driver (run.mjs) and the targets resolved when the reference was recorded. Elements are
// found by structure or by their French label read from fr.json, never by a label typed here: a renamed text then
// breaks the net loudly instead of photographing the wrong place.
// Known gap: the question window (a question asked by a session) is not photographed yet; staging one by hand in the
// test instance's data proved fragile. To add back later.
import { readFileSync } from 'node:fs'

const fr = JSON.parse(readFileSync(new URL('../../src/shared/i18n/fr.json', import.meta.url), 'utf8'))

/** The board's lanes in the sample mission: upcoming, running, waiting, shipped. The waiting one has every tab. */
const WAITING_CARD = `section[aria-label="${fr.missionChannel.board}"] section:nth-of-type(3) article button`
const board = (shelf) => async (s, t) => {
  await s.setLocal('jarvis.mission.shelf', shelf)
  await s.go({ kind: 'sample', project: t.project })
}
const ticketTab = (index) => async (s, t) => {
  await board('open')(s, t)
  await s.click(WAITING_CARD)
  await s.click('[role=dialog] [role=tab]', { index })
}

export const screens = [
  { name: 'home', open: (s) => s.go({ kind: 'home' }) },
  { name: 'project-overview', open: (s, t) => s.go({ kind: 'overview', project: t.project }) },
  { name: 'discussion', open: (s, t) => s.go({ kind: 'channel', project: t.project, session: t.discussion }) },
  { name: 'mission-board-open', open: board('open') },
  { name: 'mission-board-folded', open: board('folded') },
  { name: 'ticket-ticket', open: ticketTab(0) },
  { name: 'ticket-plan', open: ticketTab(1) },
  { name: 'ticket-demo', open: ticketTab(2) },
  { name: 'ticket-release', open: ticketTab(3) },
  {
    name: 'right-panel',
    open: async (s, t) => {
      await board('open')(s, t)
      await s.click('button', { text: fr.conversation.openThread })
    },
  },
  {
    name: 'settings',
    open: async (s) => {
      await s.go({ kind: 'home' })
      await s.click(`button[aria-label="${fr.shell.settings}"]`)
    },
  },
  {
    name: 'project-menu',
    open: async (s, t) => {
      await s.go({ kind: 'overview', project: t.project })
      await s.click('button[aria-haspopup=menu]')
    },
  },
  {
    name: 'palette',
    open: async (s) => {
      await s.go({ kind: 'home' })
      await s.key('k', { meta: true })
    },
  },
]

/**
 * What changes on its own and is hidden before each shot: the song playing under your name, and the Claude plan's
 * week (the AI gauge, Accueil's tile), read live from outside Jarvis. An element is found by its selector, and by its
 * exact words when `text` is given; `up` climbs from it to the element hidden.
 */
export const masks = [
  { selector: `button[aria-label="${fr.shell.player.toggle}"]`, up: 1 },
  { selector: `[aria-label="${fr.desktop.aiTitle}"]`, up: 0 },
  { selector: 'span', text: fr.shell.recap.kpi.plan, up: 1 },
]

