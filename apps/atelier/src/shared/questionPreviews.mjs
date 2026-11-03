/**
 * The previews a question can show beside its choices (`questionForms.mjs`, look `preview`): each a few phone screens
 * drawn in grey blocks that go by, one usual way of doing a recurring part of an app (the forms of
 * skills/foundation-product/domains/). A screen is a list of blocks from top to bottom; `space` pushes what follows
 * to the bottom. No words: the blocks say the shape, the option's label says the name.
 *
 */

/** The blocks a screen is made of; `progress` and `dots` take their place as `<n>/<of>`. */
export const PREVIEW_BLOCKS = ['progress', 'dots', 'search', 'hero', 'title', 'text', 'choices', 'chips', 'cards', 'grid', 'list', 'check', 'button', 'link', 'tabs', 'space']

/**
 * A diagram instead of screens, for a choice of how code is laid out (`architecture/…`): boxes holding boxes, a word
 * each (`questionCard.layer.<word>`), `*` on the one everything depends on; between two boxes an arrow says which
 * depends on which. `col` stacks a box's own from top to bottom, else side by side.
 */
export const QUESTION_PREVIEWS = {
  'onboarding/questions': [
    ['progress:1/3', 'title', 'choices', 'space', 'button'],
    ['progress:2/3', 'title', 'chips', 'space', 'button'],
    ['progress:3/3', 'title', 'choices', 'space', 'button'],
    ['space', 'check', 'title', 'text', 'space', 'button'],
  ],
  'onboarding/slides': [
    ['hero', 'title', 'text', 'space', 'dots:0/3', 'button', 'link'],
    ['hero', 'title', 'text', 'space', 'dots:1/3', 'button', 'link'],
    ['hero', 'title', 'text', 'space', 'dots:2/3', 'button'],
  ],
  'onboarding/try-first': [
    ['search', 'grid', 'space', 'tabs'],
    ['hero', 'title', 'text', 'space', 'button'],
    ['space', 'title', 'text', 'button', 'link', 'space'],
  ],
  'onboarding/role': [
    ['space', 'title', 'cards', 'space', 'button'],
    ['title', 'list', 'space', 'tabs'],
  ],
  'onboarding/none': [
    ['search', 'grid', 'space', 'tabs'],
    ['title', 'list', 'space', 'tabs'],
  ],
  'architecture/clean-light': { box: 'composition', in: ['presentation', '→', 'domain*', '←', 'infra'] },
  'architecture/mvvm-modular': { col: true, in: [{ box: 'app', in: ['features', 'services', 'composition'] }, '↓', { box: 'domainModule', in: ['domain*', 'storage'] }] },
  'architecture/feature-first': { box: 'app', in: [{ box: 'feature', in: ['screens', 'state', 'data'] }, { box: 'feature', in: ['screens', 'state', 'data'] }, 'shared'] },
  'architecture/repository': { col: true, in: [{ box: 'apps', in: ['mobile', 'web', 'api'] }, '↓', { box: 'packages', in: ['models', 'designSystem'] }] },
}

/** The arrows a diagram may hold between two boxes. */
export const DIAGRAM_ARROWS = ['→', '←', '↓', '↑']

/** Every word a diagram names, for its label (`questionCard.layer.<word>`). */
export function diagramWords(d) {
  if (typeof d === 'string') return DIAGRAM_ARROWS.includes(d) ? [] : [d.replace(/\*$/, '')]
  return [...(d.box ? [d.box] : []), ...(d.in ?? []).flatMap(diagramWords)]
}
