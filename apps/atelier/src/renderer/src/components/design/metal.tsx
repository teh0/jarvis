import { GLOW, MetalFx, PRESETS } from 'metal-fx'
import { useTheme } from '@/components/theme'

/**
 * Liquid metal in a frame (metal-fx, MIT, on Paper Shaders' `liquidMetal`; Theo, 2026-10-18): the
 * liquid flows along the element's border, the element never bends. Tuned for Jarvis's small square
 * controls: a livelier flow with tighter streaks, so it reads on a 36 px frame, and a small halo.
 */
for (const p of Object.values(PRESETS))
  for (const m of Object.values(p.modes)) {
    m.speed = 2.4
    m.repetition = 4
  }
Object.assign(GLOW, { haloStrokeXl: 9, haloStrokeLg: 6, haloStrokeMd: 3.5, haloBlurXl: 3.5, haloBlurLg: 2.2, haloOpXl: 0.2, haloOpLg: 0.35, wanderRange: 8 })

export function Metal({ children }: { children: React.ReactElement }): React.JSX.Element {
  const { theme } = useTheme()
  return (
    <MetalFx variant="button" borderRadius={0} ringCssPx={1.5} glowGain={0.5} theme={theme === 'system' ? 'auto' : theme}>
      {children}
    </MetalFx>
  )
}
