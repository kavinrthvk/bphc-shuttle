import { useEffect, useMemo, useState } from 'react'
import {
  CheckSquare,
  Copy,
  Download,
  Luggage,
  MapPin,
  Phone,
  Search,
  Square,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  copyToClipboard,
  downloadCsv,
  formatDateShort,
  formatDateWithDay,
  formatTime12h,
  padTwo,
} from '../../lib/format'

export default function GateCheckInTab({
  buses,
  routes,
  bookings,
  onReload,
  onToast,
}) {
  const [selectedBusId, setSelectedBusId] = useState(buses[0]?.id || '')
  const [search, setSearch] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    if (!selectedBusId && buses.length > 0) {
      setSelectedBusId(buses[0].id)
    } else if (selectedBusId && !buses.some((b) => b.id === selectedBusId) && buses.length > 0) {
      setSelectedBusId(buses[0].id)
    }
  }, [buses, selectedBusId])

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
      .filter(
        (bk) =>
          bk.bus_id === selectedBusId &&
          String(bk.status || '').toLowerCase() !== 'rejected' &&
          String(bk.status || '').toLowerCase() !== 'cancelled'
      )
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

  const handleToggleBoarded = async (booking) => {
    setBusyId(booking.id)
    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({ boarded: !booking.boarded })
        .eq('id', booking.id)
      if (error) throw error
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not update boarding status', 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleExportCsv = () => {
    if (!selectedBus) return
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
      'UTR',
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
    const file = `bphc-shuttle-${selectedBus.travel_date}-bus${selectedBus.bus_number || 1}.csv`
    downloadCsv(file, headers, rows)
    onToast(`Exported ${manifest.length} passengers to CSV`)
  }

  const handleCopyWhatsAppManifest = async () => {
    if (!selectedBus) return
    const header = [
      `🚌 *BPHC SHUTTLE MANIFEST — Bus #${padTwo(selectedBus.bus_number || 1)}*`,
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
      const ver = String(bk.status).toLowerCase() === 'verified' ? '' : ' [PENDING UTR]'
      return `${check} #${padTwo(bk.seat_number)} ${bk.name} (${bk.bits_id}) · ${bk.phone || ''} · ${bk.drop_stop} · ${bk.luggage || 'Standard'}${ver}`
    })

    await copyToClipboard([...header, ...lines].join('\n'))
    onToast('WhatsApp manifest copied to clipboard')
  }

  if (buses.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E4E2DA] p-8 text-center text-[13.5px] text-[#6B6860]">
        Create a bus slot first to manage Main Gate check-in and manifests.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Selector & Export Bar */}
      <div className="bg-white rounded-2xl border border-[#E4E2DA] p-4 space-y-3">
        <div>
          <label className="block text-[11.5px] font-semibold uppercase tracking-wider text-[#78756C] mb-1.5">
            Select Bus for Main Gate Check-In
          </label>
          <select
            value={selectedBusId}
            onChange={(e) => setSelectedBusId(e.target.value)}
            className="w-full rounded-xl border border-[#DFDDD4] bg-[#FAF9F5] px-3 py-2.5 text-[13.5px] font-semibold text-[#141413] focus:outline-none focus:bg-white focus:border-[#141413]"
          >
            {buses.map((b) => (
              <option key={b.id} value={b.id}>
                {formatDateShort(b.travel_date)} · {formatTime12h(b.departure_time)} ·{' '}
                {routeMap[b.route_id]?.name || b.route_id} — Bus #{b.bus_number || 1}
              </option>
            ))}
          </select>
        </div>

        {/* Boarding Progress */}
        {selectedBus && (
          <div className="rounded-xl bg-[#F6F5F0] border border-[#E4E2DA] p-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#78756C]">
                Gate Check-In Progress
              </p>
              <p className="font-mono-tabular text-[18px] font-bold text-[#141413] mt-0.5">
                {boardedCount} / {manifest.length}{' '}
                <span className="text-[12.5px] font-sans font-medium text-[#6B6860]">
                  boarded
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={manifest.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-[#DFDDD4] hover:border-[#141413] disabled:opacity-40 text-[#141413] font-semibold text-[12.5px] px-3 py-2 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handleCopyWhatsAppManifest}
                disabled={manifest.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] hover:bg-[#0B5A3C] disabled:opacity-40 text-white font-semibold text-[12.5px] px-3 py-2 transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy WhatsApp Manifest</span>
              </button>
            </div>
          </div>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-[#8A877E] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter passenger by name, BITS ID, pass code, or stop..."
            className="w-full rounded-xl border border-[#DFDDD4] bg-[#FAF9F5] pl-9 pr-3 py-2 text-[13.5px] focus:outline-none focus:bg-white focus:border-[#141413]"
          />
        </div>
      </div>

      {/* Passenger Manifest List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E4E2DA] p-8 text-center text-[13.5px] text-[#6B6860]">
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
                    ? 'bg-[#E8F5EE]/70 border-[#B8DFCD]'
                    : 'bg-white border-[#E4E2DA] hover:border-[#C7C4B9]'
                }`}
              >
                <div className="pt-0.5 shrink-0">
                  {isBoarded ? (
                    <CheckSquare className="w-6 h-6 text-[#0F6E4A]" />
                  ) : (
                    <Square className="w-6 h-6 text-[#9C998E]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono-tabular text-[12px] font-bold bg-[#141413] text-white px-1.5 py-0.5 rounded">
                        #{padTwo(bk.seat_number)}
                      </span>
                      <span
                        className={`font-bold text-[14.5px] ${
                          isBoarded ? 'text-[#0F6E4A]' : 'text-[#141413]'
                        }`}
                      >
                        {bk.name}
                      </span>
                      <span className="font-mono-tabular text-[12px] text-[#6B6860]">
                        {bk.bits_id}
                      </span>
                    </div>

                    <span
                      className={`shrink-0 font-mono-tabular text-[10.5px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        isVerified
                          ? 'bg-[#E8F5EE] text-[#0F6E4A] border-[#B8DFCD]'
                          : 'bg-[#FEF3E2] text-[#B45309] border-[#F5C26B]'
                      }`}
                    >
                      {isVerified ? 'VERIFIED' : 'PENDING UTR'}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#5C5A52]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8A877E]" />
                      {bk.drop_stop}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Luggage className="w-3.5 h-3.5 text-[#8A877E]" />
                      {bk.luggage || 'Standard'}
                    </span>
                    {bk.pass_code && (
                      <span className="font-mono-tabular text-[#78756C]">
                        {bk.pass_code}
                      </span>
                    )}
                    {bk.phone && (
                      <a
                        href={`tel:${bk.phone}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[#0F6E4A] hover:underline"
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
