import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Check, MapPin, ShieldCheck, Users, X } from 'lucide-react'
import { useDemo } from '../../context/DemoContext'
import { EASE_EDITORIAL } from '../../lib/motion'

export default function CoachMediaLightbox({ trip, onClose, onBook }) {
  const { skin, accent, preset } = useDemo()
  const prefersReduced = useReducedMotion()
  const [view, setView] = useState('exterior')

  useEffect(() => {
    if (!trip) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [trip, onClose])

  if (!trip) return null

  const activePhoto = view === 'interior' ? trip.interiorPhoto : trip.exteriorPhoto
  const activeCaption =
    view === 'interior'
      ? `${trip.vehicle} — Cabin Seating & Climate Control`
      : `${trip.vehicle} — Exterior Coach Profile`

  const canBook = trip.bookingsOpen && trip.remainingSeats > 0

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-[6px] overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coach-lightbox-title"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] rounded-[8px] overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.85)] text-[#F5F1E8] max-h-[92svh] flex flex-col"
        style={{
          backgroundColor: skin.surfaceBg,
          border: `1px solid ${skin.hairlineStrong}`,
        }}
      >
        {/* Header */}
        <div
          className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4 shrink-0"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <div className="min-w-0">
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
              style={{ color: accent.hex }}
            >
              Assigned Fleet · {trip.routeTitle}
            </p>
            <h2
              id="coach-lightbox-title"
              className={`mt-0.5 text-[22px] sm:text-[26px] leading-tight text-[#F5F1E8] truncate ${
                skin.headingStyle === 'editorial'
                  ? 'font-editorial font-medium'
                  : 'font-sans font-semibold tracking-[-0.02em]'
              }`}
            >
              {trip.vehicle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close coach gallery"
            className="p-2 rounded-[6px] text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F1E8]/60 shrink-0"
            style={{ border: `1px solid ${skin.hairline}` }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Media Switcher + Photo Stage */}
        <div className="overflow-y-auto overscroll-contain flex-1">
          <div className="relative aspect-[16/9] w-full bg-black overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.img
                key={activePhoto}
                src={activePhoto}
                alt={activeCaption}
                width={960}
                height={540}
                initial={{ opacity: 0.25 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0.25 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                className="w-full h-full object-cover scale-[1.14] origin-[24%_24%]"
              />
            </AnimatePresence>

            {/* Top-left photo toggle tabs */}
            <div className="absolute top-3.5 left-3.5 flex items-center gap-1 p-1 rounded-[6px] backdrop-blur-md bg-black/65 border border-white/15">
              {[
                { id: 'exterior', label: 'Exterior' },
                { id: 'interior', label: 'Cabin Interior' },
              ].map((tab) => {
                const active = view === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setView(tab.id)}
                    className={`relative whitespace-nowrap px-3 py-1.5 rounded-[4px] text-[12px] font-medium transition-colors cursor-pointer ${
                      active ? 'text-[#0D100E]' : 'text-[#D6D1C7] hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="lightbox-view-pill"
                        className="absolute inset-0 rounded-[4px] bg-[#F5F1E8]"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Bottom caption gradient */}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-5 py-3.5 flex items-center justify-between gap-3">
              <p className="text-[12.5px] text-[#E6E2D9] truncate">{activeCaption}</p>
              <span className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#B8B2A6] whitespace-nowrap shrink-0">
                {trip.capacity} Seats
              </span>
            </div>
          </div>

          {/* Specs & Details */}
          <div className="p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                className="rounded-[6px] px-3.5 py-3"
                style={{
                  backgroundColor: skin.surfaceRaised,
                  border: `1px solid ${skin.hairline}`,
                }}
              >
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                  <span>Vehicle Capacity</span>
                </p>
                <p className="font-mono-tabular text-[15px] font-semibold text-[#F5F1E8] mt-1">
                  {trip.capacity} Passengers
                </p>
              </div>

              <div
                className="rounded-[6px] px-3.5 py-3"
                style={{
                  backgroundColor: skin.surfaceRaised,
                  border: `1px solid ${skin.hairline}`,
                }}
              >
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                  <span>Boarding Bay</span>
                </p>
                <p className="text-[14px] font-medium text-[#F5F1E8] mt-1 truncate">
                  {trip.boardingGate}
                </p>
              </div>

              <div
                className="rounded-[6px] px-3.5 py-3"
                style={{
                  backgroundColor: skin.surfaceRaised,
                  border: `1px solid ${skin.hairline}`,
                }}
              >
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                  <span>Schedule</span>
                </p>
                <p className="font-mono-tabular text-[14px] font-medium text-[#F5F1E8] mt-1">
                  {trip.departureTime} → {trip.arrivalTime}
                </p>
              </div>
            </div>

            <div>
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#9A948A] mb-2.5">
                Onboard Specifications &amp; Amenities
              </p>
              <div className="flex flex-wrap gap-2">
                {(trip.specs || []).map((spec) => (
                  <span
                    key={spec}
                    className="inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-[12.5px] text-[#E6E2D9]"
                    style={{
                      backgroundColor: skin.surfaceRaised,
                      border: `1px solid ${skin.hairline}`,
                    }}
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: accent.hex }} aria-hidden="true" />
                    <span>{spec}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div
          className="px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: skin.pageBg,
            borderTop: `1px solid ${skin.hairline}`,
          }}
        >
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#9A948A]">
              {trip.effectiveShowLiveCount
                ? `${trip.remainingSeats} of ${trip.capacity} seats open`
                : trip.availabilityLabel}
            </p>
            <p className="text-[13px] text-[#D6D1C7] truncate mt-0.5">
              {trip.departureDate} · {trip.corridor}
            </p>
          </div>

          <button
            type="button"
            disabled={!canBook}
            onClick={() => {
              onClose()
              if (onBook) onBook(trip)
            }}
            className="whitespace-nowrap inline-flex items-center gap-2 rounded-[6px] px-4 py-2.5 text-[13px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 shrink-0"
            style={{
              backgroundColor: skin.ctaBg,
              color: skin.ctaInk,
            }}
          >
            <span>
              {!trip.bookingsOpen
                ? 'Bookings Closed'
                : trip.remainingSeats === 0
                  ? 'Sold Out'
                  : preset.paymentRequired
                    ? 'Reserve Seat'
                    : 'Confirm RSVP'}
            </span>
            {canBook && <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
