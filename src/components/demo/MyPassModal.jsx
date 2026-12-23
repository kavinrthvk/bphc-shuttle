import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Search, X } from 'lucide-react'
import { EASE_EDITORIAL } from '../../lib/motion'
import EmbossedBoardingPass from './EmbossedBoardingPass'

export default function MyPassModal({
  open,
  onClose,
  initialCode = '',
  bookings,
  myBookings,
  trips,
  preset,
  brand,
  accent,
  skin,
}) {
  const prefersReduced = useReducedMotion()
  const [query, setQuery] = useState('')
  const [selectedCode, setSelectedCode] = useState('')

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const quickPills = useMemo(() => {
    const mine = (myBookings || []).map((b) => ({ code: b.passCode, label: b.passCode }))
    const seen = new Set(mine.map((m) => m.code))
    const seeded = (preset.sampleLookupCodes || [])
      .filter((code) => !seen.has(code) && bookings.some((b) => b.passCode === code))
      .map((code) => ({ code, label: code }))
    return [...mine, ...seeded].slice(0, 3)
  }, [myBookings, preset.sampleLookupCodes, bookings])

  const activeQuery = query.trim()
  const activeCode = selectedCode || initialCode

  const matchedPass = useMemo(() => {
    const raw = (activeQuery || activeCode).trim().toLowerCase().replace(/^#/, '')
    if (raw) {
      const exact = bookings.find(
        (b) =>
          b.passCode.toLowerCase() === raw ||
          b.passCode.toLowerCase().endsWith(raw) ||
          b.phone.toLowerCase() === raw ||
          b.passCode.toLowerCase().includes(raw) ||
          b.phone.includes(raw) ||
          b.passengerName.toLowerCase().includes(raw)
      )
      if (exact) return exact
      if (activeQuery) return null
    }
    if (myBookings?.[0]) return myBookings[0]
    const defaultCode = preset.hero.floatingPass.code
    return bookings.find((b) => b.passCode === defaultCode) || bookings[0] || null
  }, [activeQuery, activeCode, bookings, myBookings, preset.hero.floatingPass.code])

  const matchedTrip = useMemo(() => {
    if (!matchedPass) return trips[0] || null
    return trips.find((t) => t.id === matchedPass.tripId) || trips[0] || null
  }, [matchedPass, trips])

  const isWedding = !preset.paymentRequired
  const isGrotesk = skin.headingStyle === 'grotesk'

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="my-pass-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/76 backdrop-blur-[6px] overscroll-contain"
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] max-h-[92svh] overflow-y-auto rounded-2xl border border-white/[0.12] p-5 sm:p-6 text-[#F7F5F0] shadow-[0_32px_90px_rgba(0,0,0,0.85)] backdrop-blur-2xl space-y-5"
            style={{ backgroundColor: skin.surfaceBg }}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.14em] text-white/55">
                  {isWedding ? 'Guest Shuttle Pass' : 'Digital Boarding Pass'}
                </p>
                <h2
                  id="my-pass-modal-title"
                  className={`mt-0.5 text-[#F7F5F0] ${
                    isGrotesk
                      ? 'font-sans text-[22px] font-semibold tracking-[-0.02em]'
                      : 'font-editorial text-[30px] font-normal leading-none'
                  }`}
                >
                  My Pass
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close pass lookup"
                className="p-2 rounded-[6px] border border-white/[0.12] hover:border-white/[0.24] text-white/70 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Lookup Input + 3 Quick Chips */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="input-pass-lookup"
                  type="text"
                  spellCheck={false}
                  autoComplete="off"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Enter pass code (e.g. ${preset.hero.floatingPass.code}) or mobile…`}
                  aria-label="Enter pass code or mobile number"
                  className="w-full rounded-[8px] border border-white/[0.12] hover:border-white/[0.24] pl-10 pr-4 py-2.5 font-mono-tabular text-[13px] text-[#F7F5F0] placeholder:text-white/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/65 transition-colors"
                  style={{ backgroundColor: skin.pageBg }}
                />
              </div>

              {quickPills.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-white/45">
                    Saved
                  </span>
                  {quickPills.map((pill) => {
                    const selected = matchedPass?.passCode === pill.code
                    return (
                      <button
                        key={pill.code}
                        type="button"
                        onClick={() => {
                          setQuery('')
                          setSelectedCode(pill.code)
                        }}
                        className={`whitespace-nowrap font-mono-tabular text-[11.5px] pb-0.5 border-b transition-colors cursor-pointer ${
                          selected
                            ? 'text-[#F7F5F0] border-[#F7F5F0]'
                            : 'text-white/55 border-transparent hover:text-white/85'
                        }`}
                      >
                        {pill.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Pass Preview */}
            {matchedPass ? (
              <EmbossedBoardingPass
                booking={matchedPass}
                trip={matchedTrip}
                brand={brand}
                accentHex={accent.hex}
                skin={skin}
                hidePrice={isWedding}
                showActions
                compact
              />
            ) : (
              <div
                className="rounded-xl border border-white/[0.12] p-7 text-center space-y-1.5"
                style={{ backgroundColor: skin.pageBg }}
              >
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-white/55">
                  No Pass Found
                </p>
                <p className="text-[13.5px] text-white/70">
                  No entry matched &ldquo;{query}&rdquo;.
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
