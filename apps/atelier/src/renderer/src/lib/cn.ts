import { createCn } from 'cn/config'
import theme from '../index.css?raw'
import density from '../density.css?raw'

/** The names our theme gives a scale (`--spacing-row-md`, `--container-reading`…), read from the stylesheets that
 *  define them, so the scale is written in one place only. */
const named = (scale: 'spacing' | 'container'): string[] => [
  ...new Set([...`${theme}\n${density}`.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(new RegExp(`--${scale}-([a-z][\\w-]*)\\s*:`, 'g'))].map((m) => m[1])),
]

/**
 * `cn`, aware of our type scale and of our named sizes.
 *
 * Without it, 'text-xs', 'text-sm'… were read as COLOURS: a
 * `cn('text-xs text-muted')` dropped the size, and a button that
 * received `text-sm` lost its text colour. Likewise a named size
 * (`max-w-dialog`, `h-row-md`) was not known as a size, and the
 * kit's own (`max-w-lg`) stayed beside it and won. The whole renderer
 * imports 'cn'; the Vite and TypeScript alias points it here.
 */
export const cn = createCn({
  extend: {
    theme: { spacing: named('spacing'), container: named('container') },
    classGroups: {
      'font-size': [{ text: ['small', 'body', 'heading', 'reading', 'title', 'display', 'channel'] }],
    },
  },
})
