import { cn } from 'cn'
import { useEffect, useState } from 'react'
import type { Components } from 'react-markdown'
import type { HighlighterCore } from 'shiki/core'
import { t } from '../../../../shared/i18n'
import { Check, Copy } from '../ui/icons'
import { Button } from '@/components/ui/button'

/**
 * Code as an editor shows it (Shiki: VS Code's grammars and themes), in every Markdown Jarvis
 * renders — the chat, the questions, the plan. Light and dark follow the theme. The JavaScript
 * regex engine: the window's policy refuses WebAssembly.
 */

let highlighter: Promise<HighlighterCore> | null = null
const loaded = new Set<string>()

async function highlighterFor(lang: string): Promise<HighlighterCore | null> {
  highlighter ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
    ])
    return createHighlighterCore({
      themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
      langs: [],
      engine: createJavaScriptRegexEngine(),
    })
  })()
  const h = await highlighter
  if (!loaded.has(lang)) {
    const { bundledLanguages } = await import('shiki/langs')
    const load = bundledLanguages[lang as keyof typeof bundledLanguages]
    if (!load) return null
    await h.loadLanguage(load)
    loaded.add(lang)
  }
  return h
}

/** The language a fence names, by its usual aliases; '' for plain text. */
const ALIASES: Record<string, string> = { js: 'javascript', ts: 'typescript', sh: 'bash', shell: 'bash', zsh: 'bash', yml: 'yaml', md: 'markdown', py: 'python' }

/** A block of code, coloured once its language is loaded; plain until then, or without a language. */
export function CodeBlock({ code, lang }: { code: string; lang: string }): React.JSX.Element {
  const [html, setHtml] = useState('')
  const language = ALIASES[lang] ?? lang
  useEffect(() => {
    let alive = true
    if (!language) return
    void highlighterFor(language)
      .then((h) => {
        if (!alive || !h) return
        setHtml(h.codeToHtml(code, { lang: language, themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false }))
      })
      .catch(() => {
        /* plain is fine */
      })
    return () => {
      alive = false
    }
  }, [code, language])
  // Over it, its language and « Copier » (Theo, 2026-10-21: « des petits blocs utilitaires, copier le code »).
  return (
    <div className="code-block not-prose">
      <div className="flex h-8 items-center gap-2 border-b border-subtle/70 pr-1.5 pl-3 font-mono text-small text-muted">
        <span className="flex-1">{language || t('code.plain')}</span>
        <CopyButton text={code} />
      </div>
      {html ? <div className="code-shiki" dangerouslySetInnerHTML={{ __html: html }} /> : (
        <pre className="code-shiki">
          <code>{code}</code>
        </pre>
      )}
    </div>
  )
}

/** « Copier », and « Copié » for a moment once done. */
export function CopyButton({ text, label = true, className }: { text: string; label?: boolean; className?: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="quiet"
      size="xs"
      type="button"
      title={copied ? t('code.copied') : t('code.copy')}
      aria-label={t('code.copy')}
      onClick={() => {
        void navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1400)
      }}
      className={cn('h-6 rounded-xs px-1.5 font-sans font-normal has-[>svg]:px-1.5', className)}
    >
      {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
      {label && <span>{copied ? t('code.copied') : t('code.copy')}</span>}
    </Button>
  )
}

/** A file's language, from its name; '' when Shiki has none for it. */
export function langOfFile(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  const byExt: Record<string, string> = { mjs: 'javascript', cjs: 'javascript', mts: 'typescript', cts: 'typescript', rs: 'rust', kt: 'kotlin', rb: 'ruby', h: 'c', hpp: 'cpp', dockerfile: 'docker' }
  return byExt[ext] ?? ALIASES[ext] ?? ext
}

/** A coloured piece of a line: its text and its colours, light and dark (`.tok`). */
export type Token = { content: string; style?: Record<string, string> }

/**
 * The lines of a text, coloured once their language is loaded: one list of tokens per line, or null
 * until then — or for a language Shiki doesn't know, where the text stays plain.
 */
export function useTokens(code: string, lang: string): Token[][] | null {
  const [tokens, setTokens] = useState<Token[][] | null>(null)
  const language = ALIASES[lang] ?? lang
  useEffect(() => {
    let alive = true
    setTokens(null)
    if (!language || !code) return
    void highlighterFor(language)
      .then((h) => {
        if (!alive || !h) return
        const r = h.codeToTokens(code, { lang: language, themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false })
        setTokens(r.tokens.map((line) => line.map((x) => ({ content: x.content, style: x.htmlStyle as Record<string, string> | undefined }))))
      })
      .catch(() => {
        /* plain is fine */
      })
    return () => {
      alive = false
    }
  }, [code, language])
  return tokens
}

/** For react-markdown: a fenced block becomes a CodeBlock; inline code stays as it is. */
export const codeComponents: Components = {
  pre: ({ node }) => {
    const el = node?.children[0] as { tagName?: string; properties?: { className?: string[] }; children?: { value?: string }[] } | undefined
    const lang = (el?.properties?.className ?? []).find((c) => c.startsWith('language-'))?.slice(9) ?? ''
    const text = (el?.children ?? []).map((c) => c.value ?? '').join('').replace(/\n$/, '')
    return <CodeBlock code={text} lang={lang} />
  },
}
