import { useEffect, useState } from 'react'
import type { Components } from 'react-markdown'
import type { HighlighterCore } from 'shiki/core'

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
  if (html) return <div className="code-shiki not-prose" dangerouslySetInnerHTML={{ __html: html }} />
  return (
    <pre className="code-shiki not-prose">
      <code>{code}</code>
    </pre>
  )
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
