import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Phone,
  QrCode,
  Search,
  ShieldAlert,
  Undo2,
} from 'lucide-react'
import { useDemo } from '../../../context/DemoContext'

export default function AdminGateTab({ onToast }) {
  const { preset, skin, accent, trips, bookings, toggleBoarded } = useDemo()

  const [selectedTripId, setSelectedTripId] = useState(trips[0]?.id || '')
  const [scanInput, setScanInput] = useState('')
  const [scanFeedback, setScanFeedback] = useState(null) // { tone: 'success'|'warn'|'error', title, detail }
  const [simStep, setSimStep] = useState(0)

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) || trips[0] || null,
    [trips, selectedTripId]
  )

  const departureBookings = useMemo(() => {
    if (!activeTrip) return []
    return bookings.filter((b) => b.tripId === activeTrip.id && b.status !== 'refunded')
  }, [bookings, activeTrip])

  const confirmedBookings = useMemo(
    () => departureBookings.filter((b) => b.status === 'approved'),
    [departureBookings]
  )

  const confirmedSeats = useMemo(
    () => confirmedBookings.reduce((s, b) => s + (Number(b.seats) || 0), 0),
    [confirmedBookings]
  )
  const boardedSeats = useMemo(
    () =>
      confirmedBookings
        .filter((b) => b.boarded)
        .reduce((s, b) => s + (Number(b.seats) || 0), 0),
    [confirmedBookings]
  )
  const boardPct = confirmedSeats > 0 ? Math.round((boardedSeats / confirmedSeats) * 100) : 0

  const verifyCode = (rawCode) => {
    const q = rawCode.trim().toUpperCase()
    if (!q) return
    const match = bookings.find(
      (b) => b.passCode.toUpperCase() === q || b.phone === q
    )
    if (!match) {
      setScanFeedback({
        tone: 'error',
        title: `PASS NOT FOUND — ${q}`,
        detail: 'No reservation matches this pass code or phone number.',
      })
      return
    }
    if (activeTrip && match.tripId !== activeTrip.id) {
      const otherTrip = trips.find((t) => t.id === match.tripId)
      setScanFeedback({
        tone: 'error',
        title: `WRONG COACH — ${match.passengerName}`,
        detail: `Booked for ${otherTrip?.routeTitle || 'another departure'} (${
          otherTrip?.departureTime || ''
        }).`,
      })
      return
    }
    if (match.status === 'refunded') {
      setScanFeedback({
        tone: 'error',
        title: `${preset.paymentRequired ? 'CANCELLED / REFUNDED' : 'CANCELLED'} — ${match.passengerName}`,
        detail: preset.paymentRequired
          ? `Pass ${match.passCode} has been refunded and is no longer valid for boarding.`
          : `Pass ${match.passCode} has been cancelled and is no longer valid for boarding.`,
      })
      return
    }
    if (match.status === 'pending' || match.status === 'flagged') {
      setScanFeedback({
        tone: 'error',
        title: `PAYMENT NOT VERIFIED — ${match.passengerName} (${match.passCode})`,
        detail:
          match.status === 'flagged'
            ? `Flagged by Ops: ${match.flag_note || 'Callback verification required before boarding.'}`
            : 'Payment screenshot is still pending verification in Ops console.',
      })
      return
    }
    if (match.boarded) {
      setScanFeedback({
        tone: 'warn',
        title: `ALREADY BOARDED — ${match.passengerName} (${match.passCode})`,
        detail: `Duplicate scan detected — ${match.seats} seat(s) already checked in at gate.`,
      })
      return
    }

    toggleBoarded(match.id, true)
    setScanFeedback({
      tone: 'success',
      title: `BOARDED — ${match.passengerName} (${match.passCode})`,
      detail: `${match.seats} seat${match.seats === 1 ? '' : 's'} verified · Pickup: ${
        match.pickupPoint
      }.`,
    })
    onToast?.(`Checked in ${match.passengerName} (${match.passCode}).`)
  }

  const handleSimulateQrScan = () => {
    // Cycle realistically through Valid Check-In -> Already Boarded -> Payment Pending/Flagged
    const unboardedValid = departureBookings.find((b) => b.status === 'approved' && !b.boarded)
    const alreadyBoarded = departureBookings.find((b) => b.status === 'approved' && b.boarded)
    const unverified = departureBookings.find(
      (b) => b.status === 'pending' || b.status === 'flagged'
    )
    const anyUnverified = bookings.find((b) => b.status === 'pending' || b.status === 'flagged')

    const scenario = simStep % 3
    setSimStep((s) => s + 1)

    if (scenario === 0 && unboardedValid) {
      setScanInput(unboardedValid.passCode)
      verifyCode(unboardedValid.passCode)
      return
    }
    if (scenario === 1 && alreadyBoarded) {
      setScanInput(alreadyBoarded.passCode)
      verifyCode(alreadyBoarded.passCode)
      return
    }
    if (scenario === 2 && (unverified || anyUnverified)) {
      const target = unverified || anyUnverified
      setScanInput(target.passCode)
      if (activeTrip && target.tripId !== activeTrip.id) {
        setScanFeedback({
          tone: 'error',
          title: `PAYMENT NOT VERIFIED — ${target.passengerName} (${target.passCode})`,
          detail:
            target.status === 'flagged'
              ? `Flagged proof: ${target.flag_note || 'Verify payment before boarding.'}`
              : 'Payment proof is still pending Ops approval.',
        })
      } else {
        verifyCode(target.passCode)
      }
      return
    }

    // Fallback when e.g. Wedding preset has zero pending payments
    if (alreadyBoarded) {
      setScanInput(alreadyBoarded.passCode)
      verifyCode(alreadyBoarded.passCode)
    } else if (unboardedValid) {
      setScanInput(unboardedValid.passCode)
      verifyCode(unboardedValid.passCode)
    } else {
      setScanFeedback({
        tone: 'warn',
        title: 'ALL CONFIRMED PASSENGERS BOARDED',
        detail: 'Every verified passenger on this coach is checked in.',
      })
    }
  }

  const handleManualScanSubmit = (e) => {
    e.preventDefault()
    verifyCode(scanInput)
  }

  return (
    <div className="space-y-5">
      {/* Top Gate Bar: Departure Selector + Progress */}
      <div
        className="rounded-[8px] p-4 sm:p-5 space-y-4"
        style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5">
            <label
              htmlFor="gate-trip-select"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Active Boarding Coach
            </label>
            <select
              id="gate-trip-select"
              value={activeTrip?.id || ''}
              onChange={(e) => {
                setSelectedTripId(e.target.value)
                setScanFeedback(null)
              }}
              className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] font-medium text-[#F5F1E8]"
              style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#121210] text-[#F5F1E8]">
                  {t.routeTitle} · {t.departureDate} {t.departureTime}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex items-center justify-between font-mono-tabular text-[12px]">
              <span className="text-[#C8C3B8]">
                Boarded at Gate:{' '}
                <strong className="text-[#F5F1E8]">
                  {boardedSeats} / {confirmedSeats} confirmed seats
                </strong>
              </span>
              <span style={{ color: accent.hex }}>{boardPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{ width: `${boardPct}%`, backgroundColor: '#4ADE80' }}
              />
            </div>
          </div>
        </div>

        {/* Pass Code Verify Bar + Simulate QR Scan */}
        <form
          onSubmit={handleManualScanSubmit}
          className="pt-3 flex flex-col sm:flex-row gap-2.5"
          style={{ borderTop: `1px solid ${skin.hairline}` }}
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#9A948A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="gate-pass-code-input"
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder={`Enter Pass Code (e.g. ${preset.hero.floatingPass.code}) or 10-digit phone…`}
              className="w-full rounded-[6px] pl-9 pr-3 py-2.5 font-mono-tabular text-[13px] text-[#F5F1E8] placeholder:text-[#787268]"
              style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
            />
          </div>

          <div className="flex gap-2 shrink-0">
            <button
              type="submit"
              className="whitespace-nowrap rounded-[6px] px-4 py-2.5 text-[12.5px] font-semibold text-[#F5F1E8] hover:bg-white/10 cursor-pointer"
              style={{ border: `1px solid ${skin.hairlineStrong}` }}
            >
              Verify Code
            </button>

            <button
              id="btn-simulate-qr-scan"
              type="button"
              onClick={handleSimulateQrScan}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-4 py-2.5 text-[12.5px] font-semibold cursor-pointer hover:opacity-92"
              style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
            >
              <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Simulate QR Scan</span>
            </button>
          </div>
        </form>

        {/* Live Scan Alert Banner */}
        {scanFeedback && (
          <div
            id="gate-scan-feedback"
            role="status"
            className="rounded-[6px] px-4 py-3 flex items-start gap-3"
            style={{
              backgroundColor:
                scanFeedback.tone === 'success'
                  ? 'rgba(22, 101, 52, 0.28)'
                  : scanFeedback.tone === 'warn'
                    ? 'rgba(255, 255, 255, 0.09)'
                    : 'rgba(220, 38, 38, 0.18)',
              border: `1px solid ${
                scanFeedback.tone === 'success'
                  ? 'rgba(126, 200, 160, 0.45)'
                  : scanFeedback.tone === 'warn'
                    ? 'rgba(255, 255, 255, 0.28)'
                    : 'rgba(248, 113, 113, 0.48)'
              }`,
            }}
          >
            {scanFeedback.tone === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-[#7EC8A0] shrink-0 mt-0.5" aria-hidden="true" />
            ) : scanFeedback.tone === 'warn' ? (
              <AlertTriangle className="w-5 h-5 text-white/90 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="font-mono-tabular text-[12.5px] font-semibold text-[#F5F1E8]">
                {scanFeedback.title}
              </p>
              <p className="text-[12.5px] text-[#E5DFD3] mt-0.5">{scanFeedback.detail}</p>
            </div>
          </div>
        )}
      </div>

      {/* Passenger Check-In Roster */}
      <div className="space-y-2.5">
        {departureBookings.length === 0 ? (
          <div
            className="rounded-[8px] p-8 text-center text-[13.5px] text-[#9A948A]"
            style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
          >
            No active passengers on this departure yet.
          </div>
        ) : (
          departureBookings.map((b) => {
            const isApproved = b.status === 'approved'
            return (
              <div
                key={b.id}
                data-gate-pass={b.passCode}
                className="rounded-[8px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: skin.surfaceBg,
                  border: `1px solid ${
                    b.boarded ? 'rgba(126, 200, 160, 0.34)' : skin.hairline
                  }`,
                }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-[12px] font-semibold text-[#F5F1E8]">
                      {b.passCode}
                    </span>
                    <span className="text-[14.5px] font-semibold text-[#F5F1E8]">
                      {b.passengerName}
                    </span>
                    <span
                      className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-[4px]"
                      style={{
                        backgroundColor: b.boarded
                          ? 'rgba(126,200,160,0.16)'
                          : isApproved
                            ? 'rgba(255,255,255,0.08)'
                            : 'rgba(217,138,108,0.16)',
                        color: b.boarded ? '#B6E5CB' : isApproved ? '#E5DFD3' : '#F0B69F',
                      }}
                    >
                      {b.boarded ? 'Boarded' : b.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#B4AEA2]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                      {b.pickupPoint}
                    </span>
                    <span className="font-mono-tabular">
                      {b.seats} seat{b.seats === 1 ? '' : 's'}
                    </span>
                    <a
                      href={`tel:${b.phone}`}
                      className="inline-flex items-center gap-1 font-mono-tabular text-[#E5DFD3] hover:underline"
                    >
                      <Phone className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                      <span>{b.phone}</span>
                    </a>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!isApproved && !b.boarded}
                    onClick={() => {
                      toggleBoarded(b.id)
                      onToast?.(
                        !b.boarded
                          ? `Marked ${b.passengerName} boarded.`
                          : `Undid check-in for ${b.passengerName}.`
                      )
                    }}
                    className="w-full sm:w-auto whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-4 py-2.5 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    style={
                      b.boarded
                        ? {
                            backgroundColor: skin.pageBg,
                            border: `1px solid ${skin.hairlineStrong}`,
                            color: '#D4CEC2',
                          }
                        : {
                            backgroundColor: '#166534',
                            color: '#ECFDF5',
                          }
                    }
                  >
                    {b.boarded ? (
                      <>
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Undo Boarded</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isApproved ? 'Mark Boarded' : 'Awaiting Approval'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
