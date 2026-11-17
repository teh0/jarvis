import { describe, expect, it } from 'vitest'
import { captureArgs, failureLines, needsBuild, needsList, simctl, sourceStamp, tailOf } from './designGallery'

describe('the gallery build', () => {
  const command = 'flutter build ios --simulator --debug -t lib/main_gallery.dart'
  const changes = [
    { path: 'lib/screens/today_screen.dart', hash: 'a1' },
    { path: 'ios/Podfile.lock', hash: 'b2' },
  ]

  it('stamps the sources by content: the commit, what changed and what it holds, the design folder aside', () => {
    const s = sourceStamp(command, 'HEAD1', changes)
    expect(sourceStamp(command, 'HEAD1', [...changes].reverse())).toBe(s)
    expect(sourceStamp(command, 'HEAD1', [...changes, { path: '.jarvis/design/screens/captures/a.png', hash: 'c3' }])).toBe(s)
    expect(sourceStamp(command, 'HEAD1', [{ ...changes[0], hash: 'a9' }, changes[1]])).not.toBe(s)
    expect(sourceStamp(command, 'HEAD1', [...changes, { path: 'lib/gone.dart', hash: 'gone' }])).not.toBe(s)
    expect(sourceStamp(command, 'HEAD2', changes)).not.toBe(s)
    expect(sourceStamp(`${command} --release`, 'HEAD1', changes)).not.toBe(s)
  })

  it('builds when the app is not there, the sources are unknown, or they changed', () => {
    expect(needsBuild(true, 'a', 'a')).toBe(false)
    expect(needsBuild(false, 'a', 'a')).toBe(true)
    expect(needsBuild(true, undefined, 'a')).toBe(true)
    expect(needsBuild(true, 'a', 'b')).toBe(true)
    expect(needsBuild(true, 'a', null)).toBe(true)
  })
})

describe('the commands', () => {
  it('installs, sets the appearance, launches with the entry in the app environment', () => {
    expect(simctl.install('UDID', '/p/build/Runner.app')).toEqual(['simctl', 'install', 'UDID', '/p/build/Runner.app'])
    expect(simctl.appearance('UDID', 'dark')).toEqual(['simctl', 'ui', 'UDID', 'appearance', 'dark'])
    expect(simctl.launch('UDID', 'com.example.coche', 'screens/1-0-aujourdhui/vide')).toEqual({
      args: ['simctl', 'launch', '--terminate-running-process', 'UDID', 'com.example.coche'],
      env: { SIMCTL_CHILD_JARVIS_GALLERY: 'screens/1-0-aujourdhui/vide' },
    })
  })

  it('captures without building again, one entry or all', () => {
    expect(captureArgs('/s/gallery.mjs', '/p')).toEqual(['/s/gallery.mjs', 'capture', '/p', '--no-build'])
    expect(captureArgs('/s/gallery.mjs', '/p', 'screens/a/b')).toEqual(['/s/gallery.mjs', 'capture', '/p', '--no-build', '--entry', 'screens/a/b'])
    expect(captureArgs('/s/gallery.mjs', '/p', undefined, '/d/k.list.new.json')).toEqual(['/s/gallery.mjs', 'capture', '/p', '--no-build', '--list-out', '/d/k.list.new.json'])
  })

  it('has the app write its list once per build, to a file of the Mac', () => {
    expect(simctl.list('UDID', 'com.example.coche', '/d/k.list.new.json')).toEqual({
      args: ['simctl', 'launch', '--terminate-running-process', 'UDID', 'com.example.coche'],
      env: { SIMCTL_CHILD_JARVIS_GALLERY_LIST: '/d/k.list.new.json' },
    })
    expect(needsList(null, 'b1')).toBe(true)
    expect(needsList({ stamp: 'b1' }, 'b1')).toBe(false)
    expect(needsList({ stamp: 'b1' }, 'b2')).toBe(true)
    // Outside git, no stamp: listed again at each open.
    expect(needsList({}, undefined)).toBe(true)
  })

  it('keeps the last lines that say something, colours removed', () => {
    expect(tailOf('a\n\n\x1b[31mError: b\x1b[0m\r\nc  \n\n', 2)).toEqual(['Error: b', 'c'])
  })

  it('says why a run failed by its error lines, first ones first, then its last line', () => {
    const log = [
      'Running Xcode build...',
      "lib/screens/today_screen.dart:174:1: Error: Variables must be declared using the keywords 'const', 'final', 'var' or a type name.",
      '    this is not dart;',
      "lib/screens/today_screen.dart:174:9: Error: Type 'not' not found.",
      'note: Run script build phase will be run during every build',
      'Encountered error while building for simulator.',
    ].join('\n')
    expect(failureLines(log, 3)).toEqual([
      "lib/screens/today_screen.dart:174:1: Error: Variables must be declared using the keywords 'const', 'final', 'var' or a type name.",
      "lib/screens/today_screen.dart:174:9: Error: Type 'not' not found.",
      'Encountered error while building for simulator.',
    ])
    expect(failureLines('a\nb\nc', 2)).toEqual(['b', 'c'])
  })
})
