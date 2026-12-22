import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import {
  ArrowRight,
  BusFront,
  ChevronDown,
  Clock,
  Images,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
} from 'lucide-react'
import { PRESET_ORDER, formatINR } from '../data/demoPresets'
import { useDemo } from '../context/DemoContext'
import { EASE_EDITORIAL } from '../lib/motion'
import BrandMark from '../components/demo/BrandMark'
import FloatingHeroPass from '../components/demo/FloatingHeroPass'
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

  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [selectedQuickTripId, setSelectedQuickTripId] = useState('')
  const [bookingTripId, setBookingTripId] = useState(null)
  const [mediaTripId, setMediaTripId] = useState(null)
  const [lookupQuery, setLookupQuery] = useState('')
  const [activeLookupCode, setActiveLookupCode] = useState('')
  const [resetNotice, setResetNotice] = useState(false)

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

  // Signature scroll-down hero recession (100% GPU transform + opacity)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 0.96])
  const heroY = useTransform(scrollYProgress, [0, 1], [0, -28])
  const heroOpacity = useTransform(scrollYProgress, [0, 0.85, 1], [1, 0.82, 0.58])

  const quickTrip = useMemo(() => {
    return trips.find((t) => t.id === selectedQuickTripId) || trips[0] || null
  }, [trips, selectedQuickTripId])

  const activeBookingTrip = useMemo(
    () => trips.find((t) => t.id === bookingTripId) || null,
    [trips, bookingTripId]
  )

  const activeMediaTrip = useMemo(
    () => trips.find((t) => t.id === mediaTripId) || null,
    [trips, mediaTripId]
  )

  // My Pass lookup resolution
  const quickLookupPills = useMemo(() => {
    const mine = myBookings.map((b) => ({
      code: b.passCode,
      label: `${b.passCode} · Yours`,
    }))
    const sampleSet = new Set(mine.map((m) => m.code))
    const seeded = (preset.sampleLookupCodes || [])
      .filter((code) => !sampleSet.has(code) && bookings.some((b) => b.passCode === code))
      .map((code) => ({ code, label: code }))
    return [...mine, ...seeded].slice(0, 4)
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
    document.getElementById('my-pass')?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' })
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
      {/* Top Frosted Architectural Navbar — Single Real Client Storefront (NO Template Picker) */}
      <header
        className="fixed top-0 inset-x-0 z-40 backdrop-blur-xl transition-colors duration-300"
        style={{
          backgroundColor: skin.glassBg,
          borderBottom: `1px solid ${skin.hairline}`,
        }}
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand Identity */}
          <a
            href="#top"
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-[4px]"
          >
            <BrandMark brand={brand} accent={accent} size="md" />
            <span
              translate="no"
              className="font-mono-tabular text-[13px] sm:text-[13.5px] font-semibold uppercase tracking-[0.16em] text-[#F5F1E8] truncate"
            >
              {brand.name || 'YOUR BRAND'}
            </span>
          </a>

          {/* Clean Client Navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[13.5px]">
            <a
              href="#departures"
              className="text-[#D4CEC2] hover:text-white transition-colors whitespace-nowrap"
            >
              {preset.nav.departures}
            </a>
            <a
              href="#fleet"
              className="text-[#D4CEC2] hover:text-white transition-colors whitespace-nowrap"
            >
              {preset.nav.fleet}
            </a>
            <a
              href="#my-pass"
              className="text-[#D4CEC2] hover:text-white transition-colors whitespace-nowrap"
            >
              {preset.nav.pass}
            </a>
            <Link
              to={`/demo/admin?preset=${activePresetId}`}
              className="text-[#D4CEC2] hover:text-white transition-colors whitespace-nowrap"
            >
              {preset.nav.admin}
            </Link>
          </nav>

          {/* Right Utilities: Mobile Admin Link + Discreet Customize Brand Icon Button */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={`/demo/admin?preset=${activePresetId}`}
              className="md:hidden whitespace-nowrap rounded-[6px] px-2.5 py-1.5 text-[12px] font-medium text-[#E5DFD3] hover:text-white transition-colors"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              {preset.nav.admin}
            </Link>

            <button
              id="btn-open-customizer"
              type="button"
              onClick={() => setCustomizerOpen(true)}
              aria-label="Customize Brand and Presets"
              title="Customize Brand"
              className="inline-flex items-center justify-center gap-1.5 rounded-[6px] p-2 sm:px-2.5 sm:py-2 text-[#D4CEC2] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/65"
              style={{
                backgroundColor: 'rgba(255,255,255,0.04)',
                border: `1px solid ${skin.hairline}`,
              }}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" style={{ color: accent.hex }} aria-hidden="true" />
              <span className="hidden lg:inline font-mono-tabular text-[11px] uppercase tracking-[0.1em]">
                Customize
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* FULL-BLEED LIVING HERO (100svh) WITH SCROLL-DOWN RECESSION */}
      <section id="top" ref={heroRef} className="relative min-h-[100svh] flex flex-col">
        <motion.div
          style={
            prefersReduced
              ? undefined
              : {
                  scale: heroScale,
                  y: heroY,
                  opacity: heroOpacity,
                }
          }
          className="relative flex-1 min-h-[100svh] flex flex-col justify-between overflow-hidden origin-top"
        >
          {/* Full-Bleed Photographic Background with Ambient Drift */}
          <div className="absolute inset-0 z-0 overflow-hidden bg-black">
            <AnimatePresence mode="sync" initial={false}>
              <motion.img
                key={skin.heroImage}
                src={skin.heroImage}
                alt={skin.heroImageAlt}
                initial={{ opacity: 0.2 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                className="hero-ken-burns absolute inset-0 w-full h-full object-cover"
                style={{ objectPosition: skin.heroObjectPos }}
              />
            </AnimatePresence>

            {/* Directional Editorial Scrim for crisp headline contrast */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ background: skin.heroScrim }}
            />
            {/* Bottom vignette into page surface */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-56"
              style={{
                background: `linear-gradient(to top, ${skin.pageBg} 0%, rgba(0,0,0,0.45) 55%, transparent 100%)`,
              }}
            />
          </div>

          {/* Hero Foreground Content */}
          <div className="relative z-10 flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28 pb-5 sm:pb-6 flex flex-col justify-between gap-5 sm:gap-8">
            {/* Upper Split: Headline Left + Floating Frosted QR Pass Lower-Right */}
            <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-end pt-2 sm:pt-6">
              <div className="lg:col-span-7 xl:col-span-7 max-w-[650px]">
                <motion.p
                  key={`tag-${activePresetId}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                  className="font-mono-tabular text-[11px] sm:text-[12px] uppercase tracking-[0.16em] mb-3 sm:mb-4 flex items-center gap-2.5"
                  style={{ color: accent.hex }}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block w-5 h-[1px]"
                    style={{ backgroundColor: accent.hex }}
                  />
                  <span>{brand.tagline || preset.description}</span>
                </motion.p>

                {/* Masked Line-by-Line Hero Headline */}
                <h1
                  key={`h1-${activePresetId}`}
                  className={`text-[#F5F1E8] ${
                    isGrotesk
                      ? 'font-sans font-semibold text-[38px] sm:text-[56px] lg:text-[64px] leading-[1.03] tracking-[-0.035em]'
                      : 'font-editorial font-medium text-[44px] sm:text-[66px] lg:text-[78px] leading-[0.95] tracking-[-0.02em]'
                  }`}
                >
                  <span className="block overflow-hidden pb-1">
                    <motion.span
                      className="block"
                      initial={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
                    >
                      {preset.hero.headlineTop}
                    </motion.span>
                  </span>
                  <span className="block overflow-hidden pb-1">
                    <motion.span
                      className={`block ${isGrotesk ? '' : 'italic font-normal'}`}
                      initial={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ duration: 0.58, delay: 0.08, ease: EASE_EDITORIAL }}
                    >
                      {preset.hero.headlineBottom.replace(/\.$/, '')}
                      <span style={{ color: accent.hex }}>.</span>
                    </motion.span>
                  </span>
                </h1>

                <motion.p
                  key={`sub-${activePresetId}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.16, ease: EASE_EDITORIAL }}
                  className="mt-3.5 sm:mt-5 text-[14.5px] sm:text-[16px] leading-relaxed text-[#E5E0D6] max-w-[540px] text-pretty"
                >
                  {preset.hero.subcopy}
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.22, ease: EASE_EDITORIAL }}
                  className="mt-5 sm:mt-7 flex flex-wrap items-center gap-3"
                >
                  <button
                    type="button"
                    onClick={handleScrollToDepartures}
                    className="whitespace-nowrap inline-flex items-center gap-2.5 rounded-[6px] px-5 sm:px-6 py-3 sm:py-3.5 text-[13.5px] sm:text-[14px] font-semibold shadow-[0_14px_34px_rgba(0,0,0,0.45)] active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                    style={{
                      backgroundColor: skin.ctaBg,
                      color: skin.ctaInk,
                    }}
                  >
                    <span>{preset.hero.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>

                  <a
                    href="#my-pass"
                    className="whitespace-nowrap inline-flex items-center gap-2 rounded-[6px] px-4 py-3 sm:py-3.5 text-[13.5px] font-medium text-[#F5F1E8] backdrop-blur-md transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    style={{
                      backgroundColor: 'rgba(12, 14, 14, 0.45)',
                      border: `1px solid ${skin.hairlineStrong}`,
                    }}
                  >
                    <Ticket className="w-4 h-4 shrink-0" style={{ color: accent.hex }} aria-hidden="true" />
                    <span>{preset.nav.pass}</span>
                  </a>
                </motion.div>
              </div>

              {/* Lower-Right Floating Frosted-Glass QR Boarding Pass */}
              <div className="lg:col-span-5 xl:col-span-5 flex lg:justify-end">
                <FloatingHeroPass
                  preset={preset}
                  skin={skin}
                  accent={accent}
                  brandName={brand.name || 'YOUR BRAND'}
                  onInspectPass={handleInspectPass}
                />
              </div>
            </div>

            {/* Anchored Frosted-Glass Quick-Booking / RSVP Bar */}
            {quickTrip && (
              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.26, ease: EASE_EDITORIAL }}
                className="w-full rounded-[8px] backdrop-blur-2xl p-3 sm:p-4 shadow-[0_24px_60px_rgba(0,0,0,0.62)]"
                style={{
                  backgroundColor: skin.glassBarBg,
                  border: `1px solid ${skin.hairlineStrong}`,
                }}
              >
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3 sm:gap-4 items-center">
                  {/* Route Selector */}
                  <div className="col-span-2 md:col-span-4 min-w-0">
                    <label
                      htmlFor="hero-quick-route"
                      className="block font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#A49E93] mb-1"
                    >
                      Route
                    </label>
                    <div className="relative">
                      <select
                        id="hero-quick-route"
                        value={quickTrip.id}
                        onChange={(e) => setSelectedQuickTripId(e.target.value)}
                        className="w-full appearance-none rounded-[6px] pl-3 pr-8 py-2 text-[13px] sm:text-[13.5px] font-semibold text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/65 cursor-pointer"
                        style={{
                          backgroundColor: 'rgba(255,255,255,0.06)',
                          border: `1px solid ${skin.hairline}`,
                        }}
                      >
                        {trips.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[#121210] text-[#F5F1E8]">
                            {t.routeTitle}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-[#B4AEA2] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {/* Departure Slot */}
                  <div className="col-span-1 md:col-span-3 min-w-0 md:pl-4 md:border-l md:border-white/10">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#A49E93]">
                      {isWedding ? 'Shuttle Timing' : 'Departure Slot'}
                    </p>
                    <p className="font-mono-tabular text-[12.5px] sm:text-[13.5px] font-semibold text-[#F5F1E8] mt-0.5 truncate">
                      {quickTrip.departureDate} · {quickTrip.departureTime}
                    </p>
                    <p className="text-[11px] sm:text-[11.5px] text-[#B4AEA2] truncate mt-0.5">
                      {quickTrip.vehicle}
                    </p>
                  </div>

                  {/* Live Seat Counter (Respects showLiveSeatCount Toggle) */}
                  <div className="col-span-1 md:col-span-3 min-w-0 md:pl-4 md:border-l md:border-white/10">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#A49E93]">
                      {quickTrip.effectiveShowLiveCount
                        ? 'Live Seats'
                        : 'Availability'}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            !quickTrip.bookingsOpen || quickTrip.remainingSeats === 0
                              ? '#D98A6C'
                              : '#4ADE80',
                        }}
                      />
                      <span
                        id="hero-quick-seats-status"
                        className="font-mono-tabular text-[12.5px] sm:text-[13.5px] font-semibold text-[#F5F1E8] truncate"
                      >
                        {!quickTrip.bookingsOpen
                          ? 'Bookings Closed'
                          : quickTrip.remainingSeats === 0
                            ? 'Sold Out'
                            : quickTrip.effectiveShowLiveCount
                              ? `${quickTrip.remainingSeats} of ${quickTrip.capacity} Open`
                              : quickTrip.availabilityLabel}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-[11.5px] text-[#B4AEA2] truncate mt-0.5">
                      {isWedding
                        ? 'Complimentary · Hosted'
                        : `${formatINR(quickTrip.price)} per seat`}
                    </p>
                  </div>

                  {/* Action CTA */}
                  <div className="col-span-2 md:col-span-2 flex md:justify-end">
                    <button
                      id="btn-hero-quick-book"
                      type="button"
                      disabled={!quickTrip.bookingsOpen || quickTrip.remainingSeats === 0}
                      onClick={() => setBookingTripId(quickTrip.id)}
                      className="w-full md:w-auto whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-5 py-2.5 sm:py-3 text-[13.5px] font-semibold active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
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
                      {quickTrip.bookingsOpen && quickTrip.remainingSeats > 0 && (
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

      {/* SECTION 1: UPCOMING DEPARTURES (STAGGERED SPRING CARDS) */}
      <section
        id="departures"
        className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-22"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.16em]"
              style={{ color: accent.hex }}
            >
              {isWedding
                ? 'Hosted Hospitality Transfers'
                : activePresetId === 'charters'
                  ? 'Scheduled Shuttle Dispatch'
                  : 'Confirmed Overnight Departures'}
            </p>
            <h2
              className={`mt-2 text-[#F5F1E8] ${
                isGrotesk
                  ? 'font-sans font-semibold text-[30px] sm:text-[38px] tracking-[-0.03em]'
                  : 'font-editorial font-medium text-[36px] sm:text-[46px] leading-[1.02]'
              }`}
            >
              {isWedding
                ? 'Upcoming Celebration Shuttles'
                : activePresetId === 'charters'
                  ? 'Active Commute & Airport Routes'
                  : 'Upcoming Departures'}
            </h2>
          </div>

          <p className="font-mono-tabular text-[12px] text-[#A49E93] max-w-[340px]">
            {isWedding
              ? 'Select a transfer slot below to receive your instant guest QR pass.'
              : 'Live inventory synced directly with operations and boarding gate check-in.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {trips.map((trip, index) => {
            const canBook = trip.bookingsOpen && trip.remainingSeats > 0
            return (
              <motion.article
                key={trip.id}
                data-trip-id={trip.id}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.45,
                  delay: Math.min(index * 0.08, 0.24),
                  ease: EASE_EDITORIAL,
                }}
                className="group rounded-[8px] overflow-hidden flex flex-col backdrop-blur-xl shadow-[0_20px_50px_-24px_rgba(0,0,0,0.75)] transition-colors duration-200"
                style={{
                  backgroundColor: skin.surfaceBg,
                  border: `1px solid ${skin.hairline}`,
                }}
              >
                {/* Coach Visual Preview Strip */}
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
                  <img
                    src={trip.exteriorPhoto}
                    alt={`${trip.vehicle} for ${trip.routeTitle}`}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
                  />

                  {/* Top-left Availability Pill */}
                  <span
                    className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-[4px] backdrop-blur-md px-2.5 py-1 font-mono-tabular text-[10.5px] uppercase tracking-[0.09em] font-semibold"
                    style={{
                      backgroundColor: 'rgba(12, 14, 14, 0.72)',
                      border: `1px solid ${skin.hairline}`,
                      color: !canBook ? '#F0B69F' : '#B6E5CB',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: !canBook ? '#D98A6C' : '#4ADE80' }}
                    />
                    {trip.effectiveShowLiveCount
                      ? canBook
                        ? `${trip.remainingSeats} Left`
                        : trip.availabilityLabel
                      : trip.availabilityLabel}
                  </span>

                  {/* Top-right View Coach Button */}
                  <button
                    type="button"
                    onClick={() => setMediaTripId(trip.id)}
                    className="absolute top-3 right-3 whitespace-nowrap inline-flex items-center gap-1.5 rounded-[4px] backdrop-blur-md px-2.5 py-1 text-[11.5px] font-medium text-[#F5F1E8] hover:bg-white/20 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'rgba(12, 14, 14, 0.68)',
                      border: `1px solid ${skin.hairlineStrong}`,
                    }}
                  >
                    <Images className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                    <span>View Coach</span>
                  </button>

                  {/* Bottom vehicle overlay */}
                  <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[#EFECE4] truncate">
                      {trip.vehicle}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#C8C3B8] whitespace-nowrap shrink-0">
                      {trip.departureDate}
                    </span>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div>
                      <h3
                        className={`text-[#F5F1E8] leading-snug ${
                          isGrotesk
                            ? 'font-sans font-semibold text-[19px] tracking-[-0.02em]'
                            : 'font-editorial font-medium text-[26px]'
                        }`}
                      >
                        {trip.routeTitle}
                      </h3>
                      <p className="text-[12.5px] text-[#A49E93] mt-0.5">{trip.corridor}</p>
                    </div>

                    {/* Timing Bar */}
                    <div
                      className="rounded-[6px] px-3.5 py-3 flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairline}`,
                      }}
                    >
                      <div>
                        <p className="font-mono-tabular text-[15px] font-semibold text-[#F5F1E8]">
                          {trip.departureTime}
                        </p>
                        <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[#8E887E]">
                          {trip.originCode}
                        </p>
                      </div>

                      <div className="flex-1 flex flex-col items-center px-2">
                        <span className="font-mono-tabular text-[10.5px] text-[#A49E93] flex items-center gap-1">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {trip.duration}
                        </span>
                        <div className="w-full mt-1 border-t border-dashed border-white/20" />
                      </div>

                      <div className="text-right">
                        <p className="font-mono-tabular text-[15px] font-semibold text-[#F5F1E8]">
                          {trip.arrivalTime}
                        </p>
                        <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] text-[#8E887E]">
                          {trip.destinationCode}
                        </p>
                      </div>
                    </div>

                    {/* Pickup Points */}
                    <div>
                      <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#8E887E] mb-2 flex items-center gap-1.5">
                        <MapPin className="w-3 h-3" style={{ color: accent.hex }} aria-hidden="true" />
                        <span>Pickup Points</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {trip.pickupPoints.map((pt) => (
                          <span
                            key={pt}
                            className="rounded-[4px] px-2 py-1 text-[11.5px] text-[#D8D3C8]"
                            style={{
                              backgroundColor: skin.surfaceRaised,
                              border: `1px solid ${skin.hairline}`,
                            }}
                          >
                            {pt}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Live Hairline Occupancy Bar — Hidden cleanly when showLiveSeatCount is OFF */}
                    <div className="pt-1">
                      {trip.effectiveShowLiveCount ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between font-mono-tabular text-[11.5px]">
                            <span className="text-[#C8C3B8]" data-testid="live-seat-count">
                              {trip.remainingSeats} of {trip.capacity} seats open
                            </span>
                            <span style={{ color: accent.hex }}>{trip.occupancyPct}% filled</span>
                          </div>
                          <div className="h-[3px] w-full rounded-full bg-white/10 overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              whileInView={{ width: `${trip.occupancyPct}%` }}
                              viewport={{ once: true }}
                              transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                              className="h-full rounded-full"
                              style={{
                                backgroundColor:
                                  trip.remainingSeats <= 4 ? '#D98A6C' : accent.hex,
                              }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between font-mono-tabular text-[11.5px]">
                          <span className="text-[#B6E5CB]" data-testid="hidden-seat-status">
                            {trip.availabilityLabel}
                          </span>
                          <span className="text-[#9A948A]">{trip.capacity}-seat AC coach</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div
                    className="pt-4 flex items-center justify-between gap-3"
                    style={{ borderTop: `1px solid ${skin.hairline}` }}
                  >
                    <div className="min-w-0">
                      {isWedding ? (
                        <>
                          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#9A948A]">
                            Hospitality
                          </p>
                          <p className="text-[14px] font-semibold text-[#F5F1E8] mt-0.5">
                            Complimentary
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#9A948A]">
                            Fare
                          </p>
                          <p className="font-mono-tabular text-[20px] font-semibold text-[#F5F1E8] leading-tight">
                            {formatINR(trip.price)}
                            <span className="text-[11.5px] font-normal text-[#9A948A]"> / seat</span>
                          </p>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!canBook}
                      onClick={() => setBookingTripId(trip.id)}
                      className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-4 py-2.5 text-[13px] font-semibold active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75"
                      style={{
                        backgroundColor: skin.ctaBg,
                        color: skin.ctaInk,
                      }}
                    >
                      <span>
                        {!trip.bookingsOpen
                          ? 'Closed'
                          : trip.remainingSeats === 0
                            ? 'Sold Out'
                            : isWedding
                              ? 'Confirm RSVP'
                              : 'Reserve Seat'}
                      </span>
                      {canBook && <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      </section>

      {/* SECTION 2: FLEET / VENUES GALLERY PREVIEW */}
      {trips[0] && (
        <section
          id="fleet"
          className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14"
          style={{ borderTop: `1px solid ${skin.hairline}` }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p
                className="font-mono-tabular text-[11px] uppercase tracking-[0.16em]"
                style={{ color: accent.hex }}
              >
                {isWedding ? 'Assigned Guest Fleet' : 'Verified Coach Fleet'}
              </p>
              <h2
                className={`text-[#F5F1E8] ${
                  isGrotesk
                    ? 'font-sans font-semibold text-[28px] sm:text-[34px] tracking-[-0.03em]'
                    : 'font-editorial font-medium text-[34px] sm:text-[42px] leading-[1.04]'
                }`}
              >
                {isWedding
                  ? 'Inspect the vehicles greeting your guests.'
                  : 'Know the exact coach before you board.'}
              </h2>
              <p className="text-[14.5px] leading-relaxed text-[#B8B2A6]">
                Every departure lists real exterior and cabin photography, exact seat layout,
                climate control, and luggage capacity—so passengers board with zero surprises.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {(trips[0].specs || []).slice(0, 4).map((spec) => (
                  <span
                    key={spec}
                    className="inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-[12px] text-[#E5DFD3]"
                    style={{
                      backgroundColor: skin.surfaceBg,
                      border: `1px solid ${skin.hairline}`,
                    }}
                  >
                    <BusFront className="w-3.5 h-3.5 shrink-0" style={{ color: accent.hex }} aria-hidden="true" />
                    <span>{spec}</span>
                  </span>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setMediaTripId(trips[0].id)}
                  className="whitespace-nowrap inline-flex items-center gap-2 rounded-[6px] px-4 py-2.5 text-[13px] font-semibold text-[#F5F1E8] hover:bg-white/10 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: skin.surfaceBg,
                    border: `1px solid ${skin.hairlineStrong}`,
                  }}
                >
                  <Images className="w-4 h-4 shrink-0" style={{ color: accent.hex }} aria-hidden="true" />
                  <span>Open Coach Gallery</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setMediaTripId(trips[0].id)}
                className="group relative aspect-[4/3] rounded-[8px] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                style={{ border: `1px solid ${skin.hairline}` }}
              >
                <img
                  src={trips[0].exteriorPhoto}
                  alt={`${trips[0].vehicle} exterior`}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 py-3">
                  <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#C8C3B8]">
                    Exterior
                  </p>
                  <p className="text-[13.5px] font-semibold text-white truncate">
                    {trips[0].vehicle}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMediaTripId(trips[0].id)}
                className="group relative aspect-[4/3] rounded-[8px] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                style={{ border: `1px solid ${skin.hairline}` }}
              >
                <img
                  src={trips[0].interiorPhoto}
                  alt={`${trips[0].vehicle} cabin interior`}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 py-3">
                  <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#C8C3B8]">
                    Cabin Interior
                  </p>
                  <p className="text-[13.5px] font-semibold text-white truncate">
                    AC Seating &amp; Luggage Storage
                  </p>
                </div>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 3: INLINE MY PASS LOOKUP + EMBOSSED 3D QR PASS */}
      <section
        id="my-pass"
        className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
        style={{ borderTop: `1px solid ${skin.hairline}` }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.16em]"
              style={{ color: accent.hex }}
            >
              Digital Boarding Pass
            </p>
            <h2
              className={`text-[#F5F1E8] ${
                isGrotesk
                  ? 'font-sans font-semibold text-[30px] sm:text-[38px] tracking-[-0.03em]'
                  : 'font-editorial font-medium text-[36px] sm:text-[46px] leading-[1.02]'
              }`}
            >
              Retrieve your QR pass in seconds.
            </h2>
            <p className="text-[14.5px] leading-relaxed text-[#B8B2A6] max-w-[480px]">
              Look up any reservation by pass code or 10-digit mobile number—or tap a sample pass
              below to preview the scannable gate ticket.
            </p>

            {/* Lookup Input */}
            <div className="max-w-[460px] space-y-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#9A948A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="input-pass-lookup"
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder={`Enter pass code (e.g. ${preset.hero.floatingPass.code}) or phone…`}
                  aria-label="Search boarding pass by pass code or phone number"
                  className="w-full rounded-[6px] pl-10 pr-4 py-3 font-mono-tabular text-[13.5px] text-[#F5F1E8] placeholder:text-[#7F7970] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/70"
                  style={{
                    backgroundColor: skin.surfaceBg,
                    border: `1px solid ${skin.hairlineStrong}`,
                  }}
                />
              </div>

              {/* Quick-fill demo pass pills */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] text-[#8E887E]">
                  Quick Lookup:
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
                      className="whitespace-nowrap rounded-[4px] px-2.5 py-1 font-mono-tabular text-[11.5px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? skin.ctaBg : skin.surfaceBg,
                        color: selected ? skin.ctaInk : '#D8D3C8',
                        border: `1px solid ${selected ? skin.ctaBg : skin.hairline}`,
                      }}
                    >
                      {pill.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div
              className="max-w-[460px] rounded-[6px] px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-[#C8C3B8]"
              style={{
                backgroundColor: skin.surfaceBg,
                border: `1px solid ${skin.hairline}`,
              }}
            >
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accent.hex }} aria-hidden="true" />
              <span>
                Every booking syncs instantly to the{' '}
                <Link
                  to={`/demo/admin?preset=${activePresetId}`}
                  className="underline text-[#F5F1E8] hover:opacity-80"
                >
                  {preset.nav.admin} console
                </Link>{' '}
                for payment verification, refunds tracking, and gate QR check-in.
              </span>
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
                className="max-w-[420px] mx-auto rounded-[8px] p-8 text-center space-y-2"
                style={{
                  backgroundColor: skin.surfaceBg,
                  border: `1px solid ${skin.hairline}`,
                }}
              >
                <p className="font-mono-tabular text-[12px] uppercase tracking-[0.12em] text-[#9A948A]">
                  No Pass Matched
                </p>
                <p className="text-[14px] text-[#D4CEC2]">
                  No reservation matches &ldquo;{lookupQuery}&rdquo;. Try one of the quick lookup
                  codes on the left.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* MINIMAL ARCHITECTURAL FOOTER */}
      <footer
        className="relative z-10"
        style={{
          backgroundColor: skin.surfaceBg,
          borderTop: `1px solid ${skin.hairline}`,
        }}
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark brand={brand} accent={accent} size="sm" />
            <div className="min-w-0">
              <p
                translate="no"
                className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.15em] text-[#F5F1E8] truncate"
              >
                {brand.name || 'YOUR BRAND'}
              </p>
              <p className="text-[12px] text-[#9A948A] truncate">{brand.tagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-[12.5px] text-[#B4AEA2]">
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
              {preset.nav.admin} Console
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
              {resetNotice ? 'Demo Reset ✓' : 'Reset Demo'}
            </button>
          </div>
        </div>
      </footer>

      {/* Drawers & Modals */}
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
