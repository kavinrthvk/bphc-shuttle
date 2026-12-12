import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, LogOut, Shield, Ticket, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function TopBar({ totalBooked = 0 }) {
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
    <header className="sticky top-0 z-30 bg-[#F6F5F0]/95 backdrop-blur-md border-b border-[#E4E2DA]">
      <div className="max-w-xl mx-auto px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <Link
              to="/"
              className="text-[18.5px] sm:text-[20px] font-extrabold tracking-tight text-[#141413] leading-none whitespace-nowrap"
            >
              BPHC SHUTTLE
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] border border-[#CBE7D7] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-[#0F6E4A] whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] animate-pulse" />
              {totalBooked} BOOKED
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <Link
                id="nav-admin-link"
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] hover:bg-[#272725] text-white px-3 py-2 text-[12.5px] font-semibold transition"
              >
                <Shield className="w-3.5 h-3.5 text-[#34D399]" />
                <span>Admin</span>
              </Link>
            )}

            <button
              id="nav-my-pass"
              type="button"
              onClick={handlePassClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-[#FAF9F5] border border-[#E4E2DA] px-3 py-2 text-[13px] font-semibold text-[#141413] shadow-[0_1px_2px_rgba(20,20,19,0.04)] active:scale-[0.98] transition cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-[#141413]" />
              <span>My Pass</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#78756C]" />
            </button>
          </div>
        </div>

        <p className="text-[10px] sm:text-[10.5px] font-medium tracking-[0.065em] text-[#78756C] uppercase mt-1">
          BITS Pilani Hyderabad Campus • Student Transit
        </p>

        {user && (
          <div className="mt-2 pt-2 border-t border-[#EAE8E0] flex items-center justify-between gap-2 text-[11.5px] text-[#6B6860]">
            <span className="truncate font-mono-tabular">
              Signed in as <span className="text-[#141413] font-medium">{user.email}</span>
            </span>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1 text-[#6B6860] hover:text-[#141413] font-medium shrink-0 cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              Sign out
            </button>
          </div>
        )}
      </div>

      {domainError && (
        <div className="bg-[#FDECEC] border-t border-[#F2C2C2]">
          <div className="max-w-xl mx-auto px-4 py-2.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 text-[13px] text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{domainError}</span>
            </div>
            <button
              type="button"
              onClick={clearDomainError}
              className="p-0.5 text-[#B91C1C]/70 hover:text-[#B91C1C] cursor-pointer"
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
