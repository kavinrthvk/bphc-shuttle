import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ClipboardCheck,
  Download,
  Eye,
  Flag,
  QrCode,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Undo2,
  Users,
  X,
} from 'lucide-react'
import { DEMO_PRESETS, PRESET_ORDER, formatINR } from '../data/demoPresets'
import { useDemo } from '../context/DemoContext'
import { EASE_EDITORIAL, SPRING_SNAPPY } from '../lib/motion'
import BrandCustomizerDrawer from '../components/demo/BrandCustomizerDrawer'

const STATUS_BADGE = {
  approved: {
    label: 'Approved',
    color: '#B6E5CB',
    dot: '#7EC8A0',
    border: 'rgba(126, 200, 160, 0.3)',
    bg: 'rgba(126, 200, 160, 0.08)',
  },
  pending: {
    label: 'Pending',
    color: '#E6CFA8',
    dot: '#C8A97E',
    border: 'rgba(200, 169, 126, 0.32)',
    bg: 'rgba(200, 169, 126, 0.09)',
  },
  flagged: {
    label: 'Flagged',
    color: '#F0B69F',
    dot: '#D98A6C',
    border: 'rgba(217, 138, 108, 0.36)',
    bg: 'rgba(217, 138, 108, 0.1)',
  },
  refunded: {
    label: 'Refunded',
    color: '#B4AEA2',
    dot: '#847E74',
    border: 'rgba(245, 241, 232, 0.16)',
    bg: 'rgba(245, 241, 232, 0.05)',
  },
}

function escapeCsvCell(val) {
  const s = String(val ?? '')
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export default function DemoAdminPage() {
  const {
    brand,
    accent,
    activePresetId,
    preset,
    trips,
    bookings,
    setActivePreset,
    updateBookingStatus,
    toggleBoarded,
    resetDemo,
  } = useDemo()
  const prefersReduced = useReducedMotion()

  const [activeView, setActiveView] = useState('manifest') // 'manifest' | 'gate'
  const [selectedTripId, setSelectedTripId] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [reviewBookingId, setReviewBookingId] = useState('')
  const [reviewNote, setReviewNote] = useState('')
  const [gateCodeInput, setGateCodeInput] = useState('')
  const [scanResult, setScanResult] = useState(null)
  const [customizerOpen, setCustomizerOpen] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    document.title = `${brand.name || 'YOUR BRAND'} — Operations Admin`
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', '#0C0C0B')
  }, [brand.name])

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr))
    }, 2400)
  }

  const tripMap = useMemo(() => {
    const map = {}
    for (const t of trips) map[t.id] = t
    return map
  }, [trips])

  // KPIs reconciled cleanly from active preset bookings
  const kpis = useMemo(() => {
    const totalCapacity = trips.reduce((s, t) => s + t.capacity, 0)
    const activeList = bookings.filter((b) => b.status !== 'refunded')
    const totalReserved = activeList.reduce((s, b) => s + (Number(b.seats) || 0), 0)
    const pendingCount = bookings.filter((b) => b.status === 'pending').length
    const flaggedCount = bookings.filter((b) => b.status === 'flagged').length
    const boardedSeats = activeList
      .filter((b) => b.boarded)
      .reduce((s, b) => s + (Number(b.seats) || 0), 0)
    const approvedRevenue = bookings
      .filter((b) => b.status === 'approved')
      .reduce((s, b) => s + (Number(b.amount) || 0), 0)
    const occupancyPct = totalCapacity > 0 ? Math.round((totalReserved / totalCapacity) * 100) : 0

    return {
      totalCapacity,
      totalReserved,
      occupancyPct,
      pendingCount,
      flaggedCount,
      boardedSeats,
      approvedRevenue,
    }
  }, [trips, bookings])

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return bookings.filter((b) => {
      if (selectedTripId !== 'all' && b.tripId !== selectedTripId) return false
      if (statusFilter !== 'all' && b.status !== statusFilter) return false
      if (!q) return true
      const trip = tripMap[b.tripId]
      return (
        b.passengerName.toLowerCase().includes(q) ||
        b.phone.includes(q) ||
        b.passCode.toLowerCase().includes(q) ||
        b.pickupPoint.toLowerCase().includes(q) ||
        (trip?.routeTitle || '').toLowerCase().includes(q)
      )
    })
  }, [bookings, selectedTripId, statusFilter, searchQuery, tripMap])

  const gateBookings = useMemo(() => {
    const q = gateCodeInput.trim().toLowerCase()
    return bookings.filter((b) => {
      if (b.status === 'refunded') return false
      if (selectedTripId !== 'all' && b.tripId !== selectedTripId) return false
      if (!q) return true
      return (
        b.passCode.toLowerCase().includes(q) ||
        b.passengerName.toLowerCase().includes(q) ||
        b.phone.includes(q)
      )
    })
  }, [bookings, selectedTripId, gateCodeInput])

  const reviewBooking = useMemo(
    () => bookings.find((b) => b.id === reviewBookingId) || null,
    [bookings, reviewBookingId]
  )

  const openProofModal = (booking) => {
    setReviewBookingId(booking.id)
    setReviewNote(booking.note || '')
  }

  const handleReviewAction = (status) => {
    if (!reviewBooking) return
    updateBookingStatus(reviewBooking.id, status, reviewNote.trim())
    const labels = {
      approved: `Approved ${reviewBooking.passengerName} (${reviewBooking.passCode}).`,
      flagged: `Flagged ${reviewBooking.passengerName} for follow-up.`,
      refunded: `Marked ${reviewBooking.passengerName} refunded — ${reviewBooking.seats} seat(s) released.`,
    }
    showToast(labels[status] || 'Updated booking status.')
    setReviewBookingId('')
  }

  const handleGateScanSubmit = (e) => {
    e.preventDefault()
    const code = gateCodeInput.trim().toUpperCase()
    if (!code) return
    const match = bookings.find(
      (b) => b.passCode.toUpperCase() === code || b.phone === code
    )
    if (!match) {
      setScanResult({
        kind: 'error',
        title: 'Pass Not Found',
        detail: `No booking matches "${code}" in ${preset.label}.`,
      })
      return
    }
    const trip = tripMap[match.tripId]
    if (match.status === 'refunded') {
      setScanResult({
        kind: 'error',
        title: 'Refunded Pass',
        detail: `${match.passengerName} (${match.passCode}) was refunded and is not valid for boarding.`,
      })
      return
    }
    if (match.status !== 'approved') {
      setScanResult({
        kind: 'warn',
        title: 'Verification Pending',
        detail: `${match.passengerName} (${match.passCode}) is currently ${match.status}. Approve payment before boarding.`,
      })
      return
    }
    if (match.boarded) {
      setScanResult({
        kind: 'warn',
        title: 'Already Boarded',
        detail: `${match.passengerName} (${match.passCode}) was already checked in for ${trip?.routeTitle || 'this route'}.`,
      })
      return
    }
    toggleBoarded(match.id, true)
    setScanResult({
      kind: 'ok',
      title: `Boarded — ${match.passengerName}`,
      detail: `${match.passCode} · ${match.seats} ${match.seats === 1 ? 'seat' : 'seats'} · ${trip?.routeTitle || ''} · ${match.pickupPoint}`,
    })
    setGateCodeInput('')
  }

  const handleSimulateQrScan = () => {
    const candidate = bookings.find(
      (b) =>
        b.status === 'approved' &&
        !b.boarded &&
        (selectedTripId === 'all' || b.tripId === selectedTripId)
    )
    if (!candidate) {
      setScanResult({
        kind: 'warn',
        title: 'All Confirmed Passengers Boarded',
        detail: 'Every approved passenger on the selected departure has already checked in.',
      })
      return
    }
    const trip = tripMap[candidate.tripId]
    toggleBoarded(candidate.id, true)
    setScanResult({
      kind: 'ok',
      title: `QR Verified — ${candidate.passengerName}`,
      detail: `${candidate.passCode} · ${candidate.seats} ${candidate.seats === 1 ? 'seat' : 'seats'} · ${trip?.routeTitle || ''} · ${candidate.pickupPoint}`,
    })
  }

  const handleExportCsv = () => {
    const headers = [
      'Pass Code',
      'Passenger Name',
      'Phone',
      'Route',
      'Departure',
      'Pickup Point',
      'Seats',
      'Amount (INR)',
      'Status',
      'Boarded',
      'UTR / Reference',
      'Notes',
    ]
    const rows = filteredBookings.map((b) => {
      const trip = tripMap[b.tripId]
      return [
        b.passCode,
        b.passengerName,
        b.phone,
        trip?.routeTitle || b.tripId,
        trip ? `${trip.departureDate} ${trip.departureTime}` : '',
        b.pickupPoint,
        b.seats,
        b.amount,
        b.status,
        b.boarded ? 'Yes' : 'No',
        b.utr || '',
        b.note || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    })
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${(brand.name || 'brand').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${preset.id}-manifest.csv`
    link.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${filteredBookings.length} passenger records to CSV.`)
  }

  const handleReset = () => {
    resetDemo()
    setSelectedTripId('all')
    setStatusFilter('all')
    setSearchQuery('')
    setScanResult(null)
    showToast('Demo manifest reset to defaults.')
  }

  return (
    <div className="min-h-svh bg-[#0C0C0B] text-[#F5F1E8] flex flex-col">
      {/* =====================================================================
          ADMIN TOP BAR
         ===================================================================== */}
      <header className="sticky top-0 z-30 bg-[#0C0C0B]/92 backdrop-blur-md border-b border-[#F5F1E8]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/14 bg-[#141412] hover:bg-[#1B1A17] hover:border-[#F5F1E8]/28 px-2.5 py-1.5 text-[12.5px] font-medium text-[#D4CEC2] hover:text-[#F5F1E8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Storefront</span>
            </Link>

            <div className="min-w-0 flex items-center gap-2.5">
              <span
                translate="no"
                className="font-mono-tabular text-[13px] font-semibold tracking-[0.14em] uppercase text-[#F5F1E8] truncate"
              >
                {brand.name || 'YOUR BRAND'}
              </span>
              <span
                className="hidden sm:inline-block rounded-[4px] border px-2 py-0.5 font-mono-tabular text-[11px] uppercase tracking-[0.1em]"
                style={{
                  borderColor: `rgba(${accent.rgb}, 0.45)`,
                  color: accent.hex,
                  backgroundColor: `rgba(${accent.rgb}, 0.08)`,
                }}
              >
                Operations
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCustomizerOpen(true)}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/14 bg-[#141412] hover:bg-[#1B1A17] hover:border-[#F5F1E8]/28 px-2.5 sm:px-3 py-2 text-[12.5px] font-medium text-[#E5DFD3] transition-colors cursor-pointer"
            >
              <SlidersHorizontal
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: accent.hex }}
                aria-hidden="true"
              />
              <span className="hidden md:inline">Customize Brand</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/14 bg-[#141412] hover:bg-[#1B1A17] hover:border-[#F5F1E8]/28 px-2.5 sm:px-3 py-2 text-[12.5px] font-medium text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors cursor-pointer"
              title="Reset demo data"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Reset</span>
            </button>

            <button
              id="btn-export-manifest-csv"
              type="button"
              onClick={handleExportCsv}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-3 sm:px-4 py-2 text-[12.5px] font-semibold transition-opacity hover:opacity-92 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F1E8]"
              style={{ backgroundColor: accent.hex, color: accent.ink }}
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Sub-Bar: Mode Switcher (Manifest vs Gate Check-In) & Preset Switcher */}
        <div className="border-t border-[#F5F1E8]/10 bg-[#10100F]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            {/* Primary Operational View Tabs */}
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Admin views">
              <button
                id="admin-view-manifest"
                type="button"
                role="tab"
                aria-selected={activeView === 'manifest'}
                onClick={() => setActiveView('manifest')}
                className={`whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  activeView === 'manifest'
                    ? 'bg-[#1B1A17] border-[#F5F1E8]/32 text-[#F5F1E8]'
                    : 'bg-transparent border-[#F5F1E8]/10 text-[#8A8479] hover:text-[#F5F1E8]'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Manifest &amp; Verification</span>
                {kpis.pendingCount > 0 && (
                  <span
                    className="font-mono-tabular text-[11px] px-1.5 rounded-[3px]"
                    style={{ backgroundColor: accent.hex, color: accent.ink }}
                  >
                    {kpis.pendingCount}
                  </span>
                )}
              </button>

              <button
                id="admin-view-gate"
                type="button"
                role="tab"
                aria-selected={activeView === 'gate'}
                onClick={() => setActiveView('gate')}
                className={`whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  activeView === 'gate'
                    ? 'bg-[#1B1A17] border-[#F5F1E8]/32 text-[#F5F1E8]'
                    : 'bg-transparent border-[#F5F1E8]/10 text-[#8A8479] hover:text-[#F5F1E8]'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Gate Check-In</span>
              </button>
            </div>

            {/* Preset Switcher inside Admin */}
            <div className="flex items-center gap-1">
              {PRESET_ORDER.map((id) => {
                const item = DEMO_PRESETS[id]
                const active = activePresetId === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActivePreset(id)
                      setSelectedTripId('all')
                      setStatusFilter('all')
                      setScanResult(null)
                    }}
                    className={`whitespace-nowrap rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'text-[#F5F1E8] bg-[#1E1D1A] border border-[#F5F1E8]/20'
                        : 'text-[#8A8479] hover:text-[#D4CEC2] border border-transparent'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </header>

      {/* =====================================================================
          MAIN OPERATIONS WORKSPACE
         ===================================================================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-7 space-y-6">
        {/* Top Architectural KPI Strip */}
        <section
          aria-label="Live occupancy metrics"
          className="grid grid-cols-2 lg:grid-cols-4 border border-[#F5F1E8]/12 rounded-[6px] bg-[#131311] divide-y lg:divide-y-0 divide-x divide-[#F5F1E8]/10 overflow-hidden"
        >
          <div className="p-4 sm:p-5">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
              Live Occupancy
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono-tabular text-[26px] font-semibold text-[#F5F1E8]">
                {kpis.totalReserved}/{kpis.totalCapacity}
              </span>
              <span className="font-mono-tabular text-[12px]" style={{ color: accent.hex }}>
                {kpis.occupancyPct}%
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
              Pending Verification
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className="font-mono-tabular text-[26px] font-semibold"
                style={{ color: kpis.pendingCount > 0 ? accent.hex : '#F5F1E8' }}
              >
                {kpis.pendingCount}
              </span>
              {kpis.flaggedCount > 0 && (
                <span className="font-mono-tabular text-[12px] text-[#F0B69F]">
                  · {kpis.flaggedCount} flagged
                </span>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
              Boarded at Gate
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono-tabular text-[26px] font-semibold text-[#B6E5CB]">
                {kpis.boardedSeats}
              </span>
              <span className="font-mono-tabular text-[12px] text-[#8A8479]">
                of {kpis.totalReserved} seats
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
              {preset.paymentRequired ? 'Verified Collection' : 'Transfer Mode'}
            </p>
            <p className="mt-1.5 font-mono-tabular text-[24px] sm:text-[26px] font-semibold text-[#F5F1E8] truncate">
              {preset.paymentRequired ? formatINR(kpis.approvedRevenue) : 'Complimentary'}
            </p>
          </div>
        </section>

        {/* Per-Route Occupancy Selector Cards */}
        <section aria-label="Filter by departure">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setSelectedTripId('all')}
              className={`rounded-[6px] border p-3.5 text-left transition-colors cursor-pointer ${
                selectedTripId === 'all'
                  ? 'bg-[#191815] border-[#F5F1E8]/34'
                  : 'bg-[#131311] border-[#F5F1E8]/12 hover:border-[#F5F1E8]/24'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[12px] font-semibold text-[#F5F1E8]">
                  All Departures
                </span>
                <span className="font-mono-tabular text-[12px]" style={{ color: accent.hex }}>
                  {trips.length} coaches
                </span>
              </div>
              <p className="font-mono-tabular text-[12px] text-[#8A8479] mt-1.5">
                {bookings.length} total bookings · {kpis.totalReserved}/{kpis.totalCapacity} seats
              </p>
            </button>

            {trips.map((trip) => {
              const active = selectedTripId === trip.id
              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => setSelectedTripId(active ? 'all' : trip.id)}
                  className={`rounded-[6px] border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#191815] border-[#F5F1E8]/34'
                      : 'bg-[#131311] border-[#F5F1E8]/12 hover:border-[#F5F1E8]/24'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[12px] font-semibold text-[#F5F1E8] truncate">
                      {trip.routeTitle}
                    </span>
                    <span className="font-mono-tabular text-[12px] text-[#B4AEA2] shrink-0">
                      {trip.reservedSeats}/{trip.capacity}
                    </span>
                  </div>
                  <div className="mt-2 h-[2px] w-full bg-[#F5F1E8]/10 overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-300"
                      style={{
                        width: `${trip.occupancyPct}%`,
                        backgroundColor: accent.hex,
                      }}
                    />
                  </div>
                  <p className="font-mono-tabular text-[11.5px] text-[#8A8479] mt-1.5 truncate">
                    {trip.departureDate} · {trip.departureTime} · {trip.boardedSeats} boarded
                  </p>
                </button>
              )
            })}
          </div>
        </section>

        {/* ===================================================================
            VIEW 1: PASSENGER MANIFEST & SIDE-BY-SIDE PROOF VERIFICATION
           =================================================================== */}
        {activeView === 'manifest' ? (
          <section aria-label="Passenger manifest" className="space-y-4">
            {/* Search + Status Filter Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-[#8A8479] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-manifest-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, phone, pass code, pickup…"
                  aria-label="Search passenger manifest"
                  className="w-full rounded-[6px] border border-[#F5F1E8]/14 bg-[#141412] pl-10 pr-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {['all', 'pending', 'approved', 'flagged', 'refunded'].map((st) => {
                  const active = statusFilter === st
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`whitespace-nowrap rounded-[6px] border px-3 py-1.5 text-[12px] font-medium capitalize transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1C1B18] border-[#F5F1E8]/32 text-[#F5F1E8]'
                          : 'bg-[#121210] border-[#F5F1E8]/10 text-[#8A8479] hover:text-[#F5F1E8]'
                      }`}
                    >
                      {st}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block rounded-[6px] border border-[#F5F1E8]/12 bg-[#131311] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#F5F1E8]/12 bg-[#0F0F0E] font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
                    <th className="py-3 px-4 font-medium">Passenger</th>
                    <th className="py-3 px-4 font-medium">Route</th>
                    <th className="py-3 px-4 font-medium">Pickup</th>
                    <th className="py-3 px-4 font-medium">Seats</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5F1E8]/10 text-[13.5px]">
                  {filteredBookings.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#8A8479]">
                        No passenger bookings match your current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredBookings.map((b) => {
                      const trip = tripMap[b.tripId]
                      const st = STATUS_BADGE[b.status] || STATUS_BADGE.pending
                      return (
                        <tr
                          key={b.id}
                          className="hover:bg-[#181714] transition-colors duration-100"
                        >
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-[#F5F1E8]">{b.passengerName}</p>
                            <p className="font-mono-tabular text-[12px] text-[#8A8479] mt-0.5">
                              {b.passCode} · {b.phone}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-mono-tabular text-[13px] text-[#E5DFD3]">
                              {trip?.routeTitle || b.tripId}
                            </p>
                            <p className="font-mono-tabular text-[11.5px] text-[#8A8479] mt-0.5">
                              {trip?.departureDate} · {trip?.departureTime}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-[#D4CEC2]">{b.pickupPoint}</td>
                          <td className="py-3.5 px-4 font-mono-tabular">
                            <p className="text-[#F5F1E8] font-medium">
                              {b.seats} {b.seats === 1 ? 'seat' : 'seats'}
                            </p>
                            <p className="text-[12px] text-[#8A8479]">{formatINR(b.amount)}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono-tabular text-[11px] uppercase tracking-[0.06em]"
                                style={{
                                  color: st.color,
                                  borderColor: st.border,
                                  backgroundColor: st.bg,
                                }}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: st.dot }}
                                />
                                {st.label}
                              </span>
                              {b.boarded && (
                                <span className="rounded-[4px] border border-[#7EC8A0]/35 bg-[#7EC8A0]/10 px-2 py-0.5 font-mono-tabular text-[11px] uppercase text-[#B6E5CB]">
                                  Boarded
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openProofModal(b)}
                              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/18 bg-[#181714] hover:bg-[#23211D] hover:border-[#F5F1E8]/34 px-3 py-1.5 text-[12px] font-semibold text-[#F5F1E8] transition-colors cursor-pointer"
                            >
                              <Eye
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: accent.hex }}
                                aria-hidden="true"
                              />
                              <span>{b.proofUrl ? 'Verify Proof' : 'Manage'}</span>
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Passenger Cards */}
            <div className="md:hidden space-y-3">
              {filteredBookings.length === 0 ? (
                <div className="rounded-[6px] border border-[#F5F1E8]/12 bg-[#131311] p-8 text-center text-[13.5px] text-[#8A8479]">
                  No passenger bookings match your filter.
                </div>
              ) : (
                filteredBookings.map((b) => {
                  const trip = tripMap[b.tripId]
                  const st = STATUS_BADGE[b.status] || STATUS_BADGE.pending
                  return (
                    <div
                      key={b.id}
                      className="rounded-[6px] border border-[#F5F1E8]/12 bg-[#131311] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14.5px] font-semibold text-[#F5F1E8] truncate">
                            {b.passengerName}
                          </p>
                          <p className="font-mono-tabular text-[12px] text-[#8A8479] mt-0.5">
                            {b.passCode} · {b.phone}
                          </p>
                        </div>
                        <span
                          className="shrink-0 inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono-tabular text-[11px] uppercase"
                          style={{
                            color: st.color,
                            borderColor: st.border,
                            backgroundColor: st.bg,
                          }}
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                          {st.label}
                        </span>
                      </div>

                      <div className="text-[12.5px] text-[#B4AEA2] space-y-1">
                        <p className="font-mono-tabular text-[#E5DFD3]">
                          {trip?.routeTitle} · {b.seats} {b.seats === 1 ? 'seat' : 'seats'} ·{' '}
                          {formatINR(b.amount)}
                        </p>
                        <p>Pickup: {b.pickupPoint}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => openProofModal(b)}
                        className="w-full whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/18 bg-[#181714] px-3.5 py-2 text-[12.5px] font-semibold text-[#F5F1E8] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                        <span>{b.proofUrl ? 'Verify Payment Proof' : 'Manage Booking'}</span>
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </section>
        ) : (
          /* =================================================================
             VIEW 2: GATE CHECK-IN & QR BOARDING SCANNER
             ================================================================= */
          <section aria-label="Gate check-in" className="space-y-5">
            <div className="rounded-[6px] border border-[#F5F1E8]/14 bg-[#131311] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p
                    className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: accent.hex }}
                  >
                    Boarding Desk
                  </p>
                  <h2 className="font-editorial text-[28px] leading-tight text-[#F5F1E8] mt-0.5">
                    Gate Check-In
                  </h2>
                </div>

                <button
                  id="btn-simulate-qr-scan"
                  type="button"
                  onClick={handleSimulateQrScan}
                  className="whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-2.5 text-[13px] font-semibold transition-opacity hover:opacity-92 cursor-pointer"
                  style={{ backgroundColor: accent.hex, color: accent.ink }}
                >
                  <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Simulate QR Scan</span>
                </button>
              </div>

              <form onSubmit={handleGateScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="gate-pass-code-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={gateCodeInput}
                  onChange={(e) => setGateCodeInput(e.target.value)}
                  placeholder="Enter pass code (e.g. TRK-8412) or phone…"
                  aria-label="Pass code or phone lookup"
                  className="flex-1 rounded-[6px] border border-[#F5F1E8]/16 bg-[#0F0F0E] px-3.5 py-2.5 font-mono-tabular text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                />
                <button
                  type="submit"
                  className="whitespace-nowrap rounded-[6px] border border-[#F5F1E8]/22 bg-[#1A1916] hover:bg-[#23211D] px-5 py-2.5 text-[13px] font-semibold text-[#F5F1E8] transition-colors cursor-pointer"
                >
                  Verify &amp; Board
                </button>
              </form>

              <AnimatePresence>
                {scanResult && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    role="status"
                    aria-live="polite"
                    className={`rounded-[6px] border px-4 py-3 flex items-start justify-between gap-3 ${
                      scanResult.kind === 'ok'
                        ? 'border-[#7EC8A0]/40 bg-[#7EC8A0]/10 text-[#B6E5CB]'
                        : scanResult.kind === 'warn'
                          ? 'border-[#C8A97E]/40 bg-[#C8A97E]/10 text-[#E6CFA8]'
                          : 'border-[#D98A6C]/45 bg-[#D98A6C]/12 text-[#F0B69F]'
                    }`}
                  >
                    <div>
                      <p className="text-[13.5px] font-semibold">{scanResult.title}</p>
                      <p className="text-[12.5px] opacity-90 mt-0.5">{scanResult.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScanResult(null)}
                      aria-label="Dismiss scan alert"
                      className="p-1 opacity-75 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Gate Checklist */}
            <div className="rounded-[6px] border border-[#F5F1E8]/12 bg-[#131311] divide-y divide-[#F5F1E8]/10 overflow-hidden">
              {gateBookings.length === 0 ? (
                <div className="p-8 text-center text-[13.5px] text-[#8A8479]">
                  No active passengers on this filter.
                </div>
              ) : (
                gateBookings.map((b) => {
                  const trip = tripMap[b.tripId]
                  const canBoard = b.status === 'approved'
                  return (
                    <div
                      key={b.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#181714] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-[14.5px] font-semibold text-[#F5F1E8]">
                            {b.passengerName}
                          </span>
                          <span className="font-mono-tabular text-[12px] text-[#8A8479]">
                            {b.passCode}
                          </span>
                          {!canBoard && (
                            <span className="rounded-[4px] border border-[#C8A97E]/35 bg-[#C8A97E]/10 px-2 py-0.5 font-mono-tabular text-[11px] uppercase text-[#E6CFA8]">
                              {b.status}
                            </span>
                          )}
                        </div>
                        <p className="font-mono-tabular text-[12px] text-[#B4AEA2] mt-0.5">
                          {trip?.routeTitle} · {b.seats} {b.seats === 1 ? 'seat' : 'seats'} ·{' '}
                          {b.pickupPoint} · {b.phone}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!canBoard && (
                          <button
                            type="button"
                            onClick={() => openProofModal(b)}
                            className="whitespace-nowrap rounded-[6px] border border-[#F5F1E8]/16 px-3 py-2 text-[12px] font-medium text-[#D4CEC2] hover:text-[#F5F1E8] cursor-pointer"
                          >
                            Review First
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canBoard}
                          onClick={() => {
                            toggleBoarded(b.id)
                            showToast(
                              b.boarded
                                ? `Marked ${b.passengerName} not boarded.`
                                : `Checked in ${b.passengerName} (${b.passCode}).`
                            )
                          }}
                          className={`whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border px-4 py-2 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            b.boarded
                              ? 'border-[#7EC8A0]/45 bg-[#7EC8A0]/15 text-[#B6E5CB]'
                              : 'border-[#F5F1E8]/20 bg-[#1B1A17] hover:bg-[#24221E] text-[#F5F1E8]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{b.boarded ? 'Boarded' : 'Check In'}</span>
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </section>
        )}
      </main>

      {/* =====================================================================
          SIDE-BY-SIDE PAYMENT PROOF VERIFICATION MODAL
         ===================================================================== */}
      <AnimatePresence>
        {reviewBooking && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-[2px] p-4 overscroll-contain"
            onClick={() => setReviewBookingId('')}
            role="dialog"
            aria-modal="true"
            aria-labelledby="proof-modal-title"
          >
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90svh] rounded-[6px] border border-[#F5F1E8]/16 bg-[#121210] text-[#F5F1E8] shadow-[0_32px_90px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-[#F5F1E8]/12 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <p
                    className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: accent.hex }}
                  >
                    Verification Desk · {reviewBooking.passCode}
                  </p>
                  <h2 id="proof-modal-title" className="font-editorial text-[26px] leading-tight">
                    {reviewBooking.passengerName}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewBookingId('')}
                  aria-label="Close verification modal"
                  className="p-2 rounded-[6px] border border-[#F5F1E8]/14 text-[#B4AEA2] hover:text-[#F5F1E8] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Side-by-Side Body */}
              <div className="flex-1 overflow-y-auto overscroll-contain grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#F5F1E8]/12">
                {/* Left Column: Payment Screenshot Preview */}
                <div className="lg:col-span-6 p-6 bg-[#0D0D0C] flex flex-col items-center justify-center min-h-[260px]">
                  {reviewBooking.proofUrl ? (
                    <div className="w-full max-w-[320px] space-y-2.5">
                      <img
                        src={reviewBooking.proofUrl}
                        alt={`Payment proof uploaded by ${reviewBooking.passengerName}`}
                        width={320}
                        height={426}
                        className="w-full rounded-[6px] border border-[#F5F1E8]/16 bg-[#141412] shadow-2xl"
                      />
                      <p className="text-center font-mono-tabular text-[11.5px] text-[#8A8479]">
                        {reviewBooking.utr
                          ? `UTR / Ref: ${reviewBooking.utr}`
                          : 'Uploaded payment screenshot'}
                      </p>
                    </div>
                  ) : (
                    <div className="text-center max-w-xs space-y-2">
                      <p
                        className="font-mono-tabular text-[11.5px] uppercase tracking-[0.12em]"
                        style={{ color: accent.hex }}
                      >
                        No Payment Required
                      </p>
                      <p className="text-[13.5px] text-[#B4AEA2] leading-relaxed">
                        Complimentary guest shuttle reservation — no payment screenshot is collected
                        under this preset.
                      </p>
                    </div>
                  )}
                </div>

                {/* Right Column: Passenger Record & Decisions */}
                <div className="lg:col-span-6 p-6 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 text-[13px]">
                      <div>
                        <dt className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
                          Route
                        </dt>
                        <dd className="font-mono-tabular text-[#F5F1E8] font-medium mt-0.5">
                          {tripMap[reviewBooking.tripId]?.routeTitle || reviewBooking.tripId}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
                          Amount &amp; Seats
                        </dt>
                        <dd className="font-mono-tabular text-[#F5F1E8] font-semibold mt-0.5">
                          {formatINR(reviewBooking.amount)} · {reviewBooking.seats}{' '}
                          {reviewBooking.seats === 1 ? 'seat' : 'seats'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
                          Phone
                        </dt>
                        <dd className="font-mono-tabular text-[#E5DFD3] mt-0.5">
                          {reviewBooking.phone}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
                          Pickup Point
                        </dt>
                        <dd className="text-[#E5DFD3] mt-0.5">{reviewBooking.pickupPoint}</dd>
                      </div>
                    </dl>

                    <div className="pt-3 border-t border-[#F5F1E8]/10">
                      <label
                        htmlFor="admin-review-note"
                        className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
                      >
                        Internal Note
                      </label>
                      <textarea
                        id="admin-review-note"
                        rows={2}
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        placeholder="Add verification note, bank reference, or refund remark…"
                        className="w-full rounded-[6px] border border-[#F5F1E8]/14 bg-[#171614] px-3 py-2 text-[13px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                      />
                    </div>
                  </div>

                  {/* Three Crisp Verification Decisions */}
                  <div className="space-y-2.5 pt-4 border-t border-[#F5F1E8]/10">
                    <button
                      id="btn-modal-approve"
                      type="button"
                      onClick={() => handleReviewAction('approved')}
                      className="w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-3 text-[13.5px] font-semibold transition-opacity hover:opacity-92 cursor-pointer"
                      style={{ backgroundColor: accent.hex, color: accent.ink }}
                    >
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Approve Booking</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        id="btn-modal-flag"
                        type="button"
                        onClick={() => handleReviewAction('flagged')}
                        className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[#D98A6C]/40 bg-[#D98A6C]/10 hover:bg-[#D98A6C]/18 px-3.5 py-2.5 text-[12.5px] font-semibold text-[#F0B69F] transition-colors cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Flag</span>
                      </button>

                      <button
                        id="btn-modal-refund"
                        type="button"
                        onClick={() => handleReviewAction('refunded')}
                        className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/18 bg-[#181714] hover:bg-[#22211D] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#D4CEC2] transition-colors cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Mark Refunded</span>
                      </button>
                    </div>

                    {reviewBooking.status === 'flagged' && (
                      <p className="flex items-center gap-1.5 text-[12px] text-[#F0B69F] pt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Currently flagged for manual callback verification.</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spring Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={SPRING_SNAPPY}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-[6px] border border-[#F5F1E8]/18 bg-[#181714] px-4 py-2.5 text-[13px] font-medium text-[#F5F1E8] shadow-2xl whitespace-nowrap"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <BrandCustomizerDrawer open={customizerOpen} onClose={() => setCustomizerOpen(false)} />
    </div>
  )
}
