import { useEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Copy, ImagePlus, Link2, RotateCcw, Trash2, X } from 'lucide-react'
import { ACCENT_TINTS, DEMO_PRESETS, PRESET_ORDER } from '../../data/demoPresets'
import { useDemo } from '../../context/DemoContext'
import { EASE_EDITORIAL } from '../../lib/motion'
import BrandMark from './BrandMark'

export default function BrandCustomizerDrawer({ open, onClose }) {
  const { brand, accent, skin, activePresetId, updateBrand, setActivePreset, resetDemo } = useDemo()
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const prefersReduced = useReducedMotion()

  const logoInputRef = useRef(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [logoError, setLogoError] = useState('')

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const handleSelectPreset = (id) => {
    setActivePreset(id)
    const next = new URLSearchParams(searchParams)
    next.set('preset', id)
    setSearchParams(next, { replace: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setLogoError('Upload a PNG, JPG, SVG, or WebP logo file.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError('Keep logo uploads under 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      updateBrand({ logoImage: String(reader.result || '') })
      setLogoError('')
    }
    reader.readAsDataURL(file)
  }

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${location.pathname.startsWith('/demo/admin') ? '/' : location.pathname}?preset=${activePresetId}`
      : `/?preset=${activePresetId}`

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      // Clipboard blocked in non-HTTPS fallback
    }
  }

  const handleConfirmReset = () => {
    resetDemo()
    setConfirmReset(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
          className="fixed inset-0 z-50 flex justify-end bg-black/72 backdrop-blur-[3px] overscroll-contain"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="customizer-drawer-title"
        >
          <motion.aside
            initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            animate={{ x: 0, opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            transition={
              prefersReduced
                ? { duration: 0.15 }
                : { type: 'spring', stiffness: 300, damping: 32 }
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] h-full flex flex-col text-[#F7F5F0] shadow-[0_0_70px_rgba(0,0,0,0.88)] border-l border-white/[0.11] backdrop-blur-[20px]"
            style={{ backgroundColor: skin.surfaceBg }}
          >
            {/* Header */}
            <div
              className="px-6 py-5 flex items-center justify-between gap-3 shrink-0"
              style={{ borderBottom: `1px solid ${skin.hairline}` }}
            >
              <div>
                <p
                  className="font-mono-tabular text-[11px] uppercase tracking-[0.14em]"
                  style={{ color: accent.hex }}
                >
                  White-Label Studio
                </p>
                <h2
                  id="customizer-drawer-title"
                  className="font-editorial text-[26px] leading-tight text-[#F5F1E8] mt-0.5"
                >
                  Customize Brand
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close brand customizer"
                className="p-2 rounded-[6px] text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
                style={{ border: `1px solid ${skin.hairline}` }}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5 space-y-6">
              {/* Industry Preset Switcher (Primary Control — Removed from Navbar) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2]">
                    Storefront Preset
                  </p>
                  <button
                    id="btn-copy-preset-link"
                    type="button"
                    onClick={handleCopyShareLink}
                    className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-[0.08em] hover:underline cursor-pointer"
                    style={{ color: accent.hex }}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3 h-3" aria-hidden="true" />
                        <span>Copy Preset Link</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {PRESET_ORDER.map((id) => {
                    const item = DEMO_PRESETS[id]
                    const active = activePresetId === id
                    return (
                      <button
                        key={id}
                        id={`preset-option-${id}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectPreset(id)}
                        className="w-full rounded-[6px] p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer flex items-center gap-3"
                        style={{
                          backgroundColor: active ? skin.surfaceRaised : skin.pageBg,
                          border: `1px solid ${active ? accent.hex : skin.hairline}`,
                        }}
                      >
                        <img
                          src={item.skin.heroImage}
                          alt=""
                          aria-hidden="true"
                          className="w-14 h-11 rounded-[4px] object-cover shrink-0 border border-white/15"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-semibold text-[#F5F1E8]">
                              {item.label}
                            </span>
                            <span
                              className="font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] shrink-0"
                              style={{ color: active ? accent.hex : '#9A948A' }}
                            >
                              {item.paymentRequired ? 'Ticketed' : 'Complimentary'}
                            </span>
                          </div>
                          <p className="font-mono-tabular text-[11.5px] text-[#9A948A] truncate mt-0.5">
                            {item.trips.map((t) => t.routeTitle).join(' · ')}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>

                {/* Direct shareable link display */}
                <div
                  className="mt-2.5 rounded-[6px] px-3 py-2 flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: skin.pageBg,
                    border: `1px solid ${skin.hairline}`,
                  }}
                >
                  <span className="font-mono-tabular text-[11.5px] text-[#9A948A] truncate">
                    ?preset={activePresetId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 text-[11.5px] font-medium text-[#E5DFD3] hover:text-white cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3 h-3 text-[#7EC8A0]" aria-hidden="true" />
                        <span className="text-[#B6E5CB]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-[#9A948A]" aria-hidden="true" />
                        <span>Copy Shareable URL</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Brand Identity Inputs */}
              <div className="pt-5 space-y-4" style={{ borderTop: `1px solid ${skin.hairline}` }}>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2]">
                  Client Identity
                </p>

                <div>
                  <label
                    htmlFor="wl-brand-name"
                    className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#9A948A] mb-1.5"
                  >
                    Brand Name
                  </label>
                  <input
                    id="wl-brand-name"
                    name="brand_name"
                    type="text"
                    autoComplete="off"
                    maxLength={32}
                    value={brand.name}
                    onChange={(e) => updateBrand({ name: e.target.value })}
                    placeholder="YOUR BRAND"
                    className="w-full rounded-[6px] px-3.5 py-2.5 text-[14px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                    style={{
                      backgroundColor: skin.pageBg,
                      border: `1px solid ${skin.hairlineStrong}`,
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="wl-brand-tagline"
                    className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#9A948A] mb-1.5"
                  >
                    Tagline
                  </label>
                  <input
                    id="wl-brand-tagline"
                    name="brand_tagline"
                    type="text"
                    autoComplete="off"
                    maxLength={72}
                    value={brand.tagline}
                    onChange={(e) => updateBrand({ tagline: e.target.value })}
                    placeholder="Direct departures. Verified boarding."
                    className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                    style={{
                      backgroundColor: skin.pageBg,
                      border: `1px solid ${skin.hairlineStrong}`,
                    }}
                  />
                </div>

                {/* Logo Initials or Image Upload */}
                <div className="grid grid-cols-12 gap-3 items-end">
                  <div className="col-span-5">
                    <label
                      htmlFor="wl-brand-initials"
                      className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#9A948A] mb-1.5"
                    >
                      Logo Initials
                    </label>
                    <input
                      id="wl-brand-initials"
                      type="text"
                      maxLength={3}
                      value={brand.logoInitials || ''}
                      onChange={(e) =>
                        updateBrand({
                          logoInitials: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                        })
                      }
                      placeholder="YB"
                      className="w-full rounded-[6px] px-3 py-2.5 font-mono-tabular text-[13.5px] uppercase tracking-[0.12em] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairlineStrong}`,
                      }}
                    />
                  </div>

                  <div className="col-span-7">
                    <span className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#9A948A] mb-1.5">
                      Logo Mark
                    </span>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                    <div className="flex items-center gap-2">
                      <BrandMark brand={brand} accent={accent} size="lg" />
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="flex-1 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 py-2.5 text-[12px] font-medium text-[#E5DFD3] hover:text-white transition-colors cursor-pointer"
                        style={{
                          backgroundColor: skin.pageBg,
                          border: `1px solid ${skin.hairlineStrong}`,
                        }}
                      >
                        <ImagePlus className="w-3.5 h-3.5 shrink-0" style={{ color: accent.hex }} aria-hidden="true" />
                        <span>{brand.logoImage ? 'Replace' : 'Upload Logo'}</span>
                      </button>
                      {brand.logoImage && (
                        <button
                          type="button"
                          onClick={() => updateBrand({ logoImage: '' })}
                          aria-label="Remove uploaded logo"
                          className="p-2.5 rounded-[6px] text-[#F0B69F] hover:bg-[#D98A6C]/15 transition-colors cursor-pointer"
                          style={{ border: `1px solid ${skin.hairline}` }}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                {logoError && (
                  <p className="text-[12px] text-[#F0B69F]">{logoError}</p>
                )}
              </div>

              {/* Accent Tint Selector */}
              <div className="pt-5" style={{ borderTop: `1px solid ${skin.hairline}` }}>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-3">
                  Accent Finish
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {ACCENT_TINTS.map((tint) => {
                    const active = accent.id === tint.id
                    return (
                      <button
                        key={tint.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateBrand({ accentId: tint.id })}
                        className="flex items-center justify-between gap-1.5 rounded-[6px] px-2.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
                        style={{
                          backgroundColor: active ? skin.surfaceRaised : skin.pageBg,
                          border: `1px solid ${active ? tint.hex : skin.hairline}`,
                          color: active ? '#F5F1E8' : '#B4AEA2',
                        }}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-[3px] shrink-0 border border-black/40"
                            style={{ backgroundColor: tint.hex }}
                          />
                          <span className="text-[12px] font-medium whitespace-nowrap truncate">
                            {tint.name}
                          </span>
                        </span>
                        {active && (
                          <Check className="w-3.5 h-3.5 shrink-0" style={{ color: tint.hex }} aria-hidden="true" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer Reset Controls */}
            <div
              className="px-6 py-4 shrink-0"
              style={{
                backgroundColor: skin.pageBg,
                borderTop: `1px solid ${skin.hairline}`,
              }}
            >
              {confirmReset ? (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] text-[#D4CEC2]">
                    Restore default brand, fleet coaches, and sample bookings?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="whitespace-nowrap rounded-[6px] px-3 py-2 text-[12.5px] font-medium text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors cursor-pointer"
                      style={{ border: `1px solid ${skin.hairlineStrong}` }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="whitespace-nowrap rounded-[6px] px-3 py-2 text-[12.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
                    >
                      Confirm Reset
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-3 py-2 text-[12.5px] font-medium text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    style={{ border: `1px solid ${skin.hairline}` }}
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Reset Demo Data</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="whitespace-nowrap rounded-[6px] px-4 py-2 text-[12.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
