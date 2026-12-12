import { useEffect } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

export default function PhotoLightbox({ photos = [], index = 0, onChangeIndex, onClose, title }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight' && photos.length > 1) {
        onChangeIndex((index + 1) % photos.length)
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        onChangeIndex((index - 1 + photos.length) % photos.length)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, photos.length, onChangeIndex, onClose])

  if (!photos.length) return null
  const current = photos[index] || photos[0]

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141413]/95 backdrop-blur-sm flex flex-col justify-between p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Bus photo gallery"
    >
      <div
        className="flex items-center justify-between text-white max-w-3xl w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="font-mono-tabular text-[12px] text-white/70">
            {index + 1} / {photos.length}
          </p>
          {title && <p className="text-[13.5px] font-medium truncate text-white/95">{title}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          aria-label="Close photo viewer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className="relative flex-1 flex items-center justify-center my-4 max-w-4xl w-full mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((index - 1 + photos.length) % photos.length)}
            className="absolute left-0 sm:left-2 z-10 p-2.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 transition cursor-pointer"
            aria-label="Previous photo"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <img
          src={current}
          alt={`Bus view ${index + 1}`}
          className="max-h-[72vh] max-w-full rounded-2xl object-contain shadow-2xl select-none"
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((index + 1) % photos.length)}
            className="absolute right-0 sm:right-2 z-10 p-2.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 transition cursor-pointer"
            aria-label="Next photo"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {photos.length > 1 && (
        <div
          className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pb-1"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => onChangeIndex(idx)}
              className={`shrink-0 w-14 h-10 rounded-lg overflow-hidden border-2 transition cursor-pointer ${
                idx === index ? 'border-white opacity-100' : 'border-transparent opacity-50 hover:opacity-80'
              }`}
              aria-label={`View photo ${idx + 1}`}
            >
              <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
