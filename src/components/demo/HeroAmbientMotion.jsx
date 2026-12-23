import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

const MOBILE_FOCAL = {
  weddings: 'object-[72%_center] md:object-center',
  treks: 'object-[68%_center] md:object-center',
  charters: 'object-[65%_center] md:object-center',
}

/**
 * Drop-in living ambient hero background.
 * - Renders muted looping <video> with instant poster image when videoSrc is provided and motion is allowed.
 * - Falls back automatically to static <img> on prefers-reduced-motion or blocked playback (e.g. Low Power Mode).
 * - Applies per-preset mobile focal framing so vehicles and courtyard stay in view on portrait phones.
 */
export default function HeroAmbientMotion({
  preset,
  videoSrc,
  posterSrc,
  imageSrc,
  parallaxX,
  parallaxY,
  reducedMotion,
}) {
  const videoRef = useRef(null)
  const [failedSrc, setFailedSrc] = useState('')

  const poster = posterSrc || imageSrc
  const focalClass = MOBILE_FOCAL[preset] || 'object-center'
  const videoFailed = Boolean(videoSrc) && failedSrc === videoSrc
  const showVideo = Boolean(videoSrc) && !reducedMotion && !videoFailed

  useEffect(() => {
    if (!showVideo || !videoRef.current) return undefined
    const el = videoRef.current
    const maybePromise = el.play()
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch((err) => {
        if (err?.name !== 'AbortError') {
          setFailedSrc(videoSrc)
        }
      })
    }
    return undefined
  }, [showVideo, videoSrc])

  const gradeClass =
    preset === 'treks'
      ? 'brightness-[0.9] contrast-[1.06] saturate-[0.96]'
      : preset === 'weddings'
        ? 'brightness-[0.94] contrast-[1.03]'
        : 'brightness-[0.92] contrast-[1.04]'

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none bg-[#0B0B0C]">
      {/* Primary full-bleed ambient video or static fallback with cursor depth parallax */}
      <motion.div
        style={reducedMotion ? undefined : { x: parallaxX, y: parallaxY }}
        className="absolute -inset-6"
      >
        <div className="relative h-full w-full scale-[1.06]">
          {showVideo ? (
            <video
              key={videoSrc}
              ref={videoRef}
              src={videoSrc}
              poster={poster}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
              onError={() => setFailedSrc(videoSrc)}
              className={`h-full w-full object-cover ${focalClass} ${gradeClass}`}
            />
          ) : (
            <img
              src={poster}
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              className={`h-full w-full object-cover ${focalClass} ${gradeClass}`}
            />
          )}
        </div>
      </motion.div>

      {/* Editorial legibility scrim (left + bottom only so video stays vivid and crisp) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            preset === 'treks'
              ? 'linear-gradient(95deg, rgba(7,12,10,0.72) 0%, rgba(7,12,10,0.28) 44%, rgba(7,12,10,0.04) 100%), linear-gradient(180deg, transparent 62%, rgba(7,12,10,0.74) 100%)'
              : 'linear-gradient(90deg, rgba(10,10,11,0.68) 0%, rgba(10,10,11,0.26) 44%, rgba(10,10,11,0.04) 100%), linear-gradient(180deg, transparent 62%, rgba(10,10,11,0.72) 100%)',
        }}
      />

      {/* Soft top-down scrim for navbar legibility over bright skies */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 via-black/20 to-transparent pointer-events-none"
      />
    </div>
  )
}
