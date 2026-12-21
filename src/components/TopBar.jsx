import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, LogOut, Shield, Ticket, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import ThemeToggle from './ThemeToggle'

export default function TopBar({
  totalBooked = 0,
  showTotalBooked = false,
  maxWidthClass = 'max-w-xl',
}) {
  const { user, isAdmin, domainError, clearDomainError, openAuthPrompt, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const isBookActive = location.pathname === '/book'
  const isSupportActive = location.pathname.startsWith('/support')

  const handlePassClick = () => {
    if (!user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to view your boarding pass.',
        { action: 'pass' },
        '/pass'
      )
      return
    }
    navigate('/pass')
  }

  return (
    <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 dark:bg-[#0E0E0D]/95 backdrop-blur-md border-b border-[#E4E0D6] dark:border-[#2A2926]">
      <div className={`${maxWidthClass} mx-auto px-4 sm:px-6 py-3.5`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <Link
              to="/"
              translate="no"
              className="text-[18px] sm:text-[19px] font-extrabold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-none whitespace-nowrap rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F4] dark:focus-visible:ring-offset-[#0E0E0D]"
            >
              BPHC SHUTTLE
            </Link>
            {showTotalBooked && (
              <span
                id="top-total-booked-pill"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 px-2.5 py-0.5 font-mono-tabular text-[12px] font-semibold text-[#0F6E4A] dark:text-[#10B981] whitespace-nowrap"
              >
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] animate-pulse"
                />
                <span>
                  {totalBooked} {totalBooked === 1 ? 'seat' : 'seats'} booked
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <nav aria-label="Desktop navigation" className="hidden md:flex items-center gap-1 mr-1">
              <Link
                to="/book"
                className={`rounded-lg px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] ${
                  isBookActive
                    ? 'text-[#141413] dark:text-[#F4F2EC] bg-[#ECE9E1] dark:bg-[#22211F]'
                    : 'text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC] hover:bg-[#EFECE3]/70 dark:hover:bg-[#1E1E1C]'
                }`}
              >
                Bookings
              </Link>
              <Link
                to="/support"
                className={`rounded-lg px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] ${
                  isSupportActive
                    ? 'text-[#141413] dark:text-[#F4F2EC] bg-[#ECE9E1] dark:bg-[#22211F]'
                    : 'text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC] hover:bg-[#EFECE3]/70 dark:hover:bg-[#1E1E1C]'
                }`}
              >
                Support
              </Link>
            </nav>

            <ThemeToggle />

            {isAdmin && (
              <Link
                id="nav-admin-link"
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#272725] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] px-2.5 sm:px-3 py-2 text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-[background-color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F4] dark:focus-visible:ring-offset-[#0E0E0D]"
              >
                <Shield
                  className="w-3.5 h-3.5 text-[#34D399] dark:text-[#0F6E4A] shrink-0"
                  aria-hidden="true"
                />
                <span>Admin</span>
              </Link>
            )}

            <button
              id="nav-my-pass"
              type="button"
              onClick={handlePassClick}
              className="group inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#171716] hover:bg-[#FAF8F4] dark:hover:bg-[#22211F] border border-[#E4E0D6] dark:border-[#2A2926] px-2.5 sm:px-3 py-2 text-[13px] font-semibold text-[#141413] dark:text-[#F4F2EC] shadow-[0_1px_2px_rgba(28,25,20,0.04)] whitespace-nowrap shrink-0 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F4] dark:focus-visible:ring-offset-[#0E0E0D] cursor-pointer"
            >
              <Ticket
                className="w-4 h-4 text-[#141413] dark:text-[#F4F2EC] shrink-0"
                aria-hidden="true"
              />
              <span>My Pass</span>
              <ArrowRight
                className="w-3.5 h-3.5 text-[#52504A] dark:text-[#A39F96] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <p className="text-[12px] font-medium tracking-[0.04em] text-[#52504A] dark:text-[#A39F96] mt-1">
          BITS Pilani Hyderabad Campus · Student Transit
        </p>

        {user && (
          <div className="mt-2 pt-2 border-t border-[#E8E4DA] dark:border-[#232220] flex items-center justify-between gap-2 text-[12px] text-[#52504A] dark:text-[#A39F96]">
            <span className="truncate font-mono-tabular">
              Signed in as{' '}
              <span className="text-[#141413] dark:text-[#F4F2EC] font-medium">{user.email}</span>
            </span>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC] font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>

      {domainError && (
        <div
          role="alert"
          className="error-shake bg-[#FDECEC] dark:bg-[#C93B3B]/15 border-t border-[#F2C2C2] dark:border-[#C93B3B]/40"
        >
          <div className={`${maxWidthClass} mx-auto px-4 sm:px-6 py-2.5 flex items-start justify-between gap-3`}>
            <div className="flex items-start gap-2 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-medium">{domainError}</span>
            </div>
            <button
              type="button"
              onClick={clearDomainError}
              className="p-0.5 rounded-md text-[#B91C1C]/80 dark:text-[#FCA5A5]/80 hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C] dark:focus-visible:ring-[#FCA5A5] cursor-pointer shrink-0"
              aria-label="Dismiss sign-in error"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
