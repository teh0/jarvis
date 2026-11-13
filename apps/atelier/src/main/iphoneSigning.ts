/**
 * The rules main/iphone.ts follows to put WebDriverAgent on the person's iPhone, apart from the commands that run
 * them: which iPhone, which provisioning profile and certificate sign it, in what order, and what xcodebuild's log
 * says. No Xcode account is needed: the Mac's own profiles and certificates sign it by hand.
 */

/** The bundle id WDA's runner is built with: ours, so a wildcard profile of the person's team covers it. */
export const RUNNER_ID = 'com.lesignobles.jarvis.WebDriverAgentRunner.xctrunner'

export type Phone = { udid: string; name: string; model: string; os: string }

type DeviceList = {
  result?: {
    devices?: {
      connectionProperties?: { pairingState?: string; tunnelState?: string; transportType?: string }
      deviceProperties?: { name?: string; developerModeStatus?: string; osVersionNumber?: string; bootState?: string }
      hardwareProperties?: { udid?: string; deviceType?: string; marketingName?: string; reality?: string }
    }[]
  }
}

/**
 * The iPhone to drive, from `xcrun devicectl list devices --json-output`: a real one, paired, in developer mode and
 * reachable now — over the Wi-Fi or a cable (its tunnel comes up when xcodebuild uses it); a reason when none is.
 */
export function pickPhone(list: DeviceList): Phone | { reason: string } {
  const phones = (list.result?.devices ?? []).filter((d) => d.hardwareProperties?.deviceType === 'iPhone' && d.hardwareProperties.reality === 'physical')
  if (!phones.length) return { reason: 'no-phone' }
  const paired = phones.filter((d) => d.connectionProperties?.pairingState === 'paired')
  if (!paired.length) return { reason: 'not-paired' }
  const reachable = paired.filter((d) => d.connectionProperties?.tunnelState === 'connected' || !!d.connectionProperties?.transportType)
  if (!reachable.length) return { reason: 'unreachable' }
  const d = reachable.find((x) => x.deviceProperties?.developerModeStatus === 'enabled')
  if (!d) return { reason: 'developer-mode' }
  return { udid: d.hardwareProperties?.udid ?? '', name: d.deviceProperties?.name ?? '', model: d.hardwareProperties?.marketingName ?? '', os: d.deviceProperties?.osVersionNumber ?? '' }
}

/** The SHA-1 of each valid code-signing identity, from `security find-identity -v -p codesigning`. */
export function parseIdentities(text: string): string[] {
  return [...text.matchAll(/^\s*\d+\)\s+([0-9A-F]{40})\s/gm)].map((m) => m[1])
}

/** A provisioning profile as main/iphone.ts reads it: its certificates by their SHA-1. */
export type Profile = {
  file: string
  uuid: string
  team: string
  appId: string
  expires: string
  devices: string[]
  allDevices: boolean
  certificates: string[]
  entitlements: Record<string, unknown>
}

/**
 * The profile and identity that sign the runner: a wildcard profile (`TEAM.*`) still valid, listing this iPhone,
 * whose certificate the keychain holds; the one expiring last.
 */
export function pickProfile(profiles: Profile[], identities: string[], udid: string, now: Date): { profile: Profile; identity: string } | null {
  const held = new Set(identities.map((i) => i.toUpperCase()))
  const fits = profiles
    .filter((p) => p.appId === `${p.team}.*` && new Date(p.expires) > now && (p.allDevices || p.devices.includes(udid)))
    .map((p) => ({ profile: p, identity: p.certificates.map((c) => c.toUpperCase()).find((c) => held.has(c)) ?? '' }))
    .filter((x) => x.identity)
    .sort((a, b) => b.profile.expires.localeCompare(a.profile.expires))
  return fits[0] ?? null
}

/** The runner's entitlements: the profile's, for its own bundle id, without the keychain groups it doesn't use. */
export function entitlementsFor(profile: Profile, bundleId = RUNNER_ID): Record<string, unknown> {
  const out: Record<string, unknown> = { ...profile.entitlements, 'application-identifier': `${profile.team}.${bundleId}` }
  delete out['keychain-access-groups']
  return out
}

/**
 * The codesign calls, in order: every framework and library inside the app, the deepest first, then the test bundle,
 * then the app with its entitlements. `nested` are paths relative to the app.
 */
export function signingPlan(app: string, nested: string[], identity: string, entitlements: string): string[][] {
  const base = ['-f', '-s', identity, '--timestamp=none', '--generate-entitlement-der']
  const depth = (p: string): number => p.split('/').length
  const libs = nested.filter((p) => /\.(framework|dylib)$/.test(p)).sort((a, b) => depth(b) - depth(a) || a.localeCompare(b))
  const tests = nested.filter((p) => /\.xctest$/.test(p))
  return [...libs, ...tests].map((p) => [...base, `${app}/${p}`]).concat([[...base, '--entitlements', entitlements, app]])
}

/** The address WDA prints once it serves, from xcodebuild's log. */
export function serverUrlIn(log: string): string {
  return /ServerURLHere->(http:\/\/[^<\s]+)<-ServerURLHere/.exec(log)?.[1] ?? ''
}

/** Why xcodebuild waits or fails, from its log: the iPhone locked, its developer trust missing, or a plain failure. */
export function trouble(log: string): '' | 'locked' | 'untrusted' | 'failed' {
  if (/device is locked|Unlock .* to Continue/i.test(log)) return 'locked'
  if (/not been explicitly trusted|Untrusted Developer|invalid code signature|profile has not been explicitly trusted/i.test(log)) return 'untrusted'
  if (/\*\* TEST EXECUTE FAILED \*\*|Testing failed:|xcodebuild: error/i.test(log)) return 'failed'
  return ''
}

/** The MJPEG stream WDA serves beside its API, same host. */
export function streamOf(url: string, port = 9100): string {
  try {
    const u = new URL(url)
    return `http://${u.hostname}:${port}`
  } catch {
    return ''
  }
}
