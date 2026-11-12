---
name: mcp-install
description: Use when the person asks to install, add or connect an MCP server — by a service's name (« installe le MCP OVH ») or a documentation or repo link — or when one already installed doesn't work.
metadata:
  kind: step
---

# Install an MCP server

The deliverable: a server installed from its vendor's own instructions, tried, and the person told in two lines
what it gives them or the one thing left for them to do. Jarvis's tools do the writing, the trying and the asking:
`mcp_list`, `mcp_add`, `mcp_check`, `secret_request`, `mcp_login`. Never edit `.mcp.json` or Jarvis's list by hand.

## 1. Find the vendor's own server

The first search result is often a stranger's package. Read the vendor's own pages first: its docs or site
(search « <vendor> MCP server » on its domain), its official repo, or the link the person gave, read whole. Take,
in this order: the vendor's remote server (http), then the vendor's own package by its documented command, then
`sse` only if that's all it offers. The same server takes a browser sign-in or a token: the token — sessions
run unattended. A community server only when the vendor has none: say so, with its repo
link, and ask before installing it — their credentials would go to a third party. Done when you hold the
vendor's page that gives the address or command, how it signs in (browser, token, nothing), and where a token is
created.

## 2. Choose the scope

The person said it (« ce projet », « tous mes projets »): take it. Unsaid, choose without asking — `global` for an
account they use everywhere (a host, a mailbox), `project` for what serves this project only — and say it in your
answer, so a word changes it. Never ask what the docs answer either: a region, take the one that matches the
person and say it. Done when the scope is chosen and you can say why.

## 3. Install it

`mcp_list` first: already there, say so. Then `mcp_add` with the configuration exactly as the vendor's page gives
it. A server that signs in by the browser takes no header and no token: never swap its sign-in for an API key. A
token is a `${VAR}`, asked with `secret_request` in the server's scope (`project` or `global`), right away — whether
the person seems there or not: its card waits for them. Its `why` says what it unlocks and where to create it, with
the exact link (« Crée une clé sur https://resend.com/api-keys, accès complet »). Done when `mcp_add` answered and
every variable it reads was asked for.

## 4. Read the result

| Status | What you do |
|---|---|
| `ok` | name its tools in one plain sentence; `live: applied`: call one read-only tool to prove it |
| `missing_token` | each `missing` asked with `secret_request`; once given, `mcp_check` once |
| `needs_login` | `mcp_login` on it, right away — whether the person seems there or not: its card waits for them. `connected`: as `ok`, from its `tools`; `cancelled`: the sign-in is theirs, from the server's « Se connecter » in Jarvis; `failed`: its `message`, said |
| `refused` | the token is wrong or expired: ask for it once more |
| `unreachable`, `failed` | read `message`, fix one thing against the docs (address, package, argument), `mcp_check`; still failing, report it |

Never claim it works, or name tools, beyond what a result gave. Done when the status is `ok`, or what's left is
the person's and named.

## Handing back

In the person's language, two to four lines: what's installed and where (this project or all), what it gives or
what's missing, the one gesture left for them.

```
OVHcloud est installé pour tous tes projets (son serveur officiel, région EU).
Il reste à te connecter à ton compte OVHcloud : « Se connecter » sur sa ligne, dans l'onglet MCP du projet.
```
