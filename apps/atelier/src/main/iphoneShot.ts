import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'

/**
 * The real iPhone's screen over its USB cable, as QuickTime takes it (Theo, 2026-12-10: WebDriverAgent's « Automation
 * Running » band stayed on the phone, and stopping it broke the next capture): the Mac lets iOS devices show as capture
 * devices and opens the iPhone's picture alone — its sound left closed, or the phone takes the Mac for headphones.
 * Nothing installed on the phone, no developer mode, no password. A small Swift program, compiled once into Jarvis's data
 * folder by the Mac's own `swiftc` (again when its source changes), kept running two minutes after a capture: the next
 * ones are at once, and a session reopened right after one closed got nothing from the phone.
 */

const run = promisify(execFile)

const SOURCE = `import AVFoundation
import CoreMediaIO
import AppKit

// Asked on its input, one path a line: the iPhone's screen written there as a PNG, then « ok W H » or « error … » on its
// output. Its session kept open between requests — a capture reopened at once got nothing from the phone —, and closed,
// with the program, two minutes after the last one or when its input closes.

// Let the Mac see iOS devices plugged in over USB as capture devices, as QuickTime does.
var prop = CMIOObjectPropertyAddress(mSelector: CMIOObjectPropertySelector(kCMIOHardwarePropertyAllowScreenCaptureDevices), mScope: CMIOObjectPropertyScope(kCMIOObjectPropertyScopeGlobal), mElement: CMIOObjectPropertyElement(kCMIOObjectPropertyElementMain))
var allow: UInt32 = 1
CMIOObjectSetPropertyData(CMIOObjectID(kCMIOObjectSystemObject), &prop, 0, nil, UInt32(MemoryLayout<UInt32>.size), &allow)

func say(_ line: String) {
  FileHandle.standardOutput.write((line + "\\n").data(using: .utf8)!)
}

func find() -> AVCaptureDevice? {
  AVCaptureDevice.DiscoverySession(deviceTypes: [.external], mediaType: .muxed, position: .unspecified).devices.first
    ?? AVCaptureDevice.DiscoverySession(deviceTypes: [.external], mediaType: .video, position: .unspecified).devices.first { $0.modelID == "iOS Device" }
}
var device: AVCaptureDevice?
for _ in 0..<40 { device = find(); if device != nil { break }; RunLoop.current.run(until: Date().addingTimeInterval(0.25)) }
guard let d = device else { say("error no-device"); exit(2) }

final class Grab: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  // The iPhone sends a frame only when its screen moves: the latest one kept.
  var latest: CIImage?
  var at = Date.distantPast
  func captureOutput(_ o: AVCaptureOutput, didOutput b: CMSampleBuffer, from c: AVCaptureConnection) {
    guard let px = CMSampleBufferGetImageBuffer(b) else { return }
    latest = CIImage(cvPixelBuffer: px).copy() as? CIImage
    at = Date()
  }
}
let session = AVCaptureSession()
do {
  let input = try AVCaptureDeviceInput(device: d)
  // The picture only: its sound left closed, so the iPhone doesn't take the Mac for headphones.
  for p in input.ports where p.mediaType != .video { p.isEnabled = false }
  session.addInput(input)
} catch { say("error \\(error.localizedDescription)"); exit(3) }
let out = AVCaptureVideoDataOutput()
out.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
let g = Grab()
out.setSampleBufferDelegate(g, queue: DispatchQueue.main)
session.addOutput(out)
session.startRunning()
var opened = Date()
var last = Date()

/** A request answered once a frame is there — a moment after the session opened, the first can be black —; a still
 *  screen that sent nothing yet nudged by opening the session again every 3 s, given up on after 15 s. */
func answer(_ path: String, since: Date) {
  let waited = Date().timeIntervalSince(since)
  if let ci = g.latest, Date().timeIntervalSince(opened) > 0.7 {
    guard let data = NSBitmapImageRep(ciImage: ci).representation(using: .png, properties: [:]), (try? data.write(to: URL(fileURLWithPath: path))) != nil else { return say("error unwritable") }
    return say("ok \\(Int(ci.extent.width)) \\(Int(ci.extent.height))")
  }
  if waited > 15 { return say("error timeout") }
  if g.latest == nil && Date().timeIntervalSince(opened) > 3 {
    session.stopRunning()
    session.startRunning()
    opened = Date()
  }
  DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { answer(path, since: since) }
}

DispatchQueue.global().async {
  while let line = readLine() {
    let path = line.trimmingCharacters(in: .whitespaces)
    if path.isEmpty { continue }
    DispatchQueue.main.async {
      last = Date()
      answer(path, since: Date())
    }
  }
  DispatchQueue.main.async { session.stopRunning(); exit(0) }
}
func idle() {
  DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
    if Date().timeIntervalSince(last) > 120 { session.stopRunning(); exit(0) }
    idle()
  }
}
idle()
RunLoop.main.run()
`

/** The program, compiled once per version of its source. */
async function program(folder: string): Promise<string> {
  const dir = join(folder, createHash('sha1').update(SOURCE).digest('hex').slice(0, 12))
  const bin = join(dir, 'iphone-shot')
  if (existsSync(bin)) return bin
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'shot.swift'), SOURCE)
  await run('swiftc', ['-O', join(dir, 'shot.swift'), '-o', bin], { timeout: 180000 })
  return bin
}

/** The program running, its answers waited for in order. */
let live: { child: ChildProcessWithoutNullStreams; waiting: ((line: string) => void)[] } | null = null

async function started(folder: string): Promise<NonNullable<typeof live>> {
  if (live && live.child.exitCode === null && !live.child.killed) return live
  const child = spawn(await program(folder), [], { stdio: ['pipe', 'pipe', 'pipe'] })
  const me = { child, waiting: [] as ((line: string) => void)[] }
  let buffer = ''
  child.stdout.on('data', (b: Buffer) => {
    buffer += b.toString()
    for (let i = buffer.indexOf('\n'); i >= 0; i = buffer.indexOf('\n')) {
      const line = buffer.slice(0, i).trim()
      buffer = buffer.slice(i + 1)
      me.waiting.shift()?.(line)
    }
  })
  // Gone (no iPhone, idle, failed): whoever waits hears it, the next capture starts it again.
  child.on('exit', () => {
    if (buffer.trim()) me.waiting.shift()?.(buffer.trim())
    for (const w of me.waiting.splice(0)) w('error stopped')
    if (live === me) live = null
  })
  live = me
  return me
}

/** The iPhone plugged in, its screen written to `to` (a PNG); throws `no-device` when none is plugged in by USB. */
export async function iphoneScreen(folder: string, to: string): Promise<void> {
  const p = await started(folder)
  const line = await new Promise<string>((resolve) => {
    p.waiting.push(resolve)
    p.child.stdin.write(`${to}\n`)
    // Given up on: out of the line, so the next answer goes to the next capture.
    setTimeout(() => {
      p.waiting = p.waiting.filter((w) => w !== resolve)
      resolve('error timeout')
    }, 25000)
  })
  if (line.startsWith('ok')) return
  throw new Error(line.replace(/^error\s*/, '') || 'failed')
}

/** On quit: the program closes its session. */
export function stopIphoneScreen(): void {
  live?.child.stdin.end()
}
