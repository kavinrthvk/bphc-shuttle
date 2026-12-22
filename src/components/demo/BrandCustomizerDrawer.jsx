import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, RotateCcw, X } from 'lucide-react'
import { ACCENT_TINTS, DEMO_PRESETS, PRESET_ORDER } from '../../data/demoPresets'
import { useDemo } from '../../context/DemoContext'
import { EASE_EDITORIAL } from '../../lib/motion'

export default function BrandCustomizerDrawer({ open, onClose }) {
  const { brand, accent, activePresetId, updateBrand, setActivePreset, resetDemo } = useDemo()
  const prefersReduced = useReducedMotion()
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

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
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-[2px] overscroll-contain"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="customizer-drawer-title"
        >
          <motion.aside
            initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            animate={{ x: 0, opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[432px] h-full bg-[#111110] border-l border-[#F5F1E8]/14 flex flex-col text-[#F5F1E8] shadow-[0_0_60px_rgba(0,0,0,0.85)]"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#F5F1E8]/12 flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8A8479]">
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
                className="p-2 rounded-[6px] border border-[#F5F1E8]/12 text-[#B4AEA2] hover:text-[#F5F1E8] hover:border-[#F5F1E8]/28 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5 space-y-6">
              {/* Brand Identity Inputs */}
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="wl-brand-name"
                    className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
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
                    placeholder="YOUR BRAND…"
                    className="w-full rounded-[6px] border border-[#F5F1E8]/16 bg-[#171614] px-3.5 py-2.5 text-[14px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wl-brand-tagline"
                    className="block font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-1.5"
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
                    placeholder="Direct departures. Verified boarding.…"
                    className="w-full rounded-[6px] border border-[#F5F1E8]/16 bg-[#171614] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] focus-visible:outline-none focus-visible:border-[#C8A97E] focus-visible:ring-1 focus-visible:ring-[#C8A97E]"
                  />
                </div>
              </div>

              {/* Accent Tint Selector */}
              <div className="pt-5 border-t border-[#F5F1E8]/10">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-3">
                  Metallic Accent Finish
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
                        className={`flex items-center justify-between gap-1.5 rounded-[6px] border px-2.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer ${
                          active
                            ? 'bg-[#1A1916] border-[#F5F1E8]/40 text-[#F5F1E8]'
                            : 'bg-[#141412] border-[#F5F1E8]/12 text-[#B4AEA2] hover:border-[#F5F1E8]/26 hover:text-[#F5F1E8]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-3.5 h-3.5 rounded-[3px] shrink-0 border border-black/40"
                            style={{ backgroundColor: tint.hex }}
                          />
                          <span className="text-[12px] font-medium whitespace-nowrap">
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

              {/* Live Vertical Preset Switcher */}
              <div className="pt-5 border-t border-[#F5F1E8]/10">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#B4AEA2] mb-3">
                  Industry Preset
                </p>
                <div className="space-y-2.5">
                  {PRESET_ORDER.map((id) => {
                    const item = DEMO_PRESETS[id]
                    const active = activePresetId === id
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActivePreset(id)}
                        className={`w-full rounded-[6px] border p-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E] cursor-pointer ${
                          active
                            ? 'bg-[#1A1916] border-[#F5F1E8]/36'
                            : 'bg-[#141412] border-[#F5F1E8]/12 hover:border-[#F5F1E8]/26'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-semibold text-[#F5F1E8]">
                            {item.label}
                          </span>
                          <span
                            className="font-mono-tabular text-[11px] uppercase tracking-[0.08em]"
                            style={{ color: active ? accent.hex : '#8A8479' }}
                          >
                            {item.paymentRequired ? 'Direct UPI' : 'Zero-Pay RSVP'}
                          </span>
                        </div>
                        <p className="font-mono-tabular text-[12px] text-[#B4AEA2] mt-1">
                          {item.trips.map((t) => t.routeTitle).join(' · ')}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer Reset Controls */}
            <div className="px-6 py-4 border-t border-[#F5F1E8]/12 bg-[#0E0E0D] shrink-0">
              {confirmReset ? (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] text-[#D4CEC2]">
                    Restore default brand settings and sample bookings?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="whitespace-nowrap rounded-[6px] border border-[#F5F1E8]/16 px-3 py-2 text-[12.5px] font-medium text-[#B4AEA2] hover:text-[#F5F1E8] transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="whitespace-nowrap rounded-[6px] px-3 py-2 text-[12.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                      style={{ backgroundColor: accent.hex, color: accent.ink }}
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
                    className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] border border-[#F5F1E8]/14 px-3 py-2 text-[12.5px] font-medium text-[#B4AEA2] hover:text-[#F5F1E8] hover:border-[#F5F1E8]/28 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A97E]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Reset Demo</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="whitespace-nowrap rounded-[6px] px-4 py-2 text-[12.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F1E8]"
                    style={{ backgroundColor: accent.hex, color: accent.ink }}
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
