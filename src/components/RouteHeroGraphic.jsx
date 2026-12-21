import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { formatFare } from '../lib/format'
import { EASE_EDITORIAL } from '../lib/motion'

export default function RouteHeroGraphic({
  airportFare = 410,
  stationFare = 210,
  slotCount = 16,
  totalBooked = 0,
  showTotalBooked = false,
}) {
  const containerRef = useRef(null)
  const prefersReduced = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  })

  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, prefersReduced ? 0 : -24])

  return (
    <motion.div
      ref={containerRef}
      style={{ y: parallaxY }}
      initial={prefersReduced ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.75, delay: 0.14, ease: EASE_EDITORIAL }}
      className="relative"
    >
      <div className="bg-white dark:bg-[#171716] rounded-[24px] border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival overflow-hidden">
        {/* Top Transit Metadata Strip */}
        <div className="px-5 pt-4 pb-3.5 border-b border-[#EFECE4] dark:border-[#242320] flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] shrink-0"
            />
            <span className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.09em] text-[#141413] dark:text-[#F4F2EC] truncate">
              DIRECT CORRIDOR · DEC 16–17
            </span>
          </div>
          <span className="font-mono-tabular text-[12px] font-semibold text-[#52504A] dark:text-[#A39F96] whitespace-nowrap shrink-0">
            {slotCount || 16} SLOTS
          </span>
        </div>

        {/* Bespoke Architectural SVG Route Track */}
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.08em] text-[#52504A] dark:text-[#A39F96]">
                Origin
              </p>
              <p className="font-mono-tabular text-[16px] sm:text-[17px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC]">
                BITS MAIN GATE
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono-tabular text-[12px] font-semibold uppercase tracking-[0.08em] text-[#52504A] dark:text-[#A39F96]">
                Coach
              </p>
              <p className="font-mono-tabular text-[13px] font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                SML Executive AC
              </p>
            </div>
          </div>

          <div
            className="relative rounded-2xl bg-[#FAF8F4] dark:bg-[#121211] border border-[#E8E4DA] dark:border-[#262523] px-4 py-5"
            aria-label={`Animated route schematic from BITS Main Gate to RGIA Airport (${formatFare(airportFare)}) and Secunderabad Jn (${formatFare(stationFare)})`}
          >
            <svg
              viewBox="0 0 420 132"
              fill="none"
              className="w-full h-auto block overflow-visible"
              role="img"
              aria-hidden="true"
            >
              {/* Subtle vertical architectural grid ticks */}
              <line
                x1="120"
                y1="10"
                x2="120"
                y2="122"
                stroke="currentColor"
                strokeDasharray="2 5"
                className="text-[#141413]/10 dark:text-[#F4F2EC]/10"
              />
              <line
                x1="248"
                y1="10"
                x2="248"
                y2="122"
                stroke="currentColor"
                strokeDasharray="2 5"
                className="text-[#141413]/10 dark:text-[#F4F2EC]/10"
              />

              {/* Base quiet tracks */}
              <path
                d="M 28 66 L 146 66 C 186 66, 198 30, 246 30 L 388 30"
                stroke="currentColor"
                strokeWidth="2"
                className="text-[#D8D3C8] dark:text-[#2F2E2A]"
              />
              <path
                d="M 146 66 C 186 66, 198 102, 246 102 L 388 102"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeDasharray="4 4"
                className="text-[#D8D3C8] dark:text-[#2F2E2A]"
              />

              {/* Primary RGIA Airport animated emerald corridor */}
              <motion.path
                d="M 28 66 L 146 66 C 186 66, 198 30, 246 30 L 388 30"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="text-[#0F6E4A] dark:text-[#10B981]"
                initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.15, delay: 0.25, ease: EASE_EDITORIAL }}
              />

              {/* Secondary Secunderabad Jn animated corridor */}
              <motion.path
                d="M 146 66 C 186 66, 198 102, 246 102 L 388 102"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                className="text-[#141413]/55 dark:text-[#F4F2EC]/45"
                initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.0, delay: 0.55, ease: EASE_EDITORIAL }}
              />

              {/* Origin Node: BITS Main Gate */}
              <circle
                cx="28"
                cy="66"
                r="8"
                className="fill-[#FAF8F4] dark:fill-[#121211] stroke-[#141413] dark:stroke-[#F4F2EC]"
                strokeWidth="2"
              />
              <circle cx="28" cy="66" r="3.5" className="fill-[#0F6E4A] dark:fill-[#10B981]" />

              {/* Junction Node (ORR Split) */}
              <circle
                cx="146"
                cy="66"
                r="4"
                className="fill-[#FAF8F4] dark:fill-[#121211] stroke-[#0F6E4A] dark:stroke-[#10B981]"
                strokeWidth="2"
              />

              {/* Gliding geometric shuttle marker along the primary top corridor */}
              {!prefersReduced && (
                <motion.g
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{
                    x: [0, 118, 174, 224, 344],
                    y: [0, 0, -18, -36, -36],
                    opacity: [0, 1, 1, 1, 0],
                  }}
                  transition={{
                    duration: 4.2,
                    delay: 1.1,
                    repeat: Infinity,
                    repeatDelay: 0.8,
                    ease: 'easeInOut',
                  }}
                >
                  <rect
                    x="22"
                    y="60"
                    width="20"
                    height="12"
                    rx="4"
                    className="fill-[#141413] dark:fill-[#F4F2EC]"
                  />
                  <rect
                    x="35"
                    y="62.5"
                    width="4.5"
                    height="7"
                    rx="1.5"
                    className="fill-[#10B981]"
                  />
                </motion.g>
              )}

              {/* Destination 1: RGIA Airport */}
              <circle
                cx="388"
                cy="30"
                r="6.5"
                className="fill-[#0F6E4A] dark:fill-[#10B981]"
              />
              <circle cx="388" cy="30" r="2.5" className="fill-white dark:fill-[#0E0E0D]" />

              {/* Destination 2: Secunderabad Jn */}
              <circle
                cx="388"
                cy="102"
                r="6"
                className="fill-[#FAF8F4] dark:fill-[#121211] stroke-[#141413] dark:stroke-[#F4F2EC]"
                strokeWidth="2"
              />
              <circle cx="388" cy="102" r="2.2" className="fill-[#141413] dark:fill-[#F4F2EC]" />

              {/* Crisp SVG Callout Labels */}
              <text
                x="248"
                y="18"
                className="fill-[#141413] dark:fill-[#F4F2EC]"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                }}
              >
                RGIA AIRPORT · HYD
              </text>
              <text
                x="248"
                y="90"
                className="fill-[#52504A] dark:fill-[#A39F96]"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10.5px',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                }}
              >
                SECUNDERABAD JN · SC
              </text>
              <text
                x="18"
                y="96"
                className="fill-[#52504A] dark:fill-[#A39F96]"
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '10px',
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                }}
              >
                BPHC
              </text>
            </svg>

            {/* Route Fares Readout Strip */}
            <div className="mt-4 pt-3.5 border-t border-[#E4E0D6] dark:border-[#262523] grid grid-cols-2 gap-2.5 sm:gap-3">
              <div className="rounded-xl bg-white dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] px-3 py-2.5">
                <p className="text-[12px] font-semibold text-[#52504A] dark:text-[#A39F96] whitespace-nowrap">
                  RGIA Airport
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-1.5">
                  <p className="font-mono-tabular text-[19px] sm:text-[20px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC]">
                    {formatFare(airportFare)}
                  </p>
                  <span className="font-mono-tabular text-[12px] font-semibold text-[#0F6E4A] dark:text-[#10B981] shrink-0">
                    ORR
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#171716] border border-[#E4E0D6] dark:border-[#2A2926] px-3 py-2.5">
                <p className="text-[12px] font-semibold text-[#52504A] dark:text-[#A39F96] whitespace-nowrap">
                  Secunderabad Jn
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-1.5">
                  <p className="font-mono-tabular text-[19px] sm:text-[20px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC]">
                    {formatFare(stationFare)}
                  </p>
                  <span className="font-mono-tabular text-[12px] font-semibold text-[#52504A] dark:text-[#A39F96] shrink-0">
                    RAIL
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Perforated Boarding-Pass Stub Divider */}
        <div className="ticket-divider" aria-hidden="true">
          <div className="ticket-divider-line" />
        </div>

        {/* Stub Bottom Bar */}
        <div className="px-5 pt-2 pb-4 flex items-center justify-between gap-2 text-[12px] font-mono-tabular text-[#52504A] dark:text-[#A39F96]">
          <span className="truncate">22 SEATS · 2×1 PUSHBACK · QR PASS</span>
          {showTotalBooked ? (
            <span className="shrink-0 font-semibold text-[#0F6E4A] dark:text-[#10B981]">
              {totalBooked} BOOKED
            </span>
          ) : (
            <span className="shrink-0 font-semibold text-[#0F6E4A] dark:text-[#10B981]">
              LIVE
            </span>
          )}
        </div>
      </div>
    </motion.div>
  )
}
