/**
 * What a file is, read from its name: code, text, settings and data, a script, an image, a secret. The explorer keeps a
 * secret's and an image's lines from its peek (its icons: components/ui/file-icon-names.ts). Any name not listed is text.
 */
export type FileKind = 'code' | 'text' | 'data' | 'script' | 'image' | 'secret'

const BY_EXTENSION: Record<string, FileKind> = Object.fromEntries([
  ...'swift ts tsx js jsx mjs cjs mts kt kts java py go rs rb dart c h m mm cpp cs php sql css scss html vue svelte'.split(' ').map((e) => [e, 'code']),
  ...'md mdx txt rst'.split(' ').map((e) => [e, 'text']),
  ...'json yaml yml toml plist xml xcstrings lock ini pbxproj xcscheme xcworkspacedata entitlements xcconfig gradle properties'.split(' ').map((e) => [e, 'data']),
  ...'sh bash zsh fish ps1'.split(' ').map((e) => [e, 'script']),
  ...'png jpg jpeg gif webp svg ico pdf heic'.split(' ').map((e) => [e, 'image']),
  ...'pem key p8 p12 keystore'.split(' ').map((e) => [e, 'secret']),
])
const BY_NAME: Record<string, FileKind> = { Makefile: 'script', Dockerfile: 'script', Brewfile: 'script', Gemfile: 'data', Podfile: 'data', Fastfile: 'script' }

export function fileKind(name: string): FileKind {
  if (BY_NAME[name]) return BY_NAME[name]
  if (/^\.env(\.|$)/.test(name)) return 'secret'
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
  return BY_EXTENSION[ext] ?? 'text'
}

/** A folder that is one thing to its tools (`Ritmo.xcodeproj`, `Assets.xcassets`): a name with an extension. */
export const isBundle = (name: string): boolean => /\.[a-z]+$/i.test(name) && !name.startsWith('.')

/** Placeholders that keep an empty folder in git, not files anyone reads. */
export const isPlaceholder = (path: string): boolean => /(^|\/)\.gitkeep$/.test(path)
