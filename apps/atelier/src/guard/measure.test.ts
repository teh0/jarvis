import { describe, expect, it } from 'vitest'
import { COUNTERS, missingRoles, type Source } from './measure'

const R = 'apps/atelier/src/renderer/src/'
const count = (name: keyof typeof COUNTERS, sources: Source[]): number => COUNTERS[name](sources).length
const src = (path: string, text: string): Source => ({ path, text })

describe('what the guard counts', () => {
  it('counts hand-made buttons, but not inside the shadcn kit', () => {
    const files = [src(`${R}A.tsx`, 'const a = <button type="button">x</button>; const b = <Button />'), src(`${R}components/ui/button.tsx`, 'const c = <button />')]
    expect(count('rawButtons', files)).toBe(1)
  })

  it('counts colours written by hand: hex, colour functions and the palette of Tailwind', () => {
    const files = [src(`${R}A.tsx`, `const a = <i className="bg-[#1a1a1a] text-white shadow-[0_6px_16px_rgb(0_0_0/0.35)] bg-red-500" style={{ color: 'oklch(0.7 0.1 200)' }} />; const pr = '#165x'; // #fff in a comment`)]
    expect(count('hardcodedColors', files)).toBe(5)
  })

  it('counts arbitrary colour values apart from arbitrary sizes', () => {
    const files = [src(`${R}A.tsx`, `const a = <i className="text-[var(--muted)] hover:bg-[color-mix(in_oklab,var(--a)_12%,var(--b))] text-[13px] w-[240px] h-[calc(100%-2px)] data-[state=open]:bg-x" />`)]
    expect(count('arbitraryColorValues', files)).toBe(2)
    expect(count('arbitrarySizeValues', files)).toBe(2)
  })

  it('counts negative arbitrary sizes, their sign before the name', () => {
    const files = [src(`${R}A.tsx`, `const a = <i className="-ml-[18px] hover:-mt-[2px] w-[240px] -ml-2" />`)]
    expect(COUNTERS.arbitrarySizeValues(files).map((h) => h.slice(h.indexOf(': ') + 2))).toEqual(['-ml-[18px]', 'hover:-mt-[2px]', 'w-[240px]'])
  })

  it('counts type outside the scale: an old variant, a size or a weight it has not, an inline size or weight, a CSS one', () => {
    const files = [
      src(`${R}A.tsx`, `const a = <i className="text-xs text-sm text-md text-lg heading-sm heading-xl font-normal font-medium font-semibold text-muted text-small text-reading text-base text-2xl font-bold font-light text-[13px] font-[450] md:text-xl" style={{ fontSize: 13, fontWeight: 700 }} />`),
      src(`${R}a.css`, '.a { font-size: 13px; font-weight: 700; } .b { font-size: var(--text-sm); font-weight: 600; font-size: 0.86em; }'),
    ]
    expect(COUNTERS.typeOutsideScale(files).map((h) => h.slice(h.indexOf(': ') + 2))).toEqual(['text-small', 'text-reading', 'text-base', 'text-2xl', 'font-bold', 'font-light', 'text-[13px]', 'font-[450]', 'md:text-xl', 'fontSize', 'fontWeight', 'font-size: 13px', 'font-weight: 700'])
  })

  it('counts full-screen layers drawn by hand outside the kit', () => {
    const files = [src(`${R}A.tsx`, '<div className="fixed inset-0 z-50" /><div className="fixed top-0" />'), src(`${R}components/ui/dialog.tsx`, '<div className="fixed inset-0" />')]
    expect(count('handMadeOverlays', files)).toBe(1)
  })

  it('counts the files the app no longer reaches, and the exports nobody imports', () => {
    const files = [
      src(`${R}main.tsx`, "import App from './App'\nimport './index.css'"),
      src(`${R}App.tsx`, "import { used } from '@/lib/util'\nexport default function App() { return used }"),
      src(`${R}lib/util.ts`, 'export const used = 1\nexport const unused = 2\nexport const local = 3\nconst x = local'),
      src(`${R}index.css`, ''),
      src(`${R}Old.tsx`, "import { used } from './lib/util'"),
      src(`${R}lib/util.test.ts`, "import { unused } from './util'"),
    ]
    expect(COUNTERS.unreachableFiles(files)).toEqual([`${R}Old.tsx`])
    expect(COUNTERS.deadExports(files)).toEqual([`${R}lib/util.ts: unused`])
  })

  it('follows a re-export written after other exports of the same file', () => {
    const files = [
      src(`${R}main.tsx`, "import { tab } from './panel'\nconsole.log(tab)"),
      src(`${R}panel.tsx`, "export function ago(d: number) {\n  return { d }\n}\nconsole.log(ago)\nexport { tab } from './tab'"),
      src(`${R}tab.ts`, 'export const tab = 1'),
    ]
    expect(COUNTERS.deadExports(files)).toEqual([])
  })

  it('counts the files over 400 lines', () => {
    expect(count('filesOver400Lines', [src(`${R}Big.tsx`, 'x\n'.repeat(401)), src(`${R}Small.tsx`, 'x\n'.repeat(400))])).toBe(1)
  })

  it('counts French in names: identifiers, class names, CSS variables and file names', () => {
    const files = [
      src(`${R}A.tsx`, "const statutOf = 1; const ok = <i className=\"bureau-onglet flex\" />; const label = 'Une fenêtre'"),
      src(`${R}index.css`, '.bureau-carre { color: var(--ombre-forte); } .row { }'),
      src(`${R}components/bureau/x.ts`, 'export const status = 1'),
    ]
    expect(COUNTERS.frenchIdentifiers(files).sort()).toEqual([
      `${R}A.tsx: bureau-onglet`,
      `${R}A.tsx: statutOf`,
      `${R}components/bureau/x.ts: (file name)`,
      `${R}index.css: bureau-carre`,
      `${R}index.css: --ombre-forte`,
    ].sort())
  })

  it('counts screen text written in the JSX instead of through t(), and French strings outside the catalogue', () => {
    const files = [
      src(`${R}A.tsx`, "const a = <p title=\"Fermer\" aria-label={t('x')}>Bonjour {name} · {t('y')}</p>; const s = 'Une erreur est arrivée'"),
      src('apps/atelier/src/main/x.ts', "throw new Error('Figma refuse ce jeton, il est expiré')"),
      src('apps/atelier/src/main/x.test.ts', "it('écrit le fichier', () => expect(f()).toBe('Aucun élément'))"),
    ]
    expect(count('jsxTextOutsideT', files)).toBe(2)
    expect(count('frenchStrings', files)).toBe(2)
  })

  it('counts colour variables that are not roles, defined and used', () => {
    const files = [
      src(`${R}index.css`, ':root { --shell-main: #111; --muted: var(--shell-main); --radius: 8px; --color-muted: var(--muted); }'),
      src(`${R}A.tsx`, '<i className="text-[var(--muted)] rounded-[var(--radius)]" />'),
    ]
    expect(COUNTERS.nonRoleColorVars(files).sort()).toEqual(['--color-muted', '--muted', '--shell-main'])
    expect(count('nonRoleColorVarRefs', files)).toBe(1)
  })

  it('lets the token file hold the palette and the utilities of the roles, and only it', () => {
    const files = [
      src(
        `${R}tokens.css`,
        ':root { --palette-grey-190: oklch(0.19 0 0); --tint: oklch(0.2 0 0); } :root { --bg-base-low: var(--palette-grey-190); } @theme inline { --background-color-base-low: var(--bg-base-low); --text-color-x: var(--palette-grey-190); } .prose { --tw-prose-body: var(--bg-base-low); }',
      ),
      src(`${R}index.css`, '.a { --palette-red: #f00; } .prose { --tw-prose-links: var(--bg-base-low); }'),
      src(`${R}A.tsx`, '<i className="bg-[var(--bg-base-low)] text-[var(--palette-grey-190)]" />'),
    ]
    expect(COUNTERS.nonRoleColorVars(files).sort()).toEqual(['--palette-red', '--text-color-x', '--tw-prose-links'])
    expect(COUNTERS.nonRoleColorVarRefs(files)).toEqual([`${R}A.tsx: var(--palette-grey-190)`])
  })

  it('counts shadows written outside the token file: arbitrary shadow utilities, inline boxShadow, box-shadow in CSS', () => {
    const files = [
      src(`${R}tokens.css`, '.relief { box-shadow: var(--relief-raised); }'),
      src(`${R}index.css`, '.a { box-shadow: 0 0 0 1px red; } /* box-shadow: in a comment */'),
      src(`${R}A.tsx`, '<i className="shadow-[0_1px_0_var(--x)] shadow-menu hover:shadow-[var(--y)]" style={{ boxShadow: "none" }} />'),
      src(`${R}components/ui/b.tsx`, '<i style={{ boxShadow: "var(--x)" }} />'),
    ]
    expect(count('boxShadowOutsideTokens', files)).toBe(5)
  })

  it('counts the relief material reached for outside the kit', () => {
    const files = [
      src(`${R}A.tsx`, '<i className="relief active:relief-sunken" /><svg><rect fill="var(--relief-rim)" /></svg>'),
      src(`${R}a.css`, '.a { background: var(--relief-top); }'),
      src(`${R}tokens.css`, '.relief { background: var(--relief-top); }'),
      src(`${R}components/ui/button.tsx`, '<i className="relief active:relief-sunken" />'),
    ]
    expect(count('reliefOutsideKit', files)).toBe(4)
  })

  it('counts components that share a name across the renderer, each file declaring it', () => {
    const files = [
      src(`${R}a.tsx`, 'export function Card() {}\nfunction Row() {}\nconst helper = () => 1\nexport default function Page() {}'),
      src(`${R}b.tsx`, 'function Card() {}\nexport const Row = () => null\nfunction page() {}'),
      src(`${R}c.tsx`, 'export default function Page() {}'),
      src(`${R}a.test.tsx`, 'function Card() {}'),
    ]
    expect(COUNTERS.duplicateComponentNames(files)).toEqual([`${R}a.tsx: Card`, `${R}a.tsx: Page`, `${R}b.tsx: Card`, `${R}c.tsx: Page`])
  })

  it('counts the catalogue keys no code reads: a key named whole, a plural by its base, a family by its template prefix', () => {
    const files = [
      src('apps/atelier/src/shared/i18n/fr.json', JSON.stringify({ a: { used: 'x', gone: 'x', n_one: 'x', n_other: 'x', kind: { one: 'x', two: 'x' } }, b: { gone_one: 'x', gone_other: 'x' } })),
      src(`${R}A.tsx`, "t('a.used'); t('a.n', { count: 2 }); t(`a.kind.${k}`); // t('b.gone') in a comment"),
      src(`${R}A.test.tsx`, "t('a.gone')"),
    ]
    expect(COUNTERS.unusedMessageKeys(files).map((h) => h.slice(h.indexOf(': ') + 2))).toEqual(['a.gone', 'b.gone'])
  })
})

describe('the bridge between the processes', () => {
  const PRELOAD = 'apps/atelier/src/preload/index.ts'
  it('counts what the preload hands the renderer and no renderer code reaches: a member, a member of a group (aliases followed)', () => {
    const files = [
      src(PRELOAD, `const atelier = {
        footer: () => ipcRenderer.invoke('footer:read'),
        plan: () => ipcRenderer.invoke('plan:read'),
        spotify: { state: () => ipcRenderer.invoke('spotify:state'), installed: () => ipcRenderer.invoke('spotify:installed') },
        trail: { read: () => ipcRenderer.invoke('trail:read') },
      }
      contextBridge.exposeInMainWorld('atelier', atelier)`),
      src(`${R}a.tsx`, 'void window.atelier\n  .plan(); void window.atelier.spotify?.state()'),
      src(`${R}b.tsx`, 'const trail = window.atelier.trail; trail.read()'),
      src(`${R}c.test.tsx`, 'window.atelier.footer()'),
    ]
    expect(COUNTERS.unusedBridgeApis(files).map((h) => h.slice(h.indexOf(': ') + 2))).toEqual(['footer', 'spotify.installed'])
  })

  it('counts the channels the main process answers that the preload never calls, and the ones it calls nobody answers', () => {
    const files = [
      src(PRELOAD, "const atelier = { plan: () => ipcRenderer.invoke('plan:read'), gone: () => ipcRenderer.invoke('gone:read'), on: (f) => ipcRenderer.on('plan:changed', f) }"),
      src('apps/atelier/src/main/index.ts', "ipcMain.handle('plan:read', () => 1); ipcMain.handle('footer:read', () => 2); ipcMain.on('x:send', () => 3); win.webContents.send('plan:changed')"),
    ]
    expect(COUNTERS.unusedIpcChannels(files).map((h) => h.slice(h.indexOf(': ') + 2)).sort()).toEqual(['footer:read', 'gone:read', 'x:send'])
  })
})

describe('the themes', () => {
  it('names each role a theme leaves without a value', () => {
    const tokens = src(
      `${R}tokens.css`,
      ':root { --palette-a: #000; }\n:root,\n.theme-ash { --bg-frame: #000; --text-strong: #fff; }\n.theme-dark { --bg-frame: #111; --text-strong: #eee; }\n.theme-onyx { --bg-frame: #000; }',
    )
    expect(missingRoles([tokens], ['--bg-frame', '--text-strong'])).toEqual(['--text-strong: onyx'])
    expect(missingRoles([], ['--bg-frame'])).toEqual(['--bg-frame: ash', '--bg-frame: dark', '--bg-frame: onyx'])
  })
})
