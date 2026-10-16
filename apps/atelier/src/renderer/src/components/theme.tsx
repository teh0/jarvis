import { createContext, useContext, useEffect, useState } from 'react'
import { Check, Monitor, Moon, Sun } from '@/components/design/icons'
import { t } from '../../../shared/i18n'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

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

const ICONS: Record<Theme, React.JSX.Element> = {
  light: <Sun />,
  dark: <Moon />,
  system: <Monitor />,
}

const LABELS: Record<Theme, string> = {
  light: t('theme.light'),
  dark: t('theme.dark'),
  system: t('theme.system'),
}

export function ThemeToggle(): React.JSX.Element {
  const { theme, persist } = useTheme()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-7" aria-label={t('theme.change')}>
          {ICONS[theme]}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {(Object.keys(LABELS) as Theme[]).map((x) => (
          <DropdownMenuItem key={x} onSelect={() => persist(x)}>
            {ICONS[x]}
            {LABELS[x]}
            {theme === x && <Check className="ml-auto size-3.5 text-muted-foreground" aria-label={t('theme.chosen')} />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
