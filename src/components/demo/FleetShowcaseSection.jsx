import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { EASE_EDITORIAL, SPRING_SNAPPY } from '../../lib/motion'

export default function FleetShowcaseSection({
  preset,
  skin,
  accent,
  primaryTrip,
  onOpenGallery,
}) {
  const prefersReduced = useReducedMotion()
  const [activeView, setActiveView] = useState('interior') // exterior | interior

  const showcase = preset.fleetShowcase
  if (!showcase) return null

  const isGrotesk = skin.headingStyle === 'grotesk'
  const activeSrc =
    activeView === 'exterior' ? showcase.exteriorImage : showcase.interiorImage
  const activeAlt =
    activeView === 'exterior'
      ? `${showcase.vehicleName} exterior view`
      : `${showcase.vehicleName} cabin interior`

  const tabs = [
    { id: 'exterior', label: 'Exterior' },
    { id: 'interior', label: 'Cabin Interior' },
  ]

  return (
    <section
      id="fleet"
      className="scroll-mt-20 relative z-10 py-24 sm:py-32 transition-colors duration-500"
      style={{ backgroundColor: skin.bandAltBg }}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Widescreen 16:9 Interactive Media Stage */}
          <div className="lg:col-span-7 space-y-5">
            {/* Shared-element layoutId Tabs */}
            <div className="flex items-center justify-between gap-4">
              <div role="tablist" aria-label="Coach view" className="flex items-center gap-6">
                {tabs.map((tab) => {
                  const selected = activeView === tab.id
                  return (
                    <button
                      key={tab.id}
                      id={`fleet-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveView(tab.id)}
                      className="relative pb-2.5 text-[13.5px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-[2px]"
                      style={{ color: selected ? '#F5F1E8' : '#9A948A' }}
                    >
                      <span>{tab.label}</span>
                      {selected && (
                        <motion.span
                          layoutId="fleet-tab-underline"
                          transition={prefersReduced ? { duration: 0.01 } : SPRING_SNAPPY}
                          className="absolute inset-x-0 bottom-0 h-[1.5px]"
                          style={{ backgroundColor: accent.hex }}
                        />
                      )}
                    </button>
                  )
                })}
              </div>

              <span className="font-mono-tabular text-[11.5px] text-[#9A948A] hidden sm:inline">
                {showcase.vehicleName}
              </span>
            </div>

            {/* 16:9 Crossfading Stage */}
            <div
              className="relative aspect-[16/9] w-full rounded-[10px] overflow-hidden bg-black shadow-[0_28px_70px_-24px_rgba(0,0,0,0.8)]"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={activeSrc}
                  src={activeSrc}
                  alt={activeAlt}
                  width={1280}
                  height={720}
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.19 }}
                  animate={{ opacity: 1, scale: 1.15 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.12 }}
                  transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                  className="w-full h-full object-cover origin-[22%_22%]"
                />
              </AnimatePresence>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/72 via-black/20 to-transparent"
              />

              <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4">
                <p className="text-[13px] font-medium text-[#F5F1E8] truncate">
                  {activeView === 'exterior'
                    ? `${showcase.vehicleName} · Exterior`
                    : `${showcase.vehicleName} · Cabin`}
                </p>
                {primaryTrip && (
                  <button
                    type="button"
                    onClick={() => onOpenGallery?.(primaryTrip.id)}
                    className="whitespace-nowrap inline-flex items-center gap-1 text-[12px] font-medium text-[#E5DFD3] hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Expand</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Editorial Copy + 3-Line Architectural Spec Table (Zero Pill Clutter) */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <p
                className="font-mono-tabular text-[11px] uppercase tracking-[0.16em]"
                style={{ color: accent.hex }}
              >
                {showcase.eyebrow}
              </p>

              <h2
                className={`text-[#F5F1E8] text-balance ${
                  isGrotesk
                    ? 'font-sans font-semibold text-[32px] sm:text-[40px] leading-[1.06] tracking-[-0.03em]'
                    : 'font-editorial font-medium text-[38px] sm:text-[48px] leading-[1.02] tracking-[-0.015em]'
                }`}
              >
                {showcase.headline}
              </h2>

              <p className="text-[15px] leading-relaxed text-[#B8B2A6] text-pretty">
                {showcase.summary}
              </p>
            </div>

            {/* Clean 3-Line Architectural Spec Table */}
            <dl className="divide-y" style={{ borderColor: skin.hairline }}>
              {showcase.specs.map((row) => (
                <div
                  key={row.label}
                  className="py-4 first:pt-2 last:pb-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 sm:gap-6"
                  style={{ borderColor: skin.hairline }}
                >
                  <dt className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#8E887E] shrink-0">
                    {row.label}
                  </dt>
                  <dd className="text-[13.5px] text-[#EDE9E0] sm:text-right leading-snug">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}
