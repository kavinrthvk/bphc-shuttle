import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import QRCode from 'qrcode'
import { Check } from 'lucide-react'
import CursorSpotlightCard from '../CursorSpotlightCard'

function CharterRouteCard({ trip, index, selected, reducedMotion, onSelect, onBook }) {
  const canBook = trip.bookingsOpen && trip.remainingSeats > 0
  const isLow = trip.remainingSeats <= 5
  const fillRatio =
    trip.capacity > 0
      ? Math.max(0.08, Math.min(1, trip.remainingSeats / trip.capacity))
      : 0

  return (
    <article
      data-trip-card={trip.id}
      onMouseEnter={() => onSelect(trip.id)}
      onClick={() => {
        if (selected && canBook) {
          onBook(trip.id)
        } else {
          onSelect(trip.id)
        }
      }}
      className={`group rounded-xl bg-[#FFFFFF] text-[#111827] p-5 border transition-[border-color,box-shadow,transform] duration-200 cursor-pointer ${
        selected
          ? 'border-white shadow-[0_18px_38px_-14px_rgba(0,0,0,0.65)]'
          : 'border-[#1C1917]/[0.09] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.5)] hover:border-white'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-sans text-[18px] sm:text-[19px] font-semibold tracking-[-0.02em] leading-snug text-[#111827]">
            {trip.routeTitle}
          </h3>
          <p className="mt-1 font-mono-tabular text-[12px] text-[#64748B]">
            {trip.departureTime} · {trip.departureDate}
          </p>
        </div>

        <span
          aria-hidden="true"
          className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center transition-colors ${
            selected
              ? 'border-[#111827] bg-[#111827] text-white'
              : 'border-[#CBD5E1] text-transparent'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
        </span>
      </div>

      <div className="mt-4 pt-3.5 border-t border-[#1C1917]/[0.08] flex items-end justify-between gap-4">
        <div className="shrink-0">
          <p className="font-mono-tabular text-[9.5px] uppercase tracking-[0.12em] text-[#64748B]">
            Vehicle
          </p>
          <p className="text-[13px] font-semibold text-[#111827] mt-0.5 whitespace-nowrap">
            {trip.vehicle}
          </p>
        </div>

        {/* Animated seat-availability bar by default; swaps to crisp Book Seat button on hover or select */}
        <div className="flex-1 max-w-[200px] flex justify-end">
          <button
            type="button"
            disabled={!canBook}
            onClick={(e) => {
              e.stopPropagation()
              onSelect(trip.id)
              if (canBook) onBook(trip.id)
            }}
            className={`whitespace-nowrap rounded-[8px] border border-[#111827]/25 px-4 py-1.5 text-[12.5px] font-semibold text-[#111827] hover:bg-[#111827] hover:text-white transition-all cursor-pointer disabled:opacity-40 ${
              selected ? 'inline-flex' : 'hidden group-hover:inline-flex'
            }`}
          >
            {!trip.bookingsOpen ? 'Closed' : trip.remainingSeats === 0 ? 'Full' : 'Book Seat'}
          </button>

          <div
            className={`w-full space-y-1.5 ${
              selected ? 'hidden' : 'block group-hover:hidden'
            }`}
          >
            <p className="font-mono-tabular text-[11px] text-[#475569] text-right">
              {!trip.bookingsOpen
                ? 'Closed'
                : trip.remainingSeats === 0
                  ? 'Full'
                  : trip.effectiveShowLiveCount
                    ? `${trip.remainingSeats} of ${trip.capacity} Open`
                    : trip.availabilityLabel}
            </p>
            <div className="h-[6px] w-full rounded-full bg-[#E2E8F0] overflow-hidden">
              <motion.div
                initial={reducedMotion ? { scaleX: canBook ? fillRatio : 0 } : { scaleX: 0 }}
                whileInView={{ scaleX: canBook ? fillRatio : 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={
                  reducedMotion
                    ? { duration: 0.01 }
                    : { duration: 0.55, delay: 0.12 + index * 0.08, ease: [0.22, 1, 0.36, 1] }
                }
                className="h-full w-full rounded-full origin-left"
                style={{
                  backgroundColor: isLow ? '#E07A5F' : '#22C55E',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}

export default function ChartersCockpit({
  trips,
  activeTrip,
  dockedPass,
  brandName,
  storefront,
  resolvedExteriorPhoto,
  resolvedInteriorPhoto,
  onSelectTrip,
  onBookTrip,
  onInspectPass,
  onViewCoach,
}) {
  const prefersReduced = useReducedMotion()
  const sectionRef = useRef(null)
  const [qrUrl, setQrUrl] = useState('')

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'start start'],
  })

  // 1. Center column arrives first
  const centerY = useTransform(scrollYProgress, [0.12, 0.62], [36, 0])
  const centerOpacity = useTransform(scrollYProgress, [0.12, 0.62], [0.15, 1])

  // 2. Left & Right columns lock in from opposite sides
  const leftX = useTransform(scrollYProgress, [0.32, 0.9], [-72, 0])
  const leftOpacity = useTransform(scrollYProgress, [0.32, 0.9], [0, 1])
  const rightX = useTransform(scrollYProgress, [0.32, 0.9], [72, 0])
  const rightOpacity = useTransform(scrollYProgress, [0.32, 0.9], [0, 1])

  const passCode = dockedPass?.passCode || 'CHR-4092'
  const origin = activeTrip?.originCode || 'GACHIBOWLI'
  const dest = activeTrip?.destinationCode || 'RGIA'
  const depMeta = activeTrip
    ? `${activeTrip.departureDate} · ${activeTrip.departureTime}`
    : 'Mon, 29 Dec · 06:00 AM'

  const scheduleHeading = storefront?.scheduleHeading || 'Departure Schedule'
  const scheduleSubtitle = storefront?.scheduleSubtitle || ''
  const cabinTitle = storefront?.cabinTitle || 'Coach Interior'
  const cabinDescription = storefront?.cabinDescription || ''
  const exteriorPhoto = resolvedExteriorPhoto || '/demo/hero-charters.jpg'
  const interiorPhoto = resolvedInteriorPhoto || '/demo/coach-charter-interior.jpg'

  useEffect(() => {
    let active = true
    const payload = JSON.stringify({
      brand: brandName,
      pass: passCode,
      route: `${origin} → ${dest}`,
    })
    QRCode.toDataURL(payload, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0B0F14', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [brandName, passCode, origin, dest])

  return (
    <section
      id="departures"
      ref={sectionRef}
      className="relative z-10 min-h-svh flex flex-col justify-center bg-[#11161D] text-[#F7F5F0] py-20 sm:py-24 overflow-x-clip"
    >
      <div className="max-w-[1280px] w-full mx-auto px-5 sm:px-8">
        <h2 className="text-center font-sans font-semibold uppercase tracking-[0.06em] text-[26px] sm:text-[34px] text-white">
          {scheduleHeading}
        </h2>
        {scheduleSubtitle && (
          <p className="mt-2 text-center text-[14.5px] text-white/65">
            {scheduleSubtitle}
          </p>
        )}

        {/* 3-Column Architectural Cockpit (Mobile priority: Route cards -> QR Pass -> Coach Exterior/Interior) */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Column (desktop) / 3rd (mobile): Coach Exterior + Tall Coach Interior */}
          <motion.div
            id="charters-cabin"
            style={prefersReduced ? undefined : { x: leftX, opacity: leftOpacity }}
            className="scroll-mt-24 order-3 lg:order-1 lg:col-span-3 flex flex-col gap-3.5 will-change-transform"
          >
            <button
              type="button"
              onClick={() => activeTrip && onViewCoach?.(activeTrip.id)}
              className="group relative h-[140px] lg:h-[32%] rounded-xl overflow-hidden border border-white/[0.12] hover:border-white/[0.24] transition-colors text-left cursor-pointer"
              aria-label="Inspect charter coach exterior"
            >
              <img
                src={exteriorPhoto}
                alt="Executive charter coach exterior"
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent"
              />
              <span className="absolute left-3.5 bottom-2.5 font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-white/90">
                Coach Exterior
              </span>
            </button>

            <button
              type="button"
              onClick={() => activeTrip && onViewCoach?.(activeTrip.id)}
              className="group relative flex-1 min-h-[260px] rounded-xl overflow-hidden border border-white/[0.12] hover:border-white/[0.24] transition-colors text-left cursor-pointer"
              aria-label="Inspect charter coach interior"
            >
              <img
                src={interiorPhoto}
                alt={cabinTitle}
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/76 via-transparent to-transparent"
              />
              <div className="absolute inset-x-3.5 bottom-3">
                <span className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.14em] text-white/95">
                  {cabinTitle}
                </span>
                {cabinDescription && (
                  <span className="block text-[11.5px] text-white/75 mt-0.5 line-clamp-2">
                    {cabinDescription}
                  </span>
                )}
              </div>
            </button>
          </motion.div>

          {/* Center Column (desktop) / 1st (mobile): 3 Pure-White Horizontal Departure Cards */}
          <motion.div
            style={prefersReduced ? undefined : { y: centerY, opacity: centerOpacity }}
            className="order-1 lg:order-2 lg:col-span-5 flex flex-col justify-center gap-3.5 will-change-transform"
          >
            {trips.map((trip, index) => (
              <CharterRouteCard
                key={trip.id}
                trip={trip}
                index={index}
                selected={activeTrip?.id === trip.id}
                reducedMotion={Boolean(prefersReduced)}
                onSelect={onSelectTrip}
                onBook={onBookTrip}
              />
            ))}
          </motion.div>

          {/* Right Column (desktop) / 2nd (mobile): Large Live Frosted-Slate QR Boarding Pass */}
          <motion.div
            style={prefersReduced ? undefined : { x: rightX, opacity: rightOpacity }}
            className="order-2 lg:order-3 lg:col-span-4 flex will-change-transform"
          >
            <CursorSpotlightCard
              enableTilt={true}
              reducedMotion={Boolean(prefersReduced)}
              className="w-full rounded-2xl border-white/[0.12] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.68)] flex"
              innerClassName="w-full flex"
              style={{ backgroundColor: 'rgba(24, 32, 43, 0.85)' }}
            >
              <button
                type="button"
                onClick={() => onInspectPass?.(passCode)}
                data-testid="docked-pass-charters"
                className="w-full p-6 flex flex-col justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-2xl"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      translate="no"
                      className="font-mono-tabular text-[22px] font-semibold tracking-[0.04em] text-white"
                    >
                      {passCode}
                    </span>
                    <span className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#CBD5E1] px-2.5 py-1 rounded-[6px] bg-white/[0.08] border border-white/[0.12]">
                      {dest}
                    </span>
                  </div>

                  <p className="font-mono-tabular text-[13.5px] tracking-[0.04em] text-[#E2E8F0]">
                    {origin} → {dest}
                  </p>
                  <p className="font-mono-tabular text-[11.5px] text-[#94A3B8]">
                    {depMeta}
                  </p>
                </div>

                {/* Ticket perforation notches matching #11161D canvas */}
                <div className="relative -mx-6 flex items-center h-4" aria-hidden="true">
                  <span className="w-4 h-4 -ml-2 rounded-full bg-[#11161D] border-r border-white/[0.12]" />
                  <div className="flex-1 mx-3 border-t border-dashed border-white/[0.16]" />
                  <span className="w-4 h-4 -mr-2 rounded-full bg-[#11161D] border-l border-white/[0.12]" />
                </div>

                <div className="space-y-4">
                  <span className="inline-flex items-center gap-2 font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#86EFAC] px-2.5 py-1 rounded-[6px] bg-[#22C55E]/[0.14] border border-[#22C55E]/25">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] opacity-70" />
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#4ADE80]" />
                    </span>
                    Active
                  </span>

                  <div className="mx-auto w-fit rounded-xl bg-[#FFFFFF] p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
                    {qrUrl ? (
                      <img
                        src={qrUrl}
                        alt={`Live charter QR boarding pass ${passCode}`}
                        width={200}
                        height={200}
                        className="w-[196px] h-[196px] block"
                      />
                    ) : (
                      <div className="w-[196px] h-[196px] bg-[#E2E8F0]" />
                    )}
                  </div>
                </div>
              </button>
            </CursorSpotlightCard>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
