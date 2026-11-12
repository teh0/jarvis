import { describe, expect, it } from 'vitest'
import { iconLinks, imageType, originsOf } from './serverIcon.js'

describe('serverIcon', () => {
  it('asks the host, then its registrable parent, never an address that is not a site', () => {
    expect(originsOf('mcp.railway.com')).toEqual(['https://mcp.railway.com', 'https://railway.com'])
    expect(originsOf('railway.com')).toEqual(['https://railway.com'])
    expect(originsOf('api.shop.co.uk')).toEqual(['https://api.shop.co.uk', 'https://shop.co.uk'])
    expect(originsOf('localhost')).toEqual([])
    expect(originsOf('127.0.0.1')).toEqual([])
  })

  it("reads a page's icons, the best first, resolved against the page", () => {
    const html = `<head><link rel="stylesheet" href="/a.css"><link rel="icon" href="/favicon-16.png" sizes="16x16">
      <link href='/touch.png' rel='apple-touch-icon'><link rel="shortcut icon" href="https://cdn.x.io/i.ico">
      <link rel="icon" type="image/svg+xml" href="logo.svg"></head>`
    expect(iconLinks(html, 'https://railway.com/')).toEqual([
      'https://railway.com/logo.svg',
      'https://railway.com/touch.png',
      'https://railway.com/favicon-16.png',
      'https://cdn.x.io/i.ico',
    ])
  })

  it('tells an image by its bytes, not by what the server calls it', () => {
    expect(imageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe('image/png')
    expect(imageType(new Uint8Array([0x00, 0x00, 0x01, 0x00, 0x01]))).toBe('image/x-icon')
    expect(imageType(new TextEncoder().encode('  <svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('image/svg+xml')
    expect(imageType(new TextEncoder().encode('<!doctype html><html>'))).toBeNull()
  })
})
