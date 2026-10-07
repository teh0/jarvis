/**
 * Les serveurs MCP d'un projet, tels qu'ils vivent dans le `.mcp.json` de son
 * dépôt — la seule source de confiance depuis le 2026-10-07. Une session lancée
 * par l'atelier reçoit ce fichier et rien d'autre : `--strict-mcp-config`
 * ignore toute la configuration de la machine.
 */
export type McpServer =
  | { type: 'http' | 'sse'; url: string; headers?: Record<string, string> }
  | { type?: 'stdio'; command: string; args?: string[]; env?: Record<string, string> }

export type McpFile = { mcpServers: Record<string, McpServer> }

/** D'où vient l'identifiant d'un serveur. Le classement est le même qu'au relevé. */
export type SecretKind = 'none' | 'variable' | 'inline' | 'argv'

/**
 * Le catalogue. Il ne sert qu'à poser un logo et un point de départ : un
 * serveur absent d'ici s'ajoute quand même, il n'aura pas de marque.
 * Les gabarits sont relevés sur les `.mcp.json` déjà en place, pas inventés.
 */
export type Catalogue = {
  id: string
  name: string
  /** la clé simple-icons, pour le logo */
  icon: string
  tint: string
  /** ce qu'on écrit dans le fichier ; les `${VAR}` ne sont jamais des valeurs */
  template: McpServer
  /** les variables que la session devra trouver dans son environnement */
  vars: string[]
  /** ce qu'il faut savoir avant de l'ajouter */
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

/** Où est écrit le secret d'un serveur. Ce qui est en clair est ce qui fuit. */
export function secretKind(s: McpServer): SecretKind {
  const brut = JSON.stringify(s)
  const enArgv = 'args' in s && (s.args ?? []).some((a) => /(key|token|secret)=.{8,}/i.test(a))
  if (enArgv && !brut.includes('${')) return 'argv'
  if (/(sbp_|ghp_|figd_|sk-|sk_live|sk_test|Bearer [A-Za-z0-9._-]{16,})/.test(brut.replace(/\$\{[^}]+\}/g, '')))
    return 'inline'
  if (brut.includes('${')) return 'variable'
  return 'none'
}

/** Les variables que ce serveur attend de son environnement. */
export const varsOf = (s: McpServer): string[] => [
  ...new Set([...JSON.stringify(s).matchAll(/\$\{([A-Z0-9_]+)\}/g)].map((m) => m[1])),
]
