import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'
import {
  MAX_PAYMENT_PROOF_BYTES,
  supabase,
  uploadPaymentProof,
} from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import {
  LUGGAGE_OPTIONS,
  buildUpiDeepLink,
  copyToClipboard,
  formatDateWithDay,
  formatFare,
  formatTime12h,
} from '../lib/format'
import QrCodeCanvas from './QrCodeCanvas'

function formatFileSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function BookingModal({ bus, route, config, onClose, onBooked }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const stops = useMemo(() => {
    const list = Array.isArray(route?.stops) ? route.stops.filter(Boolean) : []
    return list.length > 0 ? list : [route?.name || 'Destination']
  }, [route])

  const defaultName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    (user?.email ? user.email.split('@')[0] : '')

  const [step, setStep] = useState(1)
  const [name, setName] = useState(defaultName)
  const [bitsId, setBitsId] = useState('')
  const [phone, setPhone] = useState('')
  const [dropStop, setDropStop] = useState(stops[0] || '')
  const [luggage, setLuggage] = useState('1 Suitcase')
  const [flightOrTrain, setFlightOrTrain] = useState('')
  const [agreed, setAgreed] = useState(false)

  const [proofFile, setProofFile] = useState(null)
  const [proofPreviewUrl, setProofPreviewUrl] = useState('')
  const [optionalNote, setOptionalNote] = useState('')
  const [copiedUpi, setCopiedUpi] = useState(false)
  const [qrImgFailed, setQrImgFailed] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl)
    }
  }, [proofPreviewUrl])

  if (!bus) return null

  const upiId = config?.upi_id?.trim() || 'bphcshuttle@upi'
  const refundPolicy =
    config?.refund_policy?.trim() ||
    'Bus confirms at 70% capacity (12 hrs before departure). 100% refund if cancelled by organizers.'

  const upiDeepLink = buildUpiDeepLink({
    upiId,
    amount: bus.fare,
    note: `BPHC Shuttle ${bus.travel_date} ${bitsId.trim().toUpperCase()}`,
  })

  const validateStep1 = () => {
    if (!name.trim()) return 'Please enter your full name.'
    const cleanBitsId = bitsId.trim().toUpperCase()
    if (cleanBitsId.length < 8) {
      return 'Please enter a valid BITS ID (e.g. 2024A7PS0123H).'
    }
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 10) {
      return 'Please enter a valid 10-digit WhatsApp number.'
    }
    if (!dropStop) return 'Please choose a drop stop.'
    if (!agreed) return 'Please agree to the confirmation & refund policy to proceed.'
    return ''
  }

  const handleNextStep = (e) => {
    e.preventDefault()
    const err = validateStep1()
    if (err) {
      setError(err)
      return
    }
    setError('')
    setStep(2)
  }

  const handleCopyUpi = async () => {
    const ok = await copyToClipboard(upiId)
    if (ok) {
      setCopiedUpi(true)
      setTimeout(() => setCopiedUpi(false), 2000)
    }
  }

  const handlePickScreenshot = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type || !file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WebP, HEIC).')
      e.target.value = ''
      return
    }

    if (file.size > MAX_PAYMENT_PROOF_BYTES) {
      setError('Screenshot exceeds 5MB limit. Please choose a smaller image.')
      e.target.value = ''
      return
    }

    setError('')
    if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl)
    setProofFile(file)
    setProofPreviewUrl(URL.createObjectURL(file))
  }

  const handleClearScreenshot = () => {
    if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl)
    setProofFile(null)
    setProofPreviewUrl('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmitBooking = async (e) => {
    e.preventDefault()
    if (!proofFile) {
      setError('Please upload your UPI payment screenshot to confirm your seat.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const storagePath = await uploadPaymentProof(proofFile, user.id)

      const { error: rpcError } = await supabase.rpc('book_seat', {
        p_bus_id: bus.id,
        p_name: name.trim(),
        p_bits_id: bitsId.trim().toUpperCase(),
        p_phone: phone.replace(/\D/g, ''),
        p_drop_stop: dropStop,
        p_luggage: luggage,
        p_flight_or_train: flightOrTrain.trim() || null,
        p_utr: optionalNote.trim() || '',
        p_payment_proof_url: storagePath,
      })

      if (rpcError) {
        throw rpcError
      }

      if (onBooked) {
        await onBooked()
      }
      onClose()
      navigate('/pass', { state: { justBooked: true } })
    } catch (err) {
      setError(
        err?.message ||
          'Could not complete your booking. Please try again or check seat availability.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const useUploadedQr = Boolean(config?.qr_url?.trim()) && !qrImgFailed

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div
        className="w-full sm:max-w-[460px] max-h-[92dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3.5 border-b border-[#EFECE4] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#0F6E4A] bg-[#E8F5EE] px-2 py-0.5 rounded-full">
                  Step {step} of 2
                </span>
                <span className="text-[12px] text-[#78756C]">
                  {step === 1 ? 'Passenger Details' : 'UPI Payment & Screenshot'}
                </span>
              </div>
              <h2
                id="booking-modal-title"
                className="text-[18px] font-bold text-[#141413] mt-1.5 truncate"
              >
                {bus.boarding_point || 'BPHC Main Gate'} → {route?.name || 'Shuttle'}
              </h2>
              <p className="font-mono-tabular text-[12px] text-[#6B6860] mt-0.5">
                {formatDateWithDay(bus.travel_date)} · {formatTime12h(bus.departure_time)} · Bus #
                {bus.bus_number || 1} · {formatFare(bus.fare)}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#6B6860] hover:bg-[#F6F5F0] hover:text-[#141413] transition cursor-pointer"
              aria-label="Close booking modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 flex-1">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl bg-[#FDECEC] border border-[#F2C2C2] px-3.5 py-2.5 text-[13px] text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 ? (
            <form id="booking-step1-form" onSubmit={handleNextStep} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2.5 text-[14px] text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                    BITS Email
                  </label>
                  <input
                    type="email"
                    readOnly
                    value={user?.email || ''}
                    className="w-full rounded-xl border border-[#EAE8E0] bg-[#F6F5F0] px-3 py-2.5 font-mono-tabular text-[12.5px] text-[#6B6860] cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                    BITS ID <span className="text-[#C93B3B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={bitsId}
                    onChange={(e) => setBitsId(e.target.value.toUpperCase())}
                    placeholder="2024A7PS0123H"
                    maxLength={16}
                    className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2.5 font-mono-tabular text-[13.5px] uppercase text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                    WhatsApp Number (10 digits) <span className="text-[#C93B3B]">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2.5 font-mono-tabular text-[14px] text-[#141413] focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                  Drop Stop <span className="text-[#C93B3B]">*</span>
                </label>
                <select
                  value={dropStop}
                  onChange={(e) => setDropStop(e.target.value)}
                  className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2.5 text-[14px] text-[#141413] focus:outline-none focus:border-[#141413]"
                >
                  {stops.map((stop) => (
                    <option key={stop} value={stop}>
                      {stop}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#4A4842] mb-1.5">
                  Luggage Estimate
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {LUGGAGE_OPTIONS.map((opt) => {
                    const active = luggage === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setLuggage(opt)}
                        className={`rounded-xl px-3 py-2 text-[13px] font-medium border text-left transition cursor-pointer ${
                          active
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-[#FAF9F5] text-[#4A4842] border-[#E4E2DA] hover:border-[#C5C2B7]'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#4A4842] mb-1">
                  Flight / Train # <span className="text-[#8A877E] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={flightOrTrain}
                  onChange={(e) => setFlightOrTrain(e.target.value)}
                  placeholder="e.g. 6E 2145 or 12723 Telangana Exp"
                  className="w-full rounded-xl border border-[#DFDDD4] bg-white px-3 py-2.5 text-[14px] text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>

              {/* Refund policy */}
              <div className="rounded-xl bg-[#F6F5F0] border border-[#E4E2DA] p-3.5 space-y-2.5">
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0F6E4A] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#4A4842]">
                      Confirmation &amp; Refund Policy
                    </p>
                    <p className="text-[12.5px] leading-relaxed text-[#5C5A52] mt-0.5">
                      {refundPolicy}
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 pt-2 border-t border-[#E4E2DA] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#0F6E4A] cursor-pointer"
                  />
                  <span className="text-[12.5px] font-medium text-[#141413]">
                    I agree to the confirmation and refund policy above.
                  </span>
                </label>
              </div>
            </form>
          ) : (
            <form id="booking-step2-form" onSubmit={handleSubmitBooking} className="space-y-4">
              {/* Exact Fare Banner */}
              <div className="rounded-2xl bg-[#F6F5F0] border border-[#E4E2DA] p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11.5px] font-semibold uppercase tracking-wider text-[#6B6860]">
                    Amount Payable via UPI
                  </p>
                  <p className="font-mono-tabular text-[28px] font-bold text-[#141413] leading-tight mt-0.5">
                    {formatFare(bus.fare)}
                  </p>
                </div>
                <div className="text-right text-[12px] text-[#6B6860]">
                  <p className="font-mono-tabular font-semibold text-[#141413]">
                    {bitsId.toUpperCase()}
                  </p>
                  <p>{dropStop}</p>
                </div>
              </div>

              {/* Dynamic UPI QR + Copyable UPI ID */}
              <div className="rounded-2xl border border-[#E4E2DA] bg-white p-4 flex flex-col items-center text-center">
                <p className="text-[12px] font-semibold text-[#5C5A52] mb-3">
                  Scan with GPay, PhonePe, Paytm, or any UPI app
                </p>

                <div className="p-2.5 rounded-2xl bg-white border border-[#E4E2DA] shadow-xs">
                  {useUploadedQr ? (
                    <img
                      src={config.qr_url}
                      alt="BPHC Shuttle UPI QR Code"
                      onError={() => setQrImgFailed(true)}
                      className="w-44 h-44 object-contain rounded-lg"
                    />
                  ) : (
                    <QrCodeCanvas
                      value={upiDeepLink}
                      size={172}
                      alt="Dynamic UPI Payment QR"
                    />
                  )}
                </div>

                <div className="mt-3.5 w-full flex items-center justify-between gap-2 rounded-xl bg-[#F6F5F0] border border-[#E4E2DA] px-3 py-2">
                  <div className="text-left min-w-0">
                    <p className="text-[10.5px] uppercase tracking-wider text-[#78756C] font-semibold">
                      UPI ID
                    </p>
                    <p className="font-mono-tabular text-[13px] font-semibold text-[#141413] truncate">
                      {upiId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-white border border-[#DFDDD4] hover:border-[#141413] px-2.5 py-1.5 text-[12px] font-semibold text-[#141413] transition cursor-pointer"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0F6E4A]" />
                        <span className="text-[#0F6E4A]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={upiDeepLink}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E8F5EE] hover:bg-[#D9EFE2] border border-[#B8DFCD] text-[#0F6E4A] font-semibold text-[13.5px] py-2.5 px-4 transition"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Open UPI App to Pay {formatFare(bus.fare)}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              {/* Required Payment Screenshot Upload */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12.5px] font-bold text-[#141413]">
                    Upload Payment Screenshot <span className="text-[#C93B3B]">*</span>
                  </label>
                  <span className="font-mono-tabular text-[11px] text-[#78756C]">
                    Image · Max 5MB
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  id="input-payment-screenshot"
                  type="file"
                  accept="image/*"
                  onChange={handlePickScreenshot}
                  className="hidden"
                />

                {proofFile && proofPreviewUrl ? (
                  <div className="rounded-2xl border border-[#B8DFCD] bg-[#E8F5EE]/45 p-3 flex items-center gap-3">
                    <img
                      src={proofPreviewUrl}
                      alt="Payment screenshot preview"
                      className="w-16 h-20 rounded-xl object-cover border border-[#CBE7D7] bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[#0F6E4A] text-[12px] font-bold">
                        <Check className="w-3.5 h-3.5" />
                        <span>Screenshot attached</span>
                      </div>
                      <p className="text-[12.5px] font-medium text-[#141413] truncate mt-0.5">
                        {proofFile.name}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-[#6B6860]">
                        {formatFileSize(proofFile.size)}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[12px] font-semibold text-[#141413] underline cursor-pointer"
                        >
                          Change
                        </button>
                        <span className="text-[#C5C2B7]">·</span>
                        <button
                          type="button"
                          onClick={handleClearScreenshot}
                          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#C93B3B] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-2xl border-[1.5px] border-dashed border-[#CFCBC0] hover:border-[#0F6E4A] bg-[#FAF9F5] hover:bg-[#F3F8F5] px-4 py-6 flex flex-col items-center justify-center text-center gap-2 transition cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#E4E2DA] text-[#0F6E4A] flex items-center justify-center shadow-xs">
                      <ImagePlus className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[13.5px] font-bold text-[#141413]">
                        Tap to Upload Payment Screenshot
                      </p>
                      <p className="text-[12px] text-[#78756C] mt-0.5">
                        Screenshot of your GPay / PhonePe / Paytm receipt (max 5MB)
                      </p>
                    </div>
                  </button>
                )}

                <p className="text-[11.5px] text-[#78756C] mt-1.5">
                  Stored privately—only BPHC Shuttle organizers can view your receipt to verify payment.
                </p>
              </div>

              {/* Optional UTR / Note */}
              <div>
                <label className="block text-[12px] font-semibold text-[#5C5A52] mb-1">
                  UTR / Note <span className="text-[#8A877E] font-normal">(optional)</span>
                </label>
                <input
                  id="input-utr-note"
                  type="text"
                  maxLength={40}
                  value={optionalNote}
                  onChange={(e) => setOptionalNote(e.target.value)}
                  placeholder="Optional UPI ref or note"
                  className="w-full rounded-xl border border-[#E4E2DA] bg-[#FAF9F5] focus:bg-white px-3 py-2 font-mono-tabular text-[13px] text-[#141413] focus:outline-none focus:border-[#141413]"
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 border-t border-[#EFECE4] bg-[#FAF9F6] flex items-center justify-between gap-3 shrink-0">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 text-[13.5px] font-semibold text-[#5C5A52] hover:bg-[#ECEAE3] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="booking-step1-form"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] hover:bg-[#262624] text-white font-semibold text-[14px] px-5 py-2.5 transition cursor-pointer"
              >
                <span>Continue to UPI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setError('')
                  setStep(1)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold text-[#5C5A52] hover:bg-[#ECEAE3] transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="submit"
                form="booking-step2-form"
                disabled={submitting || !proofFile}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6E4A] hover:bg-[#0B5A3C] disabled:opacity-50 text-white font-semibold text-[14px] px-5 py-2.5 transition cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Uploading &amp; Booking...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Confirm Booking</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
