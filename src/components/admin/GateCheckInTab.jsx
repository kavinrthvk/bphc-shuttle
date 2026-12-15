import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CheckSquare,
  Copy,
  Download,
  Loader2,
  Luggage,
  MapPin,
  Phone,
  QrCode,
  Search,
  Square,
  X,
  XCircle,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  copyToClipboard,
  downloadCsv,
  formatBusLabel,
  formatDateShort,
  formatDateWithDay,
  formatTime12h,
  normalizeRouteDisplay,
  padTwo,
} from '../../lib/format'
import QrScannerPanel from './QrScannerPanel'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CHECKIN_SELECT =
  'id, bus_id, name, bits_id, drop_stop, luggage, seat_number, pass_code, status, boarded'

export default function GateCheckInTab({
  adminRole = 'owner',
  buses,
  routes,
  bookings,
  onReload,
  onToast,
}) {
  const isGateOnly = adminRole === 'gate'

  const [selectedBusId, setSelectedBusId] = useState(buses[0]?.id || '')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState('')

  // QR Scanner state
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scanningLookup, setScanningLookup] = useState(false)
  const [scanResult, setScanResult] = useState(null) // { tone: 'green'|'amber'|'red', headline, detail }
  const justBoardedIdsRef = useRef(new Set())

  useEffect(() => {
    if (!selectedBusId && buses.length > 0) {
      setSelectedBusId(buses[0].id)
    } else if (selectedBusId && !buses.some((b) => b.id === selectedBusId) && buses.length > 0) {
      setSelectedBusId(buses[0].id)
    }
  }, [buses, selectedBusId])

  const busMap = useMemo(() => {
    const m = {}
    for (const b of buses) m[b.id] = b
    return m
  }, [buses])

  const routeMap = useMemo(() => {
    const m = {}
    for (const r of routes) m[r.id] = r
    return m
  }, [routes])

  const selectedBus = useMemo(
    () => buses.find((b) => b.id === selectedBusId) || null,
    [buses, selectedBusId]
  )
  const selectedRoute = selectedBus ? routeMap[selectedBus.route_id] : null

  const manifest = useMemo(() => {
    if (!selectedBusId) return []
    return bookings
      .filter((bk) => {
        const st = String(bk.status || '').toLowerCase()
        return (
          bk.bus_id === selectedBusId &&
          st !== 'rejected' &&
          st !== 'cancelled' &&
          st !== 'waitlisted'
        )
      })
      .sort((a, b) => Number(a.seat_number || 999) - Number(b.seat_number || 999))
  }, [bookings, selectedBusId])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return manifest
    return manifest.filter(
      (bk) =>
        String(bk.name || '').toLowerCase().includes(q) ||
        String(bk.bits_id || '').toLowerCase().includes(q) ||
        String(bk.pass_code || '').toLowerCase().includes(q) ||
        String(bk.phone || '').toLowerCase().includes(q) ||
        String(bk.drop_stop || '').toLowerCase().includes(q)
    )
  }, [manifest, search])

  const boardedCount = useMemo(
    () => manifest.filter((m) => Boolean(m.boarded)).length,
    [manifest]
  )

  const vibrateFeedback = (pattern) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern)
      }
    } catch {
      // ignore unsupported browsers
    }
  }

  const verifyAndBoardCode = useCallback(
    async (rawCode) => {
      const cleaned = String(rawCode || '')
        .trim()
        .replace(/^PASS:\s*/i, '')
        .trim()
      if (!cleaned) return

      setScanningLookup(true)
      try {
        let booking = null
        const byPassCode = await supabase
          .from('shuttle_bookings')
          .select(CHECKIN_SELECT)
          .ilike('pass_code', cleaned)
          .maybeSingle()

        if (!byPassCode.error && byPassCode.data) {
          booking = byPassCode.data
        } else if (UUID_REGEX.test(cleaned)) {
          const byId = await supabase
            .from('shuttle_bookings')
            .select(CHECKIN_SELECT)
            .eq('id', cleaned)
            .maybeSingle()
          if (!byId.error && byId.data) booking = byId.data
        } else {
          const byBits = await supabase
            .from('shuttle_bookings')
            .select(CHECKIN_SELECT)
            .ilike('bits_id', cleaned)
            .eq('bus_id', selectedBusId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
          if (!byBits.error && byBits.data) {
            booking = byBits.data
          } else {
            const byBitsAny = await supabase
              .from('shuttle_bookings')
              .select(CHECKIN_SELECT)
              .ilike('bits_id', cleaned)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle()
            if (!byBitsAny.error && byBitsAny.data) booking = byBitsAny.data
          }
        }

        if (!booking) {
          vibrateFeedback([120, 60, 120])
          setScanResult({
            tone: 'red',
            headline: `INVALID PASS — Not found (${cleaned})`,
            detail: 'No booking matches this QR code or ID.',
          })
          return
        }

        const status = String(booking.status || 'pending').toLowerCase()
        const isVerified = status === 'verified' || status === 'confirmed'
        const bookedBus = busMap[booking.bus_id]
        const bookedRoute = bookedBus ? routeMap[bookedBus.route_id] : null
        const busName = formatBusLabel(bookedBus)
        const seatLabel = padTwo(booking.seat_number)

        if (!isVerified) {
          vibrateFeedback([120, 60, 120])
          setScanResult({
            tone: status === 'pending' || status === 'waitlisted' ? 'amber' : 'red',
            headline:
              status === 'waitlisted' ? 'WAITLISTED — SEAT NOT CONFIRMED' : 'PAYMENT NOT VERIFIED',
            detail: `${booking.name} (${booking.bits_id}) · Status: ${status.toUpperCase()} · Ask student to check with organizers.`,
          })
          return
        }

        if (booking.bus_id !== selectedBusId) {
          vibrateFeedback([120, 60, 120])
          const bookedDate = bookedBus ? formatDateShort(bookedBus.travel_date) : 'Unknown Date'
          const bookedTime = bookedBus ? formatTime12h(bookedBus.departure_time) : 'Unknown Time'
          setScanResult({
            tone: 'red',
            headline: `Wrong bus — booked for ${bookedDate} ${bookedTime}`,
            detail: `${booking.name} (${booking.bits_id}) · ${bookedRoute?.name || bookedBus?.route_id || 'Other route'} · ${busName} Seat ${seatLabel}`,
          })
          return
        }

        if (booking.boarded || justBoardedIdsRef.current.has(booking.id)) {
          vibrateFeedback([120, 60, 120])
          setScanResult({
            tone: 'red',
            headline: 'ALREADY BOARDED — possible duplicate screenshot',
            detail: `${booking.name} (${booking.bits_id}) · ${busName} Seat ${seatLabel} (${booking.pass_code || ''})`,
          })
          return
        }

        if (!booking.pass_code) {
          throw new Error('This booking does not have a pass code assigned yet.')
        }

        const { error: rpcErr } = await supabase.rpc('mark_boarded', {
          p_pass_code: booking.pass_code,
          p_boarded: true,
        })

        if (rpcErr) throw rpcErr

        justBoardedIdsRef.current.add(booking.id)
        vibrateFeedback([70])
        setScanResult({
          tone: 'green',
          headline: `BOARDED — ${booking.name}, ${busName} Seat ${seatLabel}`,
          detail: `${booking.bits_id} · Drop: ${booking.drop_stop} · Luggage: ${booking.luggage || 'Standard'}`,
        })
        await onReload()
      } catch (err) {
        setScanResult({
          tone: 'red',
          headline: 'Check-In Error',
          detail: err?.message || 'Could not verify boarding pass. Please retry.',
        })
      } finally {
        setScanningLookup(false)
      }
    },
    [busMap, routeMap, selectedBusId, onReload]
  )

  const handleToggleBoarded = async (booking) => {
    if (!booking.pass_code) {
      onToast('Booking has no pass code for mark_boarded RPC', 'error')
      return
    }
    setBusyId(booking.id)
    try {
      const nextBoarded = !booking.boarded
      const { error: rpcErr } = await supabase.rpc('mark_boarded', {
        p_pass_code: booking.pass_code,
        p_boarded: nextBoarded,
      })
      if (rpcErr) throw rpcErr

      if (nextBoarded) {
        justBoardedIdsRef.current.add(booking.id)
      } else {
        justBoardedIdsRef.current.delete(booking.id)
      }
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not update boarding status', 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleManualLookupSubmit = (e) => {
    e.preventDefault()
    if (!search.trim()) return
    verifyAndBoardCode(search.trim())
  }

  const handleExportCsv = () => {
    if (!selectedBus || isGateOnly) return
    const headers = [
      'Seat',
      'Pass Code',
      'Name',
      'BITS ID',
      'Email',
      'Phone',
      'Drop Stop',
      'Luggage',
      'Flight/Train',
      'Status',
      'Ref/Note',
      'Fare Paid',
      'Boarded',
    ]
    const rows = manifest.map((bk) => [
      padTwo(bk.seat_number),
      bk.pass_code || '',
      bk.name || '',
      bk.bits_id || '',
      bk.student_email || '',
      bk.phone || '',
      bk.drop_stop || '',
      bk.luggage || '',
      bk.flight_or_train || '',
      bk.status || '',
      bk.utr || '',
      bk.fare_paid ?? selectedBus.fare ?? '',
      bk.boarded ? 'YES' : 'NO',
    ])
    const busSlug = formatBusLabel(selectedBus)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    const file = `bphc-shuttle-${selectedBus.travel_date}-${busSlug || `bus${selectedBus.bus_number || 1}`}.csv`
    downloadCsv(file, headers, rows)
    onToast(`Exported ${manifest.length} passengers to CSV`)
  }

  const handleCopyWhatsAppManifest = async () => {
    if (!selectedBus || isGateOnly) return
    const header = [
      `🚌 *BPHC SHUTTLE MANIFEST — ${formatBusLabel(selectedBus)}*`,
      `${selectedRoute?.name || selectedBus.route_id} · ${formatDateWithDay(selectedBus.travel_date)} · ${formatTime12h(selectedBus.departure_time)}`,
      selectedBus.vehicle_type
        ? `${selectedBus.vehicle_type} (${selectedBus.agency_name || ''})`
        : '',
      selectedBus.driver_name
        ? `Driver: ${selectedBus.driver_name} (${selectedBus.driver_phone || ''}) · Plate: ${selectedBus.bus_plate || 'TBD'}`
        : '',
      `Boarded: ${boardedCount}/${manifest.length}`,
      `────────────────────`,
    ].filter(Boolean)

    const lines = manifest.map((bk) => {
      const check = bk.boarded ? '✅' : '⬜'
      const ver = String(bk.status).toLowerCase() === 'verified' ? '' : ' [PENDING]'
      return `${check} #${padTwo(bk.seat_number)} ${bk.name} (${bk.bits_id}) · ${bk.phone || ''} · ${bk.drop_stop} · ${bk.luggage || 'Standard'}${ver}`
    })

    await copyToClipboard([...header, ...lines].join('\n'))
    onToast('WhatsApp manifest copied to clipboard')
  }

  if (buses.length === 0) {
    return (
      <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-8 text-center text-[13.5px] text-[#6B6860] dark:text-[#9C9990]">
        No bus slots scheduled yet for Main Gate check-in.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Selector, Scanner Toggle, Manual Search & Role-Gated Export Bar */}
      <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-4 space-y-3">
        <div>
          <label className="block text-[11.5px] font-semibold uppercase tracking-wider text-[#78756C] dark:text-[#9C9990] mb-1.5">
            Select Bus for Main Gate Check-In
          </label>
          <select
            value={selectedBusId}
            onChange={(e) => {
              setSelectedBusId(e.target.value)
              setScanResult(null)
            }}
            className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] px-3 py-2.5 text-[13.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:bg-white dark:focus:bg-[#141413] focus:border-[#141413] dark:focus:border-[#F4F2EC]"
          >
            {buses.map((b) => {
              const rm = normalizeRouteDisplay(routeMap[b.route_id], b.route_id)
              return (
                <option key={b.id} value={b.id}>
                  {formatBusLabel(b)} · {formatDateShort(b.travel_date)} ·{' '}
                  {formatTime12h(b.departure_time)} · {b.boarding_point || 'BITS Main Gate'} →{' '}
                  {rm.name}
                </option>
              )
            })}
          </select>
        </div>

        {/* Boarding Progress + Export Controls (Owner & Ops only) */}
        {selectedBus && (
          <div className="rounded-xl bg-[#F6F5F0] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78756C] dark:text-[#9C9990]">
                Gate Check-In Progress
              </p>
              <p className="font-mono-tabular text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-0.5">
                {boardedCount} / {manifest.length}{' '}
                <span className="text-[12.5px] font-sans font-medium text-[#6B6860] dark:text-[#9C9990]">
                  boarded
                </span>
              </p>
            </div>

            {!isGateOnly && (
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={manifest.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#1E1E1C] border border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC] disabled:opacity-40 text-[#141413] dark:text-[#F4F2EC] font-semibold text-[12.5px] px-3 py-2 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyWhatsAppManifest}
                  disabled={manifest.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] disabled:opacity-40 text-white dark:text-[#0E0E0D] font-semibold text-[12.5px] px-3 py-2 transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy WhatsApp Manifest</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Camera QR Scanner Button + Manual Pass Code / BITS ID Search */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            id="btn-scan-boarding-qr"
            type="button"
            onClick={() => setScannerOpen((prev) => !prev)}
            className={`shrink-0 inline-flex items-center justify-center gap-2 rounded-xl font-semibold text-[13.5px] px-4 py-2.5 transition cursor-pointer ${
              scannerOpen
                ? 'bg-[#C93B3B] hover:bg-[#A92F2F] text-white'
                : 'bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413]'
            }`}
          >
            {scannerOpen ? (
              <>
                <X className="w-4 h-4" />
                <span>Close Scanner</span>
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 text-[#34D399] dark:text-[#0F6E4A]" />
                <span>Scan Boarding Pass QR</span>
              </>
            )}
          </button>

          <form onSubmit={handleManualLookupSubmit} className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8A877E] dark:text-[#7E7B73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pass code (BPHC-4821), BITS ID, or name..."
                className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] pl-9 pr-3 py-2.5 text-[13.5px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:bg-white dark:focus:bg-[#141413] focus:border-[#141413] dark:focus:border-[#F4F2EC]"
              />
            </div>
            {search.trim() && (
              <button
                type="submit"
                disabled={scanningLookup}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#141413] dark:border-[#F4F2EC] bg-white dark:bg-[#171716] hover:bg-[#141413] dark:hover:bg-[#F4F2EC] hover:text-white dark:hover:text-[#141413] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[12.5px] px-3 py-2 transition cursor-pointer"
                title="Verify & board this Pass Code or BITS ID"
              >
                {scanningLookup ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <QrCode className="w-3.5 h-3.5" />
                )}
                <span>Verify</span>
              </button>
            )}
          </form>
        </div>
      </div>

      {/* Live Scan Feedback Banner */}
      {scanResult && (
        <div
          role="status"
          aria-live="assertive"
          className={`rounded-2xl border p-4 flex items-start justify-between gap-3 shadow-sm ${
            scanResult.tone === 'green'
              ? 'bg-[#E8F5EE] dark:bg-[#10B981]/15 border-[#0F6E4A] dark:border-[#10B981] text-[#0F6E4A] dark:text-[#10B981]'
              : scanResult.tone === 'amber'
                ? 'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border-[#D97706] dark:border-[#F59E0B] text-[#B45309] dark:text-[#F59E0B]'
                : 'bg-[#FDECEC] dark:bg-[#C93B3B]/15 border-[#C93B3B] dark:border-[#F87171]/60 text-[#B91C1C] dark:text-[#FCA5A5]'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {scanResult.tone === 'green' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : scanResult.tone === 'amber' ? (
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <p className="font-bold text-[14.5px] leading-snug">{scanResult.headline}</p>
              {scanResult.detail && (
                <p className="text-[12.5px] opacity-90 mt-0.5 leading-snug">
                  {scanResult.detail}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setScanResult(null)}
            className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Dismiss scan alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Collapsible Camera QR Scanner Panel */}
      {scannerOpen && (
        <QrScannerPanel
          onScan={verifyAndBoardCode}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {/* Passenger Manifest List */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-8 text-center text-[13.5px] text-[#6B6860] dark:text-[#9C9990]">
          No passengers booked on this bus yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((bk) => {
            const isVerified = String(bk.status || '').toLowerCase() === 'verified'
            const isBoarded = Boolean(bk.boarded)

            return (
              <div
                key={bk.id}
                onClick={() => busyId !== bk.id && handleToggleBoarded(bk)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && busyId !== bk.id) {
                    e.preventDefault()
                    handleToggleBoarded(bk)
                  }
                }}
                className={`rounded-2xl border p-3.5 flex items-start gap-3 transition cursor-pointer select-none ${
                  isBoarded
                    ? 'bg-[#E8F5EE]/70 dark:bg-[#10B981]/12 border-[#B8DFCD] dark:border-[#10B981]/40'
                    : 'bg-white dark:bg-[#171716] border-[#E4E2DA] dark:border-[#2A2926] hover:border-[#C7C4B9] dark:hover:border-[#3D3C38]'
                }`}
              >
                <div className="pt-0.5 shrink-0">
                  {busyId === bk.id ? (
                    <Loader2 className="w-6 h-6 text-[#0F6E4A] dark:text-[#10B981] animate-spin" />
                  ) : isBoarded ? (
                    <CheckSquare className="w-6 h-6 text-[#0F6E4A] dark:text-[#10B981]" />
                  ) : (
                    <Square className="w-6 h-6 text-[#9C998E] dark:text-[#5C5A54]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono-tabular text-[12px] font-bold bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] px-1.5 py-0.5 rounded">
                        #{padTwo(bk.seat_number)}
                      </span>
                      <span
                        className={`font-bold text-[14.5px] ${
                          isBoarded
                            ? 'text-[#0F6E4A] dark:text-[#10B981]'
                            : 'text-[#141413] dark:text-[#F4F2EC]'
                        }`}
                      >
                        {bk.name}
                      </span>
                      <span className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990]">
                        {bk.bits_id}
                      </span>
                    </div>

                    <span
                      className={`shrink-0 font-mono-tabular text-[10.5px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        isVerified
                          ? 'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40'
                          : 'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45'
                      }`}
                    >
                      {isVerified ? 'VERIFIED' : 'PENDING'}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5C5A52] dark:text-[#9C9990]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8A877E] dark:text-[#7E7B73]" />
                      {bk.drop_stop}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Luggage className="w-3.5 h-3.5 text-[#8A877E] dark:text-[#7E7B73]" />
                      {bk.luggage || 'Standard'}
                    </span>
                    {bk.pass_code && (
                      <span className="font-mono-tabular text-[#78756C] dark:text-[#9C9990]">
                        {bk.pass_code}
                      </span>
                    )}
                    {bk.phone && (
                      <a
                        href={`tel:${bk.phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                      >
                        <Phone className="w-3 h-3" />
                        {bk.phone}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
