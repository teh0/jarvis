import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { iconeDuDepot, iconeProjet, poserIcone, retirerIcone } from './iconeProjet.js'

beforeAll(() => {
  process.env['ATELIER_BASE'] = join(mkdtempSync(join(tmpdir(), 'base-icone-')), 'atelier.db')
})

/** Un faux dépôt : chaque chemin reçoit autant d'octets qu'on le dit. */
function depot(fichiers: Record<string, number>): string {
  const r = mkdtempSync(join(tmpdir(), 'depot-'))
  for (const [chemin, taille] of Object.entries(fichiers)) {
    mkdirSync(join(r, chemin, '..'), { recursive: true })
    writeFileSync(join(r, chemin), Buffer.alloc(taille))
  }
  return r
}

const IOS = 'ios/Runner/Assets.xcassets/AppIcon.appiconset'

describe("l'icône trouvée dans le dépôt", () => {
  it("prend la plus grande icône iOS, même dans un sous-dossier, avant un favicon", () => {
    const r = depot({
      [`app/${IOS}/Icon-App-20x20@1x.png`]: 10,
      [`app/${IOS}/Icon-App-1024x1024@1x.png`]: 500,
      'bo/app/favicon.ico': 50,
    })
    expect(iconeDuDepot(r)).toBe(join(r, 'app', IOS, 'Icon-App-1024x1024@1x.png'))
  })

  it('passe à Android, puis au favicon d’un site', () => {
    const a = depot({ 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png': 20, 'public/favicon.ico': 5 })
    expect(iconeDuDepot(a)).toMatch(/mipmap-xxxhdpi\/ic_launcher\.png$/)
    const w = depot({ 'apps/web/public/favicon.svg': 5 })
    expect(iconeDuDepot(w)).toMatch(/apps\/web\/public\/favicon\.svg$/)
  })

  it('ignore ce qui vient des dépendances et des builds', () => {
    const r = depot({ 'node_modules/x/favicon.png': 5, 'bo/.next/static/favicon.ico': 5, 'build/web/favicon.png': 5 })
    expect(iconeDuDepot(r)).toBeNull()
  })
})

describe("l'icône d'un projet", () => {
  it("est celle du dépôt, sinon rien ; une image posée l'emporte, et se retire", () => {
    const r = depot({ 'web/favicon.png': 8 })
    expect(iconeProjet(r)).toMatchObject({ source: 'depot', url: expect.stringMatching(/^data:image\/png;base64,/) })
    poserIcone(r, new Uint8Array([1, 2, 3]), 'image/jpeg')
    expect(iconeProjet(r)).toEqual({ source: 'image', url: 'data:image/jpeg;base64,AQID' })
    retirerIcone(r)
    expect(iconeProjet(r)?.source).toBe('depot')
    expect(iconeProjet(depot({}))).toBeNull()
  })

  it('refuse ce qui n’est pas une image, ou trop lourd', () => {
    const r = depot({})
    expect(() => poserIcone(r, new Uint8Array(3), 'application/pdf')).toThrow()
    expect(() => poserIcone(r, new Uint8Array(3 * 1024 * 1024), 'image/png')).toThrow()
  })
})
