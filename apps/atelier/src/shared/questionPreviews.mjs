/**
 * The previews a question can show beside its choices (`questionForms.mjs`, look `preview`): each a few phone screens
 * drawn in grey blocks that go by, one usual way of doing a recurring part of an app (the forms of
 * skills/foundation-product/domains/). A screen is a list of blocks from top to bottom; `space` pushes what follows
 * to the bottom. No words: the blocks say the shape, the option's label says the name.
 *
 */

/** The blocks a screen is made of; `progress` and `dots` take their place as `<n>/<of>`. */
export const PREVIEW_BLOCKS = ['progress', 'dots', 'search', 'hero', 'title', 'text', 'choices', 'chips', 'cards', 'grid', 'list', 'check', 'button', 'link', 'tabs', 'space']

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
}
