import { execFile, spawn } from 'node:child_process'

/**
 * The devices Jarvis shows in its tool area: an iOS simulator streamed by serve-sim, an Android
 * emulator by serve-emu. Jarvis starts one when the person asks for it (the Simulateur button), keeps
 * the ones it knows about, and stops them when it quits: a stream left behind keeps a simulator busy.
 */

/** Pinned: serve-sim 0.1.47 removed `-d`, which its README still advertises. */
const IOS = 'serve-sim@0.1.47'
const ANDROID = 'serve-emu'

export type Started = { ok: true; url: string; device: string } | { ok: false; reason: string }

/** The address and the device a helper announces, as JSON on its last meaningful line. */
export function announced(out: string): { url: string; device: string } | null {
  for (const l of out.split('\n').reverse()) {
    const line = l.trim()
    if (!line.startsWith('{')) continue
    try {
      const x = JSON.parse(line) as { url?: string; device?: string }
      if (x.url) return { url: x.url, device: x.device ?? '' }
    } catch {
      /* a line that starts with a brace without being JSON */
    }
  }
  return null
}

const known = new Set<string>()

/** A device a session started (its `device` tool): stopped with the others when Jarvis quits. */
export function remember(device: string): void {
  if (device) known.add(device)
}

export function startDevice(platform: 'ios' | 'android', name = ''): Promise<Started> {
  const args = platform === 'android' ? ['-y', ANDROID, '-d'] : ['-y', IOS, '--detach', '-q']
  return new Promise((resolve) => {
    execFile('npx', [...args, ...(name ? [name] : [])], { encoding: 'utf8', timeout: 180000 }, (err, stdout, stderr) => {
      const a = announced(String(stdout ?? ''))
      if (a) {
        if (platform === 'ios') remember(a.device)
        return resolve({ ok: true, ...a })
      }
      resolve({ ok: false, reason: String(stderr || err?.message || stdout || '').trim().slice(0, 400) })
    })
  })
}

/** On quit: the iOS streams Jarvis knows stop, each by its device, detached so they outlive it. */
export function stopDevices(): void {
  for (const d of known) spawn('npx', ['-y', IOS, '--kill', d], { detached: true, stdio: 'ignore' }).unref()
  known.clear()
}
