import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'

/**
 * The real iPhone's screen over its USB cable, as QuickTime takes it (Theo, 2026-12-10: WebDriverAgent's « Automation
 * Running » band stayed on the phone, and stopping it broke the next capture): the Mac lets iOS devices show as capture
 * devices, opens the iPhone's picture alone — its sound left closed, or the phone takes the Mac for headphones —, keeps
 * a frame past the first black ones, writes it as a PNG. Nothing installed on the phone, no developer mode, no password.
 * A small Swift program, compiled once into Jarvis's data folder by the Mac's own `swiftc`, again when its source changes.
 */

const run = promisify(execFile)

const SOURCE = `import AVFoundation
import CoreMediaIO
import AppKit

// Let the Mac see iOS devices plugged in over USB as capture devices, as QuickTime does.
var prop = CMIOObjectPropertyAddress(mSelector: CMIOObjectPropertySelector(kCMIOHardwarePropertyAllowScreenCaptureDevices), mScope: CMIOObjectPropertyScope(kCMIOObjectPropertyScopeGlobal), mElement: CMIOObjectPropertyElement(kCMIOObjectPropertyElementMain))
var allow: UInt32 = 1
CMIOObjectSetPropertyData(CMIOObjectID(kCMIOObjectSystemObject), &prop, 0, nil, UInt32(MemoryLayout<UInt32>.size), &allow)

func find() -> AVCaptureDevice? {
  AVCaptureDevice.DiscoverySession(deviceTypes: [.external], mediaType: .muxed, position: .unspecified).devices.first
    ?? AVCaptureDevice.DiscoverySession(deviceTypes: [.external], mediaType: .video, position: .unspecified).devices.first { $0.modelID == "iOS Device" }
}
var device: AVCaptureDevice?
for _ in 0..<40 { device = find(); if device != nil { break }; RunLoop.current.run(until: Date().addingTimeInterval(0.25)) }
guard let d = device else { FileHandle.standardError.write("no-device\\n".data(using: .utf8)!); exit(2) }

final class Grab: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  var n = 0
  func captureOutput(_ o: AVCaptureOutput, didOutput b: CMSampleBuffer, from c: AVCaptureConnection) {
    n += 1
    if n < 5 { return } // the first frames can be black
    guard let px = CMSampleBufferGetImageBuffer(b) else { return }
    let ci = CIImage(cvPixelBuffer: px)
    let rep = NSBitmapImageRep(ciImage: ci)
    let data = rep.representation(using: .png, properties: [:])!
    try! data.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
    print("ok", Int(ci.extent.width), Int(ci.extent.height))
    exit(0)
  }
}
let s = AVCaptureSession()
do {
  let input = try AVCaptureDeviceInput(device: d)
  // The picture only: its sound left closed, so the iPhone doesn't take the Mac for headphones.
  for p in input.ports where p.mediaType != .video { p.isEnabled = false }
  s.addInput(input)
} catch { FileHandle.standardError.write("input: \\(error)\\n".data(using: .utf8)!); exit(3) }
let out = AVCaptureVideoDataOutput()
out.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
let g = Grab()
out.setSampleBufferDelegate(g, queue: DispatchQueue(label: "grab"))
s.addOutput(out)
s.startRunning()
DispatchQueue.main.asyncAfter(deadline: .now() + 15) { FileHandle.standardError.write("timeout\\n".data(using: .utf8)!); exit(4) }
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

/** The iPhone plugged in, its screen written to `to` (a PNG); throws `no-device` when none is plugged in by USB. */
export async function iphoneScreen(folder: string, to: string): Promise<void> {
  const bin = await program(folder)
  try {
    await run(bin, [to], { timeout: 25000 })
  } catch (e) {
    const said = String((e as { stderr?: string }).stderr ?? '').trim()
    throw new Error(said.startsWith('no-device') ? 'no-device' : said || (e as Error).message)
  }
}
