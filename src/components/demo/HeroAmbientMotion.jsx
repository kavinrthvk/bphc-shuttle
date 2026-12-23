import React, { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'

/**
 * Drop-in living ambient motion layer for full-bleed hero backgrounds.
 * - weddings: real 60fps SVG feTurbulence water-ripple displacement masked over the reflecting pool + subtle warm lantern breath
 * - treks: dual-speed drifting valley mist layers
 * - charters: crisp morning architectural light sheen sweep
 */
export default function HeroAmbientMotion({
  preset,
  imageSrc,
  parallaxX,
  parallaxY,
  reducedMotion,
}) {
  const turbRef = useRef(null)

  useEffect(() => {
    if (preset !== 'weddings' || reducedMotion) return undefined
    let rafId
    let t = 0
    const animate = () => {
      t += 0.012
      if (turbRef.current) {
        const bfX = (0.014 + Math.sin(t) * 0.003).toFixed(4)
        const bfY = (0.055 + Math.cos(t * 0.85) * 0.008).toFixed(4)
        turbRef.current.setAttribute('baseFrequency', `${bfX} ${bfY}`)
      }
      rafId = requestAnimationFrame(animate)
    }
    rafId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(rafId)
  }, [preset, reducedMotion])

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* Hidden SVG filter for live water ripples on the Wedding courtyard pond */}
      {preset === 'weddings' && !reducedMotion && (
        <svg className="absolute h-0 w-0" aria-hidden="true">
          <defs>
            <filter id="wl-pond-ripple" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence
                ref={turbRef}
                type="fractalNoise"
                baseFrequency="0.015 0.055"
                numOctaves="2"
                seed="4"
                result="noise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="6"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      )}

      {/* Primary full-bleed photograph with cursor depth parallax + gentle ambient breathing */}
      <motion.div
        style={reducedMotion ? undefined : { x: parallaxX, y: parallaxY }}
        className="absolute -inset-6"
      >
        <motion.div
          className="relative h-full w-full origin-[48%_22%]"
          initial={false}
          animate={
            reducedMotion
              ? { scale: 1.06 }
              : { scale: [1.06, 1.1, 1.06] }
          }
          transition={{ duration: 28, ease: 'easeInOut', repeat: Infinity }}
        >
          <img
            src={imageSrc}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            className={`h-full w-full object-cover object-center ${
              preset === 'treks'
                ? 'brightness-[0.76] contrast-[1.08] saturate-[0.92]'
                : preset === 'weddings'
                  ? 'brightness-[0.92] contrast-[1.03]'
                  : 'brightness-[0.9] contrast-[1.05]'
            }`}
          />

          {/* Wedding Reflecting Pool Live Water Shimmer Overlay — locked inside same breathing transform */}
          {preset === 'weddings' && !reducedMotion && (
            <img
              src={imageSrc}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
              style={{
                filter: 'url(#wl-pond-ripple)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 36% 24% at 50% 80%, black 35%, transparent 82%)',
                maskImage:
                  'radial-gradient(ellipse 36% 24% at 50% 80%, black 35%, transparent 82%)',
              }}
            />
          )}
        </motion.div>
      </motion.div>

      {/* Treks: Twin drifting valley mist layers */}
      {preset === 'treks' && !reducedMotion && (
        <>
          <motion.div
            className="absolute inset-0 opacity-35 mix-blend-screen"
            style={{
              background:
                'radial-gradient(ellipse 65% 32% at 58% 48%, rgba(235, 240, 236, 0.22), transparent 72%)',
            }}
            animate={{ x: ['-6%', '6%', '-6%'], opacity: [0.22, 0.4, 0.22] }}
            transition={{ duration: 18, ease: 'easeInOut', repeat: Infinity }}
          />
          <motion.div
            className="absolute inset-0 opacity-25 mix-blend-screen"
            style={{
              background:
                'radial-gradient(ellipse 50% 25% at 32% 62%, rgba(220, 230, 224, 0.18), transparent 70%)',
            }}
            animate={{ x: ['5%', '-5%', '5%'], opacity: [0.16, 0.32, 0.16] }}
            transition={{ duration: 24, ease: 'easeInOut', repeat: Infinity }}
          />
        </>
      )}

      {/* Charters: Crisp architectural morning glass reflection sweep */}
      {preset === 'charters' && !reducedMotion && (
        <motion.div
          className="absolute -inset-y-10 w-[45%] -skew-x-12 opacity-20"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)',
          }}
          animate={{ x: ['-120%', '260%'] }}
          transition={{ duration: 11, ease: 'easeInOut', repeat: Infinity, repeatDelay: 4 }}
        />
      )}

      {/* Editorial legibility scrim (left + bottom only, never muddy) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            preset === 'treks'
              ? 'linear-gradient(95deg, rgba(7,12,10,0.82) 0%, rgba(7,12,10,0.44) 48%, rgba(7,12,10,0.18) 100%), linear-gradient(180deg, rgba(7,12,10,0.48) 0%, transparent 26%, transparent 62%, rgba(7,12,10,0.82) 100%)'
              : 'linear-gradient(90deg, rgba(10,10,11,0.74) 0%, rgba(10,10,11,0.34) 46%, rgba(10,10,11,0.12) 100%), linear-gradient(180deg, rgba(10,10,11,0.44) 0%, transparent 24%, transparent 65%, rgba(10,10,11,0.80) 100%)',
        }}
      />
    </div>
  )
}
