import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import QRCode from 'qrcode'
import { EASE_EDITORIAL } from '../../lib/motion'

export default function FloatingHeroPass({
  preset,
  skin,
  accent,
  brandName,
  onInspectPass,
}) {
  const cardRef = useRef(null)
  const prefersReduced = useReducedMotion()
  const [qrUrl, setQrUrl] = useState('')

  const rawRotateX = useMotionValue(0)
  const rawRotateY = useMotionValue(0)
  const rotateX = useSpring(rawRotateX, { stiffness: 210, damping: 24, mass: 0.65 })
  const rotateY = useSpring(rawRotateY, { stiffness: 210, damping: 24, mass: 0.65 })

  const fp = preset.hero.floatingPass
  const isWedding = preset.id === 'weddings'
  const isCharter = preset.id === 'charters'

  useEffect(() => {
    let active = true
    const payload = JSON.stringify({
      brand: brandName,
      pass: fp.code,
      route: fp.route,
    })
    QRCode.toDataURL(payload, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0C0C0B', light: '#F5F1E8' },
    })
      .then((url) => {
        if (active) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [brandName, fp.code, fp.route])

  const handlePointerMove = (e) => {
    if (prefersReduced || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    rawRotateY.set((px - 0.5) * 14)
    rawRotateX.set((0.5 - py) * 11)
  }

  const handlePointerLeave = () => {
    rawRotateX.set(0)
    rawRotateY.set(0)
  }

  const qrBlock = (
    <div className="shrink-0 rounded-[5px] bg-[#F5F1E8] p-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.4)]">
      {qrUrl ? (
        <img
          src={qrUrl}
          alt={`Boarding pass QR preview for ${fp.code}`}
          width={76}
          height={76}
          className="w-[74px] h-[74px] sm:w-[80px] sm:h-[80px] block"
        />
      ) : (
        <div className="w-[74px] h-[74px] sm:w-[80px] sm:h-[80px] bg-[#E5DFD3]" />
      )}
    </div>
  )

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.2, ease: EASE_EDITORIAL }}
      style={{ perspective: '1000px' }}
      className="w-full max-w-[374px]"
    >
      <motion.button
        ref={cardRef}
        type="button"
        onClick={() => onInspectPass?.(fp.code)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          prefersReduced
            ? {
                backgroundColor: skin.glassCardBg,
                border: `1px solid ${skin.hairlineStrong}`,
              }
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
                backgroundColor: skin.glassCardBg,
                border: `1px solid ${skin.hairlineStrong}`,
              }
        }
        className="group relative w-full text-left rounded-[8px] backdrop-blur-xl px-4 py-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.16)] overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/75"
      >
        {/* Subtle animated specular light sweep across the frosted glass */}
        <span
          aria-hidden="true"
          className="glass-sheen-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/18 to-transparent"
        />

        {/* Top hairline glow */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[1.5px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent.hex}, transparent)`,
          }}
        />

        <div className="relative z-10 flex items-center gap-3.5">
          {isWedding && qrBlock}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="whitespace-nowrap font-mono-tabular text-[10px] uppercase tracking-[0.13em] font-semibold"
                style={{ color: accent.hex }}
              >
                {isWedding ? 'Guest Pass' : 'Boarding Pass'}
              </span>

              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] uppercase tracking-[0.09em] text-[#B6E5CB] shrink-0">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] opacity-70" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#4ADE80]" />
                </span>
                {fp.statusLabel}
              </span>
            </div>

            <p
              translate="no"
              className={`text-[#F5F1E8] leading-snug truncate ${
                isCharter
                  ? 'font-mono-tabular text-[14px] font-semibold tracking-[0.03em]'
                  : 'font-sans text-[14px] font-semibold'
              }`}
            >
              {fp.route}
            </p>

            <p className="font-mono-tabular text-[11px] text-[#C8C3B8] truncate">
              {fp.meta}
            </p>

            <div className="pt-1 flex items-center justify-between gap-2 border-t border-white/10">
              <span
                translate="no"
                className="font-mono-tabular text-[11.5px] font-semibold tracking-[0.08em] text-[#F5F1E8]"
              >
                {fp.code}
              </span>
              <span className="font-mono-tabular text-[10.5px] text-[#B8B2A6] group-hover:text-white transition-colors">
                Tap to inspect →
              </span>
            </div>
          </div>

          {!isWedding && qrBlock}
        </div>
      </motion.button>
    </motion.div>
  )
}
