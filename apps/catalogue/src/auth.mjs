/**
 * Who calls: the GitHub token Jarvis already has (`gh auth token`), sent as a bearer. The caller is let in when
 * GitHub says they belong to the studio's organisation; the answer is kept ten minutes per token, hashed.
 */
import { createHash } from 'node:crypto'

const ORG = process.env.GITHUB_ORG || 'Les-Ignobles'
const TTL = 10 * 60 * 1000
const known = new Map()

const github = (path, token) =>
  fetch(`https://api.github.com${path}`, {
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'jarvis-catalogue' },
  })

/** The caller's GitHub login, or null when the token is missing, invalid or not a member of the organisation. */
export async function loginOf(request) {
  const token = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1]
  if (!token) return null
  const key = createHash('sha256').update(token).digest('hex')
  const hit = known.get(key)
  if (hit && hit.until > Date.now()) return hit.login
  const user = await github('/user', token)
  if (!user.ok) return null
  const { login } = await user.json()
  // 204 when the token's owner is a member, public or private, as seen by a member.
  const member = await github(`/orgs/${ORG}/members/${encodeURIComponent(login)}`, token)
  const result = member.status === 204 ? login : null
  known.set(key, { login: result, until: Date.now() + TTL })
  return result
}
