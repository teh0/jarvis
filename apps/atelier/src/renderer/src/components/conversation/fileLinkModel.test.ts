// A file a message names, made a link (Theo, 2026-12-07: « qu'on puisse cliquer dessus pour l'ouvrir »).
import { describe, expect, it } from 'vitest'
import { foldersOf, namesFile, placesOf } from './fileLinkModel'

describe('a file a message names', () => {
  it('is an absolute path, one from home, or a name with an extension', () => {
    for (const s of ['/Users/me/basta-catchup/resume-2026-12-07.md', '~/basta-catchup/resume.md', 'a-risque-2026-12-07.csv', 'exposes-2026-12-07.OBSOLETE.csv', 'src/main/app.ts:42', './scripts/test.sh'])
      expect(namesFile(s), s).toBe(true)
  })
  it('is never a command, an address, a flag or a word', () => {
    for (const s of ['open ~/basta-catchup/resume.md', 'https://x.com/a.png', '--quiet', 'pnpm', 'git status', '/tmp', 'useState', '1.5', 'v2.14.0'])
      expect(namesFile(s), s).toBe(false)
  })
  it('is looked for in the conversation’s folder, then in the folders the same message names', () => {
    const text = 'Le compte rendu : `/Users/me/basta-catchup/resume.md`. Dans le même dossier : `a-risque.csv`.'
    expect(foldersOf(text)).toEqual(['/Users/me/basta-catchup'])
    expect(placesOf('a-risque.csv', '/repo', foldersOf(text))).toEqual(['/repo/a-risque.csv', '/Users/me/basta-catchup/a-risque.csv'])
    expect(placesOf('~/x/y.md:3', '/repo', [])).toEqual(['~/x/y.md'])
  })
  it('shortened from a folder named before, is read in that folder, not under it twice', () => {
    expect(placesOf('scratchpad/export.json', '/repo', ['/tmp/s/scratchpad'])).toEqual([
      '/repo/scratchpad/export.json',
      '/tmp/s/scratchpad/scratchpad/export.json',
      '/tmp/s/scratchpad/export.json',
    ])
  })
})
