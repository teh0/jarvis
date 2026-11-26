import type { McpTool } from './mcpHealth'

/** A sign-in to an MCP server's end (main/mcpLogin.ts), as the session and the screens get it. */
export type LoginResult = { status: 'connected' | 'cancelled' | 'failed'; tools: McpTool[]; message: string }

/** A session waiting on a sign-in (`mcp_login`, main/mcpSignIn.ts): its card in its conversation. */
export type LoginAsk = { id: number; project: string; folder: string; session: string; name: string; label: string; created_at: string; /** its sign-in under way */ connecting?: boolean }
