import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import {
  ArrowRight,
  ChevronDown,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { PRESET_ORDER, formatINR } from '../data/demoPresets'
import { useDemo } from '../context/DemoContext'
import { EASE_EDITORIAL } from '../lib/motion'
import BrandMark from '../components/demo/BrandMark'
import FloatingHeroPass from '../components/demo/FloatingHeroPass'
import RollingNumber from '../components/demo/RollingNumber'
import AnimatedRouteTrace from '../components/demo/AnimatedRouteTrace'
import FleetShowcaseSection from '../components/demo/FleetShowcaseSection'
import BrandCustomizerDrawer from '../components/demo/BrandCustomizerDrawer'
import DemoBookingDrawer from '../components/demo/DemoBookingDrawer'
import EmbossedBoardingPass from '../components/demo/EmbossedBoardingPass'
import CoachMediaLightbox from '../components/demo/CoachMediaLightbox'

export default function DemoLandingPage() {
  const {
    brand,
    accent,
    activePresetId,
    preset,
    skin,
    trips,
    bookings,
    myBookings,
    setActivePreset,
    resetDemo,
  } = useDemo()

  const [searchParams] = useSearchParams()
  const prefersReduced = useReducedMotion()
  const heroRef = useRef(null)

  const [scrolled, setScrolled] = useState(false)
  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [selectedQuickTripId, setSelectedQuickTripId] = useState('')
  const [hoveredTripId, setHoveredTripId] = useState('')
  const [bookingTripId, setBookingTripId] = useState(null)
  const [mediaTripId, setMediaTripId] = useState(null)
  const [lookupQuery, setLookupQuery] = useState('')
  const [activeLookupCode, setActiveLookupCode] = useState('')
  const [resetNotice, setResetNotice] = useState(false)

  // Floating navbar scroll transition (transparent over hero at scrollY < 40, frosted glass >= 40)
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest >= 40
    setScrolled((prev) => (prev === next ? prev : next))
  })

  // Sync URL ?preset=treks|weddings|charters cleanly without fighting BrandCustomizerDrawer
  const urlPreset = (searchParams.get('preset') || '').trim().toLowerCase()
  const appliedUrlPresetRef = useRef(null)
  useEffect(() => {
    if (PRESET_ORDER.includes(urlPreset) && appliedUrlPresetRef.current !== urlPreset) {
      appliedUrlPresetRef.current = urlPreset
      setActivePreset(urlPreset)
    }
  }, [urlPreset, setActivePreset])

  useEffect(() => {
    document.title = `${brand.name || 'YOUR BRAND'} — ${preset.label}`
  }, [brand.name, preset.label])

  // Signature scroll-linked curtain recession (scale 1 -> 0.94, bottom radius 0 -> 28px, subtle dim)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 0.94])
  const heroRadius = useTransform(scrollYProgress, [0, 0.85], [0, 28])
  const heroDimOpacity = useTransform(scrollYProgress, [0, 0.9], [0, 0.44])

  const quickTrip = useMemo(() => {
    return trips.find((t) => t.id === selectedQuickTripId) || trips[0] || null
  }, [trips, selectedQuickTripId])

  const traceTrip = useMemo(() => {
    return trips.find((t) => t.id === hoveredTripId) || quickTrip || trips[0] || null
  }, [trips, hoveredTripId, quickTrip])

  const activeBookingTrip = useMemo(
    () => trips.find((t) => t.id === bookingTripId) || null,
    [trips, bookingTripId]
  )

  const activeMediaTrip = useMemo(
    () => trips.find((t) => t.id === mediaTripId) || null,
    [trips, mediaTripId]
  )

  // My Pass lookup chips (3 subtle quick-preview passes)
  const quickLookupPills = useMemo(() => {
    const mine = myBookings.map((b) => ({
      code: b.passCode,
      label: b.passCode,
    }))
    const seen = new Set(mine.map((m) => m.code))
    const seeded = (preset.sampleLookupCodes || [])
      .filter((code) => !seen.has(code) && bookings.some((b) => b.passCode === code))
      .map((code) => ({ code, label: code }))
    return [...mine, ...seeded].slice(0, 3)
  }, [myBookings, preset.sampleLookupCodes, bookings])

  const matchedPass = useMemo(() => {
    const q = (lookupQuery || activeLookupCode).trim().toLowerCase()
    if (q) {
      const exact = bookings.find(
        (b) =>
          b.passCode.toLowerCase() === q ||
          b.phone.toLowerCase() === q ||
          b.passCode.toLowerCase().includes(q) ||
          b.phone.includes(q) ||
          b.passengerName.toLowerCase().includes(q)
      )
      if (exact) return exact
      if (lookupQuery.trim()) return null
    }
    if (myBookings[0]) return myBookings[0]
    const defaultCode = preset.hero.floatingPass.code
    return bookings.find((b) => b.passCode === defaultCode) || bookings[0] || null
  }, [lookupQuery, activeLookupCode, bookings, myBookings, preset.hero.floatingPass.code])

  const matchedPassTrip = useMemo(() => {
    if (!matchedPass) return trips[0] || null
    return trips.find((t) => t.id === matchedPass.tripId) || trips[0] || null
  }, [matchedPass, trips])

  const handleInspectPass = (code) => {
    setLookupQuery('')
    setActiveLookupCode(code)
    document
      .getElementById('my-pass')
      ?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' })
  }

  const handleScrollToDepartures = () => {
    document
      .getElementById('departures')
      ?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' })
  }

  const isGrotesk = skin.headingStyle === 'grotesk'
  const isWedding = !preset.paymentRequired

  return (
    <div
      className="min-h-svh text-[#F5F1E8] overflow-x-clip transition-colors duration-500"
      style={{ backgroundColor: skin.pageBg }}
    >
      {/* FLOATING TRANSPARENT NAVBAR — Pure Transparent over Hero Scrim at scrollY < 40, Frosted Glass at scrollY >= 40 */}
      <header
        data-scrolled={scrolled ? 'true' : 'false'}
        className="fixed top-0 inset-x-0 z-40 transition-[background-color,backdrop-filter,border-color] duration-300"
        style={
          scrolled
            ? {
                backgroundColor: skin.glassBg,
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
              }
            : {
                backgroundColor: 'transparent',
                borderBottom: '1px solid transparent',
              }
        }
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Left: Brand Monogram + YOUR BRAND */}
          <a
            href="#top"
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded-[4px]"
          >
            <BrandMark brand={brand} accent={accent} size="md" />
            <span
              translate="no"
              className="font-mono-tabular text-[13px] sm:text-[14px] font-semibold uppercase tracking-[0.2em] text-[#F5F1E8] truncate"
            >
              {brand.name || 'YOUR BRAND'}
            </span>
          </a>

          {/* Right: 4 Preset-Native Links + 1 Discreet Customize Brand Icon Button */}
          <div className="flex items-center gap-5 sm:gap-7 shrink-0">
            <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[14px]">
              <a
                href="#departures"
                className="text-[#EDEAE2]/88 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.departures}
              </a>
              <a
                href="#fleet"
                className="text-[#EDEAE2]/88 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.fleet}
              </a>
              <a
                href="#my-pass"
                className="text-[#EDEAE2]/88 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.pass}
              </a>
              <Link
                to={`/demo/admin?preset=${activePresetId}`}
                className="text-[#EDEAE2]/88 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.admin}
              </Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <Link
                to={`/demo/admin?preset=${activePresetId}`}
                className="md:hidden whitespace-nowrap text-[13px] font-medium text-[#F5F1E8]/90 hover:text-white px-2.5 py-1.5 rounded-[6px] transition-colors"
                style={{ border: '1px solid rgba(255,255,255,0.16)' }}
              >
                {preset.nav.admin}
              </Link>

              <button
                id="btn-open-customizer"
                type="button"
                onClick={() => setCustomizerOpen(true)}
                aria-label="Customize Brand"
                title="Customize Brand"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F1E8]/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* SECTION 1: FULL-BLEED LIVING HERO (100svh) WITH KEN BURNS + SCROLL CURTAIN RECESSION */}
      <section id="top" ref={heroRef} className="relative min-h-[100svh] flex flex-col">
        <motion.div
          style={
            prefersReduced
              ? undefined
              : {
                  scale: heroScale,
                  borderBottomLeftRadius: heroRadius,
                  borderBottomRightRadius: heroRadius,
                }
          }
          className="relative flex-1 min-h-[100svh] flex flex-col justify-between overflow-hidden origin-top"
        >
          {/* Full-Bleed Living Photographic Background (26s Framer Ken Burns Drift) */}
          <div className="absolute inset-0 z-0 overflow-hidden bg-black">
            <AnimatePresence mode="sync" initial={false}>
              <motion.img
                key={skin.heroImage}
                src={skin.heroImage}
                alt={skin.heroImageAlt}
                width={1440}
                height={900}
                fetchPriority="high"
                initial={{ opacity: 0.2, scale: 1.14 }}
                animate={
                  prefersReduced
                    ? { opacity: 1, scale: 1.14 }
                    : {
                        opacity: 1,
                        scale: [1.14, 1.2, 1.14],
                        x: ['0%', '-1.0%', '0%'],
                        y: ['0%', '-0.6%', '0%'],
                      }
                }
                exit={{ opacity: 0 }}
                transition={
                  prefersReduced
                    ? { duration: 0.5, ease: EASE_EDITORIAL }
                    : {
                        opacity: { duration: 0.65, ease: EASE_EDITORIAL },
                        scale: { duration: 26, ease: 'easeInOut', repeat: Infinity },
                        x: { duration: 26, ease: 'easeInOut', repeat: Infinity },
                        y: { duration: 26, ease: 'easeInOut', repeat: Infinity },
                      }
                }
                className="absolute inset-0 w-full h-full object-cover origin-[24%_26%]"
                style={{ objectPosition: skin.heroObjectPos }}
              />
            </AnimatePresence>

            {/* Seamless Top-Down Scrim for Floating Transparent Navbar */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/52 via-black/18 to-transparent"
            />
            {/* Directional Editorial Scrim */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ background: skin.heroScrim }}
            />
            {/* Soft bottom fade for quick-bar legibility */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/65 via-black/25 to-transparent"
            />
            {/* Scroll-linked recession dimming veil */}
            {!prefersReduced && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-black"
                style={{ opacity: heroDimOpacity }}
              />
            )}
          </div>

          {/* Hero Foreground Content */}
          <div className="relative z-10 flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-5 sm:pb-7 flex flex-col justify-between gap-6">
            {/* Upper Split: Monumental Headline Left + Floating Frosted QR Pass Lower-Right */}
            <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pt-4 sm:pt-6">
              <div className="lg:col-span-7 max-w-[640px]">
                <h1
                  key={`h1-${activePresetId}`}
                  className={`text-[#F5F1E8] ${
                    isGrotesk
                      ? 'font-sans font-semibold text-[40px] sm:text-[58px] lg:text-[66px] leading-[1.03] tracking-[-0.035em]'
                      : 'font-editorial font-normal text-[50px] sm:text-[68px] lg:text-[82px] leading-[0.94] tracking-[-0.02em]'
                  }`}
                >
                  <span className="block overflow-hidden pb-1">
                    <motion.span
                      className="block"
                      initial={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.58, ease: EASE_EDITORIAL }}
                    >
                      {preset.hero.headlineTop}
                    </motion.span>
                  </span>
                  <span className="block overflow-hidden pb-1">
                    <motion.span
                      className="block"
                      initial={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.62, delay: 0.08, ease: EASE_EDITORIAL }}
                    >
                      {preset.hero.headlineBottom}
                    </motion.span>
                  </span>
                </h1>

                <motion.p
                  key={`sub-${activePresetId}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.16, ease: EASE_EDITORIAL }}
                  className="mt-4 sm:mt-5 text-[15px] sm:text-[17px] leading-relaxed text-[#EDE9E0]/92 max-w-[490px] text-pretty"
                >
                  {preset.hero.subcopy}
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.22, ease: EASE_EDITORIAL }}
                  className="mt-6 sm:mt-8"
                >
                  <button
                    type="button"
                    onClick={handleScrollToDepartures}
                    className="whitespace-nowrap inline-flex items-center gap-2.5 rounded-[8px] px-6 py-3.5 text-[14.5px] font-semibold shadow-[0_14px_36px_rgba(0,0,0,0.42)] active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/85"
                    style={{
                      backgroundColor: skin.ctaBg,
                      color: skin.ctaInk,
                    }}
                  >
                    <span>{preset.hero.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </motion.div>
              </div>

              {/* Lower-Right Floating Frosted-Glass QR Boarding Pass */}
              <div className="lg:col-span-5 flex lg:justify-end">
                <FloatingHeroPass
                  preset={preset}
                  skin={skin}
                  accent={accent}
                  brandName={brand.name || 'YOUR BRAND'}
                  onInspectPass={handleInspectPass}
                />
              </div>
            </div>

            {/* Bottom-Anchored Seamless Frosted-Glass Quick-Booking / RSVP Bar */}
            {quickTrip && (
              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.28, ease: EASE_EDITORIAL }}
                className="w-full rounded-[10px] backdrop-blur-2xl px-4 py-3.5 sm:px-6 sm:py-4 shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
                style={{
                  backgroundColor: skin.glassBarBg,
                  border: `1px solid ${skin.hairlineStrong}`,
                }}
              >
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3.5 sm:gap-4 items-center">
                  {/* Column 1: Borderless Route Selector */}
                  <div className="col-span-2 md:col-span-4 min-w-0">
                    <label
                      htmlFor="hero-quick-route"
                      className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#B4AEA2] mb-0.5"
                    >
                      Route
                    </label>
                    <div className="relative inline-flex items-center w-full">
                      <select
                        id="hero-quick-route"
                        value={quickTrip.id}
                        onChange={(e) => setSelectedQuickTripId(e.target.value)}
                        className="w-full appearance-none bg-transparent pr-7 py-0.5 text-[14.5px] sm:text-[15.5px] font-medium text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 rounded-[4px] cursor-pointer"
                      >
                        {trips.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[#121210] text-[#F5F1E8]">
                            {t.routeTitle}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-[#D4CEC2] pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {/* Column 2: Departure Slot */}
                  <div className="col-span-1 md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/12">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#B4AEA2]">
                      {preset.hero.quickBarCol2Label}
                    </p>
                    <p className="font-mono-tabular text-[12.5px] sm:text-[14.5px] font-medium text-[#F5F1E8] mt-0.5 truncate">
                      <span className="sm:hidden">
                        {quickTrip.departureDate.replace(/^[A-Za-z]+,\s*/, '')} ·{' '}
                        {quickTrip.departureTime}
                      </span>
                      <span className="hidden sm:inline">
                        {quickTrip.departureDate} · {quickTrip.departureTime}
                      </span>
                    </p>
                  </div>

                  {/* Column 3: Live Seats Available with Mechanical RollingNumber Odometer */}
                  <div className="col-span-1 md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/12">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#B4AEA2]">
                      {quickTrip.effectiveShowLiveCount
                        ? preset.hero.quickBarCol3Label
                        : 'Availability'}
                    </p>
                    <div
                      id="hero-quick-seats-status"
                      className="mt-0.5 flex items-center gap-2 text-[13px] sm:text-[14.5px] font-medium text-[#F5F1E8]"
                    >
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            !quickTrip.bookingsOpen || quickTrip.remainingSeats === 0
                              ? '#D98A6C'
                              : '#4ADE80',
                        }}
                      />
                      {!quickTrip.bookingsOpen ? (
                        <span className="truncate">Bookings Closed</span>
                      ) : quickTrip.remainingSeats === 0 ? (
                        <span className="truncate">Sold Out</span>
                      ) : quickTrip.effectiveShowLiveCount ? (
                        <span className="inline-flex items-baseline gap-1 font-mono-tabular truncate">
                          <RollingNumber
                            value={quickTrip.remainingSeats}
                            className="font-semibold text-[#F5F1E8]"
                          />
                          <span className="text-[#D4CEC2]">of {quickTrip.capacity} Open</span>
                        </span>
                      ) : (
                        <span className="truncate">{quickTrip.availabilityLabel}</span>
                      )}
                    </div>
                  </div>

                  {/* Column 4: Tactile Light CTA */}
                  <div className="col-span-2 md:col-span-2 flex md:justify-end">
                    <button
                      id="btn-hero-quick-book"
                      type="button"
                      disabled={!quickTrip.bookingsOpen || quickTrip.remainingSeats === 0}
                      onClick={() => setBookingTripId(quickTrip.id)}
                      className="w-full md:w-auto whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-6 py-2.5 sm:py-3 text-[13.5px] font-semibold active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                      style={{
                        backgroundColor: skin.ctaBg,
                        color: skin.ctaInk,
                      }}
                    >
                      <span>
                        {!quickTrip.bookingsOpen
                          ? 'Closed'
                          : quickTrip.remainingSeats === 0
                            ? 'Full'
                            : preset.hero.quickBarAction}
                      </span>
                      {quickTrip.bookingsOpen && quickTrip.remainingSeats > 0 && isWedding && (
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      </section>

      {/* SECTION 2: EDITORIAL DEPARTURES SHOWCASE + ANIMATED SVG ROUTE TRACE */}
      <section
        id="departures"
        className="scroll-mt-20 relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 py-24 sm:py-32"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-[560px]">
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.16em]"
              style={{ color: accent.hex }}
            >
              {isWedding
                ? 'Celebration Shuttles'
                : activePresetId === 'charters'
                  ? 'Daily Express Corridors'
                  : 'Scheduled Departures'}
            </p>
            <h2
              className={`mt-2.5 text-[#F5F1E8] text-balance ${
                isGrotesk
                  ? 'font-sans font-semibold text-[32px] sm:text-[42px] leading-[1.06] tracking-[-0.03em]'
                  : 'font-editorial font-normal text-[40px] sm:text-[52px] leading-[1.0]'
              }`}
            >
              {isWedding
                ? 'Choose your shuttle slot.'
                : activePresetId === 'charters'
                  ? 'Departures across Hyderabad.'
                  : 'Upcoming weekend departures.'}
            </h2>
          </div>

          <p className="text-[14.5px] leading-relaxed text-[#A49E93] max-w-[380px] text-pretty">
            {isWedding
              ? 'Select any airport or venue loop below to confirm your seats and receive your digital shuttle pass.'
              : 'Select any departure below to view boarding points, seat availability, and reserve your place.'}
          </p>
        </div>

        {/* Scroll-Triggered Animated SVG Route Trace */}
        <div className="mb-12">
          <AnimatedRouteTrace trip={traceTrip} accent={accent} skin={skin} />
        </div>

        {/* Editorial 4:3 Unique Destination Cards (Zero Repeated Photos, Zero Corner Pills, Zero Pickup Boxes) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 lg:gap-8">
          {trips.map((trip, index) => {
            const canBook = trip.bookingsOpen && trip.remainingSeats > 0
            const fillRatio = Math.max(0.03, Math.min(1, trip.occupancyPct / 100))
            const photoSrc = trip.cardImage || trip.exteriorPhoto

            return (
              <motion.article
                key={trip.id}
                data-trip-id={trip.id}
                onMouseEnter={() => setHoveredTripId(trip.id)}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={
                  prefersReduced
                    ? { duration: 0.2 }
                    : {
                        type: 'spring',
                        stiffness: 260,
                        damping: 28,
                        delay: Math.min(index * 0.08, 0.24),
                      }
                }
                className="group flex flex-col justify-between"
              >
                {/* Clickable Visual Editorial Card Trigger */}
                <button
                  type="button"
                  disabled={!canBook}
                  onClick={() => {
                    if (canBook) setBookingTripId(trip.id)
                  }}
                  className="w-full text-left flex-1 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75 rounded-[10px] cursor-pointer disabled:cursor-not-allowed"
                >
                  {/* Clean 4:3 Destination Photograph — Zero Cluttered Corner Badges */}
                  <div
                    className="relative aspect-[4/3] w-full rounded-[10px] overflow-hidden bg-black"
                    style={{ border: `1px solid ${skin.hairline}` }}
                  >
                    <img
                      src={photoSrc}
                      alt={`${trip.routeTitle} — ${trip.corridor}`}
                      width={800}
                      height={600}
                      className="w-full h-full object-cover origin-[40%_40%] scale-[1.07] transition-transform duration-500 ease-out group-hover:scale-[1.12]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/72 via-black/22 to-transparent"
                    />
                    <div className="absolute inset-x-4 bottom-3.5 flex items-baseline justify-between gap-2">
                      <span className="font-mono-tabular text-[11.5px] uppercase tracking-[0.12em] text-[#EDE9E0]">
                        {trip.departureDate}
                      </span>
                      <span className="font-mono-tabular text-[11.5px] text-[#D4CEC2]">
                        {trip.duration}
                      </span>
                    </div>
                  </div>

                  {/* Clean Editorial Metadata Below Photograph */}
                  <div className="pt-5 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-3">
                      <div>
                        <h3
                          className={`text-[#F5F1E8] transition-colors group-hover:text-white ${
                            isGrotesk
                              ? 'font-sans font-semibold text-[21px] tracking-[-0.02em]'
                              : 'font-editorial font-normal text-[30px] leading-[1.06]'
                          }`}
                        >
                          {trip.routeTitle}
                        </h3>
                        <p className="text-[13px] text-[#9A948A] mt-1">
                          {trip.departureTime} → {trip.arrivalTime} · {trip.vehicle}
                        </p>
                      </div>

                      {/* Clean Inline Typographic Pickups Separated by Fine Middots (Zero Pill Soup) */}
                      <p className="text-[13px] text-[#C8C3B8] leading-relaxed">
                        {trip.pickupPoints.join(' · ')}
                      </p>
                    </div>

                    {/* Lower Seat Availability + Animated ScaleX Occupancy Hairline */}
                    <div className="space-y-2.5 pt-1">
                      {trip.effectiveShowLiveCount ? (
                        <>
                          <div className="flex items-center justify-between font-mono-tabular text-[12px]">
                            <span
                              className="text-[#E5DFD3]"
                              data-testid="live-seat-count"
                            >
                              {canBook
                                ? `${trip.remainingSeats} of ${trip.capacity} seats open`
                                : trip.availabilityLabel}
                            </span>
                            <span className="text-[#9A948A]">{trip.occupancyPct}%</span>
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
                                  trip.remainingSeats <= 4 ? '#D98A6C' : accent.hex,
                              }}
                            />
                          </div>
                        </>
                      ) : (
                        <div className="flex items-center justify-between font-mono-tabular text-[12px]">
                          <span
                            className="text-[#B6E5CB]"
                            data-testid="hidden-seat-status"
                          >
                            {trip.availabilityLabel}
                          </span>
                          <span className="text-[#9A948A]">{trip.capacity}-seat coach</span>
                        </div>
                      )}
                    </div>
                  </div>
                </button>

                {/* Subtle Editorial Footer Row */}
                <div
                  className="mt-5 pt-4 flex items-center justify-between gap-3"
                  style={{ borderTop: `1px solid ${skin.hairline}` }}
                >
                  <div className="min-w-0">
                    {isWedding ? (
                      <p className="text-[13.5px] font-medium text-[#E5DFD3]">Complimentary</p>
                    ) : (
                      <p className="font-mono-tabular text-[18px] font-semibold text-[#F5F1E8]">
                        {formatINR(trip.price)}
                        <span className="text-[12px] font-normal text-[#9A948A]"> / seat</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMediaTripId(trip.id)}
                      className="text-[12.5px] text-[#A49E93] hover:text-[#F5F1E8] transition-colors cursor-pointer"
                    >
                      View Coach
                    </button>

                    <button
                      type="button"
                      disabled={!canBook}
                      onClick={() => setBookingTripId(trip.id)}
                      className="whitespace-nowrap inline-flex items-center gap-1.5 text-[13px] font-semibold transition-opacity hover:opacity-80 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      style={{ color: accent.hex }}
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
              </motion.article>
            )
          })}
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE FULL-BLEED FLEET & CABIN SHOWCASE (Dramatic Band Shift, Zero <hr>) */}
      <FleetShowcaseSection
        preset={preset}
        skin={skin}
        accent={accent}
        primaryTrip={trips[0]}
        onOpenGallery={(tripId) => setMediaTripId(tripId)}
      />

      {/* SECTION 4: COMPACT MY PASS LOOKUP + EMBOSSED 3D BOARDING PASS (Zero Fourth-Wall Demo Copy) */}
      <section
        id="my-pass"
        className="scroll-mt-20 relative z-10 py-24 sm:py-32"
        style={{ backgroundColor: skin.pageBg }}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <p
                  className="font-mono-tabular text-[11px] uppercase tracking-[0.16em]"
                  style={{ color: accent.hex }}
                >
                  {isWedding ? 'Guest Shuttle Pass' : 'Digital Boarding Pass'}
                </p>
                <h2
                  className={`text-[#F5F1E8] text-balance ${
                    isGrotesk
                      ? 'font-sans font-semibold text-[32px] sm:text-[42px] leading-[1.06] tracking-[-0.03em]'
                      : 'font-editorial font-normal text-[40px] sm:text-[52px] leading-[1.0]'
                  }`}
                >
                  Your boarding pass, always at hand.
                </h2>
                <p className="text-[15px] leading-relaxed text-[#A49E93] max-w-[460px] text-pretty">
                  {isWedding
                    ? 'Enter your pass code or mobile number to open your QR shuttle pass for courtyard and airport check-in.'
                    : 'Enter your pass code or mobile number to pull up your scannable QR ticket for boarding.'}
                </p>
              </div>

              {/* Clean Lookup Input + 3 Subtle Quick-Preview Pass Chips */}
              <div className="max-w-[440px] space-y-3.5">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#8E887E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="input-pass-lookup"
                    type="text"
                    spellCheck={false}
                    autoComplete="off"
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    placeholder={`Enter pass code (e.g. ${preset.hero.floatingPass.code}) or mobile…`}
                    aria-label="Enter pass code or mobile number"
                    className="w-full rounded-[8px] pl-10 pr-4 py-3 font-mono-tabular text-[13.5px] text-[#F5F1E8] placeholder:text-[#7F7970] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/65"
                    style={{
                      backgroundColor: skin.surfaceBg,
                      border: `1px solid ${skin.hairlineStrong}`,
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#8E887E]">
                    Quick Preview
                  </span>
                  {quickLookupPills.map((pill) => {
                    const selected = matchedPass?.passCode === pill.code
                    return (
                      <button
                        key={pill.code}
                        type="button"
                        onClick={() => {
                          setLookupQuery(pill.code)
                          setActiveLookupCode(pill.code)
                        }}
                        className="whitespace-nowrap font-mono-tabular text-[12px] pb-0.5 transition-colors cursor-pointer"
                        style={{
                          color: selected ? '#F5F1E8' : '#9A948A',
                          borderBottom: `1px solid ${selected ? accent.hex : 'transparent'}`,
                        }}
                      >
                        {pill.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              {matchedPass ? (
                <EmbossedBoardingPass
                  booking={matchedPass}
                  trip={matchedPassTrip}
                  brand={brand}
                  accentHex={accent.hex}
                  accentRgb={accent.rgb}
                  skin={skin}
                  hidePrice={isWedding}
                  showActions
                />
              ) : (
                <div
                  className="max-w-[420px] mx-auto rounded-[10px] p-8 text-center space-y-2"
                  style={{
                    backgroundColor: skin.surfaceBg,
                    border: `1px solid ${skin.hairline}`,
                  }}
                >
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#9A948A]">
                    No Pass Matched
                  </p>
                  <p className="text-[14px] text-[#D4CEC2]">
                    No reservation matched &ldquo;{lookupQuery}&rdquo;. Check the code or try a
                    preview pass on the left.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* QUIET ARCHITECTURAL FOOTER */}
      <footer
        className="relative z-10 py-10"
        style={{ backgroundColor: skin.bandAltBg }}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark brand={brand} accent={accent} size="sm" />
            <div className="min-w-0">
              <p
                translate="no"
                className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.16em] text-[#F5F1E8] truncate"
              >
                {brand.name || 'YOUR BRAND'}
              </p>
              <p className="text-[12px] text-[#8E887E] truncate">{brand.tagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[12.5px] text-[#9A948A]">
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="hover:text-[#F5F1E8] transition-colors cursor-pointer"
            >
              Customize Brand
            </button>
            <Link
              to={`/demo/admin?preset=${activePresetId}`}
              className="hover:text-[#F5F1E8] transition-colors"
            >
              {preset.nav.admin}
            </Link>
            <button
              type="button"
              onClick={() => {
                resetDemo()
                setResetNotice(true)
                setTimeout(() => setResetNotice(false), 2000)
              }}
              className="hover:text-[#F5F1E8] transition-colors cursor-pointer"
            >
              {resetNotice ? 'Reset Complete' : 'Reset'}
            </button>
          </div>
        </div>
      </footer>

      {/* Drawers & Lightbox Modals */}
      <BrandCustomizerDrawer open={customizerOpen} onClose={() => setCustomizerOpen(false)} />

      <AnimatePresence>
        {activeBookingTrip && (
          <DemoBookingDrawer
            key={activeBookingTrip.id}
            trip={activeBookingTrip}
            onClose={() => setBookingTripId(null)}
            onBooked={(created) => {
              setActiveLookupCode(created.passCode)
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeMediaTrip && (
          <CoachMediaLightbox
            key={activeMediaTrip.id}
            trip={activeMediaTrip}
            onClose={() => setMediaTripId(null)}
            onBook={(trip) => setBookingTripId(trip.id)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
