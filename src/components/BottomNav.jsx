import { useLocation, useNavigate } from 'react-router-dom'
import { Bus, Headset, Ticket } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAV_ITEMS = [
  { id: 'bookings', path: '/', label: 'Bookings', icon: Bus },
  { id: 'pass', path: '/pass', label: 'My Ticket', icon: Ticket, requiresAuth: true },
  { id: 'support', path: '/support', label: 'Support', icon: Headset },
]

export default function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, openAuthPrompt } = useAuth()

  // Never show on /admin
  if (location.pathname.startsWith('/admin')) return null

  const handleSelect = (item) => {
    if (item.requiresAuth && !user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to view your boarding pass.',
        { action: 'pass' },
        '/pass'
      )
      return
    }
    navigate(item.path)
  }

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[356px] pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto grid grid-cols-3 gap-1 rounded-full bg-white/90 dark:bg-[#171716]/92 backdrop-blur-xl border border-[#E4E2DA] dark:border-[#2A2926] p-1.5 shadow-[0_10px_30px_rgba(20,20,19,0.12)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.6)]"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active =
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path)

          return (
            <button
              key={item.id}
              id={`bottom-nav-${item.id}`}
              type="button"
              onClick={() => handleSelect(item)}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 px-2.5 text-[12px] font-semibold whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer ${
                active
                  ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] shadow-xs'
                  : 'text-[#5C5A52] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
