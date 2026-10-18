import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), 'public')
const port = Number(process.env.PORT ?? 4321)

createServer(async (req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url
  try {
    const body = await readFile(join(root, path))
    res.writeHead(200, { 'content-type': path.endsWith('.js') ? 'text/javascript' : 'text/html' })
    res.end(body)
  } catch {
    res.writeHead(404).end('not found')
  }
}).listen(port, () => console.log(`brew on http://localhost:${port}`))
