import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import {
  ArrowRight,
  ChevronDown,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { PRESET_ORDER } from '../data/demoPresets'
import { useDemo } from '../context/DemoContext'
import { EASE_EDITORIAL } from '../lib/motion'
import BrandMark from '../components/demo/BrandMark'
import HeroAmbientMotion from '../components/demo/HeroAmbientMotion'
import CursorSpotlightCard from '../components/demo/CursorSpotlightCard'
import FloatingHeroPass from '../components/demo/FloatingHeroPass'
import RollingNumber from '../components/demo/RollingNumber'
import AnimatedRouteTrace from '../components/demo/AnimatedRouteTrace'
import ScrollAssembledTripCard from '../components/demo/ScrollAssembledTripCard'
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
  const departuresRef = useRef(null)

  const [scrolled, setScrolled] = useState(false)
  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [selectedQuickTripId, setSelectedQuickTripId] = useState('')
  const [hoveredTripId, setHoveredTripId] = useState('')
  const [bookingTripId, setBookingTripId] = useState(null)
  const [mediaTripId, setMediaTripId] = useState(null)
  const [lookupState, setLookupState] = useState({ presetId: activePresetId, query: '', code: '' })
  const [resetNotice, setResetNotice] = useState(false)

  const lookupQuery = lookupState.presetId === activePresetId ? lookupState.query : ''
  const activeLookupCode = lookupState.presetId === activePresetId ? lookupState.code : ''

  // Floating navbar scroll transition (transparent over hero at scrollY < 40, frosted glass >= 40)
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest >= 40
    setScrolled((prev) => (prev === next ? prev : next))
  })

  // Cursor parallax across hero (ambient backdrop + opposite-direction floating QR pass)
  const cursorX = useMotionValue(0.5)
  const cursorY = useMotionValue(0.5)
  const smoothCursorX = useSpring(cursorX, { stiffness: 85, damping: 24 })
  const smoothCursorY = useSpring(cursorY, { stiffness: 85, damping: 24 })

  const parallaxX = useTransform(smoothCursorX, [0, 1], [-14, 14])
  const parallaxY = useTransform(smoothCursorY, [0, 1], [-10, 10])
  const passX = useTransform(smoothCursorX, [0, 1], [16, -16])
  const passY = useTransform(smoothCursorY, [0, 1], [10, -10])

  const handleHeroMouseMove = (e) => {
    if (prefersReduced || !heroRef.current) return
    const rect = heroRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    cursorX.set((e.clientX - rect.left) / rect.width)
    cursorY.set((e.clientY - rect.top) / rect.height)
  }

  const handleHeroMouseLeave = () => {
    cursorX.set(0.5)
    cursorY.set(0.5)
  }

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

  // Scroll-scrubbed hero scale-back
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroScale = useTransform(heroScrollProgress, [0, 1], [1, 0.92])
  const heroRadius = useTransform(heroScrollProgress, [0, 1], ['0px', '28px'])
  const heroOpacity = useTransform(heroScrollProgress, [0, 1], [1, 0.35])
  const headlineY = useTransform(heroScrollProgress, [0, 1], [0, -64])
  const headlineOpacity = useTransform(heroScrollProgress, [0, 1], [1, 0])

  // Scroll-scrubbed departure ticket card assembly
  const { scrollYProgress: departuresScrollProgress } = useScroll({
    target: departuresRef,
    offset: ['start end', 'center center'],
  })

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
    setLookupState({ presetId: activePresetId, query: '', code })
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
      className="min-h-svh text-[#F7F5F0] overflow-x-clip transition-colors duration-500"
      style={{ backgroundColor: skin.pageBg }}
    >
      {/* FLOATING TRANSPARENT NAVBAR — Transparent at scrollY < 40, Frosted Glass >= 40 */}
      <header
        data-scrolled={scrolled ? 'true' : 'false'}
        className={`fixed top-0 inset-x-0 z-40 transition-[background-color,backdrop-filter,border-color] duration-300 ${
          scrolled
            ? 'backdrop-blur-xl border-b border-white/[0.08]'
            : 'border-b border-transparent backdrop-blur-none'
        }`}
        style={{
          backgroundColor: scrolled ? skin.glassBg : 'transparent',
        }}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Left: Minimal Monogram + Live-Editable Wordmark */}
          <a
            href="#top"
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded-[4px]"
          >
            <BrandMark brand={brand} size="md" />
            <span
              translate="no"
              className="font-mono-tabular text-[13px] sm:text-[14px] font-semibold uppercase tracking-[0.2em] text-[#F7F5F0] truncate"
            >
              {brand.name || 'YOUR BRAND'}
            </span>
          </a>

          {/* Right: 4 Preset-Native Links + 1 Discreet Customize Icon Button */}
          <div className="flex items-center gap-5 sm:gap-7 shrink-0">
            <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[14px]">
              <a
                href="#departures"
                className="text-white/85 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.departures}
              </a>
              <a
                href="#fleet"
                className="text-white/85 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.fleet}
              </a>
              <a
                href="#my-pass"
                className="text-white/85 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.pass}
              </a>
              <Link
                to={`/demo/admin?preset=${activePresetId}`}
                className="text-white/85 hover:text-white transition-colors whitespace-nowrap"
              >
                {preset.nav.admin}
              </Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <Link
                to={`/demo/admin?preset=${activePresetId}`}
                className="md:hidden whitespace-nowrap text-[13px] font-medium text-[#F7F5F0]/90 hover:text-white px-2.5 py-1.5 rounded-[6px] border border-white/[0.16] transition-colors"
              >
                {preset.nav.admin}
              </Link>

              <button
                id="btn-open-customizer"
                type="button"
                onClick={() => setCustomizerOpen(true)}
                aria-label="Customize Brand"
                title="Customize Brand"
                className="w-9 h-9 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* SECTION 1: LIVING HERO (100svh) + CURSOR PARALLAX + SCROLL-SCRUBBED SCALE-BACK */}
      <section
        id="top"
        ref={heroRef}
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative min-h-[100svh] flex flex-col"
      >
        <motion.div
          style={
            prefersReduced
              ? undefined
              : {
                  scale: heroScale,
                  borderRadius: heroRadius,
                  opacity: heroOpacity,
                }
          }
          className="relative flex-1 min-h-[100svh] flex flex-col justify-between overflow-hidden origin-center will-change-transform"
        >
          {/* Living Ambient Photographic Background */}
          <div className="absolute inset-0 z-0 bg-black">
            <HeroAmbientMotion
              key={activePresetId}
              preset={activePresetId}
              imageSrc={skin.heroImage}
              parallaxX={parallaxX}
              parallaxY={parallaxY}
              reducedMotion={Boolean(prefersReduced)}
            />
          </div>

          {/* Hero Foreground Content */}
          <div className="relative z-10 flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-5 sm:pb-7 flex flex-col justify-between gap-6">
            {/* Upper Split: Headline Center-Left + Opposite-Parallax Floating Frosted QR Pass Lower-Right */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 sm:pt-6">
              <motion.div
                style={
                  prefersReduced
                    ? undefined
                    : { y: headlineY, opacity: headlineOpacity }
                }
                className={`lg:col-span-7 self-center will-change-transform ${
                  isGrotesk ? 'max-w-[740px]' : 'max-w-[640px]'
                }`}
              >
                <h1
                  key={`h1-${activePresetId}`}
                  className={`text-[#F7F5F0] ${
                    isGrotesk
                      ? 'font-sans font-semibold text-[38px] sm:text-[52px] lg:text-[56px] xl:text-[62px] leading-[1.04] tracking-[-0.035em]'
                      : 'font-editorial font-normal text-[50px] sm:text-[68px] lg:text-[82px] leading-[0.94] tracking-[-0.02em]'
                  }`}
                >
                  <span className={`block overflow-hidden pb-1 ${isGrotesk ? 'sm:whitespace-nowrap' : ''}`}>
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
                  className="mt-4 sm:mt-5 text-[15px] sm:text-[17px] leading-relaxed text-[#F7F5F0]/88 max-w-[490px] text-pretty"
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
                    className="whitespace-nowrap inline-flex items-center gap-2.5 rounded-[6px] bg-[#F7F5F0] hover:bg-white text-[#111111] px-6 py-3.5 text-[14.5px] font-semibold shadow-[0_14px_36px_rgba(0,0,0,0.42)] active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/85"
                  >
                    <span>{preset.hero.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </motion.div>
              </motion.div>

              {/* Lower-Right Floating Frosted-Glass QR Boarding Pass with Opposite Parallax */}
              <motion.div
                style={prefersReduced ? undefined : { x: passX, y: passY }}
                className="lg:col-span-5 flex lg:justify-end self-end pb-1 will-change-transform"
              >
                <FloatingHeroPass
                  preset={preset}
                  skin={skin}
                  brandName={brand.name || 'YOUR BRAND'}
                  onInspectPass={handleInspectPass}
                />
              </motion.div>
            </div>

            {/* Bottom-Anchored Frosted Quick-Booking / RSVP Bar wrapped in CursorSpotlightCard */}
            {quickTrip && (
              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.28, ease: EASE_EDITORIAL }}
              >
                <CursorSpotlightCard
                  reducedMotion={Boolean(prefersReduced)}
                  className="w-full rounded-[10px] shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
                  innerClassName="px-4 py-3.5 sm:px-6 sm:py-4"
                  style={{ backgroundColor: skin.glassBarBg }}
                >
                  <div className="grid grid-cols-2 md:grid-cols-12 gap-3.5 sm:gap-4 items-center">
                    {/* Column 1: Borderless Route Selector */}
                    <div className="col-span-2 md:col-span-4 min-w-0">
                      <label
                        htmlFor="hero-quick-route"
                        className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/55 mb-0.5"
                      >
                        Route
                      </label>
                      <div className="relative inline-flex items-center w-full">
                        <select
                          id="hero-quick-route"
                          value={quickTrip.id}
                          onChange={(e) => setSelectedQuickTripId(e.target.value)}
                          className="w-full appearance-none bg-transparent pr-7 py-0.5 text-[14.5px] sm:text-[15.5px] font-medium text-[#F7F5F0] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 rounded-[4px] cursor-pointer"
                        >
                          {trips.map((t) => (
                            <option key={t.id} value={t.id} className="bg-[#121214] text-[#F7F5F0]">
                              {t.routeTitle}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-white/70 pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    {/* Column 2: Departure Slot */}
                    <div className="col-span-1 md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/[0.11]">
                      <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/55">
                        {preset.hero.quickBarCol2Label}
                      </p>
                      <p className="font-mono-tabular text-[12.5px] sm:text-[14.5px] font-medium text-[#F7F5F0] mt-0.5 truncate">
                        <span className="sm:hidden">
                          {quickTrip.departureDate.replace(/^[A-Za-z]+,\s*/, '')} ·{' '}
                          {quickTrip.departureTime}
                        </span>
                        <span className="hidden sm:inline">
                          {quickTrip.departureDate} · {quickTrip.departureTime}
                        </span>
                      </p>
                    </div>

                    {/* Column 3: Live Seats Available with Rolling-Digit Odometer */}
                    <div className="col-span-1 md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/[0.11]">
                      <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/55">
                        {quickTrip.effectiveShowLiveCount
                          ? preset.hero.quickBarCol3Label
                          : 'Availability'}
                      </p>
                      <div
                        id="hero-quick-seats-status"
                        className="mt-0.5 flex items-center gap-2 text-[13px] sm:text-[14.5px] font-medium text-[#F7F5F0]"
                      >
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              !quickTrip.bookingsOpen || quickTrip.remainingSeats === 0
                                ? '#E08B6B'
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
                              className="font-semibold text-[#F7F5F0]"
                            />
                            <span className="text-white/70">of {quickTrip.capacity} Open</span>
                          </span>
                        ) : (
                          <span className="truncate">{quickTrip.availabilityLabel}</span>
                        )}
                      </div>
                    </div>

                    {/* Column 4: Warm-White Tactile CTA */}
                    <div className="col-span-2 md:col-span-2 flex md:justify-end">
                      <button
                        id="btn-hero-quick-book"
                        type="button"
                        disabled={!quickTrip.bookingsOpen || quickTrip.remainingSeats === 0}
                        onClick={() => setBookingTripId(quickTrip.id)}
                        className="w-full md:w-auto whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#F7F5F0] hover:bg-white text-[#111111] px-6 py-2.5 sm:py-3 text-[13.5px] font-semibold active:scale-[0.98] transition-[background-color,transform] duration-150 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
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
                </CursorSpotlightCard>
              </motion.div>
            )}
          </div>
        </motion.div>
      </section>

      {/* SECTION 2: SCROLL-ASSEMBLED DEPARTURE TICKET CARDS + ANIMATED SVG ROUTE TRACE */}
      <section
        id="departures"
        ref={departuresRef}
        className="scroll-mt-20 relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 py-24 sm:py-32"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-[560px]">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-white/60">
              {isWedding
                ? 'Celebration Shuttles'
                : activePresetId === 'charters'
                  ? 'Daily Express Corridors'
                  : 'Scheduled Departures'}
            </p>
            <h2
              className={`mt-2.5 text-[#F7F5F0] text-balance ${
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

          <p className="text-[14.5px] leading-relaxed text-white/65 max-w-[380px] text-pretty">
            {isWedding
              ? 'Select any airport or venue loop below to confirm your seats and receive your digital shuttle pass.'
              : 'Select any departure below to view boarding points, seat availability, and reserve your place.'}
          </p>
        </div>

        {/* Minimal Animated SVG Horizontal Route Timeline */}
        <div className="mb-12">
          <AnimatedRouteTrace trip={traceTrip} skin={skin} />
        </div>

        {/* Scroll-Assembled 4:3 Unique Destination Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 lg:gap-8">
          {trips.map((trip, index) => (
            <ScrollAssembledTripCard
              key={trip.id}
              trip={trip}
              index={index}
              scrollYProgress={departuresScrollProgress}
              prefersReduced={Boolean(prefersReduced)}
              skin={skin}
              isGrotesk={isGrotesk}
              isWedding={isWedding}
              onHover={setHoveredTripId}
              onBook={setBookingTripId}
              onViewCoach={setMediaTripId}
            />
          ))}
        </div>
      </section>

      {/* SECTION 3: INTERACTIVE FULL-BLEED FLEET & CABIN SHOWCASE */}
      <FleetShowcaseSection
        key={activePresetId}
        preset={preset}
        skin={skin}
        primaryTrip={trips[0]}
        onOpenGallery={(tripId) => setMediaTripId(tripId)}
      />

      {/* SECTION 4: MY PASS LOOKUP + EMBOSSED 3D QR PASS */}
      <section
        id="my-pass"
        className="scroll-mt-20 relative z-10 py-24 sm:py-32"
        style={{ backgroundColor: skin.pageBg }}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.16em] text-white/60">
                  {isWedding ? 'Guest Shuttle Pass' : 'Digital Boarding Pass'}
                </p>
                <h2
                  className={`text-[#F7F5F0] text-balance ${
                    isGrotesk
                      ? 'font-sans font-semibold text-[32px] sm:text-[42px] leading-[1.06] tracking-[-0.03em]'
                      : 'font-editorial font-normal text-[40px] sm:text-[52px] leading-[1.0]'
                  }`}
                >
                  Your boarding pass, always at hand.
                </h2>
                <p className="text-[15px] leading-relaxed text-white/65 max-w-[460px] text-pretty">
                  {isWedding
                    ? 'Enter your pass code or mobile number to open your QR shuttle pass for courtyard and airport check-in.'
                    : 'Enter your pass code or mobile number to pull up your scannable QR ticket for boarding.'}
                </p>
              </div>

              {/* Clean Lookup Input + 3 Subtle Quick-Preview Pass Chips */}
              <div className="max-w-[440px] space-y-3.5">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="input-pass-lookup"
                    type="text"
                    spellCheck={false}
                    autoComplete="off"
                    value={lookupQuery}
                    onChange={(e) =>
                      setLookupState((prev) => ({
                        presetId: activePresetId,
                        query: e.target.value,
                        code: prev.presetId === activePresetId ? prev.code : '',
                      }))
                    }
                    placeholder={`Enter pass code (e.g. ${preset.hero.floatingPass.code}) or mobile…`}
                    aria-label="Enter pass code or mobile number"
                    className="w-full rounded-[8px] border border-white/[0.11] hover:border-white/[0.22] pl-10 pr-4 py-3 font-mono-tabular text-[13.5px] text-[#F7F5F0] placeholder:text-white/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/65 transition-colors"
                    style={{ backgroundColor: skin.surfaceBg }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-white/50">
                    Quick Preview
                  </span>
                  {quickLookupPills.map((pill) => {
                    const selected = matchedPass?.passCode === pill.code
                    return (
                      <button
                        key={pill.code}
                        type="button"
                        onClick={() => {
                          setLookupState({
                            presetId: activePresetId,
                            query: pill.code,
                            code: pill.code,
                          })
                        }}
                        className={`whitespace-nowrap font-mono-tabular text-[12px] pb-0.5 transition-colors cursor-pointer border-b ${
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
              </div>
            </div>

            <div className="lg:col-span-6">
              {matchedPass ? (
                <EmbossedBoardingPass
                  booking={matchedPass}
                  trip={matchedPassTrip}
                  brand={brand}
                  accentHex={accent.hex}
                  skin={skin}
                  hidePrice={isWedding}
                  showActions
                />
              ) : (
                <div
                  className="max-w-[420px] mx-auto rounded-[10px] border border-white/[0.11] p-8 text-center space-y-2"
                  style={{ backgroundColor: skin.surfaceBg }}
                >
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-white/55">
                    No Pass Matched
                  </p>
                  <p className="text-[14px] text-white/75">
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
            <BrandMark brand={brand} size="sm" />
            <div className="min-w-0">
              <p
                translate="no"
                className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.16em] text-[#F7F5F0] truncate"
              >
                {brand.name || 'YOUR BRAND'}
              </p>
              <p className="text-[12px] text-white/55 truncate">{brand.tagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-[12.5px] text-white/60">
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="hover:text-[#F7F5F0] transition-colors cursor-pointer"
            >
              Customize Brand
            </button>
            <Link
              to={`/demo/admin?preset=${activePresetId}`}
              className="hover:text-[#F7F5F0] transition-colors"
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
              className="hover:text-[#F7F5F0] transition-colors cursor-pointer"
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
              setLookupState({ presetId: activePresetId, query: '', code: created.passCode })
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
