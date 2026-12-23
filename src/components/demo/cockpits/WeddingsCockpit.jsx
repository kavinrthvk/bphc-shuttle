import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import QRCode from 'qrcode'
import { ArrowRight, Check, Heart, Users } from 'lucide-react'
import CursorSpotlightCard from '../CursorSpotlightCard'

const BAR_HEIGHTS = [7, 10, 13, 16, 19, 22, 25, 28]

function WeddingTicketCard({
  trip,
  index,
  selected,
  reducedMotion,
  onSelect,
  onBook,
}) {
  const openRatio = trip.capacity > 0 ? trip.remainingSeats / trip.capacity : 0
  const filledBars =
    !trip.bookingsOpen || trip.remainingSeats === 0
      ? 0
      : Math.max(1, Math.min(8, Math.ceil(openRatio * 8)))

  const canBook = trip.bookingsOpen && trip.remainingSeats > 0

  return (
    <motion.article
      initial={reducedMotion ? false : { opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={
        reducedMotion
          ? { duration: 0.01 }
          : { type: 'spring', stiffness: 240, damping: 26, delay: index * 0.12 }
      }
      onMouseEnter={() => onSelect(trip.id)}
      onClick={() => {
        onSelect(trip.id)
        if (canBook) onBook(trip.id)
      }}
      data-trip-card={trip.id}
      className={`group relative rounded-[14px] bg-[#FFFFFF] transition-[border-color,box-shadow,transform] duration-250 cursor-pointer will-change-transform ${
        selected
          ? 'border border-[#1C1917]/[0.26] shadow-[0_22px_50px_-20px_rgba(28,25,23,0.18)]'
          : 'border border-[#1C1917]/[0.09] shadow-[0_14px_34px_-18px_rgba(28,25,23,0.11)] hover:border-[#1C1917]/[0.2] hover:shadow-[0_20px_44px_-18px_rgba(28,25,23,0.15)]'
      }`}
    >
      <div className="p-6 pb-5">
        <div className="flex items-start justify-between gap-3 min-h-[60px]">
          <h3 className="font-editorial text-[25px] sm:text-[27px] leading-[1.08] font-medium text-[#1C1917]">
            {trip.routeTitle}
          </h3>
          <span
            aria-hidden="true"
            className="mt-0.5 shrink-0 w-7 h-7 rounded-full flex items-center justify-center border border-[#1C1917]/[0.09] text-[#57534E]"
          >
            {selected ? (
              <Check className="w-3.5 h-3.5 text-[#1C1917]" />
            ) : (
              <Heart className="w-3.5 h-3.5" />
            )}
          </span>
        </div>

        <p className="mt-2 font-mono-tabular text-[12.5px] text-[#57534E]">
          {trip.departureTime} · {trip.departureDate}
        </p>
      </div>

      {/* Subtle ticket perforation divider matching ivory canvas */}
      <div className="relative flex items-center h-4" aria-hidden="true">
        <span className="absolute -left-2 w-4 h-4 rounded-full bg-[#F4EFE6] border-r border-[#1C1917]/[0.09]" />
        <div className="w-full mx-4 border-t border-dashed border-[#1C1917]/[0.12]" />
        <span className="absolute -right-2 w-4 h-4 rounded-full bg-[#F4EFE6] border-l border-[#1C1917]/[0.09]" />
      </div>

      <div className="p-6 pt-4 space-y-5">
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-center gap-2 text-[12.5px] text-[#44403C]">
            <Users className="w-3.5 h-3.5 text-[#78716C] shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular">
              {!trip.bookingsOpen
                ? 'Closed'
                : trip.remainingSeats === 0
                  ? 'Full'
                  : trip.effectiveShowLiveCount
                    ? `${trip.remainingSeats} / ${trip.capacity} Seats Open`
                    : trip.availabilityLabel}
            </span>
          </div>

          {/* Animated 8-bar ascending vertical seat-availability meter */}
          <div
            aria-label={`${filledBars} of 8 seat availability`}
            className="flex items-end gap-[3px] h-7 shrink-0"
          >
            {BAR_HEIGHTS.map((h, i) => (
              <motion.span
                key={h}
                initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={
                  reducedMotion
                    ? { duration: 0.01 }
                    : {
                        duration: 0.34,
                        delay: index * 0.12 + 0.14 + i * 0.045,
                        ease: [0.22, 1, 0.36, 1],
                      }
                }
                className="w-[4px] rounded-[2px] origin-bottom"
                style={{
                  height: `${h}px`,
                  backgroundColor: i < filledBars ? '#44403C' : '#E7E5E4',
                }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          disabled={!canBook}
          onClick={(e) => {
            e.stopPropagation()
            onSelect(trip.id)
            if (canBook) onBook(trip.id)
          }}
          className="w-full inline-flex items-center justify-center gap-2 py-1 text-[13.5px] font-medium text-[#1C1917] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed group/btn"
        >
          <span className="border-b border-[#1C1917]/35 group-hover/btn:border-[#1C1917] pb-0.5 transition-colors">
            {!trip.bookingsOpen ? 'Closed' : trip.remainingSeats === 0 ? 'Full' : 'Select Transfer'}
          </span>
          {canBook && (
            <ArrowRight
              className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-0.5"
              aria-hidden="true"
            />
          )}
        </button>
      </div>
    </motion.article>
  )
}

export default function WeddingsCockpit({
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
    offset: ['start end', 'start start'],
  })

  const passX = useTransform(scrollYProgress, [0.15, 0.92], [100, 0])
  const passOpacity = useTransform(scrollYProgress, [0.15, 0.78], [0, 1])

  const passCode = dockedPass?.passCode || 'WED-0429'
  const displayPassLabel = `Pass #${passCode.replace(/^[A-Z]+-/, '')}`
  const passRoute = activeTrip?.routeTitle || 'Airport → Palace Courtyard'
  const passMeta = activeTrip
    ? `${activeTrip.departureDate} · ${activeTrip.departureTime}`
    : '26 Dec · 04:30 PM'

  const scheduleHeading = storefront?.scheduleHeading || 'Departure Schedule'
  const scheduleSubtitle = storefront?.scheduleSubtitle ?? 'Scheduled transfers for the celebration.'
  const cabinTitle = storefront?.cabinTitle || 'Executive Guest Cabin'
  const cabinDescription =
    storefront?.cabinDescription ??
    'Quilted tan leather captain chairs, chilled refreshments, and valet luggage care.'
  const cabinPhoto = resolvedInteriorPhoto || '/demo/coach-sprinter-interior.jpg'

  useEffect(() => {
    let active = true
    const payload = JSON.stringify({
      brand: brandName,
      pass: passCode,
      route: passRoute,
      access: 'Complimentary',
    })
    QRCode.toDataURL(payload, {
      width: 200,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1C1917', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [brandName, passCode, passRoute])

  return (
    <section
      id="departures"
      ref={sectionRef}
      className="relative z-10 min-h-svh flex flex-col justify-center bg-[#F4EFE6] text-[#1C1917] py-20 sm:py-24 overflow-x-clip"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 60% 45% at 18% 12%, rgba(255,255,255,0.65), transparent 70%), radial-gradient(ellipse 55% 40% at 88% 82%, rgba(235,227,213,0.7), transparent 72%)',
      }}
    >
      <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-8">
        {/* Centered Serif Header */}
        <div className="text-center max-w-[780px] mx-auto">
          <h2 className="font-editorial uppercase tracking-[0.06em] text-[34px] sm:text-[46px] font-normal leading-[1.06] text-[#1C1917]">
            {scheduleHeading}
          </h2>
          {scheduleSubtitle && (
            <p className="mt-2.5 text-[15px] text-[#57534E]">
              {scheduleSubtitle}
            </p>
          )}
        </div>

        {/* 3 Crisp Pure-White Elevated Ticket Cards (cascading upward left-to-right) */}
        <div className="mt-9 sm:mt-10 grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {trips.map((trip, index) => (
            <WeddingTicketCard
              key={trip.id}
              trip={trip}
              index={index}
              selected={activeTrip?.id === trip.id}
              reducedMotion={Boolean(prefersReduced)}
              onSelect={onSelectTrip}
              onBook={onBookTrip}
            />
          ))}
        </div>

        {/* Horizontal Bento Strip: Cabin Photo + Comfort Note + Scroll-Docking Frosted Guest Pass */}
        <div
          id="cabin-strip"
          className="scroll-mt-24 mt-7 sm:mt-8 rounded-[16px] bg-[#FFFFFF] border border-[#1C1917]/[0.09] shadow-[0_18px_48px_-18px_rgba(28,25,23,0.12)] grid grid-cols-1 lg:grid-cols-12 items-stretch overflow-visible"
        >
          {/* Left: Rounded Executive Cabin Photo */}
          <button
            type="button"
            onClick={() => activeTrip && onViewCoach?.(activeTrip.id)}
            className="lg:col-span-3 relative h-[220px] lg:h-auto lg:min-h-[214px] overflow-hidden rounded-t-[16px] lg:rounded-t-none lg:rounded-l-[16px] text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40"
            aria-label="Inspect guest cabin interior"
          >
            <img
              src={cabinPhoto}
              alt={cabinTitle}
              className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>

          {/* Center: Minimal 2-line cabin comfort note + Reserve */}
          <div className="lg:col-span-4 p-6 sm:p-7 flex flex-col justify-center gap-3">
            <h3 className="font-editorial text-[28px] leading-[1.1] font-medium text-[#1C1917]">
              {cabinTitle}
            </h3>
            {cabinDescription && (
              <p className="text-[14px] leading-relaxed text-[#57534E]">
                {cabinDescription}
              </p>
            )}
            <div className="pt-1">
              <button
                type="button"
                disabled={!activeTrip || !activeTrip.bookingsOpen || activeTrip.remainingSeats === 0}
                onClick={() => activeTrip && onBookTrip(activeTrip.id)}
                className="inline-flex items-center gap-2 text-[14px] font-medium text-[#1C1917] cursor-pointer disabled:opacity-40 group"
              >
                <span className="border-b border-[#1C1917]/40 group-hover:border-[#1C1917] pb-0.5 transition-colors">
                  Reserve
                </span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Right: Docking Frosted Espresso Guest Shuttle Pass gliding in from off-screen right */}
          <div className="lg:col-span-5 p-4 sm:p-5 flex items-center justify-center bg-[#FAF7F2] rounded-b-[16px] lg:rounded-b-none lg:rounded-r-[16px] lg:bg-transparent">
            <motion.div
              style={prefersReduced ? undefined : { x: passX, opacity: passOpacity }}
              className="w-full max-w-[420px] lg:-mr-5 will-change-transform"
            >
              <CursorSpotlightCard
                enableTilt={true}
                reducedMotion={Boolean(prefersReduced)}
                className="w-full rounded-[14px] border-white/[0.12] shadow-[0_22px_48px_-14px_rgba(28,25,23,0.42)]"
                style={{ backgroundColor: 'rgba(42, 35, 30, 0.92)' }}
              >
                <button
                  type="button"
                  onClick={() => onInspectPass?.(passCode)}
                  data-testid="docked-pass-weddings"
                  className="w-full text-left p-4 sm:p-5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-[14px]"
                >
                  <div className="flex items-start gap-4">
                    <div className="shrink-0 rounded-[8px] bg-[#FFFFFF] p-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
                      {qrUrl ? (
                        <img
                          src={qrUrl}
                          alt={`Guest shuttle QR pass ${passCode}`}
                          width={72}
                          height={72}
                          className="w-[68px] h-[68px] block"
                        />
                      ) : (
                        <div className="w-[68px] h-[68px] bg-[#EFECE3]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-white/65">
                        Guest Shuttle Pass
                      </p>
                      <p className="font-editorial text-[21px] leading-[1.12] text-[#F7F5F0]">
                        {passRoute}
                      </p>
                      <p className="text-[11.5px] text-white/70 font-mono-tabular">
                        Complimentary
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-dashed border-white/[0.18] flex items-center justify-between gap-2 font-mono-tabular text-[11.5px]">
                    <span className="text-white/70 truncate">{passMeta}</span>
                    <span translate="no" className="text-[#F7F5F0] font-semibold shrink-0">
                      {displayPassLabel}
                    </span>
                  </div>
                </button>
              </CursorSpotlightCard>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  )
}
