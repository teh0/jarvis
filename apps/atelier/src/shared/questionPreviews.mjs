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
 * A folder tree instead of screens, for a choice of how code is laid out (`architecture/…`): one line a folder or a
 * file, two spaces a level, `*` on the one that holds the business rules, `|<note>` for a few words beside it
 * (`questionCard.tree.<note>`). Generic names: the guide's shape, a feature named `booking` for the example.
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
  'architecture/clean-light': {
    tree: ['features/', '  booking/', '    presentation/|screens', '    domain/*|rules', '    infra/|data', '  payment/', 'shared/', 'composition/|wiring'],
  },
  'architecture/mvvm-modular': {
    tree: ['DomainModule/', '  Booking/*|rules', '  Storage/|storage', 'App/', '  Features/', '    Booking/|screens', '  Services/|adapters', '  Composition/|wiring'],
  },
  'architecture/feature-first': {
    tree: ['features/', '  booking/', '    booking.view|screens', '    booking.state', '    booking.api|data', '  payment/', 'shared/'],
  },
  'architecture/repository': {
    tree: ['apps/', '  mobile/', '  web/', '  api/', 'packages/|shared', '  models/', '  design-system/', '.jarvis/|foundation', 'AGENTS.md'],
  },
}

/** The words a tree writes beside its lines (`questionCard.tree.<note>`). */
export const treeNotes = (lines) => lines.map((l) => l.split('|')[1]?.trim()).filter(Boolean)
