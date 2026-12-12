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
      className={`inline-flex items-center justify-center active:scale-[0.96] transition cursor-pointer ${styles} ${className}`}
    >
      {isDark ? <Sun className="w-4 h-4 text-[#F59E0B]" /> : <Moon className="w-4 h-4" />}
    </button>
  )
}
