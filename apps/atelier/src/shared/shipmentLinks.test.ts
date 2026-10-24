import { describe, expect, it } from 'vitest'
import { checkShipmentLinks, shipmentLinksOf, type ShipmentLink } from './shipmentLinks.mjs'

const pr: ShipmentLink = { kind: 'pr', label: 'PR #12', url: 'https://github.com/o/r/pull/12' }
const ci: ShipmentLink = { kind: 'ci', label: 'Run CI #482', url: 'https://github.com/o/r/actions/runs/482' }
const deploy: ShipmentLink = { kind: 'deploy', label: 'ArgoCD staging', url: 'https://argocd.example.com/applications/api-staging' }

describe("a shipment's links, as the release agent declares them", () => {
  it('keeps them in order, trimmed', () => {
    expect(checkShipmentLinks([pr, { ...ci, label: '  Run CI #482 ' }, deploy])).toEqual({ links: [pr, ci, deploy] })
    expect(checkShipmentLinks([])).toEqual({ links: [] })
  })

  it('refuses a kind out of the closed set, `other` included', () => {
    expect(checkShipmentLinks([{ ...pr, kind: 'docs' }]).error).toMatch(/kind « docs ».*pr, ci, deploy, build, release, monitor/)
    expect(checkShipmentLinks([{ ...pr, kind: 'other' }]).error).toBeDefined()
    expect(checkShipmentLinks([{ label: 'x', url: pr.url }]).error).toBeDefined()
  })

  it('takes only an absolute https address', () => {
    for (const url of ['http://github.com/o/r/pull/12', '/o/r/pull/12', 'github.com/o/r/pull/12', 'ftp://x.example.com', ''])
      expect(checkShipmentLinks([{ ...pr, url }]).error).toMatch(/https/)
  })

  it('wants a label of a few words: not empty, 40 characters at most', () => {
    expect(checkShipmentLinks([{ ...pr, label: '  ' }]).error).toMatch(/no label/)
    expect(checkShipmentLinks([{ ...pr, label: 'é'.repeat(40) }]).links).toHaveLength(1)
    expect(checkShipmentLinks([{ ...pr, label: 'x'.repeat(41) }]).error).toMatch(/over 40/)
  })

  it('counts a url given twice once, the first one', () => {
    expect(checkShipmentLinks([pr, { ...pr, label: 'Autre' }, ci])).toEqual({ links: [pr, ci] })
  })

  it('adds to the links already recorded; a url already there takes its new kind and label in place', () => {
    expect(checkShipmentLinks([deploy, { ...pr, label: 'PR fusionnée' }], [pr, ci])).toEqual({ links: [{ ...pr, label: 'PR fusionnée' }, ci, deploy] })
  })

  it('holds 6 links at most, those already recorded counted', () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ ...ci, url: `https://ci.example.com/runs/${i}` }))
    expect(checkShipmentLinks(six).links).toHaveLength(6)
    expect(checkShipmentLinks([pr], six).error).toMatch(/at most 6/)
    expect(checkShipmentLinks([{ ...six[0], label: 'Relancé' }], six).links).toHaveLength(6)
  })

  it('refuses something that is no list', () => {
    expect(checkShipmentLinks('https://x.example.com').error).toBeDefined()
  })
})

describe("a stored shipment's links", () => {
  it('reads them as declared', () => {
    expect(shipmentLinksOf({ links: JSON.stringify([pr, deploy]), link: '' })).toEqual([pr, deploy])
  })

  it("reads an old untyped link as one of kind `other`, named by its host — never a guessed kind", () => {
    expect(shipmentLinksOf({ links: '[]', link: 'https://www.vercel.com/acme/app/deployments/x' })).toEqual([
      { kind: 'other', label: 'vercel.com', url: 'https://www.vercel.com/acme/app/deployments/x' },
    ])
    expect(shipmentLinksOf({ links: '[]', link: 'build 42' })).toEqual([])
  })

  it('prefers the declared links to the old one, and reads nothing from nothing', () => {
    expect(shipmentLinksOf({ links: JSON.stringify([ci]), link: 'https://old.example.com' })).toEqual([ci])
    expect(shipmentLinksOf({ links: '[]', link: '' })).toEqual([])
    expect(shipmentLinksOf({ links: 'not json' })).toEqual([])
  })
})
