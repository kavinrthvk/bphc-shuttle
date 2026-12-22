import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  MapPin,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Ticket,
} from 'lucide-react'
import { DEMO_PRESETS, PRESET_ORDER, formatINR } from '../data/demoPresets'
import { useDemo } from '../context/DemoContext'
import { EASE_EDITORIAL, SPRING_SNAPPY } from '../lib/motion'
import TerrainCanvas3D from '../components/demo/TerrainCanvas3D'
import EmbossedBoardingPass from '../components/demo/EmbossedBoardingPass'
import BrandCustomizerDrawer from '../components/demo/BrandCustomizerDrawer'
import DemoBookingDrawer from '../components/demo/DemoBookingDrawer'

export default function DemoLandingPage() {
  const {
    brand,
    accent,
    activePresetId,
    preset,
    trips,
    bookings,
    myBookings,
    setActivePreset,
    resetDemo,
  } = useDemo()
  const prefersReduced = useReducedMotion()

  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [bookingTrip, setBookingTrip] = useState(null)
  const [selectedPassId, setSelectedPassId] = useState('')
  const [resetToast, setResetToast] = useState(false)

  // Keep page <title> and mobile browser chrome color synced with white-label demo
  useEffect(() => {
    document.title = `${brand.name || 'YOUR BRAND'} — ${preset.label}`
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#0C0C0B')
  }, [brand.name, preset.label])

  const totalCapacity = useMemo(
    () => trips.reduce((sum, t) => sum + t.capacity, 0),
    [trips]
  )
  const totalOpen = useMemo(
    () => trips.reduce((sum, t) => sum + t.remainingSeats, 0),
    [trips]
  )

  // Pick the active pass to preview on the 3D embossed pass section
  const showcasedBooking = useMemo(() => {
    if (selectedPassId) {
      const found = bookings.find((b) => b.id === selectedPassId)
      if (found) return found
    }
    if (myBookings.length > 0) return myBookings[0]
    return bookings.find((b) => b.status === 'approved') || bookings[0] || null
  }, [selectedPassId, bookings, myBookings])

  const showcasedTrip = useMemo(() => {
    if (!showcasedBooking) return trips[0]
    return trips.find((t) => t.id === showcasedBooking.tripId) || trips[0]
  }, [showcasedBooking, trips])

  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' })
  }

  const handleQuickReset = () => {
    resetDemo()
    setSelectedPassId('')
    setResetToast(true)
    setTimeout(() => setResetToast(false), 2200)
  }

  return (
    <div className="min-h-svh bg-[#0C0C0B] text-[#F5F1E8] flex flex-col selection:bg-[#C8A97E]/25 selection:text-[#F5F1E8]">
      <a
        href="#departures"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[6px] focus:bg-[#F5F1E8] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-semibold focus:text-[#0C0C0B]"
      >
        Skip to upcoming departures
      </a>

      {/* =====================================================================
          ARCHITECTURAL TOP NAVIGATION
         ===================================================================== */}
      <header className="sticky top-0 z-30 h-16 bg-[#0C0C0B]/88 backdrop-blur-md border-b border-[#F5F1E8]/12">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-3">
          {/* Left: White-label Monogram & Wordmark */}
          <Link
            to="/"
            className="flex items-center gap-3 min-w-0 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
          >
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-[4px] border flex items-center justify-center font-mono-tabular text-[12px] font-semibold shrink-0"
              style={{
                borderColor: `rgba(${accent.rgb}, 0.55)`,
                color: accent.hex,
              }}
            >
              {brand.name.trim().charAt(0).toUpperCase() || 'Y'}
            </span>
            <div className="min-w-0">
              <span
                translate="no"
                className="block font-mono-tabular text-[13px] font-semibold tracking-[0.16em] uppercase text-[#F5F1E8] truncate"
              >
                {brand.name || 'YOUR BRAND'}
              </span>
              <span className="hidden xl:block text-[11.5px] text-[#8A8479] truncate">
                {brand.tagline}
              </span>
            </div>
          </Link>

          {/* Center: Discreet Preset Switcher (Desktop) */}
          <nav
            aria-label="Service presets"
            className="hidden lg:flex items-center h-full gap-1"
          >
            {PRESET_ORDER.map((id) => {
              const item = DEMO_PRESETS[id]
              const active = activePresetId === id
              return (
                <button
                  key={id}
                  id={`header-preset-${id}`}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => {
                    setActivePreset(id)
                    setSelectedPassId('')
                  }}
                  className={`relative h-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer ${
                    active ? 'text-[#F5F1E8]' : 'text-[#8A8479] hover:text-[#D4CEC2]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <motion.span
                      layoutId="header-preset-indicator"
                      transition={SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0 h-[1.5px]"
                      style={{ backgroundColor: accent.hex }}
                    />
                  )}
                </button>
              )
            })}
          </nav>

          {/* Right: Customize Brand, Pass Jump, Admin Demo */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              id="btn-customize-brand"
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/14 bg-[#141412] hover:bg-[#1B1A17] hover:border-[#F5F1E8]/28 px-2.5 sm:px-3 py-2 text-[12.5px] font-medium text-[#E5DFD3] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer"
            >
              <SlidersHorizontal
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: accent.hex }}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Customize Brand</span>
              <span className="sm:hidden">Brand</span>
            </button>

            <button
              id="btn-jump-pass"
              type="button"
              onClick={() => scrollToSection('boarding-pass')}
              className="hidden sm:inline-flex whitespace-nowrap items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/14 bg-[#141412] hover:bg-[#1B1A17] hover:border-[#F5F1E8]/28 px-3 py-2 text-[12.5px] font-medium text-[#E5DFD3] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5 shrink-0 text-[#B4AEA2]" aria-hidden="true" />
              <span>Pass</span>
              {myBookings.length > 0 && (
                <span
                  className="font-mono-tabular text-[11px] font-semibold px-1.5 rounded-[3px]"
                  style={{ backgroundColor: accent.hex, color: accent.ink }}
                >
                  {myBookings.length}
                </span>
              )}
            </button>

            <Link
              id="nav-demo-admin"
              to="/demo/admin"
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/20 bg-[#171614] hover:bg-[#201F1B] hover:border-[#F5F1E8]/36 px-2.5 sm:px-3.5 py-2 text-[12.5px] font-medium text-[#F5F1E8] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
            >
              <Shield
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: accent.hex }}
                aria-hidden="true"
              />
              <span>Admin Demo</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* =====================================================================
            SECTION 1: FULL-BLEED 3D MATTE-BASALT TOPOGRAPHIC HERO (100svh)
           ===================================================================== */}
        <section
          aria-label="Featured corridor"
          className="relative min-h-[calc(100svh-4rem)] flex flex-col justify-between overflow-hidden border-b border-[#F5F1E8]/12"
        >
          {/* Real Interactive Three.js Basalt Relief & Champagne Route Arc */}
          <TerrainCanvas3D heroRoute={preset.heroRoute} accentHex={accent.hex} />

          {/* Architectural film grain overlay */}
          <div aria-hidden="true" className="wl-grain pointer-events-none absolute inset-0 z-10" />

          {/* Hero Foreground Copy */}
          <div className="relative z-20 flex-1 flex items-center">
            <div className="max-w-7xl mx-auto w-full px-5 sm:px-8 py-14 sm:py-16 lg:py-20">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={preset.id}
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.42, ease: EASE_EDITORIAL }}
                  className="max-w-2xl space-y-6"
                >
                  {/* Quiet Preset Meta Line */}
                  <div className="inline-flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: accent.hex }}
                    />
                    <span className="font-mono-tabular text-[12px] uppercase tracking-[0.14em] text-[#D4CEC2]">
                      {preset.categoryMeta}
                    </span>
                  </div>

                  {/* Editorial High-Contrast Serif Headline */}
                  <h1 className="font-editorial text-[clamp(3rem,6.2vw,5.15rem)] leading-[0.94] tracking-[-0.025em] font-normal text-[#F5F1E8] [text-wrap:balance]">
                    <span className="block">{preset.headlineTop}</span>
                    <span className="block italic font-normal" style={{ color: accent.hex }}>
                      {preset.headlineItalic}
                    </span>
                  </h1>

                  {/* Plain, Concrete Opening Copy */}
                  <p className="max-w-[490px] text-[15.5px] sm:text-[16.5px] leading-[1.65] text-[#CBC5B9] [text-wrap:pretty]">
                    {preset.subcopy}
                  </p>

                  {/* Architectural 6px Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      id="hero-reserve-btn"
                      type="button"
                      onClick={() => scrollToSection('departures')}
                      className="group whitespace-nowrap inline-flex items-center justify-center gap-2.5 rounded-[6px] px-6 py-3.5 text-[13.5px] font-semibold active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F1E8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0C0B] cursor-pointer"
                      style={{ backgroundColor: accent.hex, color: accent.ink }}
                    >
                      <span>{preset.paymentRequired ? 'Reserve a Seat' : 'Reserve Guest Seat'}</span>
                      <ArrowRight
                        className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      id="hero-inspect-pass-btn"
                      type="button"
                      onClick={() => scrollToSection('boarding-pass')}
                      className="whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#F5F1E8]/20 bg-[#0C0C0B]/60 hover:bg-[#171614] hover:border-[#F5F1E8]/36 backdrop-blur-sm px-5 py-3.5 text-[13.5px] font-medium text-[#F5F1E8] active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer"
                    >
                      <span>Inspect QR Pass</span>
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Razor-Thin Bottom Architectural Status Rail */}
          <div className="relative z-20 border-t border-[#F5F1E8]/12 bg-[#0C0C0B]/88 backdrop-blur-md">
            <div className="max-w-7xl mx-auto px-5 sm:px-8">
              <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-[#F5F1E8]/10">
                <div className="py-3.5 pr-4">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
                    Featured Route
                  </p>
                  <p className="font-mono-tabular text-[13px] font-semibold text-[#F5F1E8] mt-0.5 truncate">
                    {preset.heroRoute.originCode} → {preset.heroRoute.destinationCode}
                  </p>
                </div>

                <div className="hidden md:block py-3.5 px-5">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
                    Booking Mode
                  </p>
                  <p className="text-[13px] font-medium text-[#E5DFD3] mt-0.5 truncate">
                    {preset.pricingLabel}
                  </p>
                </div>

                <div className="hidden md:block py-3.5 px-5">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
                    Live Inventory
                  </p>
                  <p className="font-mono-tabular text-[13px] font-semibold mt-0.5">
                    <span style={{ color: accent.hex }}>{totalOpen}</span>{' '}
                    <span className="text-[#B4AEA2] font-normal">
                      / {totalCapacity} seats open
                    </span>
                  </p>
                </div>

                <div className="py-3.5 pl-4 md:pl-5 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => scrollToSection('departures')}
                    className="group whitespace-nowrap inline-flex items-center gap-1.5 font-mono-tabular text-[12px] uppercase tracking-[0.1em] text-[#F5F1E8] hover:opacity-80 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] rounded-[4px]"
                  >
                    <span>View {trips.length} Departures</span>
                    <ArrowDown
                      className="w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-y-0.5"
                      style={{ color: accent.hex }}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================================
            SECTION 2: LIVE UPCOMING DEPARTURES GRID
           ===================================================================== */}
        <section
          id="departures"
          aria-labelledby="departures-heading"
          className="scroll-mt-20 border-b border-[#F5F1E8]/12 py-16 sm:py-24"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            {/* Mobile & Tablet Preset Switcher */}
            <div className="lg:hidden mb-8">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A8479] mb-2.5">
                Switch Industry Preset
              </p>
              <div
                role="tablist"
                aria-label="Demo preset selector"
                className="grid grid-cols-3 gap-1.5 p-1 rounded-[6px] border border-[#F5F1E8]/12 bg-[#131311]"
              >
                {PRESET_ORDER.map((id) => {
                  const item = DEMO_PRESETS[id]
                  const active = activePresetId === id
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setActivePreset(id)
                        setSelectedPassId('')
                      }}
                      className={`rounded-[4px] py-2 px-2 text-[12px] font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                        active ? 'text-[#0C0C0B]' : 'text-[#B4AEA2] hover:text-[#F5F1E8]'
                      }`}
                      style={active ? { backgroundColor: accent.hex, color: accent.ink } : undefined}
                    >
                      {item.shortLabel}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Section Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
              <div>
                <p
                  className="font-mono-tabular text-[12px] uppercase tracking-[0.14em]"
                  style={{ color: accent.hex }}
                >
                  {preset.label} · Scheduled Fleet
                </p>
                <h2
                  id="departures-heading"
                  className="mt-2 font-editorial text-[clamp(2.35rem,4.8vw,3.5rem)] leading-[0.98] tracking-[-0.02em] text-[#F5F1E8] [text-wrap:balance]"
                >
                  Upcoming{' '}
                  <span className="italic font-normal" style={{ color: accent.hex }}>
                    departures.
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-4 text-[13px] text-[#B4AEA2]">
                <span className="font-mono-tabular">
                  <strong className="text-[#F5F1E8] font-semibold">{totalOpen}</strong> seats
                  available across {trips.length} coaches
                </span>
                <span className="hidden sm:inline text-[#F5F1E8]/20" aria-hidden="true">
                  |
                </span>
                <Link
                  to="/demo/admin"
                  className="hidden sm:inline-flex items-center gap-1 whitespace-nowrap font-medium text-[#F5F1E8] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] rounded-[4px]"
                >
                  <span>Live Manifest</span>
                  <ArrowUpRight className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Architectural Departure Cards Grid */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={preset.id}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {trips.map((trip) => {
                  const soldOut = trip.remainingSeats === 0
                  return (
                    <article
                      key={trip.id}
                      className="rounded-[6px] bg-[#131311] border border-[#F5F1E8]/12 hover:border-[#F5F1E8]/26 transition-[border-color] duration-200 flex flex-col justify-between overflow-hidden"
                    >
                      <div className="p-6 space-y-5">
                        {/* Card Top Strip: Date + Remaining Seats */}
                        <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#F5F1E8]/10">
                          <span className="font-mono-tabular text-[12px] text-[#B4AEA2] whitespace-nowrap">
                            {trip.departureDate}
                          </span>
                          <span
                            className="font-mono-tabular text-[12px] font-semibold whitespace-nowrap"
                            style={{ color: soldOut ? '#8A8479' : accent.hex }}
                          >
                            {soldOut
                              ? 'Sold Out'
                              : `${trip.remainingSeats} ${
                                  trip.remainingSeats === 1 ? 'seat' : 'seats'
                                } left`}
                          </span>
                        </div>

                        {/* Route & Timings */}
                        <div>
                          <h3 className="font-editorial text-[30px] leading-[1.02] tracking-[-0.015em] text-[#F5F1E8]">
                            {trip.routeTitle}
                          </h3>
                          <p className="text-[12.5px] text-[#8A8479] mt-1">{trip.corridor}</p>

                          <div className="mt-4 flex items-center justify-between gap-2 font-mono-tabular text-[14px]">
                            <span className="font-semibold text-[#F5F1E8]">
                              {trip.departureTime}
                            </span>
                            <span className="flex-1 mx-2 border-t border-dashed border-[#F5F1E8]/18" />
                            <span className="text-[12px] text-[#8A8479]">{trip.duration}</span>
                            <span className="flex-1 mx-2 border-t border-dashed border-[#F5F1E8]/18" />
                            <span className="font-semibold text-[#D4CEC2]">
                              {trip.arrivalTime}
                            </span>
                          </div>
                        </div>

                        {/* Vehicle & Hairline Occupancy Bar */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-[12.5px]">
                            <span className="text-[#D4CEC2] font-medium truncate">
                              {trip.vehicle}
                            </span>
                            <span className="font-mono-tabular text-[12px] text-[#8A8479] shrink-0">
                              {trip.reservedSeats}/{trip.capacity}
                            </span>
                          </div>
                          <div className="h-[2px] w-full bg-[#F5F1E8]/10 overflow-hidden">
                            <div
                              className="h-full transition-[width] duration-300 ease-out"
                              style={{
                                width: `${trip.occupancyPct}%`,
                                backgroundColor: soldOut ? '#8A8479' : accent.hex,
                              }}
                            />
                          </div>
                        </div>

                        {/* Pickup Points */}
                        <div className="space-y-1.5">
                          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479] flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Pickup Points</span>
                          </p>
                          <p className="text-[13px] text-[#B4AEA2] leading-relaxed">
                            {trip.pickupPoints.join(' · ')}
                          </p>
                        </div>
                      </div>

                      {/* Card Footer: Price & Architectural Reserve Button */}
                      <div className="px-6 py-4 border-t border-[#F5F1E8]/10 bg-[#0F0F0E] flex items-center justify-between gap-3">
                        <div>
                          <p className="font-mono-tabular text-[20px] font-semibold text-[#F5F1E8] leading-none">
                            {formatINR(trip.price)}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-[#8A8479] mt-1">
                            {preset.paymentRequired ? 'per seat · direct UPI' : 'hosted guest seat'}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={soldOut}
                          onClick={() => setBookingTrip(trip)}
                          className="group whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-4 py-2.5 text-[13px] font-semibold active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F1E8] cursor-pointer"
                          style={
                            soldOut
                              ? {
                                  backgroundColor: '#22211E',
                                  color: '#8A8479',
                                }
                              : {
                                  backgroundColor: accent.hex,
                                  color: accent.ink,
                                }
                          }
                        >
                          <span>
                            {soldOut
                              ? 'Sold Out'
                              : preset.paymentRequired
                                ? 'Reserve Seat'
                                : 'Confirm RSVP'}
                          </span>
                          {!soldOut && (
                            <ArrowRight
                              className="w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* =====================================================================
            SECTION 3: EMBOSSED 3D QR BOARDING PASS & LIVE SYNC SHOWCASE
           ===================================================================== */}
        <section
          id="boarding-pass"
          aria-labelledby="boarding-pass-heading"
          className="scroll-mt-20 py-16 sm:py-24 border-b border-[#F5F1E8]/12"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Copy & Issued Pass Selector */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p
                  className="font-mono-tabular text-[12px] uppercase tracking-[0.14em]"
                  style={{ color: accent.hex }}
                >
                  Digital Boarding Credential
                </p>
                <h2
                  id="boarding-pass-heading"
                  className="mt-2 font-editorial text-[clamp(2.3rem,4.6vw,3.4rem)] leading-[0.98] tracking-[-0.02em] text-[#F5F1E8] [text-wrap:balance]"
                >
                  Instant pass.{' '}
                  <span className="italic font-normal" style={{ color: accent.hex }}>
                    Verified at the gate.
                  </span>
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#B4AEA2] max-w-lg [text-wrap:pretty]">
                  Every reservation issues a scannable QR pass immediately. Move your cursor across
                  the credential to inspect the embossed finish, save it as a PNG, or check it in
                  live from the operations desk.
                </p>
              </div>

              {/* Visitor's Issued Passes or Sample Selector */}
              {myBookings.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
                    Your Reservations ({myBookings.length})
                  </p>
                  <div className="space-y-2">
                    {myBookings.slice(0, 4).map((bk) => {
                      const bkTrip = trips.find((t) => t.id === bk.tripId)
                      const active = showcasedBooking?.id === bk.id
                      return (
                        <button
                          key={bk.id}
                          type="button"
                          onClick={() => setSelectedPassId(bk.id)}
                          className={`w-full rounded-[6px] border px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#181714] border-[#F5F1E8]/32'
                              : 'bg-[#121210] border-[#F5F1E8]/12 hover:border-[#F5F1E8]/24'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-semibold text-[#F5F1E8] truncate">
                              {bk.passengerName} · {bkTrip?.routeTitle}
                            </p>
                            <p className="font-mono-tabular text-[12px] text-[#8A8479] mt-0.5">
                              {bk.passCode} · {bk.seats} {bk.seats === 1 ? 'seat' : 'seats'} ·{' '}
                              {bk.pickupPoint}
                            </p>
                          </div>
                          <span
                            className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] shrink-0"
                            style={{ color: bk.boarded ? '#7EC8A0' : accent.hex }}
                          >
                            {bk.boarded ? 'Boarded' : bk.status}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#F5F1E8]/10 border-t border-b border-[#F5F1E8]/10">
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <span className="text-[13.5px] font-medium text-[#F5F1E8]">
                      Real-time seat lock
                    </span>
                    <span className="text-[13px] text-[#8A8479] text-right">
                      Inventory updates across storefront &amp; admin
                    </span>
                  </div>
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <span className="text-[13.5px] font-medium text-[#F5F1E8]">
                      Side-by-side proof review
                    </span>
                    <span className="text-[13px] text-[#8A8479] text-right">
                      Approve, flag, or refund directly in Admin Demo
                    </span>
                  </div>
                  <div className="py-3.5 flex items-baseline justify-between gap-4">
                    <span className="text-[13.5px] font-medium text-[#F5F1E8]">
                      One-tap gate manifest
                    </span>
                    <span className="text-[13px] text-[#8A8479] text-right">
                      Board passengers by QR code and export CSV
                    </span>
                  </div>
                </div>
              )}

              {/* Direct Handoff to Synced Admin Panel */}
              <div className="rounded-[6px] border border-[#F5F1E8]/14 bg-[#131311] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-[14px] font-semibold text-[#F5F1E8]">
                    Synced Operations Desk
                  </p>
                  <p className="text-[13px] text-[#B4AEA2] mt-0.5">
                    Every booking made here appears live in the admin manifest with no login wall.
                  </p>
                </div>
                <Link
                  to="/demo/admin"
                  className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#F5F1E8]/24 bg-[#1A1916] hover:bg-[#23211D] px-4 py-2.5 text-[13px] font-semibold text-[#F5F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
                >
                  <span>Open Admin Demo</span>
                  <ArrowRight className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Right: Live Tiltable 3D Embossed Boarding Pass */}
            <div className="lg:col-span-6 flex flex-col items-center">
              <EmbossedBoardingPass
                booking={showcasedBooking}
                trip={showcasedTrip}
                brandName={brand.name}
                accentHex={accent.hex}
                accentRgb={accent.rgb}
                showActions
              />
            </div>
          </div>
        </section>
      </main>

      {/* =====================================================================
          MINIMAL ARCHITECTURAL FOOTER
         ===================================================================== */}
      <footer className="bg-[#0B0B0A]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12.5px] text-[#8A8479]">
          <div className="flex items-center gap-3">
            <span
              translate="no"
              className="font-mono-tabular font-semibold tracking-[0.14em] uppercase text-[#F5F1E8]"
            >
              {brand.name || 'YOUR BRAND'}
            </span>
            <span aria-hidden="true" className="text-[#F5F1E8]/20">
              ·
            </span>
            <span>{brand.tagline}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="hover:text-[#F5F1E8] transition-colors cursor-pointer"
            >
              Customize Brand
            </button>
            <Link to="/demo/admin" className="hover:text-[#F5F1E8] transition-colors">
              Admin Demo
            </Link>
            <button
              type="button"
              onClick={handleQuickReset}
              className="inline-flex items-center gap-1 hover:text-[#F5F1E8] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Subtle Toast on Reset */}
      <AnimatePresence>
        {resetToast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={SPRING_SNAPPY}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-[6px] border border-[#F5F1E8]/18 bg-[#171614] px-4 py-2.5 text-[13px] font-medium text-[#F5F1E8] shadow-2xl whitespace-nowrap"
          >
            Demo state restored to defaults.
          </motion.div>
        )}
      </AnimatePresence>

      {/* Brand Customizer Drawer */}
      <BrandCustomizerDrawer open={customizerOpen} onClose={() => setCustomizerOpen(false)} />

      {/* Interactive Booking & Instant QR Pass Drawer */}
      <AnimatePresence>
        {bookingTrip && (
          <DemoBookingDrawer
            trip={bookingTrip}
            onClose={() => setBookingTrip(null)}
            onBooked={(created) => setSelectedPassId(created.id)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
