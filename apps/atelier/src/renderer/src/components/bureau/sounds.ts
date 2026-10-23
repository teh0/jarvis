/**
 * The bureau's sounds (langage.md, « Le bureau »): played, never recorded — synthesised here, so nothing of anyone's
 * is copied. A chime when something starts waiting on you, a buzz for a wizz. The tray's speaker silences them,
 * remembered.
 */
const KEY = 'jarvis.bureau.muted'

export function isMuted(): boolean {
  try {
    // Off until you turn them on (Windows: a window that needs attention flashes its button, nothing else).
    return localStorage.getItem(KEY) !== '0'
  } catch {
    return true
  }
}

export function setMuted(m: boolean): void {
  try {
    localStorage.setItem(KEY, m ? '1' : '0')
  } catch {
    /* not remembered */
  }
}

let ctx: AudioContext | null = null
const audio = (): AudioContext | null => {
  try {
    ctx ??= new AudioContext()
    return ctx
  } catch {
    return null
  }
}

/** One soft bell note: a sine with a quick attack and a long fall. */
function note(a: AudioContext, freq: number, at: number, length: number, gain = 0.12): void {
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = 'sine'
  o.frequency.value = freq
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(gain, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  o.connect(g).connect(a.destination)
  o.start(at)
  o.stop(at + length + 0.05)
}

export function play(kind: 'message' | 'wizz'): void {
  if (isMuted()) return
  const a = audio()
  if (!a) return
  const t = a.currentTime + 0.02
  if (kind === 'message') {
    // Two notes up, a fifth apart, then the octave: something new, gently.
    note(a, 784, t, 0.35)
    note(a, 1175, t + 0.11, 0.45)
    note(a, 1568, t + 0.22, 0.6, 0.08)
    return
  }
  // The wizz: a low buzz that shakes, as the window does.
  const o = a.createOscillator()
  const lfo = a.createOscillator()
  const depth = a.createGain()
  const g = a.createGain()
  o.type = 'triangle'
  o.frequency.value = 140
  lfo.frequency.value = 22
  depth.gain.value = 40
  lfo.connect(depth).connect(o.frequency)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.12, t + 0.02)
  g.gain.setValueAtTime(0.12, t + 0.5)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7)
  o.connect(g).connect(a.destination)
  o.start(t)
  lfo.start(t)
  o.stop(t + 0.75)
  lfo.stop(t + 0.75)
}
