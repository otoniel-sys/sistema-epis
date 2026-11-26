'use client'

import { useSyncExternalStore } from 'react'
import { Sun, Moon } from 'lucide-react'
import { getTheme, setTheme, subscribeTheme } from '@/lib/theme'

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => 'dark' as const)
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = next === 'light' ? 'Usar fundo claro' : 'Usar fundo escuro'

  return (
    <button
      type="button"
      className="icon-btn icon-btn-boxed theme-toggle"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
    >
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  )
}
