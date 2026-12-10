/** A device a capture can be taken of, from the box (main/deviceShots.ts): the real iPhone, a simulator on, an Android one. */
export type ShotDevice = { id: string; kind: 'iphone' | 'simulator' | 'android'; name: string }

/** What `xcrun simctl list devices booted -j` says, as far as it is read. */
type SimList = { devices?: Record<string, { udid?: string; name?: string; state?: string }[]> }

/** The simulators on, from `simctl`'s JSON. */
export function bootedSimulators(json: string): ShotDevice[] {
  try {
    const list = JSON.parse(json) as SimList
    return Object.values(list.devices ?? {})
      .flat()
      .filter((d) => d.state === 'Booted' && d.udid)
      .map((d) => ({ id: d.udid!, kind: 'simulator' as const, name: d.name ?? d.udid! }))
  } catch {
    return []
  }
}

/** The Android devices and emulators ready, from `adb devices -l`: their serial, their model when it says it. */
export function androidDevices(out: string): ShotDevice[] {
  return out
    .split('\n')
    .slice(1)
    .map((l) => /^(\S+)\s+device\b(.*)$/.exec(l.trim()))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => ({ id: m[1], kind: 'android' as const, name: (/model:(\S+)/.exec(m[2])?.[1] ?? m[1]).replace(/_/g, ' ') }))
}
