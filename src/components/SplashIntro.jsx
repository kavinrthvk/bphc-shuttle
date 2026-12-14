import { useCallback, useEffect, useState } from 'react'

export const SPLASH_SEEN_KEY = 'bphc_splash_seen'

const HOLD_MS = 1900
const FADE_MS = 400
const COUNT_UP_MS = 1450
const READY_TIMEOUT_MS = 550
const VALID_MODES = new Set(['tagline', 'live_count', 'off'])

function normalizeSplashMode(mode) {
  const clean = typeof mode === 'string' ? mode.trim().toLowerCase() : ''
  return VALID_MODES.has(clean) ? clean : 'tagline'
}

function shouldSkipImmediately() {
  if (typeof window === 'undefined') return true
  try {
    if (sessionStorage.getItem(SPLASH_SEEN_KEY) === '1') return true
  } catch {
    // ignore storage errors
  }
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return true
  }
  return false
}

function markSplashSeen() {
  try {
    sessionStorage.setItem(SPLASH_SEEN_KEY, '1')
  } catch {
    // ignore storage errors
  }
}

function CornerCrosshair({ className = '' }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 13 13"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none text-[#141413]/25 dark:text-[#F4F3EE]/22 ${className}`}
    >
      <path d="M6.5 1V12M1 6.5H12" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

function TopDownShuttleIcon() {
  return (
    <svg
      width="26"
      height="14"
      viewBox="0 0 26 14"
      fill="none"
      aria-hidden="true"
      className="block drop-shadow-[0_1px_4px_rgba(15,110,74,0.22)] dark:drop-shadow-[0_1px_6px_rgba(16,185,129,0.3)]"
    >
      {/* Main geometric body */}
      <rect
        x="1.5"
        y="2"
        width="23"
        height="10"
        rx="3.5"
        className="fill-[#141413] dark:fill-[#F4F3EE]"
      />
      {/* Rear window */}
      <rect
        x="3.9"
        y="3.8"
        width="2.1"
        height="6.4"
        rx="0.9"
        className="fill-[#F6F5F0] dark:fill-[#0E0E0D]"
        opacity="0.55"
      />
      {/* Subtle roof AC unit */}
      <rect
        x="9.2"
        y="4.4"
        width="5.6"
        height="5.2"
        rx="1.2"
        className="fill-[#F6F5F0] dark:fill-[#0E0E0D]"
        opacity="0.2"
      />
      {/* Front panoramic windshield facing right */}
      <path
        d="M18.1 3.35C19.55 3.35 21.05 4.05 21.45 5.15V8.85C21.05 9.95 19.55 10.65 18.1 10.65L17.45 10.1V3.9L18.1 3.35Z"
        className="fill-[#0F6E4A] dark:fill-[#10B981]"
      />
      {/* Front headlight accents */}
      <rect
        x="23.4"
        y="3.5"
        width="1.4"
        height="1.6"
        rx="0.6"
        className="fill-[#0F6E4A] dark:fill-[#10B981]"
      />
      <rect
        x="23.4"
        y="8.9"
        width="1.4"
        height="1.6"
        rx="0.6"
        className="fill-[#0F6E4A] dark:fill-[#10B981]"
      />
    </svg>
  )
}

export default function SplashIntro({
  splashMode,
  totalBooked = 0,
  dataReady = false,
}) {
  const [phase, setPhase] = useState(() =>
    shouldSkipImmediately() ? 'done' : 'waiting'
  )
  const [resolvedMode, setResolvedMode] = useState('tagline')
  const [targetCount, setTargetCount] = useState(0)
  const [displayCount, setDisplayCount] = useState(0)

  const handleSkip = useCallback(() => {
    markSplashSeen()
    setPhase((prev) =>
      prev === 'waiting' || prev === 'playing' ? 'fading' : prev
    )
  }, [])

  // Wait briefly for shuttle_config & live seat counts (capped by safety timeout)
  useEffect(() => {
    if (phase !== 'waiting') return

    const delay = dataReady ? 0 : READY_TIMEOUT_MS
    const timer = setTimeout(() => {
      const configured = normalizeSplashMode(splashMode)
      if (dataReady && configured === 'off') {
        setPhase('done')
        return
      }

      const liveSeats = Math.max(0, Math.round(Number(totalBooked) || 0))
      const nextMode =
        configured === 'live_count' && liveSeats > 0 ? 'live_count' : 'tagline'

      setResolvedMode(nextMode)
      setTargetCount(liveSeats)
      setDisplayCount(0)
      setPhase('playing')
    }, delay)

    return () => clearTimeout(timer)
  }, [phase, dataReady, splashMode, totalBooked])

  // Hold ~1.9s while animating, mark session seen, and run count-up for live_count
  useEffect(() => {
    if (phase !== 'playing') return

    const seenTimer = setTimeout(() => {
      markSplashSeen()
    }, 180)

    const holdTimer = setTimeout(() => {
      markSplashSeen()
      setPhase('fading')
    }, HOLD_MS)

    let rafId = 0
    if (resolvedMode === 'live_count' && targetCount > 0) {
      const startTime = performance.now()
      const step = (now) => {
        const elapsed = now - startTime
        const progress = Math.min(1, elapsed / COUNT_UP_MS)
        const eased = 1 - Math.pow(1 - progress, 3)
        setDisplayCount(Math.round(eased * targetCount))
        if (progress < 1) {
          rafId = requestAnimationFrame(step)
        }
      }
      rafId = requestAnimationFrame(step)
    }

    return () => {
      clearTimeout(seenTimer)
      clearTimeout(holdTimer)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [phase, resolvedMode, targetCount])

  // Fade out over 400ms then unmount
  useEffect(() => {
    if (phase !== 'fading') return
    const timer = setTimeout(() => {
      setPhase('done')
    }, FADE_MS)
    return () => clearTimeout(timer)
  }, [phase])

  // Keyboard skip accessibility (Escape / Space / Enter)
  useEffect(() => {
    if (phase === 'done') return
    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        handleSkip()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, handleSkip])

  if (phase === 'done') return null

  const isPlaying = phase === 'playing' || phase === 'fading'
  const isFading = phase === 'fading'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BPHC Shuttle intro — tap anywhere to skip"
      onClick={handleSkip}
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden select-none bg-[#F6F5F0] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F3EE] transition-opacity duration-400 ease-out ${
        isFading ? 'opacity-0 pointer-events-none' : 'opacity-100 cursor-pointer'
      }`}
    >
      {/* 4 subtle corner '+' registration crosshairs */}
      <CornerCrosshair className="absolute top-5 left-5 sm:top-7 sm:left-7" />
      <CornerCrosshair className="absolute top-5 right-5 sm:top-7 sm:right-7" />
      <CornerCrosshair className="absolute bottom-5 left-5 sm:bottom-7 sm:left-7" />
      <CornerCrosshair className="absolute bottom-5 right-5 sm:bottom-7 sm:right-7" />

      {/* Ultra-faint left & right boarding-pass notch cutouts along viewport edges */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -left-[14px] -translate-y-1/2 w-7 h-7 rounded-full bg-[#ECEAE3]/70 dark:bg-[#050504]/85 border border-[#141413]/[0.08] dark:border-[#F4F3EE]/[0.08]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -right-[14px] -translate-y-1/2 w-7 h-7 rounded-full bg-[#ECEAE3]/70 dark:bg-[#050504]/85 border border-[#141413]/[0.08] dark:border-[#F4F3EE]/[0.08]"
      />

      {/* Top spacer for vertical balance */}
      <div className="h-10 shrink-0" aria-hidden="true" />

      {/* Center Hero + Transit Loading Bar */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
        {isPlaying && (
          <>
            {resolvedMode === 'live_count' ? (
              <div className="flex flex-col items-center">
                {/* Mode B Top Eyebrow */}
                <p className="splash-eyebrow-in font-mono-tabular text-[11px] sm:text-[11.5px] font-semibold uppercase tracking-[0.22em] text-[#6B6860] dark:text-[#9C9990]">
                  BPHC ⟶ RGIA · RAIL
                </p>

                {/* Oversized Tabular Numeral + Pulsing Emerald Dot */}
                <div className="mt-4 overflow-hidden">
                  <div className="splash-reveal-1 relative inline-flex items-start">
                    <span className="font-mono-tabular text-[clamp(4.25rem,18vw,6.5rem)] font-bold leading-none tracking-[-0.04em] text-[#141413] dark:text-[#F4F3EE]">
                      {displayCount.toLocaleString('en-IN')}
                    </span>
                    <span
                      className="relative ml-1.5 mt-2 flex h-2.5 w-2.5 shrink-0"
                      aria-hidden="true"
                    >
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0F6E4A] dark:bg-[#10B981] opacity-60" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0F6E4A] dark:bg-[#10B981]" />
                    </span>
                  </div>
                </div>

                {/* Tracked-out Mono Sub-label */}
                <p className="splash-reveal-2 mt-3 font-mono-tabular text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.24em] text-[#6B6860] dark:text-[#9C9990]">
                  SEATS BOOKED
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                {/* Mode A Top Eyebrow with pulsing emerald dot */}
                <div className="splash-eyebrow-in inline-flex items-center gap-2">
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0F6E4A] dark:bg-[#10B981] opacity-60" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0F6E4A] dark:bg-[#10B981]" />
                  </span>
                  <span className="font-mono-tabular text-[11px] sm:text-[11.5px] font-semibold uppercase tracking-[0.22em] text-[#6B6860] dark:text-[#9C9990]">
                    DEC 16–17 · LIVE
                  </span>
                </div>

                {/* Instrument Serif Hero with Masked Upward Reveal */}
                <h1 className="mt-4 font-serif text-[clamp(3.35rem,13.5vw,5.4rem)] leading-[0.94] tracking-[-0.025em] font-normal text-[#141413] dark:text-[#F4F3EE]">
                  <span className="block overflow-hidden pb-0.5">
                    <span className="block splash-reveal-1 not-italic">
                      Skip the
                    </span>
                  </span>
                  <span className="block overflow-hidden pb-2 -mt-0.5">
                    <span className="block splash-reveal-2">
                      <em className="italic">cab hunt</em>
                      <span className="not-italic text-[#0F6E4A] dark:text-[#10B981]">
                        .
                      </span>
                    </span>
                  </span>
                </h1>
              </div>
            )}

            {/* Horizontal Transit Loading Bar (Shared in both modes) */}
            <div
              className="mt-9 sm:mt-11 w-full max-w-[244px] sm:max-w-[276px]"
              aria-hidden="true"
            >
              <div className="relative h-7 flex items-center">
                {/* Solid origin dot (left) */}
                <span className="w-[7px] h-[7px] rounded-full bg-[#141413] dark:bg-[#F4F3EE] shrink-0 z-10" />

                {/* Track + Gliding Shuttle & Emerald Progress Trail */}
                <div className="relative flex-1 h-7 mx-0.5">
                  {/* Hairline base track */}
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#141413]/15 dark:bg-[#F4F3EE]/16" />

                  {/* Animated progress trail with shuttle pinned to leading right edge */}
                  <div className="splash-shuttle-progress absolute left-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-gradient-to-r from-[#0F6E4A]/15 via-[#0F6E4A]/70 to-[#0F6E4A] dark:from-[#10B981]/20 dark:via-[#10B981]/75 dark:to-[#10B981] rounded-full">
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 z-20">
                      <TopDownShuttleIcon />
                    </div>
                  </div>
                </div>

                {/* Hollow destination ring (right) */}
                <span className="w-[9px] h-[9px] rounded-full border-[1.5px] border-[#141413] dark:border-[#F4F3EE] bg-[#F6F5F0] dark:bg-[#0E0E0D] shrink-0 z-10" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Quiet tracked-out wordmark pinned at bottom */}
      <footer className="pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-4 text-center shrink-0">
        <p className="font-mono-tabular text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.28em] text-[#141413]/45 dark:text-[#F4F3EE]/40">
          BPHC SHUTTLE
        </p>
      </footer>
    </div>
  )
}
