import { createContext, useContext, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark' | 'system'

const ThemeContext = createContext<{ theme: Theme; persist: (t: Theme) => void }>({
  theme: 'system',
  persist: () => {},
})

/** The chosen theme, kept from one launch to the next. « Système » follows the Mac. */
export function Theme({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [theme, setTheme] = useState<Theme>(() => {
    // Older versions stored 'systeme'.
    const v = localStorage.getItem('atelier:theme')
    return v === 'light' || v === 'dark' ? v : 'system'
  })

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = (): void => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.classList.toggle('dark', dark)
    }
    applyTheme()
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [theme])

  const persist = (t: Theme): void => {
    localStorage.setItem('atelier:theme', t)
    setTheme(t)
  }

  return <ThemeContext.Provider value={{ theme, persist }}>{children}</ThemeContext.Provider>
}

export const useTheme = (): { theme: Theme; persist: (t: Theme) => void } => useContext(ThemeContext)
