import { createContext, useContext, useEffect, useState } from 'react'

type Theme = 'light' | 'dark' | 'system'

export type AccentColor = {
  id: string
  label: string
  primary: string
  primaryFg: string
}

export const ACCENT_COLORS: AccentColor[] = [
  { id: 'violet', label: 'Violeta', primary: '262 83% 58%',  primaryFg: '210 20% 98%' },
  { id: 'blue',   label: 'Azul',    primary: '217 91% 60%',  primaryFg: '210 20% 98%' },
  { id: 'cyan',   label: 'Cian',    primary: '188 86% 42%',  primaryFg: '210 20% 98%' },
  { id: 'green',  label: 'Verde',   primary: '142 71% 40%',  primaryFg: '210 20% 98%' },
  { id: 'orange', label: 'Naranja', primary: '25 95% 53%',   primaryFg: '210 20% 98%' },
  { id: 'red',    label: 'Rojo',    primary: '0 84% 60%',    primaryFg: '210 20% 98%' },
  { id: 'rose',   label: 'Rosa',    primary: '336 80% 58%',  primaryFg: '210 20% 98%' },
]

const DEFAULT_ACCENT = ACCENT_COLORS[0]

const ThemeContext = createContext<{
  theme: Theme
  setTheme: (t: Theme) => void
  accent: AccentColor
  setAccent: (a: AccentColor) => void
  fontSize: number
  setFontSize: (n: number) => void
}>({
  theme: 'system', setTheme: () => {},
  accent: DEFAULT_ACCENT, setAccent: () => {},
  fontSize: 14, setFontSize: () => {},
})

function applyAccent(a: AccentColor) {
  const root = document.documentElement
  root.style.setProperty('--primary', a.primary)
  root.style.setProperty('--primary-foreground', a.primaryFg)
  root.style.setProperty('--ring', a.primary)
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(
    () => (localStorage.getItem('theme') as Theme) ?? 'system',
  )
  const [accent, setAccentState] = useState<AccentColor>(() => {
    const id = localStorage.getItem('accent')
    if (id === 'custom') {
      const primary = localStorage.getItem('accent-custom-primary')
      if (primary) return { id: 'custom', label: 'Personalizado', primary, primaryFg: '210 20% 98%' }
    }
    return ACCENT_COLORS.find((c) => c.id === id) ?? DEFAULT_ACCENT
  })
  const [fontSize, setFontSizeState] = useState<number>(
    () => parseInt(localStorage.getItem('fontSize') ?? '14'),
  )

  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = (t: Theme) => root.classList.toggle('dark', t === 'dark' || (t === 'system' && mq.matches))
    apply(theme)
    if (theme === 'system') {
      const h = () => apply('system')
      mq.addEventListener('change', h)
      return () => mq.removeEventListener('change', h)
    }
  }, [theme])

  useEffect(() => { applyAccent(accent) }, [accent])

  const setTheme = (t: Theme) => { localStorage.setItem('theme', t); setThemeState(t) }
  const setAccent = (a: AccentColor) => {
    localStorage.setItem('accent', a.id)
    if (a.id === 'custom') localStorage.setItem('accent-custom-primary', a.primary)
    setAccentState(a)
  }
  const setFontSize = (n: number) => { localStorage.setItem('fontSize', String(n)); setFontSizeState(n) }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, accent, setAccent, fontSize, setFontSize }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
