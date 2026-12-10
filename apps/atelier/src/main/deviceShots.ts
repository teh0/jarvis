import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { wdaClient } from '../shared/iphone.mjs'
import { androidDevices, bootedSimulators, type ShotDevice } from '../shared/deviceShot.js'
import { deviceList, startIphone } from './iphone.js'
import { pickPhone } from './iphoneSigning.js'

/**
 * A capture of a device, put in the message being written (Theo, 2026-12-10: « un bouton pour screen un device pour
 * l'insérer directement dans le message », his real iPhone first). A simulator and an Android device by their own
 * command; the real iPhone through WebDriverAgent (main/iphone.ts) — iOS 26 refuses the old USB capture —, started at the
 * first capture and kept, so the next ones are at once.
 */

const run = promisify(execFile)

/** adb where it is: on the PATH, else in the Android SDK's usual place. */
const adb = (): string => {
  const sdk = join(process.env.ANDROID_HOME || join(homedir(), 'Library/Android/sdk'), 'platform-tools/adb')
  return existsSync(sdk) ? sdk : 'adb'
}

/** The devices a capture can be taken of now; one kind not there (no adb, no iPhone) simply absent. */
export async function shotDevices(): Promise<ShotDevice[]> {
  const [phone, sims, droids] = await Promise.all([
    deviceList()
      .then((j) => pickPhone(JSON.parse(j)))
      .then((p): ShotDevice[] => ('udid' in p ? [{ id: p.udid, kind: 'iphone', name: p.name || p.model }] : []))
      .catch(() => []),
    run('xcrun', ['simctl', 'list', 'devices', 'booted', '-j'], { encoding: 'utf8', timeout: 15000 })
      .then((r) => bootedSimulators(r.stdout))
      .catch(() => []),
    run(adb(), ['devices', '-l'], { encoding: 'utf8', timeout: 10000 })
      .then((r) => androidDevices(r.stdout))
      .catch(() => []),
  ])
  return [...phone, ...sims, ...droids]
}

/**
 * A device's screen now, as a JPEG in base64, its long side at most 1568 px — what Claude reads of an image, and well under
 * its size limit (a raw iPhone capture is 3 to 5 MB); throws with a readable reason.
 */
export async function shoot(d: ShotDevice, iphoneFolder: string, save: (key: string, value: string) => void): Promise<{ mediaType: string; data: string }> {
  const raw = await rawShot(d, iphoneFolder, save)
  const dir = mkdtempSync(join(tmpdir(), 'jarvis-shot-'))
  try {
    writeFileSync(join(dir, 'raw'), Buffer.from(raw.data, 'base64'))
    await run('sips', ['-Z', '1568', '-s', 'format', 'jpeg', '-s', 'formatOptions', '85', join(dir, 'raw'), '--out', join(dir, 'shot.jpg')], { timeout: 30000 })
    return { mediaType: 'image/jpeg', data: readFileSync(join(dir, 'shot.jpg')).toString('base64') }
  } catch {
    return raw
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

async function rawShot(d: ShotDevice, iphoneFolder: string, save: (key: string, value: string) => void): Promise<{ mediaType: string; data: string }> {
  if (d.kind === 'simulator') {
    const dir = mkdtempSync(join(tmpdir(), 'jarvis-shot-'))
    try {
      await run('xcrun', ['simctl', 'io', d.id, 'screenshot', '--type=png', join(dir, 'shot.png')], { timeout: 30000 })
      return { mediaType: 'image/png', data: readFileSync(join(dir, 'shot.png')).toString('base64') }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
  if (d.kind === 'android') {
    const r = await run(adb(), ['-s', d.id, 'exec-out', 'screencap', '-p'], { encoding: 'buffer', timeout: 30000, maxBuffer: 64 << 20 })
    return { mediaType: 'image/png', data: r.stdout.toString('base64') }
  }
  const started = await startIphone(iphoneFolder, save)
  if (!started.ok) throw new Error(started.reason)
  const b = await wdaClient(started.url, 15000).screenshot()
  return { mediaType: b[0] === 0xff ? 'image/jpeg' : 'image/png', data: b.toString('base64') }
}
