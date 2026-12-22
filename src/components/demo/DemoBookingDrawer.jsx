import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import QRCode from 'qrcode'
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  ImagePlus,
  Minus,
  Plus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react'
import { buildSampleReceiptDataUrl, formatINR } from '../../data/demoPresets'
import { useDemo } from '../../context/DemoContext'
import { EASE_EDITORIAL } from '../../lib/motion'
import EmbossedBoardingPass from './EmbossedBoardingPass'

export default function DemoBookingDrawer({ trip, onClose, onBooked }) {
  const { brand, accent, preset, createBooking } = useDemo()
  const prefersReduced = useReducedMotion()

  const nameRef = useRef(null)
  const phoneRef = useRef(null)
  const fileRef = useRef(null)

  const [passengerName, setPassengerName] = useState('')
  const [phone, setPhone] = useState('')
  const [pickupPoint, setPickupPoint] = useState(trip?.pickupPoints?.[0] || '')
  const [seats, setSeats] = useState(1)
  const [proofUrl, setProofUrl] = useState('')
  const [proofFileName, setProofFileName] = useState('')
  const [utr, setUtr] = useState('')
  const [upiQrUrl, setUpiQrUrl] = useState('')
  const [copiedUpi, setCopiedUpi] = useState(false)
  const [error, setError] = useState('')
  const [errorKey, setErrorKey] = useState(0)
  const [confirmedBooking, setConfirmedBooking] = useState(null)

  const maxSeats = Math.max(1, Math.min(6, trip?.remainingSeats || 1))
  const totalAmount = preset.paymentRequired ? (trip?.price || 0) * seats : 0

  const upiHandle = useMemo(() => {
    const slug = (brand.name || 'brand')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 14) || 'brand'
    return `${preset.id}@${slug}.upi`
  }, [brand.name, preset.id])

  const upiLink = useMemo(() => {
    const params = new URLSearchParams({
      pa: upiHandle,
      pn: brand.name || 'YOUR BRAND',
      am: String(totalAmount),
      cu: 'INR',
      tn: `${trip?.routeTitle || 'Trip'} (${seats} seat)`,
    })
    return `upi://pay?${params.toString()}`
  }, [upiHandle, brand.name, totalAmount, trip?.routeTitle, seats])

  useEffect(() => {
    if (!trip || !preset.paymentRequired) return undefined
    let active = true
    QRCode.toDataURL(upiLink, {
      width: 220,
      margin: 1,
      color: { dark: '#0C0C0B', light: '#F5F1E8' },
    })
      .then((url) => {
        if (active) setUpiQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [trip, preset.paymentRequired, upiLink])

  useEffect(() => {
    if (!trip) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [trip, onClose])

  if (!trip) return null

  const raiseError = (msg, focusRef) => {
    setError(msg)
    setErrorKey((k) => k + 1)
    if (focusRef?.current) {
      focusRef.current.focus()
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      raiseError('Select a valid image file (PNG, JPG, or WebP).')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      raiseError('Keep screenshot uploads under 10 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setProofUrl(String(reader.result || ''))
      setProofFileName(file.name)
      setError('')
    }
    reader.readAsDataURL(file)
  }

  const handleAttachSampleReceipt = () => {
    const generatedUtr = `4356${Math.floor(10000000 + Math.random() * 89999999)}`
    const url = buildSampleReceiptDataUrl({
      payerName: passengerName.trim() || 'Demo Passenger',
      amount: totalAmount,
      utr: generatedUtr,
      merchantName: brand.name || 'YOUR BRAND',
      timestamp: 'Just now',
      appName: 'UPI Direct',
    })
    setProofUrl(url)
    setProofFileName(`upi-receipt-${generatedUtr.slice(-4)}.png`)
    setUtr(generatedUtr)
    setError('')
  }

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiHandle)
      setCopiedUpi(true)
      setTimeout(() => setCopiedUpi(false), 1800)
    } catch {
      // Ignore clipboard failure
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const cleanName = passengerName.trim()
    const cleanPhone = phone.replace(/\D/g, '')

    if (cleanName.length < 2) {
      raiseError('Enter the passenger full name.', nameRef)
      return
    }
    if (cleanPhone.length !== 10) {
      raiseError('Enter a valid 10-digit mobile number.', phoneRef)
      return
    }
    if (preset.paymentRequired && !proofUrl) {
      raiseError('Upload a payment screenshot—or attach a sample receipt below to test.')
      return
    }

    const created = createBooking({
      tripId: trip.id,
      passengerName: cleanName,
      phone: cleanPhone,
      pickupPoint: pickupPoint || trip.pickupPoints[0],
      seats,
      proofUrl: preset.paymentRequired ? proofUrl : '',
      utr: preset.paymentRequired ? utr : '',
    })

    if (created) {
      setConfirmedBooking(created)
      if (onBooked) onBooked(created)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/75 backdrop-blur-[2px] overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-drawer-title"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
        animate={{ x: 0, opacity: 1 }}
        exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
        transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[490px] max-h-[94svh] sm:max-h-none sm:h-full bg-[#111110] border-t sm:border-t-0 sm:border-l border-[#F5F1E8]/14 rounded-t-[8px] sm:rounded-none flex flex-col text-[#F5F1E8] shadow-[0_0_80px_rgba(0,0,0,0.9)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#F5F1E8]/12 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
              style={{ color: accent.hex }}
            >
              {confirmedBooking
                ? 'Pass Issued'
                : preset.paymentRequired
                  ? 'Direct Reservation'
                  : 'Complimentary Guest RSVP'}
            </p>
            <h2
              id="booking-drawer-title"
              className="font-editorial text-[28px] leading-tight text-[#F5F1E8] mt-0.5 truncate"
            >
              {trip.routeTitle}
            </h2>
            <p className="font-mono-tabular text-[12px] text-[#B4AEA2] mt-0.5">
              {trip.departureDate} · {trip.departureTime} · {trip.vehicle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking drawer"
            className="p-2 rounded-[6px] border border-[#F5F1E8]/12 text-[#B4AEA2] hover:text-[#F5F1E8] hover:border-[#F5F1E8]/28 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5">
          <AnimatePresence mode="wait" initial={false}>
            {confirmedBooking ? (
              <motion.div
                key="confirmed-pass"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: EASE_EDITORIAL }}
                className="space-y-5"
              >
                <div className="rounded-[6px] border border-[#7EC8A0]/30 bg-[#7EC8A0]/[0.07] px-4 py-3 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#7EC8A0] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-[13px] text-[#E5DFD3] leading-relaxed">
                    <span className="font-semibold text-[#F5F1E8]">
                      {preset.paymentRequired
                        ? 'Seats locked and synced to Admin.'
                        : 'Guest RSVP confirmed immediately.'}
                    </span>{' '}
                    {preset.paymentRequired
                      ? 'Your receipt is ready for 1-click verification inside Admin Demo.'
                      : 'Present this QR pass at the pickup point for instant check-in.'}
                  </div>
                </div>

                <EmbossedBoardingPass
                  booking={confirmedBooking}
                  trip={trip}
                  brandName={brand.name}
                  accentHex={accent.hex}
                  accentRgb={accent.rgb}
                  showActions
                  compact
                />

                <div className="pt-2 border-t border-[#F5F1E8]/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <Link
                    to="/demo/admin"
                    onClick={onClose}
                    className="flex-1 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-3 text-[13px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F1E8]"
                    style={{ backgroundColor: accent.hex, color: accent.ink }}
                  >
                    <span>Verify in Admin Demo</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={onClose}
                    className="whitespace-nowrap rounded-[6px] border border-[#F5F1E8]/16 px-4 py-3 text-[13px] font-medium text-[#B4AEA2] hover:text-[#F5F1E8] hover:border-[#F5F1E8]/28 transition-colors cursor-pointer"
                  >
                    Back to Departures
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="booking-form"
                id="demo-booking-form"
                onSubmit={handleSubmit}
                noValidate
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                <AnimatePresence initial={false}>
                  {error && (
                    <motion.div
                      key={`err-${errorKey}`}
                      role="alert"
                      aria-live="assertive"
                      initial={{ opacity: 0, y: -4 }}
                      animate={
                        prefersReduced
                          ? { opacity: 1, y: 0 }
                          : { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
                      }
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.34, ease: EASE_EDITORIAL }}
                      className="rounded-[6px] border border-[#D98A6C]/40 bg-[#D98A6C]/10 px-3.5 py-2.5 flex items-start gap-2 text-[13px] text-[#F0B69F]"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{error}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Passenger Name & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="demo-passenger-name"
                      className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
                    >
                      Passenger Name *
                    </label>
                    <input
                      ref={nameRef}
                      id="demo-passenger-name"
                      name="passenger_name"
                      type="text"
                      autoComplete="name"
                      required
                      value={passengerName}
                      onChange={(e) => setPassengerName(e.target.value)}
                      placeholder="Aarav Menon…"
                      className="w-full rounded-[6px] border border-[#F5F1E8]/16 bg-[#171614] px-3 py-2.5 text-[14px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="demo-passenger-phone"
                      className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
                    >
                      Phone / WhatsApp *
                    </label>
                    <input
                      ref={phoneRef}
                      id="demo-passenger-phone"
                      name="tel"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="9849012345…"
                      className="w-full rounded-[6px] border border-[#F5F1E8]/16 bg-[#171614] px-3 py-2.5 font-mono-tabular text-[14px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                    />
                  </div>
                </div>

                {/* Pickup Point & Seat Stepper */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <div className="sm:col-span-7">
                    <label
                      htmlFor="demo-pickup-point"
                      className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
                    >
                      Pickup Point
                    </label>
                    <select
                      id="demo-pickup-point"
                      name="pickup_point"
                      value={pickupPoint}
                      onChange={(e) => setPickupPoint(e.target.value)}
                      className="w-full rounded-[6px] border border-[#F5F1E8]/16 bg-[#171614] px-3 py-2.5 text-[14px] text-[#F5F1E8] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                    >
                      {trip.pickupPoints.map((pt) => (
                        <option key={pt} value={pt} className="bg-[#171614] text-[#F5F1E8]">
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-5">
                    <span className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5">
                      Seats ({trip.remainingSeats} left)
                    </span>
                    <div className="flex items-center justify-between rounded-[6px] border border-[#F5F1E8]/16 bg-[#171614] px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => setSeats((s) => Math.max(1, s - 1))}
                        disabled={seats <= 1}
                        aria-label="Decrease seats"
                        className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#B4AEA2] hover:text-[#F5F1E8] hover:bg-[#F5F1E8]/10 disabled:opacity-35 transition-colors cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-mono-tabular text-[15px] font-semibold text-[#F5F1E8]">
                        {seats}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSeats((s) => Math.min(maxSeats, s + 1))}
                        disabled={seats >= maxSeats}
                        aria-label="Increase seats"
                        className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#B4AEA2] hover:text-[#F5F1E8] hover:bg-[#F5F1E8]/10 disabled:opacity-35 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Payment Section (Hidden completely for Wedding Shuttles complimentary preset) */}
                {preset.paymentRequired ? (
                  <div className="pt-2 space-y-4">
                    <div className="rounded-[6px] border border-[#F5F1E8]/14 bg-[#151412] p-4">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F5F1E8]/10">
                        <div>
                          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
                            Direct UPI Settlement
                          </p>
                          <p className="font-mono-tabular text-[24px] font-semibold text-[#F5F1E8] mt-0.5">
                            {formatINR(totalAmount)}
                          </p>
                        </div>
                        <span className="font-mono-tabular text-[12px] text-[#B4AEA2]">
                          {seats} × {formatINR(trip.price)}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-col sm:flex-row items-center gap-4">
                        <div className="shrink-0 rounded-[4px] bg-[#F5F1E8] p-2">
                          {upiQrUrl ? (
                            <img
                              src={upiQrUrl}
                              alt="Direct UPI Payment QR"
                              width={112}
                              height={112}
                              className="w-28 h-28 block"
                            />
                          ) : (
                            <div className="w-28 h-28 bg-[#E5DFD3]" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 w-full space-y-2.5 text-center sm:text-left">
                          <p className="text-[12.5px] text-[#B4AEA2] leading-relaxed">
                            Scan with any UPI app or transfer directly to the verified handle below.
                          </p>

                          <div className="flex items-center justify-between gap-2 rounded-[4px] border border-[#F5F1E8]/12 bg-[#0F0F0E] px-2.5 py-2">
                            <span
                              translate="no"
                              className="font-mono-tabular text-[12px] text-[#F5F1E8] truncate"
                            >
                              {upiHandle}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyUpi}
                              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 text-[12px] font-medium hover:underline cursor-pointer"
                              style={{ color: accent.hex }}
                            >
                              {copiedUpi ? (
                                <>
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" aria-hidden="true" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Screenshot Upload + 1-Tap Sample Receipt */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="demo-proof-upload"
                          className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2]"
                        >
                          Payment Screenshot *
                        </label>
                        {!proofUrl && (
                          <button
                            id="btn-attach-sample-receipt"
                            type="button"
                            onClick={handleAttachSampleReceipt}
                            className="inline-flex items-center gap-1 font-mono-tabular text-[11px] uppercase tracking-[0.08em] hover:underline cursor-pointer"
                            style={{ color: accent.hex }}
                          >
                            <Receipt className="w-3 h-3" aria-hidden="true" />
                            <span>Attach Sample Receipt</span>
                          </button>
                        )}
                      </div>

                      <input
                        ref={fileRef}
                        id="demo-proof-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />

                      {proofUrl ? (
                        <div className="rounded-[6px] border border-[#7EC8A0]/35 bg-[#7EC8A0]/[0.06] p-3 flex items-center gap-3">
                          <img
                            src={proofUrl}
                            alt="Attached payment screenshot preview"
                            width={52}
                            height={68}
                            className="w-13 h-17 rounded-[4px] object-cover border border-[#F5F1E8]/14 bg-[#0C0C0B] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold text-[#B6E5CB] flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Receipt attached</span>
                            </p>
                            <p className="font-mono-tabular text-[12px] text-[#D4CEC2] truncate mt-0.5">
                              {proofFileName || 'payment-proof.png'}
                            </p>
                            <div className="mt-1.5 flex items-center gap-3 text-[12px]">
                              <button
                                type="button"
                                onClick={() => fileRef.current?.click()}
                                className="text-[#F5F1E8] underline cursor-pointer"
                              >
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setProofUrl('')
                                  setProofFileName('')
                                }}
                                className="inline-flex items-center gap-1 text-[#F0B69F] hover:underline cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="w-full rounded-[6px] border border-dashed border-[#F5F1E8]/22 hover:border-[#F5F1E8]/42 bg-[#151412] hover:bg-[#191815] px-4 py-5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
                        >
                          <ImagePlus className="w-5 h-5" style={{ color: accent.hex }} aria-hidden="true" />
                          <span className="text-[13.5px] font-medium text-[#F5F1E8]">
                            Upload UPI payment screenshot
                          </span>
                          <span className="text-[12px] text-[#8A8479]">
                            PNG, JPG, or WebP · or click &ldquo;Attach Sample Receipt&rdquo; above
                          </span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="demo-utr-input"
                        className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
                      >
                        Reference / UTR (Optional)
                      </label>
                      <input
                        id="demo-utr-input"
                        name="utr"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={24}
                        value={utr}
                        onChange={(e) => setUtr(e.target.value)}
                        placeholder="435619824071…"
                        className="w-full rounded-[6px] border border-[#F5F1E8]/14 bg-[#171614] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[6px] border border-[#F5F1E8]/14 bg-[#151412] p-4 space-y-1.5">
                    <p
                      className="font-mono-tabular text-[11px] uppercase tracking-[0.12em]"
                      style={{ color: accent.hex }}
                    >
                      Complimentary Guest Shuttle
                    </p>
                    <p className="text-[13.5px] text-[#D4CEC2] leading-relaxed">
                      Hosted transfer with zero payment step. Confirming issues an instant scannable
                      QR pass and adds your name to the hospitality dispatch list.
                    </p>
                  </div>
                )}
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Sticky Footer Submit Bar */}
        {!confirmedBooking && (
          <div className="px-6 py-4 border-t border-[#F5F1E8]/12 bg-[#0E0E0D] flex items-center justify-between gap-3 shrink-0">
            <div>
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
                {preset.paymentRequired ? 'Total Payable' : 'Guest Allocation'}
              </p>
              <p className="font-mono-tabular text-[18px] font-semibold text-[#F5F1E8]">
                {preset.paymentRequired
                  ? formatINR(totalAmount)
                  : `${seats} ${seats === 1 ? 'Seat' : 'Seats'} · Complimentary`}
              </p>
            </div>

            <button
              id="btn-submit-demo-booking"
              type="submit"
              form="demo-booking-form"
              className="whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-5 py-3 text-[13.5px] font-semibold active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F1E8] cursor-pointer"
              style={{ backgroundColor: accent.hex, color: accent.ink }}
            >
              <span>{preset.paymentRequired ? 'Confirm & Issue Pass' : 'Confirm Guest RSVP'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}
