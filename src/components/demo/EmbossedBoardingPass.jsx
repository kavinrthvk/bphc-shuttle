import { useEffect, useRef, useState } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import QRCode from 'qrcode'
import { Check, Copy, Download } from 'lucide-react'
import { formatINR } from '../../data/demoPresets'

const STATUS_META = {
  approved: {
    label: 'CONFIRMED',
    dot: '#7EC8A0',
    text: '#B6E5CB',
    border: 'rgba(126, 200, 160, 0.3)',
    bg: 'rgba(126, 200, 160, 0.08)',
  },
  pending: {
    label: 'PENDING REVIEW',
    dot: '#C8A97E',
    text: '#E6CFA8',
    border: 'rgba(200, 169, 126, 0.34)',
    bg: 'rgba(200, 169, 126, 0.09)',
  },
  flagged: {
    label: 'ACTION REQUIRED',
    dot: '#D98A6C',
    text: '#F0B69F',
    border: 'rgba(217, 138, 108, 0.36)',
    bg: 'rgba(217, 138, 108, 0.1)',
  },
  refunded: {
    label: 'REFUNDED',
    dot: '#8E887E',
    text: '#B4AEA2',
    border: 'rgba(245, 241, 232, 0.18)',
    bg: 'rgba(245, 241, 232, 0.05)',
  },
}

export default function EmbossedBoardingPass({
  booking,
  trip,
  brandName = 'YOUR BRAND',
  accentHex = '#C8A97E',
  accentRgb = '200, 169, 126',
  showActions = true,
  compact = false,
}) {
  const cardRef = useRef(null)
  const prefersReduced = useReducedMotion()
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)

  // Smooth pointer-driven 3D tilt + specular sheen coordinates
  const rawRotateX = useMotionValue(0)
  const rawRotateY = useMotionValue(0)
  const sheenX = useMotionValue(50)
  const sheenY = useMotionValue(25)
  const sheenOpacity = useMotionValue(0)

  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24, mass: 0.6 })
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24, mass: 0.6 })
  const smoothSheenX = useSpring(sheenX, { stiffness: 260, damping: 28 })
  const smoothSheenY = useSpring(sheenY, { stiffness: 260, damping: 28 })
  const smoothSheenOp = useSpring(sheenOpacity, { stiffness: 220, damping: 26 })

  const specularBg = useMotionTemplate`radial-gradient(420px circle at ${smoothSheenX}% ${smoothSheenY}%, rgba(${accentRgb}, 0.22), rgba(245, 241, 232, 0.06) 36%, transparent 72%)`

  const passCode = booking?.passCode || 'TRK-8412'
  const routeTitle = trip?.routeTitle || 'HYD → GOKARNA'
  const originCode = trip?.originCode || 'HYD'
  const destinationCode = trip?.destinationCode || 'GOKARNA'
  const departureDate = trip?.departureDate || 'Fri, 26 Dec'
  const departureTime = trip?.departureTime || '09:30 PM'
  const vehicle = trip?.vehicle || '24-Seater Volvo AC Sleeper'
  const boardingGate = trip?.boardingGate || 'Main Departure Bay'

  const passengerName = booking?.passengerName || 'Aarav Menon'
  const seats = Number(booking?.seats) || 1
  const pickupPoint = booking?.pickupPoint || trip?.pickupPoints?.[0] || 'Main Pickup'
  const amount = booking?.amount ?? trip?.price ?? 0
  const isBoarded = Boolean(booking?.boarded)
  const statusInfo = isBoarded
    ? {
        label: 'BOARDED',
        dot: '#7EC8A0',
        text: '#B6E5CB',
        border: 'rgba(126, 200, 160, 0.36)',
        bg: 'rgba(126, 200, 160, 0.12)',
      }
    : STATUS_META[booking?.status] || STATUS_META.approved

  const qrPayload = JSON.stringify({
    brand: brandName,
    pass: passCode,
    route: routeTitle,
    passenger: passengerName,
    seats,
    pickup: pickupPoint,
  })

  useEffect(() => {
    let active = true
    QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0C0C0B',
        light: '#F5F1E8',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [qrPayload])

  const handlePointerMove = (event) => {
    if (prefersReduced || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    rawRotateY.set((px - 0.5) * 14)
    rawRotateX.set((0.5 - py) * 11)
    sheenX.set(px * 100)
    sheenY.set(py * 100)
    sheenOpacity.set(1)
  }

  const handlePointerLeave = () => {
    rawRotateX.set(0)
    rawRotateY.set(0)
    sheenOpacity.set(0)
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(passCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard fallback ignored
    }
  }

  const handleDownloadPng = async () => {
    if (downloading || !qrDataUrl) return
    setDownloading(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 960
      canvas.height = 1320
      const ctx = canvas.getContext('2d')

      // Espresso-obsidian card base
      ctx.fillStyle = '#0F0F0D'
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // Architectural border hairline
      ctx.strokeStyle = 'rgba(245, 241, 232, 0.18)'
      ctx.lineWidth = 2
      ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72)

      // Top accent line
      ctx.fillStyle = accentHex
      ctx.fillRect(36, 36, canvas.width - 72, 4)

      // Brand header
      ctx.fillStyle = '#F5F1E8'
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif'
      ctx.fillText(brandName.toUpperCase(), 76, 112)

      ctx.fillStyle = accentHex
      ctx.font = '600 22px "JetBrains Mono", monospace'
      ctx.textAlign = 'right'
      ctx.fillText(statusInfo.label, canvas.width - 76, 110)
      ctx.textAlign = 'left'

      // Route codes
      ctx.fillStyle = '#F5F1E8'
      ctx.font = '500 68px "Cormorant Garamond", Georgia, serif'
      ctx.fillText(`${originCode} → ${destinationCode}`, 76, 224)

      ctx.fillStyle = '#B4AEA2'
      ctx.font = '500 24px "Plus Jakarta Sans", sans-serif'
      ctx.fillText(`${departureDate} · ${departureTime} · ${vehicle}`, 76, 272)

      // Divider hairline
      ctx.strokeStyle = 'rgba(245, 241, 232, 0.14)'
      ctx.beginPath()
      ctx.moveTo(76, 318)
      ctx.lineTo(canvas.width - 76, 318)
      ctx.stroke()

      // Metadata grid
      const drawMeta = (label, val, x, y) => {
        ctx.fillStyle = '#8A8479'
        ctx.font = '500 19px "JetBrains Mono", monospace'
        ctx.fillText(label, x, y)
        ctx.fillStyle = '#F5F1E8'
        ctx.font = '600 28px "Plus Jakarta Sans", sans-serif'
        ctx.fillText(String(val).slice(0, 26), x, y + 38)
      }

      drawMeta('PASSENGER', passengerName, 76, 372)
      drawMeta('SEATS', `${seats} ${seats === 1 ? 'Seat' : 'Seats'}`, 560, 372)
      drawMeta('PICKUP POINT', pickupPoint, 76, 476)
      drawMeta('FARE', formatINR(amount), 560, 476)
      drawMeta('BOARDING BAY', boardingGate, 76, 580)
      drawMeta('PASS CODE', passCode, 560, 580)

      // Perforation line
      ctx.save()
      ctx.setLineDash([10, 10])
      ctx.strokeStyle = 'rgba(245, 241, 232, 0.22)'
      ctx.beginPath()
      ctx.moveTo(76, 678)
      ctx.lineTo(canvas.width - 76, 678)
      ctx.stroke()
      ctx.restore()

      // QR Pad
      const qrImg = new Image()
      await new Promise((resolve, reject) => {
        qrImg.onload = resolve
        qrImg.onerror = reject
        qrImg.src = qrDataUrl
      })
      const qrSize = 380
      const qrX = (canvas.width - qrSize) / 2
      const qrY = 740
      ctx.fillStyle = '#F5F1E8'
      ctx.fillRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48)
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize)

      ctx.fillStyle = '#B4AEA2'
      ctx.font = '500 22px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(`SCAN AT BOARDING · ${passCode}`, canvas.width / 2, 1212)

      const link = document.createElement('a')
      link.download = `${passCode.toLowerCase()}-boarding-pass.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="w-full max-w-[400px] mx-auto" style={{ perspective: '1200px' }}>
      <motion.div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          prefersReduced
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        className="relative rounded-[6px] bg-gradient-to-b from-[#171614] via-[#131210] to-[#0F0F0E] border border-[#F5F1E8]/15 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(245,241,232,0.14)] overflow-hidden select-none"
      >
        {/* Top metallic champagne hairline */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full"
          style={{
            background: `linear-gradient(90deg, transparent, ${accentHex}, transparent)`,
          }}
        />

        {/* Pointer-tracking brushed champagne specular sheen */}
        {!prefersReduced && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 mix-blend-screen"
            style={{
              background: specularBg,
              opacity: smoothSheenOp,
            }}
          />
        )}

        {/* Rimowa-inspired subtle vertical milled grooves on far right edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 right-0 w-7 opacity-[0.06]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #F5F1E8 0px, #F5F1E8 1px, transparent 1px, transparent 5px)',
          }}
        />

        {/* Card Header */}
        <div className={`${compact ? 'px-5 pt-4 pb-3.5' : 'px-6 pt-5 pb-4'} border-b border-[#F5F1E8]/10`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-[3px] border flex items-center justify-center font-mono-tabular text-[11px] font-semibold shrink-0"
                style={{
                  borderColor: `rgba(${accentRgb}, 0.5)`,
                  color: accentHex,
                }}
              >
                {brandName.trim().charAt(0).toUpperCase() || 'Y'}
              </span>
              <span
                translate="no"
                className="font-mono-tabular text-[12px] font-semibold tracking-[0.14em] uppercase text-[#F5F1E8] truncate"
              >
                {brandName}
              </span>
            </div>

            <span
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold tracking-[0.08em]"
              style={{
                color: statusInfo.text,
                borderColor: statusInfo.border,
                backgroundColor: statusInfo.bg,
              }}
            >
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: statusInfo.dot }}
              />
              {statusInfo.label}
            </span>
          </div>

          {/* Monumental Route Code */}
          <div className="mt-4 flex items-baseline justify-between gap-2">
            <h3 className="font-editorial text-[34px] sm:text-[38px] leading-[0.95] tracking-[-0.02em] text-[#F5F1E8] font-medium">
              {originCode}{' '}
              <span className="italic font-normal" style={{ color: accentHex }}>
                →
              </span>{' '}
              {destinationCode}
            </h3>
            <span className="font-mono-tabular text-[12px] text-[#B4AEA2] whitespace-nowrap shrink-0">
              {departureDate}
            </span>
          </div>

          <p className="mt-1.5 text-[12.5px] text-[#B4AEA2] truncate">
            {departureTime} · {vehicle}
          </p>
        </div>

        {/* Debossed Metadata Grid */}
        <div className={`${compact ? 'px-5 py-3.5' : 'px-6 py-4'} grid grid-cols-2 gap-x-4 gap-y-3`}>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
              Passenger
            </p>
            <p className="text-[14px] font-semibold text-[#F5F1E8] truncate mt-0.5">
              {passengerName}
            </p>
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
              Allocation
            </p>
            <p className="font-mono-tabular text-[14px] font-semibold text-[#F5F1E8] mt-0.5">
              {seats} {seats === 1 ? 'Seat' : 'Seats'} · {formatINR(amount)}
            </p>
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
              Pickup Point
            </p>
            <p className="text-[13px] font-medium text-[#E5DFD3] truncate mt-0.5">{pickupPoint}</p>
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#8A8479]">
              Boarding Bay
            </p>
            <p className="text-[13px] font-medium text-[#E5DFD3] truncate mt-0.5">{boardingGate}</p>
          </div>
        </div>

        {/* Perforated Architectural Ticket Tear Line */}
        <div className="relative flex items-center h-5" aria-hidden="true">
          <span className="absolute -left-2.5 w-5 h-5 rounded-full bg-[#0C0C0B] border border-[#F5F1E8]/15" />
          <div className="w-full mx-4 border-t border-dashed border-[#F5F1E8]/16" />
          <span className="absolute -right-2.5 w-5 h-5 rounded-full bg-[#0C0C0B] border border-[#F5F1E8]/15" />
        </div>

        {/* Embossed QR Foot */}
        <div className={`${compact ? 'px-5 pb-5 pt-2' : 'px-6 pb-6 pt-2.5'} flex items-center justify-between gap-4`}>
          <div className="min-w-0 space-y-1.5">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#8A8479]">
              Boarding Code
            </p>
            <p
              translate="no"
              className="font-mono-tabular text-[22px] font-semibold tracking-[0.08em] text-[#F5F1E8]"
            >
              {passCode}
            </p>
            <p className="text-[12px] text-[#B4AEA2] leading-snug">
              Present at {boardingGate} for instant gate check-in.
            </p>
          </div>

          {/* High-contrast Alabaster QR Pad for guaranteed camera scannability */}
          <div className="shrink-0 rounded-[4px] bg-[#F5F1E8] p-2 shadow-[0_6px_20px_rgba(0,0,0,0.45)]">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Scannable boarding QR code for ${passCode}`}
                width={96}
                height={96}
                className="w-24 h-24 block"
              />
            ) : (
              <div className="w-24 h-24 bg-[#E5DFD3]" />
            )}
          </div>
        </div>
      </motion.div>

      {/* Optional Crisp Actions Bar */}
      {showActions && (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading || !qrDataUrl}
            className="whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#F5F1E8]/16 bg-[#161614] hover:bg-[#1E1D1A] hover:border-[#F5F1E8]/28 px-3.5 py-2.5 text-[12.5px] font-medium text-[#F5F1E8] active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 shrink-0" style={{ color: accentHex }} aria-hidden="true" />
            <span>{downloading ? 'Saving…' : 'Save Pass PNG'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCode}
            className="whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#F5F1E8]/16 bg-[#161614] hover:bg-[#1E1D1A] hover:border-[#F5F1E8]/28 px-3.5 py-2.5 text-[12.5px] font-medium text-[#F5F1E8] active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0 text-[#7EC8A0]" aria-hidden="true" />
                <span className="text-[#B6E5CB]">Code Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0 text-[#B4AEA2]" aria-hidden="true" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
}
