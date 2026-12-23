import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import QRCode from 'qrcode'
import { Check, ChevronDown } from 'lucide-react'
import CursorSpotlightCard from '../CursorSpotlightCard'
import RollingNumber from '../RollingNumber'

function ConfirmCheckBadge({ className = '', reducedMotion }) {
  return (
    <motion.span
      initial={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
      animate={reducedMotion ? { scale: 1, opacity: 1 } : { scale: [0, 1.15, 1], opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={
        reducedMotion
          ? { duration: 0.01 }
          : { duration: 0.36, times: [0, 0.65, 1], ease: 'easeOut' }
      }
      aria-hidden="true"
      className={`inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#22C55E] text-white shadow-[0_6px_16px_rgba(34,197,94,0.45)] pointer-events-none ${className}`}
    >
      <Check className="w-3.5 h-3.5 stroke-[2.8]" />
    </motion.span>
  )
}

function TrekRouteCard({ trip, selected, orderClass = '', reducedMotion, onSelect, onBook }) {
  const canBook = trip.bookingsOpen && trip.remainingSeats > 0
  const fillPct =
    trip.capacity > 0
      ? Math.max(8, Math.min(100, Math.round((trip.remainingSeats / trip.capacity) * 100)))
      : 0

  return (
    <article
      data-trip-card={trip.id}
      onMouseEnter={() => onSelect(trip.id)}
      onClick={() => {
        onSelect(trip.id)
        if (canBook) onBook(trip.id)
      }}
      className={`relative rounded-2xl p-5 flex flex-col justify-between gap-5 backdrop-blur-xl transition-[background-color,border-color,color,box-shadow] duration-250 cursor-pointer border ${orderClass} ${
        selected
          ? 'bg-[rgba(245,241,232,0.92)] border-[#1C1917]/[0.12] text-[#111111] shadow-[0_20px_48px_-14px_rgba(0,0,0,0.45)]'
          : 'bg-[rgba(16,20,18,0.72)] border-white/[0.12] text-[#F7F5F0] hover:border-white/[0.24] shadow-[0_18px_42px_-16px_rgba(0,0,0,0.5)]'
      }`}
    >
      {/* Spring-animated green confirmation badge */}
      <AnimatePresence>
        {selected && (
          <ConfirmCheckBadge
            key={`check-${trip.id}`}
            reducedMotion={reducedMotion}
            className="absolute -top-2 -right-2 z-20"
          />
        )}
      </AnimatePresence>

      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono-tabular text-[10px] uppercase tracking-[0.14em] ${
              selected ? 'text-[#57534E]' : 'text-white/55'
            }`}
          >
            Route
          </span>
          <span
            className={`font-mono-tabular text-[11px] whitespace-nowrap ${
              selected ? 'text-[#44403C]' : 'text-white/65'
            }`}
          >
            {trip.departureTime} · {trip.departureDate.replace(/^[A-Za-z]+,\s*/, '')}
          </span>
        </div>

        <h3 className="mt-2 font-sans text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] leading-tight">
          {trip.routeTitle}
        </h3>
      </div>

      <div className="flex items-end justify-between gap-4">
        <div className="flex-1 min-w-0 space-y-2">
          <div
            className={`h-[4px] w-full rounded-full overflow-hidden ${
              selected ? 'bg-[#1C1917]/[0.12]' : 'bg-white/[0.14]'
            }`}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${canBook ? fillPct : 0}%`,
                backgroundColor: selected ? '#16A34A' : '#4ADE80',
              }}
            />
          </div>
          <p
            className={`font-mono-tabular text-[11.5px] ${
              selected ? 'text-[#44403C]' : 'text-white/70'
            }`}
          >
            {!trip.bookingsOpen
              ? 'Closed'
              : trip.remainingSeats === 0
                ? 'Full'
                : trip.effectiveShowLiveCount
                  ? `${trip.remainingSeats} of ${trip.capacity} Open`
                  : trip.availabilityLabel}
          </p>
        </div>

        <button
          type="button"
          disabled={!canBook}
          onClick={(e) => {
            e.stopPropagation()
            onSelect(trip.id)
            if (canBook) onBook(trip.id)
          }}
          className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            selected
              ? 'border border-[#1C1917]/30 text-[#111111] hover:bg-[#111111] hover:text-[#F7F5F0]'
              : 'bg-[#F5F1E8] text-[#111111] hover:bg-white'
          }`}
        >
          {!trip.bookingsOpen ? 'Closed' : trip.remainingSeats === 0 ? 'Full' : 'Select'}
        </button>
      </div>
    </article>
  )
}

export default function TreksCockpit({
  trips,
  activeTrip,
  dockedPass,
  brandName,
  storefront,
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
    offset: ['start end', 'center center'],
  })

  const bentoY = useTransform(scrollYProgress, [0, 0.85], [44, 0])
  const bentoOpacity = useTransform(scrollYProgress, [0, 0.72], [0.22, 1])

  const passCode = dockedPass?.passCode || 'TRK-7305'
  const passRoute = activeTrip?.routeTitle || 'HYD → GOKARNA'
  const passMeta = activeTrip
    ? `${activeTrip.departureTime} · ${activeTrip.boardingGate.split('·')[0].trim()}`
    : '09:30 PM · Bay 02'

  const scheduleHeading = storefront?.scheduleHeading || 'Weekend departures.'
  const scheduleSubtitle =
    storefront?.scheduleSubtitle ?? 'Overnight coaches with live seat tracking.'
  const cabinTitle = storefront?.cabinTitle || '24-Seater Volvo Sleeper'
  const cabinDescription = storefront?.cabinDescription ?? '2×1 Reclining Cabin'
  const cabinPhoto = resolvedInteriorPhoto || '/demo/coach-volvo-interior.jpg'

  useEffect(() => {
    let active = true
    const payload = JSON.stringify({
      brand: brandName,
      pass: passCode,
      route: passRoute,
    })
    QRCode.toDataURL(payload, {
      width: 196,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0B0B0C', light: '#F7F5F0' },
    })
      .then((url) => {
        if (active) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [brandName, passCode, passRoute])

  const firstTrip = trips[0]
  const restTrips = trips.slice(1)

  return (
    <section
      id="departures"
      ref={sectionRef}
      className="relative z-10 min-h-svh flex flex-col justify-center pt-24 pb-10 sm:pt-28 sm:pb-12"
    >
      <motion.div
        style={prefersReduced ? undefined : { y: bentoY, opacity: bentoOpacity }}
        className="max-w-[1280px] w-full mx-auto px-5 sm:px-8 will-change-transform"
      >
        {/* Minimal Header over Sticky Pinned Video Backdrop */}
        <div className="mb-5">
          <h2 className="font-editorial text-[36px] sm:text-[44px] font-normal leading-[1.02] text-[#F7F5F0]">
            {scheduleHeading}
          </h2>
          {scheduleSubtitle && (
            <p className="mt-1.5 text-[14.5px] text-white/75">
              {scheduleSubtitle}
            </p>
          )}
        </div>

        {/* Unified Glass Bento Grid (Mobile order: 3 route cards -> QR Pass -> Volvo Cabin) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left / Center 2x2 Compact Grid */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Slot 1: Primary Route Card */}
            {firstTrip && (
              <TrekRouteCard
                trip={firstTrip}
                selected={activeTrip?.id === firstTrip.id}
                orderClass="order-1"
                reducedMotion={Boolean(prefersReduced)}
                onSelect={onSelectTrip}
                onBook={onBookTrip}
              />
            )}

            {/* Slot 2 (desktop) / Slot 4 (mobile after all 3 routes): Active QR Boarding Pass */}
            <div className="relative order-4 sm:order-2 flex">
              <AnimatePresence mode="popLayout">
                <ConfirmCheckBadge
                  key={`pass-check-${activeTrip?.id || 'default'}`}
                  reducedMotion={Boolean(prefersReduced)}
                  className="absolute -top-2 -right-2 z-20"
                />
              </AnimatePresence>

              <CursorSpotlightCard
                enableTilt={true}
                reducedMotion={Boolean(prefersReduced)}
                className="w-full rounded-2xl border-white/[0.12] shadow-[0_22px_50px_-14px_rgba(0,0,0,0.6)] flex"
                innerClassName="w-full flex"
                style={{ backgroundColor: 'rgba(16, 20, 18, 0.78)' }}
              >
                <button
                  type="button"
                  onClick={() => onInspectPass?.(passCode)}
                  data-testid="docked-pass-treks"
                  className="w-full text-left p-5 flex items-center justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-2xl"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-white/55">
                      Boarding Pass
                    </p>
                    <p className="font-sans text-[19px] font-semibold tracking-[-0.02em] text-[#F7F5F0] truncate">
                      {passRoute}
                    </p>
                    <p className="font-mono-tabular text-[11.5px] text-white/70 truncate">
                      {passMeta}
                    </p>
                    <div className="pt-2 flex items-center gap-4 font-mono-tabular text-[11.5px]">
                      <div>
                        <span className="block text-[9.5px] uppercase tracking-[0.12em] text-white/45">
                          Pass
                        </span>
                        <span translate="no" className="text-[#F7F5F0] font-medium">
                          {passCode}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9.5px] uppercase tracking-[0.12em] text-white/45">
                          Status
                        </span>
                        <span className="text-[#86EFAC] font-medium">Confirmed</span>
                      </div>
                    </div>
                  </div>

                  {/* Vertical perforation + QR */}
                  <div className="pl-4 border-l border-dashed border-white/[0.16] flex flex-col items-center gap-1.5 shrink-0">
                    <div className="rounded-[8px] bg-[#F7F5F0] p-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.38)]">
                      {qrUrl ? (
                        <img
                          src={qrUrl}
                          alt={`Boarding QR pass ${passCode}`}
                          width={76}
                          height={76}
                          className="w-[74px] h-[74px] block"
                        />
                      ) : (
                        <div className="w-[74px] h-[74px] bg-[#E8E5DE]" />
                      )}
                    </div>
                    <span className="font-mono-tabular text-[10px] text-[#86EFAC]">
                      Confirmed
                    </span>
                  </div>
                </button>
              </CursorSpotlightCard>
            </div>

            {/* Remaining Route Cards (Kudremukh, Coorg, plus any added by admin) */}
            {restTrips.map((trip, idx) => (
              <TrekRouteCard
                key={trip.id}
                trip={trip}
                selected={activeTrip?.id === trip.id}
                orderClass={
                  idx === 0 ? 'order-2 sm:order-3' : idx === 1 ? 'order-3 sm:order-4' : 'order-5'
                }
                reducedMotion={Boolean(prefersReduced)}
                onSelect={onSelectTrip}
                onBook={onBookTrip}
              />
            ))}
          </div>

          {/* Right Column: Tall Vertical Sleeper Cabin Showcase */}
          <div id="treks-cabin" className="scroll-mt-24 lg:col-span-4 flex">
            <button
              type="button"
              onClick={() => activeTrip && onViewCoach?.(activeTrip.id)}
              className="group relative w-full min-h-[300px] lg:min-h-full rounded-2xl overflow-hidden border border-white/[0.12] hover:border-white/[0.24] transition-colors text-left cursor-pointer shadow-[0_24px_56px_-16px_rgba(0,0,0,0.65)]"
              aria-label="Inspect Volvo sleeper cabin"
            >
              <img
                src={cabinPhoto}
                alt={cabinTitle}
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/15 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.14em] text-[#F7F5F0]">
                  {cabinTitle}
                </p>
                {cabinDescription && (
                  <p className="text-[12.5px] text-white/70 mt-0.5">{cabinDescription}</p>
                )}
              </div>
            </button>
          </div>
        </div>

        {/* Bottom Anchored Frosted Quick-Booking Bar with Rolling-Digit Seat Counter */}
        {activeTrip && (
          <CursorSpotlightCard
            reducedMotion={Boolean(prefersReduced)}
            className="mt-4 w-full rounded-xl border-white/[0.12] shadow-[0_20px_54px_rgba(0,0,0,0.5)]"
            innerClassName="px-4 py-3.5 sm:px-6 sm:py-4"
            style={{ backgroundColor: 'rgba(16, 20, 18, 0.78)' }}
          >
            <div className="grid grid-cols-2 md:grid-cols-12 gap-3.5 sm:gap-4 items-center">
              <div className="col-span-2 md:col-span-4 min-w-0">
                <label
                  htmlFor="treks-cockpit-route"
                  className="block font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-white/55 mb-0.5"
                >
                  Route
                </label>
                <div className="relative inline-flex items-center w-full">
                  <select
                    id="treks-cockpit-route"
                    value={activeTrip.id}
                    onChange={(e) => onSelectTrip(e.target.value)}
                    className="w-full appearance-none bg-transparent pr-7 py-0.5 text-[14.5px] font-medium text-[#F7F5F0] focus-visible:outline-none cursor-pointer"
                  >
                    {trips.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#121513] text-[#F7F5F0]">
                        {t.routeTitle}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-white/65 pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="col-span-1 md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/[0.12]">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-white/55">
                  Departure
                </p>
                <p className="font-mono-tabular text-[13px] sm:text-[14px] font-medium text-[#F7F5F0] mt-0.5 truncate">
                  {activeTrip.departureDate} · {activeTrip.departureTime}
                </p>
              </div>

              <div className="col-span-1 md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/[0.12]">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-white/55">
                  Seats Available
                </p>
                <div className="mt-0.5 flex items-center gap-2 text-[13px] sm:text-[14px] font-medium text-[#F7F5F0]">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor:
                        !activeTrip.bookingsOpen || activeTrip.remainingSeats === 0
                          ? '#E07A5F'
                          : '#4ADE80',
                    }}
                  />
                  {!activeTrip.bookingsOpen ? (
                    <span>Closed</span>
                  ) : activeTrip.remainingSeats === 0 ? (
                    <span>Full</span>
                  ) : activeTrip.effectiveShowLiveCount ? (
                    <span className="inline-flex items-baseline gap-1 font-mono-tabular truncate">
                      <RollingNumber
                        value={activeTrip.remainingSeats}
                        className="font-semibold text-[#F7F5F0]"
                      />
                      <span className="text-white/70">of {activeTrip.capacity} Open</span>
                    </span>
                  ) : (
                    <span>{activeTrip.availabilityLabel}</span>
                  )}
                </div>
              </div>

              <div className="col-span-2 md:col-span-2 flex md:justify-end">
                <button
                  type="button"
                  disabled={!activeTrip.bookingsOpen || activeTrip.remainingSeats === 0}
                  onClick={() => onBookTrip(activeTrip.id)}
                  className="w-full md:w-auto whitespace-nowrap rounded-[6px] bg-[#F5F1E8] hover:bg-white text-[#111111] px-6 py-2.5 text-[13.5px] font-semibold transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Reserve
                </button>
              </div>
            </div>
          </CursorSpotlightCard>
        )}
      </motion.div>
    </section>
  )
}
