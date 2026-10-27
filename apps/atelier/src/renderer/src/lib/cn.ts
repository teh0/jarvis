import { createCn } from 'cn/config'

/**
 * `cn`, aware of our type scale.
 *
 * Without it, 'text-small', 'text-body'… were read as COLOURS: a
 * `cn('text-small text-muted')` dropped the size, and a button that
 * received `text-body` lost its text colour. The whole renderer imports
 * 'cn'; the Vite and TypeScript alias points it here.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      'font-size': [{ text: ['small', 'body', 'heading', 'reading', 'title', 'display', 'channel'] }],
    },
  },
})
