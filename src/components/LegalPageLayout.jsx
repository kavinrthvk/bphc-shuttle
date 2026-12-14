import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import ThemeToggle from './ThemeToggle'

const LEGAL_LINKS = [
  { to: '/terms', label: 'Terms' },
  { to: '/refund-policy', label: 'Refund Policy' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/contact', label: 'Contact' },
]

export default function LegalPageLayout({
  eyebrow,
  title,
  subtitle,
  updatedLabel = 'Effective December 2026',
  children,
}) {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className="min-h-dvh bg-[#F6F5F0] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      {/* Minimal Sticky Top Bar with Back to / */}
      <header className="sticky top-0 z-30 bg-[#F6F5F0]/95 dark:bg-[#0E0E0D]/95 backdrop-blur-md border-b border-[#E4E2DA] dark:border-[#2A2926]">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 -ml-2 px-2.5 py-1.5 rounded-xl text-[13.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] hover:bg-[#ECEAE3] dark:hover:bg-[#1E1E1C] transition"
            aria-label="Back to BPHC Shuttle"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </Link>

          <Link
            to="/"
            className="text-[14.5px] font-extrabold tracking-tight text-[#141413] dark:text-[#F4F2EC]"
          >
            BPHC Shuttle
          </Link>

          <ThemeToggle className="!p-1.5" />
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 pt-7 pb-14 space-y-5">
        {/* Editorial Heading */}
        <div className="space-y-2 px-0.5">
          {eyebrow && (
            <div className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981]" />
              <span className="font-mono-tabular text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0F6E4A] dark:text-[#10B981]">
                {eyebrow}
              </span>
            </div>
          )}

          <h1 className="text-[24px] sm:text-[26px] font-extrabold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-tight">
            {title}
          </h1>

          {subtitle && (
            <p className="text-[13.5px] text-[#6B6860] dark:text-[#9C9990] leading-relaxed">
              {subtitle}
            </p>
          )}

          {updatedLabel && (
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[#8A877E] dark:text-[#7E7B73] pt-0.5">
              {updatedLabel}
            </p>
          )}
        </div>

        {/* Page Body */}
        {children}

        {/* Quiet Cross-Navigation Footer */}
        <footer className="pt-6 border-t border-[#E4E2DA] dark:border-[#2A2926]">
          <nav
            aria-label="Legal and support pages"
            className="flex items-center justify-center flex-wrap gap-x-3 gap-y-1.5 text-[12px] text-[#78756C] dark:text-[#9C9990]"
          >
            {LEGAL_LINKS.map((item, idx) => {
              const isCurrent = pathname === item.to
              return (
                <span key={item.to} className="inline-flex items-center gap-3">
                  {idx > 0 && (
                    <span className="text-[#C8C5BA] dark:text-[#3A3935]" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <Link
                    to={item.to}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`transition ${
                      isCurrent
                        ? 'font-semibold text-[#141413] dark:text-[#F4F2EC]'
                        : 'hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                    }`}
                  >
                    {item.label}
                  </Link>
                </span>
              )
            })}
          </nav>
          <p className="mt-2.5 text-center font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A978E] dark:text-[#6E6B64]">
            BPHC Shuttle · BITS Pilani, Hyderabad Campus
          </p>
        </footer>
      </main>
    </div>
  )
}
