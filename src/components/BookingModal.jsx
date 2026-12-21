import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Camera,
  Check,
  Copy,
  ExternalLink,
  Headset,
  ImagePlus,
  Landmark,
  Loader2,
  Lock,
  Play,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'
import { supabase, uploadPaymentProof } from '../lib/supabase'
import {
  compressPaymentProofImage,
  validatePaymentProofFile,
} from '../lib/imageCompression'
import { useAuth } from '../context/AuthContext'
import {
  LUGGAGE_OPTIONS,
  buildUpiDeepLink,
  copyToClipboard,
  formatBusLabel,
  formatDateWithDay,
  formatFare,
  formatTime12h,
  getDisplayRefundPolicy,
  normalizeRouteDisplay,
} from '../lib/format'
import QrCodeCanvas from './QrCodeCanvas'
import PersonAvatar from './PersonAvatar'
import PhotoLightbox from './PhotoLightbox'
import { EmeraldConfettiBurst } from './MotionPrimitives'
import { EASE_EDITORIAL, SPRING_MODAL, SPRING_SNAPPY } from '../lib/motion'

const UNDERTAKING_POINTS = [
  {
    title: 'Third-Party Operators',
    text: 'All shuttles are operated by external travel agencies. Organizers are not liable for traffic or driver delays, route changes, mechanical/AC issues, vehicle substitutions, or operator cancellations (if a bus is cancelled before departure, your ticket fare will be refunded in full).',
  },
  {
    title: 'Travel Buffer',
    text: 'Reaching times are estimates; please choose a slot with enough buffer for your flight or train. Organizers are not liable for missed connections.',
  },
  {
    title: 'Punctuality & No-Shows',
    text: 'Buses leave on time from Main Gate. No refunds for late arrivals or missed buses.',
  },
  {
    title: 'Luggage & Payment Proof',
    text: 'Passengers are responsible for their own luggage and belongings. Duplicate or invalid payment screenshots will be cancelled.',
  },
]

const DEFAULT_CASH_INSTRUCTIONS =
  'Pay exact cash to a shuttle coordinator on campus. Your ticket will be verified once cash is received.'

function formatFileSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function BookingModal({ bus, route, config, onClose, onBooked }) {
  const { user } = useAuth()
  const prefersReduced = useReducedMotion()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const undertakingCheckboxRef = useRef(null)
  const modalBodyRef = useRef(null)
  const nameInputRef = useRef(null)
  const bitsIdInputRef = useRef(null)
  const phoneInputRef = useRef(null)
  const dropStopRef = useRef(null)
  const compressionRunRef = useRef(0)
  const copyToastTimerRef = useRef(null)

  const normalizedRoute = useMemo(
    () => normalizeRouteDisplay(route, bus?.route_id),
    [route, bus?.route_id]
  )

  const stops = normalizedRoute.stops

  const paymentMethods = useMemo(() => {
    const methods = [{ id: 'upi', label: 'UPI QR', icon: Smartphone }]
    if (config?.enable_netbanking !== false) {
      methods.push({ id: 'netbanking', label: 'Net Banking', icon: Landmark })
    }
    if (config?.enable_cash !== false) {
      methods.push({ id: 'cash', label: 'Cash', icon: Banknote })
    }
    return methods
  }, [config?.enable_netbanking, config?.enable_cash])

  const defaultName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    (user?.email ? user.email.split('@')[0] : '')

  const [step, setStep] = useState(1) // 1 = details, 2 = terms + payment, 3 = warm confirmation
  const [name, setName] = useState(defaultName)
  const [bitsId, setBitsId] = useState('')
  const [phone, setPhone] = useState('')
  const [dropStop, setDropStop] = useState(stops[0] || '')
  const [luggage, setLuggage] = useState('1 Suitcase')
  const [flightOrTrain, setFlightOrTrain] = useState('')
  const [undertakingAgreed, setUndertakingAgreed] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('upi')

  const [proofFile, setProofFile] = useState(null)
  const [proofMeta, setProofMeta] = useState(null) // { originalSize, compressedSize, width, height }
  const [proofPreviewUrl, setProofPreviewUrl] = useState('')
  const [compressing, setCompressing] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStageLabel, setUploadStageLabel] = useState('')
  const [optionalNote, setOptionalNote] = useState('')
  const [copiedField, setCopiedField] = useState('') // '' | 'upi' | 'account' | 'ifsc'
  const [copyToast, setCopyToast] = useState(null) // { id, message }
  const [qrImgFailed, setQrImgFailed] = useState(false)
  const [error, setError] = useState('')
  const [errorShakeKey, setErrorShakeKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [mediaPreviewOpen, setMediaPreviewOpen] = useState(false)

  const triggerError = useCallback((message) => {
    setError(message)
    setErrorShakeKey((prev) => prev + 1)
  }, [])

  const handleGoToPass = useCallback(() => {
    onClose()
    navigate('/pass', { state: { justBooked: true } })
  }, [onClose, navigate])

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl)
    }
  }, [proofPreviewUrl])

  useEffect(() => {
    return () => {
      if (copyToastTimerRef.current) clearTimeout(copyToastTimerRef.current)
    }
  }, [])

  // Close on Escape key when not submitting and lightbox isn't open
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting && !mediaPreviewOpen) {
        if (step === 3) handleGoToPass()
        else onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [submitting, mediaPreviewOpen, step, handleGoToPass, onClose])

  if (!bus) return null

  const busPhotos = Array.isArray(bus.photos) ? bus.photos.filter(Boolean) : []
  const busVideoUrl = typeof bus.video_url === 'string' ? bus.video_url.trim() : ''
  const hasBusMedia = busPhotos.length > 0 || Boolean(busVideoUrl)

  const activePaymentMethod = paymentMethods.some((m) => m.id === paymentMethod)
    ? paymentMethod
    : 'upi'
  const isCash = activePaymentMethod === 'cash'
  const isNetBanking = activePaymentMethod === 'netbanking'
  const requiresScreenshot = !isCash
  const paymentMethodHeading = isCash
    ? 'Cash'
    : isNetBanking
      ? 'Net Banking'
      : 'UPI'

  const upiId = config?.upi_id?.trim() || 'bphcshuttle@upi'
  const bankAccountName = config?.bank_account_name?.trim() || ''
  const bankName = config?.bank_name?.trim() || ''
  const bankAccountNumber = config?.bank_account_number?.trim() || ''
  const bankIfsc = (config?.bank_ifsc || '').trim().toUpperCase()
  const hasBankDetails = Boolean(
    bankAccountName || bankName || bankAccountNumber || bankIfsc
  )
  const cashInstructions =
    config?.cash_payment_instructions?.trim() || DEFAULT_CASH_INSTRUCTIONS

  const refundPolicy = getDisplayRefundPolicy(config?.refund_policy)

  const coordinator = {
    name:
      bus?.coordinator_name?.trim() ||
      config?.default_coordinator_name?.trim() ||
      'Main Gate Coordinator',
    avatar:
      bus?.coordinator_avatar?.trim() ||
      config?.default_coordinator_avatar?.trim() ||
      '',
  }

  const upiDeepLink = buildUpiDeepLink({
    upiId,
    amount: bus.fare,
    note: `BPHC Shuttle ${bus.travel_date} ${bitsId.trim().toUpperCase()}`,
  })

  const focusUndertaking = () => {
    undertakingCheckboxRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    })
    undertakingCheckboxRef.current?.focus()
  }

  const validateStep1 = () => {
    if (!name.trim()) {
      return { message: 'Please enter your full name.', ref: nameInputRef }
    }
    const cleanBitsId = bitsId.trim().toUpperCase()
    if (cleanBitsId.length < 8) {
      return {
        message: 'Please enter a valid BITS ID (e.g. 2024A7PS0123H).',
        ref: bitsIdInputRef,
      }
    }
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 10) {
      return {
        message: 'Please enter a valid 10-digit WhatsApp number.',
        ref: phoneInputRef,
      }
    }
    if (!dropStop) {
      return { message: 'Please choose a drop stop.', ref: dropStopRef }
    }
    return null
  }

  const handleNextStep = (e) => {
    e.preventDefault()
    const issue = validateStep1()
    if (issue) {
      triggerError(issue.message)
      issue.ref?.current?.focus()
      return
    }
    setError('')
    setStep(2)
    modalBodyRef.current?.scrollTo({ top: 0 })
  }

  const handleCopyText = async (field, value, label) => {
    if (!undertakingAgreed || !value) return
    const ok = await copyToClipboard(value)
    if (ok) {
      setCopiedField(field)
      setCopyToast({ id: Date.now(), message: `${label} copied` })
      if (copyToastTimerRef.current) clearTimeout(copyToastTimerRef.current)
      copyToastTimerRef.current = setTimeout(() => {
        setCopiedField((prev) => (prev === field ? '' : prev))
        setCopyToast(null)
      }, 2000)
    }
  }

  const handlePickScreenshot = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const validationError = validatePaymentProofFile(file)
    if (validationError) {
      triggerError(validationError)
      e.target.value = ''
      return
    }

    const runId = ++compressionRunRef.current
    setError('')
    setCompressing(true)

    try {
      const result = await compressPaymentProofImage(file)
      if (compressionRunRef.current !== runId) return

      const nextPreviewUrl = URL.createObjectURL(result.file)
      setProofFile(result.file)
      setProofMeta({
        originalSize: result.originalSize,
        compressedSize: result.compressedSize,
        width: result.width,
        height: result.height,
      })
      setProofPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return nextPreviewUrl
      })
    } catch (err) {
      if (compressionRunRef.current !== runId) return
      triggerError(
        err?.message || 'Could not process this screenshot. Please choose a valid image file.'
      )
      if (fileInputRef.current) fileInputRef.current.value = ''
    } finally {
      if (compressionRunRef.current === runId) {
        setCompressing(false)
      }
    }
  }

  const handleClearScreenshot = () => {
    compressionRunRef.current += 1
    setCompressing(false)
    if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl)
    setProofFile(null)
    setProofMeta(null)
    setProofPreviewUrl('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleSubmitBooking = async (e) => {
    e.preventDefault()
    if (!undertakingAgreed) {
      triggerError('Please read and agree to the booking terms above to continue.')
      focusUndertaking()
      return
    }
    if (requiresScreenshot && compressing) {
      return
    }
    if (requiresScreenshot && !proofFile) {
      triggerError(
        isNetBanking
          ? 'Please upload your Net Banking confirmation screenshot to confirm your seat.'
          : 'Please upload your UPI payment screenshot to confirm your seat.'
      )
      return
    }

    setError('')
    setSubmitting(true)
    setUploadStageLabel(isCash ? 'Confirming cash request…' : 'Uploading screenshot…')
    setUploadProgress(isCash ? 40 : 22)

    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => (prev < 68 ? prev + 9 : prev))
    }, 180)

    try {
      let storagePath = null
      if (requiresScreenshot) {
        storagePath = await uploadPaymentProof(proofFile, user.id, {
          alreadyCompressed: Boolean(proofMeta),
          onStage: (stage) => {
            if (stage === 'compressing') {
              setUploadStageLabel('Optimizing screenshot…')
              setUploadProgress(15)
            } else if (stage === 'uploading') {
              setUploadStageLabel('Uploading screenshot…')
              setUploadProgress((prev) => Math.max(prev, 32))
            }
          },
        })
      }

      clearInterval(progressTimer)
      setUploadStageLabel(isCash ? 'Saving cash booking…' : 'Confirming your seat…')
      setUploadProgress(80)

      const proofParam = isCash ? 'CASH_ON_CAMPUS' : storagePath

      const { data: bookedData, error: rpcError } = await supabase.rpc('book_seat', {
        p_bus_id: bus.id,
        p_name: name.trim(),
        p_bits_id: bitsId.trim().toUpperCase(),
        p_phone: phone.replace(/\D/g, ''),
        p_drop_stop: dropStop,
        p_luggage: luggage,
        p_flight_or_train: flightOrTrain.trim() || null,
        p_utr: optionalNote.trim() || '',
        p_payment_proof_url: proofParam,
      })

      if (rpcError) {
        throw rpcError
      }

      // Resolve new booking ID returned by book_seat and persist payment_method / cash proof null / undertaking timestamp via set_booking_meta RPC
      const bookingRow = Array.isArray(bookedData) ? bookedData[0] : bookedData
      let newBookingId =
        typeof bookedData === 'string'
          ? bookedData
          : bookingRow?.id || bookingRow?.booking_id || null

      if (!newBookingId && typeof bookingRow === 'object' && bookingRow?.pass_code) {
        const { data: byPass } = await supabase
          .from('shuttle_bookings')
          .select('id')
          .eq('pass_code', bookingRow.pass_code)
          .maybeSingle()
        if (byPass?.id) newBookingId = byPass.id
      }

      if (!newBookingId && user?.id) {
        const { data: latestRow } = await supabase
          .from('shuttle_bookings')
          .select('id')
          .eq('user_id', user.id)
          .eq('bus_id', bus.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (latestRow?.id) newBookingId = latestRow.id
      }

      if (newBookingId) {
        const { error: metaErr } = await supabase.rpc('set_booking_meta', {
          p_booking_id: newBookingId,
          p_payment_method: activePaymentMethod,
        })
        if (metaErr) {
          console.warn('set_booking_meta failed:', metaErr)
        }
      }

      setUploadProgress(96)
      if (onBooked) {
        await onBooked()
      } else {
        await supabase.rpc('get_live_bus_stats')
      }

      setUploadProgress(100)
      setStep(3)
    } catch (err) {
      triggerError(
        err?.message ||
          'Could not complete your booking. Please try again or check seat availability.'
      )
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      clearInterval(progressTimer)
      setSubmitting(false)
      setUploadProgress(0)
      setUploadStageLabel('')
    }
  }

  const useUploadedQr = Boolean(config?.qr_url?.trim()) && !qrImgFailed

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 dark:bg-black/75 backdrop-blur-[2px] p-0 sm:p-4 overscroll-contain"
      onClick={submitting ? undefined : step === 3 ? handleGoToPass : onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING_MODAL}
        className="w-full sm:max-w-[470px] max-h-[92svh] flex flex-col bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E0D6] dark:border-[#2A2926] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3.5 border-b border-[#EFECE4] dark:border-[#2A2926] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-[12px] font-semibold uppercase tracking-wider text-[#0F6E4A] dark:text-[#10B981] bg-[#E8F5EE] dark:bg-[#10B981]/15 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                  {step === 3 ? 'Seat Locked' : `Step ${step} of 2`}
                </span>
                <span className="text-[12px] text-[#52504A] dark:text-[#A39F96] truncate">
                  {step === 1
                    ? 'Passenger Details'
                    : step === 2
                      ? 'Terms & Payment'
                      : isCash
                        ? 'Cash Request Saved'
                        : 'Verification Queued'}
                </span>
              </div>
              <h2
                id="booking-modal-title"
                className="text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1.5 truncate"
              >
                {bus.boarding_point || 'BITS Main Gate'} → {normalizedRoute.name}
              </h2>
              <p className="font-mono-tabular text-[12px] text-[#52504A] dark:text-[#A39F96] mt-0.5">
                {formatBusLabel(bus)} · {formatDateWithDay(bus.travel_date)} ·{' '}
                {formatTime12h(bus.departure_time)} · {formatFare(bus.fare)}
              </p>

              {(bus.agency_name || hasBusMedia) && step !== 3 && (
                <div className="mt-2 flex items-center justify-between gap-2 flex-wrap">
                  {bus.agency_name && (
                    <span className="text-[12px] text-[#52504A] dark:text-[#A39F96] truncate">
                      Operated by{' '}
                      <strong className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                        {bus.agency_name}
                      </strong>
                      {bus.vehicle_type ? ` · ${bus.vehicle_type}` : ''}
                    </span>
                  )}

                  {hasBusMedia && (
                    <button
                      id="btn-booking-view-media"
                      type="button"
                      onClick={() => setMediaPreviewOpen(true)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] cursor-pointer"
                    >
                      {busVideoUrl ? (
                        <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                      ) : (
                        <Camera className="w-3 h-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>View Bus Photos &amp; Video</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={step === 3 ? handleGoToPass : onClose}
              className="p-1.5 rounded-lg text-[#52504A] dark:text-[#A39F96] hover:bg-[#FAF8F4] dark:hover:bg-[#22211F] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] disabled:opacity-40 cursor-pointer shrink-0"
              aria-label="Close booking modal"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div ref={modalBodyRef} className="overflow-y-auto overscroll-contain px-5 py-4 flex-1">
          <AnimatePresence initial={false}>
            {error && (
              <motion.div
                key={`err-${errorShakeKey}`}
                role="alert"
                aria-live="assertive"
                initial={{ opacity: 0, y: -4 }}
                animate={
                  prefersReduced
                    ? { opacity: 1, y: 0 }
                    : { opacity: 1, y: 0, x: [0, -7, 7, -5, 5, -2, 0] }
                }
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.36, ease: EASE_EDITORIAL }}
                className="mb-4 flex items-start gap-2 rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 px-3.5 py-2.5 text-[13px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            {step === 3 ? (
              <motion.div
                key="booking-step-3"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
                className="py-3 text-center space-y-5"
              >
                <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                  <EmeraldConfettiBurst active />
                  <motion.div
                    aria-hidden="true"
                    initial={prefersReduced ? { opacity: 1 } : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_SNAPPY}
                    className="relative z-10 w-14 h-14 rounded-2xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981] flex items-center justify-center"
                  >
                    <svg
                      className="w-7 h-7"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <motion.path
                        d="M5 13l4.5 4.5L19 7.5"
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{
                          delay: 0.12,
                          duration: prefersReduced ? 0.01 : 0.42,
                          ease: EASE_EDITORIAL,
                        }}
                      />
                    </svg>
                  </motion.div>
                </div>

                <div>
                  <h3 className="text-[20px] font-bold text-[#141413] dark:text-[#F4F2EC] [text-wrap:pretty]">
                    {isCash ? 'Cash request received!' : 'Your seat is reserved!'}
                  </h3>
                  <p className="font-mono-tabular text-[12px] text-[#52504A] dark:text-[#A39F96] mt-1">
                    {name.trim()} · {bitsId.trim().toUpperCase()} · {dropStop}
                  </p>
                </div>

                {/* Warm Human Note with Gate Coordinator's Circular Avatar */}
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] p-4 text-left flex items-start gap-3">
                  <PersonAvatar
                    src={coordinator.avatar}
                    name={coordinator.name}
                    size="sm"
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <p className="text-[13.5px] leading-relaxed text-[#141413] dark:text-[#F4F2EC] font-medium [text-wrap:pretty]">
                      {isCash
                        ? `“Seat reserved — pay ${formatFare(bus.fare)} in cash to a campus coordinator so we can verify your ticket and unlock your bus WhatsApp group.”`
                        : '“Seat locked — we’ll verify your payment screenshot shortly and unlock your bus WhatsApp group.”'}
                    </p>
                    <p className="text-[12px] text-[#52504A] dark:text-[#A39F96] mt-1.5">
                      — {coordinator.name}, Gate Coordinator
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoToPass}
                  className="group w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14.5px] py-3.5 px-5 active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 cursor-pointer"
                >
                  <span>Open My Boarding Pass</span>
                  <ArrowRight
                    className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </motion.div>
            ) : step === 1 ? (
              <motion.form
                key="booking-step-1"
                id="booking-step1-form"
                onSubmit={handleNextStep}
                noValidate
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                className="space-y-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="booking-full-name"
                      className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1"
                    >
                      Full Name <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                    </label>
                    <input
                      ref={nameInputRef}
                      id="booking-full-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Sharma"
                      className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 text-[14px] text-[#141413] dark:text-[#F4F2EC] placeholder:text-[#78756C] dark:placeholder:text-[#7E7B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/25 dark:focus-visible:ring-[#F4F2EC]/25 focus-visible:border-[#141413] dark:focus-visible:border-[#F4F2EC]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="booking-bits-email"
                      className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1"
                    >
                      BITS Email
                    </label>
                    <input
                      id="booking-bits-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      spellCheck={false}
                      readOnly
                      value={user?.email || ''}
                      className="w-full rounded-xl border border-[#EAE8E0] dark:border-[#232220] bg-[#FAF8F4] dark:bg-[#121211] px-3 py-2.5 font-mono-tabular text-[12.5px] text-[#52504A] dark:text-[#A39F96] cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/20 dark:focus-visible:ring-[#F4F2EC]/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="booking-bits-id"
                      className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1"
                    >
                      BITS ID <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                    </label>
                    <input
                      ref={bitsIdInputRef}
                      id="booking-bits-id"
                      name="bits_id"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      required
                      value={bitsId}
                      onChange={(e) => setBitsId(e.target.value.toUpperCase())}
                      placeholder="2024A7PS0123H"
                      maxLength={16}
                      className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 font-mono-tabular text-[13.5px] uppercase text-[#141413] dark:text-[#F4F2EC] placeholder:text-[#78756C] dark:placeholder:text-[#7E7B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/25 dark:focus-visible:ring-[#F4F2EC]/25 focus-visible:border-[#141413] dark:focus-visible:border-[#F4F2EC]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="booking-phone"
                      className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1"
                    >
                      WhatsApp Number (10 digits){' '}
                      <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                    </label>
                    <input
                      ref={phoneInputRef}
                      id="booking-phone"
                      name="tel"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="9876543210"
                      className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 font-mono-tabular text-[14px] text-[#141413] dark:text-[#F4F2EC] placeholder:text-[#78756C] dark:placeholder:text-[#7E7B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/25 dark:focus-visible:ring-[#F4F2EC]/25 focus-visible:border-[#141413] dark:focus-visible:border-[#F4F2EC]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-drop-stop"
                    className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1"
                  >
                    Drop Stop <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <select
                    ref={dropStopRef}
                    id="booking-drop-stop"
                    name="drop_stop"
                    value={dropStop}
                    onChange={(e) => setDropStop(e.target.value)}
                    className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 text-[14px] text-[#141413] dark:text-[#F4F2EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/25 dark:focus-visible:ring-[#F4F2EC]/25 focus-visible:border-[#141413] dark:focus-visible:border-[#F4F2EC]"
                  >
                    {stops.map((stop) => (
                      <option
                        key={stop}
                        value={stop}
                        className="bg-white dark:bg-[#1E1E1C] text-[#141413] dark:text-[#F4F2EC]"
                      >
                        {stop}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span
                    id="booking-luggage-label"
                    className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1.5"
                  >
                    Luggage Estimate
                  </span>
                  <div
                    role="group"
                    aria-labelledby="booking-luggage-label"
                    className="grid grid-cols-2 gap-2"
                  >
                    {LUGGAGE_OPTIONS.map((opt) => {
                      const active = luggage === opt
                      return (
                        <button
                          key={opt}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLuggage(opt)}
                          className={`rounded-xl px-3 py-2 text-[13px] font-medium border text-left whitespace-nowrap transition-[background-color,border-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer ${
                            active
                              ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] border-[#141413] dark:border-[#F4F2EC]'
                              : 'bg-[#FAF8F4] dark:bg-[#1E1E1C] text-[#4A4842] dark:text-[#B8B5AC] border-[#E4E0D6] dark:border-[#2A2926] hover:border-[#C5C2B7] dark:hover:border-[#3D3C38]'
                          }`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-flight-train"
                    className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1"
                  >
                    Flight / Train #{' '}
                    <span className="text-[#52504A] dark:text-[#A39F96] font-normal">(optional)</span>
                  </label>
                  <input
                    id="booking-flight-train"
                    name="flight_or_train"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={flightOrTrain}
                    onChange={(e) => setFlightOrTrain(e.target.value)}
                    placeholder="e.g. 6E 2145 or 12723 Telangana Exp"
                    className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 text-[14px] text-[#141413] dark:text-[#F4F2EC] placeholder:text-[#78756C] dark:placeholder:text-[#7E7B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/25 dark:focus-visible:ring-[#F4F2EC]/25 focus-visible:border-[#141413] dark:focus-visible:border-[#F4F2EC]"
                  />
                </div>

                {/* Simple Refund Assurance Note */}
                <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] px-3.5 py-2.5 flex items-start gap-2">
                  <ShieldCheck
                    className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="text-[12px] leading-relaxed text-[#52504A] dark:text-[#A39F96] [text-wrap:pretty]">
                    {refundPolicy}
                  </p>
                </div>
              </motion.form>
            ) : (
              <motion.form
                key="booking-step-2"
                id="booking-step2-form"
                onSubmit={handleSubmitBooking}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 14 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                className="space-y-4"
              >
                {/* Exact Fare Banner */}
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold uppercase tracking-wider text-[#52504A] dark:text-[#A39F96]">
                      Amount Payable via {paymentMethodHeading}
                    </p>
                    <p className="font-mono-tabular text-[28px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-tight mt-0.5">
                      {formatFare(bus.fare)}
                    </p>
                  </div>
                  <div className="text-right text-[12px] text-[#52504A] dark:text-[#A39F96] shrink-0">
                    <p className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                      {bitsId.toUpperCase()}
                    </p>
                    <p>{dropStop}</p>
                  </div>
                </div>

                {/* Mandatory Booking Terms & Undertaking Card (Right above Payment Section) */}
                <div
                  className={`rounded-2xl border p-3.5 space-y-2.5 transition-colors duration-200 ${
                    undertakingAgreed
                      ? 'bg-[#F3F8F5]/75 dark:bg-[#10B981]/10 border-[#B8DFCD] dark:border-[#10B981]/40'
                      : 'bg-[#FAF8F4] dark:bg-[#1E1E1C] border-[#E4E0D6] dark:border-[#2A2926]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ShieldCheck
                        className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                        aria-hidden="true"
                      />
                      <h3 className="text-[12px] font-bold uppercase tracking-wider text-[#141413] dark:text-[#F4F2EC] truncate">
                        Booking Terms &amp; Undertaking
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap font-mono-tabular text-[12px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                        undertakingAgreed
                          ? 'bg-[#E8F5EE] dark:bg-[#10B981]/20 border-[#B8DFCD] dark:border-[#10B981]/45 text-[#0F6E4A] dark:text-[#10B981]'
                          : 'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border-[#F5D399] dark:border-[#F59E0B]/40 text-[#92400E] dark:text-[#F59E0B]'
                      }`}
                    >
                      {undertakingAgreed ? 'Agreed' : 'Required'}
                    </span>
                  </div>

                  <ul className="space-y-1.5 text-[12px] leading-relaxed text-[#4A4842] dark:text-[#C5C2B8]">
                    {UNDERTAKING_POINTS.map((item) => (
                      <li key={item.title} className="flex items-start gap-2">
                        <span
                          className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                            {item.title}:
                          </strong>{' '}
                          {item.text}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <label
                    htmlFor="checkbox-undertaking"
                    className="flex items-start gap-2.5 pt-2.5 border-t border-[#E4E0D6] dark:border-[#2A2926] cursor-pointer select-none"
                  >
                    <span className="relative mt-0.5 flex items-center justify-center shrink-0">
                      <input
                        ref={undertakingCheckboxRef}
                        id="checkbox-undertaking"
                        name="undertaking_agreed"
                        type="checkbox"
                        checked={undertakingAgreed}
                        onChange={(e) => {
                          setUndertakingAgreed(e.target.checked)
                          if (e.target.checked) setError('')
                        }}
                        className="peer sr-only"
                      />
                      <motion.span
                        aria-hidden="true"
                        animate={
                          undertakingAgreed && !prefersReduced
                            ? { scale: [0.85, 1.12, 1] }
                            : { scale: 1 }
                        }
                        transition={SPRING_SNAPPY}
                        className={`w-[20px] h-[20px] rounded-[6px] border flex items-center justify-center transition-[background-color,border-color] duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#0F6E4A] dark:peer-focus-visible:ring-[#10B981] peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:peer-focus-visible:ring-offset-[#1E1E1C] ${
                          undertakingAgreed
                            ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981] text-white dark:text-[#0E0E0D]'
                            : 'bg-white dark:bg-[#141413] border-[#C5C2B7] dark:border-[#3D3C38]'
                        }`}
                      >
                        <AnimatePresence>
                          {undertakingAgreed && (
                            <svg
                              className="w-3.5 h-3.5"
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <motion.path
                                d="M3.2 8.4L6.5 11.6L12.8 4.6"
                                initial={{ pathLength: 0, opacity: 0 }}
                                animate={{ pathLength: 1, opacity: 1 }}
                                exit={{ pathLength: 0, opacity: 0 }}
                                transition={{
                                  duration: prefersReduced ? 0.01 : 0.24,
                                  ease: EASE_EDITORIAL,
                                }}
                              />
                            </svg>
                          )}
                        </AnimatePresence>
                      </motion.span>
                    </span>
                    <span className="text-[12.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] leading-snug">
                      I have read and agree to the booking terms above.
                    </span>
                  </label>
                </div>

                {/* Payment Section — Locked & Blurred until Undertaking is Accepted */}
                <div className="relative">
                  <AnimatePresence>
                    {!undertakingAgreed && (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={focusUndertaking}
                        className="absolute inset-0 z-10 flex items-center justify-center p-4 rounded-2xl bg-[#FAF8F4]/45 dark:bg-[#0E0E0D]/50 backdrop-blur-[1.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] cursor-pointer"
                      >
                        <span className="rounded-2xl bg-white/95 dark:bg-[#171716]/95 border border-[#E4E0D6] dark:border-[#2A2926] shadow-lg px-4 py-3 flex items-center gap-2.5 max-w-[290px] text-left">
                          <span className="w-8 h-8 rounded-xl bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5D399] dark:border-[#F59E0B]/40 text-[#92400E] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                            <Lock className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <span className="text-[12.5px] font-semibold leading-snug text-[#141413] dark:text-[#F4F2EC]">
                            Agree to terms above to unlock payment
                          </span>
                        </span>
                      </motion.button>
                    )}
                  </AnimatePresence>

                  <div
                    aria-hidden={!undertakingAgreed}
                    className={`space-y-4 transition-[opacity,filter] duration-250 ${
                      undertakingAgreed
                        ? 'blur-0 opacity-100'
                        : 'blur-[5px] opacity-55 pointer-events-none select-none'
                    }`}
                  >
                    {/* 3-Tab Payment Method Segmented Selector with layoutId sliding indicator */}
                    {paymentMethods.length > 1 && (
                      <div
                        role="tablist"
                        aria-label="Payment method"
                        className={`bg-[#ECE9E1] dark:bg-[#121211] border border-[#E4E0D6] dark:border-[#2A2926] p-1 rounded-xl grid gap-1 ${
                          paymentMethods.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                        }`}
                      >
                        {paymentMethods.map((method) => {
                          const Icon = method.icon
                          const active = activePaymentMethod === method.id
                          return (
                            <button
                              key={method.id}
                              id={`payment-tab-${method.id}`}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              disabled={!undertakingAgreed || submitting}
                              tabIndex={undertakingAgreed ? 0 : -1}
                              onClick={() => {
                                setPaymentMethod(method.id)
                                setError('')
                              }}
                              className={`relative flex items-center justify-center gap-1.5 rounded-lg py-2 px-2 text-[12px] font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer disabled:opacity-60 ${
                                active
                                  ? 'text-white dark:text-[#141413]'
                                  : 'text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="booking-payment-method"
                                  transition={SPRING_SNAPPY}
                                  className="absolute inset-0 rounded-lg bg-[#141413] dark:bg-[#F4F2EC] shadow-xs"
                                />
                              )}
                              <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span className="relative z-10 truncate">{method.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {/* Copy confirmation toast */}
                    <AnimatePresence>
                      {copyToast && (
                        <motion.div
                          key={copyToast.id}
                          role="status"
                          aria-live="polite"
                          initial={{ opacity: 0, y: -4, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -4, scale: 0.97 }}
                          transition={SPRING_SNAPPY}
                          className="flex items-center justify-center gap-1.5 rounded-xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 px-3 py-1.5 text-[12px] font-semibold text-[#0F6E4A] dark:text-[#10B981]"
                        >
                          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{copyToast.message}</span>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* TAB 1: UPI QR */}
                    {activePaymentMethod === 'upi' && (
                      <div className="rounded-2xl border border-[#E4E0D6] dark:border-[#2A2926] bg-white dark:bg-[#1B1B19] p-4 flex flex-col items-center text-center">
                        <p className="text-[12px] font-semibold text-[#52504A] dark:text-[#B8B5AC] mb-3">
                          Scan with GPay, PhonePe, Paytm, or any UPI app
                        </p>

                        {/* CRITICAL: Always crisp white padded square even in Dark Mode */}
                        <div className="bg-white p-2.5 rounded-xl border border-[#E4E0D6] shadow-xs">
                          {useUploadedQr ? (
                            <img
                              src={config.qr_url}
                              alt="BPHC Shuttle UPI QR Code"
                              width={176}
                              height={176}
                              decoding="async"
                              onError={() => setQrImgFailed(true)}
                              className="w-44 h-44 object-contain rounded-lg bg-white"
                            />
                          ) : (
                            <QrCodeCanvas
                              value={upiDeepLink}
                              size={172}
                              alt="Dynamic UPI Payment QR"
                            />
                          )}
                        </div>

                        <div className="mt-3.5 w-full flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F4] dark:bg-[#141413] border border-[#E4E0D6] dark:border-[#2A2926] px-3 py-2">
                          <div className="text-left min-w-0">
                            <p className="text-[12px] uppercase tracking-wider text-[#52504A] dark:text-[#A39F96] font-semibold">
                              UPI ID
                            </p>
                            <p className="font-mono-tabular text-[13px] font-semibold text-[#141413] dark:text-[#F4F2EC] truncate">
                              {upiId}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!undertakingAgreed}
                            tabIndex={undertakingAgreed ? 0 : -1}
                            onClick={() => handleCopyText('upi', upiId, 'UPI ID')}
                            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#1E1E1C] border border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC] px-2.5 py-1.5 text-[12px] font-semibold text-[#141413] dark:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
                          >
                            {copiedField === 'upi' ? (
                              <>
                                <Check
                                  className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="text-[#0F6E4A] dark:text-[#10B981]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>

                        <a
                          href={undertakingAgreed ? upiDeepLink : undefined}
                          tabIndex={undertakingAgreed ? 0 : -1}
                          aria-disabled={!undertakingAgreed}
                          className="mt-3 w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-[#E8F5EE] dark:bg-[#10B981]/15 hover:bg-[#D9EFE2] dark:hover:bg-[#10B981]/25 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] font-semibold text-[13.5px] py-2.5 px-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981]"
                        >
                          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Open UPI App to Pay {formatFare(bus.fare)}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      </div>
                    )}

                    {/* TAB 2: NET BANKING */}
                    {activePaymentMethod === 'netbanking' && (
                      <div className="rounded-2xl border border-[#E4E0D6] dark:border-[#2A2926] bg-white dark:bg-[#1B1B19] p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFECE4] dark:border-[#2A2926]">
                          <div className="min-w-0">
                            <p className="font-mono-tabular text-[12px] font-bold uppercase tracking-[0.1em] text-[#0F6E4A] dark:text-[#10B981]">
                              IMPS / NEFT / Bank Transfer
                            </p>
                            <p className="text-[12.5px] text-[#52504A] dark:text-[#A39F96] mt-0.5">
                              Transfer exact fare and upload screenshot below
                            </p>
                          </div>
                          <span className="shrink-0 font-mono-tabular text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                            {formatFare(bus.fare)}
                          </span>
                        </div>

                        {!hasBankDetails ? (
                          <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#141413] border border-[#E4E0D6] dark:border-[#2A2926] p-3 text-[12.5px] text-[#52504A] dark:text-[#A39F96] leading-relaxed">
                            Bank details haven&apos;t been published yet. Please use UPI QR or contact a
                            coordinator on{' '}
                            <Link
                              to="/support"
                              onClick={onClose}
                              className="font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                            >
                              Support
                            </Link>
                            .
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#141413] border border-[#E4E0D6] dark:border-[#2A2926] px-3 py-2">
                                <p className="text-[12px] uppercase tracking-wider text-[#52504A] dark:text-[#A39F96] font-semibold">
                                  Account Name
                                </p>
                                <p className="text-[13px] font-semibold text-[#141413] dark:text-[#F4F2EC] mt-0.5">
                                  {bankAccountName || '—'}
                                </p>
                              </div>
                              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#141413] border border-[#E4E0D6] dark:border-[#2A2926] px-3 py-2">
                                <p className="text-[12px] uppercase tracking-wider text-[#52504A] dark:text-[#A39F96] font-semibold">
                                  Bank Name
                                </p>
                                <p className="text-[13px] font-semibold text-[#141413] dark:text-[#F4F2EC] mt-0.5">
                                  {bankName || '—'}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F4] dark:bg-[#141413] border border-[#E4E0D6] dark:border-[#2A2926] px-3 py-2">
                              <div className="min-w-0">
                                <p className="text-[12px] uppercase tracking-wider text-[#52504A] dark:text-[#A39F96] font-semibold">
                                  Account Number
                                </p>
                                <p className="font-mono-tabular text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC] truncate mt-0.5">
                                  {bankAccountNumber || '—'}
                                </p>
                              </div>
                              {bankAccountNumber && (
                                <button
                                  type="button"
                                  disabled={!undertakingAgreed}
                                  tabIndex={undertakingAgreed ? 0 : -1}
                                  onClick={() =>
                                    handleCopyText('account', bankAccountNumber, 'Account number')
                                  }
                                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#1E1E1C] border border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC] px-2.5 py-1.5 text-[12px] font-semibold text-[#141413] dark:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
                                >
                                  {copiedField === 'account' ? (
                                    <>
                                      <Check
                                        className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="text-[#0F6E4A] dark:text-[#10B981]">
                                        Copied
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F4] dark:bg-[#141413] border border-[#E4E0D6] dark:border-[#2A2926] px-3 py-2">
                              <div className="min-w-0">
                                <p className="text-[12px] uppercase tracking-wider text-[#52504A] dark:text-[#A39F96] font-semibold">
                                  IFSC Code
                                </p>
                                <p className="font-mono-tabular text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC] truncate mt-0.5">
                                  {bankIfsc || '—'}
                                </p>
                              </div>
                              {bankIfsc && (
                                <button
                                  type="button"
                                  disabled={!undertakingAgreed}
                                  tabIndex={undertakingAgreed ? 0 : -1}
                                  onClick={() => handleCopyText('ifsc', bankIfsc, 'IFSC code')}
                                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#1E1E1C] border border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC] px-2.5 py-1.5 text-[12px] font-semibold text-[#141413] dark:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
                                >
                                  {copiedField === 'ifsc' ? (
                                    <>
                                      <Check
                                        className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="text-[#0F6E4A] dark:text-[#10B981]">
                                        Copied
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 3: CASH */}
                    {activePaymentMethod === 'cash' && (
                      <div className="rounded-2xl border border-[#F5C26B] dark:border-[#F59E0B]/40 bg-[#FEF3E2]/55 dark:bg-[#F59E0B]/10 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F5D399] dark:border-[#F59E0B]/25">
                          <div className="min-w-0">
                            <p className="font-mono-tabular text-[12px] font-bold uppercase tracking-[0.1em] text-[#92400E] dark:text-[#F59E0B]">
                              Campus Cash Payment
                            </p>
                            <p className="text-[12px] text-[#52504A] dark:text-[#C5C2B8] mt-0.5">
                              No screenshot required
                            </p>
                          </div>
                          <span className="shrink-0 font-mono-tabular text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                            {formatFare(bus.fare)}
                          </span>
                        </div>

                        <p className="text-[13px] leading-relaxed text-[#141413] dark:text-[#F4F2EC] [text-wrap:pretty]">
                          {cashInstructions}
                        </p>

                        <Link
                          to="/support"
                          onClick={onClose}
                          tabIndex={undertakingAgreed ? 0 : -1}
                          className="w-full whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-white dark:bg-[#171716] hover:bg-[#FAF8F4] dark:hover:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[13px] py-2.5 px-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
                        >
                          <Headset
                            className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                            aria-hidden="true"
                          />
                          <span>Contact a Coordinator on Support</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </Link>

                        {submitting && (
                          <div className="pt-2 border-t border-[#F5D399] dark:border-[#F59E0B]/25 space-y-1.5">
                            <div className="flex items-center justify-between text-[12px] font-medium text-[#92400E] dark:text-[#F59E0B]">
                              <span>{uploadStageLabel || 'Saving cash request…'}</span>
                              <span className="font-mono-tabular font-semibold">
                                {uploadProgress}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#F5DFC0] dark:bg-[#232220] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#D97706] dark:bg-[#F59E0B] transition-[width] duration-300 ease-out"
                                style={{ width: `${Math.min(100, Math.max(12, uploadProgress))}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Required Payment Screenshot Upload (UPI QR & Net Banking only) */}
                    {requiresScreenshot && (
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor="input-payment-screenshot"
                            className="text-[12.5px] font-bold text-[#141413] dark:text-[#F4F2EC]"
                          >
                            {isNetBanking
                              ? 'Upload Payment Confirmation Screenshot'
                              : 'Upload Payment Screenshot'}{' '}
                            <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                          </label>
                          <span className="font-mono-tabular text-[12px] text-[#52504A] dark:text-[#A39F96] whitespace-nowrap shrink-0">
                            Image · Max 15MB
                          </span>
                        </div>

                        <input
                          ref={fileInputRef}
                          id="input-payment-screenshot"
                          name="payment_screenshot"
                          type="file"
                          accept="image/*"
                          disabled={!undertakingAgreed || submitting}
                          tabIndex={undertakingAgreed ? 0 : -1}
                          onChange={handlePickScreenshot}
                          className="hidden"
                        />

                        {compressing ? (
                          <div className="rounded-2xl border border-[#B8DFCD] dark:border-[#10B981]/40 bg-[#E8F5EE]/40 dark:bg-[#10B981]/10 px-4 py-5 space-y-2.5">
                            <div className="flex items-center justify-center gap-2 text-[13px] font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                              <span>Optimizing screenshot for upload…</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#D8ECE1] dark:bg-[#232220] overflow-hidden">
                              <div className="h-full w-2/3 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] animate-pulse" />
                            </div>
                          </div>
                        ) : proofFile && proofPreviewUrl ? (
                          <div className="rounded-2xl border border-[#B8DFCD] dark:border-[#10B981]/40 bg-[#E8F5EE]/45 dark:bg-[#10B981]/10 p-3 space-y-2.5">
                            <div className="flex items-center gap-3">
                              <img
                                src={proofPreviewUrl}
                                alt="Payment screenshot preview"
                                width={64}
                                height={80}
                                className="w-16 h-20 rounded-xl object-cover border border-[#CBE7D7] dark:border-[#10B981]/35 bg-white shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 text-[#0F6E4A] dark:text-[#10B981] text-[12px] font-bold">
                                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>Screenshot attached</span>
                                </div>
                                <p className="text-[12.5px] font-medium text-[#141413] dark:text-[#F4F2EC] truncate mt-0.5">
                                  {proofFile.name}
                                </p>
                                <p className="font-mono-tabular text-[12px] text-[#52504A] dark:text-[#A39F96]">
                                  {proofMeta && proofMeta.originalSize > proofMeta.compressedSize
                                    ? `${formatFileSize(proofMeta.originalSize)} → ${formatFileSize(proofFile.size)}`
                                    : formatFileSize(proofFile.size)}
                                </p>
                                <div className="mt-2 flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={!undertakingAgreed || submitting}
                                    tabIndex={undertakingAgreed ? 0 : -1}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="text-[12px] font-semibold text-[#141413] dark:text-[#F4F2EC] underline whitespace-nowrap rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer disabled:opacity-50"
                                  >
                                    Change
                                  </button>
                                  <span className="text-[#C5C2B7] dark:text-[#3D3C38]" aria-hidden="true">
                                    ·
                                  </span>
                                  <button
                                    type="button"
                                    disabled={!undertakingAgreed || submitting}
                                    tabIndex={undertakingAgreed ? 0 : -1}
                                    onClick={handleClearScreenshot}
                                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#C93B3B] dark:text-[#F87171] hover:underline whitespace-nowrap rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C93B3B] dark:focus-visible:ring-[#F87171] cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>Remove</span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            {submitting && (
                              <div className="pt-2 border-t border-[#CBE7D7] dark:border-[#10B981]/25 space-y-1.5">
                                <div className="flex items-center justify-between text-[12px] font-medium text-[#0F6E4A] dark:text-[#10B981]">
                                  <span>{uploadStageLabel || 'Uploading screenshot…'}</span>
                                  <span className="font-mono-tabular font-semibold">
                                    {uploadProgress}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[#D8ECE1] dark:bg-[#232220] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#0F6E4A] dark:bg-[#10B981] transition-[width] duration-300 ease-out"
                                    style={{ width: `${Math.min(100, Math.max(8, uploadProgress))}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!undertakingAgreed}
                            tabIndex={undertakingAgreed ? 0 : -1}
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full rounded-2xl border-[1.5px] border-dashed border-[#CFCBC0] dark:border-[#2E2D2A] hover:border-[#0F6E4A] dark:hover:border-[#10B981] bg-[#FAF8F4] dark:bg-[#1E1E1C] hover:bg-[#F3F8F5] dark:hover:bg-[#10B981]/10 px-4 py-6 flex flex-col items-center justify-center text-center gap-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] cursor-pointer"
                          >
                            <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] text-[#0F6E4A] dark:text-[#10B981] flex items-center justify-center shadow-xs">
                              <ImagePlus className="w-5 h-5" aria-hidden="true" />
                            </div>
                            <div>
                              <p className="text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                                {isNetBanking
                                  ? 'Tap to Upload Transfer Receipt'
                                  : 'Tap to Upload Payment Screenshot'}
                              </p>
                              <p className="text-[12px] text-[#52504A] dark:text-[#A39F96] mt-0.5">
                                {isNetBanking
                                  ? 'Screenshot of your IMPS / NEFT bank confirmation (max 15MB)'
                                  : 'Screenshot of your GPay / PhonePe / Paytm receipt (max 15MB)'}
                              </p>
                            </div>
                          </button>
                        )}

                        <p className="text-[12px] text-[#52504A] dark:text-[#A39F96] mt-1.5">
                          Stored privately—auto-optimized so UTR numbers stay crisp and fast to verify.
                        </p>
                      </div>
                    )}

                    {/* Optional Reference / Note */}
                    <div>
                      <label
                        htmlFor="input-utr-note"
                        className="block text-[12px] font-semibold text-[#52504A] dark:text-[#B8B5AC] mb-1"
                      >
                        {isCash ? 'Note for Coordinator' : isNetBanking ? 'Reference / UTR' : 'UTR / Note'}{' '}
                        <span className="text-[#52504A] dark:text-[#A39F96] font-normal">(optional)</span>
                      </label>
                      <input
                        id="input-utr-note"
                        name="payment_note"
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={40}
                        disabled={!undertakingAgreed}
                        tabIndex={undertakingAgreed ? 0 : -1}
                        value={optionalNote}
                        onChange={(e) => setOptionalNote(e.target.value)}
                        placeholder={
                          isCash
                            ? 'Optional bhavan / meetup note'
                            : isNetBanking
                              ? 'Optional IMPS / NEFT reference number'
                              : 'Optional UPI ref or note'
                        }
                        className="w-full rounded-xl border border-[#E4E0D6] dark:border-[#2A2926] bg-[#FAF8F4] dark:bg-[#1E1E1C] focus:bg-white dark:focus:bg-[#141413] px-3 py-2 font-mono-tabular text-[13px] text-[#141413] dark:text-[#F4F2EC] placeholder:text-[#78756C] dark:placeholder:text-[#7E7B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/25 dark:focus-visible:ring-[#F4F2EC]/25 focus-visible:border-[#141413] dark:focus-visible:border-[#F4F2EC]"
                      />
                    </div>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Footer CTA (hidden on confirmation step 3) */}
        {step !== 3 && (
          <div className="px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-[#EFECE4] dark:border-[#2A2926] bg-[#FAF8F4] dark:bg-[#131312] flex items-center justify-between gap-3 shrink-0">
            {step === 1 ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-[13.5px] font-semibold text-[#52504A] dark:text-[#A39F96] hover:bg-[#ECE9E1] dark:hover:bg-[#22211F] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="booking-step1-form"
                  className="group shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[13.5px] sm:text-[14px] px-4 sm:px-5 py-2.5 active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 cursor-pointer"
                >
                  <span>Continue to Payment</span>
                  <ArrowRight
                    className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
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
                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold text-[#52504A] dark:text-[#A39F96] hover:bg-[#ECE9E1] dark:hover:bg-[#22211F] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  form="booking-step2-form"
                  disabled={
                    submitting ||
                    !undertakingAgreed ||
                    (requiresScreenshot && (compressing || !proofFile))
                  }
                  className="shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] disabled:opacity-50 text-white dark:text-[#0E0E0D] font-semibold text-[13.5px] sm:text-[14px] px-4 sm:px-5 py-2.5 active:scale-[0.98] transition-[background-color,opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6E4A] dark:focus-visible:ring-[#10B981] focus-visible:ring-offset-2 cursor-pointer"
                >
                  {requiresScreenshot && compressing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>Optimizing…</span>
                    </>
                  ) : submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>
                        {uploadStageLabel || (isCash ? 'Confirming…' : 'Uploading & Booking…')}
                      </span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isCash ? 'Confirm Cash Request' : 'Confirm Booking'}</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </motion.div>

      {mediaPreviewOpen && hasBusMedia && (
        <PhotoLightbox
          photos={busPhotos}
          videoUrl={busVideoUrl}
          initialTab="exterior"
          title={`${formatBusLabel(bus)} · ${bus.boarding_point || 'BPHC Main Gate'} → ${normalizedRoute.name}`}
          subtitle={
            bus.agency_name
              ? `Operated by ${bus.agency_name}${bus.vehicle_type ? ` · ${bus.vehicle_type}` : ''}`
              : bus.vehicle_type || ''
          }
          onClose={() => setMediaPreviewOpen(false)}
        />
      )}
    </motion.div>
  )
}
