import { MetalFx, setCursorLightConfig, type MetalFxReflectionTarget } from 'metal-fx'

// The metal alone (Theo, 2026-10-19: « le halo mouvant, ça fait too much ») — no light following the
// pointer, no halo wandering round the ring.
setCursorLightConfig({ enabled: false })
import { useTheme } from '@/components/theme'
import { useShadeHidden } from '../../Shade'

/**
 * Liquid metal around a round control, exactly as metal-fx's own page sends from its chat box
 * (github.com/Jakubantalik/metal-fx, demo/components/Examples.tsx; MIT, on Paper Shaders' `liquidMetal`):
 * the gold preset at 90 %, its 2 px ring — on a square, Jarvis's shape (corners eased by 2 px so the
 * liquid doesn't break on them). Theo, 2026-10-18: « récup le code source du bouton », then « la forme carré ».
 */
export function Metal({ children, reflect = [] }: { children: React.ReactElement; /** neighbours that catch its light */ reflect?: MetalFxReflectionTarget[] }): React.JSX.Element {
  const { theme } = useTheme()
  // Its light is drawn on layers of its own over the whole window (metal-fx's cursor and spill): under a
  // screen opened over it (a setup, a ticket), the button steps out, metal and all, or it shines through.
  const hidden = useShadeHidden()
  if (hidden) return children
  // It never moves under the pointer (tried, Theo 2026-10-18: « pas si fan »): only the liquid flows.
  return (
    <MetalFx preset="gold" variant="button" borderRadius={2} ringCssPx={2} strength={0.9} disableGlow reflectionTargets={reflect} theme={theme === 'system' ? 'auto' : theme}>
      {children}
    </MetalFx>
  )
}

/** The page's button under the metal, made square: 40 px, its dark (or white) fill, a hairline border. */
export const METAL_BUTTON =
  'flex size-10 cursor-pointer items-center justify-center rounded-[2px] border border-transparent bg-white p-0 text-[#121212] shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_2px_6px_0_rgba(0,0,0,0.05)] disabled:cursor-not-allowed dark:border-[rgba(44,47,54,0.52)] dark:bg-[#1d1d1d] dark:text-[#f8f8f8] dark:shadow-[inset_0_0_50px_0_rgba(255,255,255,0.02)]'
