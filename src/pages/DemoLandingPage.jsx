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
import { ArrowRight, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { PRESET_ORDER } from '../data/demoPresets'
import { useDemo } from '../context/DemoContext'
import { EASE_EDITORIAL } from '../lib/motion'
import BrandMark from '../components/demo/BrandMark'
import HeroAmbientMotion from '../components/demo/HeroAmbientMotion'
import CursorSpotlightCard from '../components/demo/CursorSpotlightCard'
import FloatingHeroPass from '../components/demo/FloatingHeroPass'
import RollingNumber from '../components/demo/RollingNumber'
import BrandCustomizerDrawer from '../components/demo/BrandCustomizerDrawer'
import DemoBookingDrawer from '../components/demo/DemoBookingDrawer'
import CoachMediaLightbox from '../components/demo/CoachMediaLightbox'
import MyPassModal from '../components/demo/MyPassModal'
import WeddingsCockpit from '../components/demo/cockpits/WeddingsCockpit'
import TreksCockpit from '../components/demo/cockpits/TreksCockpit'
import ChartersCockpit from '../components/demo/cockpits/ChartersCockpit'

export default function DemoLandingPage() {
  const {
    brand,
    accent,
    activePresetId,
    preset,
    skin,
    storefront,
    defaultStorefront,
    trips,
    bookings,
    myBookings,
    setActivePreset,
    resetDemo,
  } = useDemo()

  const [searchParams] = useSearchParams()
  const prefersReduced = useReducedMotion()
  const heroRef = useRef(null)
  const treksStageRef = useRef(null)

  const [scrolled, setScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY >= 40 : false
  )
  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [selectedTripState, setSelectedTripState] = useState({ presetId: activePresetId, tripId: '' })
  const [bookingTripId, setBookingTripId] = useState(null)
  const [mediaTripId, setMediaTripId] = useState(null)
  const [passModalState, setPassModalState] = useState({ open: false, code: '' })
  const [lastBookedPassByPreset, setLastBookedPassByPreset] = useState({})
  const [resetNotice, setResetNotice] = useState(false)
  const [canHover] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: hover)').matches
      : false
  )

  const selectedTripId =
    selectedTripState.presetId === activePresetId ? selectedTripState.tripId : ''

  const setActiveTripId = (tripId) => {
    setSelectedTripState({ presetId: activePresetId, tripId })
  }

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

  const handleStageMouseMove = (e) => {
    if (!canHover || prefersReduced || !heroRef.current) return
    const rect = heroRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    cursorX.set((e.clientX - rect.left) / rect.width)
    cursorY.set((e.clientY - rect.top) / rect.height)
  }

  const handleStageMouseLeave = () => {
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

  // Scroll-scrubbed hero scale-back (Weddings & Charters)
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const heroScale = useTransform(heroScrollProgress, [0.05, 1], [1, 0.93])
  const heroRadius = useTransform(heroScrollProgress, [0.05, 1], ['0px', '24px'])
  const heroOpacity = useTransform(heroScrollProgress, [0, 1], [1, 0.4])
  const headlineY = useTransform(heroScrollProgress, [0, 1], [0, -56])
  const headlineOpacity = useTransform(heroScrollProgress, [0, 1], [1, 0])

  // Scroll-scrubbed dimming for Treks sticky pinned mountain video backdrop
  const { scrollYProgress: treksStageProgress } = useScroll({
    target: treksStageRef,
    offset: ['start start', 'end end'],
  })
  const treksBrightness = useTransform(
    treksStageProgress,
    [0, 0.78],
    ['brightness(1)', 'brightness(0.55)']
  )

  const activeTrip = useMemo(() => {
    return trips.find((t) => t.id === selectedTripId) || trips[0] || null
  }, [trips, selectedTripId])

  const activeBookingTrip = useMemo(
    () => trips.find((t) => t.id === bookingTripId) || null,
    [trips, bookingTripId]
  )

  const activeMediaTrip = useMemo(
    () => trips.find((t) => t.id === mediaTripId) || null,
    [trips, mediaTripId]
  )

  // Live docked pass for the currently selected route
  const dockedPass = useMemo(() => {
    const recentCode = lastBookedPassByPreset[activePresetId]
    if (recentCode) {
      const recent = bookings.find(
        (b) => b.passCode === recentCode && (!activeTrip || b.tripId === activeTrip.id)
      )
      if (recent) return recent
    }
    if (activeTrip) {
      const mineForTrip = myBookings.find((b) => b.tripId === activeTrip.id)
      if (mineForTrip) return mineForTrip
      const approvedForTrip = bookings.find(
        (b) => b.tripId === activeTrip.id && b.status === 'approved'
      )
      if (approvedForTrip) return approvedForTrip
      const anyForTrip = bookings.find((b) => b.tripId === activeTrip.id && b.status !== 'refunded')
      if (anyForTrip) return anyForTrip
    }
    const defaultCode = preset.hero.floatingPass.code
    return bookings.find((b) => b.passCode === defaultCode) || bookings[0] || null
  }, [activeTrip, activePresetId, bookings, myBookings, lastBookedPassByPreset, preset.hero.floatingPass.code])

  const openPassModal = (code = '') => {
    setPassModalState({ open: true, code: code || dockedPass?.passCode || '' })
  }

  const handleScrollToDepartures = () => {
    document
      .getElementById('departures')
      ?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' })
  }

  const isGrotesk = skin.headingStyle === 'grotesk'
  const isWedding = activePresetId === 'weddings'
  const isTreks = activePresetId === 'treks'
  const isCharters = activePresetId === 'charters'

  const defaultHeroHeadline = `${preset.hero.headlineTop} ${preset.hero.headlineBottom}`.trim()
  const activeHeroHeadline = (storefront.heroHeadline ?? defaultHeroHeadline).trim() || defaultHeroHeadline
  const isDefaultHeadline = activeHeroHeadline === defaultHeroHeadline
  const customHeadlineLines = activeHeroHeadline
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const heroSubtitle = storefront.heroSubtitle ?? preset.hero.subcopy
  const heroCtaLabel = storefront.heroCtaLabel?.trim() || preset.hero.ctaLabel

  const heroVideoSrc = storefront.heroMediaType === 'video' ? storefront.heroVideoUrl : ''
  const heroPosterSrc = storefront.heroPhotoUrl || skin.heroPoster
  const heroImageSrc = storefront.heroPhotoUrl || skin.heroImage

  const exteriorOverridden =
    Boolean(storefront.defaultExteriorPhoto) &&
    storefront.defaultExteriorPhoto !== defaultStorefront.defaultExteriorPhoto
  const interiorOverridden =
    Boolean(storefront.defaultInteriorPhoto) &&
    storefront.defaultInteriorPhoto !== defaultStorefront.defaultInteriorPhoto

  const resolvedExteriorPhoto =
    activeTrip?.customExteriorPhoto ||
    (exteriorOverridden
      ? storefront.defaultExteriorPhoto
      : activeTrip?.exteriorPhoto || storefront.defaultExteriorPhoto)

  const resolvedInteriorPhoto =
    activeTrip?.customInteriorPhoto ||
    (interiorOverridden
      ? storefront.defaultInteriorPhoto
      : activeTrip?.interiorPhoto || storefront.defaultInteriorPhoto)

  const fleetAnchor = isWedding
    ? '#cabin-strip'
    : isCharters
      ? '#charters-cabin'
      : '#treks-cabin'

  const isLightSticky = scrolled && isWedding
  const scrolledNavBg = isWedding
    ? 'rgba(244, 239, 230, 0.88)'
    : isCharters
      ? 'rgba(15, 21, 29, 0.84)'
      : 'rgba(13, 18, 16, 0.82)'

  const heroForeground = (
    <div className="relative z-10 flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 pt-24 sm:pt-28 pb-5 sm:pb-7 flex flex-col justify-between gap-6">
      {/* Upper Split: Headline Center-Left + Opposite-Parallax Floating Frosted QR Pass Lower-Right */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 sm:pt-6">
        <motion.div
          style={prefersReduced ? undefined : { y: headlineY, opacity: headlineOpacity }}
          className={`lg:col-span-7 self-center will-change-transform ${
            isGrotesk ? 'max-w-[740px]' : 'max-w-[640px]'
          }`}
        >
          <h1
            key={`h1-${activePresetId}-${activeHeroHeadline}`}
            className={`text-[#F7F5F0] ${
              isGrotesk
                ? 'font-sans font-semibold text-[38px] sm:text-[52px] lg:text-[56px] xl:text-[62px] leading-[1.04] tracking-[-0.035em]'
                : 'font-editorial font-normal text-[50px] sm:text-[68px] lg:text-[82px] leading-[0.94] tracking-[-0.02em]'
            }`}
          >
            {isDefaultHeadline ? (
              <>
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
              </>
            ) : (
              customHeadlineLines.map((line, idx) => (
                <span key={`${idx}-${line}`} className="block overflow-hidden pb-1">
                  <motion.span
                    className="block"
                    initial={prefersReduced ? { opacity: 0 } : { y: '100%', opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.58, delay: idx * 0.08, ease: EASE_EDITORIAL }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))
            )}
          </h1>

          {heroSubtitle && (
            <motion.p
              key={`sub-${activePresetId}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16, ease: EASE_EDITORIAL }}
              className="mt-4 sm:mt-5 text-[15px] sm:text-[17px] leading-relaxed text-[#F7F5F0]/88 max-w-[460px] text-pretty"
            >
              {heroSubtitle}
            </motion.p>
          )}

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
              <span>{heroCtaLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </motion.div>
        </motion.div>

        {/* Lower-Right Floating Frosted-Glass QR Boarding Pass with Opposite Parallax (hidden on mobile) */}
        <motion.div
          style={prefersReduced ? undefined : { x: passX, y: passY }}
          className="hidden md:flex lg:col-span-5 lg:justify-end self-end pb-1 will-change-transform"
        >
          <FloatingHeroPass
            preset={preset}
            skin={skin}
            brandName={brand.name || 'YOUR BRAND'}
            onInspectPass={(code) => openPassModal(code)}
          />
        </motion.div>
      </div>

      {/* Bottom-Anchored Frosted Quick-Booking / RSVP Bar wrapped in CursorSpotlightCard */}
      {activeTrip && (
        <motion.div
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.28, ease: EASE_EDITORIAL }}
        >
          <CursorSpotlightCard
            reducedMotion={Boolean(prefersReduced)}
            className="w-full rounded-[10px] border-white/[0.12] shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
            innerClassName="px-4 py-3 sm:px-6 sm:py-4"
            style={{ backgroundColor: skin.glassBarBg }}
          >
            <div className="flex flex-col gap-3 md:grid md:grid-cols-12 md:gap-4 md:items-center">
              {/* Row 1 on mobile / Column 1 on desktop: Route Selector + compact live seats on < md */}
              <div className="md:col-span-4 min-w-0 flex items-end justify-between gap-3 md:block">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-quick-route"
                    className="block font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/55 mb-0.5"
                  >
                    Route
                  </label>
                  <div className="relative inline-flex items-center w-full">
                    <select
                      id="hero-quick-route"
                      value={activeTrip.id}
                      onChange={(e) => setActiveTripId(e.target.value)}
                      className="w-full appearance-none bg-transparent pr-6 py-0.5 text-[14px] sm:text-[15.5px] font-medium text-[#F7F5F0] truncate focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 rounded-[4px] cursor-pointer"
                    >
                      {trips.map((t) => (
                        <option key={t.id} value={t.id} className="bg-[#121214] text-[#F7F5F0]">
                          {t.routeTitle}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-white/70 pointer-events-none absolute right-0 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {/* Compact live seats pill for mobile Row 1 */}
                <div className="md:hidden shrink-0 pl-3 border-l border-white/[0.12] pb-0.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#F7F5F0] whitespace-nowrap">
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
                      <span className="inline-flex items-baseline gap-1 font-mono-tabular">
                        <RollingNumber
                          value={activeTrip.remainingSeats}
                          className="font-semibold text-[#F7F5F0]"
                        />
                        <span className="text-white/65">left</span>
                      </span>
                    ) : (
                      <span>{activeTrip.availabilityLabel}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Column 2 (desktop): Departure Slot */}
              <div className="hidden md:block md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/[0.12]">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/55">
                  {preset.hero.quickBarCol2Label}
                </p>
                <p className="font-mono-tabular text-[12.5px] sm:text-[14.5px] font-medium text-[#F7F5F0] mt-0.5 truncate">
                  {activeTrip.departureDate.replace(/^[A-Za-z]+,\s*/, '')} ·{' '}
                  {activeTrip.departureTime}
                </p>
              </div>

              {/* Column 3 (desktop): Live Seats Available with Rolling-Digit Odometer */}
              <div className="hidden md:block md:col-span-3 min-w-0 md:pl-5 md:border-l md:border-white/[0.12]">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-white/55">
                  {activeTrip.effectiveShowLiveCount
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
                        !activeTrip.bookingsOpen || activeTrip.remainingSeats === 0
                          ? '#E07A5F'
                          : '#4ADE80',
                    }}
                  />
                  {!activeTrip.bookingsOpen ? (
                    <span className="truncate">Closed</span>
                  ) : activeTrip.remainingSeats === 0 ? (
                    <span className="truncate">Full</span>
                  ) : activeTrip.effectiveShowLiveCount ? (
                    <span className="inline-flex items-baseline gap-1 font-mono-tabular truncate">
                      <RollingNumber
                        value={activeTrip.remainingSeats}
                        className="font-semibold text-[#F7F5F0]"
                      />
                      <span className="text-white/70">of {activeTrip.capacity} Open</span>
                    </span>
                  ) : (
                    <span className="truncate">{activeTrip.availabilityLabel}</span>
                  )}
                </div>
              </div>

              {/* Row 2 on mobile / Column 4 on desktop: Crisp Full-Width Mobile CTA */}
              <div className="md:col-span-2 flex md:justify-end">
                <button
                  id="btn-hero-quick-book"
                  type="button"
                  disabled={!activeTrip.bookingsOpen || activeTrip.remainingSeats === 0}
                  onClick={() => setBookingTripId(activeTrip.id)}
                  className="w-full md:w-auto whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#F7F5F0] hover:bg-white text-[#111111] px-6 py-2.5 sm:py-3 text-[13.5px] font-semibold active:scale-[0.98] transition-[background-color,transform] duration-150 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                >
                  <span>
                    {!activeTrip.bookingsOpen
                      ? 'Closed'
                      : activeTrip.remainingSeats === 0
                        ? 'Full'
                        : preset.hero.quickBarAction}
                  </span>
                  {activeTrip.bookingsOpen && activeTrip.remainingSeats > 0 && isWedding && (
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </CursorSpotlightCard>
        </motion.div>
      )}
    </div>
  )

  const footerBg = isWedding ? '#EBE4D8' : isCharters ? '#0D1218' : '#0B0F0D'
  const footerText = isWedding ? 'text-[#57534E]' : 'text-white/60'
  const footerStrong = isWedding ? 'text-[#1C1917]' : 'text-[#F7F5F0]'
  const footerBorder = isWedding ? 'border-[#1C1917]/[0.09]' : 'border-white/[0.08]'

  return (
    <div
      className="min-h-svh overflow-x-clip transition-colors duration-500"
      style={{
        backgroundColor: isWedding ? '#F4EFE6' : isCharters ? '#11161D' : skin.pageBg,
      }}
    >
      {/* FLOATING TRANSPARENT NAVBAR — Generous clearance at y=0, frosted theme-matched sticky bar >= 40px */}
      <header
        data-scrolled={scrolled ? 'true' : 'false'}
        className={`fixed top-0 inset-x-0 z-40 transition-[background-color,backdrop-filter,border-color,box-shadow] duration-300 ${
          scrolled
            ? isWedding
              ? 'backdrop-blur-md border-b border-[#1C1917]/[0.1] shadow-[0_4px_24px_rgba(28,25,23,0.06)]'
              : 'backdrop-blur-md border-b border-white/[0.1] shadow-[0_6px_28px_rgba(0,0,0,0.32)]'
            : 'border-b border-transparent backdrop-blur-none'
        }`}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          backgroundColor: scrolled ? scrolledNavBg : 'transparent',
        }}
      >
        <div
          className={`max-w-[1280px] mx-auto flex items-center justify-between gap-4 transition-[padding] duration-300 ${
            scrolled ? 'py-3.5 px-6 md:px-10' : 'pt-6 md:pt-7 pb-4 px-6 md:px-10 min-h-[72px]'
          }`}
        >
          {/* Left: Minimal Monogram + Live-Editable Wordmark */}
          <a
            href="#top"
            className={`flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 rounded-[4px] ${
              isLightSticky ? 'focus-visible:ring-[#1C1917]/60' : 'focus-visible:ring-white/70'
            }`}
          >
            <BrandMark brand={brand} size="md" tone={isLightSticky ? 'light' : 'dark'} />
            <span
              translate="no"
              className={`font-mono-tabular text-[13px] sm:text-[14px] leading-normal py-0.5 font-semibold uppercase tracking-[0.2em] truncate transition-colors duration-300 ${
                isLightSticky ? 'text-[#1C1917]' : 'text-[#F7F5F0]'
              }`}
            >
              {brand.name || 'YOUR BRAND'}
            </span>
          </a>

          {/* Right: 4 Preset-Native Links + 1 Discreet Customize Icon Button */}
          <div className="flex items-center gap-5 sm:gap-7 shrink-0">
            <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[14px]">
              <a
                href="#departures"
                className={`transition-colors whitespace-nowrap ${
                  isLightSticky
                    ? 'text-[#1C1917]/80 hover:text-[#1C1917]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                {preset.nav.departures}
              </a>
              <a
                href={fleetAnchor}
                className={`transition-colors whitespace-nowrap ${
                  isLightSticky
                    ? 'text-[#1C1917]/80 hover:text-[#1C1917]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                {preset.nav.fleet}
              </a>
              <button
                id="nav-my-pass"
                type="button"
                onClick={() => openPassModal()}
                className={`transition-colors whitespace-nowrap cursor-pointer ${
                  isLightSticky
                    ? 'text-[#1C1917]/80 hover:text-[#1C1917]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                {preset.nav.pass}
              </button>
              <Link
                to={`/demo/admin?preset=${activePresetId}`}
                className={`transition-colors whitespace-nowrap ${
                  isLightSticky
                    ? 'text-[#1C1917]/80 hover:text-[#1C1917]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                {preset.nav.admin}
              </Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => openPassModal()}
                className={`md:hidden whitespace-nowrap text-[13px] font-medium px-2.5 py-1.5 rounded-[6px] border transition-colors cursor-pointer ${
                  isLightSticky
                    ? 'text-[#1C1917]/90 hover:text-[#1C1917] border-[#1C1917]/[0.18]'
                    : 'text-[#F7F5F0]/90 hover:text-white border-white/[0.14]'
                }`}
              >
                {preset.nav.pass}
              </button>

              <button
                id="btn-open-customizer"
                type="button"
                onClick={() => setCustomizerOpen(true)}
                aria-label="Customize Brand"
                title="Customize Brand"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
                  isLightSticky
                    ? 'text-[#1C1917]/80 hover:text-[#1C1917] hover:bg-[#1C1917]/[0.07] focus-visible:ring-[#1C1917]/60'
                    : 'text-white/80 hover:text-white hover:bg-white/10 focus-visible:ring-white/75'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* PRESET-SPECIFIC HERO + BELOW-THE-FOLD SINGLE-VIEWPORT COCKPIT */}
      {isTreks ? (
        <div ref={treksStageRef} className="relative">
          {/* Sticky Pinned Full-Bleed Misty Mountain Video Backdrop behind Hero + Glass Bento Cockpit */}
          <div className="sticky top-0 h-svh w-full overflow-hidden pointer-events-none z-0 bg-[#0B0D0C]">
            <motion.div
              style={prefersReduced ? { filter: 'brightness(0.75)' } : { filter: treksBrightness }}
              className="absolute inset-0 will-change-[filter]"
            >
              <HeroAmbientMotion
                key="treks-pinned"
                preset="treks"
                videoSrc={heroVideoSrc}
                posterSrc={heroPosterSrc}
                imageSrc={heroImageSrc}
                parallaxX={parallaxX}
                parallaxY={parallaxY}
                reducedMotion={Boolean(prefersReduced)}
              />
            </motion.div>
          </div>

          {/* Foreground Layer overlapping the sticky backdrop */}
          <div className="relative z-10 -mt-[100svh]">
            <section
              id="top"
              ref={heroRef}
              onMouseMove={handleStageMouseMove}
              onMouseLeave={handleStageMouseLeave}
              className="relative min-h-[100svh] flex flex-col"
            >
              {heroForeground}
            </section>

            <TreksCockpit
              trips={trips}
              activeTrip={activeTrip}
              dockedPass={dockedPass}
              brandName={brand.name || 'YOUR BRAND'}
              storefront={storefront}
              resolvedInteriorPhoto={resolvedInteriorPhoto}
              onSelectTrip={setActiveTripId}
              onBookTrip={(id) => setBookingTripId(id)}
              onInspectPass={(code) => openPassModal(code)}
              onViewCoach={(id) => setMediaTripId(id)}
            />
          </div>
        </div>
      ) : (
        <>
          <section
            id="top"
            ref={heroRef}
            onMouseMove={handleStageMouseMove}
            onMouseLeave={handleStageMouseLeave}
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
              <div className="absolute inset-0 z-0 bg-black">
                <HeroAmbientMotion
                  key={activePresetId}
                  preset={activePresetId}
                  videoSrc={heroVideoSrc}
                  posterSrc={heroPosterSrc}
                  imageSrc={heroImageSrc}
                  parallaxX={parallaxX}
                  parallaxY={parallaxY}
                  reducedMotion={Boolean(prefersReduced)}
                />
              </div>

              {heroForeground}
            </motion.div>
          </section>

          {isWedding ? (
            <WeddingsCockpit
              trips={trips}
              activeTrip={activeTrip}
              dockedPass={dockedPass}
              brandName={brand.name || 'YOUR BRAND'}
              storefront={storefront}
              resolvedInteriorPhoto={resolvedInteriorPhoto}
              onSelectTrip={setActiveTripId}
              onBookTrip={(id) => setBookingTripId(id)}
              onInspectPass={(code) => openPassModal(code)}
              onViewCoach={(id) => setMediaTripId(id)}
            />
          ) : (
            <ChartersCockpit
              trips={trips}
              activeTrip={activeTrip}
              dockedPass={dockedPass}
              brandName={brand.name || 'YOUR BRAND'}
              storefront={storefront}
              resolvedExteriorPhoto={resolvedExteriorPhoto}
              resolvedInteriorPhoto={resolvedInteriorPhoto}
              onSelectTrip={setActiveTripId}
              onBookTrip={(id) => setBookingTripId(id)}
              onInspectPass={(code) => openPassModal(code)}
              onViewCoach={(id) => setMediaTripId(id)}
            />
          )}
        </>
      )}

      {/* ULTRA-QUIET SINGLE-LINE FOOTER */}
      <footer
        className={`relative z-10 border-t ${footerBorder} py-6`}
        style={{ backgroundColor: footerBg }}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              translate="no"
              className={`font-mono-tabular text-[11.5px] font-semibold uppercase tracking-[0.16em] truncate ${footerStrong}`}
            >
              {brand.name || 'YOUR BRAND'}
            </span>
            <span className={`text-[12px] hidden sm:inline ${footerText}`}>·</span>
            <span className={`text-[12px] truncate ${footerText}`}>{brand.tagline}</span>
          </div>

          <div className={`flex flex-wrap items-center gap-5 text-[12px] ${footerText}`}>
            <button
              type="button"
              onClick={() => openPassModal()}
              className="hover:opacity-100 opacity-85 transition-opacity cursor-pointer"
            >
              {preset.nav.pass}
            </button>
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="hover:opacity-100 opacity-85 transition-opacity cursor-pointer"
            >
              Customize
            </button>
            <Link
              to={`/demo/admin?preset=${activePresetId}`}
              className="hover:opacity-100 opacity-85 transition-opacity"
            >
              {preset.nav.admin}
            </Link>
            <button
              type="button"
              onClick={() => {
                resetDemo()
                setResetNotice(true)
                setTimeout(() => setResetNotice(false), 1800)
              }}
              className="hover:opacity-100 opacity-85 transition-opacity cursor-pointer"
            >
              {resetNotice ? 'Reset Done' : 'Reset'}
            </button>
          </div>
        </div>
      </footer>

      {/* Drawers & Modals */}
      <BrandCustomizerDrawer open={customizerOpen} onClose={() => setCustomizerOpen(false)} />

      <MyPassModal
        key={`pass-modal-${activePresetId}-${passModalState.open}`}
        open={passModalState.open}
        onClose={() => setPassModalState({ open: false, code: '' })}
        initialCode={passModalState.code}
        bookings={bookings}
        myBookings={myBookings}
        trips={trips}
        preset={preset}
        brand={brand}
        accent={accent}
        skin={skin}
      />

      <AnimatePresence>
        {activeBookingTrip && (
          <DemoBookingDrawer
            key={activeBookingTrip.id}
            trip={activeBookingTrip}
            onClose={() => setBookingTripId(null)}
            onBooked={(created) => {
              setActiveTripId(created.tripId)
              setLastBookedPassByPreset((prev) => ({
                ...prev,
                [activePresetId]: created.passCode,
              }))
            }}
            onViewPass={(code) => openPassModal(code)}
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
