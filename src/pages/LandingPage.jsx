import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  Pause,
  Play,
  Users,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useShuttleData } from '../hooks/useShuttleData'
import { formatFare, formatTime12h, normalizeRouteDisplay } from '../lib/format'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import SplashIntro from '../components/SplashIntro'
import RouteHeroGraphic from '../components/RouteHeroGraphic'
import ShuttleSlotsSection from '../components/ShuttleSlotsSection'
import BookingModal from '../components/BookingModal'
import WaitlistModal from '../components/WaitlistModal'
import GroupRequestModal from '../components/GroupRequestModal'
import PhotoLightbox from '../components/PhotoLightbox'
import {
  EditorialToast,
  MaskedLineReveal,
  NumberPopIn,
} from '../components/MotionPrimitives'
import { EASE_EDITORIAL } from '../lib/motion'

const JOURNEY_STEPS = [
  {
    num: '01',
    title: 'Pick Your Slot',
    body: 'Choose RGIA Airport or Secunderabad Jn across Dec 16 & 17, inspect the exact SML Executive AC bus, and check live seat openings.',
  },
  {
    num: '02',
    title: 'Pay via UPI, Net Banking or Cash',
    body: 'Complete our quick 2-step checkout with transparent booking terms, compressed receipt upload, or on-campus cash confirmation.',
  },
  {
    num: '03',
    title: 'Board at BITS Main Gate with QR Pass',
    body: 'Once verified, your per-bus WhatsApp group unlocks automatically. Show your scannable QR boarding pass to our gate coordinator.',
  },
]

const FLEET_SPECS = [
  { label: 'Capacity', value: '22-Seater' },
  { label: 'Seating', value: '2×1 Pushback' },
  { label: 'Comfort', value: 'Overhead AC & Luggage Racks' },
  { label: 'Operator', value: 'Topcabs · SML Executive' },
]

export default function LandingPage() {
  const { user, isAdmin, openAuthPrompt, consumePendingAction } = useAuth()
  const prefersReduced = useReducedMotion()
  const journeyRef = useRef(null)
  const toastTimerRef = useRef(null)

  const [toast, setToast] = useState(null)
  const [tickerPaused, setTickerPaused] = useState(false)
  const [selectedRouteId, setSelectedRouteId] = useState('')
  const [selectedDate, setSelectedDate] = useState('')

  const [bookingTarget, setBookingTarget] = useState(null)
  const [waitlistTarget, setWaitlistTarget] = useState(null)
  const [groupRequestOpen, setGroupRequestOpen] = useState(false)
  const [mediaLightbox, setMediaLightbox] = useState(null)

  const showToast = useCallback((message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ id: Date.now(), message })
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 2400)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const {
    orderedRoutes,
    buses,
    statsMap,
    config,
    loading,
    refreshing,
    error,
    errorKey,
    totalBooked,
    minGroupSize,
    showTotalBooked,
    fleetMedia,
    airportFare,
    stationFare,
    fetchData,
  } = useShuttleData({ onRefreshNotify: showToast })

  // Scroll-linked emerald progress line for the 3-step journey
  const { scrollYProgress: journeyScroll } = useScroll({
    target: journeyRef,
    offset: ['start 78%', 'end 62%'],
  })
  const journeyProgress = useSpring(journeyScroll, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  })

  // Resume pending auth action after Google OAuth redirect back to /
  useEffect(() => {
    if (!user || loading) return
    const pending = consumePendingAction()
    if (!pending) return

    if (pending.action === 'group_request') {
      setGroupRequestOpen(true)
      return
    }
    if (!buses.length) return

    if (pending.action === 'book' && pending.busId) {
      const targetBus = buses.find((b) => b.id === pending.busId)
      if (targetBus) {
        const targetRoute = orderedRoutes.find((r) => r.id === targetBus.route_id)
        setSelectedRouteId(targetBus.route_id)
        setSelectedDate(targetBus.travel_date)
        setBookingTarget({ bus: targetBus, route: targetRoute })
      }
    } else if (pending.action === 'waitlist' && pending.busId) {
      const targetBus = buses.find((b) => b.id === pending.busId)
      if (targetBus) {
        const targetRoute = orderedRoutes.find((r) => r.id === targetBus.route_id)
        setSelectedRouteId(targetBus.route_id)
        setSelectedDate(targetBus.travel_date)
        setWaitlistTarget({ bus: targetBus, route: targetRoute })
      }
    }
  }, [user, loading, buses, orderedRoutes, consumePendingAction])

  const handleBookClick = (bus, route) => {
    if (!user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to book your seat.',
        { action: 'book', busId: bus.id },
        '/'
      )
      return
    }
    setBookingTarget({ bus, route })
  }

  const handleWaitlistClick = (bus, route) => {
    if (!user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to join the waitlist.',
        { action: 'waitlist', busId: bus.id },
        '/'
      )
      return
    }
    setWaitlistTarget({ bus, route })
  }

  const handleGroupRequestClick = () => {
    if (!user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to request a dedicated group shuttle.',
        { action: 'group_request' },
        '/'
      )
      return
    }
    setGroupRequestOpen(true)
  }

  const openFleetMedia = (initialTab = 'exterior') => {
    setMediaLightbox({
      photos: [fleetMedia.exterior, fleetMedia.interior].filter(Boolean),
      videoUrl: fleetMedia.videoUrl,
      initialTab,
      title: 'SML Executive AC Bus · Topcabs',
      subtitle: '22-Seater · 2×1 Pushback · Overhead AC & Luggage Racks',
    })
  }

  const scrollToSlots = () => {
    const el = document.getElementById('slots')
    if (el) {
      el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' })
    }
  }

  const liveSlotCount = buses.length > 0 ? buses.length : 16

  // Build departure ticker items dynamically from live slots (or clean schedule baseline when paused)
  const tickerItems =
    buses.length > 0
      ? buses.slice(0, 8).map((b) => {
          const r = orderedRoutes.find((item) => item.id === b.route_id)
          const dest = normalizeRouteDisplay(r, b.route_id).name
          return `${formatTime12h(b.departure_time)} · BPHC → ${dest.toUpperCase()} (${formatFare(b.fare)})`
        })
      : [
          `BITS MAIN GATE → RGIA AIRPORT · ${formatFare(airportFare)} FLAT`,
          `BITS MAIN GATE → SECUNDERABAD JN · ${formatFare(stationFare)} FLAT`,
          'DEC 16 & DEC 17 DEPARTURES · SML EXECUTIVE AC',
          '22-SEATER · 2×1 PUSHBACK · INSTANT QR BOARDING PASS',
        ]

  const airportSavingsPct = Math.round(((1200 - airportFare) / 1200) * 100)

  return (
    <div className="min-h-svh overflow-x-clip bg-[#FAF8F4] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#141413] dark:focus:bg-[#F4F2EC] focus:text-white dark:focus:text-[#141413] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <SplashIntro
        splashMode={config?.splash_mode}
        totalBooked={totalBooked}
        dataReady={!loading}
      />

      <TopBar
        totalBooked={totalBooked}
        showTotalBooked={showTotalBooked}
        maxWidthClass="max-w-6xl"
      />

      <main id="main-content" className="flex-1">
        {/* =====================================================================
            SECTION 1: KINETIC EDITORIAL HERO (100svh)
           ===================================================================== */}
        <section
          aria-label="BPHC Shuttle hero"
          className="relative min-h-[calc(100svh-5.25rem)] flex flex-col justify-between border-b border-[#E4E0D6] dark:border-[#242320]"
        >
          {/* Quiet archival corner registration hairlines */}
          <span
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute top-5 left-6 font-mono-tabular text-[13px] text-[#141413]/25 dark:text-[#F4F2EC]/20"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="hidden lg:block pointer-events-none select-none absolute top-5 right-6 font-mono-tabular text-[13px] text-[#141413]/25 dark:text-[#F4F2EC]/20"
          >
            +
          </span>

          <div className="flex-1 flex items-center">
            <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">
              {/* Left Typographic Column */}
              <div className="lg:col-span-7 space-y-5 sm:space-y-6">
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                  className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] px-3.5 py-1.5 shadow-[0_1px_2px_rgba(28,25,20,0.03)]"
                >
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] shrink-0"
                  />
                  <span className="font-mono-tabular text-[12px] font-semibold tracking-[0.06em] uppercase text-[#141413] dark:text-[#F4F2EC]">
                    BITS Hyderabad · Dec 16–17 Shuttles
                  </span>
                </motion.div>

                <h1 className="font-serif text-[clamp(3.35rem,9vw,6.2rem)] leading-[0.93] tracking-[-0.03em] font-normal text-[#141413] dark:text-[#F4F2EC] [text-wrap:balance]">
                  <MaskedLineReveal delay={0.04}>Skip the</MaskedLineReveal>
                  <MaskedLineReveal delay={0.14}>
                    <em className="italic">cab hunt</em>
                    <span className="not-italic text-[#0F6E4A] dark:text-[#10B981]">.</span>
                  </MaskedLineReveal>
                </h1>

                <motion.p
                  initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.22, ease: EASE_EDITORIAL }}
                  className="max-w-xl text-[15.5px] sm:text-[17px] leading-[1.6] text-[#52504A] dark:text-[#A39F96] [text-wrap:pretty]"
                >
                  Direct SML Executive AC shuttles from BITS Main Gate to RGIA Airport and
                  Secunderabad Jn. Fixed student fares, live seat availability, and instant QR
                  boarding passes—zero surge pricing or last-minute cancellations.
                </motion.p>

                {/* Single-line Primary & Secondary CTAs */}
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.3, ease: EASE_EDITORIAL }}
                  className="flex flex-wrap items-center gap-3 pt-1"
                >
                  <button
                    id="hero-cta-reserve"
                    type="button"
                    onClick={scrollToSlots}
                    className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#272725] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14.5px] px-5 sm:px-6 py-3.5 whitespace-nowrap shrink-0 shadow-archival active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F4] dark:focus-visible:ring-offset-[#0E0E0D] cursor-pointer"
                  >
                    <span>Reserve Your Seat</span>
                    <ArrowRight
                      className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>

                  <Link
                    id="hero-cta-slots"
                    to="/book"
                    className="group inline-flex items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-[#171716] hover:bg-[#F3F0E8] dark:hover:bg-[#22211F] border border-[#DFDBD0] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[14.5px] px-5 py-3.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F4] dark:focus-visible:ring-offset-[#0E0E0D]"
                  >
                    <span>View {liveSlotCount} Bus Slots</span>
                    <ArrowUpRight
                      className="w-4 h-4 shrink-0 text-[#52504A] dark:text-[#A39F96] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </motion.div>

                {/* Quiet Key Proof Strip (no badges/cards) */}
                <motion.dl
                  initial={prefersReduced ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.38 }}
                  className="pt-4 border-t border-[#E4E0D6] dark:border-[#242320] grid grid-cols-3 gap-4 max-w-lg"
                >
                  <div>
                    <dt className="text-[12px] font-medium text-[#52504A] dark:text-[#A39F96]">
                      RGIA Airport
                    </dt>
                    <dd className="mt-0.5 font-mono-tabular text-[17px] sm:text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                      {formatFare(airportFare)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] font-medium text-[#52504A] dark:text-[#A39F96]">
                      Secunderabad
                    </dt>
                    <dd className="mt-0.5 font-mono-tabular text-[17px] sm:text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                      {formatFare(stationFare)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] font-medium text-[#52504A] dark:text-[#A39F96]">
                      Boarding Gate
                    </dt>
                    <dd className="mt-0.5 font-mono-tabular text-[15px] sm:text-[16px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
                      Main Gate
                    </dd>
                  </div>
                </motion.dl>
              </div>

              {/* Right Architectural SVG Route & Boarding Pass Graphic */}
              <div className="lg:col-span-5">
                <RouteHeroGraphic
                  airportFare={airportFare}
                  stationFare={stationFare}
                  slotCount={liveSlotCount}
                  totalBooked={totalBooked}
                  showTotalBooked={showTotalBooked}
                />
              </div>
            </div>
          </div>

          {/* Live Departure Ticker Strip */}
          <div className="border-t border-[#E4E0D6] dark:border-[#242320] bg-[#F3F0E8]/75 dark:bg-[#131312]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-3 h-11">
              <div className="flex-1 overflow-hidden min-w-0">
                <div
                  className="ticker-track items-center gap-8 font-mono-tabular text-[12px] font-semibold tracking-[0.05em] text-[#52504A] dark:text-[#A39F96]"
                  data-paused={tickerPaused ? 'true' : 'false'}
                >
                  {[...tickerItems, ...tickerItems].map((item, idx) => (
                    <span
                      key={idx}
                      aria-hidden={idx >= tickerItems.length}
                      className="inline-flex items-center gap-3 whitespace-nowrap"
                    >
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] shrink-0"
                      />
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTickerPaused((p) => !p)}
                aria-label={tickerPaused ? 'Resume departure ticker' : 'Pause departure ticker'}
                aria-pressed={tickerPaused}
                className="shrink-0 inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#DFDBD0] dark:border-[#2A2926] bg-white dark:bg-[#171716] text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
              >
                {tickerPaused ? (
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                ) : (
                  <Pause className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 2: FARE & REALITY COMPARISON BAND (SWISS HAIRLINE GRID)
           ===================================================================== */}
        <section
          aria-labelledby="fare-comparison-heading"
          className="border-b border-[#E4E0D6] dark:border-[#242320] py-16 sm:py-24"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end mb-10 sm:mb-12">
              <div className="lg:col-span-7">
                <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0F6E4A] dark:text-[#10B981]">
                  Fare Reality · Winter Break Peak
                </p>
                <h2
                  id="fare-comparison-heading"
                  className="mt-2.5 font-serif text-[clamp(2.25rem,5vw,3.5rem)] leading-[0.98] tracking-[-0.025em] text-[#141413] dark:text-[#F4F2EC] [text-wrap:balance]"
                >
                  Same highway.{' '}
                  <em className="italic">A third of the fare</em>
                  <span className="text-[#0F6E4A] dark:text-[#10B981]">.</span>
                </h2>
              </div>
              <p className="lg:col-span-5 text-[14.5px] leading-relaxed text-[#52504A] dark:text-[#A39F96] [text-wrap:pretty]">
                Exam-week morning cabs from Jawahar Nagar spike past ₹1,200 with repeated driver
                cancellations. Lock a confirmed AC seat at a flat campus rate before you pack.
              </p>
            </div>

            {/* Pure Swiss Hairline Grid (No chunky cards) */}
            <div className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-[#D8D3C8] dark:border-[#2A2926] divide-y md:divide-y-0 md:divide-x divide-[#D8D3C8] dark:divide-[#2A2926]">
              {/* Column 1: Cab Surge */}
              <div className="py-7 md:py-8 md:pr-8 flex flex-col justify-between gap-4">
                <div>
                  <span className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.08em] text-[#52504A] dark:text-[#A39F96]">
                    Last-Minute App Cab
                  </span>
                  <div className="mt-3 flex items-baseline gap-2">
                    <NumberPopIn
                      value={1200}
                      prefix="₹"
                      suffix="+"
                      className="text-[40px] sm:text-[46px] font-bold tracking-[-0.03em] text-[#52504A] dark:text-[#8E8B82] line-through decoration-[#C93B3B]/70 decoration-2"
                    />
                  </div>
                </div>
                <p className="text-[13.5px] leading-relaxed text-[#52504A] dark:text-[#A39F96]">
                  Peak-hour surge to RGIA Airport, 30–45 min pickup delays, and driver demands for
                  extra cash off-meter.
                </p>
              </div>

              {/* Column 2: RGIA Airport Shuttle (Highlighted with Forest Emerald Hairline Accent) */}
              <div className="relative py-7 md:py-8 md:px-8 flex flex-col justify-between gap-4 bg-[#E8F5EE]/45 dark:bg-[#10B981]/[0.06]">
                <span
                  aria-hidden="true"
                  className="hidden md:block absolute inset-x-0 top-0 h-[2.5px] bg-[#0F6E4A] dark:bg-[#10B981]"
                />
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F6E4A] dark:text-[#10B981]">
                      BPHC → RGIA Airport
                    </span>
                    <span className="font-mono-tabular text-[12px] font-bold text-[#0F6E4A] dark:text-[#10B981] whitespace-nowrap">
                      SAVE ~{airportSavingsPct}%
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <NumberPopIn
                      value={airportFare}
                      prefix="₹"
                      className="text-[44px] sm:text-[50px] font-bold tracking-[-0.03em] text-[#141413] dark:text-[#F4F2EC]"
                    />
                    <span className="text-[13px] font-medium text-[#52504A] dark:text-[#A39F96]">
                      / seat
                    </span>
                  </div>
                </div>
                <p className="text-[13.5px] leading-relaxed text-[#141413] dark:text-[#E7E4DC]">
                  Direct via Outer Ring Road in a 22-seater SML Executive AC coach with dedicated
                  luggage racks and on-time Main Gate departure.
                </p>
              </div>

              {/* Column 3: Secunderabad Jn Shuttle */}
              <div className="py-7 md:py-8 md:pl-8 flex flex-col justify-between gap-4">
                <div>
                  <span className="font-mono-tabular text-[12px] font-bold uppercase tracking-[0.08em] text-[#141413] dark:text-[#F4F2EC]">
                    BPHC → Secunderabad Jn
                  </span>
                  <div className="mt-3 flex items-baseline gap-2">
                    <NumberPopIn
                      value={stationFare}
                      prefix="₹"
                      className="text-[44px] sm:text-[50px] font-bold tracking-[-0.03em] text-[#141413] dark:text-[#F4F2EC]"
                    />
                    <span className="text-[13px] font-medium text-[#52504A] dark:text-[#A39F96]">
                      / seat
                    </span>
                  </div>
                </div>
                <p className="text-[13.5px] leading-relaxed text-[#52504A] dark:text-[#A39F96]">
                  Flat AC seat directly to Secunderabad Railway Station—timed cleanly around major
                  express departures.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 3: REAL FLEET SHOWCASE (SML EXECUTIVE AC)
           ===================================================================== */}
        <section
          aria-labelledby="fleet-showcase-heading"
          className="border-b border-[#E4E0D6] dark:border-[#242320] py-16 sm:py-24"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0F6E4A] dark:text-[#10B981]">
                  Inspected Real Fleet · Topcabs
                </p>
                <h2
                  id="fleet-showcase-heading"
                  className="mt-2.5 font-serif text-[clamp(2.2rem,4.8vw,3.4rem)] leading-[0.98] tracking-[-0.025em] text-[#141413] dark:text-[#F4F2EC] [text-wrap:balance]"
                >
                  See the exact coach <em className="italic">before</em> you board
                  <span className="text-[#0F6E4A] dark:text-[#10B981]">.</span>
                </h2>
              </div>

              <button
                type="button"
                onClick={() => openFleetMedia('video')}
                className="self-start sm:self-end inline-flex items-center gap-2 rounded-xl bg-white dark:bg-[#171716] hover:bg-[#F3F0E8] dark:hover:bg-[#22211F] border border-[#DFDBD0] dark:border-[#2A2926] px-4 py-2.5 text-[13.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
              >
                <Play
                  className="w-3.5 h-3.5 fill-current text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                  aria-hidden="true"
                />
                <span>Watch Walkthrough Video</span>
              </button>
            </div>

            {/* Asymmetric Editorial Showcase Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              {/* Primary Lead Exterior Frame (7 cols) */}
              <motion.button
                type="button"
                onClick={() => openFleetMedia('exterior')}
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
                className="group relative lg:col-span-7 h-[280px] sm:h-[380px] lg:h-[460px] rounded-[22px] overflow-hidden bg-[#EFECE3] dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 cursor-pointer"
                aria-label="Inspect SML Executive AC Bus exterior photo fullscreen"
              >
                <img
                  src={fleetMedia.exterior}
                  alt="SML Executive AC Bus operated by Topcabs — exterior view"
                  width={1200}
                  height={750}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-[50%_58%] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0E0E0D]/85 via-[#0E0E0D]/30 to-transparent"
                />
                <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.06em] text-[#34D399] truncate">
                      Exterior · Topcabs
                    </p>
                    <p className="text-[14.5px] sm:text-[15.5px] font-semibold text-white mt-0.5 truncate">
                      22-Seater SML Executive AC
                    </p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#141413]/85 backdrop-blur-md border border-white/15 px-3 py-1 font-mono-tabular text-[12px] font-semibold text-white">
                    Expand Photo
                  </span>
                </div>
              </motion.button>

              {/* Right Column: Interior Photo + Video Tour Trigger (5 cols) */}
              <div className="lg:col-span-5 lg:h-[460px] flex flex-col gap-4 sm:gap-5">
                <motion.button
                  type="button"
                  onClick={() => openFleetMedia('interior')}
                  initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.6, delay: 0.08, ease: EASE_EDITORIAL }}
                  className="group relative h-[240px] sm:h-[280px] lg:h-0 lg:flex-1 rounded-[22px] overflow-hidden bg-[#EFECE3] dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 cursor-pointer"
                  aria-label="Inspect SML Executive AC Bus cabin interior photo fullscreen"
                >
                  <img
                    src={fleetMedia.interior}
                    alt="SML Executive AC Bus cabin interior with 2x1 pushback seats and overhead AC vents"
                    width={900}
                    height={560}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0E0E0D]/85 via-[#0E0E0D]/25 to-transparent"
                  />
                  <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.06em] text-[#34D399]">
                        Cabin Interior
                      </p>
                      <p className="text-[14px] font-semibold text-white">
                        2×1 Reclining Pushback Seats
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-[#141413]/85 backdrop-blur-md border border-white/15 px-2.5 py-1 font-mono-tabular text-[12px] font-semibold text-white">
                      Inspect
                    </span>
                  </div>
                </motion.button>

                {/* Walkthrough Video Card */}
                <motion.button
                  type="button"
                  onClick={() => openFleetMedia('video')}
                  initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.6, delay: 0.14, ease: EASE_EDITORIAL }}
                  className="group relative rounded-[22px] bg-[#141413] dark:bg-[#171716] border border-[#2A2926] p-5 sm:p-6 text-left text-[#F4F2EC] shadow-archival flex items-center justify-between gap-4 hover:border-[#0F6E4A] dark:hover:border-[#10B981] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] focus-visible:ring-offset-2 cursor-pointer"
                  aria-label="Play full SML Executive AC Bus walkthrough video"
                >
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.1em] text-[#34D399]">
                      MP4 Cabin Walkthrough
                    </p>
                    <p className="mt-1 text-[16px] font-bold text-[#F4F2EC] leading-snug">
                      Inspect legroom, aisle &amp; luggage bays
                    </p>
                    <p className="mt-1 text-[13px] text-[#A39F96]">
                      Opens full video player on demand—zero background data drain.
                    </p>
                  </div>
                  <span className="shrink-0 w-12 h-12 rounded-2xl bg-[#0F6E4A] dark:bg-[#10B981] text-white dark:text-[#0E0E0D] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                    <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                </motion.button>
              </div>
            </div>

            {/* Crisp Hairline Vehicle Spec Strip */}
            <dl className="mt-6 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#D8D3C8] dark:border-[#2A2926] divide-y lg:divide-y-0 lg:divide-x divide-[#D8D3C8] dark:divide-[#2A2926]">
              {FLEET_SPECS.map((spec) => (
                <div key={spec.label} className="py-4 px-2 sm:px-4 first:pl-0 last:pr-0">
                  <dt className="font-mono-tabular text-[12px] font-medium uppercase tracking-[0.08em] text-[#52504A] dark:text-[#A39F96]">
                    {spec.label}
                  </dt>
                  <dd className="mt-1 text-[14.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* =====================================================================
            SECTION 4: ANIMATED 3-STEP JOURNEY (SCROLL-LINKED PROGRESS LINE)
           ===================================================================== */}
        <section
          ref={journeyRef}
          aria-labelledby="journey-heading"
          className="border-b border-[#E4E0D6] dark:border-[#242320] py-16 sm:py-24"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-12">
              <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0F6E4A] dark:text-[#10B981]">
                How Boarding Works
              </p>
              <h2
                id="journey-heading"
                className="mt-2.5 font-serif text-[clamp(2.2rem,4.8vw,3.4rem)] leading-[0.98] tracking-[-0.025em] text-[#141413] dark:text-[#F4F2EC] [text-wrap:balance]"
              >
                Three steps from hostel room <em className="italic">to terminal</em>
                <span className="text-[#0F6E4A] dark:text-[#10B981]">.</span>
              </h2>
            </div>

            <div className="relative">
              {/* Desktop Horizontal Scroll-Linked Progress Hairline */}
              <div
                aria-hidden="true"
                className="hidden md:block absolute top-[21px] left-0 right-0 h-[1.5px] bg-[#E4E0D6] dark:bg-[#2A2926]"
              >
                <motion.div
                  style={{
                    scaleX: prefersReduced ? 1 : journeyProgress,
                    transformOrigin: '0% 50%',
                  }}
                  className="h-full w-full bg-[#0F6E4A] dark:bg-[#10B981]"
                />
              </div>

              {/* Mobile Vertical Scroll-Linked Progress Hairline */}
              <div
                aria-hidden="true"
                className="md:hidden absolute top-3 bottom-3 left-[19px] w-[1.5px] bg-[#E4E0D6] dark:bg-[#2A2926]"
              >
                <motion.div
                  style={{
                    scaleY: prefersReduced ? 1 : journeyProgress,
                    transformOrigin: '50% 0%',
                  }}
                  className="w-full h-full bg-[#0F6E4A] dark:bg-[#10B981]"
                />
              </div>

              <ol className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
                {JOURNEY_STEPS.map((step, idx) => (
                  <motion.li
                    key={step.num}
                    initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={{ duration: 0.5, delay: idx * 0.08, ease: EASE_EDITORIAL }}
                    className="relative pl-12 md:pl-0 md:pt-12"
                  >
                    <span className="absolute left-0 top-0 w-10 h-10 rounded-full bg-[#FAF8F4] dark:bg-[#0E0E0D] border-[1.5px] border-[#0F6E4A] dark:border-[#10B981] font-mono-tabular text-[13px] font-bold text-[#0F6E4A] dark:text-[#10B981] flex items-center justify-center">
                      {step.num}
                    </span>
                    <h3 className="text-[18px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[#52504A] dark:text-[#A39F96] [text-wrap:pretty]">
                      {step.body}
                    </p>
                  </motion.li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 5: LIVE BUS SLOTS (#slots)
           ===================================================================== */}
        <section
          id="slots"
          aria-labelledby="live-slots-heading"
          className="scroll-mt-20 py-16 sm:py-24 border-b border-[#E4E0D6] dark:border-[#242320]"
        >
          <div className="max-w-xl mx-auto px-4 sm:px-6">
            <div className="flex items-end justify-between gap-3 mb-6">
              <div>
                <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0F6E4A] dark:text-[#10B981]">
                  Live Schedule &amp; Booking
                </p>
                <h2
                  id="live-slots-heading"
                  className="mt-1.5 font-serif text-[clamp(2rem,5vw,2.75rem)] leading-[1] tracking-[-0.02em] text-[#141413] dark:text-[#F4F2EC]"
                >
                  Choose your <em className="italic">departure</em>
                  <span className="text-[#0F6E4A] dark:text-[#10B981]">.</span>
                </h2>
              </div>

              <Link
                to="/book"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981]"
              >
                <span>Direct view</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>

            <ShuttleSlotsSection
              orderedRoutes={orderedRoutes}
              buses={buses}
              statsMap={statsMap}
              loading={loading}
              refreshing={refreshing}
              error={error}
              errorKey={errorKey}
              isAdmin={isAdmin}
              selectedRouteId={selectedRouteId}
              selectedDate={selectedDate}
              onSelectRoute={setSelectedRouteId}
              onSelectDate={setSelectedDate}
              onRefresh={() => fetchData({ silent: true, notify: true })}
              onRetry={() => fetchData()}
              onBook={handleBookClick}
              onWaitlist={handleWaitlistClick}
              onOpenMedia={(media) => setMediaLightbox(media)}
              layoutScope="landing"
            />
          </div>
        </section>

        {/* =====================================================================
            SECTION 6: DARK-CARDSTOCK GROUP CHARTER CALLOUT
           ===================================================================== */}
        <section
          aria-labelledby="group-charter-heading"
          className="py-14 sm:py-20 pb-[calc(7.5rem+env(safe-area-inset-bottom))]"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
              className="relative rounded-[24px] bg-[#141413] dark:bg-[#171716] border border-[#2A2926] text-[#F4F2EC] p-7 sm:p-10 lg:p-12 overflow-hidden shadow-archival"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <div className="inline-flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#10B981]"
                    />
                    <span className="font-mono-tabular text-[12px] font-bold uppercase tracking-[0.14em] text-[#34D399]">
                      GROUP CHARTER · DEDICATED AC COACH
                    </span>
                  </div>
                  <h2
                    id="group-charter-heading"
                    className="font-serif text-[clamp(2.1rem,4.8vw,3.2rem)] leading-[0.98] tracking-[-0.02em] text-[#F4F2EC] [text-wrap:balance]"
                  >
                    Travelling in a group of{' '}
                    <em className="italic">{minGroupSize}+</em>
                    <span className="text-[#10B981]">?</span>
                  </h2>
                  <p className="text-[14.5px] sm:text-[15.5px] leading-relaxed text-[#B5B2A8] max-w-2xl [text-wrap:pretty]">
                    Request a dedicated SML Executive AC shuttle to RGIA Airport or Secunderabad Jn
                    timed to your exact flight or train departure.
                  </p>
                </div>

                <div className="lg:col-span-4 flex lg:justify-end">
                  <button
                    id="btn-request-group-bus"
                    type="button"
                    onClick={handleGroupRequestClick}
                    className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#F4F2EC] hover:bg-[#E7E4DC] text-[#141413] font-semibold text-[14.5px] px-6 py-3.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141413] cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-[#0F6E4A] shrink-0" aria-hidden="true" />
                    <span>Request Group Bus</span>
                    <ArrowRight
                      className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </motion.div>

            {/* Minimal Public Compliance Footer */}
            <footer className="mt-10 pt-6 border-t border-[#E4E0D6] dark:border-[#242320] flex flex-col sm:flex-row items-center justify-between gap-4 text-[12.5px] text-[#52504A] dark:text-[#A39F96]">
              <p className="font-mono-tabular text-[12px]">
                BPHC Shuttle · BITS Pilani Hyderabad Campus
              </p>
              <nav
                aria-label="Legal and contact links"
                className="flex items-center justify-center flex-wrap gap-x-3 gap-y-1.5"
              >
                <Link
                  to="/terms"
                  className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
                >
                  Terms
                </Link>
                <span className="text-[#C8C5BA] dark:text-[#3A3935]" aria-hidden="true">
                  ·
                </span>
                <Link
                  to="/refund-policy"
                  className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
                >
                  Refund Policy
                </Link>
                <span className="text-[#C8C5BA] dark:text-[#3A3935]" aria-hidden="true">
                  ·
                </span>
                <Link
                  to="/privacy"
                  className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
                >
                  Privacy
                </Link>
                <span className="text-[#C8C5BA] dark:text-[#3A3935]" aria-hidden="true">
                  ·
                </span>
                <Link
                  to="/contact"
                  className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
                >
                  Contact
                </Link>
              </nav>
            </footer>
          </div>
        </section>
      </main>

      <EditorialToast toast={toast} />

      {/* Modals */}
      {bookingTarget && (
        <BookingModal
          bus={bookingTarget.bus}
          route={bookingTarget.route}
          config={config}
          onClose={() => setBookingTarget(null)}
          onBooked={() => fetchData({ silent: true })}
        />
      )}

      {waitlistTarget && (
        <WaitlistModal
          bus={waitlistTarget.bus}
          route={waitlistTarget.route}
          config={config}
          onClose={() => setWaitlistTarget(null)}
          onJoined={() => fetchData({ silent: true })}
        />
      )}

      {groupRequestOpen && (
        <GroupRequestModal
          minGroupSize={minGroupSize}
          defaultDate={selectedDate || '2026-12-16'}
          defaultDestination="RGIA Airport"
          onClose={() => setGroupRequestOpen(false)}
        />
      )}

      {mediaLightbox && (
        <PhotoLightbox
          photos={mediaLightbox.photos}
          videoUrl={mediaLightbox.videoUrl}
          initialTab={mediaLightbox.initialTab}
          title={mediaLightbox.title}
          subtitle={mediaLightbox.subtitle}
          onClose={() => setMediaLightbox(null)}
        />
      )}

      <BottomNav />
    </div>
  )
}
