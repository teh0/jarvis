import { createContext, useContext, useState } from 'react'

/**
 * The desktop's skin: Jarvis — the grey canvas with one accent (langage.md, « Jarvis OS », 2026-10-25) — by default;
 * Windows XP (2001) stays as an easter egg, chosen only by hand (`atelier:os` = `xp`). The same desktop, windows and
 * components. Since the colour roles (tokens.css) it no longer changes a colour: the appearance settings replace it.
 */
export type Skin = 'xp' | 'jarvis'

const KEY = 'atelier:os'

export function readSkin(): Skin {
  try {
    return localStorage.getItem(KEY) === 'xp' ? 'xp' : 'jarvis'
  } catch {
    return 'jarvis'
  }
}

/** Puts the skin on <html>; `dark` along with Jarvis, for what lives outside the desktop (index.css's dark values). */
export function applySkin(skin: Skin): void {
  const root = document.documentElement
  root.dataset.os = skin
  root.classList.toggle('dark', skin === 'jarvis')
}

const SkinContext = createContext<{ skin: Skin; persist: (s: Skin) => void }>({ skin: 'jarvis', persist: () => {} })

/** The chosen skin, kept from one launch to the next; a change shows at once, without restarting. */
export function Theme({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [skin, setSkin] = useState<Skin>(readSkin)
  const persist = (s: Skin): void => {
    try {
      localStorage.setItem(KEY, s)
    } catch {
      /* kept until Jarvis restarts */
    }
    applySkin(s)
    setSkin(s)
  }
  return <SkinContext.Provider value={{ skin, persist }}>{children}</SkinContext.Provider>
}

export const useSkin = (): { skin: Skin; persist: (s: Skin) => void } => useContext(SkinContext)
