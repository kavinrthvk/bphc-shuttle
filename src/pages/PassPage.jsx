import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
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
  formatFare,
  formatTicketDate,
  formatTime12h,
  padTwo,
} from '../lib/format'
import QrCodeCanvas from '../components/QrCodeCanvas'
import ThemeToggle from '../components/ThemeToggle'

function getStatusMeta(status) {
  const s = String(status || 'pending').toLowerCase()
  if (s === 'verified' || s === 'confirmed') {
    return {
      label: 'VERIFIED',
      badgeClass:
        'bg-[#0F6E4A] dark:bg-[#10B981] text-white dark:text-[#0E0E0D] border-[#0F6E4A] dark:border-[#10B981]',
      icon: CheckCircle2,
    }
  }
  if (s === 'rejected' || s === 'cancelled') {
    return {
      label: 'REJECTED',
      badgeClass:
        'bg-[#FDECEC] dark:bg-[#C93B3B]/15 text-[#B91C1C] dark:text-[#FCA5A5] border-[#F2C2C2] dark:border-[#C93B3B]/45',
      icon: XCircle,
    }
  }
  return {
    label: 'PENDING VERIFICATION',
    badgeClass:
      'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
    icon: Clock,
  }
}

export default function PassPage() {
  const { user, loading: authLoading, signInWithBitsGoogle } = useAuth()
  const location = useLocation()
  const justBooked = Boolean(location.state?.justBooked)

  const [bookings, setBookings] = useState([])
  const [busMap, setBusMap] = useState({})
  const [routeMap, setRouteMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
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
      const [bookingsRes, busesRes, routesRes] = await Promise.all([
        supabase
          .from('shuttle_bookings')
          .select('*')
          .or(`user_id.eq.${user.id},student_email.ilike.${user.email}`)
          .order('created_at', { ascending: false }),
        supabase.from('shuttle_buses').select('*'),
        supabase.from('shuttle_routes').select('*'),
      ])

      if (bookingsRes.error) throw bookingsRes.error

      const bMap = {}
      for (const b of busesRes.data || []) bMap[b.id] = b
      const rMap = {}
      for (const r of routesRes.data || []) rMap[r.id] = r

      setBookings(bookingsRes.data || [])
      setBusMap(bMap)
      setRouteMap(rMap)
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
    const text = [
      `BPHC Shuttle Boarding Pass (${booking.pass_code || 'PASS'})`,
      `Route: BPHC → ${route?.code || route?.name || 'Shuttle'}`,
      `Date: ${bus ? formatTicketDate(bus.travel_date) : '-'} | Time: ${bus ? formatTime12h(bus.departure_time) : '-'}`,
      `Bus: #${padTwo(bus?.bus_number || 1)} | Seat: ${padTwo(booking.seat_number)}`,
      `Passenger: ${booking.name} (${booking.bits_id})`,
      `Drop: ${booking.drop_stop}`,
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
        // User cancelled or share unsupported, fall back to clipboard
      }
    }
    const ok = await copyToClipboard(text)
    if (ok) showToast('Boarding pass details copied to clipboard')
  }

  return (
    <div className="min-h-dvh bg-[#F6F5F0] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      {/* Top Bar matching Mockup #2 left */}
      <header className="sticky top-0 z-30 bg-[#F6F5F0]/95 dark:bg-[#0E0E0D]/95 backdrop-blur-md border-b border-[#E4E2DA] dark:border-[#2A2926]">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link
            to="/"
            className="p-2 -ml-2 rounded-xl text-[#141413] dark:text-[#F4F2EC] hover:bg-[#ECEAE3] dark:hover:bg-[#1E1E1C] transition"
            aria-label="Back to shuttles"
          >
            <ArrowLeft className="w-5 h-5" />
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
                className="p-2 rounded-xl text-[#141413] dark:text-[#F4F2EC] hover:bg-[#ECEAE3] dark:hover:bg-[#1E1E1C] transition cursor-pointer"
                aria-label="Share boarding pass"
              >
                <Share2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={fetchPasses}
              className="p-2 -mr-2 rounded-xl text-[#6B6860] dark:text-[#9C9990] hover:bg-[#ECEAE3] dark:hover:bg-[#1E1E1C] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition cursor-pointer"
              aria-label="Refresh passes"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto px-4 pt-5 pb-12 space-y-5">
        {toast && (
          <div className="rounded-xl bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] px-4 py-2.5 text-[13px] font-medium flex items-center justify-center gap-2 shadow-lg">
            <Check className="w-4 h-4 text-[#34D399] dark:text-[#0F6E4A]" />
            <span>{toast}</span>
          </div>
        )}

        {justBooked && (
          <div className="rounded-2xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#B8DFCD] dark:border-[#10B981]/40 p-3.5 text-[13px] text-[#0F6E4A] dark:text-[#10B981] flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="font-medium leading-snug">
              Seat reserved! Your pass is ready below—its status will switch to{' '}
              <span className="font-bold">VERIFIED</span> once organizers verify your payment.
            </p>
          </div>
        )}

        {authLoading || loading ? (
          <div className="bg-white dark:bg-[#171716] rounded-[24px] border border-[#E4E2DA] dark:border-[#2A2926] p-6 space-y-5 animate-pulse">
            <div className="h-7 w-28 rounded-full bg-[#ECEAE3] dark:bg-[#262523] mx-auto" />
            <div className="h-10 w-48 rounded-lg bg-[#ECEAE3] dark:bg-[#262523] mx-auto" />
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#EFECE4] dark:border-[#2A2926]">
              <div className="h-12 rounded bg-[#F6F5F0] dark:bg-[#22211F]" />
              <div className="h-12 rounded bg-[#F6F5F0] dark:bg-[#22211F]" />
              <div className="h-12 rounded bg-[#F6F5F0] dark:bg-[#22211F]" />
              <div className="h-12 rounded bg-[#F6F5F0] dark:bg-[#22211F]" />
            </div>
            <div className="h-28 rounded-xl bg-[#F6F5F0] dark:bg-[#22211F]" />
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
          <div className="bg-white dark:bg-[#171716] rounded-[24px] border border-[#E4E2DA] dark:border-[#2A2926] p-7 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#6B6860] dark:text-[#9C9990] mx-auto flex items-center justify-center">
              <Ticket className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                No boarding passes yet
              </h2>
              <p className="text-[13.5px] text-[#6B6860] dark:text-[#9C9990] mt-1">
                Book a seat on an upcoming Winter Break shuttle and your QR boarding pass will appear right here.
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14px] px-5 py-3 transition"
            >
              Browse Available Shuttles
            </Link>
          </div>
        ) : (
          bookings.map((booking) => {
            const bus = busMap[booking.bus_id]
            const route = bus ? routeMap[bus.route_id] : null
            const statusMeta = getStatusMeta(booking.status)
            const hasDriverInfo = Boolean(
              bus?.driver_name || bus?.driver_phone || bus?.bus_plate
            )

            return (
              <article
                key={booking.id}
                className="bg-white dark:bg-[#171716] rounded-[24px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_6px_24px_rgba(20,20,19,0.06)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] overflow-hidden"
              >
                {/* Upper Ticket Section */}
                <div className="px-6 pt-6 pb-5">
                  {/* Status Pill */}
                  <div className="flex items-center justify-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1 font-mono-tabular text-[11.5px] font-bold tracking-[0.06em] uppercase ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                    {booking.boarded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#B8DFCD] dark:border-[#10B981]/40 px-2.5 py-1 font-mono-tabular text-[10.5px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
                        BOARDED
                      </span>
                    )}
                  </div>

                  {/* Big Route Code: BPHC → HYD */}
                  <div className="mt-5 text-center">
                    <div className="text-[32px] sm:text-[36px] font-extrabold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-none">
                      BPHC <span className="font-semibold text-[#6B6860] dark:text-[#9C9990]">→</span>{' '}
                      {route?.code || 'HYD'}
                    </div>
                    <p className="mt-2 text-[14px] text-[#6B6860] dark:text-[#9C9990] font-medium">
                      {bus?.boarding_point || 'Main Gate'} to{' '}
                      {booking.drop_stop || route?.name || 'Destination'}
                    </p>
                  </div>

                  {/* 2x2 Info Grid matching Mockup #2 */}
                  <div className="mt-6 border-t border-b border-[#EAE8E0] dark:border-[#2A2926] grid grid-cols-2">
                    <div className="py-3.5 pr-3 border-r border-b border-[#EAE8E0] dark:border-[#2A2926]">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
                        Date:
                      </p>
                      <p className="font-mono-tabular text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1">
                        {bus ? formatTicketDate(bus.travel_date) : '--'}
                      </p>
                    </div>

                    <div className="py-3.5 pl-4 border-b border-[#EAE8E0] dark:border-[#2A2926]">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
                        Time:
                      </p>
                      <p className="font-mono-tabular text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1">
                        {bus ? formatTime12h(bus.departure_time) : '--'}
                      </p>
                    </div>

                    <div className="py-3.5 pr-3 border-r border-[#EAE8E0] dark:border-[#2A2926]">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
                        Bus:
                      </p>
                      <p className="font-mono-tabular text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1">
                        #{padTwo(bus?.bus_number || 1)}
                      </p>
                    </div>

                    <div className="py-3.5 pl-4">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
                        Seat:
                      </p>
                      <p className="font-mono-tabular text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1">
                        {padTwo(booking.seat_number)}
                      </p>
                    </div>
                  </div>

                  {/* Passenger Details Strip */}
                  <div className="mt-4 grid grid-cols-2 gap-y-2 gap-x-3 text-[12px]">
                    <div>
                      <span className="text-[#8A877E] dark:text-[#7E7B73] block text-[10.5px] uppercase tracking-wider">
                        Passenger
                      </span>
                      <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                        {booking.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8A877E] dark:text-[#7E7B73] block text-[10.5px] uppercase tracking-wider">
                        BITS ID
                      </span>
                      <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                        {booking.bits_id}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8A877E] dark:text-[#7E7B73] block text-[10.5px] uppercase tracking-wider">
                        Drop Stop
                      </span>
                      <span className="font-medium text-[#141413] dark:text-[#F4F2EC]">
                        {booking.drop_stop}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8A877E] dark:text-[#7E7B73] block text-[10.5px] uppercase tracking-wider">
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
                      <div className="col-span-2 pt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-[#78756C] dark:text-[#9C9990] border-t border-[#F2F0E8] dark:border-[#232220]">
                        {booking.utr?.trim() ? (
                          <span>
                            Ref:{' '}
                            <span className="font-mono-tabular font-medium text-[#4A4842] dark:text-[#D6D3C9]">
                              {booking.utr.trim()}
                            </span>
                          </span>
                        ) : (
                          <span />
                        )}
                        {booking.flight_or_train?.trim() && (
                          <span className="font-mono-tabular text-[#4A4842] dark:text-[#D6D3C9]">
                            Flight/Train: {booking.flight_or_train.trim()}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Perforated Divider */}
                <div className="ticket-divider" aria-hidden="true">
                  <div className="ticket-divider-line" />
                </div>

                {/* Lower QR & Driver Details Section (Mockup #2) */}
                <div className="px-6 pt-3 pb-5">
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

                      {bus?.vehicle_type && (
                        <p className="text-[#5C5A52] dark:text-[#B8B5AC] font-medium leading-snug">
                          {bus.vehicle_type}
                        </p>
                      )}

                      {hasDriverInfo ? (
                        <div className="pt-1 space-y-1 text-[#5C5A52] dark:text-[#9C9990]">
                          {bus?.driver_name && (
                            <p className="leading-snug">
                              <span className="text-[#8A877E] dark:text-[#7E7B73]">Driver:</span>{' '}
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
                              <Phone className="w-3 h-3" />
                              <span>{bus.driver_phone}</span>
                            </a>
                          )}
                          {bus?.bus_plate && (
                            <p className="font-mono-tabular text-[12px]">
                              <span className="text-[#8A877E] dark:text-[#7E7B73] font-sans">
                                Plate:
                              </span>{' '}
                              <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                                {bus.bus_plate}
                              </span>
                            </p>
                          )}
                          {bus?.boarding_point && (
                            <p className="text-[12px]">
                              <span className="text-[#8A877E] dark:text-[#7E7B73]">Gate:</span>{' '}
                              <span className="font-medium text-[#141413] dark:text-[#F4F2EC]">
                                {bus.boarding_point}
                              </span>
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11.5px] text-[#8A877E] dark:text-[#7E7B73] leading-relaxed pt-0.5">
                          Driver phone, bus plate &amp; gate details will appear here once assigned before departure.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ticket Footer */}
                  <div className="mt-5 pt-3.5 border-t border-[#F0EEE7] dark:border-[#232220] flex items-center justify-between gap-2">
                    <p className="text-[9.5px] font-semibold tracking-[0.12em] uppercase text-[#8A877E] dark:text-[#7E7B73]">
                      BITS Pilani Hyderabad Campus • Intercity Transit
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSharePass(booking)}
                      className="text-[11px] font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline cursor-pointer shrink-0"
                    >
                      Share
                    </button>
                  </div>
                </div>
              </article>
            )
          })
        )}
      </main>
    </div>
  )
}
