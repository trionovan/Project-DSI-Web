import { createContext, useContext, useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const ThemeContext = createContext(null)
const themeStorageKey = 'esikaterp-theme'

function getStoredTheme() {
  if (typeof window === 'undefined') return 'light'
  try {
    return window.localStorage.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light'
  } catch (error) {
    console.warn('Unable to read the saved theme preference.', error)
    return 'light'
  }
}

const initialTheme = getStoredTheme()
if (typeof document !== 'undefined') document.documentElement.dataset.theme = initialTheme

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem(themeStorageKey, theme)
    } catch (error) {
      console.warn('Unable to save the theme preference.', error)
    }
  }, [theme])

  return <ThemeContext.Provider value={{ theme, toggleTheme: () => setTheme(value => value === 'light' ? 'dark' : 'light') }}>
    {children}
  </ThemeContext.Provider>
}

export function ThemeToggle() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('ThemeToggle must be used within ThemeProvider.')
  const { theme, toggleTheme } = context
  const nextTheme = theme === 'light' ? 'dark' : 'light'
  const label = nextTheme === 'dark' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'
  const Icon = nextTheme === 'dark' ? Moon : Sun

  return <button
    className="theme-toggle"
    type="button"
    onClick={toggleTheme}
    aria-label={label}
    title={label}
    aria-pressed={theme === 'dark'}
  >
    <Icon size={17} aria-hidden="true" />
    <span>{nextTheme === 'dark' ? 'Dark mode' : 'Light mode'}</span>
  </button>
}
