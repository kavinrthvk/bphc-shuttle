import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, Minus, Plus, UserPlus, X } from 'lucide-react'
import { formatINR } from '../../../data/demoPresets'
import { useDemo } from '../../../context/DemoContext'
import { EASE_EDITORIAL } from '../../../lib/motion'

export default function ManualBookingModal({ onClose, onCreated, defaultTripId }) {
  const { preset, skin, accent, trips, createBooking } = useDemo()
  const prefersReduced = useReducedMotion()

  const initialTrip = trips.find((t) => t.id === defaultTripId) || trips[0] || null
  const [tripId, setTripId] = useState(initialTrip?.id || '')
  const [passengerName, setPassengerName] = useState('')
  const [phone, setPhone] = useState('')
  const [pickupPoint, setPickupPoint] = useState(initialTrip?.pickupPoints?.[0] || '')
  const [seats, setSeats] = useState(1)
  const [paymentMode, setPaymentMode] = useState(
    preset.paymentRequired ? 'Cash' : 'Complimentary'
  )
  const [utr, setUtr] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const selectedTrip = trips.find((t) => t.id === tripId) || trips[0] || null
  const paymentChoices = preset.paymentRequired
    ? ['Cash', 'UPI', 'Net Banking', 'Corporate Account', 'Complimentary']
    : ['Complimentary']

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (!selectedTrip) return null

  const maxSeats = Math.max(1, Math.min(8, selectedTrip.remainingSeats || 1))
  const totalAmount =
    preset.paymentRequired && paymentMode !== 'Complimentary'
      ? (selectedTrip.price || 0) * seats
      : 0

  const handleTripChange = (nextId) => {
    setTripId(nextId)
    const found = trips.find((t) => t.id === nextId)
    if (found?.pickupPoints?.[0]) {
      setPickupPoint(found.pickupPoints[0])
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const cleanName = passengerName.trim()
    const cleanPhone = phone.replace(/\D/g, '')
    if (cleanName.length < 2) {
      setError('Enter the passenger full name.')
      return
    }
    if (cleanPhone.length !== 10) {
      setError('Enter a valid 10-digit mobile number.')
      return
    }
    if (selectedTrip.remainingSeats < seats) {
      setError(`Only ${selectedTrip.remainingSeats} seat(s) remain on this departure.`)
      return
    }

    const created = createBooking({
      tripId: selectedTrip.id,
      passengerName: cleanName,
      phone: cleanPhone,
      pickupPoint: pickupPoint || selectedTrip.pickupPoints[0],
      seats,
      paymentMode,
      utr,
      note: note || `Manual ${paymentMode} entry`,
      manual: true,
      statusOverride: 'approved',
    })

    if (created) {
      onCreated?.(created)
      onClose()
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/78 backdrop-blur-[4px] overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-booking-title"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[520px] rounded-[8px] overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.88)] text-[#F5F1E8] max-h-[92svh] flex flex-col"
        style={{
          backgroundColor: skin.surfaceBg,
          border: `1px solid ${skin.hairlineStrong}`,
        }}
      >
        <div
          className="px-5 py-4 flex items-center justify-between gap-3 shrink-0"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
            <div>
              <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.14em] text-[#9A948A]">
                Walk-In / Offline Entry
              </p>
              <h2 id="manual-booking-title" className="text-[17px] font-semibold text-[#F5F1E8]">
                Add Manual Booking
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close manual booking modal"
            className="p-2 rounded-[6px] text-[#B4AEA2] hover:text-white cursor-pointer"
            style={{ border: `1px solid ${skin.hairline}` }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-[6px] border border-[#D98A6C]/45 bg-[#D98A6C]/12 px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] text-[#F0B69F]">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="manual-trip"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Departure Coach
            </label>
            <select
              id="manual-trip"
              value={selectedTrip.id}
              onChange={(e) => handleTripChange(e.target.value)}
              className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#F5F1E8]"
              style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#121210] text-[#F5F1E8]">
                  {t.routeTitle} · {t.departureTime} ({t.remainingSeats} open)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="manual-name"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Passenger Name *
              </label>
              <input
                id="manual-name"
                type="text"
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                placeholder="Suresh Nair"
                className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
              />
            </div>

            <div>
              <label
                htmlFor="manual-phone"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Mobile Number *
              </label>
              <input
                id="manual-phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9849098765"
                className="w-full rounded-[6px] px-3 py-2.5 font-mono-tabular text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-7">
              <label
                htmlFor="manual-pickup"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Pickup Point
              </label>
              <select
                id="manual-pickup"
                value={pickupPoint}
                onChange={(e) => setPickupPoint(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
              >
                {selectedTrip.pickupPoints.map((pt) => (
                  <option key={pt} value={pt} className="bg-[#121210] text-[#F5F1E8]">
                    {pt}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-5">
              <span className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5">
                Seats ({selectedTrip.remainingSeats} left)
              </span>
              <div
                className="flex items-center justify-between rounded-[6px] px-2 py-1.5"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
              >
                <button
                  type="button"
                  onClick={() => setSeats((s) => Math.max(1, s - 1))}
                  disabled={seats <= 1}
                  aria-label="Decrease seats"
                  className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#B4AEA2] hover:text-white disabled:opacity-35 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span className="font-mono-tabular text-[15px] font-semibold">{seats}</span>
                <button
                  type="button"
                  onClick={() => setSeats((s) => Math.min(maxSeats, s + 1))}
                  disabled={seats >= maxSeats}
                  aria-label="Increase seats"
                  className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#B4AEA2] hover:text-white disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {preset.paymentRequired && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="manual-mode"
                  className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
                >
                  Payment Mode
                </label>
                <select
                  id="manual-mode"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#F5F1E8]"
                  style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
                >
                  {paymentChoices.map((mode) => (
                    <option key={mode} value={mode} className="bg-[#121210] text-[#F5F1E8]">
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="manual-utr"
                  className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
                >
                  Reference / Receipt #
                </label>
                <input
                  id="manual-utr"
                  type="text"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="CASH-DESK-01"
                  className="w-full rounded-[6px] px-3 py-2.5 font-mono-tabular text-[13px] text-[#F5F1E8] placeholder:text-[#787268]"
                  style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="manual-note"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Internal Ops Note
            </label>
            <input
              id="manual-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Collected at counter / VIP guest allocation…"
              className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268]"
              style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
            />
          </div>

          <div
            className="pt-4 flex items-center justify-between gap-3"
            style={{ borderTop: `1px solid ${skin.hairline}` }}
          >
            <div>
              <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] text-[#9A948A]">
                Instant Confirmed Seat
              </p>
              <p className="font-mono-tabular text-[16px] font-semibold text-[#F5F1E8]">
                {preset.paymentRequired ? formatINR(totalAmount) : `${seats} Complimentary`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="whitespace-nowrap rounded-[6px] px-3.5 py-2.5 text-[12.5px] font-medium text-[#B4AEA2] hover:text-white cursor-pointer"
                style={{ border: `1px solid ${skin.hairline}` }}
              >
                Cancel
              </button>
              <button
                id="btn-save-manual-booking"
                type="submit"
                className="whitespace-nowrap rounded-[6px] px-4 py-2.5 text-[12.5px] font-semibold cursor-pointer hover:opacity-92 transition-opacity"
                style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
              >
                Issue Confirmed Pass
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
