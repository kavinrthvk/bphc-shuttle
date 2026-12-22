import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import QRCode from 'qrcode'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  Copy,
  ImagePlus,
  Minus,
  Plus,
  Receipt,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { buildSampleReceiptDataUrl, formatINR } from '../../data/demoPresets'
import { useDemo } from '../../context/DemoContext'
import { EASE_EDITORIAL } from '../../lib/motion'
import EmbossedBoardingPass from './EmbossedBoardingPass'

export default function DemoBookingDrawer({ trip, onClose, onBooked }) {
  const { brand, accent, preset, skin, createBooking } = useDemo()
  const prefersReduced = useReducedMotion()

  const nameRef = useRef(null)
  const phoneRef = useRef(null)
  const fileRef = useRef(null)

  const [passengerName, setPassengerName] = useState('')
  const [phone, setPhone] = useState('')
  const [pickupPoint, setPickupPoint] = useState(trip?.pickupPoints?.[0] || '')
  const [seats, setSeats] = useState(1)
  const [paymentMode, setPaymentMode] = useState(
    preset.paymentRequired ? preset.paymentModes?.[0] || 'UPI' : 'Complimentary'
  )
  const [flightNote, setFlightNote] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [proofFileName, setProofFileName] = useState('')
  const [utr, setUtr] = useState('')
  const [upiQrUrl, setUpiQrUrl] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [error, setError] = useState('')
  const [errorKey, setErrorKey] = useState(0)
  const [confirmedBooking, setConfirmedBooking] = useState(null)

  const maxSeats = Math.max(1, Math.min(6, trip?.remainingSeats || 1))
  const totalAmount = preset.paymentRequired ? (trip?.price || 0) * seats : 0
  const needsProof =
    preset.paymentRequired && (paymentMode === 'UPI' || paymentMode === 'Net Banking')

  const upiHandle = useMemo(() => {
    const slug =
      (brand.name || 'brand')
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

  const handleCopyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(''), 1800)
    } catch {
      // Ignore clipboard failure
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
    const generatedUtr =
      paymentMode === 'Net Banking'
        ? `IMPS4356${Math.floor(10000000 + Math.random() * 89999999)}`
        : `4356${Math.floor(10000000 + Math.random() * 89999999)}`
    const url = buildSampleReceiptDataUrl({
      payerName: passengerName.trim() || 'Demo Passenger',
      amount: totalAmount,
      utr: generatedUtr,
      merchantName: brand.name || 'YOUR BRAND',
      timestamp: 'Just now',
      appName: paymentMode === 'Net Banking' ? 'IMPS Transfer' : 'UPI Direct',
    })
    setProofUrl(url)
    setProofFileName(`receipt-${generatedUtr.slice(-4)}.png`)
    setUtr(generatedUtr)
    setError('')
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const cleanName = passengerName.trim()
    const cleanPhone = phone.replace(/\D/g, '')

    if (cleanName.length < 2) {
      raiseError('Enter the full passenger name.', nameRef)
      return
    }
    if (cleanPhone.length !== 10) {
      raiseError('Enter a valid 10-digit mobile number.', phoneRef)
      return
    }
    if (needsProof && !proofUrl) {
      raiseError(
        `Upload a ${paymentMode} payment screenshot—or click "Attach Sample Receipt" below.`
      )
      return
    }

    const created = createBooking({
      tripId: trip.id,
      passengerName: cleanName,
      phone: cleanPhone,
      pickupPoint: pickupPoint || trip.pickupPoints[0],
      seats,
      paymentMode: preset.paymentRequired ? paymentMode : 'Complimentary',
      proofUrl: needsProof ? proofUrl : '',
      utr: preset.paymentRequired ? utr : '',
      flightNote: !preset.paymentRequired ? flightNote : '',
    })

    if (created) {
      setConfirmedBooking(created)
      if (onBooked) onBooked(created)
    }
  }

  const isGrotesk = skin.headingStyle === 'grotesk'

  const submitButtonLabel = !preset.paymentRequired
    ? 'Confirm Shuttle RSVP'
    : paymentMode === 'Cash'
      ? 'Confirm Cash Request'
      : paymentMode === 'Corporate Account'
        ? 'Confirm Corporate Booking'
        : 'Confirm & Issue Pass'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/76 backdrop-blur-[3px] overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-drawer-title"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
        animate={{ x: 0, opacity: 1 }}
        exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
        transition={
          prefersReduced
            ? { duration: 0.15 }
            : { type: 'spring', stiffness: 300, damping: 32 }
        }
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[500px] max-h-[94svh] sm:max-h-none sm:h-full rounded-t-[8px] sm:rounded-none flex flex-col text-[#F7F5F0] shadow-[0_0_80px_rgba(0,0,0,0.92)] overflow-hidden border-l border-t border-white/[0.11] backdrop-blur-[20px]"
        style={{ backgroundColor: skin.surfaceBg }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 flex items-start justify-between gap-3 shrink-0"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <div className="min-w-0">
            <p
              className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
              style={{ color: accent.hex }}
            >
              {confirmedBooking
                ? 'Pass Issued'
                : preset.paymentRequired
                  ? 'Seat Reservation'
                  : 'Complimentary Guest RSVP'}
            </p>
            <h2
              id="booking-drawer-title"
              className={`mt-0.5 leading-tight text-[#F5F1E8] truncate ${
                isGrotesk
                  ? 'font-sans text-[22px] font-semibold tracking-[-0.02em]'
                  : 'font-editorial text-[28px] font-medium'
              }`}
            >
              {trip.routeTitle}
            </h2>
            <p className="font-mono-tabular text-[12px] text-[#B4AEA2] mt-0.5 truncate">
              {trip.departureDate} · {trip.departureTime} · {trip.vehicle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking drawer"
            className="p-2 rounded-[6px] text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 shrink-0"
            style={{ border: `1px solid ${skin.hairline}` }}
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
                <div className="rounded-[6px] border border-[#7EC8A0]/32 bg-[#7EC8A0]/[0.08] px-4 py-3 flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#7EC8A0] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-[13px] text-[#E5DFD3] leading-relaxed">
                    <span className="font-semibold text-[#F5F1E8]">
                      {preset.paymentRequired
                        ? 'Seats locked and pass issued.'
                        : 'Guest shuttle RSVP confirmed.'}
                    </span>{' '}
                    {preset.paymentRequired
                      ? 'Keep your QR pass ready at boarding while our team confirms your receipt.'
                      : 'Present this QR pass at pickup for seamless courtyard check-in.'}
                  </div>
                </div>

                <EmbossedBoardingPass
                  booking={confirmedBooking}
                  trip={trip}
                  brand={brand}
                  accentHex={accent.hex}
                  accentRgb={accent.rgb}
                  skin={skin}
                  hidePrice={!preset.paymentRequired}
                  showActions
                  compact
                />

                <div
                  className="pt-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                  style={{ borderTop: `1px solid ${skin.hairline}` }}
                >
                  <Link
                    to={`/demo/admin?preset=${preset.id}`}
                    onClick={onClose}
                    className="flex-1 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-3 text-[13px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
                  >
                    <span>Open {preset.nav.admin}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={onClose}
                    className="whitespace-nowrap rounded-[6px] px-4 py-3 text-[13px] font-medium text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors cursor-pointer"
                    style={{ border: `1px solid ${skin.hairlineStrong}` }}
                  >
                    Back to {preset.nav.departures}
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
                      className="rounded-[6px] border border-[#D98A6C]/42 bg-[#D98A6C]/12 px-3.5 py-2.5 flex items-start gap-2 text-[13px] text-[#F0B69F]"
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
                      {preset.paymentRequired ? 'Passenger Name *' : 'Guest Name *'}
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
                      placeholder={preset.paymentRequired ? 'Aarav Menon' : 'Devika Malhotra'}
                      className="w-full rounded-[6px] px-3 py-2.5 text-[14px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairlineStrong}`,
                      }}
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
                      placeholder="9849012345"
                      className="w-full rounded-[6px] px-3 py-2.5 font-mono-tabular text-[14px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairlineStrong}`,
                      }}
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
                      className="w-full rounded-[6px] px-3 py-2.5 text-[14px] text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairlineStrong}`,
                      }}
                    >
                      {trip.pickupPoints.map((pt) => (
                        <option key={pt} value={pt} className="bg-[#121210] text-[#F5F1E8]">
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-5">
                    <span className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5">
                      {trip.effectiveShowLiveCount
                        ? `${preset.paymentRequired ? 'Seats' : 'Guests'} (${trip.remainingSeats} open)`
                        : preset.paymentRequired
                          ? 'Seat Count'
                          : 'Guest Count'}
                    </span>
                    <div
                      className="flex items-center justify-between rounded-[6px] px-2 py-1.5"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairlineStrong}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSeats((s) => Math.max(1, s - 1))}
                        disabled={seats <= 1}
                        aria-label="Decrease seats"
                        className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#B4AEA2] hover:text-[#F5F1E8] hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer"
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
                        className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#B4AEA2] hover:text-[#F5F1E8] hover:bg-white/10 disabled:opacity-35 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Paid Flow vs Zero-Payment Wedding RSVP */}
                {preset.paymentRequired ? (
                  <div className="pt-2 space-y-4">
                    {/* Payment Mode Segmented Selector */}
                    <div>
                      <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-2">
                        Payment Method
                      </p>
                      <div
                        className="grid gap-1.5 p-1 rounded-[6px]"
                        style={{
                          gridTemplateColumns: `repeat(${preset.paymentModes.length}, minmax(0, 1fr))`,
                          backgroundColor: skin.pageBg,
                          border: `1px solid ${skin.hairline}`,
                        }}
                      >
                        {preset.paymentModes.map((mode) => {
                          const active = paymentMode === mode
                          return (
                            <button
                              key={mode}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                setPaymentMode(mode)
                                setError('')
                              }}
                              className="whitespace-nowrap rounded-[4px] px-2.5 py-2 text-[12px] font-semibold transition-colors cursor-pointer"
                              style={
                                active
                                  ? { backgroundColor: skin.ctaBg, color: skin.ctaInk }
                                  : { color: '#B4AEA2' }
                              }
                            >
                              {mode}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* UPI QR Panel */}
                    {paymentMode === 'UPI' && (
                      <div
                        className="rounded-[6px] p-4"
                        style={{
                          backgroundColor: skin.pageBg,
                          border: `1px solid ${skin.hairline}`,
                        }}
                      >
                        <div
                          className="flex items-center justify-between gap-2 pb-3"
                          style={{ borderBottom: `1px solid ${skin.hairline}` }}
                        >
                          <div>
                            <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#8E887E]">
                              Direct UPI Transfer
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
                          <div className="shrink-0 rounded-[5px] bg-[#F5F1E8] p-2">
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

                            <div
                              className="flex items-center justify-between gap-2 rounded-[5px] px-2.5 py-2"
                              style={{
                                backgroundColor: skin.surfaceBg,
                                border: `1px solid ${skin.hairline}`,
                              }}
                            >
                              <span
                                translate="no"
                                className="font-mono-tabular text-[12px] text-[#F5F1E8] truncate"
                              >
                                {upiHandle}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyText('upi', upiHandle)}
                                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 text-[12px] font-medium hover:underline cursor-pointer"
                                style={{ color: accent.hex }}
                              >
                                {copiedKey === 'upi' ? (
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
                    )}

                    {/* Net Banking Transfer Details */}
                    {paymentMode === 'Net Banking' && (
                      <div
                        className="rounded-[6px] p-4 space-y-3"
                        style={{
                          backgroundColor: skin.pageBg,
                          border: `1px solid ${skin.hairline}`,
                        }}
                      >
                        <div
                          className="flex items-center justify-between pb-2.5"
                          style={{ borderBottom: `1px solid ${skin.hairline}` }}
                        >
                          <div>
                            <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#8E887E]">
                              IMPS / NEFT Bank Transfer
                            </p>
                            <p className="font-mono-tabular text-[22px] font-semibold text-[#F5F1E8] mt-0.5">
                              {formatINR(totalAmount)}
                            </p>
                          </div>
                          <Building2 className="w-5 h-5" style={{ color: accent.hex }} aria-hidden="true" />
                        </div>

                        <div className="space-y-2 text-[12.5px]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#9A948A]">Account Holder</span>
                            <span className="font-medium text-[#F5F1E8]">{brand.name}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#9A948A]">Account Number</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText('acc', '50200084912340')}
                              className="inline-flex items-center gap-1.5 font-mono-tabular text-[#F5F1E8] hover:underline cursor-pointer"
                            >
                              <span>50200084912340</span>
                              {copiedKey === 'acc' ? (
                                <Check className="w-3 h-3 text-[#7EC8A0]" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3" style={{ color: accent.hex }} aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#9A948A]">IFSC Code</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText('ifsc', 'HDFC0001204')}
                              className="inline-flex items-center gap-1.5 font-mono-tabular text-[#F5F1E8] hover:underline cursor-pointer"
                            >
                              <span>HDFC0001204</span>
                              {copiedKey === 'ifsc' ? (
                                <Check className="w-3 h-3 text-[#7EC8A0]" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3" style={{ color: accent.hex }} aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Cash / Corporate Account Panel */}
                    {(paymentMode === 'Cash' || paymentMode === 'Corporate Account') && (
                      <div
                        className="rounded-[6px] p-4 space-y-2"
                        style={{
                          backgroundColor: skin.pageBg,
                          border: `1px solid ${skin.hairline}`,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <Wallet className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
                          <p
                            className="font-mono-tabular text-[11px] uppercase tracking-[0.12em]"
                            style={{ color: accent.hex }}
                          >
                            {paymentMode === 'Cash'
                              ? 'Pay Cash at Boarding Desk'
                              : 'Corporate Billing Account'}
                          </p>
                        </div>
                        <p className="text-[13px] text-[#D4CEC2] leading-relaxed">
                          {paymentMode === 'Cash'
                            ? `No receipt upload needed now. Your seats are held and flagged for ${formatINR(
                                totalAmount
                              )} cash collection before boarding.`
                            : `No receipt upload needed. Enter your optional team / cost-center code below and your booking syncs directly to Ops Desk.`}
                        </p>
                      </div>
                    )}

                    {/* Payment Screenshot Upload (Required for UPI & Net Banking) */}
                    {needsProof && (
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
                          <div className="rounded-[6px] border border-[#7EC8A0]/36 bg-[#7EC8A0]/[0.07] p-3 flex items-center gap-3">
                            <img
                              src={proofUrl}
                              alt="Attached payment screenshot preview"
                              width={52}
                              height={68}
                              className="w-13 h-17 rounded-[4px] object-cover border border-white/15 bg-black shrink-0"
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
                            className="w-full rounded-[6px] border border-dashed px-4 py-5 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                            style={{
                              backgroundColor: skin.pageBg,
                              borderColor: skin.hairlineStrong,
                            }}
                          >
                            <ImagePlus className="w-5 h-5" style={{ color: accent.hex }} aria-hidden="true" />
                            <span className="text-[13.5px] font-medium text-[#F5F1E8]">
                              Upload {paymentMode} confirmation screenshot
                            </span>
                            <span className="text-[12px] text-[#9A948A]">
                              PNG, JPG, or WebP · or click &ldquo;Attach Sample Receipt&rdquo; above
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Optional UTR / Corporate Reference */}
                    <div>
                      <label
                        htmlFor="demo-utr-input"
                        className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
                      >
                        {paymentMode === 'Corporate Account'
                          ? 'Cost Center / PO Reference (Optional)'
                          : paymentMode === 'Cash'
                            ? 'Desk Note (Optional)'
                            : 'Transaction Reference / UTR (Optional)'}
                      </label>
                      <input
                        id="demo-utr-input"
                        name="utr"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={28}
                        value={utr}
                        onChange={(e) => setUtr(e.target.value)}
                        placeholder={
                          paymentMode === 'Corporate Account'
                            ? 'CORP-PO-8812'
                            : paymentMode === 'Cash'
                              ? 'Will pay at boarding desk'
                              : '435619824071'
                        }
                        className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                        style={{
                          backgroundColor: skin.pageBg,
                          border: `1px solid ${skin.hairline}`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  /* Wedding Shuttles: 100% Zero-Payment Complimentary RSVP */
                  <div className="pt-1 space-y-4">
                    <div>
                      <label
                        htmlFor="demo-flight-note"
                        className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
                      >
                        Flight Number / Guest Note (Optional)
                      </label>
                      <input
                        id="demo-flight-note"
                        name="flight_note"
                        type="text"
                        autoComplete="off"
                        maxLength={80}
                        value={flightNote}
                        onChange={(e) => setFlightNote(e.target.value)}
                        placeholder="Flight 6E 534 · Arriving 03:55 PM / Room 304"
                        className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                        style={{
                          backgroundColor: skin.pageBg,
                          border: `1px solid ${skin.hairlineStrong}`,
                        }}
                      />
                    </div>

                    <div
                      className="rounded-[6px] p-4 space-y-1.5"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairline}`,
                      }}
                    >
                      <p
                        className="font-mono-tabular text-[11px] uppercase tracking-[0.12em]"
                        style={{ color: accent.hex }}
                      >
                        Complimentary Celebration Shuttle
                      </p>
                      <p className="text-[13px] text-[#D4CEC2] leading-relaxed">
                        Hosted hospitality transfer for wedding guests. Confirming immediately
                        issues your scannable QR pass and updates the concierge dispatch list.
                      </p>
                    </div>
                  </div>
                )}
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Sticky Footer Submit Bar */}
        {!confirmedBooking && (
          <div
            className="px-6 py-4 flex items-center justify-between gap-3 shrink-0"
            style={{
              backgroundColor: skin.pageBg,
              borderTop: `1px solid ${skin.hairline}`,
            }}
          >
            <div className="min-w-0">
              <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] text-[#8E887E]">
                {preset.paymentRequired ? `${paymentMode} Total` : 'Guest Allocation'}
              </p>
              <p className="font-mono-tabular text-[17px] font-semibold text-[#F5F1E8] truncate">
                {preset.paymentRequired
                  ? formatINR(totalAmount)
                  : `${seats} ${seats === 1 ? 'Guest' : 'Guests'} · Complimentary`}
              </p>
            </div>

            <button
              id="btn-submit-demo-booking"
              type="submit"
              form="demo-booking-form"
              className="whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] px-5 py-3 text-[13px] font-semibold active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75 cursor-pointer shrink-0"
              style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
            >
              <span>{submitButtonLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}
