import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, BusFront, Check, RotateCcw, Upload, X } from 'lucide-react'
import { COACH_GALLERY_OPTIONS } from '../../../data/demoPresets'
import { useDemo } from '../../../context/DemoContext'
import { EASE_EDITORIAL } from '../../../lib/motion'
import { compressImageFile, isSafeMediaUrl } from '../../../lib/mediaUtils'

export default function CoachEditorModal({ trip, onClose, onSaved }) {
  const { preset, skin, accent, addTrip, updateTrip } = useDemo()
  const prefersReduced = useReducedMotion()
  const isEditing = Boolean(trip)

  const extFileRef = useRef(null)
  const intFileRef = useRef(null)

  const defaultGallery =
    COACH_GALLERY_OPTIONS.find((g) => g.exterior === trip?.exteriorPhoto)?.id ||
    (preset.id === 'weddings' ? 'sprinter' : preset.id === 'charters' ? 'executive' : 'sleeper')

  const [routeTitle, setRouteTitle] = useState(trip?.routeTitle || '')
  const [originCode, setOriginCode] = useState(trip?.originCode || '')
  const [destinationCode, setDestinationCode] = useState(trip?.destinationCode || '')
  const [corridor, setCorridor] = useState(trip?.corridor || '')
  const [departureDate, setDepartureDate] = useState(trip?.departureDate || 'Sun, 28 Dec')
  const [departureTime, setDepartureTime] = useState(trip?.departureTime || '09:00 PM')
  const [arrivalTime, setArrivalTime] = useState(trip?.arrivalTime || '07:30 AM')
  const [duration, setDuration] = useState(trip?.duration || '10h 30m')
  const [vehicle, setVehicle] = useState(trip?.vehicle || '22-Seater Executive AC Coach')
  const [capacity, setCapacity] = useState(trip?.capacity || 22)
  const [price, setPrice] = useState(trip?.price ?? (preset.paymentRequired ? 1850 : 0))
  const [boardingGate, setBoardingGate] = useState(trip?.boardingGate || 'Bay 01')
  const [pickupsText, setPickupsText] = useState(
    (trip?.pickupPoints || ['Gachibowli Circle', 'Kondapur Junction']).join(', ')
  )
  const [galleryId, setGalleryId] = useState(defaultGallery)
  const [customExteriorPhoto, setCustomExteriorPhoto] = useState(trip?.customExteriorPhoto || '')
  const [customInteriorPhoto, setCustomInteriorPhoto] = useState(trip?.customInteriorPhoto || '')
  const [uploadingField, setUploadingField] = useState('')
  const [mediaError, setMediaError] = useState('')
  const [showLiveCount, setShowLiveCount] = useState(trip ? trip.showLiveCount !== false : true)
  const [bookingsOpen, setBookingsOpen] = useState(trip ? trip.bookingsOpen !== false : true)
  const [error, setError] = useState('')

  const activeGallery =
    COACH_GALLERY_OPTIONS.find((g) => g.id === galleryId) || COACH_GALLERY_OPTIONS[0]

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const handlePhotoUpload = async (field, e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMediaError('')
    setUploadingField(field)
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1600, quality: 0.82 })
      if (field === 'exterior') setCustomExteriorPhoto(compressed)
      else setCustomInteriorPhoto(compressed)
    } catch (err) {
      setMediaError(err.message || 'Could not process image file.')
    } finally {
      setUploadingField('')
    }
  }

  const handlePhotoUrl = (field, value) => {
    if (!isSafeMediaUrl(value)) {
      setMediaError('Enter a valid https://, http://, or local /path URL.')
      return
    }
    setMediaError('')
    if (field === 'exterior') setCustomExteriorPhoto(value)
    else setCustomInteriorPhoto(value)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!routeTitle.trim()) {
      setError('Enter a route title (e.g. HYD → CHIKMAGALUR).')
      return
    }
    const cleanPickups = pickupsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const payload = {
      routeTitle: routeTitle.trim(),
      originCode: (originCode.trim() || routeTitle.split('→')[0] || 'ORIGIN').trim().toUpperCase(),
      destinationCode: (destinationCode.trim() || routeTitle.split('→')[1] || 'DEST')
        .trim()
        .toUpperCase(),
      corridor: corridor.trim() || 'Direct Express',
      departureDate: departureDate.trim() || 'Sun, 28 Dec',
      departureTime: departureTime.trim() || '09:00 PM',
      arrivalTime: arrivalTime.trim() || '07:30 AM',
      duration: duration.trim() || '1h 00m',
      vehicle: vehicle.trim() || '22-Seater Executive AC Coach',
      capacity: Math.max(4, Number(capacity) || 22),
      price: preset.paymentRequired ? Math.max(0, Number(price) || 0) : 0,
      boardingGate: boardingGate.trim() || 'Bay 01',
      pickupPoints: cleanPickups.length > 0 ? cleanPickups : ['Main Pickup Point'],
      galleryId,
      customExteriorPhoto: customExteriorPhoto.trim(),
      customInteriorPhoto: customInteriorPhoto.trim(),
      showLiveCount,
      bookingsOpen,
    }

    if (isEditing) {
      updateTrip(trip.id, payload)
      onSaved?.(`Updated ${payload.routeTitle}.`)
    } else {
      addTrip(payload)
      onSaved?.(`Published ${payload.routeTitle} live on storefront.`)
    }
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-[4px] overscroll-contain"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coach-editor-title"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[640px] rounded-[8px] overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.88)] text-[#F5F1E8] max-h-[92svh] flex flex-col"
        style={{
          backgroundColor: skin.surfaceBg,
          border: `1px solid ${skin.hairlineStrong}`,
        }}
      >
        <div
          className="px-5 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <div className="flex items-center gap-2.5">
            <BusFront className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
            <div>
              <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.14em] text-[#9A948A]">
                Fleet CRUD · Syncs Live to Storefront
              </p>
              <h2 id="coach-editor-title" className="text-[18px] font-semibold text-[#F5F1E8]">
                {isEditing ? 'Edit Departure & Coach' : 'Add New Departure / Coach'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close coach editor"
            className="p-2 rounded-[6px] text-[#B4AEA2] hover:text-white cursor-pointer"
            style={{ border: `1px solid ${skin.hairline}` }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-[6px] border border-[#D98A6C]/45 bg-[#D98A6C]/12 px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] text-[#F0B69F]">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label
                htmlFor="coach-route-title"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Route Title *
              </label>
              <input
                id="coach-route-title"
                type="text"
                value={routeTitle}
                onChange={(e) => setRouteTitle(e.target.value)}
                placeholder="HYD → CHIKMAGALUR"
                className="w-full rounded-[6px] px-3 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
              />
            </div>

            <div>
              <label
                htmlFor="coach-origin"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Origin Code
              </label>
              <input
                id="coach-origin"
                type="text"
                value={originCode}
                onChange={(e) => setOriginCode(e.target.value)}
                placeholder="HYD"
                className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8] placeholder:text-[#787268]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>

            <div>
              <label
                htmlFor="coach-dest"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Destination Code
              </label>
              <input
                id="coach-dest"
                type="text"
                value={destinationCode}
                onChange={(e) => setDestinationCode(e.target.value)}
                placeholder="CHIKMAGALUR"
                className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8] placeholder:text-[#787268]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>

            <div>
              <label
                htmlFor="coach-date"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Date
              </label>
              <input
                id="coach-date"
                type="text"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>

            <div>
              <label
                htmlFor="coach-corridor"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Corridor / Subtitle
              </label>
              <input
                id="coach-corridor"
                type="text"
                value={corridor}
                onChange={(e) => setCorridor(e.target.value)}
                placeholder="Western Ghats Express"
                className="w-full rounded-[6px] px-3 py-2 text-[13px] text-[#F5F1E8] placeholder:text-[#787268]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="coach-dep-time"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Departure
              </label>
              <input
                id="coach-dep-time"
                type="text"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>
            <div>
              <label
                htmlFor="coach-arr-time"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Arrival
              </label>
              <input
                id="coach-arr-time"
                type="text"
                value={arrivalTime}
                onChange={(e) => setArrivalTime(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>
            <div>
              <label
                htmlFor="coach-duration"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Duration
              </label>
              <input
                id="coach-duration"
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label
                htmlFor="coach-vehicle"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Vehicle Model
              </label>
              <input
                id="coach-vehicle"
                type="text"
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>

            <div className={preset.paymentRequired ? 'sm:col-span-3' : 'sm:col-span-6'}>
              <label
                htmlFor="coach-capacity"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Seat Capacity
              </label>
              <input
                id="coach-capacity"
                type="number"
                min={4}
                max={60}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>

            {preset.paymentRequired && (
              <div className="sm:col-span-3">
                <label
                  htmlFor="coach-price"
                  className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
                >
                  Fare (₹)
                </label>
                <input
                  id="coach-price"
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[13px] text-[#F5F1E8]"
                  style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="coach-pickups"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Pickup Points (comma-separated)
              </label>
              <input
                id="coach-pickups"
                type="text"
                value={pickupsText}
                onChange={(e) => setPickupsText(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>
            <div>
              <label
                htmlFor="coach-bay"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                Boarding Bay
              </label>
              <input
                id="coach-bay"
                type="text"
                value={boardingGate}
                onChange={(e) => setBoardingGate(e.target.value)}
                className="w-full rounded-[6px] px-3 py-2 text-[13px] text-[#F5F1E8]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              />
            </div>
          </div>

          {/* Coach Photo Gallery Selection */}
          <div className="space-y-3.5">
            <div>
              <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-2">
                Coach Photo Set
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {COACH_GALLERY_OPTIONS.map((opt) => {
                  const selected =
                    galleryId === opt.id && !customExteriorPhoto && !customInteriorPhoto
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setGalleryId(opt.id)
                        setCustomExteriorPhoto('')
                        setCustomInteriorPhoto('')
                        setMediaError('')
                      }}
                      className="rounded-[6px] overflow-hidden text-left transition-colors cursor-pointer"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${selected ? 'rgba(255, 255, 255, 0.45)' : skin.hairline}`,
                      }}
                    >
                      <div className="relative aspect-[16/10] bg-black">
                        <img src={opt.interior} alt={opt.label} className="w-full h-full object-cover" />
                        {selected && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center bg-[#F7F5F0] text-[#111111]">
                            <Check className="w-3 h-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="px-2 py-1.5 text-[11px] font-medium text-[#E5DFD3] truncate">
                        {opt.label}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Optional Custom Per-Departure Bus Photos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Custom Exterior Photo */}
              <div
                className="rounded-[6px] p-3 space-y-2.5"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#A49E93]">
                    Custom Exterior Photo
                  </span>
                  {customExteriorPhoto && (
                    <button
                      type="button"
                      onClick={() => setCustomExteriorPhoto('')}
                      className="inline-flex items-center gap-1 text-[10.5px] text-[#B4AEA2] hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                <div
                  className="aspect-[16/10] w-full rounded-[4px] overflow-hidden bg-black"
                  style={{ border: `1px solid ${skin.hairline}` }}
                >
                  <img
                    src={customExteriorPhoto || activeGallery.exterior}
                    alt="Departure exterior preview"
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <input
                  id="coach-custom-exterior-url"
                  type="text"
                  value={customExteriorPhoto.startsWith('data:image/') ? '' : customExteriorPhoto}
                  onChange={(e) => handlePhotoUrl('exterior', e.target.value)}
                  placeholder={
                    customExteriorPhoto.startsWith('data:image/')
                      ? 'Uploaded image active'
                      : 'Paste exterior URL…'
                  }
                  className="w-full rounded-[5px] px-2.5 py-1.5 font-mono-tabular text-[11.5px] text-[#F5F1E8] placeholder:text-[#787268]"
                  style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
                />

                <input
                  ref={extFileRef}
                  id="coach-custom-exterior-file"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoUpload('exterior', e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingField === 'exterior'}
                  onClick={() => extFileRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium text-[#E5DFD3] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-45"
                  style={{ border: `1px solid ${skin.hairlineStrong}` }}
                >
                  <Upload className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {uploadingField === 'exterior' ? 'Compressing…' : 'Upload Exterior'}
                  </span>
                </button>
              </div>

              {/* Custom Cabin Interior Photo */}
              <div
                className="rounded-[6px] p-3 space-y-2.5"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#A49E93]">
                    Custom Cabin Interior Photo
                  </span>
                  {customInteriorPhoto && (
                    <button
                      type="button"
                      onClick={() => setCustomInteriorPhoto('')}
                      className="inline-flex items-center gap-1 text-[10.5px] text-[#B4AEA2] hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                <div
                  className="aspect-[16/10] w-full rounded-[4px] overflow-hidden bg-black"
                  style={{ border: `1px solid ${skin.hairline}` }}
                >
                  <img
                    src={customInteriorPhoto || activeGallery.interior}
                    alt="Departure cabin interior preview"
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <input
                  id="coach-custom-interior-url"
                  type="text"
                  value={customInteriorPhoto.startsWith('data:image/') ? '' : customInteriorPhoto}
                  onChange={(e) => handlePhotoUrl('interior', e.target.value)}
                  placeholder={
                    customInteriorPhoto.startsWith('data:image/')
                      ? 'Uploaded image active'
                      : 'Paste interior URL…'
                  }
                  className="w-full rounded-[5px] px-2.5 py-1.5 font-mono-tabular text-[11.5px] text-[#F5F1E8] placeholder:text-[#787268]"
                  style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
                />

                <input
                  ref={intFileRef}
                  id="coach-custom-interior-file"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoUpload('interior', e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingField === 'interior'}
                  onClick={() => intFileRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium text-[#E5DFD3] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-45"
                  style={{ border: `1px solid ${skin.hairlineStrong}` }}
                >
                  <Upload className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {uploadingField === 'interior' ? 'Compressing…' : 'Upload Interior'}
                  </span>
                </button>
              </div>
            </div>

            {mediaError && (
              <p className="text-[12px] text-[#F0B69F]">{mediaError}</p>
            )}
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label
              className="flex items-center justify-between gap-3 rounded-[6px] px-3.5 py-2.5 cursor-pointer"
              style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
            >
              <span className="text-[12.5px] text-[#E5DFD3]">Show Live Seat Count</span>
              <input
                type="checkbox"
                checked={showLiveCount}
                onChange={(e) => setShowLiveCount(e.target.checked)}
                className="accent-[#F7F5F0] w-4 h-4 cursor-pointer"
              />
            </label>

            <label
              className="flex items-center justify-between gap-3 rounded-[6px] px-3.5 py-2.5 cursor-pointer"
              style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
            >
              <span className="text-[12.5px] text-[#E5DFD3]">Accepting Bookings</span>
              <input
                type="checkbox"
                checked={bookingsOpen}
                onChange={(e) => setBookingsOpen(e.target.checked)}
                className="accent-[#F7F5F0] w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

          <div
            className="pt-4 flex items-center justify-end gap-2.5"
            style={{ borderTop: `1px solid ${skin.hairline}` }}
          >
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-[6px] px-4 py-2.5 text-[12.5px] font-medium text-[#B4AEA2] hover:text-white cursor-pointer"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              Cancel
            </button>
            <button
              id="btn-save-coach"
              type="submit"
              className="whitespace-nowrap rounded-[6px] px-5 py-2.5 text-[12.5px] font-semibold cursor-pointer hover:opacity-92"
              style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
            >
              {isEditing ? 'Save Departure' : 'Publish Departure Live'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
