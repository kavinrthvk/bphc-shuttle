import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CopyPlus,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { supabase, uploadToBusMedia } from '../../lib/supabase'
import {
  BUS_STATUS_OPTIONS,
  DEFAULT_FEATURE_TAGS,
  buildNextBusLabel,
  formatBusLabel,
  formatDateWithDay,
  formatDuration,
  formatFare,
  formatTime12h,
  normalizeRouteDisplay,
  toTimeInputValue,
} from '../../lib/format'
import PersonAvatar from '../PersonAvatar'

const CAPACITY_PRESETS = [13, 17, 22, 30, 45]

export default function BusesTab({
  adminRole = 'ops',
  buses,
  routes,
  config,
  statsMap,
  onBusDuplicated,
  onReload,
  onToast,
}) {
  const [routeFilter, setRouteFilter] = useState('all')
  // null | { mode: 'new' } | { mode: 'edit', bus } | { mode: 'duplicate', sourceBus, nextNum, nextLabel }
  const [editorState, setEditorState] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [togglingLiveId, setTogglingLiveId] = useState('')
  const [bulkLiveAction, setBulkLiveAction] = useState('') // '' | 'show' | 'hide'
  const [optimisticLiveMap, setOptimisticLiveMap] = useState({})
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const routeMap = useMemo(() => {
    const m = {}
    for (const r of routes) m[r.id] = r
    return m
  }, [routes])

  const slotMaxBusMap = useMemo(() => {
    const m = {}
    for (const b of buses) {
      const key = `${b.route_id}|${b.travel_date}|${b.departure_time}`
      const num = Number(b.bus_number) || 1
      m[key] = Math.max(m[key] || 0, num)
    }
    return m
  }, [buses])

  const visibleBuses = useMemo(() => {
    return buses.filter((b) => routeFilter === 'all' || b.route_id === routeFilter)
  }, [buses, routeFilter])

  const getBusLiveCountShown = (bus) =>
    Object.prototype.hasOwnProperty.call(optimisticLiveMap, bus.id)
      ? optimisticLiveMap[bus.id]
      : bus.show_live_count === true

  const liveShownTotal = useMemo(() => {
    return buses.reduce((count, b) => {
      const shown = Object.prototype.hasOwnProperty.call(optimisticLiveMap, b.id)
        ? optimisticLiveMap[b.id]
        : b.show_live_count === true
      return count + (shown ? 1 : 0)
    }, 0)
  }, [buses, optimisticLiveMap])

  const handleToggleLiveCount = async (bus) => {
    if (togglingLiveId || bulkLiveAction) return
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
      onToast(
        nextValue
          ? `${label}: Live seat count shown on /`
          : `${label}: Live seat count hidden on /`
      )
      await onReload()
    } catch (err) {
      onToast(err?.message || `Failed to update live count for ${label}`, 'error')
    } finally {
      setOptimisticLiveMap((prev) => {
        const next = { ...prev }
        delete next[bus.id]
        return next
      })
      setTogglingLiveId('')
    }
  }

  const handleBulkLiveCount = async (nextValue) => {
    if (!buses.length || bulkLiveAction || togglingLiveId) return
    const actionKey = nextValue ? 'show' : 'hide'
    const allIds = buses.map((b) => b.id)
    const nextMap = {}
    for (const id of allIds) nextMap[id] = nextValue

    setBulkLiveAction(actionKey)
    setOptimisticLiveMap(nextMap)
    try {
      const { error } = await supabase
        .from('shuttle_buses')
        .update({ show_live_count: nextValue })
        .in('id', allIds)
      if (error) throw error
      onToast(
        nextValue
          ? `Live seat counts shown on all ${allIds.length} buses`
          : `Live seat counts hidden on all ${allIds.length} buses`
      )
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to bulk update live seat counts', 'error')
    } finally {
      setOptimisticLiveMap({})
      setBulkLiveAction('')
    }
  }

  const handleTogglePause = async (bus) => {
    setBusyId(bus.id)
    try {
      const nextStatus = bus.status === 'paused' ? 'open' : 'paused'
      const { error } = await supabase
        .from('shuttle_buses')
        .update({ status: nextStatus })
        .eq('id', bus.id)
      if (error) throw error
      const label = formatBusLabel(bus)
      onToast(
        nextStatus === 'paused'
          ? `Paused ${label}`
          : `Resumed ${label} (open)`
      )
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to update bus status', 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleOpenDuplicateModal = (bus) => {
    const slotKey = `${bus.route_id}|${bus.travel_date}|${bus.departure_time}`
    const nextNum = (slotMaxBusMap[slotKey] || Number(bus.bus_number) || 1) + 1
    const nextLabel = buildNextBusLabel(bus, nextNum)
    setEditorState({
      mode: 'duplicate',
      sourceBus: bus,
      nextNum,
      nextLabel,
    })
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget || adminRole !== 'owner') return
    setDeleting(true)
    setDeleteError('')
    const label = formatBusLabel(deleteTarget)
    try {
      const { error } = await supabase.rpc('delete_bus_safe', {
        p_bus_id: deleteTarget.id,
      })
      if (error) throw error
      setDeleteTarget(null)
      onToast(`Deleted ${label}`)
      await onReload()
    } catch (err) {
      const msg = err?.message || `Failed to delete ${label}`
      setDeleteError(msg)
      onToast(msg, 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {routes.length > 1 ? (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setRouteFilter('all')}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                routeFilter === 'all'
                  ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                  : 'bg-white dark:bg-[#171716] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#9C9990]'
              }`}
            >
              All Routes ({buses.length})
            </button>
            {routes.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRouteFilter(r.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                  routeFilter === r.id
                    ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                    : 'bg-white dark:bg-[#171716] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#9C9990]'
                }`}
              >
                {normalizeRouteDisplay(r).name}
              </button>
            ))}
          </div>
        ) : (
          <span className="font-mono-tabular text-[12.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990]">
            RGIA Airport ({buses.length} {buses.length === 1 ? 'bus' : 'buses'})
          </span>
        )}

        <button
          type="button"
          onClick={() => setEditorState({ mode: 'new' })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-semibold text-[13px] px-4 py-2 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Bus</span>
        </button>
      </div>

      {/* Quick Bulk Controls for Per-Bus Live Seat Counts */}
      {buses.length > 0 && (
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#141413] dark:text-[#F4F2EC] flex items-center gap-2">
              <span>Home Page Live Seat Counts</span>
              <span className="font-mono-tabular text-[11px] font-semibold rounded-full bg-[#F6F5F0] dark:bg-[#22211F] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#B5B2A8] px-2 py-0.5">
                {liveShownTotal}/{buses.length} showing
              </span>
            </p>
            <p className="text-[11.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              Hidden buses show capacity &amp; &ldquo;Seats Open&rdquo; on{' '}
              <code className="font-mono-tabular">/</code> (exact counts always stay visible in{' '}
              <code className="font-mono-tabular">/admin</code>).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              id="btn-show-all-counts"
              type="button"
              disabled={Boolean(bulkLiveAction) || liveShownTotal === buses.length}
              onClick={() => handleBulkLiveCount(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBE7D7] dark:border-[#10B981]/40 bg-[#E8F5EE] dark:bg-[#10B981]/15 hover:bg-[#D8EFE2] dark:hover:bg-[#10B981]/25 disabled:opacity-45 text-[#0F6E4A] dark:text-[#10B981] font-semibold text-[12px] px-3 py-1.5 transition cursor-pointer"
            >
              {bulkLiveAction === 'show' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>Show All Counts</span>
            </button>

            <button
              id="btn-hide-all-counts"
              type="button"
              disabled={Boolean(bulkLiveAction) || liveShownTotal === 0}
              onClick={() => handleBulkLiveCount(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] disabled:opacity-45 text-[#141413] dark:text-[#F4F2EC] font-semibold text-[12px] px-3 py-1.5 transition cursor-pointer"
            >
              {bulkLiveAction === 'hide' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-[#78756C] dark:text-[#9C9990]" />
              )}
              <span>Hide All Counts</span>
            </button>
          </div>
        </div>
      )}

      {visibleBuses.length === 0 ? (
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-8 text-center space-y-3">
          <p className="text-[14.5px] font-semibold text-[#141413] dark:text-[#F4F2EC]">
            No bus slots created yet
          </p>
          <p className="text-[13px] text-[#6B6860] dark:text-[#9C9990]">
            Add your first Winter Break shuttle slot with fare, capacity, photos, and timing.
          </p>
          <button
            type="button"
            onClick={() => setEditorState({ mode: 'new' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] text-[13px] font-semibold px-4 py-2.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Bus</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleBuses.map((bus) => {
            const routeDisplay = normalizeRouteDisplay(routeMap[bus.route_id], bus.route_id)
            const stats = statsMap[bus.id]
            const booked = Number(stats?.booked_count || 0)
            const waiting = Number(stats?.waitlist_count || 0)
            const photos = Array.isArray(bus.photos) ? bus.photos.filter(Boolean) : []
            const isPaused = bus.status === 'paused'
            const busLabel = formatBusLabel(bus)
            const isLiveShown = getBusLiveCountShown(bus)
            const isTogglingLive = togglingLiveId === bus.id || Boolean(bulkLiveAction)

            return (
              <div
                key={bus.id}
                className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC]">
                        {busLabel} · {bus.boarding_point || 'BITS Main Gate'} → {routeDisplay.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10.5px] font-bold uppercase border ${
                          bus.status === 'confirmed'
                            ? 'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40'
                            : bus.status === 'full'
                              ? 'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45'
                              : bus.status === 'paused' || bus.status === 'cancelled'
                                ? 'bg-[#FDECEC] dark:bg-[#C93B3B]/15 text-[#B91C1C] dark:text-[#FCA5A5] border-[#F2C2C2] dark:border-[#C93B3B]/45'
                                : 'bg-white dark:bg-[#22211F] text-[#141413] dark:text-[#F4F2EC] border-[#DFDDD4] dark:border-[#33322E]'
                        }`}
                      >
                        {bus.status}
                      </span>
                    </div>
                    <p className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                      {formatDateWithDay(bus.travel_date)} · {formatTime12h(bus.departure_time)} →{' '}
                      {formatTime12h(bus.arrival_time)} (
                      {formatDuration(bus.departure_time, bus.arrival_time, bus.duration_label)})
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditorState({ mode: 'edit', bus })}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#171716] hover:border-[#141413] dark:hover:border-[#F4F2EC] px-3 py-1.5 text-[12.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="divide-y divide-[#F1EFE8] dark:divide-[#232220] px-4 text-[13.5px]">
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-[#6B6860] dark:text-[#9C9990]">Fare</span>
                    <span className="font-mono-tabular font-bold text-[#141413] dark:text-[#F4F2EC]">
                      {formatFare(bus.fare)}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-[#6B6860] dark:text-[#9C9990]">
                      Seats Booked / Capacity
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                      {booked} / {bus.capacity}{' '}
                      <span className="text-[#78756C] dark:text-[#9C9990] font-normal">
                        seats
                      </span>
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span
                      id={`bus-live-count-label-${bus.id}`}
                      className="text-[#6B6860] dark:text-[#9C9990]"
                    >
                      Live Count
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono-tabular text-[11px] font-semibold ${
                          isLiveShown
                            ? 'text-[#0F6E4A] dark:text-[#10B981]'
                            : 'text-[#8A877E] dark:text-[#7E7B73]'
                        }`}
                      >
                        {isLiveShown ? 'Shown on /' : 'Hidden on /'}
                      </span>
                      <button
                        id={`bus-toggle-live-count-${bus.id}`}
                        type="button"
                        role="switch"
                        aria-labelledby={`bus-live-count-label-${bus.id}`}
                        aria-checked={isLiveShown}
                        disabled={isTogglingLive}
                        onClick={() => handleToggleLiveCount(bus)}
                        className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                          isLiveShown
                            ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981]'
                            : 'bg-[#DFDDD4] dark:bg-[#2E2D2A] border-[#D0CEC4] dark:border-[#3A3935]'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-[#0E0E0D] shadow-xs transition-transform ${
                            isLiveShown ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-[#6B6860] dark:text-[#9C9990]">
                      Vehicle &amp; Agency
                    </span>
                    <span className="text-right font-medium text-[#141413] dark:text-[#F4F2EC] truncate">
                      {bus.vehicle_type || '—'} · {bus.agency_name || '—'}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-[#6B6860] dark:text-[#9C9990]">
                      Bus Photos ({photos.length})
                    </span>
                    {photos.length > 0 ? (
                      <div className="flex items-center gap-1.5">
                        {photos.slice(0, 3).map((src, idx) => (
                          <img
                            key={`${src}-${idx}`}
                            src={src}
                            alt=""
                            className="w-9 h-6 rounded object-cover border border-[#E4E2DA] dark:border-[#2A2926]"
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="text-[12px] text-[#8A877E] dark:text-[#7E7B73]">
                        None uploaded
                      </span>
                    )}
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="text-[#6B6860] dark:text-[#9C9990]">
                      WhatsApp Group &amp; Coordinator
                    </span>
                    <div className="flex items-center gap-2 min-w-0">
                      {bus.whatsapp_group_url?.trim() ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[#0F6E4A] dark:text-[#10B981]">
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Linked</span>
                        </span>
                      ) : (
                        <span className="text-[#8A877E] dark:text-[#7E7B73]">No group link</span>
                      )}
                      <span>·</span>
                      <span className="text-[#141413] dark:text-[#F4F2EC] truncate">
                        {bus.coordinator_name?.trim() ||
                          config?.default_coordinator_name?.trim() ||
                          'Default'}
                      </span>
                    </div>
                  </div>
                  {(bus.driver_name || bus.bus_plate) && (
                    <div className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="text-[#6B6860] dark:text-[#9C9990]">Driver / Plate</span>
                      <span className="font-mono-tabular text-[#141413] dark:text-[#F4F2EC] truncate">
                        {[bus.driver_name, bus.driver_phone, bus.bus_plate]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="px-4 py-3 border-t border-[#F1EFE8] dark:border-[#232220] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenDuplicateModal(bus)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-semibold text-[12.5px] px-4 py-1.5 transition cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>+ Add Bus</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === bus.id}
                    onClick={() => handleTogglePause(bus)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] hover:bg-[#F6F5F0] dark:hover:bg-[#262523] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[12.5px] px-3.5 py-1.5 transition cursor-pointer"
                  >
                    {isPaused ? (
                      <>
                        <Play className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981]" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>

                  {adminRole === 'owner' && (
                    <button
                      type="button"
                      disabled={busyId === bus.id}
                      onClick={() => {
                        setDeleteError('')
                        setDeleteTarget(bus)
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C2C2] dark:border-[#C93B3B]/45 bg-[#FDECEC]/65 dark:bg-[#C93B3B]/10 hover:bg-[#FDECEC] dark:hover:bg-[#C93B3B]/20 text-[#B91C1C] dark:text-[#FCA5A5] font-semibold text-[12.5px] px-3.5 py-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}

                  {waiting > 0 && (
                    <span className="ml-auto font-mono-tabular text-[11.5px] font-semibold bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5D399] dark:border-[#F59E0B]/40 text-[#B45309] dark:text-[#F59E0B] px-2.5 py-1 rounded-full">
                      Waitlist: {waiting}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editorState && (
        <BusEditorModal
          bus={editorState.mode === 'edit' ? editorState.bus : null}
          duplicateFrom={editorState.mode === 'duplicate' ? editorState.sourceBus : null}
          nextBusNumber={editorState.mode === 'duplicate' ? editorState.nextNum : 1}
          defaultBusLabel={editorState.mode === 'duplicate' ? editorState.nextLabel : ''}
          routes={routes}
          config={config}
          onClose={() => setEditorState(null)}
          onSaved={async (msg, createdBus, sourceBus) => {
            setEditorState(null)
            await onReload()
            if (sourceBus && onBusDuplicated) {
              onBusDuplicated(createdBus, sourceBus, msg)
            } else {
              onToast(msg)
            }
          }}
        />
      )}

      {/* Owner-only Safe Delete Bus Confirmation Dialog */}
      {deleteTarget && adminRole === 'owner' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 dark:bg-black/75 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!deleting) setDeleteTarget(null)
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-bus-dialog-title"
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 text-[#C93B3B] dark:text-[#FCA5A5] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="delete-bus-dialog-title"
                  className="text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-snug"
                >
                  Delete {formatBusLabel(deleteTarget)}? This cannot be undone.
                </h3>
                <p className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-1">
                  {routeMap[deleteTarget.route_id]?.name || deleteTarget.route_id} ·{' '}
                  {formatDateWithDay(deleteTarget.travel_date)} ·{' '}
                  {formatTime12h(deleteTarget.departure_time)}
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C] dark:text-[#FCA5A5] leading-relaxed">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#1E1E1C] hover:bg-[#ECEAE3] dark:hover:bg-[#262523] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[13px] px-4 py-2 transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C93B3B] hover:bg-[#A92F2F] text-white font-semibold text-[13px] px-4 py-2 transition cursor-pointer disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Bus</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function BusEditorModal({
  bus,
  duplicateFrom = null,
  nextBusNumber = 1,
  defaultBusLabel = '',
  routes,
  config,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(bus?.id)
  const seed = bus || duplicateFrom || null

  const [routeId, setRouteId] = useState(seed?.route_id || routes[0]?.id || 'airport')
  const [busNumber, setBusNumber] = useState(isEdit ? bus?.bus_number ?? 1 : nextBusNumber ?? 1)
  const [busLabel, setBusLabel] = useState(
    isEdit ? bus?.bus_label || '' : defaultBusLabel || ''
  )
  const [travelDate, setTravelDate] = useState(seed?.travel_date || '2026-12-16')
  const [departureTime, setDepartureTime] = useState(
    seed?.departure_time ? toTimeInputValue(seed.departure_time) : '06:00'
  )
  const [arrivalTime, setArrivalTime] = useState(
    seed?.arrival_time ? toTimeInputValue(seed.arrival_time) : '07:30'
  )
  const [durationLabel, setDurationLabel] = useState(seed?.duration_label || '1h 30m')
  const [boardingPoint, setBoardingPoint] = useState(seed?.boarding_point || 'BPHC Main Gate')
  const [agencyName, setAgencyName] = useState(seed?.agency_name || 'Topcabs')
  const [vehicleType, setVehicleType] = useState(seed?.vehicle_type || 'SML Executive AC Bus')
  const [capacity, setCapacity] = useState(seed?.capacity ?? 22)
  const [fare, setFare] = useState(seed?.fare ?? 410)
  const [status, setStatus] = useState(isEdit ? bus?.status || 'open' : 'open')
  const [showLiveCount, setShowLiveCount] = useState(() => seed?.show_live_count === true)
  const [features, setFeatures] = useState(
    Array.isArray(seed?.features) ? seed.features : ['AC', 'Pushback', 'Luggage']
  )
  const [customFeature, setCustomFeature] = useState('')
  const [driverName, setDriverName] = useState(isEdit ? bus?.driver_name || '' : '')
  const [driverPhone, setDriverPhone] = useState(isEdit ? bus?.driver_phone || '' : '')
  const [busPlate, setBusPlate] = useState(isEdit ? bus?.bus_plate || '' : '')
  const [whatsappGroupUrl, setWhatsappGroupUrl] = useState(
    isEdit ? bus?.whatsapp_group_url || '' : ''
  )
  const [coordinatorName, setCoordinatorName] = useState(seed?.coordinator_name || '')
  const [coordinatorPhone, setCoordinatorPhone] = useState(seed?.coordinator_phone || '')
  const [coordinatorAvatar, setCoordinatorAvatar] = useState(seed?.coordinator_avatar || '')
  const [photos, setPhotos] = useState(Array.isArray(seed?.photos) ? seed.photos : [])
  const [videoUrl, setVideoUrl] = useState(seed?.video_url || '')

  const [uploading, setUploading] = useState(false)
  const [uploadingCoordPhoto, setUploadingCoordPhoto] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const toggleFeature = (tag) => {
    setFeatures((prev) =>
      prev.includes(tag) ? prev.filter((f) => f !== tag) : [...prev, tag]
    )
  }

  const addCustomFeature = () => {
    const clean = customFeature.trim()
    if (!clean) return
    if (!features.includes(clean)) {
      setFeatures((prev) => [...prev, clean])
    }
    setCustomFeature('')
  }

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setUploading(true)
    setError('')
    try {
      const urls = []
      for (const file of files) {
        const publicUrl = await uploadToBusMedia(file, 'buses')
        urls.push(publicUrl)
      }
      setPhotos((prev) => [...prev, ...urls])
    } catch (err) {
      setError(err?.message || 'Photo upload to bus-media failed.')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleCoordPhotoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingCoordPhoto(true)
    setError('')
    try {
      const publicUrl = await uploadToBusMedia(file, 'avatars')
      setCoordinatorAvatar(publicUrl)
    } catch (err) {
      setError(err?.message || 'Coordinator photo upload failed.')
    } finally {
      setUploadingCoordPhoto(false)
      e.target.value = ''
    }
  }

  const handleTimeChange = (which, val) => {
    const nextDep = which === 'dep' ? val : departureTime
    const nextArr = which === 'arr' ? val : arrivalTime
    if (which === 'dep') setDepartureTime(val)
    else setArrivalTime(val)
    const computed = formatDuration(nextDep, nextArr, '')
    if (computed) setDurationLabel(computed)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const payload = {
        route_id: routeId,
        bus_number: Number(busNumber) || 1,
        bus_label: busLabel.trim() || null,
        travel_date: travelDate,
        departure_time: departureTime,
        arrival_time: arrivalTime,
        duration_label:
          durationLabel.trim() || formatDuration(departureTime, arrivalTime, '') || '2h 30m',
        boarding_point: boardingPoint.trim() || 'BPHC Main Gate',
        agency_name: agencyName.trim(),
        vehicle_type: vehicleType.trim(),
        capacity: Math.max(1, Number(capacity) || 22),
        fare: Math.max(0, Number(fare) || 0),
        status,
        show_live_count: Boolean(showLiveCount),
        features,
        photos,
        video_url: videoUrl.trim() || null,
        driver_name: driverName.trim() || null,
        driver_phone: driverPhone.trim() || null,
        bus_plate: busPlate.trim().toUpperCase() || null,
        whatsapp_group_url: whatsappGroupUrl.trim() || '',
        coordinator_name: coordinatorName.trim() || null,
        coordinator_phone: coordinatorPhone.replace(/\D/g, '').slice(0, 12) || null,
        coordinator_avatar: coordinatorAvatar.trim() || null,
      }

      if (isEdit) {
        const { error: updErr } = await supabase
          .from('shuttle_buses')
          .update(payload)
          .eq('id', bus.id)
        if (updErr) throw updErr
        await onSaved(`Updated ${formatBusLabel(payload)}`)
      } else {
        const { data: inserted, error: insErr } = await supabase
          .from('shuttle_buses')
          .insert(payload)
          .select('*')
          .single()
        if (insErr) throw insErr
        const savedBus = inserted || payload
        await onSaved(
          `Created ${formatBusLabel(savedBus)} (${payload.travel_date})`,
          savedBus,
          duplicateFrom
        )
      }
    } catch (err) {
      setError(err?.message || 'Could not save bus details.')
    } finally {
      setSaving(false)
    }
  }

  const inputCls =
    'w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] text-[#141413] dark:text-[#F4F2EC] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]'
  const labelCls = 'block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 dark:bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[540px] max-h-[92dvh] flex flex-col bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-center justify-between shrink-0">
          <h3 className="text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC]">
            {isEdit
              ? `Edit ${formatBusLabel(bus)}`
              : duplicateFrom
                ? `Add Bus from ${formatBusLabel(duplicateFrom)}`
                : 'Create New Bus Slot'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 px-3.5 py-2.5 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="input-bus-label" className={labelCls}>
              Bus Label
            </label>
            <input
              id="input-bus-label"
              type="text"
              autoFocus={Boolean(duplicateFrom)}
              value={busLabel}
              onChange={(e) => setBusLabel(e.target.value)}
              placeholder="e.g. Bus @16 #1 A or Bus @17 #1 RS"
              className={`${inputCls} font-mono-tabular font-semibold`}
            />
            <p className="text-[11px] text-[#78756C] dark:text-[#9C9990] mt-1">
              Primary name shown on bus cards, boarding passes, admin queues, and emails (falls back to Bus #{busNumber || 1} if blank).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={labelCls}>Route</label>
              <select value={routeId} onChange={(e) => setRouteId(e.target.value)} className={inputCls}>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Bus #</label>
              <input
                type="number"
                min={1}
                value={busNumber}
                onChange={(e) => setBusNumber(e.target.value)}
                className={`${inputCls} font-mono-tabular`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="col-span-2 sm:col-span-1">
              <label className={labelCls}>Date</label>
              <input
                type="date"
                required
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className={`${inputCls} !px-2.5 font-mono-tabular text-[12.5px]`}
              />
            </div>
            <div>
              <label className={labelCls}>Departure</label>
              <input
                type="time"
                required
                value={departureTime}
                onChange={(e) => handleTimeChange('dep', e.target.value)}
                className={`${inputCls} !px-2.5 font-mono-tabular text-[12.5px]`}
              />
            </div>
            <div>
              <label className={labelCls}>Arrival</label>
              <input
                type="time"
                required
                value={arrivalTime}
                onChange={(e) => handleTimeChange('arr', e.target.value)}
                className={`${inputCls} !px-2.5 font-mono-tabular text-[12.5px]`}
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className={labelCls}>Duration</label>
              <input
                type="text"
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                placeholder="1h 30m"
                className={`${inputCls} !px-2.5 font-mono-tabular text-[13px]`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Vehicle Type</label>
              <input
                type="text"
                required
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                placeholder="SML Executive AC Bus"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Agency Name</label>
              <input
                type="text"
                required
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                placeholder="Topcabs"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Boarding Point</label>
              <input
                type="text"
                required
                value={boardingPoint}
                onChange={(e) => setBoardingPoint(e.target.value)}
                placeholder="BPHC Main Gate"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className={`${inputCls} font-mono-tabular`}
              >
                {BUS_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Capacity & Fare */}
          <div className="rounded-xl bg-[#F6F5F0] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-3.5 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                  Seat Capacity
                </label>
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className={`${inputCls} font-mono-tabular text-[14px] font-bold`}
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                  Dynamic Fare (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={fare}
                  onChange={(e) => setFare(e.target.value)}
                  className={`${inputCls} font-mono-tabular text-[14px] font-bold`}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-semibold text-[#78756C] dark:text-[#9C9990] mr-1">
                Presets:
              </span>
              {CAPACITY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCapacity(preset)}
                  className={`rounded-full px-2.5 py-0.5 font-mono-tabular text-[11.5px] font-semibold border transition cursor-pointer ${
                    Number(capacity) === preset
                      ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F2EC]'
                      : 'bg-white dark:bg-[#1E1E1C] text-[#5C5A52] dark:text-[#9C9990] border-[#DFDDD4] dark:border-[#2A2926]'
                  }`}
                >
                  {preset}-seater
                </button>
              ))}
            </div>
          </div>

          {/* Per-Bus Live Seat Count Toggle */}
          <div className="rounded-xl bg-[#FAF9F5] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p
                id="modal-label-show-live-count"
                className="text-[13px] font-bold text-[#141413] dark:text-[#F4F2EC]"
              >
                Show Live Seat Count on Home Card
              </p>
              <p className="text-[11.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                When off, students see total capacity &amp; &ldquo;Seats Open&rdquo; until full.
              </p>
            </div>
            <button
              id="modal-toggle-show-live-count"
              type="button"
              role="switch"
              aria-labelledby="modal-label-show-live-count"
              aria-checked={showLiveCount}
              onClick={() => setShowLiveCount((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                showLiveCount
                  ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981]'
                  : 'bg-[#DFDDD4] dark:bg-[#2E2D2A] border-[#D0CEC4] dark:border-[#3A3935]'
              }`}
            >
              <span
                className={`inline-block h-4.5 w-4.5 rounded-full bg-white dark:bg-[#0E0E0D] shadow-xs transition-transform ${
                  showLiveCount ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Bus WhatsApp Group Link (Unlocked ONLY When Verified) */}
          <div>
            <label className={`${labelCls} flex items-center gap-1.5`}>
              <MessageCircle className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981]" />
              <span>Bus WhatsApp Group Link</span>
            </label>
            <input
              type="url"
              value={whatsappGroupUrl}
              onChange={(e) => setWhatsappGroupUrl(e.target.value)}
              placeholder="https://chat.whatsapp.com/..."
              className={inputCls}
            />
            <p className="text-[11px] text-[#78756C] dark:text-[#9C9990] mt-1">
              Unlocked on the student&apos;s Boarding Pass &amp; verified email ONLY once their payment is approved.
            </p>
          </div>

          {/* Feature Tags */}
          <div>
            <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1.5">
              Feature Tags
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {Array.from(new Set([...DEFAULT_FEATURE_TAGS, ...features])).map((tag) => {
                const active = features.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleFeature(tag)}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium border transition cursor-pointer ${
                      active
                        ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F2EC]'
                        : 'bg-[#FAF9F5] dark:bg-[#1E1E1C] text-[#5C5A52] dark:text-[#9C9990] border-[#DFDDD4] dark:border-[#2A2926]'
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customFeature}
                onChange={(e) => setCustomFeature(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addCustomFeature()
                  }
                }}
                placeholder="Add custom tag (e.g. Water Bottle)"
                className={`${inputCls} !py-1.5 text-[13px] flex-1`}
              />
              <button
                type="button"
                onClick={addCustomFeature}
                className="rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#22211F] hover:bg-[#ECEAE3] dark:hover:bg-[#2A2926] text-[#141413] dark:text-[#F4F2EC] px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          {/* Driver Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className={labelCls}>Driver Name</label>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Rajesh"
                className={`${inputCls} text-[13px]`}
              />
            </div>
            <div>
              <label className={labelCls}>Driver Phone</label>
              <input
                type="tel"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="+91 98480 12345"
                className={`${inputCls} font-mono-tabular text-[13px]`}
              />
            </div>
            <div>
              <label className={labelCls}>Bus Plate</label>
              <input
                type="text"
                value={busPlate}
                onChange={(e) => setBusPlate(e.target.value.toUpperCase())}
                placeholder="TS07 UA 4821"
                className={`${inputCls} font-mono-tabular text-[13px] uppercase`}
              />
            </div>
          </div>

          {/* Optional Per-Bus Gate Coordinator */}
          <div className="rounded-xl bg-[#F6F5F0] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[12px] font-bold text-[#141413] dark:text-[#F4F2EC] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981]" />
                <span>Per-Bus Gate Coordinator (optional)</span>
              </label>
              <span className="text-[11px] text-[#78756C] dark:text-[#9C9990]">
                Defaults to {config?.default_coordinator_name || 'Global Coordinator'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                  Coordinator Name
                </label>
                <input
                  type="text"
                  value={coordinatorName}
                  onChange={(e) => setCoordinatorName(e.target.value)}
                  placeholder={config?.default_coordinator_name || 'Leave blank for default'}
                  className={`${inputCls} text-[13px]`}
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                  Coordinator Phone
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={coordinatorPhone}
                  onChange={(e) =>
                    setCoordinatorPhone(e.target.value.replace(/\D/g, '').slice(0, 12))
                  }
                  placeholder={config?.default_coordinator_phone || '10-digit WhatsApp'}
                  className={`${inputCls} font-mono-tabular text-[13px]`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <PersonAvatar
                  src={coordinatorAvatar || config?.default_coordinator_avatar}
                  name={coordinatorName || config?.default_coordinator_name || 'GC'}
                  size="sm"
                />
                <span className="text-[11.5px] text-[#6B6860] dark:text-[#9C9990] truncate">
                  {coordinatorAvatar ? 'Custom photo set' : 'Using default / initials'}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {coordinatorAvatar && (
                  <button
                    type="button"
                    onClick={() => setCoordinatorAvatar('')}
                    className="text-[11.5px] font-semibold text-[#C93B3B] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <label className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#1E1E1C] border border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC] text-[#141413] dark:text-[#F4F2EC] text-[11.5px] font-semibold px-2.5 py-1.5 cursor-pointer transition">
                  {uploadingCoordPhoto ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3 h-3" />
                  )}
                  <span>{uploadingCoordPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingCoordPhoto}
                    onChange={handleCoordPhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Multi-Photo Upload to bus-media */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5" />
                <span>Bus Photos ({photos.length})</span>
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F5EE] dark:bg-[#10B981]/15 hover:bg-[#D9EFE2] dark:hover:bg-[#10B981]/25 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] text-[12px] font-semibold px-3 py-1 cursor-pointer transition">
                {uploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Upload Photos</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={uploading}
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            {photos.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="relative aspect-[16/10] rounded-xl overflow-hidden border border-[#E4E2DA] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#1E1E1C]"
                  >
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/70 hover:bg-[#C93B3B] text-white transition cursor-pointer"
                      aria-label="Remove photo"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-[#8A877E] dark:text-[#7E7B73] rounded-xl border border-dashed border-[#DFDDD4] dark:border-[#2E2D2A] p-3 text-center">
                Upload exterior &amp; interior photos directly to Supabase Storage (
                <code className="font-mono-tabular">bus-media</code>).
              </p>
            )}
          </div>

          {/* Walkthrough Video URL */}
          <div>
            <label className={labelCls}>Walkthrough Video URL (MP4, optional)</label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://.../storage/v1/object/public/bus-media/sml-tour.mp4"
              className={`${inputCls} font-mono-tabular text-[12.5px]`}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[#EFECE4] dark:border-[#2A2926]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-[13.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading || uploadingCoordPhoto}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-50 text-white dark:text-[#141413] font-semibold text-[13.5px] px-5 py-2 transition cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEdit ? 'Save Changes' : 'Create Bus'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
