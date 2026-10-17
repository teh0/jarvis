import { GLOW, MetalFx, PRESETS } from 'metal-fx'
import { useTheme } from '@/components/theme'

/**
 * Liquid metal in a frame (metal-fx, MIT, on Paper Shaders' `liquidMetal`; Theo, 2026-10-18): the
 * liquid flows along the element's border, the element never bends. Tuned for Jarvis's small square
 * controls: broad soft streaks that flow a little faster, a 2 px ring, corners barely eased (the
 * square stays square), a small halo.
 */
for (const p of Object.values(PRESETS))
  for (const m of Object.values(p.modes)) {
    // Broad, soft streaks, as on metal-fx's own page: tight ones read as rainbow dashes on a small square.
    m.speed = 1.5
    m.repetition = 2
    m.softness = 0.35
    m.shiftRed = 0.3
    m.shiftBlue = 0.3
  }
Object.assign(GLOW, { haloStrokeXl: 9, haloStrokeLg: 6, haloStrokeMd: 3.5, haloBlurXl: 3.5, haloBlurLg: 2.2, haloOpXl: 0.2, haloOpLg: 0.35, wanderRange: 8 })

export function Metal({ children }: { children: React.ReactElement }): React.JSX.Element {
  const { theme } = useTheme()
  return (
    <MetalFx variant="button" borderRadius={2} ringCssPx={2} glowGain={0.5} theme={theme === 'system' ? 'auto' : theme}>
      {children}
    </MetalFx>
  )
}
