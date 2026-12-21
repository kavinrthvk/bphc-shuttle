import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  RefreshCw,
  Share2,
  ShieldCheck,
  Ticket,
  XCircle,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import {
  copyToClipboard,
  formatBusLabel,
  formatFare,
  formatTicketDate,
  formatTime12h,
  normalizeRouteDisplay,
  padTwo,
  parseTimeToMinutes,
} from '../lib/format'
import QrCodeCanvas from '../components/QrCodeCanvas'
import ThemeToggle from '../components/ThemeToggle'
import PersonAvatar from '../components/PersonAvatar'
import BottomNav from '../components/BottomNav'
import { EditorialToast } from '../components/MotionPrimitives'
import { EASE_EDITORIAL } from '../lib/motion'

function getStatusMeta(status) {
  const s = String(status || 'pending').toLowerCase()
  if (s === 'verified' || s === 'confirmed') {
    return {
      isVerified: true,
      isPending: false,
      isWaitlisted: false,
      label: 'VERIFIED',
      badgeClass:
        'bg-[#0F6E4A] dark:bg-[#10B981] text-white dark:text-[#0E0E0D] border-[#0F6E4A] dark:border-[#10B981]',
      icon: CheckCircle2,
    }
  }
  if (s === 'waitlisted') {
    return {
      isVerified: false,
      isPending: false,
      isWaitlisted: true,
      label: 'WAITLISTED',
      badgeClass:
        'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#92400E] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
      icon: Clock,
    }
  }
  if (s === 'rejected' || s === 'cancelled') {
    return {
      isVerified: false,
      isPending: false,
      isWaitlisted: false,
      label: 'REJECTED',
      badgeClass:
        'bg-[#FDECEC] dark:bg-[#C93B3B]/15 text-[#B91C1C] dark:text-[#FCA5A5] border-[#F2C2C2] dark:border-[#C93B3B]/45',
      icon: XCircle,
    }
  }
  return {
    isVerified: false,
    isPending: true,
    isWaitlisted: false,
    label: 'PENDING VERIFICATION',
    badgeClass:
      'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#92400E] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
    icon: Clock,
  }
}

function resolveCoordinator(bus, config) {
  const name =
    bus?.coordinator_name?.trim() || config?.default_coordinator_name?.trim() || ''
  const phone =
    bus?.coordinator_phone?.trim() || config?.default_coordinator_phone?.trim() || ''
  const avatar =
    bus?.coordinator_avatar?.trim() || config?.default_coordinator_avatar?.trim() || ''
  if (!name && !phone) return null
  return { name: name || 'Main Gate Coordinator', phone, avatar }
}

function isWithin24HoursOfDeparture(bus) {
  if (!bus?.travel_date) return false
  const match = String(bus.travel_date).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return false
  const mins = parseTimeToMinutes(bus.departure_time) ?? 0
  const depDate = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Math.floor(mins / 60),
    mins % 60
  )
  const diffMs = depDate.getTime() - Date.now()
  return diffMs <= 24 * 60 * 60 * 1000 && diffMs >= -2 * 60 * 60 * 1000
}

function buildContactLinks(phone, contextText) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return { tel: '', wa: '' }
  const withCc = digits.length === 10 ? `91${digits}` : digits
  return {
    tel: `tel:+${withCc}`,
    wa: `https://wa.me/${withCc}?text=${encodeURIComponent(contextText)}`,
  }
}

export default function PassPage() {
  const { user, loading: authLoading, signInWithBitsGoogle } = useAuth()
  const prefersReduced = useReducedMotion()
  const location = useLocation()
  const justBooked = Boolean(location.state?.justBooked)

  const [bookings, setBookings] = useState([])
  const [busMap, setBusMap] = useState({})
  const [routeMap, setRouteMap] = useState({})
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)

  const showToast = (message) => {
    setToast({ id: Date.now(), message })
    setTimeout(() => setToast(null), 2500)
  }

  const fetchPasses = useCallback(async () => {
    if (!user) {
      setBookings([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [bookingsRes, busesRes, routesRes, configRes] = await Promise.all([
        supabase
          .from('shuttle_bookings')
          .select('*')
          .or(`user_id.eq.${user.id},student_email.ilike.${user.email}`)
          .order('created_at', { ascending: false }),
        supabase.from('shuttle_buses').select('*'),
        supabase.from('shuttle_routes').select('*'),
        supabase.from('shuttle_config').select('*').eq('id', 1).maybeSingle(),
      ])

      if (bookingsRes.error) throw bookingsRes.error

      const bMap = {}
      for (const b of busesRes.data || []) bMap[b.id] = b
      const rMap = {}
      for (const r of routesRes.data || []) rMap[r.id] = r

      setBookings(bookingsRes.data || [])
      setBusMap(bMap)
      setRouteMap(rMap)
      setConfig(configRes.data || null)
    } catch (err) {
      setError(err?.message || 'Unable to load your boarding passes.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!authLoading) {
      fetchPasses()
    }
  }, [authLoading, fetchPasses])

  const handleSharePass = async (booking) => {
    if (!booking) return
    const bus = busMap[booking.bus_id]
    const route = bus ? routeMap[bus.route_id] : null
    const normalized = normalizeRouteDisplay(route, bus?.route_id)
    const boarding = bus?.boarding_point || 'BITS Main Gate'
    const dropLabel = normalized.isStations ? 'Secunderabad Jn' : booking.drop_stop || normalized.name
    const text = [
      `BPHC Shuttle Boarding Pass (${booking.pass_code || 'PASS'})`,
      `Route: ${boarding} → ${dropLabel}`,
      `Date: ${bus ? formatTicketDate(bus.travel_date) : '-'} | Time: ${bus ? formatTime12h(bus.departure_time) : '-'}`,
      `Bus: ${formatBusLabel(bus)} | Seat: ${String(booking.status || '').toLowerCase() === 'waitlisted' ? 'Waitlisted' : padTwo(booking.seat_number)}`,
      `Passenger: ${booking.name} (${booking.bits_id})`,
      `Drop: ${dropLabel}`,
      bus?.driver_name ? `Driver: ${bus.driver_name} (${bus.driver_phone || ''})` : '',
      bus?.bus_plate ? `Plate: ${bus.bus_plate}` : '',
    ]
      .filter(Boolean)
      .join('\n')

    if (navigator.share) {
      try {
        await navigator.share({
          title: `BPHC Shuttle Pass ${booking.pass_code || ''}`,
          text,
        })
        return
      } catch {
        // fallback to clipboard
      }
    }
    const ok = await copyToClipboard(text)
    if (ok) showToast('Boarding pass copied to clipboard')
  }

  const latestCoordinator = bookings[0]
    ? resolveCoordinator(busMap[bookings[0].bus_id], config)
    : resolveCoordinator(null, config)

  return (
    <div className="min-h-svh overflow-x-clip bg-[#FAF8F4] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF8F4]/95 dark:bg-[#0E0E0D]/95 backdrop-blur-md border-b border-[#E4E0D6] dark:border-[#2A2926]">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link
            to="/book"
            className="p-2 -ml-2 rounded-xl text-[#141413] dark:text-[#F4F2EC] hover:bg-[#EFECE3] dark:hover:bg-[#1E1E1C] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
            aria-label="Back to shuttles"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </Link>

          <h1 className="text-[16px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC]">
            My Boarding Pass
          </h1>

          <div className="flex items-center gap-1">
            <ThemeToggle className="!p-1.5" />
            {bookings.length > 0 && (
              <button
                type="button"
                onClick={() => handleSharePass(bookings[0])}
                className="p-2 rounded-xl text-[#141413] dark:text-[#F4F2EC] hover:bg-[#EFECE3] dark:hover:bg-[#1E1E1C] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
                aria-label="Share boarding pass"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={fetchPasses}
              className="p-2 -mr-2 rounded-xl text-[#52504A] dark:text-[#A39F96] hover:bg-[#EFECE3] dark:hover:bg-[#1E1E1C] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
              aria-label="Refresh passes"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto px-4 pt-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))] space-y-5">
        {/* Warm Human Post-Booking Note with Gate Coordinator Avatar */}
        {justBooked && (
          <div className="rounded-2xl bg-[#E8F5EE] dark:bg-[#10B981]/12 border border-[#B8DFCD] dark:border-[#10B981]/35 p-3.5 flex items-start gap-3">
            <PersonAvatar
              src={latestCoordinator?.avatar}
              name={latestCoordinator?.name || 'Coordinator'}
              size="sm"
              className="mt-0.5"
            />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold leading-snug text-[#0F6E4A] dark:text-[#10B981]">
                Seat locked — we&apos;ll verify your payment screenshot shortly and unlock your bus WhatsApp group.
              </p>
              {latestCoordinator?.name && (
                <p className="text-[12px] text-[#0F6E4A]/85 dark:text-[#10B981]/85 mt-0.5">
                  — {latestCoordinator.name}, BPHC Shuttle Team
                </p>
              )}
            </div>
          </div>
        )}

        {authLoading || loading ? (
          <div
            aria-busy="true"
            className="bg-white dark:bg-[#171716] rounded-[24px] border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival overflow-hidden"
          >
            <span className="sr-only">Loading boarding passes…</span>
            <div className="p-6 space-y-5" aria-hidden="true">
              <div className="h-7 w-28 rounded-full skeleton-shimmer mx-auto" />
              <div className="h-10 w-48 rounded-lg skeleton-shimmer mx-auto" />
              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#EFECE4] dark:border-[#2A2926]">
                <div className="h-12 rounded-lg skeleton-shimmer" />
                <div className="h-12 rounded-lg skeleton-shimmer" />
                <div className="h-12 rounded-lg skeleton-shimmer" />
                <div className="h-12 rounded-lg skeleton-shimmer" />
              </div>
            </div>
            <div className="ticket-divider" aria-hidden="true">
              <div className="ticket-divider-line" />
            </div>
            <div className="p-6 pt-3" aria-hidden="true">
              <div className="h-28 rounded-xl skeleton-shimmer" />
            </div>
          </div>
        ) : !user ? (
          <div className="bg-white dark:bg-[#171716] rounded-[24px] border border-[#E4E2DA] dark:border-[#2A2926] p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981] mx-auto flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                Sign in to view your pass
              </h2>
              <p className="text-[13.5px] text-[#6B6860] dark:text-[#9C9990] mt-1 leading-relaxed">
                Use your{' '}
                <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                  @hyderabad.bits-pilani.ac.in
                </span>{' '}
                Google account to access your boarding passes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => signInWithBitsGoogle('/pass')}
              className="w-full rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14px] py-3.5 px-4 transition cursor-pointer"
            >
              Continue with BITS Google
            </button>
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 p-4 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5]">
            {error}
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-white dark:bg-[#171716] rounded-[24px] border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] text-[#52504A] dark:text-[#A39F96] mx-auto flex items-center justify-center">
              <Ticket className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                No boarding passes yet
              </h2>
              <p className="text-[13.5px] text-[#52504A] dark:text-[#A39F96] mt-1">
                Book a seat on an upcoming Winter Break shuttle and your QR boarding pass will appear right here.
              </p>
            </div>
            <Link
              to="/book"
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14px] px-5 py-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2"
            >
              Browse Available Shuttles
            </Link>
          </div>
        ) : (
          bookings.map((booking, idx) => {
            const bus = busMap[booking.bus_id]
            const route = bus ? routeMap[bus.route_id] : null
            const normalizedRoute = normalizeRouteDisplay(route, bus?.route_id)
            const statusMeta = getStatusMeta(booking.status)
            const hasDriverInfo = Boolean(
              bus?.driver_name || bus?.driver_phone || bus?.bus_plate
            )
            const whatsappGroupUrl = bus?.whatsapp_group_url?.trim() || ''
            const showBusWhatsApp = statusMeta.isVerified && Boolean(whatsappGroupUrl)
            const coordinator = resolveCoordinator(bus, config)
            const highlightCoordinator =
              statusMeta.isVerified || isWithin24HoursOfDeparture(bus)
            const busLabel = formatBusLabel(bus)
            const coordLinks = coordinator
              ? buildContactLinks(
                  coordinator.phone,
                  `Hi ${coordinator.name}, I'm ${booking.name} (${booking.bits_id}, Pass ${booking.pass_code || ''}) on ${busLabel}.`
                )
              : { tel: '', wa: '' }

            const StatusIcon = statusMeta.icon
            const waitlistWhatsappUrl = config?.waitlist_whatsapp_url?.trim() || ''

            return (
              <motion.article
                key={booking.id}
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.06, ease: EASE_EDITORIAL }}
                className={`bg-white dark:bg-[#171716] rounded-[24px] border shadow-archival overflow-hidden ${
                  statusMeta.isWaitlisted
                    ? 'border-[#F5C26B] dark:border-[#F59E0B]/45'
                    : 'border-[#E4E0D6] dark:border-[#2A2926]'
                }`}
              >
                {/* Upper Ticket Section */}
                <div className="px-6 pt-6 pb-5">
                  {/* Status Pill + Verified By Stamp */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-1 font-mono-tabular text-[12px] font-bold tracking-[0.06em] uppercase ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.isWaitlisted && (
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{statusMeta.label}</span>
                      </span>
                      {booking.boarded && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#B8DFCD] dark:border-[#10B981]/40 px-2.5 py-1 font-mono-tabular text-[12px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
                          BOARDED
                        </span>
                      )}
                    </div>

                    {statusMeta.isVerified && booking.verified_by_name?.trim() && (
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] pl-1 pr-2.5 py-0.5 text-[12px] font-medium text-[#52504A] dark:text-[#B8B5AC]">
                        <PersonAvatar
                          src={booking.verified_by_avatar}
                          name={booking.verified_by_name}
                          size="xs"
                        />
                        <span>Verified by {booking.verified_by_name}</span>
                      </div>
                    )}
                  </div>

                  {/* Big Route Code: BPHC → HYD / SC */}
                  <div className="mt-5 text-center">
                    <div
                      translate="no"
                      className="text-[32px] sm:text-[36px] font-extrabold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-none"
                    >
                      BPHC <span className="font-semibold text-[#52504A] dark:text-[#A39F96]">→</span>{' '}
                      {normalizedRoute.code}
                    </div>
                    <p className="mt-2 text-[14px] text-[#52504A] dark:text-[#A39F96] font-medium">
                      {bus?.boarding_point || 'BITS Main Gate'} →{' '}
                      {normalizedRoute.isStations
                        ? 'Secunderabad Jn'
                        : booking.drop_stop || normalizedRoute.name}
                    </p>
                  </div>

                  {/* 2x2 Info Grid */}
                  <div className="mt-6 border-t border-b border-[#E8E4DA] dark:border-[#2A2926] grid grid-cols-2">
                    <div className="py-3.5 pr-3 border-r border-b border-[#E8E4DA] dark:border-[#2A2926]">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#52504A] dark:text-[#A39F96]">
                        Date
                      </p>
                      <p className="font-mono-tabular text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1">
                        {bus ? formatTicketDate(bus.travel_date) : '--'}
                      </p>
                    </div>

                    <div className="py-3.5 pl-4 border-b border-[#E8E4DA] dark:border-[#2A2926]">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#52504A] dark:text-[#A39F96]">
                        Time
                      </p>
                      <p className="font-mono-tabular text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1">
                        {bus ? formatTime12h(bus.departure_time) : '--'}
                      </p>
                    </div>

                    <div className="py-3.5 pr-3 border-r border-[#E8E4DA] dark:border-[#2A2926]">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#52504A] dark:text-[#A39F96]">
                        Bus
                      </p>
                      <p className="font-mono-tabular text-[14.5px] sm:text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1 leading-snug">
                        {busLabel}
                      </p>
                    </div>

                    <div className="py-3.5 pl-4">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#52504A] dark:text-[#A39F96]">
                        Seat
                      </p>
                      <p
                        className={`font-mono-tabular text-[17px] font-bold mt-1 ${
                          statusMeta.isWaitlisted
                            ? 'text-[#92400E] dark:text-[#F59E0B]'
                            : 'text-[#141413] dark:text-[#F4F2EC]'
                        }`}
                      >
                        {statusMeta.isWaitlisted ? 'WL' : padTwo(booking.seat_number)}
                      </p>
                    </div>
                  </div>

                  {/* Passenger Details Strip */}
                  <div className="mt-4 grid grid-cols-2 gap-y-2.5 gap-x-3 text-[12.5px]">
                    <div>
                      <span className="text-[#52504A] dark:text-[#A39F96] block text-[12px]">
                        Passenger
                      </span>
                      <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                        {booking.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#52504A] dark:text-[#A39F96] block text-[12px]">
                        BITS ID
                      </span>
                      <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                        {booking.bits_id}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#52504A] dark:text-[#A39F96] block text-[12px]">
                        Drop Stop
                      </span>
                      <span className="font-medium text-[#141413] dark:text-[#F4F2EC]">
                        {normalizedRoute.isStations ? 'Secunderabad Jn' : booking.drop_stop}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#52504A] dark:text-[#A39F96] block text-[12px]">
                        Luggage · Paid
                      </span>
                      <span className="font-medium text-[#141413] dark:text-[#F4F2EC]">
                        {booking.luggage || 'Standard'} ·{' '}
                        <span className="font-mono-tabular font-semibold">
                          {formatFare(booking.fare_paid ?? bus?.fare)}
                        </span>
                      </span>
                    </div>
                    {(booking.utr?.trim() || booking.flight_or_train?.trim()) && (
                      <div className="col-span-2 pt-2 flex items-center justify-between gap-2 text-[12px] text-[#52504A] dark:text-[#A39F96] border-t border-[#EFECE4] dark:border-[#232220]">
                        {booking.utr?.trim() ? (
                          <span>
                            Ref:{' '}
                            <span className="font-mono-tabular font-medium text-[#141413] dark:text-[#D6D3C9]">
                              {booking.utr.trim()}
                            </span>
                          </span>
                        ) : (
                          <span />
                        )}
                        {booking.flight_or_train?.trim() && (
                          <span className="font-mono-tabular text-[#141413] dark:text-[#D6D3C9]">
                            Flight/Train: {booking.flight_or_train.trim()}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Amber Waitlisted Notice Block */}
                  {statusMeta.isWaitlisted && (
                    <div className="mt-4 rounded-2xl bg-[#FEF3E2] dark:bg-[#F59E0B]/12 border border-[#F5C26B] dark:border-[#F59E0B]/40 p-3.5 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <Clock
                          className="w-4 h-4 text-[#92400E] dark:text-[#F59E0B] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#92400E] dark:text-[#FBBF24]">
                            Moved to Priority Waitlist
                          </p>
                          <p className="text-[12.5px] leading-relaxed text-[#92400E] dark:text-[#F4F2EC]/85 mt-0.5">
                            Your booking request for{' '}
                            <span className="font-mono-tabular font-semibold">{busLabel}</span> is
                            on the waitlist. You&apos;ll get priority if an extra bus is added — or
                            a 100% full refund if you already transferred.
                          </p>
                        </div>
                      </div>
                      {waitlistWhatsappUrl && (
                        <a
                          href={waitlistWhatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-[#171716] border border-[#F5C26B] dark:border-[#F59E0B]/45 hover:bg-[#FFF9F0] dark:hover:bg-[#1E1E1C] text-[#92400E] dark:text-[#F59E0B] font-semibold text-[12.5px] py-2 px-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Join Waitlist WhatsApp Group</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Per-Bus WhatsApp Group CTA — Unlocked ONLY When Verified */}
                  {showBusWhatsApp && (
                    <a
                      href={whatsappGroupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group mt-4 w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-semibold text-[13.5px] py-3 px-4 shadow-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] focus-visible:ring-offset-2"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Join Bus WhatsApp Group</span>
                      <ArrowRight
                        className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </a>
                  )}
                </div>

                {/* Perforated Divider */}
                <div className="ticket-divider" aria-hidden="true">
                  <div className="ticket-divider-line" />
                </div>

                {/* Lower QR, Driver & Gate Coordinator Section */}
                <div className="px-6 pt-3 pb-5 space-y-4">
                  {statusMeta.isWaitlisted ? (
                    <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E8E4DA] dark:border-[#2A2926] p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-mono-tabular text-[12.5px] font-bold text-[#92400E] dark:text-[#F59E0B]">
                          WAITLIST REF: {booking.pass_code || 'QUEUED'}
                        </p>
                        {bus?.agency_name && (
                          <p className="text-[12px] text-[#52504A] dark:text-[#B8B5AC]">
                            Operated by{' '}
                            <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                              {bus.agency_name}
                            </span>
                            {bus?.vehicle_type ? ` · ${bus.vehicle_type}` : ''}
                          </p>
                        )}
                        <p className="text-[12px] text-[#52504A] dark:text-[#A39F96] leading-snug">
                          Boarding QR unlocks automatically once your seat is confirmed.
                        </p>
                      </div>
                      <Link
                        to="/support"
                        className="shrink-0 whitespace-nowrap rounded-xl border border-[#DFDBD0] dark:border-[#2A2926] bg-white dark:bg-[#171716] hover:border-[#141413] dark:hover:border-[#F4F2EC] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[12px] px-3 py-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
                      >
                        Support
                      </Link>
                    </div>
                  ) : (
                    <div className="flex items-center gap-4">
                      {/* CRITICAL: Always inside crisp white padded square for reliable camera scanning */}
                      <div className="qr-frame shrink-0">
                        <span className="qr-corner qr-corner-tl" />
                        <span className="qr-corner qr-corner-tr" />
                        <span className="qr-corner qr-corner-bl" />
                        <span className="qr-corner qr-corner-br" />
                        <div className="bg-white p-2.5 rounded-xl">
                          <QrCodeCanvas
                            value={booking.pass_code || booking.id}
                            size={96}
                            alt={`Pass QR ${booking.pass_code}`}
                          />
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5 text-[12.5px]">
                        <p className="font-mono-tabular text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                          PASS: {booking.pass_code || 'PENDING'}
                        </p>

                        {(bus?.agency_name || bus?.vehicle_type) && (
                          <div className="space-y-0.5">
                            {bus?.agency_name && (
                              <p className="text-[12px] text-[#52504A] dark:text-[#B8B5AC] leading-snug">
                                Operated by{' '}
                                <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                                  {bus.agency_name}
                                </span>
                              </p>
                            )}
                            {bus?.vehicle_type && (
                              <p className="text-[12px] text-[#52504A] dark:text-[#A39F96] font-medium leading-snug">
                                {bus.vehicle_type}
                              </p>
                            )}
                          </div>
                        )}

                        {hasDriverInfo ? (
                          <div className="pt-1 space-y-1 text-[#52504A] dark:text-[#A39F96]">
                            {bus?.driver_name && (
                              <p className="leading-snug">
                                <span>Driver:</span>{' '}
                                <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                                  {bus.driver_name}
                                </span>
                              </p>
                            )}
                            {bus?.driver_phone && (
                              <a
                                href={`tel:${bus.driver_phone}`}
                                className="inline-flex items-center gap-1 font-mono-tabular text-[12px] font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                              >
                                <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{bus.driver_phone}</span>
                              </a>
                            )}
                            {bus?.bus_plate && (
                              <p className="font-mono-tabular text-[12px]">
                                <span className="font-sans">Plate:</span>{' '}
                                <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                                  {bus.bus_plate}
                                </span>
                              </p>
                            )}
                            {bus?.boarding_point && (
                              <p className="text-[12px]">
                                <span>Gate:</span>{' '}
                                <span className="font-medium text-[#141413] dark:text-[#F4F2EC]">
                                  {bus.boarding_point}
                                </span>
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-[12px] text-[#52504A] dark:text-[#A39F96] leading-relaxed pt-0.5">
                            Driver phone, bus plate &amp; gate details will appear here once assigned before departure.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Gate Coordinator Block */}
                  {coordinator && (
                    <div
                      className={`rounded-2xl border p-3.5 space-y-2.5 ${
                        highlightCoordinator
                          ? 'bg-[#E8F5EE]/65 dark:bg-[#10B981]/10 border-[#B8DFCD] dark:border-[#10B981]/35'
                          : 'bg-[#FAF8F4] dark:bg-[#1E1E1C] border-[#E4E0D6] dark:border-[#2A2926]'
                      }`}
                    >
                      <p
                        className={`text-[12px] font-semibold leading-snug ${
                          highlightCoordinator
                            ? 'text-[#0F6E4A] dark:text-[#10B981]'
                            : 'text-[#52504A] dark:text-[#A39F96]'
                        }`}
                      >
                        {highlightCoordinator
                          ? 'Your Main Gate Coordinator — call or WhatsApp if you need help boarding'
                          : 'Main Gate Coordinator'}
                      </p>

                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PersonAvatar
                            src={coordinator.avatar}
                            name={coordinator.name}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC] truncate">
                              {coordinator.name}
                            </p>
                            {coordinator.phone && (
                              <p className="font-mono-tabular text-[12px] text-[#52504A] dark:text-[#A39F96]">
                                {coordinator.phone}
                              </p>
                            )}
                          </div>
                        </div>

                        {coordLinks.tel && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <a
                              href={coordLinks.wa}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="whitespace-nowrap inline-flex items-center gap-1 rounded-xl bg-white dark:bg-[#171716] border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] font-semibold text-[12px] px-2.5 py-1.5 hover:bg-[#E8F5EE] dark:hover:bg-[#10B981]/20 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981]"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={coordLinks.tel}
                              className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] p-2 hover:bg-[#FAF8F4] dark:hover:bg-[#262523] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
                              aria-label={`Call ${coordinator.name}`}
                            >
                              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Ticket Footer */}
                  <div className="pt-3 border-t border-[#EFECE4] dark:border-[#232220] flex items-center justify-between gap-2">
                    <p className="text-[12px] font-medium text-[#52504A] dark:text-[#A39F96] truncate">
                      BITS Pilani Hyderabad · Intercity Transit
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSharePass(booking)}
                      className="text-[12px] font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline whitespace-nowrap rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] cursor-pointer shrink-0"
                    >
                      Share
                    </button>
                  </div>
                </div>
              </motion.article>
            )
          })
        )}
      </main>

      <EditorialToast toast={toast} />

      <BottomNav />
    </div>
  )
}
