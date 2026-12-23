import React, { useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

/**
 * Drop-in cursor-reactive frosted glass card with:
 * - Pure neutral translucent white hairline border (zero tinted borders)
 * - Live pointer-tracking radial specular glass spotlight (--mx, --my)
 * - Optional smooth 3D spring tilt on hover-capable devices only (touch-safe)
 */
export default function CursorSpotlightCard({
  children,
  className = '',
  innerClassName = '',
  enableTilt = false,
  reducedMotion = false,
  style = {},
  ...rest
}) {
  const cardRef = useRef(null)
  const [canHover] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(hover: hover)').matches
      : true
  )
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)

  const springCfg = { stiffness: 220, damping: 26, mass: 0.6 }
  const smoothX = useSpring(mx, springCfg)
  const smoothY = useSpring(my, springCfg)

  const rotateY = useTransform(smoothX, [0, 1], [-7, 7])
  const rotateX = useTransform(smoothY, [0, 1], [7, -7])

  const tiltActive = enableTilt && !reducedMotion && canHover

  const handleMouseMove = (e) => {
    if (!canHover) return
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = e.clientX - rect.left
    const py = e.clientY - rect.top
    el.style.setProperty('--mx', `${px}px`)
    el.style.setProperty('--my', `${py}px`)
    if (tiltActive && rect.width && rect.height) {
      mx.set(px / rect.width)
      my.set(py / rect.height)
    }
  }

  const handleMouseLeave = () => {
    if (tiltActive) {
      mx.set(0.5)
      my.set(0.5)
    }
  }

  const mergedStyle = tiltActive
    ? {
        rotateX,
        rotateY,
        transformPerspective: 1100,
        transformStyle: 'preserve-3d',
        ...style,
      }
    : style

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={mergedStyle}
      className={`group relative overflow-hidden rounded-xl border border-white/[0.11] bg-[rgba(14,14,15,0.62)] backdrop-blur-[20px] transition-colors duration-300 hover:border-white/[0.22] ${className}`}
      {...rest}
    >
      {/* Pointer-tracking radial glass spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(360px circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.11), transparent 65%)',
        }}
      />
      <div className={`relative z-10 ${innerClassName}`}>{children}</div>
    </motion.div>
  )
}
