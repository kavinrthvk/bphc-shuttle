import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { EASE_EDITORIAL } from '../../lib/motion'

export default function RollingNumber({ value, className = '' }) {
  const prefersReduced = useReducedMotion()
  const display = String(value ?? '')

  if (prefersReduced) {
    return <span className={`font-mono-tabular ${className}`}>{display}</span>
  }

  return (
    <span className={`inline-flex overflow-hidden align-bottom font-mono-tabular ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={display}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
          className="inline-block"
        >
          {display}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
