import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Bus,
  Calendar,
  Check,
  Plane,
  RefreshCw,
  Shield,
  TrainFront,
  Users,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import {
  formatDateShort,
  formatDateWithDay,
  isAirportRoute,
  isStationsRoute,
  normalizeRouteDisplay,
  parseTimeToMinutes,
} from '../lib/format'
import TopBar from '../components/TopBar'
import BusCard from '../components/BusCard'
import BookingModal from '../components/BookingModal'
import WaitlistModal from '../components/WaitlistModal'
import GroupRequestModal from '../components/GroupRequestModal'
import PhotoLightbox from '../components/PhotoLightbox'
import BottomNav from '../components/BottomNav'
import SplashIntro from '../components/SplashIntro'

const FALLBACK_DATES = ['2026-12-16', '2026-12-17']

export default function HomePage() {
  const { user, isAdmin, openAuthPrompt, consumePendingAction } = useAuth()

  const [routes, setRoutes] = useState([])
  const [buses, setBuses] = useState([])
  const [statsMap, setStatsMap] = useState({})
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [errorKey, setErrorKey] = useState(0)
  const [toast, setToast] = useState(null) // { id, message }
  const toastTimerRef = useRef(null)

  const [selectedRouteId, setSelectedRouteId] = useState('')
  const [selectedDate, setSelectedDate] = useState('')

  const [bookingTarget, setBookingTarget] = useState(null)
  const [waitlistTarget, setWaitlistTarget] = useState(null)
  const [groupRequestOpen, setGroupRequestOpen] = useState(false)
  const [mediaLightbox, setMediaLightbox] = useState(null) // { photos, videoUrl, initialTab, title, subtitle }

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

  const fetchData = useCallback(
    async ({ silent = false, notify = false } = {}) => {
      if (!silent) setLoading(true)
      else setRefreshing(true)
      setError('')

      try {
        const [routesRes, busesRes, statsRes, configRes] = await Promise.all([
          supabase
            .from('shuttle_routes')
            .select('*')
            .eq('is_active', true)
            .order('sort_order', { ascending: true }),
          supabase
            .from('shuttle_buses')
            .select('*')
            .in('status', ['open', 'confirmed', 'full'])
            .order('travel_date', { ascending: true })
            .order('departure_time', { ascending: true })
            .order('bus_number', { ascending: true }),
          supabase.rpc('get_live_bus_stats'),
          supabase.from('shuttle_config').select('*').eq('id', 1).maybeSingle(),
        ])

        if (routesRes.error) throw routesRes.error
        if (busesRes.error) throw busesRes.error

        const nextRoutes = routesRes.data || []
        const nextBuses = busesRes.data || []
        const nextStats = {}
        if (!statsRes.error && Array.isArray(statsRes.data)) {
          for (const row of statsRes.data) {
            nextStats[row.bus_id] = row
          }
        }

        setRoutes(nextRoutes)
        setBuses(nextBuses)
        setStatsMap(nextStats)
        if (!configRes.error && configRes.data) {
          setConfig(configRes.data)
        }
        if (notify) {
          showToast('Live seat counts updated')
        }
      } catch (err) {
        setError(err?.message || 'Could not load shuttles. Please refresh.')
        setErrorKey((prev) => prev + 1)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [showToast]
  )

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Subscribe to realtime updates so seat-dot counts stay live
  useEffect(() => {
    const channel = supabase
      .channel('bphc-live-shuttles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_buses' }, () => {
        fetchData({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_bookings' }, () => {
        fetchData({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_waitlist' }, () => {
        fetchData({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_config' }, () => {
        fetchData({ silent: true })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchData])

  // Order routes deterministically: RGIA Airport first, Secunderabad Jn second
  const orderedRoutes = useMemo(() => {
    return [...routes].sort((a, b) => {
      const aAir = isAirportRoute(a) ? 0 : isStationsRoute(a) ? 1 : 2
      const bAir = isAirportRoute(b) ? 0 : isStationsRoute(b) ? 1 : 2
      if (aAir !== bAir) return aAir - bAir
      return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0)
    })
  }, [routes])

  const effectiveRouteId = useMemo(() => {
    if (selectedRouteId && orderedRoutes.some((r) => r.id === selectedRouteId)) {
      return selectedRouteId
    }
    const airport = orderedRoutes.find((r) => r.id === 'airport' || isAirportRoute(r))
    return airport?.id || orderedRoutes[0]?.id || ''
  }, [selectedRouteId, orderedRoutes])

  const activeRouteRaw = useMemo(
    () => orderedRoutes.find((r) => r.id === effectiveRouteId) || orderedRoutes[0] || null,
    [orderedRoutes, effectiveRouteId]
  )

  const activeRoute = useMemo(
    () => normalizeRouteDisplay(activeRouteRaw, effectiveRouteId),
    [activeRouteRaw, effectiveRouteId]
  )

  const routeBuses = useMemo(() => {
    if (!effectiveRouteId) return buses
    return buses.filter((b) => b.route_id === effectiveRouteId)
  }, [buses, effectiveRouteId])

  // Build date tabs dynamically from buses on the active route (fallback all buses -> Dec 16–17)
  const availableDates = useMemo(() => {
    const source = routeBuses.length > 0 ? routeBuses : buses
    const unique = Array.from(
      new Set(source.map((b) => b.travel_date).filter(Boolean))
    ).sort()
    return unique.length > 0 ? unique : FALLBACK_DATES
  }, [routeBuses, buses])

  const activeDate = useMemo(() => {
    if (selectedDate && availableDates.includes(selectedDate)) return selectedDate
    return availableDates[0] || FALLBACK_DATES[0]
  }, [selectedDate, availableDates])

  // Resume pending booking/waitlist/group-request modal right after Google OAuth redirect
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

  const minGroupSize = Math.max(1, Number(config?.min_group_size) || 12)
  const showTotalBooked = config?.show_live_seat_count === true

  const totalBooked = useMemo(() => {
    if (!buses.length) {
      return Object.values(statsMap).reduce(
        (sum, row) => sum + Number(row?.booked_count || 0),
        0
      )
    }
    return buses.reduce((sum, b) => sum + Number(statsMap[b.id]?.booked_count || 0), 0)
  }, [buses, statsMap])

  const visibleBuses = useMemo(() => {
    return routeBuses
      .filter((b) => !activeDate || b.travel_date === activeDate)
      .sort((a, b) => {
        const ta = parseTimeToMinutes(a.departure_time) ?? 0
        const tb = parseTimeToMinutes(b.departure_time) ?? 0
        if (ta !== tb) return ta - tb
        return Number(a.bus_number || 1) - Number(b.bus_number || 1)
      })
  }, [routeBuses, activeDate])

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

  return (
    <div className="min-h-svh overflow-x-clip bg-[#F6F5F0] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#141413] dark:focus:bg-[#F4F2EC] focus:text-white dark:focus:text-[#141413] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-semibold focus:shadow-lg"
      >
        Skip to shuttles
      </a>

      <SplashIntro
        splashMode={config?.splash_mode}
        totalBooked={totalBooked}
        dataReady={!loading}
      />
      <TopBar totalBooked={totalBooked} showTotalBooked={showTotalBooked} />

      <main
        id="main-content"
        className="flex-1 max-w-xl w-full mx-auto px-4 pt-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))]"
      >
        <h1 className="sr-only">
          BPHC Shuttle — BITS Pilani Hyderabad Campus Winter Break Shuttles
        </h1>

        {/* Route Switcher Tabs (RGIA Airport · Secunderabad Jn) */}
        {orderedRoutes.length > 1 && (
          <div
            role="tablist"
            aria-label="Shuttle routes"
            className="bg-[#ECEAE3] dark:bg-[#171716] dark:border dark:border-[#2A2926] p-1 rounded-full flex items-center gap-1"
          >
            {orderedRoutes.map((route) => {
              const active = route.id === effectiveRouteId
              const displayRoute = normalizeRouteDisplay(route)
              const count = buses.filter((b) => b.route_id === route.id).length
              return (
                <button
                  key={route.id}
                  id={`route-tab-${route.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedRouteId(route.id)}
                  className={`flex-auto sm:flex-1 min-w-0 inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full py-2.5 px-2 sm:px-3 text-[12px] sm:text-[13.5px] font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-1 cursor-pointer ${
                    active
                      ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] shadow-[0_1px_3px_rgba(20,20,19,0.2)]'
                      : 'text-[#5C5A52] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                  }`}
                >
                  {displayRoute.isStations ? (
                    <TrainFront className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
                  ) : (
                    <Plane className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
                  )}
                  <span className="truncate">{displayRoute.name}</span>
                  {count > 0 && (
                    <span
                      className={`font-mono-tabular text-[10.5px] sm:text-[11px] font-semibold shrink-0 ${
                        active
                          ? 'text-white/80 dark:text-[#141413]/75'
                          : 'text-[#5C5A52] dark:text-[#A39F96]'
                      }`}
                    >
                      ({count})
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* Active Route Subtitle + Live Refresh */}
        <div className="mt-3 flex items-center justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <p className="text-[12.5px] text-[#5C5A52] dark:text-[#A39F96] truncate">
              <span className="font-mono-tabular font-bold text-[#141413] dark:text-[#F4F2EC]">
                BITS Main Gate → {activeRoute.name}
              </span>
              {activeRoute.subtitle ? ` · ${activeRoute.subtitle}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchData({ silent: true, notify: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 -mr-1.5 text-[11.5px] font-medium text-[#5C5A52] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC] whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer disabled:opacity-60"
            aria-label="Refresh live seat availability"
          >
            <RefreshCw
              className={`w-3 h-3 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Updating…' : 'Live'}</span>
          </button>
        </div>

        {/* Date Pill Filter (Dec 16 / Dec 17) */}
        <div
          className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="tablist"
          aria-label="Departure dates"
        >
          {availableDates.map((isoDate) => {
            const active = isoDate === activeDate
            const slotCount = routeBuses.filter((b) => b.travel_date === isoDate).length
            return (
              <button
                key={isoDate}
                id={`date-pill-${isoDate}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDate(isoDate)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] whitespace-nowrap transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#171716] border-[1.5px] border-[#0F6E4A] dark:border-[#10B981] text-[#141413] dark:text-[#F4F2EC] font-bold shadow-[0_1px_2px_rgba(15,110,74,0.08)]'
                    : 'bg-[#FAF9F5] dark:bg-[#171716] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#A39F96] font-medium hover:border-[#CBC8BC] dark:hover:border-[#3D3C38] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] shrink-0"
                  />
                )}
                <span>{formatDateWithDay(isoDate)}</span>
                {slotCount > 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#5C5A52] dark:text-[#A39F96]">
                    ({slotCount})
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Error banner */}
        {error && (
          <div
            key={errorKey}
            role="alert"
            aria-live="polite"
            className="error-shake mt-4 rounded-2xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 p-4 text-[13.5px] text-[#B91C1C] dark:text-[#FCA5A5] flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fetchData()}
              className="shrink-0 whitespace-nowrap font-semibold underline rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C] dark:focus-visible:ring-[#FCA5A5] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Bus List */}
        <section
          className="mt-4 space-y-4"
          aria-label={`Available ${activeRoute.name} shuttles`}
          aria-busy={loading}
        >
          {loading ? (
            <>
              <span className="sr-only">Loading available shuttles…</span>
              {[1, 2].map((n) => (
                <div
                  key={n}
                  aria-hidden="true"
                  className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] overflow-hidden"
                >
                  <div className="p-4 sm:p-5 pb-3.5 space-y-3.5">
                    <div className="flex justify-between items-center gap-3">
                      <div className="h-6 w-24 rounded-md skeleton-shimmer" />
                      <div className="h-5 w-16 rounded-full skeleton-shimmer" />
                      <div className="h-6 w-24 rounded-md skeleton-shimmer" />
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <div className="h-4 w-48 rounded skeleton-shimmer" />
                      <div className="h-5 w-20 rounded-md skeleton-shimmer" />
                    </div>
                    <div className="h-[168px] sm:h-[188px] w-full rounded-2xl skeleton-shimmer" />
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-3.5 w-20 rounded-full skeleton-shimmer" />
                      <div className="h-5 w-24 rounded-full skeleton-shimmer" />
                    </div>
                  </div>
                  <div className="ticket-divider">
                    <div className="ticket-divider-line" />
                  </div>
                  <div className="px-4 sm:px-5 pt-2.5 pb-4 flex justify-between items-center">
                    <div className="space-y-1.5">
                      <div className="h-6 w-16 rounded skeleton-shimmer" />
                      <div className="h-3 w-12 rounded skeleton-shimmer" />
                    </div>
                    <div className="h-11 w-32 rounded-xl skeleton-shimmer" />
                  </div>
                </div>
              ))}
            </>
          ) : visibleBuses.length > 0 ? (
            visibleBuses.map((bus) => (
              <BusCard
                key={bus.id}
                bus={bus}
                route={activeRouteRaw || activeRoute}
                stats={statsMap[bus.id]}
                onBook={handleBookClick}
                onWaitlist={handleWaitlistClick}
                onOpenMedia={(media) => setMediaLightbox(media)}
              />
            ))
          ) : (
            <div className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] p-7 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#A39F96] mx-auto flex items-center justify-center">
                {buses.length === 0 ? (
                  <Bus className="w-6 h-6" aria-hidden="true" />
                ) : (
                  <Calendar className="w-6 h-6" aria-hidden="true" />
                )}
              </div>
              <h2 className="mt-3.5 text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC] [text-wrap:pretty]">
                No {activeRoute.name} shuttles scheduled for {formatDateShort(activeDate)}
              </h2>
              <p className="mt-1.5 text-[13.5px] text-[#5C5A52] dark:text-[#A39F96] max-w-sm mx-auto leading-relaxed [text-wrap:pretty]">
                {buses.length === 0
                  ? 'Winter Break shuttle slots will appear here as soon as organizers publish them.'
                  : 'Try picking another departure date or switching to the other route tab above.'}
              </p>

              {isAdmin && (
                <Link
                  to="/admin"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] text-[13px] font-semibold whitespace-nowrap px-4 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2"
                >
                  <Shield
                    className="w-3.5 h-3.5 text-[#34D399] dark:text-[#0F6E4A] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Open Admin Portal to Add Buses</span>
                </Link>
              )}
            </div>
          )}
        </section>

        {/* Editorial Group Charter Card (Below all buses) */}
        <section
          aria-label="Group charter request"
          className="mt-5 bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] overflow-hidden"
        >
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981]"
                />
                <span className="font-mono-tabular text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0F6E4A] dark:text-[#10B981]">
                  GROUP CHARTER
                </span>
              </div>

              <h2 className="text-[18px] sm:text-[19px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-snug [text-wrap:pretty]">
                Travelling in a group of {minGroupSize}+?
              </h2>

              <p className="text-[13px] text-[#5C5A52] dark:text-[#A39F96] leading-relaxed [text-wrap:pretty]">
                Request a dedicated AC shuttle to RGIA Airport or Secunderabad Jn for your exact departure time.
              </p>
            </div>

            <button
              id="btn-request-group-bus"
              type="button"
              onClick={handleGroupRequestClick}
              className="shrink-0 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[13.5px] whitespace-nowrap px-4 py-3 shadow-[0_1px_2px_rgba(20,20,19,0.12)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#171716] cursor-pointer"
            >
              <Users
                className="w-4 h-4 text-[#34D399] dark:text-[#0F6E4A] shrink-0"
                aria-hidden="true"
              />
              <span>Request Group Bus</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Minimal Public Compliance Footer */}
        <footer className="mt-8 pt-5 border-t border-[#E4E2DA] dark:border-[#2A2926]">
          <nav
            aria-label="Legal and contact links"
            className="flex items-center justify-center flex-wrap gap-x-2.5 gap-y-1.5 text-[12px] text-[#5C5A52] dark:text-[#A39F96]"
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
      </main>

      {/* Live Status Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="toast-enter fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-40 pointer-events-none"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] px-3.5 py-2 text-[12.5px] font-semibold whitespace-nowrap shadow-[0_8px_24px_rgba(20,20,19,0.22)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
            <Check
              className="w-3.5 h-3.5 text-[#34D399] dark:text-[#0F6E4A] shrink-0"
              aria-hidden="true"
            />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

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
          defaultDate={activeDate}
          defaultDestination={activeRoute.isStations ? 'Secunderabad Jn' : 'RGIA Airport'}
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
