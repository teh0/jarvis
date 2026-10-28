// The fixed screens the safety net photographs, and how to reach each one from Accueil.
//
// Each `open` receives the driver (run.mjs) and the targets resolved when the reference was recorded. Elements are
// found by structure or by their French label read from fr.json, never by a label typed here: a renamed text then
// breaks the net loudly instead of photographing the wrong place.
// Known gap: the question window (a question asked by a session) is not photographed yet; staging one by hand in the
// test instance's data proved fragile. To add back later.
import { readFileSync } from 'node:fs'

const fr = JSON.parse(readFileSync(new URL('../../src/shared/i18n/fr.json', import.meta.url), 'utf8'))

/** The sample mission's tickets in the right panel, grouped by state: the waiting one, first in progress, has every tab. */
const WAITING_ROW = `aside section[aria-label="${fr.mission.home.group.running}"] button`
const mission = async (s, t) => s.go({ kind: 'sample', project: t.project })
const ticketList = async (s, t) => {
  await mission(s, t)
  await s.click(`[role=tab][aria-label^="${fr.missionChannel.tabs.tickets}"]`)
}
const ticketTab = (index) => async (s, t) => {
  await ticketList(s, t)
  await s.click(WAITING_ROW)
  await s.click('[role=dialog] [role=tab]', { index })
}

export const screens = [
  { name: 'home', open: (s) => s.go({ kind: 'home' }) },
  { name: 'project-overview', open: (s, t) => s.go({ kind: 'overview', project: t.project }) },
  { name: 'discussion', open: (s, t) => s.go({ kind: 'channel', project: t.project, session: t.discussion }) },
  { name: 'mission', open: mission },
  { name: 'mission-tickets', open: ticketList },
  {
    name: 'mission-journal',
    open: async (s, t) => {
      await mission(s, t)
      await s.click(`[role=tab][aria-label="${fr.missionChannel.tabs.feed}"]`)
    },
  },
  { name: 'ticket-ticket', open: ticketTab(0) },
  { name: 'ticket-plan', open: ticketTab(1) },
  { name: 'ticket-demo', open: ticketTab(2) },
  { name: 'ticket-release', open: ticketTab(3) },
  {
    name: 'right-panel',
    open: async (s, t) => {
      await mission(s, t)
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
  { selector: 'span', text: fr.shell.recap.plan.title, up: 2 },
]

