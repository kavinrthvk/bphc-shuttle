import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Clock,
  Copy,
  Download,
  FileText,
  Phone,
  RefreshCw,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  copyToClipboard,
  downloadCsv,
  formatBusLabel,
  formatDateShort,
  formatDateWithDay,
  formatFare,
  formatTicketDate,
  formatTime12h,
  getRoutePillMeta,
  normalizeRouteDisplay,
  padTwo,
  parseTimeToMinutes,
} from '../../lib/format'

function getRouteShortPill(route, routeId) {
  return getRoutePillMeta(route, routeId)
}

function getStudentDedupeKey(row, fallbackIdx = 0) {
  const email = String(row?.student_email || '').trim().toLowerCase()
  if (email) return `e:${email}`
  const bits = String(row?.bits_id || '').trim().toUpperCase()
  if (bits) return `b:${bits}`
  const phone = String(row?.phone || '').replace(/\D/g, '')
  if (phone) return `p:${phone}`
  return `id:${row?.id || fallbackIdx}`
}

export default function LiveBoardTab({
  adminRole = 'owner',
  buses = [],
  routes = [],
  bookings = [],
  waitlist = [],
  statsMap = {},
  refreshing = false,
  onRefresh,
  onJumpToPending,
  onJumpToVerifyBus,
  onToast,
}) {
  const isGate = adminRole === 'gate'
  const canVerify = adminRole === 'owner' || adminRole === 'ops'

  const [dateFilter, setDateFilter] = useState('all')
  const [manifestBusId, setManifestBusId] = useState('')
  const [togglingLiveId, setTogglingLiveId] = useState('')
  const [optimisticLiveMap, setOptimisticLiveMap] = useState({})

  const getBusLiveCountShown = (bus) =>
    Object.prototype.hasOwnProperty.call(optimisticLiveMap, bus.id)
      ? optimisticLiveMap[bus.id]
      : bus.show_live_count === true

  const handleToggleLiveCount = async (bus) => {
    if (!canVerify || togglingLiveId) return
    const current = getBusLiveCountShown(bus)
    const nextValue = !current
    const label = formatBusLabel(bus)
    setTogglingLiveId(bus.id)
    setOptimisticLiveMap((prev) => ({ ...prev, [bus.id]: nextValue }))
    try {
      const { error } = await supabase
        .from('shuttle_buses')
        .update({ show_live_count: nextValue })
        .eq('id', bus.id)
      if (error) throw error
      onToast?.(
        nextValue
          ? `${label}: Live seat count shown on /`
          : `${label}: Live seat count hidden on /`
      )
      await onRefresh?.()
    } catch (err) {
      onToast?.(err?.message || `Failed to update live count for ${label}`, 'error')
    } finally {
      setOptimisticLiveMap((prev) => {
        const next = { ...prev }
        delete next[bus.id]
        return next
      })
      setTogglingLiveId('')
    }
  }

  const routeMap = useMemo(() => {
    const map = {}
    for (const r of routes) map[r.id] = r
    return map
  }, [routes])

  // Active buses (exclude cancelled from operational live board)
  const activeBuses = useMemo(
    () => buses.filter((b) => String(b.status || '').toLowerCase() !== 'cancelled'),
    [buses]
  )

  const availableDates = useMemo(() => {
    return Array.from(new Set(activeBuses.map((b) => b.travel_date).filter(Boolean))).sort()
  }, [activeBuses])

  const effectiveDateFilter =
    dateFilter === 'all' || availableDates.includes(dateFilter) ? dateFilter : 'all'

  const visibleBuses = useMemo(() => {
    return activeBuses.filter(
      (b) => effectiveDateFilter === 'all' || b.travel_date === effectiveDateFilter
    )
  }, [activeBuses, effectiveDateFilter])

  const visibleBusIdSet = useMemo(() => new Set(visibleBuses.map((b) => b.id)), [visibleBuses])

  // Aggregate per-bus stats in one linear pass
  const busMetricsMap = useMemo(() => {
    const map = {}
    const wlSeenPerBus = {}

    const ensure = (busId) => {
      if (!map[busId]) {
        map[busId] = {
          verified: 0,
          pending: 0,
          boarded: 0,
          waitlistCount: 0,
          verifiedBookings: [],
        }
        wlSeenPerBus[busId] = new Set()
      }
      return map[busId]
    }

    for (const bus of activeBuses) {
      ensure(bus.id)
    }

    waitlist.forEach((wl, idx) => {
      if (!wl?.bus_id) return
      const entry = ensure(wl.bus_id)
      const key = getStudentDedupeKey(wl, `wl-${idx}`)
      if (!wlSeenPerBus[wl.bus_id].has(key)) {
        wlSeenPerBus[wl.bus_id].add(key)
        entry.waitlistCount += 1
      }
    })

    bookings.forEach((bk, idx) => {
      if (!bk?.bus_id) return
      const entry = ensure(bk.bus_id)
      const st = String(bk.status || 'pending').toLowerCase()
      if (st === 'verified' || st === 'confirmed') {
        entry.verified += 1
        if (bk.boarded) entry.boarded += 1
        entry.verifiedBookings.push(bk)
      } else if (st === 'pending') {
        entry.pending += 1
      } else if (st === 'waitlisted') {
        const key = getStudentDedupeKey(bk, `bk-${idx}`)
        if (!wlSeenPerBus[bk.bus_id].has(key)) {
          wlSeenPerBus[bk.bus_id].add(key)
          entry.waitlistCount += 1
        }
      }
    })

    // For gate role (where shuttle_waitlist rows aren't directly fetched), use aggregate statsMap waitlist_count floor
    for (const bus of activeBuses) {
      const entry = ensure(bus.id)
      const aggWl = Number(statsMap?.[bus.id]?.waitlist_count || 0)
      if (aggWl > entry.waitlistCount) {
        entry.waitlistCount = aggWl
      }
      entry.verifiedBookings.sort((a, b) => {
        const seatDiff = Number(a.seat_number || 999) - Number(b.seat_number || 999)
        if (seatDiff !== 0) return seatDiff
        return String(a.name || '').localeCompare(String(b.name || ''))
      })
    }

    return map
  }, [activeBuses, bookings, waitlist, statsMap])

  // Top KPI totals scoped to current date filter (all active buses by default)
  const kpis = useMemo(() => {
    let verifiedTotal = 0
    let totalCapacity = 0
    let pendingTotal = 0
    let waitlistTotal = 0
    let collectedTotal = 0
    let collectedUpiBank = 0
    let collectedCash = 0

    const busById = {}
    for (const bus of visibleBuses) {
      busById[bus.id] = bus
      totalCapacity += Number(bus.capacity || 0)
      const m = busMetricsMap[bus.id]
      if (m) {
        verifiedTotal += m.verified
        pendingTotal += m.pending
        waitlistTotal += m.waitlistCount
      }
    }

    if (!isGate) {
      for (const bk of bookings) {
        if (!visibleBusIdSet.has(bk.bus_id)) continue
        const st = String(bk.status || '').toLowerCase()
        if (st !== 'verified' && st !== 'confirmed') continue
        const amount = Number(bk.fare_paid ?? busById[bk.bus_id]?.fare ?? 0)
        collectedTotal += amount
        if (String(bk.payment_method || '').trim().toLowerCase() === 'cash') {
          collectedCash += amount
        } else {
          collectedUpiBank += amount
        }
      }
    }

    return {
      verifiedTotal,
      totalCapacity,
      pendingTotal,
      waitlistTotal,
      collectedTotal,
      collectedUpiBank,
      collectedCash,
    }
  }, [visibleBuses, visibleBusIdSet, busMetricsMap, bookings, isGate])

  // Group visible buses by travel_date, sorted chronologically by departure_time
  const dateGroups = useMemo(() => {
    const map = new Map()
    for (const bus of visibleBuses) {
      const dateKey = bus.travel_date || 'TBA'
      if (!map.has(dateKey)) map.set(dateKey, [])
      map.get(dateKey).push(bus)
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => String(a).localeCompare(String(b)))
      .map(([dateKey, list]) => {
        const sorted = [...list].sort((a, b) => {
          const aMins = parseTimeToMinutes(a.departure_time) ?? 9999
          const bMins = parseTimeToMinutes(b.departure_time) ?? 9999
          if (aMins !== bMins) return aMins - bMins
          return (Number(a.bus_number) || 0) - (Number(b.bus_number) || 0)
        })
        let dayVerified = 0
        let dayCapacity = 0
        let dayPending = 0
        for (const b of sorted) {
          dayCapacity += Number(b.capacity || 0)
          const m = busMetricsMap[b.id]
          if (m) {
            dayVerified += m.verified
            dayPending += m.pending
          }
        }
        return {
          dateKey,
          label: dateKey === 'TBA' ? 'SCHEDULED' : formatTicketDate(dateKey),
          buses: sorted,
          dayVerified,
          dayCapacity,
          dayPending,
        }
      })
  }, [visibleBuses, busMetricsMap])

  const manifestBus = useMemo(
    () => buses.find((b) => b.id === manifestBusId) || null,
    [buses, manifestBusId]
  )
  const manifestMetrics = manifestBus ? busMetricsMap[manifestBus.id] : null
  const manifestPassengers = manifestMetrics?.verifiedBookings || []

  const handleCopyManifest = async (bus, passengers) => {
    if (!bus) return
    const route = normalizeRouteDisplay(routeMap[bus.route_id], bus.route_id)
    const label = formatBusLabel(bus)
    const boarding = bus.boarding_point || 'BITS Main Gate'
    const header = [
      `*BPHC Shuttle — ${label}*`,
      `${boarding} → ${route.name} · ${formatDateWithDay(bus.travel_date)} · ${formatTime12h(bus.departure_time)}`,
      `Verified: ${passengers.length}/${bus.capacity || '?'} · Boarded: ${passengers.filter((p) => p.boarded).length}/${passengers.length}`,
      bus.driver_name || bus.driver_phone || bus.bus_plate
        ? `Driver: ${[bus.driver_name, bus.driver_phone, bus.bus_plate].filter(Boolean).join(' · ')}`
        : '',
      '',
    ].filter((line) => line !== undefined && line !== '')

    const rows =
      passengers.length === 0
        ? ['No verified passengers yet.']
        : passengers.map(
            (p, idx) =>
              `${idx + 1}. ${p.name} (${p.bits_id || '—'}) — ${route.isStations ? 'Secunderabad Jn' : p.drop_stop || route.name} · ${p.phone || '—'}${p.boarded ? ' [Boarded ✓]' : ''}`
          )

    const ok = await copyToClipboard([...header, '', ...rows].join('\n'))
    if (ok && onToast) {
      onToast(`Copied ${label} manifest (${passengers.length} verified)`)
    }
  }

  const handleDownloadCsv = (bus, passengers) => {
    if (!bus) return
    const safeLabel = formatBusLabel(bus)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    downloadCsv(
      `${safeLabel || 'bus'}-${bus.travel_date || 'manifest'}.csv`,
      ['#', 'Seat', 'Name', 'BITS ID', 'Phone', 'Drop Stop', 'Luggage', 'Pass Code', 'Boarded'],
      passengers.map((p, idx) => [
        idx + 1,
        padTwo(p.seat_number),
        p.name || '',
        p.bits_id || '',
        p.phone || '',
        p.drop_stop || '',
        p.luggage || '',
        p.pass_code || '',
        p.boarded ? 'Yes' : 'No',
      ])
    )
    if (onToast) {
      onToast(`Downloaded ${formatBusLabel(bus)} CSV`)
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Compact Header Controls + Single-Row KPI Bar */}
      <div className="flex flex-col xl:flex-row xl:items-stretch gap-2.5">
        {/* 4 KPI Stats (3 for gate role — hides Verified Collection) */}
        <div
          className={`flex-1 grid gap-2.5 ${
            isGate ? 'grid-cols-3' : 'grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {/* KPI 1: Verified Seats */}
          <div className="bg-white dark:bg-[#171716] rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
              Verified Seats
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-[20px] sm:text-[22px] font-bold text-[#0F6E4A] dark:text-[#10B981] leading-none">
                {kpis.verifiedTotal}
              </span>
              <span className="font-mono-tabular text-[13px] font-semibold text-[#78756C] dark:text-[#9C9990]">
                / {kpis.totalCapacity}
              </span>
            </div>
          </div>

          {/* KPI 2: Pending Approvals (clickable for owner/ops -> Bookings filtered to Pending) */}
          {canVerify ? (
            <button
              id="live-kpi-pending"
              type="button"
              onClick={onJumpToPending}
              className={`text-left rounded-xl border px-3.5 py-2.5 flex flex-col justify-between transition cursor-pointer ${
                kpis.pendingTotal > 0
                  ? 'bg-[#FEF3E2]/70 dark:bg-[#F59E0B]/12 border-[#F5C26B] dark:border-[#F59E0B]/45 hover:bg-[#FEF3E2] dark:hover:bg-[#F59E0B]/18'
                  : 'bg-white dark:bg-[#171716] border-[#E4E2DA] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC]'
              }`}
              title="Open Bookings filtered to Pending"
            >
              <span className="flex items-center justify-between gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#92400E] dark:text-[#FBBF24]">
                <span>Pending Approvals</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`font-mono-tabular text-[20px] sm:text-[22px] font-bold leading-none ${
                    kpis.pendingTotal > 0
                      ? 'text-[#B45309] dark:text-[#F59E0B]'
                      : 'text-[#141413] dark:text-[#F4F2EC]'
                  }`}
                >
                  {kpis.pendingTotal}
                </span>
                {kpis.pendingTotal > 0 && (
                  <span className="w-2 h-2 rounded-full bg-[#D97706] dark:bg-[#F59E0B] animate-pulse" />
                )}
              </div>
            </button>
          ) : (
            <div
              className={`rounded-xl border px-3.5 py-2.5 flex flex-col justify-between ${
                kpis.pendingTotal > 0
                  ? 'bg-[#FEF3E2]/55 dark:bg-[#F59E0B]/10 border-[#F5C26B] dark:border-[#F59E0B]/40'
                  : 'bg-white dark:bg-[#171716] border-[#E4E2DA] dark:border-[#2A2926]'
              }`}
            >
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
                Pending Approvals
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`font-mono-tabular text-[20px] sm:text-[22px] font-bold leading-none ${
                    kpis.pendingTotal > 0
                      ? 'text-[#B45309] dark:text-[#F59E0B]'
                      : 'text-[#141413] dark:text-[#F4F2EC]'
                  }`}
                >
                  {kpis.pendingTotal}
                </span>
              </div>
            </div>
          )}

          {/* KPI 3: Waitlisted */}
          <div className="bg-white dark:bg-[#171716] rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] px-3.5 py-2.5 flex flex-col justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
              Waitlisted
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-[20px] sm:text-[22px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-none">
                {kpis.waitlistTotal}
              </span>
              <span className="text-[11px] text-[#78756C] dark:text-[#9C9990]">students</span>
            </div>
          </div>

          {/* KPI 4: Verified Collection (Hidden for gate role) */}
          {!isGate && (
            <div className="bg-white dark:bg-[#171716] rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] px-3.5 py-2.5 flex flex-col justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#78756C] dark:text-[#9C9990]">
                Verified Collection
              </span>
              <div className="mt-1">
                <p className="font-mono-tabular text-[19px] sm:text-[21px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-none">
                  {formatFare(kpis.collectedTotal)}
                </p>
                <p className="font-mono-tabular text-[10.5px] text-[#78756C] dark:text-[#9C9990] mt-1 truncate">
                  UPI/Bank {formatFare(kpis.collectedUpiBank)} · Cash{' '}
                  {formatFare(kpis.collectedCash)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Far-Right Controls: Date Filter + LIVE Badge + Manual Refresh */}
        <div className="bg-white dark:bg-[#171716] rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] px-3 py-2.5 flex flex-wrap xl:flex-col items-center xl:items-end justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-bold tracking-[0.08em] text-[#0F6E4A] dark:text-[#10B981]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] animate-pulse" />
              <span>LIVE</span>
            </span>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E2DA] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] px-2.5 py-1 text-[11.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] transition cursor-pointer disabled:opacity-60"
              title="Refresh live board now"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* Date Filter Pills (All · Dec 16 · Dec 17) */}
          <div
            role="group"
            aria-label="Filter fleet by travel date"
            className="inline-flex items-center gap-1 bg-[#F6F5F0] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-0.5 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setDateFilter('all')}
              className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition cursor-pointer ${
                effectiveDateFilter === 'all'
                  ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                  : 'text-[#5C5A52] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
              }`}
            >
              All
            </button>
            {availableDates.map((isoDate) => (
              <button
                key={isoDate}
                type="button"
                onClick={() => setDateFilter(isoDate)}
                className={`rounded-md px-2.5 py-1 font-mono-tabular text-[11.5px] font-semibold transition cursor-pointer ${
                  effectiveDateFilter === isoDate
                    ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                    : 'text-[#5C5A52] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                }`}
              >
                {formatDateShort(isoDate)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dense Multi-Column Fleet Grid Grouped by Date */}
      {dateGroups.length === 0 ? (
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-8 text-center text-[13.5px] text-[#6B6860] dark:text-[#9C9990]">
          No active buses found for this filter.
        </div>
      ) : (
        <div className="space-y-3.5">
          {dateGroups.map((group) => (
            <section key={group.dateKey} className="space-y-2">
              {/* Subtle Date Section Divider */}
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.14em] text-[#5C5A52] dark:text-[#B8B5AC]">
                    {group.label}
                  </span>
                  <span className="font-mono-tabular text-[10.5px] text-[#8A877E] dark:text-[#7E7B73]">
                    {group.buses.length} {group.buses.length === 1 ? 'bus' : 'buses'}
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#78756C] dark:text-[#9C9990]">
                  <strong className="text-[#0F6E4A] dark:text-[#10B981]">
                    {group.dayVerified}
                  </strong>
                  /{group.dayCapacity} ver
                  {group.dayPending > 0 && (
                    <span className="text-[#B45309] dark:text-[#F59E0B]">
                      {' '}
                      · {group.dayPending} pend
                    </span>
                  )}
                </span>
              </div>

              {/* 1 / 2 / 3 / 4 Column Responsive Fleet Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {group.buses.map((bus) => {
                  const route = routeMap[bus.route_id]
                  const pill = getRouteShortPill(route, bus.route_id)
                  const metrics = busMetricsMap[bus.id] || {
                    verified: 0,
                    pending: 0,
                    boarded: 0,
                    waitlistCount: 0,
                  }

                  const capacity = Math.max(1, Number(bus.capacity || 0))
                  const openSeats = Math.max(0, capacity - metrics.verified - metrics.pending)
                  const verPct = Math.min(100, (metrics.verified / capacity) * 100)
                  const pendPct = Math.min(100 - verPct, (metrics.pending / capacity) * 100)

                  const hasDriver = Boolean(
                    bus.driver_name?.trim() || bus.driver_phone?.trim()
                  )
                  const hasWa = Boolean(bus.whatsapp_group_url?.trim())
                  const isPaused = String(bus.status || '').toLowerCase() === 'paused'
                  const allBoarded =
                    metrics.verified > 0 && metrics.boarded >= metrics.verified
                  const isLiveShown = getBusLiveCountShown(bus)
                  const isTogglingLive = togglingLiveId === bus.id

                  return (
                    <article
                      key={bus.id}
                      className={`bg-white dark:bg-[#171716] rounded-xl border p-3 flex flex-col justify-between gap-2 transition ${
                        metrics.pending > 0 && canVerify
                          ? 'border-[#F5C26B]/85 dark:border-[#F59E0B]/40'
                          : 'border-[#E4E2DA] dark:border-[#2A2926]'
                      } ${isPaused ? 'opacity-65' : ''}`}
                    >
                      <div className="space-y-2">
                        {/* Top line: bus_label + route pill + departure time */}
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h3 className="font-bold text-[13.5px] text-[#141413] dark:text-[#F4F2EC] truncate">
                              {formatBusLabel(bus)}
                            </h3>
                            <span
                              className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono-tabular text-[9.5px] font-bold tracking-wider uppercase leading-none ${pill.className}`}
                            >
                              {pill.label}
                            </span>
                            {isPaused && (
                              <span className="shrink-0 rounded-full bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 text-[#B91C1C] dark:text-[#FCA5A5] font-mono-tabular text-[9px] font-bold uppercase px-1.5 py-0.5 leading-none">
                                Paused
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 font-mono-tabular text-[12px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                            {formatTime12h(bus.departure_time)}
                          </span>
                        </div>

                        {/* Stacked 6px Progress Bar: Emerald (verified) + Amber (pending) + Muted track (open) */}
                        <div
                          className="h-1.5 w-full rounded-full bg-[#ECEAE3] dark:bg-[#262523] overflow-hidden flex"
                          role="img"
                          aria-label={`${metrics.verified} verified, ${metrics.pending} pending, ${openSeats} open out of ${capacity} seats`}
                        >
                          {verPct > 0 && (
                            <div
                              className="h-full bg-[#0F6E4A] dark:bg-[#10B981] transition-all duration-300"
                              style={{ width: `${verPct}%` }}
                            />
                          )}
                          {pendPct > 0 && (
                            <div
                              className="h-full bg-[#D97706] dark:bg-[#F59E0B] transition-all duration-300"
                              style={{ width: `${pendPct}%` }}
                            />
                          )}
                        </div>

                        {/* Seat Breakdown Line (tabular mono) + WL pill */}
                        <div className="flex items-center justify-between gap-1.5 font-mono-tabular text-[11px]">
                          <div className="flex items-center gap-1 min-w-0 truncate">
                            <span className="font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                              {metrics.verified} ver
                            </span>
                            <span className="text-[#C5C2B7] dark:text-[#3D3C38]">·</span>
                            <span
                              className={
                                metrics.pending > 0
                                  ? 'font-semibold text-[#B45309] dark:text-[#F59E0B]'
                                  : 'text-[#78756C] dark:text-[#9C9990]'
                              }
                            >
                              {metrics.pending} pend
                            </span>
                            <span className="text-[#C5C2B7] dark:text-[#3D3C38]">·</span>
                            <span
                              className={
                                openSeats === 0
                                  ? 'font-semibold text-[#141413] dark:text-[#F4F2EC]'
                                  : 'text-[#6B6860] dark:text-[#9C9990]'
                              }
                            >
                              {openSeats} left
                            </span>
                          </div>

                          {metrics.waitlistCount > 0 && (
                            <span className="shrink-0 rounded-full bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5C26B] dark:border-[#F59E0B]/45 text-[#B45309] dark:text-[#F59E0B] px-1.5 py-0.5 text-[10px] font-bold leading-none">
                              +{metrics.waitlistCount} WL
                            </span>
                          )}
                        </div>

                        {/* Travel-day Boarding & Ops Readiness Row */}
                        <div className="pt-1.5 border-t border-[#F1EFE8] dark:border-[#232220] flex items-center justify-between gap-1.5 text-[10.5px]">
                          <span
                            className={`font-mono-tabular font-semibold ${
                              allBoarded
                                ? 'text-[#0F6E4A] dark:text-[#10B981]'
                                : 'text-[#5C5A52] dark:text-[#B8B5AC]'
                            }`}
                          >
                            Boarded: {metrics.boarded}/{metrics.verified}
                          </span>

                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-tabular font-semibold leading-none border ${
                                hasDriver
                                  ? 'bg-[#E8F5EE] dark:bg-[#10B981]/15 border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981]'
                                  : 'bg-[#FAF9F5] dark:bg-[#1E1E1C] border-[#E4E2DA] dark:border-[#2A2926] text-[#8A877E] dark:text-[#7E7B73]'
                              }`}
                            >
                              {hasDriver ? 'Driver ✓' : 'Driver TBA'}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono-tabular font-semibold leading-none border ${
                                hasWa
                                  ? 'bg-[#E8F5EE] dark:bg-[#10B981]/15 border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981]'
                                  : 'bg-[#FAF9F5] dark:bg-[#1E1E1C] border-[#E4E2DA] dark:border-[#2A2926] text-[#8A877E] dark:text-[#7E7B73]'
                              }`}
                            >
                              {hasWa ? 'WA ✓' : 'No WA'}
                            </span>
                          </div>
                        </div>

                        {/* Per-Bus Live Count Visibility Toggle (Owner & Ops only) */}
                        {canVerify && (
                          <div className="pt-1.5 border-t border-[#F1EFE8] dark:border-[#232220] flex items-center justify-between gap-2 text-[10.5px]">
                            <span
                              id={`liveboard-live-count-label-${bus.id}`}
                              className="font-medium text-[#6B6860] dark:text-[#9C9990]"
                            >
                              Live Count
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`font-mono-tabular text-[10px] font-semibold ${
                                  isLiveShown
                                    ? 'text-[#0F6E4A] dark:text-[#10B981]'
                                    : 'text-[#8A877E] dark:text-[#7E7B73]'
                                }`}
                              >
                                {isLiveShown ? 'Shown' : 'Hidden'}
                              </span>
                              <button
                                id={`liveboard-toggle-live-count-${bus.id}`}
                                type="button"
                                role="switch"
                                aria-labelledby={`liveboard-live-count-label-${bus.id}`}
                                aria-checked={isLiveShown}
                                disabled={isTogglingLive}
                                onClick={() => handleToggleLiveCount(bus)}
                                className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                                  isLiveShown
                                    ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981]'
                                    : 'bg-[#DFDDD4] dark:bg-[#2E2D2A] border-[#D0CEC4] dark:border-[#3A3935]'
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white dark:bg-[#0E0E0D] shadow-xs transition-transform ${
                                    isLiveShown ? 'translate-x-3.5' : 'translate-x-0.5'
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Quick Actions Footer */}
                      <div className="pt-1 flex items-center gap-1.5">
                        {canVerify && metrics.pending > 0 && (
                          <button
                            type="button"
                            onClick={() => onJumpToVerifyBus?.(bus.id)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#FEF3E2] dark:bg-[#F59E0B]/18 hover:bg-[#FDE6C4] dark:hover:bg-[#F59E0B]/28 border border-[#D97706] dark:border-[#F59E0B]/60 text-[#92400E] dark:text-[#FBBF24] font-semibold text-[11.5px] py-1.5 px-2 transition cursor-pointer"
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>Verify ({metrics.pending})</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setManifestBusId(bus.id)}
                          className={`${
                            canVerify && metrics.pending > 0 ? 'shrink-0 px-2.5' : 'flex-1 px-2.5'
                          } inline-flex items-center justify-center gap-1 rounded-lg border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] hover:bg-white dark:hover:bg-[#262523] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[11.5px] py-1.5 transition cursor-pointer`}
                        >
                          <FileText className="w-3 h-3 shrink-0 text-[#6B6860] dark:text-[#9C9990]" />
                          <span>Manifest</span>
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Bus Verified Passenger Manifest Modal */}
      {manifestBus && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/65 dark:bg-black/80 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setManifestBusId('')}
          role="dialog"
          aria-modal="true"
          aria-labelledby="manifest-modal-title"
        >
          <div
            className="w-full sm:max-w-2xl max-h-[88dvh] flex flex-col bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3
                    id="manifest-modal-title"
                    className="text-[16.5px] font-bold text-[#141413] dark:text-[#F4F2EC]"
                  >
                    {formatBusLabel(manifestBus)} — Verified Manifest
                  </h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${
                      getRouteShortPill(routeMap[manifestBus.route_id], manifestBus.route_id)
                        .className
                    }`}
                  >
                    {getRouteShortPill(routeMap[manifestBus.route_id], manifestBus.route_id).label}
                  </span>
                </div>
                <p className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                  {formatDateWithDay(manifestBus.travel_date)} ·{' '}
                  {formatTime12h(manifestBus.departure_time)} · {manifestPassengers.length}/
                  {manifestBus.capacity || '?'} verified · Boarded:{' '}
                  {manifestMetrics?.boarded || 0}/{manifestPassengers.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManifestBusId('')}
                className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
                aria-label="Close manifest"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Toolbar: Copy List + Download CSV */}
            <div className="px-5 py-2.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#EFECE4] dark:border-[#2A2926] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="inline-flex items-center gap-1.5 text-[12px] text-[#6B6860] dark:text-[#9C9990]">
                <Users className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981]" />
                <span>
                  {manifestPassengers.length} verified{' '}
                  {manifestPassengers.length === 1 ? 'passenger' : 'passengers'}
                </span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyManifest(manifestBus, manifestPassengers)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#171716] hover:border-[#141413] dark:hover:border-[#F4F2EC] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[12px] px-3 py-1.5 transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy List</span>
                </button>

                {!isGate && (
                  <button
                    type="button"
                    disabled={manifestPassengers.length === 0}
                    onClick={() => handleDownloadCsv(manifestBus, manifestPassengers)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-45 text-white dark:text-[#141413] font-semibold text-[12px] px-3 py-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download CSV</span>
                  </button>
                )}
              </div>
            </div>

            {/* Passenger Table */}
            <div className="overflow-auto flex-1">
              {manifestPassengers.length === 0 ? (
                <div className="p-8 text-center text-[13.5px] text-[#6B6860] dark:text-[#9C9990]">
                  No verified passengers on {formatBusLabel(manifestBus)} yet.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="sticky top-0 bg-[#F6F5F0] dark:bg-[#141413] border-b border-[#E4E2DA] dark:border-[#2A2926] text-[10.5px] uppercase tracking-wider text-[#78756C] dark:text-[#9C9990]">
                    <tr>
                      <th className="py-2.5 pl-5 pr-2 font-semibold">#</th>
                      <th className="py-2.5 px-2.5 font-semibold">Name</th>
                      <th className="py-2.5 px-2.5 font-semibold">BITS ID</th>
                      <th className="py-2.5 px-2.5 font-semibold">Phone</th>
                      <th className="py-2.5 px-2.5 font-semibold">Drop Stop</th>
                      <th className="py-2.5 pl-2.5 pr-5 font-semibold text-right">Boarded</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFE8] dark:divide-[#232220]">
                    {manifestPassengers.map((p, idx) => (
                      <tr
                        key={p.id}
                        className="hover:bg-[#FAF9F5] dark:hover:bg-[#1C1C1A] transition-colors"
                      >
                        <td className="py-2.5 pl-5 pr-2 font-mono-tabular text-[#78756C] dark:text-[#9C9990]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-2.5 font-semibold text-[#141413] dark:text-[#F4F2EC] whitespace-nowrap">
                          {p.name}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono-tabular text-[#5C5A52] dark:text-[#B8B5AC] whitespace-nowrap">
                          {p.bits_id || '—'}
                        </td>
                        <td className="py-2.5 px-2.5 font-mono-tabular whitespace-nowrap">
                          {p.phone ? (
                            <a
                              href={`tel:${p.phone}`}
                              className="inline-flex items-center gap-1 text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                            >
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{p.phone}</span>
                            </a>
                          ) : (
                            <span className="text-[#8A877E] dark:text-[#7E7B73]">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-[#5C5A52] dark:text-[#B8B5AC]">
                          {p.drop_stop || '—'}
                        </td>
                        <td className="py-2.5 pl-2.5 pr-5 text-right whitespace-nowrap">
                          {p.boarded ? (
                            <span className="inline-flex items-center justify-center rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] font-mono-tabular text-[11px] font-bold px-2.5 py-0.5">
                              ✓
                            </span>
                          ) : (
                            <span className="font-mono-tabular text-[#9A978E] dark:text-[#6E6B64]">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
