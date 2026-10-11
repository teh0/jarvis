/**
 * A project's MCP servers, as they live in its repo's `.mcp.json` — the only
 * source of truth since 2026-10-07. A session launched by the atelier gets this
 * file and nothing else: `--strict-mcp-config` ignores all of the machine's
 * configuration.
 */
export type McpServer =
  | { type: 'http' | 'sse'; url: string; headers?: Record<string, string> }
  | { type?: 'stdio'; command: string; args?: string[]; env?: Record<string, string> }

export type McpFile = { mcpServers: Record<string, McpServer> }

/** Where a server's credential comes from. Same classification as the survey. */
export type SecretKind = 'none' | 'variable' | 'inline' | 'argv'

/**
 * The catalogue. It only provides a logo and a starting point: a server missing
 * from here can still be added, it just won't have a brand. The templates are
 * taken from `.mcp.json` files already in use, not invented.
 */
export type Catalogue = {
  id: string
  name: string
  /** the simple-icons key, for the logo */
  icon: string
  tint: string
  /** what gets written to the file; `${VAR}`s are never values */
  template: McpServer
  /** the variables the session will need to find in its environment */
  vars: string[]
  /** what to know before adding it */
  note?: string
}

export const CATALOGUE: Catalogue[] = [
  {
    id: 'supabase',
    name: 'Supabase',
    icon: 'siSupabase',
    tint: '#3FCF8E',
    template: {
      type: 'http',
      url: 'https://mcp.supabase.com/mcp?project_ref=${SUPABASE_PROJECT_REF}',
      headers: { Authorization: 'Bearer ${SUPABASE_ACCESS_TOKEN}' },
    },
    vars: ['SUPABASE_PROJECT_REF', 'SUPABASE_ACCESS_TOKEN'],
    note: "Le project_ref identifie la base : il diffère d'un projet à l'autre.",
  },
  {
    id: 'figma',
    name: 'Figma',
    icon: 'siFigma',
    tint: '#F24E1E',
    template: {
      command: 'npx',
      args: ['-y', 'figma-developer-mcp', '--stdio'],
      env: { FIGMA_API_KEY: '${FIGMA_API_KEY}' },
    },
    vars: ['FIGMA_API_KEY'],
    note: "La clé passe par l'environnement, pas par un argument : un argument de ligne de commande est lisible par tout process avec « ps ».",
  },
  {
    id: 'stripe',
    name: 'Stripe',
    icon: 'siStripe',
    tint: '#635BFF',
    template: {
      command: 'npx',
      args: ['-y', '@stripe/mcp', '--tools=all'],
      env: { STRIPE_SECRET_KEY: '${STRIPE_SECRET_KEY}' },
    },
    vars: ['STRIPE_SECRET_KEY'],
  },
  {
    id: 'firebase',
    name: 'Firebase',
    icon: 'siFirebase',
    tint: '#DD2C00',
    template: { command: 'npx', args: ['-y', 'firebase-tools@latest', 'experimental:mcp'] },
    vars: [],
    note: "S'appuie sur ta session « firebase login », pas sur une clé.",
  },
  {
    id: 'context7',
    name: 'Context7',
    icon: 'siReadthedocs',
    tint: '#8CA1AF',
    template: { type: 'http', url: 'https://mcp.context7.com/mcp' },
    vars: [],
    note: 'La documentation à jour des bibliothèques.',
  },
  {
    id: 'playwright',
    name: 'Playwright',
    icon: 'siPlaywright',
    tint: '#2EAD33',
    template: { command: 'npx', args: ['-y', '@playwright/mcp@latest'] },
    vars: [],
  },
  {
    id: 'sentry',
    name: 'Sentry',
    icon: 'siSentry',
    tint: '#362D59',
    template: { type: 'http', url: 'https://mcp.sentry.dev/mcp' },
    vars: [],
  },
  {
    id: 'linear',
    name: 'Linear',
    icon: 'siLinear',
    tint: '#5E6AD2',
    template: { type: 'sse', url: 'https://mcp.linear.app/sse' },
    vars: [],
  },
]

export const catalogueOf = (name: string): Catalogue | null =>
  CATALOGUE.find((c) => c.id === name.toLowerCase() || name.toLowerCase().includes(c.id)) ?? null

/** Where a server's secret is written. What is in plain text is what leaks. */
export function secretKind(s: McpServer): SecretKind {
  const raw = JSON.stringify(s)
  const inArgv = 'args' in s && (s.args ?? []).some((a) => /(key|token|secret)=.{8,}/i.test(a))
  if (inArgv && !raw.includes('${')) return 'argv'
  if (/(sbp_|ghp_|figd_|sk-|sk_live|sk_test|Bearer [A-Za-z0-9._-]{16,})/.test(raw.replace(/\$\{[^}]+\}/g, '')))
    return 'inline'
  if (raw.includes('${')) return 'variable'
  return 'none'
}

/** The variables this server expects from its environment. */
export const varsOf = (s: McpServer): string[] => [
  ...new Set([...JSON.stringify(s).matchAll(/\$\{([A-Z0-9_]+)\}/g)].map((m) => m[1])),
]
