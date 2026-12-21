import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

export default function ThemeToggle({ variant = 'surface', className = '' }) {
  const { isDark, toggleTheme } = useTheme()

  const styles =
    variant === 'admin'
      ? 'p-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white/85 hover:text-white'
      : 'p-2 rounded-xl bg-white dark:bg-[#171716] hover:bg-[#FAF9F5] dark:hover:bg-[#22211F] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#C5C2B8] hover:text-[#141413] dark:hover:text-[#F4F2EC] shadow-[0_1px_2px_rgba(20,20,19,0.04)]'

  return (
    <button
      id="btn-theme-toggle"
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F5F0] dark:focus-visible:ring-offset-[#0E0E0D] cursor-pointer ${styles} ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  )
}
