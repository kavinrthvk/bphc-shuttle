import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { AlertCircle, Check } from 'lucide-react'
import { EASE_EDITORIAL, SPRING_SNAPPY } from '../lib/motion'

export function MaskedLineReveal({ children, delay = 0, className = '' }) {
  const prefersReduced = useReducedMotion()

  if (prefersReduced) {
    return <span className={`block ${className}`}>{children}</span>
  }

  return (
    <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
      <motion.span
        className={`block ${className}`}
        initial={{ y: '105%', opacity: 0 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{
          duration: 0.72,
          delay,
          ease: EASE_EDITORIAL,
        }}
      >
        {children}
      </motion.span>
    </span>
  )
}

export function NumberPopIn({
  value,
  prefix = '',
  suffix = '',
  duration = 900,
  className = '',
  formatIndian = true,
}) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.45 })
  const prefersReduced = useReducedMotion()
  const numericTarget = Math.max(0, Number(value) || 0)
  const [display, setDisplay] = useState(numericTarget)
  const hasAnimatedRef = useRef(false)

  useEffect(() => {
    if (!inView || prefersReduced) {
      return
    }
    if (hasAnimatedRef.current) return
    hasAnimatedRef.current = true

    const start = performance.now()
    const from = Math.round(numericTarget * 0.25)
    let rafId = 0

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(from + (numericTarget - from) * eased))
      if (progress < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [inView, prefersReduced, numericTarget, duration])

  const shown = prefersReduced || !inView ? numericTarget : display
  const formatted = formatIndian ? shown.toLocaleString('en-IN') : String(shown)

  return (
    <motion.span
      ref={ref}
      initial={prefersReduced ? false : { opacity: 0, y: 12, scale: 0.94 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.45 }}
      transition={{ duration: 0.5, ease: EASE_EDITORIAL }}
      className={`inline-block font-mono-tabular ${className}`}
    >
      {prefix}
      {formatted}
      {suffix}
    </motion.span>
  )
}

const CONFETTI_PARTICLES = [
  { x: -58, y: -36, r: -28, color: '#0F6E4A', w: 7, h: 3 },
  { x: -42, y: -56, r: 18, color: '#10B981', w: 5, h: 5 },
  { x: -18, y: -62, r: -14, color: '#D97706', w: 7, h: 3 },
  { x: 14, y: -64, r: 22, color: '#10B981', w: 6, h: 3 },
  { x: 40, y: -54, r: -32, color: '#0F6E4A', w: 5, h: 5 },
  { x: 60, y: -32, r: 26, color: '#D97706', w: 7, h: 3 },
  { x: -66, y: -6, r: 14, color: '#10B981', w: 6, h: 3 },
  { x: 66, y: -4, r: -18, color: '#0F6E4A', w: 6, h: 3 },
  { x: -48, y: 24, r: -24, color: '#D97706', w: 5, h: 5 },
  { x: 48, y: 26, r: 28, color: '#10B981', w: 5, h: 5 },
  { x: -24, y: 40, r: 12, color: '#0F6E4A', w: 6, h: 3 },
  { x: 24, y: 40, r: -16, color: '#D97706', w: 6, h: 3 },
]

export function EmeraldConfettiBurst() {
  const prefersReduced = useReducedMotion()
  if (prefersReduced) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
    >
      {CONFETTI_PARTICLES.map((p, idx) => (
        <motion.span
          key={idx}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
          animate={{
            x: [0, p.x * 0.85, p.x],
            y: [0, p.y * 0.9, p.y + 10],
            opacity: [0, 1, 1, 0],
            scale: [0.4, 1.1, 0.9],
            rotate: [0, p.r, p.r * 1.4],
          }}
          transition={{
            duration: 0.88,
            delay: 0.08 + (idx % 4) * 0.03,
            ease: EASE_EDITORIAL,
          }}
          style={{
            width: p.w,
            height: p.h,
            backgroundColor: p.color,
          }}
          className="absolute rounded-full"
        />
      ))}
    </div>
  )
}

export function EditorialToast({ toast, bottomClass = 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))]' }) {
  const isError = toast?.kind === 'error'
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id || toast.msg || toast.message}
          role={isError ? 'alert' : 'status'}
          aria-live="polite"
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.97 }}
          transition={SPRING_SNAPPY}
          className={`fixed ${bottomClass} left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4`}
        >
          <div
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-semibold whitespace-nowrap shadow-[0_10px_28px_rgba(20,20,19,0.22)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.6)] ${
              isError
                ? 'bg-[#C93B3B] text-white'
                : 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
            }`}
          >
            {isError ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Check
                className="w-3.5 h-3.5 text-[#34D399] dark:text-[#0F6E4A] shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{toast.message || toast.msg}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
