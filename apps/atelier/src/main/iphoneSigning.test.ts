import { describe, expect, it } from 'vitest'
import { entitlementsFor, parseIdentities, pickPhone, pickProfile, serverUrlIn, signingPlan, streamOf, trouble, type Profile } from './iphoneSigning'

const device = (over: { udid?: string; tunnel?: string; transport?: string; paired?: string; dev?: string; type?: string; reality?: string } = {}) => ({
  connectionProperties: { pairingState: over.paired ?? 'paired', tunnelState: over.tunnel ?? 'disconnected', ...(over.transport !== '' && { transportType: over.transport ?? 'localNetwork' }) },
  deviceProperties: { name: 'iPhone de Théo', developerModeStatus: over.dev ?? 'enabled', osVersionNumber: '26.6.1' },
  hardwareProperties: { udid: over.udid ?? '00008120-AAA', deviceType: over.type ?? 'iPhone', marketingName: 'iPhone 14 Pro Max', reality: over.reality ?? 'physical' },
})

describe('pickPhone: the iPhone to drive', () => {
  it('takes a real iPhone, paired, reachable, in developer mode', () => {
    // devicectl lists an iPhone seen on the Wi-Fi with its tunnel down: xcodebuild brings it up.
    const list = { result: { devices: [device({ udid: 'OLD', tunnel: 'unavailable', transport: '' }), device()] } }
    expect(pickPhone(list)).toEqual({ udid: '00008120-AAA', name: 'iPhone de Théo', model: 'iPhone 14 Pro Max', os: '26.6.1' })
  })

  it('says what is missing otherwise', () => {
    expect(pickPhone({ result: { devices: [device({ reality: 'virtual' })] } })).toEqual({ reason: 'no-phone' })
    expect(pickPhone({ result: { devices: [device({ paired: 'unpaired' })] } })).toEqual({ reason: 'not-paired' })
    expect(pickPhone({ result: { devices: [device({ tunnel: 'unavailable', transport: '' })] } })).toEqual({ reason: 'unreachable' })
    expect(pickPhone({ result: { devices: [device({ dev: 'disabled' })] } })).toEqual({ reason: 'developer-mode' })
  })
})

const profile = (over: Partial<Profile>): Profile => ({
  file: '/p/a.mobileprovision',
  uuid: 'U1',
  team: 'TEAM1',
  appId: 'TEAM1.*',
  expires: '2027-07-15T21:55:47Z',
  devices: ['00008120-AAA'],
  allDevices: false,
  certificates: ['AAAA'],
  entitlements: { 'application-identifier': 'TEAM1.*', 'keychain-access-groups': ['TEAM1.*'], 'get-task-allow': true, 'com.apple.developer.team-identifier': 'TEAM1' },
  ...over,
})

describe('pickProfile: what signs the driver', () => {
  const now = new Date('2026-11-13T00:00:00Z')
  it('takes a wildcard profile listing the iPhone, whose certificate the keychain holds, the latest to expire', () => {
    const pick = pickProfile(
      [
        profile({ uuid: 'app-only', appId: 'TEAM1.com.app' }),
        profile({ uuid: 'expired', expires: '2026-01-01T00:00:00Z' }),
        profile({ uuid: 'other-phone', devices: ['OTHER'] }),
        profile({ uuid: 'no-cert', certificates: ['ZZZZ'] }),
        profile({ uuid: 'good', expires: '2027-01-01T00:00:00Z', certificates: ['zzzz', 'bbbb'] }),
        profile({ uuid: 'best', expires: '2027-09-01T00:00:00Z', certificates: ['BBBB'] }),
      ],
      ['AAAA0', 'BBBB'],
      '00008120-AAA',
      now,
    )
    expect(pick?.profile.uuid).toBe('best')
    expect(pick?.identity).toBe('BBBB')
  })

  it('finds none when nothing fits', () => {
    expect(pickProfile([profile({ devices: [] })], ['AAAA'], '00008120-AAA', now)).toBeNull()
    expect(pickProfile([profile({ devices: [], allDevices: true })], ['AAAA'], '00008120-AAA', now)?.profile.uuid).toBe('U1')
  })

  it('gives the runner its own application identifier, without keychain groups', () => {
    expect(entitlementsFor(profile({}), 'com.x.runner')).toEqual({ 'application-identifier': 'TEAM1.com.x.runner', 'get-task-allow': true, 'com.apple.developer.team-identifier': 'TEAM1' })
  })
})

describe('signing and running', () => {
  it('reads the identities of `security find-identity`', () => {
    const out = '  1) CB06240ECD849821BCF43F72414A94D0EE03C926 "Apple Development: A (X)"\n  2) 3CFEDF03BA45336843FC5C7A4F3587FBAB17C82E "Apple Development: B (Y)"\n     2 valid identities found\n'
    expect(parseIdentities(out)).toEqual(['CB06240ECD849821BCF43F72414A94D0EE03C926', '3CFEDF03BA45336843FC5C7A4F3587FBAB17C82E'])
  })

  it('signs the deepest code first, the test bundle, then the app with its entitlements', () => {
    const plan = signingPlan(
      '/b/R.app',
      ['Frameworks/XCTest.framework', 'PlugIns/W.xctest', 'PlugIns/W.xctest/Frameworks/WDA.framework', 'Frameworks/libX.dylib'],
      'HASH',
      '/t/e.plist',
    )
    expect(plan.map((a) => a[a.length - 1])).toEqual(['/b/R.app/PlugIns/W.xctest/Frameworks/WDA.framework', '/b/R.app/Frameworks/libX.dylib', '/b/R.app/Frameworks/XCTest.framework', '/b/R.app/PlugIns/W.xctest', '/b/R.app'])
    expect(plan[0]).toContain('HASH')
    expect(plan[3]).not.toContain('--entitlements')
    expect(plan[4].slice(-3)).toEqual(['--entitlements', '/t/e.plist', '/b/R.app'])
  })

  it("reads WDA's address and xcodebuild's troubles in its log", () => {
    expect(serverUrlIn('… ServerURLHere->http://192.168.8.106:8100<-ServerURLHere …')).toBe('http://192.168.8.106:8100')
    expect(serverUrlIn('Testing started')).toBe('')
    expect(trouble('Xcode cannot launch WebDriverAgentRunner on iPhone because the device is locked.')).toBe('locked')
    expect(trouble('** TEST EXECUTE FAILED **')).toBe('failed')
    expect(trouble('Testing started')).toBe('')
    expect(streamOf('http://192.168.8.106:8100')).toBe('http://192.168.8.106:9100')
  })
})
