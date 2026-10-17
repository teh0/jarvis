import { execFile, execFileSync, spawn } from 'node:child_process'

/**
 * The devices Jarvis shows in its tool area: an iOS simulator streamed by serve-sim, an Android
 * emulator by serve-emu. Jarvis starts one when the person asks for it (the Simulateur button), keeps
 * the ones it knows about, and stops them when it quits: a stream left behind keeps a simulator busy.
 * A session's `device` tool asks Jarvis for one too (mcp/server.mjs): one place starts them all.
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

type SimList = { devices: Record<string, { udid: string; name: string; state: string; isAvailable?: boolean }[]> }

/**
 * The simulator to start when none is named: none if one already runs (serve-sim takes it), else the
 * first iPhone of the newest iOS — by its identifier, since names repeat across runtimes.
 */
export function pickSimulator(list: SimList): string {
  const runtimes = Object.entries(list.devices).filter(([k]) => /iOS/i.test(k))
  if (runtimes.some(([, l]) => l.some((d) => d.state === 'Booted'))) return ''
  const version = (k: string): number[] => (/iOS-(\d+)-(\d+)/.exec(k)?.slice(1) ?? []).map(Number)
  runtimes.sort(([a], [b]) => {
    const [x, y] = [version(a), version(b)]
    return (y[0] ?? 0) - (x[0] ?? 0) || (y[1] ?? 0) - (x[1] ?? 0)
  })
  for (const [, l] of runtimes) {
    const phone = l.find((d) => d.isAvailable !== false && /^iPhone/.test(d.name))
    if (phone) return phone.udid
  }
  return ''
}

const simulatorToStart = (): string => {
  try {
    return pickSimulator(JSON.parse(execFileSync('xcrun', ['simctl', 'list', 'devices', 'available', '-j'], { encoding: 'utf8' })) as SimList)
  } catch {
    return ''
  }
}

/** The iOS devices Jarvis streams, the person's and the sessions' alike: all go through `startDevice`. */
const known = new Set<string>()

export function startDevice(platform: 'ios' | 'android', name = ''): Promise<Started> {
  const args = platform === 'android' ? ['-y', ANDROID, '-d'] : ['-y', IOS, '--detach', '-q']
  // serve-sim streams the simulator that runs; with none, it boots the one it's given.
  const target = name || (platform === 'ios' ? simulatorToStart() : '')
  return new Promise((resolve) => {
    execFile('npx', [...args, ...(target ? [target] : [])], { encoding: 'utf8', timeout: 180000 }, (err, stdout, stderr) => {
      const a = announced(String(stdout ?? ''))
      if (a) {
        if (platform === 'ios' && a.device) known.add(a.device)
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
