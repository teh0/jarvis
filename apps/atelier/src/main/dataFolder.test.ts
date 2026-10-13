import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { APP_NAME, DATA_FOLDER, dataFolder } from './dataFolder.js'

describe('the data folder', () => {
  it('stays where the base already is, whatever the app is called', () => {
    expect(DATA_FOLDER).toBe('ignobles-atelier')
    expect(dataFolder('/Users/x/Library/Application Support')).toBe(
      '/Users/x/Library/Application Support/ignobles-atelier',
    )
    expect(dataFolder('/a')).not.toContain(APP_NAME)
  })

  it('is pinned before the single-instance lock and the database read it', () => {
    const src = readFileSync(join(import.meta.dirname, 'index.ts'), 'utf8')
    // The default folder, or a separate one in development (ATELIER_DATA).
    const pinned = src.search(/app\.setPath\(\s*'userData',[^)]*dataFolder\(/)
    expect(pinned).toBeGreaterThan(-1)
    expect(pinned).toBeLessThan(src.indexOf('requestSingleInstanceLock'))
    expect(pinned).toBeLessThan(src.indexOf("app.getPath('userData')"))
  })
})
