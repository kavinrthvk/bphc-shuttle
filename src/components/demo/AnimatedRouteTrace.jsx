import { motion, useReducedMotion } from 'framer-motion'
import { EASE_EDITORIAL } from '../../lib/motion'

export default function AnimatedRouteTrace({ trip, skin }) {
  const prefersReduced = useReducedMotion()

  if (!trip) return null

  const primaryHub = trip.pickupPoints?.[0] || 'Main Boarding Bay'

  return (
    <div
      className="w-full py-5 sm:py-6"
      aria-label={`Route trace from ${trip.originCode} via ${primaryHub} to ${trip.destinationCode}`}
    >
      {/* Crisp Architectural SVG Route Path */}
      <div className="relative w-full">
        <svg
          viewBox="0 0 960 56"
          fill="none"
          preserveAspectRatio="none"
          className="w-full h-11 sm:h-12 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="route-trace-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="50%" stopColor="rgba(255,255,255,0.75)" />
              <stop offset="100%" stopColor="#F7F5F0" />
            </linearGradient>
          </defs>

          {/* Subtle underlying guide track */}
          <path
            d="M 16 28 Q 240 14, 480 28 T 944 28"
            stroke="rgba(255,255,255,0.11)"
            strokeWidth="1"
            strokeDasharray="3 5"
          />

          {/* Scroll-triggered animated route trace */}
          <motion.path
            key={trip.id}
            d="M 16 28 Q 240 14, 480 28 T 944 28"
            stroke="url(#route-trace-grad)"
            strokeWidth="1.5"
            strokeLinecap="round"
            initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 1.15, ease: EASE_EDITORIAL }}
          />

          {/* Waypoint nodes: Origin, Pickup Hub, Destination */}
          <circle cx="16" cy="28" r="4" fill="#F7F5F0" />
          <circle
            cx="480"
            cy="28"
            r="3.5"
            fill={skin.pageBg}
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.5"
          />
          <circle
            cx="944"
            cy="28"
            r="4.5"
            fill={skin.pageBg}
            stroke="#F7F5F0"
            strokeWidth="1.75"
          />

          {/* Continuously gliding white/neutral light dot along the corridor */}
          {!prefersReduced && (
            <motion.g
              initial={{ x: 16, y: 28, opacity: 0 }}
              animate={{
                x: [16, 248, 480, 712, 944],
                y: [28, 21, 28, 35, 28],
                opacity: [0, 1, 1, 1, 0],
              }}
              transition={{
                duration: 4.8,
                ease: 'easeInOut',
                repeat: Infinity,
                repeatDelay: 0.7,
              }}
            >
              <circle r="7" fill="#FFFFFF" opacity="0.22" />
              <circle r="3" fill="#F7F5F0" />
            </motion.g>
          )}
        </svg>

        {/* Clean Typographic Waypoint Labels (zero pill boxes) */}
        <div className="mt-1 grid grid-cols-3 gap-2 items-baseline">
          <div className="text-left min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#F7F5F0] truncate">
              {trip.originCode}
            </p>
            <p className="text-[11.5px] text-white/55 truncate mt-0.5">{trip.departureTime}</p>
          </div>

          <div className="text-center min-w-0">
            <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-white/75 truncate">
              {primaryHub}
            </p>
            <p className="font-mono-tabular text-[11px] text-white/50 mt-0.5">{trip.duration}</p>
          </div>

          <div className="text-right min-w-0">
            <p className="font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#F7F5F0] truncate">
              {trip.destinationCode}
            </p>
            <p className="text-[11.5px] text-white/55 truncate mt-0.5">{trip.arrivalTime}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
