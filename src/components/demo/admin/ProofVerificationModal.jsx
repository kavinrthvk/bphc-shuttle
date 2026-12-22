import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertTriangle,
  Check,
  Flag,
  Phone,
  RotateCcw,
  Save,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { formatINR } from '../../../data/demoPresets'
import { useDemo } from '../../../context/DemoContext'
import { EASE_EDITORIAL } from '../../../lib/motion'

export default function ProofVerificationModal({ booking, trip, onClose, onToast }) {
  const {
    preset,
    skin,
    accent,
    approveBooking,
    flagBooking,
    moveBookingToRefunds,
    updateBookingDetails,
    deleteBookingSafe,
  } = useDemo()
  const prefersReduced = useReducedMotion()

  const [zoomed, setZoomed] = useState(false)
  const [seats, setSeats] = useState(booking?.seats || 1)
  const [note, setNote] = useState(booking?.note || '')
  const [showFlagPrompt, setShowFlagPrompt] = useState(false)
  const [flagReason, setFlagReason] = useState(booking?.flag_note || '')
  const [flagError, setFlagError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (!booking) return null

  const cleanSeats = Math.max(1, Math.min(8, Number(seats) || 1))
  const updatedAmount = preset.paymentRequired
    ? (trip?.price || 0) * cleanSeats
    : 0

  const handleSaveDetails = () => {
    updateBookingDetails(booking.id, {
      seats: cleanSeats,
      amount: updatedAmount,
      note: note.trim(),
    })
    onToast?.(`Saved seat & note updates for ${booking.passengerName}.`)
  }

  const handleApprove = () => {
    approveBooking(booking.id, {
      seats: cleanSeats,
      amount: updatedAmount,
      note: note.trim(),
    })
    onToast?.(`Approved ${booking.passengerName} (${booking.passCode}).`)
    onClose()
  }

  const handleFlagSubmit = () => {
    if (!flagReason.trim()) {
      setFlagError('Enter a specific reason before flagging (e.g. Blurred UTR / Amount mismatch).')
      return
    }
    flagBooking(booking.id, flagReason.trim(), {
      seats: cleanSeats,
      amount: updatedAmount,
      note: note.trim(),
    })
    onToast?.(`Flagged ${booking.passengerName} for follow-up.`)
    onClose()
  }

  const handleMoveToRefunds = () => {
    moveBookingToRefunds(booking.id, note.trim() || 'Moved to refunds queue by Ops')
    onToast?.(`Moved ${booking.passengerName} to Refunds Desk and released ${cleanSeats} seat(s).`)
    onClose()
  }

  const handleSafeDelete = () => {
    deleteBookingSafe(booking.id)
    onToast?.(`Deleted ${booking.passCode} and released ${booking.seats} seat(s) to live inventory.`)
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-[5px] overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-modal-title"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25, ease: EASE_EDITORIAL }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[920px] rounded-[8px] overflow-hidden shadow-[0_36px_100px_rgba(0,0,0,0.9)] text-[#F5F1E8] max-h-[92svh] flex flex-col"
        style={{
          backgroundColor: skin.surfaceBg,
          border: `1px solid ${skin.hairlineStrong}`,
        }}
      >
        {/* Header */}
        <div
          className="px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <div className="min-w-0">
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
              style={{ color: accent.hex }}
            >
              Side-by-Side Verification · {booking.passCode}
            </p>
            <h2 id="proof-modal-title" className="text-[19px] font-semibold text-[#F5F1E8] truncate">
              {booking.passengerName} — {trip?.routeTitle || 'Departure'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="p-2 rounded-[6px] text-[#B4AEA2] hover:text-white cursor-pointer shrink-0"
            style={{ border: `1px solid ${skin.hairline}` }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Split Panes */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Pane: Zoomable Payment Proof */}
          <div
            className="lg:col-span-6 p-5 flex flex-col justify-between gap-3"
            style={{
              backgroundColor: skin.pageBg,
              borderBottom: `1px solid ${skin.hairline}`,
              borderRight: `1px solid ${skin.hairline}`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#A49E93]">
                Uploaded Payment Receipt
              </p>
              {booking.proofUrl && (
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[11.5px] font-medium text-[#E5DFD3] hover:text-white cursor-pointer"
                  style={{ border: `1px solid ${skin.hairline}` }}
                >
                  {zoomed ? (
                    <>
                      <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Fit View</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Zoom Receipt</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {booking.proofUrl ? (
              <div
                className={`rounded-[6px] overflow-auto max-h-[460px] flex items-center justify-center p-2 bg-black/50`}
                style={{ border: `1px solid ${skin.hairline}` }}
              >
                <img
                  src={booking.proofUrl}
                  alt={`Payment proof for ${booking.passengerName}`}
                  onClick={() => setZoomed((z) => !z)}
                  className={`rounded-[4px] transition-transform duration-200 cursor-zoom-in ${
                    zoomed ? 'w-[145%] max-w-none cursor-zoom-out' : 'max-h-[420px] w-auto object-contain'
                  }`}
                />
              </div>
            ) : (
              <div
                className="flex-1 min-h-[260px] rounded-[6px] p-6 flex flex-col items-center justify-center text-center gap-2"
                style={{
                  backgroundColor: skin.surfaceBg,
                  border: `1px dashed ${skin.hairlineStrong}`,
                }}
              >
                <p className="font-mono-tabular text-[12px] uppercase tracking-[0.12em] text-[#B4AEA2]">
                  {booking.paymentMode === 'Complimentary'
                    ? 'Complimentary Guest RSVP'
                    : `No Screenshot (${booking.paymentMode})`}
                </p>
                <p className="text-[13px] text-[#9A948A] max-w-[290px]">
                  {booking.paymentMode === 'Cash'
                    ? `Collect ${formatINR(booking.amount)} in cash before approving this passenger.`
                    : booking.paymentMode === 'Corporate Account'
                      ? 'Billed against corporate account — verify PO reference on the right.'
                      : 'No payment receipt required for complimentary hospitality transfers.'}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between font-mono-tabular text-[11.5px] text-[#9A948A]">
              <span>Mode: {booking.paymentMode}</span>
              <span>UTR: {booking.utr || '—'}</span>
            </div>
          </div>

          {/* Right Pane: Metadata, Inline Edits & Actions */}
          <div className="lg:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              {/* Key Passenger Details */}
              <div className="grid grid-cols-2 gap-3 text-[13px]">
                <div
                  className="rounded-[6px] p-3"
                  style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
                >
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#8E887E]">
                    Phone / WhatsApp
                  </p>
                  <a
                    href={`tel:${booking.phone}`}
                    className="mt-1 inline-flex items-center gap-1.5 font-mono-tabular text-[13.5px] font-semibold text-[#F5F1E8] hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                    <span>{booking.phone}</span>
                  </a>
                </div>

                <div
                  className="rounded-[6px] p-3"
                  style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
                >
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#8E887E]">
                    {preset.paymentRequired ? 'Amount Payable' : 'Access Type'}
                  </p>
                  <p className="mt-1 font-mono-tabular text-[15px] font-semibold text-[#F5F1E8]">
                    {preset.paymentRequired ? formatINR(updatedAmount) : 'Complimentary'}
                  </p>
                </div>

                <div
                  className="rounded-[6px] p-3"
                  style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
                >
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#8E887E]">
                    Pickup Point
                  </p>
                  <p className="mt-1 font-medium text-[#E5DFD3] truncate">{booking.pickupPoint}</p>
                </div>

                <div
                  className="rounded-[6px] p-3"
                  style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
                >
                  <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#8E887E]">
                    Current Status
                  </p>
                  <p className="mt-1 font-mono-tabular text-[12.5px] uppercase font-semibold text-[#F5F1E8]">
                    {booking.status}
                    {booking.boarded ? ' · Boarded' : ''}
                  </p>
                </div>
              </div>

              {booking.payment_flagged && booking.flag_note && (
                <div className="rounded-[6px] border border-[#D98A6C]/45 bg-[#D98A6C]/12 px-3.5 py-2.5 text-[12.5px] text-[#F0B69F]">
                  <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] font-semibold">
                    Active Flag Reason
                  </p>
                  <p className="mt-0.5">{booking.flag_note}</p>
                </div>
              )}

              {/* Editable Seat Count & Internal Note */}
              <div className="grid grid-cols-12 gap-3 items-end">
                <div className="col-span-4">
                  <label
                    htmlFor="verify-seats-input"
                    className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
                  >
                    Seats
                  </label>
                  <input
                    id="verify-seats-input"
                    type="number"
                    min={1}
                    max={8}
                    value={seats}
                    onChange={(e) => setSeats(e.target.value)}
                    className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13.5px] text-[#F5F1E8]"
                    style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
                  />
                </div>
                <div className="col-span-8">
                  <label
                    htmlFor="verify-note-input"
                    className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
                  >
                    Verification Note
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="verify-note-input"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Add ops note…"
                      className="flex-1 min-w-0 rounded-[6px] px-3 py-2 text-[13px] text-[#F5F1E8] placeholder:text-[#787268]"
                      style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
                    />
                    <button
                      type="button"
                      onClick={handleSaveDetails}
                      title="Save seat and note edits"
                      className="shrink-0 inline-flex items-center gap-1 rounded-[6px] px-3 py-2 text-[12px] font-medium text-[#E5DFD3] hover:text-white cursor-pointer"
                      style={{ border: `1px solid ${skin.hairlineStrong}` }}
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Flag Reason Box (when flagging) */}
              {showFlagPrompt && (
                <div className="rounded-[6px] border border-[#D98A6C]/40 bg-[#D98A6C]/10 p-3.5 space-y-2.5">
                  <label
                    htmlFor="flag-reason-input"
                    className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#F0B69F]"
                  >
                    Required Flag Reason *
                  </label>
                  <input
                    id="flag-reason-input"
                    type="text"
                    value={flagReason}
                    onChange={(e) => {
                      setFlagReason(e.target.value)
                      setFlagError('')
                    }}
                    placeholder="e.g. Blurred UTR / Amount mismatch / Duplicate receipt"
                    className="w-full rounded-[6px] px-3 py-2 text-[13px] text-[#F5F1E8] placeholder:text-[#9A948A]"
                    style={{ backgroundColor: skin.pageBg, border: `1px solid rgba(217,138,108,0.45)` }}
                  />
                  {flagError && <p className="text-[12px] text-[#F0B69F]">{flagError}</p>}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFlagPrompt(false)}
                      className="rounded-[5px] px-3 py-1.5 text-[12px] text-[#B4AEA2] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      id="btn-confirm-flag-proof"
                      type="button"
                      onClick={handleFlagSubmit}
                      className="rounded-[5px] bg-[#D98A6C] text-[#140F0B] px-3 py-1.5 text-[12px] font-semibold cursor-pointer"
                    >
                      Confirm Flag
                    </button>
                  </div>
                </div>
              )}

              {/* Safe Delete Confirmation */}
              {confirmDelete && (
                <div className="rounded-[6px] border border-red-400/40 bg-red-500/10 p-3.5 space-y-2.5">
                  <p className="text-[12.5px] text-red-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Permanently remove <strong>{booking.passCode}</strong> and release{' '}
                      <strong>{booking.seats} seat(s)</strong> back to live storefront availability?
                    </span>
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-[5px] px-3 py-1.5 text-[12px] text-[#B4AEA2] hover:text-white cursor-pointer"
                    >
                      Keep Booking
                    </button>
                    <button
                      id="btn-confirm-safe-delete-booking"
                      type="button"
                      onClick={handleSafeDelete}
                      className="rounded-[5px] bg-red-500 text-white px-3 py-1.5 text-[12px] font-semibold cursor-pointer"
                    >
                      Delete &amp; Release Seats
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div
              className="pt-4 space-y-2.5"
              style={{ borderTop: `1px solid ${skin.hairline}` }}
            >
              <button
                id="btn-approve-payment"
                type="button"
                onClick={handleApprove}
                className="w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] bg-[#166534] hover:bg-[#15803D] text-[#ECFDF5] px-4 py-3 text-[13.5px] font-semibold transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{preset.paymentRequired ? 'Approve Payment' : 'Confirm Guest RSVP'}</span>
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  id="btn-flag-proof"
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false)
                    setShowFlagPrompt((v) => !v)
                  }}
                  className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 py-2.5 text-[12px] font-medium text-[#F0B69F] hover:bg-[#D98A6C]/15 transition-colors cursor-pointer"
                  style={{ border: '1px solid rgba(217, 138, 108, 0.35)' }}
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Flag Proof</span>
                </button>

                <button
                  id="btn-move-to-refunds"
                  type="button"
                  onClick={handleMoveToRefunds}
                  className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 py-2.5 text-[12px] font-medium text-[#E5DFD3] hover:bg-white/10 transition-colors cursor-pointer"
                  style={{ border: `1px solid ${skin.hairlineStrong}` }}
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>To Refunds</span>
                </button>

                <button
                  id="btn-delete-booking-safe"
                  type="button"
                  onClick={() => {
                    setShowFlagPrompt(false)
                    setConfirmDelete((v) => !v)
                  }}
                  className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 py-2.5 text-[12px] font-medium text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer"
                  style={{ border: '1px solid rgba(248, 113, 113, 0.35)' }}
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
