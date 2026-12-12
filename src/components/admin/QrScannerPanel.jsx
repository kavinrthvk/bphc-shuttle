import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { AlertCircle, Camera, Loader2, RefreshCw, X } from 'lucide-react'

const SCAN_COOLDOWN_MS = 2500

export default function QrScannerPanel({ onScan, onClose }) {
  const rawId = useId()
  const regionId = `bphc-qr-reader-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  const onScanRef = useRef(onScan)
  const lastScanRef = useRef({ code: '', at: 0 })
  const [starting, setStarting] = useState(true)
  const [cameraError, setCameraError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    let active = true
    let scanner = null
    let started = false

    const handleDecoded = (decodedText) => {
      if (!active || !decodedText) return
      const cleaned = String(decodedText).trim()
      if (!cleaned) return
      const now = Date.now()
      if (
        lastScanRef.current.code === cleaned &&
        now - lastScanRef.current.at < SCAN_COOLDOWN_MS
      ) {
        return
      }
      lastScanRef.current = { code: cleaned, at: now }
      onScanRef.current?.(cleaned)
    }

    const startCamera = async () => {
      setStarting(true)
      setCameraError('')

      try {
        scanner = new Html5Qrcode(regionId, { verbose: false })
        const config = {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1,
        }

        try {
          await scanner.start({ facingMode: 'environment' }, config, handleDecoded, () => {})
          started = true
        } catch (envErr) {
          // Fallback for devices without a back camera (e.g. laptops)
          const cameras = await Html5Qrcode.getCameras().catch(() => [])
          if (!active) return
          if (cameras && cameras.length > 0) {
            await scanner.start(cameras[0].id, config, handleDecoded, () => {})
            started = true
          } else {
            throw envErr
          }
        }

        if (!active && started) {
          await scanner.stop().catch(() => {})
          await scanner.clear()
          return
        }
        if (active) setStarting(false)
      } catch (err) {
        if (!active) return
        setStarting(false)
        const msg = err?.message || String(err || '')
        if (/permission|denied|notallowed/i.test(msg)) {
          setCameraError(
            'Camera permission was denied. Allow camera access in your browser settings or use the manual Pass Code / BITS ID search below.'
          )
        } else if (/notfound|no camera|device/i.test(msg)) {
          setCameraError(
            'No camera detected on this device. Use the manual Pass Code / BITS ID search below.'
          )
        } else {
          setCameraError(
            'Could not start the camera (HTTPS or localhost is required). Use the manual Pass Code / BITS ID search below.'
          )
        }
      }
    }

    startCamera()

    return () => {
      active = false
      if (scanner) {
        const stopPromise = started ? scanner.stop().catch(() => {}) : Promise.resolve()
        stopPromise.finally(() => {
          try {
            scanner.clear()
          } catch {
            // ignore clear errors if DOM already unmounted
          }
        })
      }
    }
  }, [regionId, retryKey])

  return (
    <div className="rounded-2xl border border-[#141413]/20 dark:border-[#2A2926] bg-[#141413] text-white overflow-hidden shadow-lg">
      <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-[#34D399]" />
          <span className="text-[13.5px] font-bold">Boarding Pass QR Scanner</span>
          {!starting && !cameraError && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-mono-tabular text-[10.5px] text-[#34D399]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
              READY
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition cursor-pointer"
          aria-label="Close camera scanner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5">
        {cameraError ? (
          <div className="rounded-xl bg-[#2A1919] border border-[#C93B3B]/40 p-4 text-center space-y-3">
            <AlertCircle className="w-6 h-6 text-[#FCA5A5] mx-auto" />
            <p className="text-[13px] text-white/90 leading-relaxed">{cameraError}</p>
            <button
              type="button"
              onClick={() => setRetryKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 px-3.5 py-2 text-[12.5px] font-semibold text-white transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Camera</span>
            </button>
          </div>
        ) : (
          <div className="relative mx-auto max-w-[320px] rounded-xl overflow-hidden bg-black border border-white/15">
            {starting && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/80 text-white/80 text-[12.5px]">
                <Loader2 className="w-5 h-5 animate-spin text-[#34D399]" />
                <span>Starting back camera...</span>
              </div>
            )}
            <div id={regionId} className="w-full min-h-[260px]" />
          </div>
        )}

        <p className="mt-2.5 text-center text-[11.5px] text-white/65">
          Point at the student&apos;s boarding pass QR code on <code className="font-mono-tabular">/pass</code> to verify &amp; mark boarded instantly.
        </p>
      </div>
    </div>
  )
}
