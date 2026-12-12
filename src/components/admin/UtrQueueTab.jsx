import { useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Loader2,
  Phone,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  LUGGAGE_OPTIONS,
  copyToClipboard,
  formatDateShort,
  formatFare,
  formatTime12h,
  generatePassCode,
  padTwo,
} from '../../lib/format'

export default function UtrQueueTab({
  bookings,
  buses,
  routes,
  waitlistCount,
  onReload,
  onToast,
}) {
  const [search, setSearch] = useState('')
  const [busFilter, setBusFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [busyId, setBusyId] = useState('')
  const [rejectPrompt, setRejectPrompt] = useState(null) // { booking, bus }
  const [manualOpen, setManualOpen] = useState(false)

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

  const kpis = useMemo(() => {
    let totalBooked = 0
    let pending = 0
    let verified = 0
    let collected = 0

    for (const bk of bookings) {
      const st = String(bk.status || 'pending').toLowerCase()
      if (st !== 'rejected' && st !== 'cancelled') {
        totalBooked += 1
      }
      if (st === 'pending') pending += 1
      if (st === 'verified' || st === 'confirmed') {
        verified += 1
        collected += Number(bk.fare_paid || busMap[bk.bus_id]?.fare || 0)
      }
    }
    return { totalBooked, pending, verified, collected }
  }, [bookings, busMap])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return bookings.filter((bk) => {
      if (busFilter !== 'all' && bk.bus_id !== busFilter) return false
      const st = String(bk.status || 'pending').toLowerCase()
      if (statusFilter !== 'all' && st !== statusFilter) return false
      if (!q) return true
      return (
        String(bk.utr || '').toLowerCase().includes(q) ||
        String(bk.bits_id || '').toLowerCase().includes(q) ||
        String(bk.name || '').toLowerCase().includes(q) ||
        String(bk.phone || '').toLowerCase().includes(q) ||
        String(bk.pass_code || '').toLowerCase().includes(q)
      )
    })
  }, [bookings, busFilter, statusFilter, search])

  const handleApprove = async (booking) => {
    setBusyId(booking.id)
    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({ status: 'verified' })
        .eq('id', booking.id)
      if (error) throw error
      onToast(`Approved ${booking.name} (${booking.bits_id})`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to approve booking', 'error')
    } finally {
      setBusyId('')
    }
  }

  const executeReject = async (booking, reopenBus = false) => {
    setBusyId(booking.id)
    setRejectPrompt(null)
    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({ status: 'rejected' })
        .eq('id', booking.id)
      if (error) throw error

      if (reopenBus && booking.bus_id) {
        const { error: busErr } = await supabase
          .from('shuttle_buses')
          .update({ status: 'open' })
          .eq('id', booking.bus_id)
        if (busErr) throw busErr
        onToast(`Rejected UTR & reopened Bus #${busMap[booking.bus_id]?.bus_number || 1}`)
      } else {
        onToast(`Rejected booking for ${booking.name}`)
      }
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to reject booking', 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleRejectClick = (booking) => {
    const bus = busMap[booking.bus_id]
    if (bus && bus.status === 'full') {
      setRejectPrompt({ booking, bus })
      return
    }
    executeReject(booking, false)
  }

  const handleReopenBus = async (bus) => {
    setBusyId(`reopen-${bus.id}`)
    try {
      const { error } = await supabase
        .from('shuttle_buses')
        .update({ status: 'open' })
        .eq('id', bus.id)
      if (error) throw error
      onToast(`Bus #${bus.bus_number || 1} status flipped back to open`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to reopen bus', 'error')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-4">
      {/* KPI Strip matching Mockup #2 right */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
        <div className="bg-white rounded-2xl border border-[#E4E2DA] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C]">Booked</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#141413] leading-tight mt-1">
            {kpis.totalBooked}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E4E2DA] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C]">Pending UTR</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#141413] leading-tight mt-1 flex items-center gap-1.5">
            <span>{kpis.pending}</span>
            {kpis.pending > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
            )}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E4E2DA] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C]">Verified</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#0F6E4A] leading-tight mt-1">
            {kpis.verified}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E4E2DA] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C]">Waitlist</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#141413] leading-tight mt-1">
            {waitlistCount}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl border border-[#E4E2DA] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C]">Collected</p>
          <p className="font-mono-tabular text-[20px] sm:text-[21px] font-bold text-[#141413] leading-tight mt-1 truncate">
            {formatFare(kpis.collected)}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-2xl border border-[#E4E2DA] p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A877E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search UTR, BITS ID, name, phone..."
              className="w-full rounded-xl border border-[#DFDDD4] bg-[#FAF9F5] pl-9 pr-3 py-2 text-[13.5px] focus:outline-none focus:bg-white focus:border-[#141413]"
            />
          </div>

          <select
            value={busFilter}
            onChange={(e) => setBusFilter(e.target.value)}
            className="rounded-xl border border-[#DFDDD4] bg-[#FAF9F5] px-3 py-2 text-[13px] text-[#141413] focus:outline-none focus:bg-white focus:border-[#141413]"
          >
            <option value="all">All Buses</option>
            {buses.map((b) => (
              <option key={b.id} value={b.id}>
                {formatDateShort(b.travel_date)} · {formatTime12h(b.departure_time)} ·{' '}
                {routeMap[b.route_id]?.code || b.route_id} #{b.bus_number || 1}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setManualOpen(true)}
            disabled={buses.length === 0}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#141413] hover:bg-[#262624] disabled:opacity-40 text-white font-semibold text-[13px] px-3.5 py-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Manual Booking</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `All (${bookings.length})` },
            { id: 'pending', label: `Pending (${kpis.pending})` },
            { id: 'verified', label: `Verified (${kpis.verified})` },
            {
              id: 'rejected',
              label: `Rejected (${bookings.filter((b) => String(b.status).toLowerCase() === 'rejected').length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold transition cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#141413] text-white'
                  : 'bg-[#F6F5F0] text-[#5C5A52] hover:bg-[#ECEAE3]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Section Heading */}
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[15.5px] font-bold text-[#141413]">
          {statusFilter === 'pending'
            ? 'Pending UPI Verification'
            : 'Bookings & UPI Verification'}
        </h2>
        <span className="font-mono-tabular text-[12px] text-[#78756C]">
          {filtered.length} shown
        </span>
      </div>

      {/* Booking Cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E4E2DA] p-8 text-center text-[13.5px] text-[#6B6860]">
          No bookings match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((bk) => {
            const bus = busMap[bk.bus_id]
            const route = bus ? routeMap[bus.route_id] : null
            const st = String(bk.status || 'pending').toLowerCase()
            const isBusy = busyId === bk.id

            return (
              <div
                key={bk.id}
                className="bg-white rounded-2xl border border-[#E4E2DA] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-[15px] text-[#141413]">{bk.name}</span>
                      <span className="text-[#B5B2A7]">•</span>
                      <span className="font-mono-tabular text-[13px] font-medium text-[#5C5A52]">
                        {bk.bits_id}
                      </span>
                      {bk.is_manual && (
                        <span className="font-mono-tabular text-[10px] font-bold uppercase bg-[#F6F5F0] border border-[#E4E2DA] text-[#5C5A52] px-1.5 py-0.5 rounded">
                          Manual
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-2 flex-wrap text-[12.5px] text-[#6B6860]">
                      <span className="font-mono-tabular text-[#4A4842]">
                        UTR: <strong className="text-[#141413]">{bk.utr || '—'}</strong>
                      </span>
                      {bk.utr && (
                        <button
                          type="button"
                          onClick={async () => {
                            await copyToClipboard(bk.utr)
                            onToast('UTR copied')
                          }}
                          className="text-[#78756C] hover:text-[#141413] cursor-pointer"
                          aria-label="Copy UTR"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span>·</span>
                      <span className="font-mono-tabular font-semibold text-[#141413]">
                        {formatFare(bk.fare_paid ?? bus?.fare)}
                      </span>
                      <span>·</span>
                      <span className="font-mono-tabular">Seat {padTwo(bk.seat_number)}</span>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-bold uppercase border ${
                      st === 'verified'
                        ? 'bg-[#E8F5EE] text-[#0F6E4A] border-[#B8DFCD]'
                        : st === 'rejected'
                          ? 'bg-[#FDECEC] text-[#B91C1C] border-[#F2C2C2]'
                          : 'bg-[#FEF3E2] text-[#B45309] border-[#F5C26B]'
                    }`}
                  >
                    {st}
                  </span>
                </div>

                {/* Bus & Contact line */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6B6860] pt-1 border-t border-[#F3F1EA]">
                  <span>
                    {bus
                      ? `${formatDateShort(bus.travel_date)} ${formatTime12h(bus.departure_time)} · ${route?.code || bus.route_id} Bus #${bus.bus_number || 1}`
                      : 'Bus info unavailable'}{' '}
                    · {bk.drop_stop} ({bk.luggage || 'Standard'})
                  </span>
                  {bk.phone && (
                    <a
                      href={`tel:${bk.phone}`}
                      className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[#0F6E4A] hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      {bk.phone}
                    </a>
                  )}
                </div>

                {/* Action Pills matching Mockup #2 right */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {st !== 'verified' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(bk)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0F6E4A] hover:bg-[#0B5A3C] disabled:opacity-50 text-white font-semibold text-[12.5px] px-4 py-1.5 transition cursor-pointer"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Approve</span>
                    </button>
                  )}

                  {st !== 'rejected' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRejectClick(bk)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#C93B3B] hover:bg-[#A92F2F] disabled:opacity-50 text-white font-semibold text-[12.5px] px-4 py-1.5 transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  )}

                  {st === 'rejected' && bus?.status === 'full' && (
                    <button
                      type="button"
                      disabled={busyId === `reopen-${bus.id}`}
                      onClick={() => handleReopenBus(bus)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3E2] hover:bg-[#FDE6C4] border border-[#D97706] text-[#B45309] font-semibold text-[12px] px-3.5 py-1.5 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reopen Bus #{bus.bus_number || 1} to Open</span>
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Reject-on-Full-Bus Confirmation Modal */}
      {rejectPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 p-4"
          onClick={() => setRejectPrompt(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-[#E4E2DA] p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-[16px] font-bold text-[#141413]">
                Reject booking on a FULL bus?
              </h3>
              <p className="text-[13px] text-[#6B6860] mt-1 leading-relaxed">
                Bus #{rejectPrompt.bus.bus_number || 1} is currently marked{' '}
                <span className="font-mono-tabular font-semibold text-[#B45309]">full</span>.
                Flipping it back to{' '}
                <span className="font-mono-tabular font-semibold text-[#0F6E4A]">open</span> lets
                the freed seat be booked right away.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => executeReject(rejectPrompt.booking, true)}
                className="w-full rounded-xl bg-[#C93B3B] hover:bg-[#A92F2F] text-white font-semibold text-[13.5px] py-2.5 px-4 transition cursor-pointer"
              >
                Reject &amp; Reopen Bus (Recommended)
              </button>
              <button
                type="button"
                onClick={() => executeReject(rejectPrompt.booking, false)}
                className="w-full rounded-xl border border-[#E4E2DA] bg-[#F6F5F0] hover:bg-[#ECEAE3] text-[#141413] font-semibold text-[13.5px] py-2.5 px-4 transition cursor-pointer"
              >
                Reject Only (Keep Bus Full)
              </button>
              <button
                type="button"
                onClick={() => setRejectPrompt(null)}
                className="w-full text-[13px] font-medium text-[#6B6860] py-1.5 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual / Offline Booking Modal */}
      {manualOpen && (
        <ManualBookingModal
          buses={buses}
          routes={routes}
          bookings={bookings}
          onClose={() => setManualOpen(false)}
          onSaved={async () => {
            setManualOpen(false)
            onToast('Manual booking added')
            await onReload()
          }}
        />
      )}
    </div>
  )
}

function ManualBookingModal({ buses, routes, bookings, onClose, onSaved }) {
  const routeMap = useMemo(() => {
    const m = {}
    for (const r of routes) m[r.id] = r
    return m
  }, [routes])

  const [busId, setBusId] = useState(buses[0]?.id || '')
  const selectedBus = buses.find((b) => b.id === busId) || buses[0]
  const stops = routeMap[selectedBus?.route_id]?.stops || ['RGIA Airport Terminal']

  const [name, setName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [bitsId, setBitsId] = useState('')
  const [phone, setPhone] = useState('')
  const [dropStop, setDropStop] = useState(stops[0] || '')
  const [luggage, setLuggage] = useState('1 Suitcase')
  const [flightOrTrain, setFlightOrTrain] = useState('')
  const [utr, setUtr] = useState(
    () => `CASH-${Math.floor(100000 + Math.random() * 900000)}`
  )
  const [farePaid, setFarePaid] = useState(selectedBus?.fare ?? 380)
  const [status, setStatus] = useState('verified')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleBusChange = (nextId) => {
    setBusId(nextId)
    const nextBus = buses.find((b) => b.id === nextId)
    if (nextBus) {
      setFarePaid(nextBus.fare)
      const nextStops = routeMap[nextBus.route_id]?.stops || []
      if (nextStops.length > 0) setDropStop(nextStops[0])
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!busId || !name.trim() || !bitsId.trim() || phone.replace(/\D/g, '').length !== 10) {
      setError('Please fill Bus, Name, BITS ID, and a 10-digit phone number.')
      return
    }
    setError('')
    setSaving(true)
    try {
      const busBookings = bookings.filter(
        (b) => b.bus_id === busId && String(b.status).toLowerCase() !== 'rejected'
      )
      const usedSeats = new Set(busBookings.map((b) => Number(b.seat_number)))
      let nextSeat = 1
      while (usedSeats.has(nextSeat)) nextSeat += 1

      const { error: insertErr } = await supabase.from('shuttle_bookings').insert({
        bus_id: busId,
        name: name.trim(),
        student_email: studentEmail.trim().toLowerCase() || `${bitsId.trim().toLowerCase()}@hyderabad.bits-pilani.ac.in`,
        bits_id: bitsId.trim().toUpperCase(),
        phone: phone.replace(/\D/g, ''),
        drop_stop: dropStop || stops[0] || 'Destination',
        luggage,
        flight_or_train: flightOrTrain.trim() || null,
        utr: utr.trim() || 'CASH',
        fare_paid: Number(farePaid || selectedBus?.fare || 0),
        seat_number: nextSeat,
        pass_code: generatePassCode(),
        status,
        boarded: false,
        is_manual: true,
      })

      if (insertErr) throw insertErr

      // Auto-mark bus full if active seats reached capacity
      if (selectedBus && busBookings.length + 1 >= Number(selectedBus.capacity || 0)) {
        await supabase.from('shuttle_buses').update({ status: 'full' }).eq('id', busId)
      }

      await onSaved()
    } catch (err) {
      setError(err?.message || 'Failed to add manual booking.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[460px] max-h-[90dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#EFECE4] flex items-center justify-between">
          <div>
            <h3 className="text-[17px] font-bold text-[#141413]">
              Add Manual / Offline Booking
            </h3>
            <p className="text-[12px] text-[#6B6860]">For cash or direct organizer payments</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6860] hover:bg-[#F6F5F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-3.5 overflow-y-auto flex-1">
          {error && (
            <div className="rounded-xl bg-[#FDECEC] border border-[#F2C2C2] px-3 py-2 text-[12.5px] text-[#B91C1C]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">Bus Slot</label>
            <select
              value={busId}
              onChange={(e) => handleBusChange(e.target.value)}
              className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2 text-[13.5px]"
            >
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {formatDateShort(b.travel_date)} · {formatTime12h(b.departure_time)} ·{' '}
                  {routeMap[b.route_id]?.name || b.route_id} (Bus #{b.bus_number || 1})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                Student Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rohan Verma"
                className="w-full rounded-xl border border-[#DFDDD4] px-3 py-2 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                BITS ID *
              </label>
              <input
                type="text"
                required
                value={bitsId}
                onChange={(e) => setBitsId(e.target.value.toUpperCase())}
                placeholder="2024A7PS0123H"
                className="w-full rounded-xl border border-[#DFDDD4] px-3 py-2 font-mono-tabular text-[13px] uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                WhatsApp (10 digits) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                className="w-full rounded-xl border border-[#DFDDD4] px-3 py-2 font-mono-tabular text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                BITS Email (for Pass)
              </label>
              <input
                type="email"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="f20240123@hyderabad.bits-pilani.ac.in"
                className="w-full rounded-xl border border-[#DFDDD4] px-3 py-2 text-[12.5px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">Drop Stop</label>
              <select
                value={dropStop}
                onChange={(e) => setDropStop(e.target.value)}
                className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2 text-[13px]"
              >
                {stops.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">Luggage</label>
              <select
                value={luggage}
                onChange={(e) => setLuggage(e.target.value)}
                className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2 text-[13px]"
              >
                {LUGGAGE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-1">
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">Fare (₹)</label>
              <input
                type="number"
                value={farePaid}
                onChange={(e) => setFarePaid(e.target.value)}
                className="w-full rounded-xl border border-[#DFDDD4] px-3 py-2 font-mono-tabular text-[13.5px]"
              />
            </div>
            <div className="col-span-1">
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-[#DFDDD4] bg-white px-2.5 py-2 text-[13px]"
              >
                <option value="verified">verified</option>
                <option value="pending">pending</option>
              </select>
            </div>
            <div className="col-span-1">
              <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                Flight/Train
              </label>
              <input
                type="text"
                value={flightOrTrain}
                onChange={(e) => setFlightOrTrain(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-xl border border-[#DFDDD4] px-2.5 py-2 text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
              Payment Reference / UTR / Cash Note
            </label>
            <input
              type="text"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              className="w-full rounded-xl border border-[#DFDDD4] px-3 py-2 font-mono-tabular text-[13px]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-[13.5px] font-semibold text-[#5C5A52] hover:bg-[#F6F5F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] hover:bg-[#0B5A3C] text-white font-semibold text-[13.5px] px-5 py-2 transition cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Booking</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
