import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import QRCode from 'qrcode'
import { EASE_EDITORIAL } from '../../lib/motion'
import CursorSpotlightCard from './CursorSpotlightCard'

export default function FloatingHeroPass({
  preset,
  skin,
  brandName,
  onInspectPass,
}) {
  const prefersReduced = useReducedMotion()
  const [qrUrl, setQrUrl] = useState('')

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
      color: { dark: '#0B0B0C', light: '#F7F5F0' },
    })
      .then((url) => {
        if (active) setQrUrl(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [brandName, fp.code, fp.route])

  const qrBlock = (
    <div className="shrink-0 rounded-[6px] bg-[#F7F5F0] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.42)]">
      {qrUrl ? (
        <img
          src={qrUrl}
          alt={`Boarding pass QR preview for ${fp.code}`}
          width={76}
          height={76}
          className="w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] block"
        />
      ) : (
        <div className="w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] bg-[#E8E5DE]" />
      )}
    </div>
  )

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.22, ease: EASE_EDITORIAL }}
      className="w-full max-w-[392px]"
    >
      <CursorSpotlightCard
        enableTilt={true}
        reducedMotion={Boolean(prefersReduced)}
        className="w-full border-white/[0.12] shadow-[0_24px_64px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.14)]"
        style={{ backgroundColor: skin.glassCardBg }}
      >
        {/* 5-second diagonal specular light sheen sweep across the frosted glass */}
        <span
          aria-hidden="true"
          className="glass-sheen-sweep pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/16 to-transparent"
        />

        <button
          type="button"
          onClick={() => onInspectPass?.(fp.code)}
          className="relative z-10 w-full text-left px-4 py-3.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-xl"
        >
          <div className="flex items-center gap-4">
            {isWedding && qrBlock}

            <div className="min-w-0 flex-1 space-y-1">
              {isWedding ? (
                <>
                  <p className="text-[12.5px] sm:text-[13px] font-medium leading-snug text-[#F7F5F0]">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-white/70 block mb-0.5">
                      Guest Shuttle Pass · Complimentary
                    </span>
                    {fp.route}
                  </p>
                  <div className="pt-1.5 flex items-center justify-between gap-2 text-[11.5px] text-white/75 font-mono-tabular">
                    <span>{fp.meta}</span>
                    <span translate="no" className="text-[#F7F5F0] font-medium">
                      {fp.displayCode || fp.code}
                    </span>
                  </div>
                </>
              ) : isCharter ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#B8C0CC]">
                      Boarding Pass
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10px] uppercase tracking-[0.1em] text-[#86EFAC] shrink-0">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] opacity-70" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#4ADE80]" />
                      </span>
                      {fp.statusLabel}
                    </span>
                  </div>
                  <p
                    translate="no"
                    className="font-mono-tabular text-[17px] font-semibold tracking-[0.04em] text-white pt-0.5"
                  >
                    {fp.code}
                  </p>
                  <p className="font-mono-tabular text-[11.5px] tracking-[0.04em] text-[#E2E8F0]">
                    {fp.route}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-[#A8B2C1] pt-0.5">
                    {fp.meta}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-white/70">
                      Boarding Pass
                    </span>
                    <span
                      translate="no"
                      className="font-mono-tabular text-[10.5px] tracking-[0.08em] text-[#F7F5F0]"
                    >
                      {fp.code}
                    </span>
                  </div>
                  <p className="text-[15px] font-medium text-[#F7F5F0] tracking-[-0.01em] pt-0.5 truncate">
                    {fp.route}
                  </p>
                  <p className="text-[12px] text-white/75 truncate">{fp.meta}</p>
                </>
              )}
            </div>

            {!isWedding && qrBlock}
          </div>
        </button>
      </CursorSpotlightCard>
    </motion.div>
  )
}
