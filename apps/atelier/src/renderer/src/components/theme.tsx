import { createContext, useContext, useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type Theme = 'clair' | 'sombre' | 'systeme'

const Contexte = createContext<{ theme: Theme; poser: (t: Theme) => void }>({
  theme: 'systeme',
  poser: () => {},
})

/** Le thème choisi, retenu d'un lancement à l'autre. « Système » suit le Mac. */
export function Theme({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem('atelier:theme') as Theme | null) ?? 'systeme',
  )

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const appliquer = (): void => {
      const sombre = theme === 'sombre' || (theme === 'systeme' && media.matches)
      document.documentElement.classList.toggle('dark', sombre)
    }
    appliquer()
    media.addEventListener('change', appliquer)
    return () => media.removeEventListener('change', appliquer)
  }, [theme])

  const poser = (t: Theme): void => {
    localStorage.setItem('atelier:theme', t)
    setTheme(t)
  }

  return <Contexte.Provider value={{ theme, poser }}>{children}</Contexte.Provider>
}

export const useTheme = (): { theme: Theme; poser: (t: Theme) => void } => useContext(Contexte)

const ICONE: Record<Theme, React.JSX.Element> = {
  clair: <Sun />,
  sombre: <Moon />,
  systeme: <Monitor />,
}

const LIBELLE: Record<Theme, string> = {
  clair: 'Clair',
  sombre: 'Sombre',
  systeme: 'Celui du système',
}

export function BasculeTheme(): React.JSX.Element {
  const { theme, poser } = useTheme()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Changer de thème">
          {ICONE[theme]}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {(Object.keys(LIBELLE) as Theme[]).map((t) => (
          <DropdownMenuItem key={t} onSelect={() => poser(t)}>
            {ICONE[t]}
            {LIBELLE[t]}
            {theme === t && <span className="ml-auto text-xs text-muted-foreground">·</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
