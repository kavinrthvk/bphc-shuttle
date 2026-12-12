import { createContext, useCallback, useContext, useEffect, useState } from 'react'

const STORAGE_KEY = 'bphc-shuttle-theme'

const ThemeContext = createContext(null)

function readStoredPreference() {
  try {
    const val = localStorage.getItem(STORAGE_KEY)
    if (val === 'light' || val === 'dark') return val
  } catch {
    // ignore storage errors
  }
  return 'system'
}

function getSystemDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readStoredPreference)
  const [systemDark, setSystemDark] = useState(getSystemDark)

  const resolvedTheme =
    preference === 'system' ? (systemDark ? 'dark' : 'light') : preference
  const isDark = resolvedTheme === 'dark'

  // Listen for live OS prefers-color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Apply .dark class to <html> and sync browser theme-color meta tag
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', isDark)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', isDark ? '#0E0E0D' : '#F6F5F0')
    }
  }, [isDark])

  const setThemePreference = useCallback((next) => {
    if (next === 'light' || next === 'dark') {
      setPreference(next)
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // ignore
      }
    } else {
      setPreference('system')
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {
        // ignore
      }
    }
  }, [])

  const toggleTheme = useCallback(() => {
    const next = isDark ? 'light' : 'dark'
    setThemePreference(next)
  }, [isDark, setThemePreference])

  return (
    <ThemeContext.Provider
      value={{
        preference,
        resolvedTheme,
        isDark,
        toggleTheme,
        setThemePreference,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
