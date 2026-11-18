/**
 * The forms a question takes, on two axes and nothing else (Theo, 2026-11-03: « ultra carré… qu'on puisse ajouter
 * autant d'inputs qu'on souhaite », everywhere a conversation asks): what the person gives back (`answer`), and how a
 * choice shows (`look`). The ask tool's schema, the card's drawing, the answer sent back and the kit's example are
 * all keyed by these lists; a test fails when one of the four is missing for an entry.
 */
import { QUESTION_PREVIEWS } from './questionPreviews.mjs'

/** What the person gives back: one choice, several, a text, a link, a file. A secret has its own tool. */
export const ANSWERS = ['one', 'many', 'text', 'link', 'file']

/** How a choice shows: its words, its stacks' logos, a preview of screens going by, or its own pictures from the project. */
export const LOOKS = ['text', 'logo', 'preview', 'visual']

/** The previews Jarvis can draw, by name (`questionPreviews.mjs`): the ask tool lists them. */
export const PREVIEWS = Object.keys(QUESTION_PREVIEWS)

/** A question's answer form: the one it declares, else read from the older fields (multiSelect, input). */
export function answerOf(q) {
  if (ANSWERS.includes(q?.answer)) return q.answer
  if (q?.multiSelect === true) return 'many'
  if (q?.input?.kind === 'link' || q?.input?.kind === 'text') return q.input.kind
  return Array.isArray(q?.options) && q.options.length > 0 ? 'one' : 'text'
}

/** How a question's choices show: pictures when one has its files, a preview when one has a known preview, logos when one names stacks, else words. */
export function lookOf(q) {
  const options = Array.isArray(q?.options) ? q.options : []
  if (options.some((o) => Array.isArray(o?.visuals) && o.visuals.length > 0)) return 'visual'
  if (options.some((o) => PREVIEWS.includes(o?.preview))) return 'preview'
  if (options.some((o) => Array.isArray(o?.stacks) && o.stacks.length > 0)) return 'logo'
  return 'text'
}

/** What the field holds, its placeholder: the one declared, else the older `input`'s. */
export const placeholderOf = (q) => (typeof q?.placeholder === 'string' && q.placeholder.trim()) || q?.input?.placeholder?.trim() || ''
