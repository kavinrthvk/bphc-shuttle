import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Lock,
  RotateCcw,
  Type,
  Upload,
} from 'lucide-react'
import { useDemo } from '../../../context/DemoContext'
import { compressImageFile, isSafeMediaUrl } from '../../../lib/mediaUtils'

export default function AdminStorefrontTab({ role, onToast }) {
  const {
    activePresetId,
    preset,
    skin,
    accent,
    storefront,
    defaultStorefront,
    updateStorefront,
    restoreStorefrontDefaults,
    setSessionHeroVideo,
  } = useDemo()

  const isOwner = role === 'owner'
  const heroFileRef = useRef(null)
  const exteriorFileRef = useRef(null)
  const interiorFileRef = useRef(null)

  const [uploadError, setUploadError] = useState('')
  const [busyField, setBusyField] = useState('')

  const handleCopyChange = (field, value) => {
    if (!isOwner) return
    updateStorefront({ [field]: value })
  }

  const handleHeroMode = (mode) => {
    if (!isOwner) return
    updateStorefront({ heroMediaType: mode })
    onToast?.(
      mode === 'video'
        ? 'Hero switched to looping video.'
        : 'Hero switched to static photo.'
    )
  }

  const handleHeroUrlChange = (value) => {
    if (!isOwner) return
    if (!isSafeMediaUrl(value)) {
      setUploadError('Enter a valid https://, http://, or local /path URL.')
      return
    }
    setUploadError('')
    if (storefront.heroMediaType === 'video') {
      updateStorefront({ heroVideoUrl: value })
    } else {
      updateStorefront({ heroPhotoUrl: value })
    }
  }

  const handleHeroFileUpload = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isOwner) return
    setUploadError('')

    if (file.type === 'video/mp4' || file.type === 'video/webm' || file.type.startsWith('video/')) {
      setSessionHeroVideo(file)
      onToast?.('Local hero video loaded for this session.')
      return
    }

    if (file.type.startsWith('image/')) {
      setBusyField('hero')
      try {
        const compressed = await compressImageFile(file, { maxWidth: 1600, quality: 0.82 })
        updateStorefront({ heroMediaType: 'photo', heroPhotoUrl: compressed })
        onToast?.('Hero photo uploaded and compressed for live preview.')
      } catch (err) {
        setUploadError(err.message || 'Could not process image file.')
      } finally {
        setBusyField('')
      }
      return
    }

    setUploadError('Upload a PNG, JPG, WebP image or an MP4/WebM video file.')
  }

  const handleFleetPhotoUrl = (field, value) => {
    if (!isOwner) return
    if (!isSafeMediaUrl(value)) {
      setUploadError('Enter a valid https://, http://, or local /path URL.')
      return
    }
    setUploadError('')
    updateStorefront({ [field]: value })
  }

  const handleFleetPhotoUpload = async (field, label, e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !isOwner) return
    setUploadError('')
    setBusyField(field)
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1600, quality: 0.82 })
      updateStorefront({ [field]: compressed })
      onToast?.(`${label} updated and saved to browser storage.`)
    } catch (err) {
      setUploadError(err.message || 'Could not process image file.')
    } finally {
      setBusyField('')
    }
  }

  const handleRestore = (section, label) => {
    if (!isOwner) return
    setUploadError('')
    restoreStorefrontDefaults(section)
    onToast?.(`Restored default ${label} for ${preset.label}.`)
  }

  const activeHeroUrl =
    storefront.heroMediaType === 'video' ? storefront.heroVideoUrl : storefront.heroPhotoUrl
  const heroUrlDisplay =
    typeof activeHeroUrl === 'string' && activeHeroUrl.startsWith('data:image/')
      ? ''
      : activeHeroUrl || ''
  const exteriorUrlDisplay =
    typeof storefront.defaultExteriorPhoto === 'string' &&
    storefront.defaultExteriorPhoto.startsWith('data:image/')
      ? ''
      : storefront.defaultExteriorPhoto || ''
  const interiorUrlDisplay =
    typeof storefront.defaultInteriorPhoto === 'string' &&
    storefront.defaultInteriorPhoto.startsWith('data:image/')
      ? ''
      : storefront.defaultInteriorPhoto || ''

  const inputStyle = {
    backgroundColor: skin.pageBg,
    border: `1px solid ${skin.hairlineStrong}`,
  }

  const cardStyle = {
    backgroundColor: skin.surfaceBg,
    border: `1px solid ${skin.hairline}`,
  }

  return (
    <div className="space-y-6">
      {/* Owner-only Lock Banner (shown in Ops mode) */}
      {!isOwner && (
        <div
          id="storefront-owner-lock-banner"
          className="rounded-[8px] px-4 py-3 flex items-start sm:items-center gap-3 text-[13px] text-[#E5E7EB]"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            border: `1px solid ${skin.hairlineStrong}`,
          }}
        >
          <Lock className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-white/75" aria-hidden="true" />
          <span>
            <strong>Owner only</strong> — Storefront copy, hero media, and default fleet photos are
            locked in Ops mode. Switch to Owner to edit.
          </span>
        </div>
      )}

      {/* Top Action Strip */}
      <div
        className="rounded-[8px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={cardStyle}
      >
        <div className="min-w-0">
          <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.14em] text-[#9A948A]">
            Live Preset CMS · {preset.label}
          </p>
          <p className="text-[13.5px] text-[#D4CEC2] mt-1">
            Edits persist per preset and sync immediately across open storefront tabs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to={`/?preset=${activePresetId}`}
            className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-3.5 py-2 text-[12.5px] font-medium text-[#F5F1E8] hover:bg-white/10 transition-colors"
            style={{ border: `1px solid ${skin.hairlineStrong}` }}
          >
            <span>Preview Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>

          <button
            id="btn-restore-all-storefront"
            type="button"
            disabled={!isOwner}
            onClick={() => handleRestore('all', 'storefront copy & media')}
            className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-3.5 py-2 text-[12.5px] font-medium text-[#D4CEC2] hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            style={{ border: `1px solid ${skin.hairline}` }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restore All Defaults</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <div
          className="rounded-[8px] px-4 py-3 flex items-center gap-2.5 text-[13px] text-[#F0B69F]"
          style={{
            backgroundColor: 'rgba(217, 138, 108, 0.12)',
            border: '1px solid rgba(217, 138, 108, 0.35)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* SECTION 1: Hero & Section Copy */}
      <section className="rounded-[8px] overflow-hidden" style={cardStyle}>
        <div
          className="px-5 py-4 flex items-center justify-between gap-3"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <div className="flex items-center gap-2.5">
            <Type className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-[#F5F1E8]">Hero &amp; Section Copy</h2>
          </div>

          <button
            id="btn-restore-copy"
            type="button"
            disabled={!isOwner}
            onClick={() => handleRestore('copy', 'hero & section copy')}
            className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium text-[#D4CEC2] hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            style={{ border: `1px solid ${skin.hairline}` }}
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Restore Default</span>
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label
              htmlFor="sf-hero-headline"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Hero Headline
            </label>
            <input
              id="sf-hero-headline"
              type="text"
              disabled={!isOwner}
              value={storefront.heroHeadline}
              onChange={(e) => handleCopyChange('heroHeadline', e.target.value)}
              placeholder={defaultStorefront.heroHeadline}
              className="w-full rounded-[6px] px-3.5 py-2.5 text-[14px] text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="sf-hero-subtitle"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Hero Subtitle
            </label>
            <input
              id="sf-hero-subtitle"
              type="text"
              disabled={!isOwner}
              value={storefront.heroSubtitle}
              onChange={(e) => handleCopyChange('heroSubtitle', e.target.value)}
              placeholder={defaultStorefront.heroSubtitle}
              className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="sf-hero-cta"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Primary CTA Label
            </label>
            <input
              id="sf-hero-cta"
              type="text"
              disabled={!isOwner}
              value={storefront.heroCtaLabel}
              onChange={(e) => handleCopyChange('heroCtaLabel', e.target.value)}
              placeholder={defaultStorefront.heroCtaLabel}
              className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="sf-schedule-heading"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Schedule Section Heading
            </label>
            <input
              id="sf-schedule-heading"
              type="text"
              disabled={!isOwner}
              value={storefront.scheduleHeading}
              onChange={(e) => handleCopyChange('scheduleHeading', e.target.value)}
              placeholder={defaultStorefront.scheduleHeading}
              className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="sf-schedule-subtitle"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Schedule Subtitle
            </label>
            <input
              id="sf-schedule-subtitle"
              type="text"
              disabled={!isOwner}
              value={storefront.scheduleSubtitle}
              onChange={(e) => handleCopyChange('scheduleSubtitle', e.target.value)}
              placeholder={defaultStorefront.scheduleSubtitle || 'Optional short subtitle'}
              className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="sf-cabin-title"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Cabin Showcase Title
            </label>
            <input
              id="sf-cabin-title"
              type="text"
              disabled={!isOwner}
              value={storefront.cabinTitle}
              onChange={(e) => handleCopyChange('cabinTitle', e.target.value)}
              placeholder={defaultStorefront.cabinTitle}
              className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />
          </div>

          <div>
            <label
              htmlFor="sf-cabin-description"
              className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
            >
              Cabin Description
            </label>
            <input
              id="sf-cabin-description"
              type="text"
              disabled={!isOwner}
              value={storefront.cabinDescription}
              onChange={(e) => handleCopyChange('cabinDescription', e.target.value)}
              placeholder={defaultStorefront.cabinDescription || 'Optional short cabin note'}
              className="w-full rounded-[6px] px-3.5 py-2.5 text-[13.5px] text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />
          </div>
        </div>
      </section>

      {/* SECTION 2: Hero Background Media (Video or Photo) */}
      <section className="rounded-[8px] overflow-hidden" style={cardStyle}>
        <div
          className="px-5 py-4 flex flex-wrap items-center justify-between gap-3"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <div className="flex items-center gap-2.5">
            <Film className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
            <h2 className="text-[15px] font-semibold text-[#F5F1E8]">
              Hero Background Media (Video or Photo)
            </h2>
          </div>

          <button
            id="btn-restore-hero-media"
            type="button"
            disabled={!isOwner}
            onClick={() => handleRestore('hero', 'hero media')}
            className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium text-[#D4CEC2] hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            style={{ border: `1px solid ${skin.hairline}` }}
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Restore Default</span>
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Hero media mode"
                className="inline-flex items-center p-1 rounded-[6px]"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
              >
                <button
                  id="sf-hero-mode-video"
                  type="button"
                  disabled={!isOwner}
                  aria-pressed={storefront.heroMediaType === 'video'}
                  onClick={() => handleHeroMode('video')}
                  className="px-3.5 py-1.5 rounded-[4px] text-[12.5px] font-medium transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  style={
                    storefront.heroMediaType === 'video'
                      ? { backgroundColor: skin.ctaBg, color: skin.ctaInk }
                      : { color: '#B4AEA2' }
                  }
                >
                  Looping Video
                </button>
                <button
                  id="sf-hero-mode-photo"
                  type="button"
                  disabled={!isOwner}
                  aria-pressed={storefront.heroMediaType === 'photo'}
                  onClick={() => handleHeroMode('photo')}
                  className="px-3.5 py-1.5 rounded-[4px] text-[12.5px] font-medium transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  style={
                    storefront.heroMediaType === 'photo'
                      ? { backgroundColor: skin.ctaBg, color: skin.ctaInk }
                      : { color: '#B4AEA2' }
                  }
                >
                  Static Photo
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="sf-hero-media-url"
                className="block font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5"
              >
                {storefront.heroMediaType === 'video' ? 'Custom Video URL (.mp4 / .webm)' : 'Custom Photo URL'}
              </label>
              <input
                id="sf-hero-media-url"
                type="text"
                disabled={!isOwner}
                value={heroUrlDisplay}
                onChange={(e) => handleHeroUrlChange(e.target.value)}
                placeholder={
                  storefront.heroMediaType === 'video'
                    ? defaultStorefront.heroVideoUrl
                    : storefront.heroPhotoUrl?.startsWith('data:image/')
                      ? 'Uploaded image active (paste URL to replace)'
                      : defaultStorefront.heroPhotoUrl
                }
                className="w-full rounded-[6px] px-3.5 py-2.5 text-[13px] font-mono-tabular text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
                style={inputStyle}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={heroFileRef}
                id="sf-hero-media-file"
                type="file"
                accept="image/*,video/mp4,video/webm"
                disabled={!isOwner}
                onChange={handleHeroFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={!isOwner || busyField === 'hero'}
                onClick={() => heroFileRef.current?.click()}
                className="whitespace-nowrap inline-flex items-center gap-2 rounded-[6px] px-4 py-2 text-[12.5px] font-medium text-[#F5F1E8] hover:bg-white/10 transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairlineStrong}` }}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyField === 'hero' ? 'Compressing…' : 'Upload Local Image / Video'}</span>
              </button>

              {storefront.isLocalVideoSession && (
                <span className="font-mono-tabular text-[11px] text-[#B6E5CB]">
                  Session video active
                </span>
              )}
            </div>

            <p className="text-[12px] leading-relaxed text-[#9A948A]">
              Uploaded images are auto-compressed (max 1600px) and saved across reloads. Local video
              previews stay active for this session; use a hosted URL for permanent persistence.
            </p>
          </div>

          {/* Live Thumbnail Preview */}
          <div className="lg:col-span-5">
            <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93] mb-1.5">
              Live Hero Preview
            </p>
            <div
              className="relative aspect-[16/9] w-full rounded-[8px] overflow-hidden bg-black"
              style={{ border: `1px solid ${skin.hairlineStrong}` }}
            >
              {storefront.heroMediaType === 'video' && storefront.heroVideoUrl ? (
                <video
                  key={storefront.heroVideoUrl}
                  src={storefront.heroVideoUrl}
                  poster={storefront.heroPhotoUrl || skin.heroPoster}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <img
                  src={storefront.heroPhotoUrl || skin.heroImage}
                  alt="Hero preview"
                  className="w-full h-full object-cover object-center"
                />
              )}
              <span className="absolute top-2.5 left-2.5 font-mono-tabular text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 rounded-[4px] bg-black/70 text-[#F5F1E8] border border-white/15">
                {storefront.heroMediaType === 'video' ? 'Looping Video' : 'Static Photo'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Default Fleet Exterior & Cabin Interior Photos */}
      <section className="rounded-[8px] overflow-hidden" style={cardStyle}>
        <div
          className="px-5 py-4 flex items-center gap-2.5"
          style={{ borderBottom: `1px solid ${skin.hairline}` }}
        >
          <ImageIcon className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
          <h2 className="text-[15px] font-semibold text-[#F5F1E8]">
            Default Fleet Exterior &amp; Cabin Interior Photos
          </h2>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Exterior Photo */}
          <div
            className="rounded-[8px] p-4 space-y-3.5"
            style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold text-[#F5F1E8]">Exterior Photo</p>
              <button
                id="btn-restore-exterior"
                type="button"
                disabled={!isOwner}
                onClick={() => handleRestore('exterior', 'exterior photo')}
                className="inline-flex items-center gap-1 text-[11.5px] text-[#B4AEA2] hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Restore Default</span>
              </button>
            </div>

            <div
              className="aspect-[16/9] w-full rounded-[6px] overflow-hidden bg-black"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              <img
                src={storefront.defaultExteriorPhoto || defaultStorefront.defaultExteriorPhoto}
                alt="Default fleet exterior preview"
                className="w-full h-full object-cover object-center"
              />
            </div>

            <input
              id="sf-exterior-url"
              type="text"
              disabled={!isOwner}
              value={exteriorUrlDisplay}
              onChange={(e) => handleFleetPhotoUrl('defaultExteriorPhoto', e.target.value)}
              placeholder={
                storefront.defaultExteriorPhoto?.startsWith('data:image/')
                  ? 'Uploaded image active (paste URL to replace)'
                  : 'Paste image URL…'
              }
              className="w-full rounded-[6px] px-3 py-2 text-[12.5px] font-mono-tabular text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />

            <div>
              <input
                ref={exteriorFileRef}
                id="sf-exterior-file"
                type="file"
                accept="image/*"
                disabled={!isOwner}
                onChange={(e) =>
                  handleFleetPhotoUpload('defaultExteriorPhoto', 'Exterior photo', e)
                }
                className="hidden"
              />
              <button
                type="button"
                disabled={!isOwner || busyField === 'defaultExteriorPhoto'}
                onClick={() => exteriorFileRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-[6px] px-3.5 py-2 text-[12.5px] font-medium text-[#F5F1E8] hover:bg-white/10 transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                style={{ border: `1px solid ${skin.hairlineStrong}` }}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {busyField === 'defaultExteriorPhoto' ? 'Compressing…' : 'Upload Exterior Photo'}
                </span>
              </button>
            </div>
          </div>

          {/* Cabin Interior Photo */}
          <div
            className="rounded-[8px] p-4 space-y-3.5"
            style={{ backgroundColor: skin.pageBg, border: `1px solid ${skin.hairline}` }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold text-[#F5F1E8]">Cabin Interior Photo</p>
              <button
                id="btn-restore-interior"
                type="button"
                disabled={!isOwner}
                onClick={() => handleRestore('interior', 'cabin interior photo')}
                className="inline-flex items-center gap-1 text-[11.5px] text-[#B4AEA2] hover:text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Restore Default</span>
              </button>
            </div>

            <div
              className="aspect-[16/9] w-full rounded-[6px] overflow-hidden bg-black"
              style={{ border: `1px solid ${skin.hairline}` }}
            >
              <img
                src={storefront.defaultInteriorPhoto || defaultStorefront.defaultInteriorPhoto}
                alt="Default cabin interior preview"
                className="w-full h-full object-cover object-center"
              />
            </div>

            <input
              id="sf-interior-url"
              type="text"
              disabled={!isOwner}
              value={interiorUrlDisplay}
              onChange={(e) => handleFleetPhotoUrl('defaultInteriorPhoto', e.target.value)}
              placeholder={
                storefront.defaultInteriorPhoto?.startsWith('data:image/')
                  ? 'Uploaded image active (paste URL to replace)'
                  : 'Paste image URL…'
              }
              className="w-full rounded-[6px] px-3 py-2 text-[12.5px] font-mono-tabular text-[#F5F1E8] placeholder:text-[#787268] disabled:opacity-55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
              style={inputStyle}
            />

            <div>
              <input
                ref={interiorFileRef}
                id="sf-interior-file"
                type="file"
                accept="image/*"
                disabled={!isOwner}
                onChange={(e) =>
                  handleFleetPhotoUpload('defaultInteriorPhoto', 'Cabin interior photo', e)
                }
                className="hidden"
              />
              <button
                type="button"
                disabled={!isOwner || busyField === 'defaultInteriorPhoto'}
                onClick={() => interiorFileRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-[6px] px-3.5 py-2 text-[12.5px] font-medium text-[#F5F1E8] hover:bg-white/10 transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                style={{ border: `1px solid ${skin.hairlineStrong}` }}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {busyField === 'defaultInteriorPhoto'
                    ? 'Compressing…'
                    : 'Upload Cabin Interior Photo'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
