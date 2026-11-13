import { describe, expect, it } from 'vitest'
import { compactElements, elementAt, formatElements, leaves, lookedUp, paymentSheetIn, paywallIn, spendingWord, storeAppOf } from './iphone.mjs'

const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })
const screen = { width: 430, height: 932 }

describe('compactElements: the screen as a short list', () => {
  const tree = {
    value: {
      type: 'XCUIElementTypeApplication',
      label: 'Météo',
      rect: rect(0, 0, 430, 932),
      children: [
        { type: 'XCUIElementTypeButton', label: 'Continuer', isVisible: '1', rect: rect(20, 800, 390, 50), children: [{ type: 'XCUIElementTypeStaticText', label: 'Continuer', isVisible: '1', rect: rect(20, 800, 390, 50) }] },
        { type: 'XCUIElementTypeStaticText', label: 'Hidden', isVisible: '0', rect: rect(0, 0, 100, 20) },
        { type: 'XCUIElementTypeStaticText', label: 'Below the screen', isVisible: '1', rect: rect(0, 1200, 100, 20) },
        { type: 'XCUIElementTypeOther', label: 'A container', isVisible: '1', rect: rect(0, 0, 430, 932) },
        { type: 'XCUIElementTypeTextField', label: '', name: 'Email', value: 'a@b.c', isVisible: '1', rect: rect(20, 100, 390, 40) },
        { type: 'XCUIElementTypeImage', label: '', isVisible: '1', rect: rect(0, 0, 40, 40) },
      ],
    },
  }

  it('keeps what a person reads or touches, visible and on screen, each with its centre in points', () => {
    const list = compactElements(tree, screen)
    expect(list.map((e) => [e.ref, e.type, e.label, e.x, e.y])).toEqual([
      [1, 'Button', 'Continuer', 215, 825],
      [2, 'TextField', 'Email', 215, 120],
    ])
    expect(list[1].value).toBe('a@b.c')
  })

  it('writes one line per element, its ref first', () => {
    expect(formatElements(compactElements(tree, screen))).toBe('[1] Button "Continuer" (215, 825)\n[2] TextField "Email" = "a@b.c" (215, 120)')
  })

  it('finds the smallest element under a point', () => {
    const list = compactElements(
      { type: 'Cell', label: 'Row', rect: rect(0, 0, 430, 100), children: [{ type: 'Button', label: 'Small', rect: rect(10, 10, 40, 40) }] },
      screen,
    )
    expect(elementAt(list, 20, 20)?.label).toBe('Small')
    expect(elementAt(list, 200, 50)?.label).toBe('Row')
    expect(elementAt(list, 200, 500)).toBeNull()
  })
})

describe('what spends money is never a session’s tap', () => {
  it('names the word that buys, subscribes, starts a trial or restores, in French and English', () => {
    for (const label of ["S'abonner", 'S’abonner', 'Abonnement annuel', 'Commencer l’essai', 'Essai gratuit de 7 jours', 'Restaurer les achats', 'Acheter', 'Buy now', 'Subscribe', 'Start free trial', 'Restore Purchases', 'Purchase'])
      expect(spendingWord(label), label).not.toBe('')
    for (const label of ['Continuer', 'Suivant', 'Payload', 'PayPal', 'Fermer', 'Météo', 'Get started']) expect(spendingWord(label), label).toBe('')
  })

  it("in the App Store, installing and a price are spending too", () => {
    for (const label of ['Obtenir', 'GET', 'Installer', '4,99 €', '$2.99']) expect(spendingWord(label, 'com.apple.AppStore'), label).not.toBe('')
    expect(spendingWord('Obtenir', 'com.apple.weather')).toBe('')
  })

  it('tells a paywall: a price beside a trial or a subscription; and what leaves it', () => {
    expect(paywallIn(['Essai gratuit de 7 jours', 'puis 49,99 € par an', 'Continuer'])).toBe(true)
    expect(paywallIn(['Bienvenue', 'Continuer'])).toBe(false)
    expect(paywallIn(['49,99 €'])).toBe(false)
    for (const label of ['Fermer', 'Close', 'Not now', 'Plus tard', 'Passer', 'Skip', 'Non merci']) expect(leaves(label), label).toBe(true)
    expect(leaves('Continuer')).toBe(false)
  })

  it("sees Apple's payment sheet by its words or its process", () => {
    expect(paymentSheetIn(['Confirmer avec le bouton latéral'])).toBe(true)
    expect(paymentSheetIn(['Double-click to Pay'])).toBe(true)
    expect(paymentSheetIn([], 'com.apple.ios.StoreKitUIService')).toBe(true)
    expect(paymentSheetIn(['Bienvenue'], 'com.apple.weather')).toBe(false)
  })
})

describe('an App Store app from a link', () => {
  it('reads the id and the store’s country', () => {
    expect(storeAppOf('https://apps.apple.com/fr/app/calm/id571800810')).toEqual({ id: '571800810', country: 'fr' })
    expect(storeAppOf('https://apps.apple.com/us/app/headspace/id493145008?l=fr')).toEqual({ id: '493145008', country: 'us' })
    expect(storeAppOf('id571800810')).toEqual({ id: '571800810', country: 'fr' })
    expect(storeAppOf('com.calm.calmapp')).toBeNull()
  })

  it('takes the bundle id an iTunes lookup answers', () => {
    expect(lookedUp({ resultCount: 1, results: [{ bundleId: 'com.calm.calmapp', trackName: 'Calm' }] })).toEqual({ bundleId: 'com.calm.calmapp', name: 'Calm' })
    expect(lookedUp({ resultCount: 0, results: [] })).toBeNull()
    expect(lookedUp(null)).toBeNull()
  })
})
