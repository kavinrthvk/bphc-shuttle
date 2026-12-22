import { useMemo, useState } from 'react'
import { Check, Copy, Download, MessageSquare, PhoneCall } from 'lucide-react'
import { useDemo } from '../../../context/DemoContext'

function escapeCsvCell(value) {
  const str = String(value ?? '')
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export default function AdminManifestTab({ onToast }) {
  const { brand, skin, accent, trips, bookings } = useDemo()
  const [selectedTripId, setSelectedTripId] = useState('all')
  const [copiedKey, setCopiedKey] = useState('')

  const tripById = useMemo(() => {
    const map = {}
    for (const t of trips) map[t.id] = t
    return map
  }, [trips])

  const filteredBookings = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'refunded')
    if (selectedTripId === 'all') return active
    return active.filter((b) => b.tripId === selectedTripId)
  }, [bookings, selectedTripId])

  const activeTrip = selectedTripId === 'all' ? trips[0] : tripById[selectedTripId] || trips[0]

  // Auto-formatted pickup-wise headcount summary for driver / coordinator
  const driverSummaryText = useMemo(() => {
    const scopeTitle =
      selectedTripId === 'all'
        ? `${brand.name} — Full Fleet Dispatch`
        : `${brand.name} — ${activeTrip?.routeTitle || 'Departure'}`

    const lines = [
      `*${scopeTitle}*`,
      selectedTripId !== 'all' && activeTrip
        ? `${activeTrip.departureDate} · ${activeTrip.departureTime} · ${activeTrip.vehicle}`
        : `Active Coaches: ${trips.length}`,
      '',
      '*Pickup-wise Headcount:*',
    ]

    const pickupCounts = {}
    for (const b of filteredBookings) {
      pickupCounts[b.pickupPoint] = (pickupCounts[b.pickupPoint] || 0) + (Number(b.seats) || 1)
    }
    const entries = Object.entries(pickupCounts)
    if (entries.length === 0) {
      lines.push('No active passengers yet.')
    } else {
      for (const [pt, count] of entries) {
        lines.push(`• ${pt}: ${count} seat${count === 1 ? '' : 's'}`)
      }
    }

    const totalSeats = filteredBookings.reduce((s, b) => s + (Number(b.seats) || 0), 0)
    const boardedCount = filteredBookings
      .filter((b) => b.boarded)
      .reduce((s, b) => s + (Number(b.seats) || 0), 0)

    lines.push('')
    lines.push(`Total Passengers: ${totalSeats} (${boardedCount} boarded)`)
    lines.push('')
    lines.push('*Passenger List:*')
    filteredBookings.forEach((b, idx) => {
      lines.push(
        `${idx + 1}. ${b.passengerName} (${b.seats}) · ${b.pickupPoint} · ${b.phone} [${b.passCode}]`
      )
    })

    return lines.join('\n')
  }, [selectedTripId, brand.name, activeTrip, trips.length, filteredBookings])

  // Ready-to-paste Passenger Boarding Reminder
  const reminderText = useMemo(() => {
    if (!activeTrip) return ''
    return [
      `*${brand.name} — Boarding Reminder*`,
      `Route: ${activeTrip.routeTitle}`,
      `Date & Time: ${activeTrip.departureDate} at ${activeTrip.departureTime}`,
      `Coach: ${activeTrip.vehicle}`,
      `Boarding Bay: ${activeTrip.boardingGate}`,
      `Pickups: ${activeTrip.pickupPoints.join(' · ')}`,
      '',
      'Please arrive 15 minutes prior and keep your digital QR boarding pass ready for gate scan.',
    ].join('\n')
  }, [brand.name, activeTrip])

  const allPhoneNumbers = useMemo(() => {
    const unique = Array.from(new Set(filteredBookings.map((b) => b.phone).filter(Boolean)))
    return unique
  }, [filteredBookings])

  const handleCopy = async (key, text, message) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      onToast?.(message)
      setTimeout(() => setCopiedKey(''), 2000)
    } catch {
      onToast?.('Clipboard unavailable in this browser.')
    }
  }

  const handleExportCsv = () => {
    const headers = [
      'Pass Code',
      'Name',
      'Phone',
      'Route',
      'Date & Time',
      'Pickup Point',
      'Seats',
      'Payment Mode',
      'Status',
      'Boarded',
    ]
    const rows = filteredBookings.map((b) => {
      const t = tripById[b.tripId]
      return [
        b.passCode,
        b.passengerName,
        b.phone,
        t?.routeTitle || 'Departure',
        t ? `${t.departureDate} ${t.departureTime}` : '',
        b.pickupPoint,
        b.seats,
        b.paymentMode,
        b.status,
        b.boarded ? 'Yes' : 'No',
      ]
    })

    const csvContent = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => r.map(escapeCsvCell).join(',')),
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const slug =
      selectedTripId === 'all'
        ? 'full-manifest'
        : (activeTrip?.destinationCode || 'coach').toLowerCase().replace(/\s+/g, '-')
    link.href = url
    link.download = `${slug}-manifest.csv`
    link.click()
    URL.revokeObjectURL(url)
    onToast?.(`Exported CSV manifest (${filteredBookings.length} rows).`)
  }

  return (
    <div className="space-y-5">
      {/* Scope & Primary Actions Bar */}
      <div
        className="rounded-[8px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
      >
        <div className="flex-1 max-w-[420px]">
          <label
            htmlFor="manifest-trip-select"
            className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
          >
            Manifest Scope
          </label>
          <select
            id="manifest-trip-select"
            value={selectedTripId}
            onChange={(e) => setSelectedTripId(e.target.value)}
            className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#F5F1E8]"
            style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
          >
            <option value="all" className="bg-[#121210] text-[#F5F1E8]">
              All Departures ({bookings.filter((b) => b.status !== 'refunded').length} active
              bookings)
            </option>
            {trips.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#121210] text-[#F5F1E8]">
                {t.routeTitle} · {t.departureDate} {t.departureTime}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            id="btn-copy-all-phones"
            type="button"
            onClick={() =>
              handleCopy(
                'phones',
                allPhoneNumbers.join(', '),
                `Copied ${allPhoneNumbers.length} phone numbers.`
              )
            }
            className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-3.5 py-2.5 text-[12.5px] font-medium text-[#F5F1E8] hover:bg-white/10 cursor-pointer"
            style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
          >
            {copiedKey === 'phones' ? (
              <>
                <Check className="w-4 h-4 text-[#7EC8A0]" aria-hidden="true" />
                <span className="text-[#B6E5CB]">Phones Copied</span>
              </>
            ) : (
              <>
                <PhoneCall className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
                <span>Copy All Phone Numbers ({allPhoneNumbers.length})</span>
              </>
            )}
          </button>

          <button
            id="btn-export-csv-manifest"
            type="button"
            onClick={handleExportCsv}
            className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-4 py-2.5 text-[12.5px] font-semibold cursor-pointer hover:opacity-92"
            style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Export CSV Manifest</span>
          </button>
        </div>
      </div>

      {/* Two Ready-to-Paste WhatsApp Broadcast Blocks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div
          className="rounded-[8px] p-4 sm:p-5 flex flex-col justify-between gap-3"
          style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
              <h3 className="text-[15px] font-semibold text-[#F5F1E8]">
                Driver / Coordinator WhatsApp Summary
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy('driver', driverSummaryText, 'Copied pickup-wise coordinator summary.')
              }
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[12px] font-medium text-[#E5DFD3] hover:text-white cursor-pointer"
              style={{ border: `1px solid ${skin.hairlineStrong}` }}
            >
              {copiedKey === 'driver' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#7EC8A0]" aria-hidden="true" />
                  <span className="text-[#B6E5CB]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                  <span>Copy Summary</span>
                </>
              )}
            </button>
          </div>

          <pre
            className="rounded-[6px] p-3.5 font-mono-tabular text-[12px] text-[#D8D3C8] whitespace-pre-wrap leading-relaxed max-h-[320px] overflow-y-auto"
            style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
          >
            {driverSummaryText}
          </pre>
        </div>

        <div
          className="rounded-[8px] p-4 sm:p-5 flex flex-col justify-between gap-3"
          style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
              <h3 className="text-[15px] font-semibold text-[#F5F1E8]">
                Passenger Boarding Reminder
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy('reminder', reminderText, 'Copied passenger boarding reminder.')
              }
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[12px] font-medium text-[#E5DFD3] hover:text-white cursor-pointer"
              style={{ border: `1px solid ${skin.hairlineStrong}` }}
            >
              {copiedKey === 'reminder' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#7EC8A0]" aria-hidden="true" />
                  <span className="text-[#B6E5CB]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                  <span>Copy Reminder</span>
                </>
              )}
            </button>
          </div>

          <pre
            className="rounded-[6px] p-3.5 font-mono-tabular text-[12px] text-[#D8D3C8] whitespace-pre-wrap leading-relaxed max-h-[320px] overflow-y-auto"
            style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
          >
            {reminderText}
          </pre>
        </div>
      </div>
    </div>
  )
}
