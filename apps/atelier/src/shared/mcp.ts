/**
 * A project's MCP servers, as they live in its repo's `.mcp.json` — the only
 * source of truth since 2026-10-07. A session launched by the atelier gets this
 * file and nothing else: `--strict-mcp-config` ignores all of the machine's
 * configuration.
 */
import { t } from './i18n/index.js'
import type { Stack } from './stacks.js'

export type McpServer =
  | { type: 'http' | 'sse'; url: string; headers?: Record<string, string> }
  | { type?: 'stdio'; command: string; args?: string[]; env?: Record<string, string> }

export type McpFile = { mcpServers: Record<string, McpServer> }

/** Where a server's credential comes from. Same classification as the survey. */
export type SecretKind = 'none' | 'variable' | 'inline' | 'argv'

/**
 * The catalogue. It provides a logo, a starting point, and what a project's
 * MCP tab proposes for a stack. A server missing from here can still be added,
 * it just won't have a brand.
 *
 * Every template that carries `stacks` or `dependencies` is copied from the
 * service's official documentation (the `docs` link, checked 2026-10-11) —
 * never invented. Where the docs offer both a browser sign-in and a token, the
 * token wins: the atelier's sessions run unattended. A token is always a
 * `${VAR}`, never a value.
 */
export type Catalogue = {
  id: string
  name: string
  /** the simple-icons key, for the logo */
  icon: string
  tint: string
  /** what it lets a session do, in one line */
  about: string
  /** what gets written to the file; `${VAR}`s are never values */
  template: McpServer
  /** the variables the session will need to find in its environment */
  vars: string[]
  /** what to know before adding it */
  note?: string
  /** the official page the template comes from */
  docs?: string
  /** proposed when the project has one of these stacks */
  stacks?: Stack[]
  /** …or depends on one of these packages (package.json, pubspec.yaml) */
  dependencies?: string[]
  /** how to recognize it under another name: a piece of its URL or command line */
  signatures?: string[]
  /**
   * Each variable as the person meets it: a name in words, the page where it's made, and whether
   * Jarvis can read it in the repo itself. Without one, the variable's own name shows.
   */
  fields?: Record<string, Field>
}

/** One value a server needs, told the way its service calls it. */
export type Field = { label: string; link?: string; detect?: 'supabase-ref' }

/** How a variable is shown, from whichever catalogue entry declares it. */
export const fieldOf = (name: string): Field | undefined => CATALOGUE.find((c) => c.fields?.[name])?.fields?.[name]

/** The stacks that have screens: a Figma design is worth reading for them. */
const WITH_SCREENS: Stack[] = ['Flutter', 'Next.js', 'Nuxt', 'Expo', 'React Native', 'iOS', 'Android']

export const CATALOGUE: Catalogue[] = [
  {
    // https://supabase.com/docs/guides/getting-started/mcp — "Personal
    // Access Token" form, scoped to one project by `project_ref`.
    id: 'supabase',
    name: 'Supabase',
    icon: 'siSupabase',
    tint: '#3FCF8E',
    about: t('mcp.about.supabase'),
    template: {
      type: 'http',
      url: 'https://mcp.supabase.com/mcp?project_ref=${SUPABASE_PROJECT_REF}',
      headers: { Authorization: 'Bearer ${SUPABASE_ACCESS_TOKEN}' },
    },
    vars: ['SUPABASE_PROJECT_REF', 'SUPABASE_ACCESS_TOKEN'],
    fields: {
      SUPABASE_PROJECT_REF: { label: t('mcp.fields.supabaseRef'), detect: 'supabase-ref' },
      SUPABASE_ACCESS_TOKEN: { label: t('mcp.fields.supabaseToken'), link: 'https://supabase.com/dashboard/account/tokens' },
    },
    note: t('mcp.notes.supabase'),
    docs: 'https://supabase.com/docs/guides/getting-started/mcp',
    stacks: ['Supabase'],
    dependencies: ['@supabase/supabase-js', 'supabase_flutter'],
    signatures: ['mcp.supabase.com', 'mcp-server-supabase'],
  },
  {
    // https://firebase.google.com/docs/ai-assistance/mcp-server — uses the
    // Firebase CLI's credentials (`firebase login`), no token.
    id: 'firebase',
    name: 'Firebase',
    icon: 'siFirebase',
    tint: '#DD2C00',
    about: t('mcp.about.firebase'),
    template: { command: 'npx', args: ['-y', 'firebase-tools@latest', 'mcp'] },
    vars: [],
    note: t('mcp.notes.firebase'),
    docs: 'https://firebase.google.com/docs/ai-assistance/mcp-server',
    stacks: ['Firebase'],
    dependencies: ['firebase', 'firebase-admin', 'firebase_core'],
    signatures: ['firebase-tools'],
  },
  {
    // https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/
    // — the remote server, signed in through Figma's OAuth (no token form).
    id: 'figma',
    name: 'Figma',
    icon: 'siFigma',
    tint: '#F24E1E',
    about: t('mcp.about.figma'),
    template: { type: 'http', url: 'https://mcp.figma.com/mcp' },
    vars: [],
    note: t('mcp.notes.figma'),
    docs: 'https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/',
    stacks: WITH_SCREENS,
    signatures: ['mcp.figma.com', 'figma-developer-mcp'],
  },
  {
    // https://posthog.com/docs/model-context-protocol/faq — a personal API key
    // ("MCP Server" preset) in the Authorization header; the region follows
    // the account.
    id: 'posthog',
    name: 'PostHog',
    icon: 'siPosthog',
    tint: '#000000',
    about: t('mcp.about.posthog'),
    template: {
      type: 'http',
      url: 'https://mcp.posthog.com/mcp',
      headers: { Authorization: 'Bearer ${POSTHOG_PERSONAL_API_KEY}' },
    },
    vars: ['POSTHOG_PERSONAL_API_KEY'],
    fields: {
      POSTHOG_PERSONAL_API_KEY: { label: t('mcp.fields.posthogKey'), link: 'https://app.posthog.com/settings/user-api-keys' },
    },
    note: t('mcp.notes.posthog'),
    docs: 'https://posthog.com/docs/model-context-protocol/faq',
    dependencies: ['posthog-js', 'posthog-node', 'posthog-react-native', 'posthog_flutter'],
    signatures: ['mcp.posthog.com'],
  },
  {
    // https://github.com/dart-lang/ai/tree/main/pkgs/dart_mcp_server, linked
    // from https://docs.flutter.dev/ai/mcp-server — Dart 3.9 or later.
    id: 'dart',
    name: 'Dart et Flutter',
    icon: 'siDart',
    tint: '#0175C2',
    about: t('mcp.about.dart'),
    template: { command: 'dart', args: ['mcp-server'] },
    vars: [],
    note: t('mcp.notes.dart'),
    docs: 'https://docs.flutter.dev/ai/mcp-server',
    stacks: ['Flutter'],
    signatures: ['dart mcp-server'],
  },
  {
    // https://nextjs.org/docs/app/guides/mcp — the `.mcp.json` given there;
    // Next.js 16 or later, it talks to the running dev server.
    id: 'next-devtools',
    name: 'Next.js',
    icon: 'siNextdotjs',
    tint: '#000000',
    about: t('mcp.about.nextDevtools'),
    template: { command: 'npx', args: ['-y', 'next-devtools-mcp@latest'] },
    vars: [],
    note: t('mcp.notes.nextDevtools'),
    docs: 'https://nextjs.org/docs/app/guides/mcp',
    stacks: ['Next.js'],
    signatures: ['next-devtools-mcp'],
  },
  {
    // https://docs.expo.dev/eas/ai/mcp/ — the remote server, signed in with
    // the Expo account (OAuth, no token form).
    id: 'expo',
    name: 'Expo',
    icon: 'siExpo',
    tint: '#1C2024',
    about: t('mcp.about.expo'),
    template: { type: 'http', url: 'https://mcp.expo.dev/mcp' },
    vars: [],
    note: t('mcp.notes.expo'),
    docs: 'https://docs.expo.dev/eas/ai/mcp/',
    stacks: ['Expo'],
    signatures: ['mcp.expo.dev'],
  },
  // Not proposed for a stack: only offered by "Add a server…".
  {
    id: 'stripe',
    name: 'Stripe',
    icon: 'siStripe',
    tint: '#635BFF',
    about: t('mcp.about.stripe'),
    template: {
      command: 'npx',
      args: ['-y', '@stripe/mcp', '--tools=all'],
      env: { STRIPE_SECRET_KEY: '${STRIPE_SECRET_KEY}' },
    },
    vars: ['STRIPE_SECRET_KEY'],
    fields: {
      STRIPE_SECRET_KEY: { label: t('mcp.fields.stripeKey'), link: 'https://dashboard.stripe.com/apikeys' },
    },
  },
  {
    id: 'context7',
    name: 'Context7',
    icon: 'siReadthedocs',
    tint: '#8CA1AF',
    about: t('mcp.about.context7'),
    template: { type: 'http', url: 'https://mcp.context7.com/mcp' },
    vars: [],
    note: t('mcp.notes.context7'),
  },
  {
    id: 'playwright',
    name: 'Playwright',
    icon: 'siPlaywright',
    tint: '#2EAD33',
    about: t('mcp.about.playwright'),
    template: { command: 'npx', args: ['-y', '@playwright/mcp@latest'] },
    vars: [],
  },
  {
    id: 'sentry',
    name: 'Sentry',
    icon: 'siSentry',
    tint: '#362D59',
    about: t('mcp.about.sentry'),
    template: { type: 'http', url: 'https://mcp.sentry.dev/mcp' },
    vars: [],
  },
  {
    id: 'linear',
    name: 'Linear',
    icon: 'siLinear',
    tint: '#5E6AD2',
    about: t('mcp.about.linear'),
    template: { type: 'http', url: 'https://mcp.linear.app/mcp' },
    vars: [],
  },
]

export const catalogueOf = (name: string): Catalogue | null =>
  CATALOGUE.find((c) => c.id === name.toLowerCase() || name.toLowerCase().includes(c.id)) ?? null

/** What a server launches or calls, as one line: what a signature is looked for in. */
const lineOf = (s: McpServer): string => ('url' in s ? s.url : `${s.command} ${(s.args ?? []).join(' ')}`)

/** The name the catalogue's server has in the file, under its own or another; null when it isn't there. */
export const presentAs = (c: Catalogue, servers: Record<string, McpServer>): string | null =>
  Object.entries(servers).find(
    ([name, s]) => catalogueOf(name)?.id === c.id || (c.signatures ?? []).some((sig) => lineOf(s).includes(sig)),
  )?.[0] ?? null

export const isPresent = (c: Catalogue, servers: Record<string, McpServer>): boolean => presentAs(c, servers) !== null

/** What the proposals are made from, read on disk by the main process. */
export type McpContext = {
  /** the stacks of the project's sub-projects */
  stacks: string[]
  /** the packages they depend on */
  dependencies: string[]
  /** `.mcp.json` is tracked by git: a secret written there is in its history */
  committed: boolean | null
}

/** A server proposed for a project, and the stack or the package that made it. */
export type Proposal = { entry: Catalogue; because: string }

/**
 * What to propose for a project: the catalogue's servers for its stacks or
 * its dependencies, in the catalogue's order, minus those already there.
 */
export function proposalsFor(
  project: { stacks: string[]; dependencies: string[] },
  servers: Record<string, McpServer>,
): Proposal[] {
  const out: Proposal[] = []
  for (const entry of CATALOGUE) {
    const because =
      project.stacks.find((s) => (entry.stacks as string[] | undefined)?.includes(s)) ??
      project.dependencies.find((d) => entry.dependencies?.includes(d))
    if (because && !isPresent(entry, servers)) out.push({ entry, because })
  }
  return out
}

// ── Secrets ────────────────────────────────────────────────────────────────

/** A known token format, or a JWT. Never part of a longer word. */
const TOKEN =
  /(?<![A-Za-z0-9])(?:sbp_|figd_|sk-|sk_live_|sk_test_|rk_live_|ghp_|gho_|github_pat_|phx_|pat_|eyJ)[A-Za-z0-9._-]{8,}/g
const HAS_TOKEN = new RegExp(TOKEN.source)
const BEARER = /\bBearer\s+(?!\$\{)([A-Za-z0-9._~+/=-]{16,})/
const SECRET_NAME = /(key|token|secret|password)/i
const FLAG = /^(--?([\w-]*(?:key|token|secret|password)[\w-]*)=)(?!\$\{)(.{8,})$/i
const QUERY = /([?&][\w-]*(?:key|token|secret)=)([^&$][^&]{7,})/i

/** Where a secret sits in a string: the plain value, and what to call its variable. */
type Spot = { value: string; hint: 'flag' | 'named' | 'any'; name?: string }

/** The plain secrets of one string of a server. `key` is its env or header name. */
function spotsIn(text: string, where: 'url' | 'header' | 'arg' | 'env', key?: string): Spot[] {
  if (text.includes('${') && !HAS_TOKEN.test(text.replace(/\$\{[^}]+\}/g, ''))) return []
  if (where === 'arg') {
    const f = FLAG.exec(text)
    if (f) return [{ value: f[3], hint: 'flag', name: f[2] }]
  }
  const found: Spot[] = [...text.matchAll(TOKEN)].map((m) =>
    where === 'env' ? { value: m[0], hint: 'named' as const, name: key } : { value: m[0], hint: 'any' as const },
  )
  if (found.length) return found
  if (where === 'url') {
    const q = QUERY.exec(text)
    if (q) return [{ value: q[2], hint: 'any' }]
  }
  if (where === 'header') {
    const b = BEARER.exec(text)
    if (b) return [{ value: b[1], hint: 'any' }]
  }
  if ((where === 'env' || where === 'header') && key && SECRET_NAME.test(key)) {
    const v = text.replace(/^Bearer\s+/, '')
    if (v.length >= 8 && !/^(\/|~|https?:)/.test(v) && !v.includes('${'))
      return [{ value: v, hint: where === 'env' ? 'named' : 'any', name: key }]
  }
  return []
}

/** Every string of a server that can hold a secret, with where it is. */
function stringsOf(s: McpServer): { text: string; where: 'url' | 'header' | 'arg' | 'env'; key?: string }[] {
  if ('url' in s)
    return [
      { text: s.url, where: 'url' },
      ...Object.entries(s.headers ?? {}).map(([key, text]) => ({ text, where: 'header' as const, key })),
    ]
  return [
    ...(s.args ?? []).map((text) => ({ text, where: 'arg' as const })),
    ...Object.entries(s.env ?? {}).map(([key, text]) => ({ text, where: 'env' as const, key })),
  ]
}

/**
 * Where a server's secret is written. What is in plain text is what leaks.
 * Takes anything: the survey reads `~/.claude.json` as it comes.
 */
export function secretKind(conf: unknown): SecretKind {
  const s = (conf ?? {}) as McpServer
  const strings = typeof s === 'object' ? stringsOf(s) : []
  const spots = strings.map((x) => ({ x, spots: spotsIn(String(x.text ?? ''), x.where, x.key) }))
  if (spots.some(({ x, spots }) => x.where === 'arg' && spots.some((p) => p.hint === 'flag'))) return 'argv'
  if (spots.some(({ spots }) => spots.length > 0)) return 'inline'
  return JSON.stringify(conf ?? {}).includes('${') ? 'variable' : 'none'
}

/** A variable name made from a server's name: `my-api` → `MY_API`. */
const slug = (name: string): string => name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '')

/**
 * "Move to a variable": the same server, each plain secret replaced by a
 * `${VAR}`, and the variables to set. The value itself is dropped — it is
 * never shown nor kept: the person sets it in their environment.
 */
export function toVariables(name: string, server: McpServer): { server: McpServer; vars: string[] } {
  const known = (catalogueOf(name)?.vars ?? []).filter((v) => SECRET_NAME.test(v))
  const byValue = new Map<string, string>()
  const used = new Set(varsOf(server))
  const fresh = (wanted: string): string => {
    let v = wanted
    for (let i = 2; used.has(v); i += 1) v = `${wanted}_${i}`
    used.add(v)
    return v
  }
  const nameOf = (spot: Spot): string => {
    const had = byValue.get(spot.value)
    if (had) return had
    let wanted: string
    if (spot.hint === 'named' && spot.name && /^[A-Z_][A-Z0-9_]*$/.test(spot.name)) wanted = spot.name
    else if (known.length && !used.has(known[0])) wanted = known.shift()!
    else if (spot.hint === 'flag' && spot.name) wanted = `${slug(name)}_${slug(spot.name)}`
    else wanted = `${slug(name)}_TOKEN`
    const v = fresh(wanted)
    byValue.set(spot.value, v)
    return v
  }
  const rewrite = (text: string, where: 'url' | 'header' | 'arg' | 'env', key?: string): string => {
    let out = text
    for (const spot of spotsIn(text, where, key)) out = out.split(spot.value).join(`\${${nameOf(spot)}}`)
    return out
  }
  const map = (r: Record<string, string> | undefined, where: 'header' | 'env'): Record<string, string> | undefined =>
    r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, rewrite(v, where, k)]))

  const next: McpServer =
    'url' in server
      ? { ...server, url: rewrite(server.url, 'url'), ...(server.headers ? { headers: map(server.headers, 'header') } : {}) }
      : {
          ...server,
          ...(server.args ? { args: server.args.map((a) => rewrite(a, 'arg')) } : {}),
          ...(server.env ? { env: map(server.env, 'env') } : {}),
        }
  return { server: next, vars: [...new Set(byValue.values())] }
}

/** The variables this server expects from its environment. */
export const varsOf = (s: McpServer): string[] => [
  ...new Set([...JSON.stringify(s).matchAll(/\$\{([A-Z0-9_]+)\}/g)].map((m) => m[1])),
]
