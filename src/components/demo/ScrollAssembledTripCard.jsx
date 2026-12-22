import { motion, useTransform } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { formatINR } from '../../data/demoPresets'
import { EASE_EDITORIAL } from '../../lib/motion'
import CursorSpotlightCard from './CursorSpotlightCard'

export default function ScrollAssembledTripCard({
  trip,
  index,
  scrollYProgress,
  prefersReduced,
  skin,
  isGrotesk,
  isWedding,
  onHover,
  onBook,
  onViewCoach,
}) {
  const slot = index % 3
  const yStart = slot === 0 ? 100 : slot === 1 ? 145 : 190
  const xStart = slot === 0 ? -24 : slot === 2 ? 24 : 0
  const rotateStart = slot === 0 ? -2 : slot === 2 ? 2 : 0
  const scaleStart = slot === 1 ? 0.91 : 0.94

  const y = useTransform(scrollYProgress, [0, 1], [yStart, 0])
  const x = useTransform(scrollYProgress, [0, 1], [xStart, 0])
  const rotate = useTransform(scrollYProgress, [0, 1], [rotateStart, 0])
  const scale = useTransform(scrollYProgress, [0, 1], [scaleStart, 1])

  const canBook = trip.bookingsOpen && trip.remainingSeats > 0
  const fillRatio = Math.max(0.03, Math.min(1, trip.occupancyPct / 100))
  const photoSrc = trip.cardImage || trip.exteriorPhoto

  return (
    <motion.article
      data-trip-id={trip.id}
      onMouseEnter={() => onHover?.(trip.id)}
      style={prefersReduced ? undefined : { y, x, rotate, scale }}
      className="h-full will-change-transform"
    >
      <CursorSpotlightCard
        reducedMotion={Boolean(prefersReduced)}
        className="h-full"
        innerClassName="h-full flex flex-col justify-between p-4 sm:p-5"
        style={{ backgroundColor: skin.glassCardBg }}
      >
        {/* Clickable Visual Editorial Card Trigger */}
        <button
          type="button"
          disabled={!canBook}
          onClick={() => {
            if (canBook) onBook?.(trip.id)
          }}
          className="w-full text-left flex-1 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75 rounded-[8px] cursor-pointer disabled:cursor-not-allowed"
        >
          {/* Clean 4:3 Destination Photograph — Zero Cluttered Corner Badges */}
          <div className="relative aspect-[4/3] w-full rounded-[8px] overflow-hidden border border-white/[0.11] bg-black">
            <img
              src={photoSrc}
              alt={`${trip.routeTitle} — ${trip.corridor}`}
              width={800}
              height={600}
              className="w-full h-full object-cover origin-[30%_30%] scale-[1.08] transition-transform duration-700 ease-out group-hover:scale-[1.14]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/25 to-transparent"
            />
            <div className="absolute inset-x-3.5 bottom-3 flex items-baseline justify-between gap-2">
              <span className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#F7F5F0]">
                {trip.departureDate}
              </span>
              <span className="font-mono-tabular text-[11px] text-white/75">
                {trip.duration}
              </span>
            </div>
          </div>

          {/* Clean Editorial Metadata Below Photograph */}
          <div className="pt-5 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div>
                <h3
                  className={`text-[#F7F5F0] transition-colors group-hover:text-white ${
                    isGrotesk
                      ? 'font-sans font-semibold text-[21px] tracking-[-0.02em]'
                      : 'font-editorial font-normal text-[30px] leading-[1.06]'
                  }`}
                >
                  {trip.routeTitle}
                </h3>
                <p className="text-[13px] text-white/55 mt-1">
                  {trip.departureTime} → {trip.arrivalTime} · {trip.vehicle}
                </p>
              </div>

              {/* Clean Inline Typographic Pickups Separated by Fine Middots */}
              <p className="text-[13px] text-white/75 leading-relaxed">
                {trip.pickupPoints.join(' · ')}
              </p>
            </div>

            {/* Lower Seat Availability + Animated ScaleX Occupancy Hairline */}
            <div className="space-y-2.5 pt-1">
              {trip.effectiveShowLiveCount ? (
                <>
                  <div className="flex items-center justify-between font-mono-tabular text-[12px]">
                    <span className="text-[#F7F5F0]" data-testid="live-seat-count">
                      {canBook
                        ? `${trip.remainingSeats} of ${trip.capacity} seats open`
                        : trip.availabilityLabel}
                    </span>
                    <span className="text-white/55">{trip.occupancyPct}%</span>
                  </div>
                  <div className="h-[2px] w-full bg-white/10 overflow-hidden">
                    <motion.div
                      initial={prefersReduced ? { scaleX: fillRatio } : { scaleX: 0 }}
                      whileInView={{ scaleX: fillRatio }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={{ duration: 0.75, ease: EASE_EDITORIAL }}
                      className="h-full w-full origin-left"
                      style={{
                        backgroundColor:
                          trip.remainingSeats <= 4 ? '#E08B6B' : '#F7F5F0',
                      }}
                    />
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between font-mono-tabular text-[12px]">
                  <span className="text-[#B6E5CB]" data-testid="hidden-seat-status">
                    {trip.availabilityLabel}
                  </span>
                  <span className="text-white/55">{trip.capacity}-seat coach</span>
                </div>
              )}
            </div>
          </div>
        </button>

        {/* Architectural Footer Row */}
        <div className="mt-5 pt-4 border-t border-white/[0.11] flex items-center justify-between gap-3">
          <div className="min-w-0">
            {isWedding ? (
              <p className="text-[13.5px] font-medium text-[#F7F5F0]">Complimentary</p>
            ) : (
              <p className="font-mono-tabular text-[18px] font-semibold text-[#F7F5F0]">
                {formatINR(trip.price)}
                <span className="text-[12px] font-normal text-white/55"> / seat</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onViewCoach?.(trip.id)}
              className="text-[12.5px] text-white/65 hover:text-white transition-colors cursor-pointer"
            >
              View Coach
            </button>

            <button
              type="button"
              disabled={!canBook}
              onClick={() => onBook?.(trip.id)}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] bg-[#F7F5F0] hover:bg-white text-[#111111] px-3.5 py-2 text-[12.5px] font-semibold active:scale-[0.98] transition-[background-color,transform] duration-150 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <span>
                {!trip.bookingsOpen
                  ? 'Closed'
                  : trip.remainingSeats === 0
                    ? 'Sold Out'
                    : isWedding
                      ? 'Confirm RSVP'
                      : 'Reserve'}
              </span>
              {canBook && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </CursorSpotlightCard>
    </motion.article>
  )
}
