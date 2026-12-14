import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Image as ImageIcon, Play, Video, X } from 'lucide-react'

function buildMediaTabs(photos = [], videoUrl = '') {
  const cleanPhotos = Array.isArray(photos) ? photos.filter(Boolean) : []
  const cleanVideo = typeof videoUrl === 'string' ? videoUrl.trim() : ''
  const tabs = []

  cleanPhotos.forEach((src, idx) => {
    const label = idx === 0 ? 'Exterior' : idx === 1 ? 'Interior' : `Photo ${idx + 1}`
    tabs.push({
      id: idx === 0 ? 'exterior' : idx === 1 ? 'interior' : `photo-${idx}`,
      label,
      type: 'image',
      src,
    })
  })

  if (cleanVideo) {
    tabs.push({
      id: 'video',
      label: 'Video Tour',
      type: 'video',
      src: cleanVideo,
      poster: cleanPhotos[0] || '',
    })
  }

  return tabs
}

export default function PhotoLightbox({
  photos = [],
  videoUrl = '',
  initialTab = 'exterior',
  title = '',
  subtitle = '',
  onClose,
}) {
  const tabs = useMemo(() => buildMediaTabs(photos, videoUrl), [photos, videoUrl])

  const [activeTabId, setActiveTabId] = useState(() => {
    if (tabs.some((t) => t.id === initialTab)) return initialTab
    return tabs[0]?.id || ''
  })

  const currentIndex = useMemo(() => {
    const idx = tabs.findIndex((t) => t.id === activeTabId)
    return idx >= 0 ? idx : 0
  }, [tabs, activeTabId])

  const current = tabs[currentIndex] || null

  useEffect(() => {
    if (!tabs.length) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      } else if (e.key === 'ArrowRight' && tabs.length > 1) {
        const nextIdx = (currentIndex + 1) % tabs.length
        setActiveTabId(tabs[nextIdx].id)
      } else if (e.key === 'ArrowLeft' && tabs.length > 1) {
        const prevIdx = (currentIndex - 1 + tabs.length) % tabs.length
        setActiveTabId(tabs[prevIdx].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [currentIndex, tabs, onClose])

  if (!current) return null

  const goPrev = () => {
    const prevIdx = (currentIndex - 1 + tabs.length) % tabs.length
    setActiveTabId(tabs[prevIdx].id)
  }

  const goNext = () => {
    const nextIdx = (currentIndex + 1) % tabs.length
    setActiveTabId(tabs[nextIdx].id)
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#0E0E0D]/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Bus photos and video tour"
    >
      {/* Top Bar + 3-Tab Switcher (Exterior · Interior · Video Tour) */}
      <div
        className="max-w-3xl w-full mx-auto space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 text-[#F4F2EC]">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[15px] sm:text-[16px] font-bold tracking-tight truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-[12px] text-[#9C9990] truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            aria-label="Close media viewer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Tab Segmented Switcher */}
        {tabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Bus media views"
            className="inline-flex w-full sm:w-auto items-center gap-1 rounded-full bg-[#1C1C1A] border border-white/10 p-1"
          >
            {tabs.map((tab) => {
              const active = tab.id === current.id
              return (
                <button
                  key={tab.id}
                  id={`media-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#F4F2EC] text-[#141413] shadow-xs'
                      : 'text-[#B8B5AC] hover:text-white'
                  }`}
                >
                  {tab.type === 'video' ? (
                    <Video className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Main Media Stage */}
      <div
        className="relative flex-1 flex items-center justify-center my-4 max-w-4xl w-full mx-auto min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {tabs.length > 1 && current.type === 'image' && (
          <button
            type="button"
            onClick={goPrev}
            className="absolute left-0 sm:left-2 z-10 p-2.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 transition cursor-pointer"
            aria-label="Previous media"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {current.type === 'video' ? (
          <div className="w-full max-w-2xl flex flex-col items-center">
            <video
              key={current.src}
              src={current.src}
              poster={current.poster || undefined}
              controls
              playsInline
              preload="metadata"
              className="w-full max-h-[66vh] rounded-2xl bg-black border border-white/10 shadow-2xl"
            >
              Your browser does not support video playback.
            </video>
            <p className="mt-2.5 text-[11.5px] font-mono-tabular text-[#9C9990]">
              Tap Play for the full bus walkthrough tour
            </p>
          </div>
        ) : (
          <img
            key={current.src}
            src={current.src}
            alt={`${title || 'Bus'} — ${current.label}`}
            className="max-h-[68vh] max-w-full rounded-2xl object-contain border border-white/10 shadow-2xl select-none"
          />
        )}

        {tabs.length > 1 && current.type === 'image' && (
          <button
            type="button"
            onClick={goNext}
            className="absolute right-0 sm:right-2 z-10 p-2.5 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 transition cursor-pointer"
            aria-label="Next media"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      {tabs.length > 1 && (
        <div
          className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pb-1"
          onClick={(e) => e.stopPropagation()}
        >
          {tabs.map((tab) => {
            const active = tab.id === current.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                className={`relative shrink-0 h-11 px-1.5 rounded-xl overflow-hidden border-2 transition cursor-pointer flex items-center gap-1.5 ${
                  tab.type === 'image' ? 'w-16 p-0' : 'bg-[#1C1C1A] px-3'
                } ${
                  active
                    ? 'border-[#10B981] opacity-100'
                    : 'border-white/15 opacity-60 hover:opacity-90'
                }`}
                aria-label={`View ${tab.label}`}
              >
                {tab.type === 'image' ? (
                  <>
                    <img
                      src={tab.src}
                      alt={tab.label}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-black/65 text-[9px] font-semibold text-white py-0.5 text-center leading-none">
                      {tab.label}
                    </span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F4F2EC] whitespace-nowrap">
                    <span className="w-5 h-5 rounded-full bg-[#10B981]/20 border border-[#10B981]/45 text-[#10B981] flex items-center justify-center">
                      <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                    </span>
                    <span>Video</span>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
