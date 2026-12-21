import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bus, Headset, Ticket } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { SPRING_SNAPPY } from '../lib/motion'

const NAV_ITEMS = [
  { id: 'bookings', path: '/book', matchPaths: ['/', '/book'], label: 'Bookings', icon: Bus },
  {
    id: 'pass',
    path: '/pass',
    matchPaths: ['/pass'],
    label: 'My Ticket',
    icon: Ticket,
    requiresAuth: true,
  },
  { id: 'support', path: '/support', matchPaths: ['/support'], label: 'Support', icon: Headset },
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
    <div className="md:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[356px] pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto grid grid-cols-3 gap-1 rounded-full bg-white/92 dark:bg-[#171716]/92 backdrop-blur-xl border border-[#E4E0D6] dark:border-[#2A2926] p-1.5 shadow-[0_12px_32px_rgba(28,25,20,0.12)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.62)]"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = item.matchPaths.some((p) =>
            p === '/' ? location.pathname === '/' : location.pathname.startsWith(p)
          )

          return (
            <button
              key={item.id}
              id={`bottom-nav-${item.id}`}
              type="button"
              onClick={() => handleSelect(item)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center justify-center gap-1.5 rounded-full py-2.5 px-2.5 text-[12px] font-semibold whitespace-nowrap transition-colors duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer ${
                active
                  ? 'text-white dark:text-[#141413]'
                  : 'text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#141413] dark:bg-[#F4F2EC] shadow-xs"
                />
              )}
              <Icon className="relative z-10 w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="relative z-10 truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
