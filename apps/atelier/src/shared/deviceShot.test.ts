import { describe, expect, it } from 'vitest'
import { androidDevices, bootedSimulators } from './deviceShot'

describe('the devices a capture can be taken of', () => {
  it('reads the simulators on, only those', () => {
    const json = JSON.stringify({ devices: { 'iOS-26-4': [{ udid: 'A', name: 'iPhone 17 Pro', state: 'Booted' }, { udid: 'B', name: 'iPad', state: 'Shutdown' }] } })
    expect(bootedSimulators(json)).toEqual([{ id: 'A', kind: 'simulator', name: 'iPhone 17 Pro' }])
    expect(bootedSimulators('not json')).toEqual([])
  })

  it('reads the Android devices ready, by their model', () => {
    const out = 'List of devices attached\nemulator-5554          device product:sdk_gphone64 model:Pixel_8 device:emu64a\nR58N   unauthorized usb:1-1\n\n'
    expect(androidDevices(out)).toEqual([{ id: 'emulator-5554', kind: 'android', name: 'Pixel 8' }])
  })
})
