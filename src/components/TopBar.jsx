import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, LogOut, Shield, Ticket, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import ThemeToggle from './ThemeToggle'

export default function TopBar({ totalBooked = 0, showTotalBooked = false }) {
  const { user, isAdmin, domainError, clearDomainError, openAuthPrompt, signOut } = useAuth()
  const navigate = useNavigate()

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
    <header className="sticky top-0 z-30 bg-[#F6F5F0]/95 dark:bg-[#0E0E0D]/95 backdrop-blur-md border-b border-[#E4E2DA] dark:border-[#2A2926]">
      <div className="max-w-xl mx-auto px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <Link
              to="/"
              className="text-[18.5px] sm:text-[20px] font-extrabold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-none whitespace-nowrap"
            >
              BPHC SHUTTLE
            </Link>
            {showTotalBooked && (
              <span
                id="top-total-booked-pill"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#0F6E4A] dark:text-[#10B981] whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] animate-pulse" />
                <span>
                  {totalBooked} {totalBooked === 1 ? 'seat' : 'seats'} booked
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle />

            {isAdmin && (
              <Link
                id="nav-admin-link"
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#272725] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] px-2.5 sm:px-3 py-2 text-[12.5px] font-semibold transition"
              >
                <Shield className="w-3.5 h-3.5 text-[#34D399] dark:text-[#0F6E4A]" />
                <span>Admin</span>
              </Link>
            )}

            <button
              id="nav-my-pass"
              type="button"
              onClick={handlePassClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#171716] hover:bg-[#FAF9F5] dark:hover:bg-[#22211F] border border-[#E4E2DA] dark:border-[#2A2926] px-2.5 sm:px-3 py-2 text-[13px] font-semibold text-[#141413] dark:text-[#F4F2EC] shadow-[0_1px_2px_rgba(20,20,19,0.04)] active:scale-[0.98] transition cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-[#141413] dark:text-[#F4F2EC]" />
              <span>My Pass</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#78756C] dark:text-[#9C9990]" />
            </button>
          </div>
        </div>

        <p className="text-[10px] sm:text-[10.5px] font-medium tracking-[0.065em] text-[#78756C] dark:text-[#9C9990] uppercase mt-1">
          BITS Pilani Hyderabad Campus • Student Transit
        </p>

        {user && (
          <div className="mt-2 pt-2 border-t border-[#EAE8E0] dark:border-[#232220] flex items-center justify-between gap-2 text-[11.5px] text-[#6B6860] dark:text-[#9C9990]">
            <span className="truncate font-mono-tabular">
              Signed in as{' '}
              <span className="text-[#141413] dark:text-[#F4F2EC] font-medium">{user.email}</span>
            </span>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1 text-[#6B6860] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC] font-medium shrink-0 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              Sign out
            </button>
          </div>
        )}
      </div>

      {domainError && (
        <div className="bg-[#FDECEC] dark:bg-[#C93B3B]/15 border-t border-[#F2C2C2] dark:border-[#C93B3B]/40">
          <div className="max-w-xl mx-auto px-4 py-2.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{domainError}</span>
            </div>
            <button
              type="button"
              onClick={clearDomainError}
              className="p-0.5 text-[#B91C1C]/70 dark:text-[#FCA5A5]/70 hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  )
}
