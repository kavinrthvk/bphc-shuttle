import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Bus, Calendar, Plane, RefreshCw, Shield, TrainFront } from 'lucide-react'
import {
  formatDateShort,
  formatDateWithDay,
  normalizeRouteDisplay,
  parseTimeToMinutes,
} from '../lib/format'
import BusCard from './BusCard'
import { EASE_EDITORIAL, SPRING_SNAPPY } from '../lib/motion'

const FALLBACK_DATES = ['2026-12-16', '2026-12-17']

export default function ShuttleSlotsSection({
  orderedRoutes = [],
  buses = [],
  statsMap = {},
  loading = false,
  refreshing = false,
  error = '',
  errorKey = 0,
  isAdmin = false,
  selectedRouteId = '',
  selectedDate = '',
  onSelectRoute,
  onSelectDate,
  onRefresh,
  onRetry,
  onBook,
  onWaitlist,
  onOpenMedia,
  layoutScope = 'slots',
}) {
  const prefersReduced = useReducedMotion()

  const effectiveRouteId = useMemo(() => {
    if (selectedRouteId && orderedRoutes.some((r) => r.id === selectedRouteId)) {
      return selectedRouteId
    }
    const airport = orderedRoutes.find(
      (r) => r.id === 'airport' || /airport|rgia/i.test(r.name || '')
    )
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

  return (
    <div>
      {/* Animated Route Switcher Tabs (RGIA Airport · Secunderabad Jn) */}
      {orderedRoutes.length > 1 && (
        <div
          role="tablist"
          aria-label="Shuttle routes"
          className="bg-[#EFECE3] dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] p-1 rounded-full flex items-center gap-1"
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
                onClick={() => onSelectRoute?.(route.id)}
                className={`relative flex-auto sm:flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-full py-2.5 px-2.5 sm:px-3.5 text-[12.5px] sm:text-[13.5px] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-1 cursor-pointer ${
                  active
                    ? 'text-white dark:text-[#141413]'
                    : 'text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`${layoutScope}-route-tab`}
                    transition={SPRING_SNAPPY}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-[#141413] dark:bg-[#F4F2EC] shadow-[0_1px_3px_rgba(20,20,19,0.2)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5 min-w-0">
                  {displayRoute.isStations ? (
                    <TrainFront className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
                  ) : (
                    <Plane className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
                  )}
                  <span className="truncate">{displayRoute.name}</span>
                  {count > 0 && (
                    <span
                      className={`font-mono-tabular text-[12px] font-semibold shrink-0 ${
                        active
                          ? 'text-white/80 dark:text-[#141413]/75'
                          : 'text-[#52504A] dark:text-[#A39F96]'
                      }`}
                    >
                      ({count})
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Active Route Subtitle + Live Refresh */}
      <div className="mt-3 flex items-center justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <p className="text-[12.5px] text-[#52504A] dark:text-[#A39F96] truncate">
            <span className="font-mono-tabular font-bold text-[#141413] dark:text-[#F4F2EC]">
              BITS Main Gate → {activeRoute.name}
            </span>
            {activeRoute.subtitle ? ` · ${activeRoute.subtitle}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -mr-2 text-[12px] font-medium text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC] whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer disabled:opacity-60"
          aria-label="Refresh live seat availability"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{refreshing ? 'Updating…' : 'Live'}</span>
        </button>
      </div>

      {/* Animated Date Pill Filter (Dec 16 / Dec 17) */}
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
              onClick={() => onSelectDate?.(isoDate)}
              className={`relative shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] cursor-pointer ${
                active
                  ? 'text-[#141413] dark:text-[#F4F2EC] font-bold'
                  : 'bg-[#F3F0E8] dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] text-[#52504A] dark:text-[#A39F96] font-medium hover:border-[#CBC6B8] dark:hover:border-[#3D3C38] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`${layoutScope}-date-pill`}
                  transition={SPRING_SNAPPY}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-white dark:bg-[#171716] border-[1.5px] border-[#0F6E4A] dark:border-[#10B981] shadow-[0_1px_3px_rgba(15,110,74,0.1)]"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {active && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] shrink-0"
                  />
                )}
                <span>{formatDateWithDay(isoDate)}</span>
                {slotCount > 0 && (
                  <span className="font-mono-tabular text-[12px] font-semibold text-[#52504A] dark:text-[#A39F96]">
                    ({slotCount})
                  </span>
                )}
              </span>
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
            onClick={onRetry}
            className="shrink-0 whitespace-nowrap font-semibold underline rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C] dark:focus-visible:ring-[#FCA5A5] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Bus List with Skeleton -> Card Cross-fade */}
      <div
        className="mt-4"
        aria-label={`Available ${activeRoute.name} shuttles`}
        aria-busy={loading}
      >
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              key="skeleton-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <span className="sr-only">Loading available shuttles…</span>
              {[1, 2].map((n) => (
                <div
                  key={n}
                  aria-hidden="true"
                  className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival overflow-hidden"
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
            </motion.div>
          ) : visibleBuses.length > 0 ? (
            <motion.div
              key={`buses-${effectiveRouteId}-${activeDate}`}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
              className="space-y-4"
            >
              {visibleBuses.map((bus, index) => (
                <motion.div
                  key={bus.id}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.36,
                    delay: Math.min(index * 0.045, 0.22),
                    ease: EASE_EDITORIAL,
                  }}
                >
                  <BusCard
                    bus={bus}
                    route={activeRouteRaw || activeRoute}
                    stats={statsMap[bus.id]}
                    onBook={onBook}
                    onWaitlist={onWaitlist}
                    onOpenMedia={onOpenMedia}
                  />
                </motion.div>
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="empty-state"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
              className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival p-7 text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] text-[#52504A] dark:text-[#A39F96] mx-auto flex items-center justify-center">
                {buses.length === 0 ? (
                  <Bus className="w-6 h-6" aria-hidden="true" />
                ) : (
                  <Calendar className="w-6 h-6" aria-hidden="true" />
                )}
              </div>
              <h3 className="mt-3.5 text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC] [text-wrap:pretty]">
                No {activeRoute.name} shuttles scheduled for {formatDateShort(activeDate)}
              </h3>
              <p className="mt-1.5 text-[13.5px] text-[#52504A] dark:text-[#A39F96] max-w-sm mx-auto leading-relaxed [text-wrap:pretty]">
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
