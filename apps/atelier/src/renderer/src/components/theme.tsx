import { createContext, useContext, useEffect, useState } from 'react'
import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type Theme = 'light' | 'dark' | 'systeme'

const ThemeContext = createContext<{ theme: Theme; persist: (t: Theme) => void }>({
  theme: 'systeme',
  persist: () => {},
})

/** The chosen theme, kept from one launch to the next. « Système » follows the Mac. */
export function Theme({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem('atelier:theme') as Theme | null) ?? 'systeme',
  )

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = (): void => {
      const dark = theme === 'dark' || (theme === 'systeme' && media.matches)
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
  systeme: <Monitor />,
}

const LABELS: Record<Theme, string> = {
  light: 'Clair',
  dark: 'Sombre',
  systeme: 'Celui du système',
}

export function ThemeToggle(): React.JSX.Element {
  const { theme, persist } = useTheme()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-7" aria-label="Changer de thème">
          {ICONS[theme]}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {(Object.keys(LABELS) as Theme[]).map((t) => (
          <DropdownMenuItem key={t} onSelect={() => persist(t)}>
            {ICONS[t]}
            {LABELS[t]}
            {theme === t && <Check className="ml-auto size-3.5 text-muted-foreground" aria-label="choisi" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
