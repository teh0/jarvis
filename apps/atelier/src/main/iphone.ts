import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { homedir, tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { promisify } from 'node:util'
import { WDA_SETTING, wdaClient } from '../shared/iphone.mjs'
import { entitlementsFor, parseIdentities, pickPhone, pickProfile, RUNNER_ID, serverUrlIn, signingPlan, streamOf, trouble, type Phone, type Profile } from './iphoneSigning.js'
import { startViewer, stopViewer } from './iphoneViewer.js'

/**
 * The person's real iPhone, driven by a session (its `phone_*` tools, mcp/phone.mjs) and shown live in Jarvis's tool
 * area. Jarvis builds WebDriverAgent once into its data folder, signs it with the Mac's own profile and certificate,
 * starts it on the iPhone over Wi-Fi and keeps it until it's stopped or Jarvis quits. The sessions then talk to it
 * directly (shared/iphone.mjs); its address waits for them in the settings (`WDA_SETTING`).
 */

/** WebDriverAgent, pinned: the repository moved to appium-ios and this commit is the one tried on iOS 26. */
const WDA_REPO = 'https://github.com/appium/WebDriverAgent.git'
const WDA_COMMIT = '3d6a4e03cdd673e540289c610f7e189f8ffea434'
const PROFILES = join(homedir(), 'Library/Developer/Xcode/UserData/Provisioning Profiles')

const run = promisify(execFile)
const text = async (cmd: string, args: string[], timeout = 60000): Promise<string> => (await run(cmd, args, { encoding: 'utf8', timeout, maxBuffer: 64 << 20 })).stdout

export type PhoneStarted = { ok: true; url: string; stream: string; viewer: string; phone: Phone } | { ok: false; reason: string }

let child: ChildProcess | null = null
let starting: Promise<PhoneStarted> | null = null
let current: Extract<PhoneStarted, { ok: true }> | null = null
/** Where the address is kept for the sessions (the base's settings). */
let keep: (key: string, value: string) => void = () => {}

/** Starts WDA on the iPhone (building and signing it first when needed); once started, the same answer. */
export function startIphone(folder: string, save: (key: string, value: string) => void): Promise<PhoneStarted> {
  keep = save
  starting ??= start(folder, save).finally(() => (starting = null))
  return starting
}

async function start(folder: string, save: (key: string, value: string) => void): Promise<PhoneStarted> {
  if (current && (await wdaClient(current.url, 4000).ready())) return current
  const phone = pickPhone(JSON.parse(await deviceList()))
  if ('reason' in phone) return { ok: false, reason: phone.reason }
  mkdirSync(folder, { recursive: true })
  const log = (line: string): void => appendFileSync(join(folder, 'jarvis.log'), `${new Date().toISOString()} ${line}\n`)
  try {
    const products = await build(folder, log)
    const signed = await sign(products, phone.udid, folder, log)
    if (!signed.ok) return signed
    const url = await launch(products, phone.udid, folder, log)
    if (!url.ok) return url
    const wda = wdaClient(url.url, 10000)
    for (let i = 0; i < 30 && !(await wda.ready()); i += 1) await new Promise((r) => setTimeout(r, 1000))
    // A lighter stream: half the pixels, enough for a panel, light on the Wi-Fi.
    await wda.settings({ mjpegScalingFactor: 50, mjpegServerFramerate: 12 }).catch(() => undefined)
    const stream = streamOf(url.url)
    const viewer = await startViewer(stream, url.url)
    current = { ok: true, url: url.url, stream, viewer, phone }
    save(WDA_SETTING, JSON.stringify({ url: url.url, stream, udid: phone.udid }))
    log(`started on ${phone.model} (iOS ${phone.os}) at ${url.url}`)
    return current
  } catch (e) {
    log(`failed: ${(e as Error).message}`)
    return { ok: false, reason: (e as Error).message.slice(0, 400) }
  }
}

/** Stops WDA on the iPhone: xcodebuild ends its test, the runner leaves the phone. */
export function stopIphone(save: (key: string, value: string) => void): void {
  child?.kill('SIGINT')
  child = null
  current = null
  stopViewer()
  save(WDA_SETTING, '')
}

export const deviceList = async (): Promise<string> => {
  const dir = mkdtempSync(join(tmpdir(), 'jarvis-devices-'))
  try {
    await run('xcrun', ['devicectl', 'list', 'devices', '--json-output', join(dir, 'out.json')], { timeout: 30000 })
    return readFileSync(join(dir, 'out.json'), 'utf8')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** WDA's test products, built once per commit and Xcode version; the run's .xctestrun file and the runner app. */
async function build(folder: string, log: (l: string) => void): Promise<{ xctestrun: string; app: string }> {
  const src = join(folder, 'wda-src')
  const out = join(folder, 'wda-build')
  const stamp = join(folder, 'built.json')
  const xcode = (await text('xcodebuild', ['-version'])).replace(/\s+/g, ' ').trim()
  const want = JSON.stringify({ commit: WDA_COMMIT, xcode })
  const found = (): { xctestrun: string; app: string } | null => {
    const products = join(out, 'Build/Products')
    const xctestrun = existsSync(products) ? readdirSync(products).find((f) => f.endsWith('.xctestrun')) : undefined
    const app = join(products, 'Debug-iphoneos/WebDriverAgentRunner-Runner.app')
    return xctestrun && existsSync(app) ? { xctestrun: join(products, xctestrun), app } : null
  }
  const ready = found()
  if (ready && existsSync(stamp) && readFileSync(stamp, 'utf8') === want) return ready
  if ((await text('git', ['-C', src, 'rev-parse', 'HEAD']).catch(() => '')).trim() !== WDA_COMMIT) {
    log(`fetching WebDriverAgent ${WDA_COMMIT.slice(0, 7)}`)
    rmSync(src, { recursive: true, force: true })
    mkdirSync(src, { recursive: true })
    await text('git', ['-C', src, 'init', '-q'])
    await text('git', ['-C', src, 'fetch', '-q', '--depth', '1', WDA_REPO, WDA_COMMIT], 300000)
    await text('git', ['-C', src, 'checkout', '-q', 'FETCH_HEAD'])
  }
  log(`building WebDriverAgent with ${xcode}`)
  rmSync(out, { recursive: true, force: true })
  // The device's family only: no destination needed, no signing (done by hand next).
  await run(
    'xcodebuild',
    ['build-for-testing', '-project', join(src, 'WebDriverAgent.xcodeproj'), '-scheme', 'WebDriverAgentRunner', '-destination', 'generic/platform=iOS', '-derivedDataPath', out, 'CODE_SIGNING_ALLOWED=NO', `PRODUCT_BUNDLE_IDENTIFIER=${RUNNER_ID.replace(/\.xctrunner$/, '')}`],
    { timeout: 1200000, maxBuffer: 256 << 20 },
  )
  const built = found()
  if (!built) throw new Error('WebDriverAgent built without its test products')
  writeFileSync(stamp, want)
  rmSync(join(folder, 'signed.json'), { force: true })
  return built
}

/** A provisioning profile's fields, read with the Mac's own tools (`security`, `plutil`). */
async function readProfile(file: string, dir: string): Promise<Profile | null> {
  const plist = join(dir, `${createHash('sha1').update(file).digest('hex')}.plist`)
  try {
    await run('security', ['cms', '-D', '-i', file, '-o', plist])
    const key = (k: string, as = 'raw'): Promise<string> => text('plutil', ['-extract', k, as, '-o', '-', plist]).then((s) => s.trim()).catch(() => '')
    const count = Number(await key('DeveloperCertificates')) || 0
    const certificates: string[] = []
    for (let i = 0; i < count; i += 1) certificates.push(createHash('sha1').update(Buffer.from(await key(`DeveloperCertificates.${i}`), 'base64')).digest('hex').toUpperCase())
    return {
      file,
      uuid: await key('UUID'),
      team: await key('TeamIdentifier.0'),
      appId: await key('Entitlements.application-identifier'),
      expires: await key('ExpirationDate'),
      devices: JSON.parse((await key('ProvisionedDevices', 'json')) || '[]') as string[],
      allDevices: (await key('ProvisionsAllDevices')) === 'true',
      certificates,
      entitlements: JSON.parse((await key('Entitlements', 'json')) || '{}') as Record<string, unknown>,
    }
  } catch {
    return null
  }
}

/** Signs the runner for this iPhone, unless the same profile and certificate already did. */
async function sign(products: { app: string }, udid: string, folder: string, log: (l: string) => void): Promise<{ ok: true } | { ok: false; reason: string }> {
  const dir = mkdtempSync(join(tmpdir(), 'jarvis-sign-'))
  try {
    const files = existsSync(PROFILES) ? readdirSync(PROFILES).filter((f) => f.endsWith('.mobileprovision')) : []
    const profiles = (await Promise.all(files.map((f) => readProfile(join(PROFILES, f), dir)))).filter((p): p is Profile => p !== null)
    const identities = parseIdentities(await text('security', ['find-identity', '-v', '-p', 'codesigning']))
    const pick = pickProfile(profiles, identities, udid, new Date())
    if (!pick) return { ok: false, reason: 'no-profile' }
    const stamp = join(folder, 'signed.json')
    const want = JSON.stringify({ profile: pick.profile.uuid, identity: pick.identity, app: statSync(products.app).mtimeMs })
    if (existsSync(stamp) && readFileSync(stamp, 'utf8') === want) return { ok: true }
    log(`signing with profile ${pick.profile.uuid} (team ${pick.profile.team})`)
    copyFileSync(pick.profile.file, join(products.app, 'embedded.mobileprovision'))
    const json = join(dir, 'entitlements.json')
    const plist = join(dir, 'entitlements.plist')
    writeFileSync(json, JSON.stringify(entitlementsFor(pick.profile)))
    await run('plutil', ['-convert', 'xml1', '-o', plist, json])
    for (const args of signingPlan(products.app, nestedOf(products.app), pick.identity, plist)) await run('codesign', args, { timeout: 120000 })
    writeFileSync(stamp, JSON.stringify({ profile: pick.profile.uuid, identity: pick.identity, app: statSync(products.app).mtimeMs }))
    return { ok: true }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** The bundles inside the app that carry code of their own, relative to it. */
function nestedOf(app: string): string[] {
  const out: string[] = []
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (/\.(framework|dylib|xctest)$/.test(name)) out.push(relative(app, p))
      if (statSync(p).isDirectory()) walk(p)
    }
  }
  walk(app)
  return out
}

/** Starts the runner on the iPhone and waits for the address it prints; a locked iPhone gets three minutes. */
function launch(products: { xctestrun: string }, udid: string, folder: string, log: (l: string) => void): Promise<{ ok: true; url: string } | { ok: false; reason: string }> {
  child?.kill('SIGINT')
  const proc = spawn('xcodebuild', ['test-without-building', '-xctestrun', products.xctestrun, '-destination', `id=${udid}`], { stdio: ['ignore', 'pipe', 'pipe'] })
  child = proc
  const runLog = join(folder, 'run.log')
  writeFileSync(runLog, '')
  let seen = ''
  return new Promise((resolve) => {
    const done = (r: { ok: true; url: string } | { ok: false; reason: string }): void => {
      clearTimeout(timer)
      if (!r.ok && child === proc) {
        proc.kill('SIGINT')
        child = null
      }
      resolve(r)
    }
    const timer = setTimeout(() => done({ ok: false, reason: trouble(seen) || 'timeout' }), 180000)
    const read = (b: Buffer): void => {
      const s = b.toString()
      appendFileSync(runLog, s)
      seen = (seen + s).slice(-20000)
      const url = serverUrlIn(seen)
      if (url) return done({ ok: true, url })
      const t = trouble(seen)
      if (t === 'untrusted' || t === 'failed') done({ ok: false, reason: t })
    }
    proc.stdout.on('data', read)
    proc.stderr.on('data', read)
    proc.on('exit', (code) => {
      log(`xcodebuild exited (${code})`)
      // WDA left the iPhone (a crash, the phone unplugged from the Wi-Fi): the sessions stop finding it.
      if (child === proc) {
        child = null
        current = null
        keep(WDA_SETTING, '')
      }
      done({ ok: false, reason: trouble(seen) || 'failed' })
    })
  })
}
