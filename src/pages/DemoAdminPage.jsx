import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  BusFront,
  Check,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  Flag,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Phone,
  QrCode,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react'
import { PRESET_ORDER, formatINR } from '../data/demoPresets'
import { useDemo } from '../context/DemoContext'
import BrandMark from '../components/demo/BrandMark'
import BrandCustomizerDrawer from '../components/demo/BrandCustomizerDrawer'
import ManualBookingModal from '../components/demo/admin/ManualBookingModal'
import ProofVerificationModal from '../components/demo/admin/ProofVerificationModal'
import AdminFleetTab from '../components/demo/admin/AdminFleetTab'
import AdminRefundsTab from '../components/demo/admin/AdminRefundsTab'
import AdminGateTab from '../components/demo/admin/AdminGateTab'
import AdminManifestTab from '../components/demo/admin/AdminManifestTab'
import AdminStorefrontTab from '../components/demo/admin/AdminStorefrontTab'

const ROLES = [
  { id: 'owner', label: 'Owner' },
  { id: 'ops', label: 'Ops' },
  { id: 'gate', label: 'Gate' },
]

const STATUS_STYLES = {
  approved: {
    label: 'Approved',
    bg: 'rgba(126, 200, 160, 0.14)',
    color: '#B6E5CB',
    border: 'rgba(126, 200, 160, 0.3)',
  },
  pending: {
    label: 'Pending',
    bg: 'rgba(255, 255, 255, 0.09)',
    color: '#E5E7EB',
    border: 'rgba(255, 255, 255, 0.22)',
  },
  flagged: {
    label: 'Flagged',
    bg: 'rgba(217, 138, 108, 0.16)',
    color: '#F0B69F',
    border: 'rgba(217, 138, 108, 0.4)',
  },
  refunded: {
    label: 'Refunded',
    bg: 'rgba(245, 241, 232, 0.08)',
    color: '#B4AEA2',
    border: 'rgba(245, 241, 232, 0.2)',
  },
}

export default function DemoAdminPage() {
  const {
    brand,
    accent,
    activePresetId,
    preset,
    skin,
    trips,
    bookings,
    setActivePreset,
    resetDemo,
  } = useDemo()

  const [searchParams] = useSearchParams()
  const [role, setRole] = useState('owner') // owner | ops | gate
  const [activeTab, setActiveTab] = useState('overview') // overview | bookings | fleet | refunds | gate | manifest
  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [manualModalOpen, setManualModalOpen] = useState(false)
  const [reviewBookingId, setReviewBookingId] = useState(null)

  // Bookings filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [tripFilter, setTripFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState('all')

  const [toast, setToast] = useState('')
  const toastTimerRef = useRef(null)

  const showToast = (msg) => {
    setToast(msg)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(''), 3200)
  }

  // Sync URL ?preset= without reverting drawer switches
  const urlPreset = (searchParams.get('preset') || '').trim().toLowerCase()
  const appliedUrlPresetRef = useRef(null)
  useEffect(() => {
    if (PRESET_ORDER.includes(urlPreset) && appliedUrlPresetRef.current !== urlPreset) {
      appliedUrlPresetRef.current = urlPreset
      setActivePreset(urlPreset)
    }
  }, [urlPreset, setActivePreset])

  useEffect(() => {
    document.title = `${brand.name || 'YOUR BRAND'} — ${preset.nav.admin}`
  }, [brand.name, preset.nav.admin])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  // Effective visible tab strictly enforces Gate role boundary and hides Refunds on complimentary presets
  const effectiveTab =
    role === 'gate'
      ? 'gate'
      : !preset.paymentRequired && activeTab === 'refunds'
        ? 'overview'
        : activeTab

  const tripById = useMemo(() => {
    const map = {}
    for (const t of trips) map[t.id] = t
    return map
  }, [trips])

  // KPI Metrics
  const kpis = useMemo(() => {
    const totalCapacity = trips.reduce((s, t) => s + t.capacity, 0)
    const bookedSeats = trips.reduce((s, t) => s + t.reservedSeats, 0)
    const occupancyPct = totalCapacity > 0 ? Math.round((bookedSeats / totalCapacity) * 100) : 0

    const pendingCount = bookings.filter((b) => b.status === 'pending').length
    const flaggedCount = bookings.filter((b) => b.status === 'flagged').length
    const approvedBookings = bookings.filter((b) => b.status === 'approved')
    const confirmedSeats = approvedBookings.reduce((s, b) => s + (Number(b.seats) || 0), 0)
    const boardedSeats = approvedBookings
      .filter((b) => b.boarded)
      .reduce((s, b) => s + (Number(b.seats) || 0), 0)
    const verifiedCollection = approvedBookings.reduce((s, b) => s + (Number(b.amount) || 0), 0)

    const refundedAll = bookings.filter((b) => b.status === 'refunded')
    const refundsQueued = refundedAll.filter((b) => !b.refund_sent).length
    const refundsSent = refundedAll.filter((b) => b.refund_sent).length

    return {
      totalCapacity,
      bookedSeats,
      occupancyPct,
      pendingCount,
      flaggedCount,
      confirmedSeats,
      boardedSeats,
      verifiedCollection,
      refundsQueued,
      refundsSent,
      refundsTotal: refundedAll.length,
    }
  }, [trips, bookings])

  const paymentModesAvailable = useMemo(() => {
    const set = new Set(preset.paymentModes || [])
    for (const b of bookings) {
      if (b.paymentMode) set.add(b.paymentMode)
    }
    return Array.from(set)
  }, [preset.paymentModes, bookings])

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return bookings.filter((b) => {
      if (tripFilter !== 'all' && b.tripId !== tripFilter) return false
      if (statusFilter !== 'all' && b.status !== statusFilter) return false
      if (modeFilter !== 'all' && b.paymentMode !== modeFilter) return false
      if (q) {
        const hay = `${b.passengerName} ${b.phone} ${b.passCode} ${b.pickupPoint} ${b.utr || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [bookings, tripFilter, statusFilter, modeFilter, searchQuery])

  const reviewBooking = useMemo(
    () => bookings.find((b) => b.id === reviewBookingId) || null,
    [bookings, reviewBookingId]
  )

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole)
    if (nextRole === 'gate') {
      setActiveTab('gate')
      showToast(
        preset.paymentRequired
          ? 'Switched to Gate Volunteer mode — financials, proofs & fleet hidden.'
          : 'Switched to Gate Volunteer mode — guest check-in only, fleet management hidden.'
      )
    } else if (nextRole === 'ops') {
      if (activeTab === 'gate') setActiveTab('overview')
      showToast(
        preset.paymentRequired
          ? 'Switched to Ops mode — Fleet Delete, Refund Settlement & Storefront Media locked to Owner.'
          : 'Switched to Ops mode — Fleet Delete & Storefront Media locked to Owner.'
      )
    } else {
      showToast('Switched to Owner mode — full console access enabled.')
    }
  }

  const navTabs = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    {
      id: 'bookings',
      label: 'Bookings',
      icon: ClipboardList,
      badge: kpis.pendingCount + kpis.flaggedCount,
    },
    { id: 'fleet', label: 'Fleet & Departures', icon: BusFront, badge: trips.length },
    ...(preset.paymentRequired
      ? [{ id: 'refunds', label: 'Refunds Desk', icon: RotateCcw, badge: kpis.refundsQueued }]
      : []),
    { id: 'gate', label: 'Gate Check-In', icon: QrCode },
    { id: 'manifest', label: 'Manifest & Comms', icon: FileSpreadsheet },
    { id: 'storefront', label: 'Storefront & Media', icon: ImageIcon, ownerOnly: true },
  ]

  const isGrotesk = skin.headingStyle === 'grotesk'

  return (
    <div
      className="min-h-svh text-[#F5F1E8] overflow-x-clip transition-colors duration-300"
      style={{ backgroundColor: skin.pageBg }}
    >
      {/* Admin Top Bar with Prominent 3-Tier RBAC Switcher */}
      <header
        className="sticky top-0 z-40 backdrop-blur-xl"
        style={{
          backgroundColor: skin.glassBarBg,
          borderBottom: `1px solid ${skin.hairline}`,
        }}
      >
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back to Storefront + Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              id="link-back-storefront"
              to={`/?preset=${activePresetId}`}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[12px] font-medium text-[#D4CEC2] hover:text-white transition-colors shrink-0"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Storefront</span>
            </Link>

            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <BrandMark brand={brand} accent={accent} size="sm" />
              <div className="min-w-0">
                <p
                  translate="no"
                  className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.14em] text-[#F5F1E8] truncate"
                >
                  {brand.name} · {preset.nav.admin}
                </p>
              </div>
            </div>
          </div>

          {/* Center/Right: Live 3-Tier RBAC Role Switcher */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Active Admin Role"
              className="inline-flex items-center p-1 rounded-[6px]"
              style={{
                backgroundColor: skin.pageBg,
                border: `1px solid ${skin.hairlineStrong}`,
              }}
            >
              <span className="hidden md:inline-flex items-center gap-1 px-2 font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#8E887E]">
                <Shield className="w-3 h-3" style={{ color: accent.hex }} aria-hidden="true" />
                Role
              </span>
              {ROLES.map((r) => {
                const active = role === r.id
                return (
                  <button
                    key={r.id}
                    id={`btn-role-${r.id}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleRoleSwitch(r.id)}
                    className="relative whitespace-nowrap rounded-[4px] px-3 py-1.5 font-mono-tabular text-[11.5px] font-semibold transition-colors cursor-pointer"
                    style={{ color: active ? skin.ctaInk : '#B4AEA2' }}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-role-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-[4px]"
                        style={{ backgroundColor: skin.ctaBg }}
                      />
                    )}
                    <span className="relative z-10">{r.label}</span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              aria-label="Customize Brand and Presets"
              title="Customize Brand"
              className="p-2 rounded-[6px] text-[#D4CEC2] hover:text-white cursor-pointer"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              <SlidersHorizontal className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                resetDemo()
                showToast('Demo state restored to fresh sample data.')
              }}
              aria-label="Reset Demo Data"
              title="Reset Demo Data"
              className="p-2 rounded-[6px] text-[#B4AEA2] hover:text-white cursor-pointer"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Navigation Strip (Hidden/Restricted in Gate Role) */}
        {role !== 'gate' && (
          <div
            className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 overflow-x-auto no-scrollbar"
            style={{ borderTop: `1px solid ${skin.hairline}` }}
          >
            <nav aria-label="Operations Modules" className="flex items-center gap-1 pt-2 min-w-max">
              {navTabs.map((tab) => {
                const Icon = tab.icon
                const active = effectiveTab === tab.id
                return (
                  <button
                    key={tab.id}
                    id={`admin-tab-${tab.id}`}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className="relative whitespace-nowrap inline-flex items-center gap-2 px-3.5 pt-2 pb-2.5 text-[12.5px] font-medium transition-colors cursor-pointer"
                    style={{ color: active ? '#F5F1E8' : '#A49E93' }}
                  >
                    <Icon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: active ? accent.hex : '#8E887E' }}
                      aria-hidden="true"
                    />
                    <span>{tab.label}</span>
                    {tab.ownerOnly && role === 'ops' && (
                      <Lock className="w-3 h-3 opacity-60 shrink-0" aria-hidden="true" />
                    )}
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span
                        className="font-mono-tabular text-[10.5px] px-1.5 py-0.5 rounded-[4px]"
                        style={{
                          backgroundColor: active
                            ? `rgba(${accent.rgb}, 0.2)`
                            : 'rgba(255,255,255,0.07)',
                          color: active ? accent.hex : '#D4CEC2',
                        }}
                      >
                        {tab.badge}
                      </span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="admin-tab-underline"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-x-2 bottom-0 h-[2px]"
                        style={{ backgroundColor: accent.hex }}
                      />
                    )}
                  </button>
                )
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Role Context Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
              style={{ color: accent.hex }}
            >
              {preset.label} · {role.toUpperCase()} ACCESS
            </p>
            <h1
              className={`mt-1 text-[#F5F1E8] ${
                isGrotesk
                  ? 'font-sans font-semibold text-[26px] sm:text-[32px] tracking-[-0.025em]'
                  : 'font-editorial font-medium text-[32px] sm:text-[38px] leading-tight'
              }`}
            >
              {role === 'gate'
                ? 'Gate Check-In Volunteer Console'
                : effectiveTab === 'overview'
                  ? 'Operations Overview'
                  : effectiveTab === 'bookings'
                    ? preset.paymentRequired
                      ? 'Bookings & Payment Verification'
                      : 'Guest Shuttle RSVPs'
                    : effectiveTab === 'fleet'
                      ? 'Fleet & Departures'
                      : effectiveTab === 'refunds'
                        ? 'Refunds Desk'
                        : effectiveTab === 'gate'
                          ? 'Gate Check-In'
                          : effectiveTab === 'storefront'
                            ? 'Storefront & Media'
                            : 'Manifest & Passenger Comms'}
            </h1>
          </div>

          {role === 'gate' && (
            <div
              id="gate-role-lock-banner"
              className="rounded-[6px] px-3.5 py-2 text-[12px] text-[#B6E5CB] inline-flex items-center gap-2"
              style={{
                backgroundColor: 'rgba(22, 101, 52, 0.24)',
                border: '1px solid rgba(126, 200, 160, 0.35)',
              }}
            >
              <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {preset.paymentRequired
                  ? 'Volunteer View — Revenue, payment proofs, refunds & fleet management are hidden.'
                  : 'Volunteer View — Guest check-in only; fleet management is hidden.'}
              </span>
            </div>
          )}
        </div>

        {/* TAB 1: OVERVIEW & FLEET STRIP */}
        {effectiveTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Strip */}
            <div
              className={`grid grid-cols-2 gap-3.5 ${
                preset.paymentRequired ? 'lg:grid-cols-5' : 'lg:grid-cols-3'
              }`}
            >
              <div
                className="rounded-[8px] p-4"
                style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
              >
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A]">
                  Live Occupancy
                </p>
                <p className="font-mono-tabular text-[24px] font-semibold text-[#F5F1E8] mt-1">
                  {kpis.bookedSeats}
                  <span className="text-[14px] text-[#9A948A] font-normal">
                    /{kpis.totalCapacity}
                  </span>
                </p>
                <p className="font-mono-tabular text-[11.5px] mt-1" style={{ color: accent.hex }}>
                  {kpis.occupancyPct}% across {trips.length} coaches
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStatusFilter('pending')
                  setTripFilter('all')
                  setActiveTab('bookings')
                }}
                className="rounded-[8px] p-4 text-left hover:brightness-110 transition cursor-pointer"
                style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
              >
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A]">
                  {preset.paymentRequired ? 'Pending Proofs' : 'Pending RSVPs'}
                </p>
                <p className="font-mono-tabular text-[24px] font-semibold text-[#F7F5F0] mt-1">
                  {kpis.pendingCount}
                </p>
                <p className="font-mono-tabular text-[11.5px] text-[#F0B69F] mt-1">
                  {kpis.flaggedCount > 0 ? `${kpis.flaggedCount} flagged` : 'Queue up to date'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('gate')}
                className="rounded-[8px] p-4 text-left hover:brightness-110 transition cursor-pointer"
                style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
              >
                <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A]">
                  Boarded at Gate
                </p>
                <p className="font-mono-tabular text-[24px] font-semibold text-[#B6E5CB] mt-1">
                  {kpis.boardedSeats}
                  <span className="text-[14px] text-[#9A948A] font-normal">
                    /{kpis.confirmedSeats}
                  </span>
                </p>
                <p className="font-mono-tabular text-[11.5px] text-[#A49E93] mt-1 whitespace-nowrap">
                  Gate Check-In →
                </p>
              </button>

              {preset.paymentRequired && (
                <div
                  data-testid="kpi-verified-collection"
                  className="rounded-[8px] p-4"
                  style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
                >
                  <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A]">
                    Verified Collection
                  </p>
                  <p className="font-mono-tabular text-[24px] font-semibold text-[#F5F1E8] mt-1">
                    {formatINR(kpis.verifiedCollection)}
                  </p>
                  <p className="font-mono-tabular text-[11.5px] text-[#B6E5CB] mt-1">
                    Approved settlements
                  </p>
                </div>
              )}

              {preset.paymentRequired && (
                <button
                  type="button"
                  data-testid="kpi-refunds-desk"
                  onClick={() => setActiveTab('refunds')}
                  className="rounded-[8px] p-4 text-left hover:brightness-110 transition cursor-pointer col-span-2 lg:col-span-1"
                  style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
                >
                  <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#9A948A]">
                    Refunds Desk
                  </p>
                  <p className="font-mono-tabular text-[24px] font-semibold text-[#F5F1E8] mt-1">
                    {kpis.refundsQueued}
                    <span className="text-[13px] font-normal text-[#9A948A] ml-1.5">queued</span>
                  </p>
                  <p className="font-mono-tabular text-[11.5px] text-[#A49E93] mt-1">
                    {kpis.refundsSent} completed
                  </p>
                </button>
              )}
            </div>

            {/* Clickable Per-Departure Fleet Strip */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono-tabular text-[11.5px] uppercase tracking-[0.14em] text-[#A49E93]">
                  Live Fleet Strip — Click Any Departure to Filter Manifest
                </h2>
                <button
                  type="button"
                  onClick={() => setManualModalOpen(true)}
                  className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[12px] font-semibold cursor-pointer"
                  style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Manual Booking</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {trips.map((trip) => {
                  const pendingForTrip = bookings.filter(
                    (b) => b.tripId === trip.id && b.status === 'pending'
                  ).length
                  const flaggedForTrip = bookings.filter(
                    (b) => b.tripId === trip.id && b.status === 'flagged'
                  ).length

                  return (
                    <button
                      key={trip.id}
                      type="button"
                      onClick={() => {
                        setTripFilter(trip.id)
                        setStatusFilter('all')
                        setActiveTab('bookings')
                      }}
                      className="rounded-[8px] p-4 text-left transition-colors hover:brightness-110 cursor-pointer flex flex-col justify-between gap-3"
                      style={{
                        backgroundColor: skin.surfaceBg,
                        border: `1px solid ${skin.hairline}`,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#F5F1E8] truncate">
                            {trip.routeTitle}
                          </p>
                          <p className="font-mono-tabular text-[11.5px] text-[#A49E93] mt-0.5">
                            {trip.departureDate} · {trip.departureTime}
                          </p>
                        </div>
                        <span
                          className="shrink-0 font-mono-tabular text-[10.5px] uppercase px-2 py-0.5 rounded-[4px]"
                          style={{
                            backgroundColor: trip.bookingsOpen
                              ? 'rgba(126,200,160,0.14)'
                              : 'rgba(217,138,108,0.16)',
                            color: trip.bookingsOpen ? '#B6E5CB' : '#F0B69F',
                          }}
                        >
                          {trip.bookingsOpen ? 'Open' : 'Closed'}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between font-mono-tabular text-[11.5px]">
                          <span className="text-[#E5DFD3]">
                            {trip.reservedSeats}/{trip.capacity} seats ({trip.remainingSeats} left)
                          </span>
                          <span style={{ color: accent.hex }}>{trip.occupancyPct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${trip.occupancyPct}%`, backgroundColor: accent.hex }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between font-mono-tabular text-[11px] text-[#A49E93]">
                        <span>Boarded: {trip.boardedSeats}</span>
                        <span className="flex items-center gap-2">
                          {pendingForTrip > 0 && (
                            <span className="text-[#D4D4D8]">{pendingForTrip} pending</span>
                          )}
                          {flaggedForTrip > 0 && (
                            <span className="text-[#F0B69F]">{flaggedForTrip} flagged</span>
                          )}
                          {pendingForTrip === 0 && flaggedForTrip === 0 && (
                            <span className="text-[#B6E5CB]">All verified</span>
                          )}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BOOKINGS & VERIFICATION */}
        {effectiveTab === 'bookings' && (
          <div className="space-y-4">
            {/* Filters & Manual Booking Controls */}
            <div
              className="rounded-[8px] p-4 space-y-3.5"
              style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
            >
              <div className="flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#9A948A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-bookings-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, phone, pass code, pickup, or UTR…"
                    className="w-full rounded-[6px] pl-9 pr-3 py-2 text-[13px] text-[#F5F1E8] placeholder:text-[#787268]"
                    style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
                  />
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
                  <select
                    aria-label="Filter by departure"
                    value={tripFilter}
                    onChange={(e) => setTripFilter(e.target.value)}
                    className="rounded-[6px] px-3 py-2 text-[12.5px] text-[#F5F1E8]"
                    style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
                  >
                    <option value="all" className="bg-[#121210]">
                      All Departures
                    </option>
                    {trips.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#121210]">
                        {t.routeTitle}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by payment mode"
                    value={modeFilter}
                    onChange={(e) => setModeFilter(e.target.value)}
                    className="rounded-[6px] px-3 py-2 text-[12.5px] text-[#F5F1E8]"
                    style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
                  >
                    <option value="all" className="bg-[#121210]">
                      All Modes
                    </option>
                    {paymentModesAvailable.map((mode) => (
                      <option key={mode} value={mode} className="bg-[#121210]">
                        {mode}
                      </option>
                    ))}
                  </select>

                  <button
                    id="btn-open-manual-booking"
                    type="button"
                    onClick={() => setManualModalOpen(true)}
                    className="col-span-2 sm:col-span-1 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3.5 py-2 text-[12.5px] font-semibold cursor-pointer"
                    style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Manual Booking</span>
                  </button>
                </div>
              </div>

              {/* Status Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'pending', 'approved', 'flagged', 'refunded'].map((st) => {
                  const active = statusFilter === st
                  const count =
                    st === 'all'
                      ? bookings.length
                      : bookings.filter((b) => b.status === st).length
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className="whitespace-nowrap rounded-[5px] px-3 py-1 font-mono-tabular text-[11px] uppercase tracking-[0.08em] transition-colors cursor-pointer"
                      style={
                        active
                          ? { backgroundColor: skin.ctaBg, color: skin.ctaInk }
                          : {
                              backgroundColor: skin.pageBg,
                              color: '#B4AEA2',
                              border: `1px solid ${skin.hairline}`,
                            }
                      }
                    >
                      {st} ({count})
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Bookings Table / Responsive Rows */}
            <div className="space-y-2.5">
              {filteredBookings.length === 0 ? (
                <div
                  className="rounded-[8px] p-10 text-center text-[13.5px] text-[#9A948A]"
                  style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
                >
                  No bookings match the active filters.
                </div>
              ) : (
                filteredBookings.map((b) => {
                  const trip = tripById[b.tripId]
                  const st = STATUS_STYLES[b.status] || STATUS_STYLES.pending
                  return (
                    <div
                      key={b.id}
                      data-booking-row={b.passCode}
                      className="rounded-[8px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
                      style={{
                        backgroundColor: skin.surfaceBg,
                        border: `1px solid ${
                          b.payment_flagged ? 'rgba(217, 138, 108, 0.42)' : skin.hairline
                        }`,
                      }}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular text-[12px] font-semibold text-[#F5F1E8]">
                            {b.passCode}
                          </span>
                          <span className="text-[14.5px] font-semibold text-[#F5F1E8]">
                            {b.passengerName}
                          </span>
                          <span
                            className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-[4px]"
                            style={{
                              backgroundColor: st.bg,
                              color: st.color,
                              border: `1px solid ${st.border}`,
                            }}
                          >
                            {st.label}
                          </span>
                          <span
                            className="font-mono-tabular text-[10.5px] px-2 py-0.5 rounded-[4px]"
                            style={{
                              backgroundColor: skin.pageBg,
                              border: `1px solid ${skin.hairline}`,
                              color: '#C8C3B8',
                            }}
                          >
                            {b.paymentMode}
                          </span>
                          {b.manual && (
                            <span className="font-mono-tabular text-[10px] uppercase tracking-[0.08em] text-[#9A948A]">
                              Manual
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#B4AEA2]">
                          <span className="text-[#E5DFD3] font-medium">
                            {trip?.routeTitle || 'Departure'}
                          </span>
                          <span>Pickup: {b.pickupPoint}</span>
                          <span className="font-mono-tabular">
                            {b.seats} seat{b.seats === 1 ? '' : 's'}
                            {preset.paymentRequired ? ` · ${formatINR(b.amount)}` : ''}
                          </span>
                          <a
                            href={`tel:${b.phone}`}
                            className="inline-flex items-center gap-1 font-mono-tabular text-[#D4CEC2] hover:text-white"
                          >
                            <Phone className="w-3 h-3" style={{ color: accent.hex }} aria-hidden="true" />
                            <span>{b.phone}</span>
                          </a>
                          {b.utr && (
                            <span className="font-mono-tabular text-[11.5px] text-[#9A948A]">
                              UTR: {b.utr}
                            </span>
                          )}
                        </div>

                        {b.payment_flagged && b.flag_note && (
                          <p className="inline-flex items-center gap-1.5 text-[12px] text-[#F0B69F]">
                            <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{b.flag_note}</span>
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setReviewBookingId(b.id)}
                          className="w-full sm:w-auto whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3.5 py-2 text-[12.5px] font-semibold cursor-pointer hover:opacity-92 transition-opacity"
                          style={{
                            backgroundColor:
                              b.status === 'pending' || b.status === 'flagged'
                                ? skin.ctaBg
                                : skin.pageBg,
                            color:
                              b.status === 'pending' || b.status === 'flagged'
                                ? skin.ctaInk
                                : '#F5F1E8',
                            border: `1px solid ${skin.hairlineStrong}`,
                          }}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {preset.paymentRequired ? 'Verify Proof' : 'Inspect Guest'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 3: FLEET & DEPARTURES */}
        {effectiveTab === 'fleet' && (
          <AdminFleetTab
            role={role}
            onToast={showToast}
            onSwitchToRefunds={() => setActiveTab('refunds')}
          />
        )}

        {/* TAB 4: REFUNDS DESK */}
        {effectiveTab === 'refunds' && <AdminRefundsTab role={role} onToast={showToast} />}

        {/* TAB 5: GATE CHECK-IN */}
        {effectiveTab === 'gate' && <AdminGateTab onToast={showToast} />}

        {/* TAB 6: MANIFEST & COMMS */}
        {effectiveTab === 'manifest' && <AdminManifestTab onToast={showToast} />}

        {/* TAB 7: STOREFRONT & MEDIA (Owner-only editing; locked banner in Ops; hidden in Gate) */}
        {effectiveTab === 'storefront' && <AdminStorefrontTab role={role} onToast={showToast} />}
      </main>

      {/* Non-blocking Action Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 max-w-[400px] rounded-[6px] backdrop-blur-xl px-4 py-3 shadow-[0_18px_50px_rgba(0,0,0,0.75)] flex items-center gap-2.5 text-[13px] text-[#F5F1E8]"
            style={{
              backgroundColor: skin.glassBarBg,
              border: '1px solid rgba(255, 255, 255, 0.22)',
            }}
          >
            <Check className="w-4 h-4 shrink-0 text-[#F7F5F0]" aria-hidden="true" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals & Drawers */}
      <BrandCustomizerDrawer open={customizerOpen} onClose={() => setCustomizerOpen(false)} />

      <AnimatePresence>
        {manualModalOpen && (
          <ManualBookingModal
            defaultTripId={tripFilter !== 'all' ? tripFilter : trips[0]?.id}
            onClose={() => setManualModalOpen(false)}
            onCreated={(created) =>
              showToast(`Issued manual pass ${created.passCode} for ${created.passengerName}.`)
            }
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reviewBooking && (
          <ProofVerificationModal
            key={reviewBooking.id}
            booking={reviewBooking}
            trip={tripById[reviewBooking.tripId]}
            onClose={() => setReviewBookingId(null)}
            onToast={showToast}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
