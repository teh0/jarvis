// A minimal Chrome DevTools Protocol client for Jarvis's window in development.

/** Connects to the first page of the Electron app listening on `port`. */
export async function connect(port) {
  const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
  const page = pages.find((p) => p.type === 'page' && !p.url.startsWith('devtools'))
  if (!page) throw new Error(`no Jarvis window on CDP port ${port}`)
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => ((ws.onopen = resolve), (ws.onerror = reject)))
  let next = 0
  const pending = new Map()
  ws.onmessage = (m) => {
    const r = JSON.parse(m.data)
    if (pending.has(r.id)) pending.get(r.id)(r), pending.delete(r.id)
  }
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++next
      pending.set(id, (r) => (r.error ? reject(new Error(`${method}: ${r.error.message}`)) : resolve(r.result)))
      ws.send(JSON.stringify({ id, method, params }))
    })
  /** Evaluates an expression in the page (promises awaited) and returns its value. */
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result?.value
  }
  return { send, evaluate, close: () => ws.close() }
}
