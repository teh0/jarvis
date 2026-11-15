import { t as tr } from '../shared/i18n/index.js'
import { cssVar, flattenTokens, resolveToken, resolvedCss, type Token } from './designTokens.js'

/**
 * The token sheet: `tokens.json` drawn as a plain page — the palette, the type, the spacing, the radii, the shadows,
 * the rest in a table — so it lives on the canvas as any frame, snapshotted and opened beside the same way. Every row
 * has a fixed height: the page's height is known before it is drawn, and the canvas lays it out from it.
 */

export const SHEET_WIDTH = 1200
/** Bumped when the sheet is drawn differently: its pictures already taken are taken again. */
export const SHEET_VERSION = 2
const PAD = 64

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const short = (path: string): string => path.split('.').slice(-2).join('.')
const px = (v: unknown): number => {
  const m = /^(-?[\d.]+)(px|rem)?$/.exec(resolvedCss('dimension', v))
  return m ? Number(m[1]) * (m[2] === 'rem' ? 16 : 1) : 0
}

type Block = { html: string; height: number }

const heading = (title: string, count: number): Block => ({
  html: `<h2>${esc(title)}<span>${count}</span></h2>`,
  height: 56,
})

/** The type a token has, or the one of what it points to. */
function typeOf(tokens: Token[], t: Token): string {
  if (t.type) return t.type
  const m = typeof t.value === 'string' ? /^\{([^{}]+)\}$/.exec(t.value.trim()) : null
  const next = m && tokens.find((x) => x.path === m[1])
  return next && next !== t ? typeOf(tokens, next) : ''
}

function colours(tokens: Token[], list: Token[], modes: string[]): Block {
  const COLS = 6
  const cell = (t: Token): string => {
    const values = [undefined, ...modes.filter((m) => m in t.modes)].map((m) => resolvedCss('color', resolveToken(tokens, t, m)))
    const swatch = values.map((v) => `<i style="background:${esc(v)}"></i>`).join('')
    return `<div class="swatch"><div class="chip">${swatch}</div><b>${esc(short(t.path))}</b><code>${esc(values.join(' · '))}</code></div>`
  }
  const rows = Math.ceil(list.length / COLS)
  return { html: `<div class="grid">${list.map(cell).join('')}</div>`, height: rows * 132 }
}

function typography(tokens: Token[], list: Token[]): Block {
  let height = 0
  const rows = list.map((t) => {
    const v = resolveToken(tokens, t)
    const parts = typeof v === 'object' && v ? (v as Record<string, unknown>) : { fontSize: v }
    const size = Math.min(px(parts.fontSize) || 16, 96)
    const line = typeof parts.lineHeight === 'number' ? parts.lineHeight : 1.25
    const h = Math.ceil(size * line) + 36
    height += h
    const style = [
      parts.fontFamily !== undefined && `font-family:${esc(resolvedCss('fontFamily', parts.fontFamily))}`,
      `font-size:${size}px`,
      parts.fontWeight !== undefined && `font-weight:${esc(String(parts.fontWeight))}`,
      `line-height:${line}`,
      parts.letterSpacing !== undefined && `letter-spacing:${esc(resolvedCss('dimension', parts.letterSpacing))}`,
    ].filter(Boolean).join(';')
    const meta = [`${size}px`, parts.fontWeight, typeof parts.lineHeight === 'number' && `/${parts.lineHeight}`].filter(Boolean).join(' ')
    return `<div class="type" style="height:${h}px"><div class="sample" style="${style}">${esc(tr('canvas.sheet.sample'))}</div><div class="meta"><b>${esc(short(t.path))}</b><code>${esc(meta)}</code></div></div>`
  })
  return { html: rows.join(''), height }
}

const bars = (list: Token[], tokens: Token[]): Block => ({
  html: list.map((t) => {
    const v = px(resolveToken(tokens, t))
    return `<div class="bar"><b>${esc(short(t.path))}</b><i style="width:${Math.min(Math.max(v, 1), 720)}px"></i><code>${v}px</code></div>`
  }).join(''),
  height: list.length * 36,
})

const radii = (list: Token[], tokens: Token[]): Block => ({
  html: `<div class="row">${list.map((t) => `<div class="radius"><i style="border-radius:${esc(resolvedCss('dimension', resolveToken(tokens, t)))}"></i><b>${esc(short(t.path))}</b></div>`).join('')}</div>`,
  height: Math.ceil(list.length / 8) * 128,
})

const shadows = (list: Token[], tokens: Token[]): Block => ({
  html: `<div class="row">${list.map((t) => `<div class="shadow"><i style="box-shadow:${esc(resolvedCss('shadow', resolveToken(tokens, t)))}"></i><b>${esc(short(t.path))}</b></div>`).join('')}</div>`,
  height: Math.ceil(list.length / 5) * 168,
})

const table = (list: Token[], tokens: Token[]): Block => ({
  html: `<table>${list.map((t) => `<tr><td><b>${esc(t.path)}</b></td><td><code>${esc(resolvedCss(typeOf(tokens, t), resolveToken(tokens, t)))}</code></td><td><code>${esc(cssVar(t.path))}</code></td></tr>`).join('')}</table>`,
  height: list.length * 32,
})

/** The sheet's page and its height, from the text of `tokens.json`; a file that doesn't read says so on the page. */
export function tokenSheet(text: string): { html: string; height: number } {
  let tokens: Token[] = []
  let error = ''
  try {
    tokens = flattenTokens(JSON.parse(text))
  } catch (e) {
    error = (e as Error).message
  }
  const modes = [...new Set(tokens.flatMap((t) => Object.keys(t.modes)))]
  const of = (test: (t: Token, type: string) => boolean): Token[] => tokens.filter((t) => test(t, typeOf(tokens, t)))
  const isRadius = (t: Token): boolean => /radius|round/i.test(t.path)
  const isSpace = (t: Token): boolean => /spac|gap|inset|gutter|size/i.test(t.path) && !/font|text|type/i.test(t.path)
  const groups: [string, Token[], (l: Token[]) => Block][] = [
    [tr('canvas.sheet.colours'), of((_, type) => type === 'color'), (l) => colours(tokens, l, modes)],
    [tr('canvas.sheet.type'), of((t, type) => type === 'typography' || (type === 'dimension' && /font|text/i.test(t.path))), (l) => typography(tokens, l)],
    [tr('canvas.sheet.spacing'), of((t, type) => type === 'dimension' && isSpace(t) && !isRadius(t)), (l) => bars(l, tokens)],
    [tr('canvas.sheet.radius'), of((t, type) => type === 'dimension' && isRadius(t)), (l) => radii(l, tokens)],
    [tr('canvas.sheet.shadows'), of((_, type) => type === 'shadow'), (l) => shadows(l, tokens)],
  ]
  const shown = new Set(groups.flatMap(([, l]) => l))
  groups.push([tr('canvas.sheet.other'), tokens.filter((t) => !shown.has(t)), (l) => table(l, tokens)])
  const blocks = groups.filter(([, l]) => l.length > 0).flatMap(([title, l, draw]) => [heading(title, l.length), draw(l), { html: '', height: 48 }])
  const head = `<header><h1>${esc(tr('canvas.sheet.title'))}</h1><p>${esc(error ? tr('canvas.sheet.unreadable', { error }) : tr('canvas.sheet.count', { count: tokens.length }) + (modes.length ? ` · ${modes.join(', ')}` : ''))}</p></header>`
  const height = PAD * 2 + 96 + blocks.reduce((n, b) => n + b.height, 0)
  return { html: page(head + blocks.map((b) => b.html).join(''), height), height }
}

const page = (body: string, height: number): string => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=${SHEET_WIDTH}"><style>
*{box-sizing:border-box;margin:0}
html,body{width:${SHEET_WIDTH}px;height:${height}px;overflow:hidden;background:#fafaf9;color:#18181b;font:14px/1.4 -apple-system,BlinkMacSystemFont,"Figtree","Inter",system-ui,sans-serif}
body{padding:${PAD}px}
header{height:96px}
h1{font-size:32px;font-weight:600;letter-spacing:-0.02em}
header p{margin-top:6px;color:#71717a}
h2{height:56px;padding-top:12px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#52525b;border-top:1px solid #e4e4e7;display:flex;gap:10px}
h2 span{color:#a1a1aa;font-weight:500}
b{font-weight:600;font-size:13px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
code{font:12px/1.4 ui-monospace,"SF Mono",Menlo,monospace;color:#71717a;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:0 16px}
.swatch{height:132px}
.chip{height:72px;display:flex;border:1px solid rgba(0,0,0,.08);margin-bottom:8px;overflow:hidden;border-radius:6px}
.chip i{flex:1}
.type{display:flex;align-items:center;gap:32px;border-bottom:1px solid #f0f0f0;overflow:hidden}
.sample{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.meta{width:200px;flex:none;text-align:right}
.bar{height:36px;display:flex;align-items:center;gap:16px}
.bar b{width:180px;flex:none}
.bar i{height:12px;background:#18181b;opacity:.8;flex:none}
.row{display:flex;flex-wrap:wrap}
.radius{width:134px;height:128px}
.radius i{display:block;width:72px;height:72px;border:1.5px solid #18181b;background:#fff;margin-bottom:10px}
.shadow{width:214px;height:168px;padding:16px}
.shadow i{display:block;width:150px;height:96px;background:#fff;border-radius:8px;margin-bottom:14px}
table{width:100%;border-collapse:collapse}
td{height:32px;border-bottom:1px solid #f0f0f0;padding-right:16px;max-width:360px}
</style></head><body>${body}</body></html>`
