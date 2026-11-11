// A tiny MCP server over stdio, for main/mcpProbe.test.ts. `--mode`: `ok` answers, `silent` never does, `refuse` exits
// saying its token is invalid, `child` answers and leaves a grandchild running (as `npx` does), its pid in FAKE_PID_FILE.
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const mode = process.argv[process.argv.indexOf('--mode') + 1] ?? 'ok'
if (mode === 'refuse') {
  process.stderr.write('Error: invalid API key\n')
  process.exit(1)
}
if (mode === 'child') {
  const c = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
  writeFileSync(process.env.FAKE_PID_FILE, String(c.pid))
}
const say = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n')
process.stdout.write('a log line, not JSON\n')
createInterface({ input: process.stdin }).on('line', (line) => {
  if (mode === 'silent') return
  const m = JSON.parse(line)
  if (m.method === 'initialize') say({ id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'fake', version: '1' } } })
  if (m.method === 'tools/list')
    say({ id: m.id, result: { tools: [{ name: 'list_domains', description: `Lists the domains of ${process.env.FAKE_ACCOUNT}. Paginated.` }, { name: 'get_dns' }] } })
})
