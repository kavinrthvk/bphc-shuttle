import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Bus, Camera, Play } from 'lucide-react'
import {
  formatBusLabel,
  formatDuration,
  formatFare,
  formatTime12h,
  normalizeRouteDisplay,
} from '../lib/format'
import { EASE_EDITORIAL } from '../lib/motion'

function getShortVehicleLabel(vehicleType) {
  const raw = String(vehicleType || '').trim()
  if (!raw) return ''
  return raw
    .replace(/^\d+-Seater\s+/i, '')
    .replace(/\s+Executive\s+/i, ' ')
    .replace(/\s+bus$/i, '')
    .trim()
}

export default function BusCard({
  bus,
  route,
  stats,
  onBook,
  onWaitlist,
  onOpenMedia,
}) {
  const [thumbFailed, setThumbFailed] = useState(false)
  const prefersReduced = useReducedMotion()
  const capacity = Math.max(1, Number(bus.capacity || 22))
  const bookedCount = Math.max(0, Number(stats?.booked_count ?? 0))
  const waitlistCount = Math.max(0, Number(stats?.waitlist_count ?? 0))

  const isFull = bookedCount >= capacity || bus.status === 'full'
  const seatsLeft = Math.max(0, capacity - bookedCount)

  const photos = Array.isArray(bus.photos) ? bus.photos.filter(Boolean) : []
  const videoUrl = typeof bus.video_url === 'string' ? bus.video_url.trim() : ''
  const hasMedia = photos.length > 0 || Boolean(videoUrl)
  const features = Array.isArray(bus.features) ? bus.features.filter(Boolean) : []

  const duration = formatDuration(bus.departure_time, bus.arrival_time, bus.duration_label)
  const normalizedRoute = normalizeRouteDisplay(route, bus.route_id)
  const routeDestination =
    normalizedRoute.stops.length === 1
      ? normalizedRoute.stops[0]
      : normalizedRoute.name

  const boardingLabel = bus.boarding_point || 'BITS Main Gate'
  const busLabel = formatBusLabel(bus)
  const agencyName = bus.agency_name?.trim() || ''
  const vehicleType = bus.vehicle_type?.trim() || ''
  const shortVehicle = getShortVehicleLabel(vehicleType)
  const vendorBadgeText = [agencyName, shortVehicle || vehicleType].filter(Boolean).join(' · ')

  const mediaPillParts = []
  if (photos.length > 0) {
    mediaPillParts.push(`${photos.length} ${photos.length === 1 ? 'Photo' : 'Photos'}`)
  }
  if (videoUrl) {
    mediaPillParts.push('Video')
  }
  const mediaPillLabel = mediaPillParts.join(' · ')

  const isCompactDots = capacity > 17

  const openMediaLightbox = (initialTab = 'exterior') => {
    if (!hasMedia || !onOpenMedia) return
    onOpenMedia({
      photos,
      videoUrl,
      initialTab,
      title: `${busLabel} · ${boardingLabel} → ${routeDestination}`,
      subtitle: agencyName
        ? `Operated by ${agencyName}${vehicleType ? ` · ${vehicleType}` : ''}`
        : vehicleType,
    })
  }

  return (
    <article className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E0D6] dark:border-[#2A2926] hover:border-[#CFCAC0] dark:hover:border-[#3A3935] shadow-archival hover:shadow-archival-hover transition-[border-color,box-shadow] duration-200 overflow-hidden">
      {/* Luggage-Tag / Boarding-Pass Top Header Strip */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#FAF8F4]/90 dark:bg-[#131312] border-b border-[#EFECE4] dark:border-[#242320] flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-mono-tabular text-[12px] font-bold tracking-[0.04em] text-[#141413] dark:text-[#F4F2EC] whitespace-nowrap">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isFull
                ? 'bg-[#D97706] dark:bg-[#F59E0B]'
                : 'bg-[#0F6E4A] dark:bg-[#10B981]'
            }`}
          />
          <span>{busLabel}</span>
        </span>

        <span
          translate="no"
          className="font-mono-tabular text-[12px] font-semibold tracking-[0.06em] text-[#52504A] dark:text-[#A39F96] whitespace-nowrap"
        >
          BPHC → {normalizedRoute.code}
        </span>
      </div>

      <div className="p-4 sm:p-5 pb-3.5">
        {/* Time Row: 03:00 AM --- (1h 30m) --- 04:30 AM */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[19px] sm:text-[22px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] whitespace-nowrap">
            {formatTime12h(bus.departure_time)}
          </span>

          <div className="flex-1 flex items-center gap-1.5 min-w-[44px] px-0.5 sm:px-1">
            <span
              aria-hidden="true"
              className="flex-1 border-t border-dashed border-[#D8D3C8] dark:border-[#2E2D2A]"
            />
            {duration && (
              <span className="shrink-0 whitespace-nowrap font-mono-tabular text-[12px] font-medium text-[#52504A] dark:text-[#A39F96] bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] rounded-full px-2.5 py-0.5">
                {duration}
              </span>
            )}
            <span
              aria-hidden="true"
              className="flex-1 border-t border-dashed border-[#D8D3C8] dark:border-[#2E2D2A]"
            />
          </div>

          <span className="font-mono-tabular text-[19px] sm:text-[22px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] whitespace-nowrap">
            {formatTime12h(bus.arrival_time)}
          </span>
        </div>

        {/* Route Title + Operator & Photos/Video Trigger */}
        <div className="mt-2.5">
          <h2 className="text-[15.5px] sm:text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-snug [text-wrap:pretty]">
            {boardingLabel}{' '}
            <span className="text-[#52504A] dark:text-[#A39F96] font-normal" aria-hidden="true">
              →
            </span>{' '}
            {routeDestination}
          </h2>

          {(agencyName || vehicleType || hasMedia) && (
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[12.5px] text-[#52504A] dark:text-[#A39F96] min-w-0">
                <Bus
                  className="w-3.5 h-3.5 text-[#52504A] dark:text-[#A39F96] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {agencyName ? (
                    <>
                      Operated by{' '}
                      <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                        {agencyName}
                      </span>
                      {vehicleType ? ` · ${vehicleType}` : ''}
                    </>
                  ) : (
                    vehicleType
                  )}
                </span>
              </p>

              {hasMedia && (
                <button
                  type="button"
                  onClick={() => openMediaLightbox('exterior')}
                  className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F4] dark:bg-[#1E1E1C] hover:bg-[#EFECE3] dark:hover:bg-[#262523] border border-[#E4E0D6] dark:border-[#2A2926] px-2.5 py-1 text-[12px] font-semibold text-[#141413] dark:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer"
                >
                  {videoUrl ? (
                    <Play
                      className="w-3 h-3 fill-current text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Camera
                      className="w-3 h-3 text-[#0F6E4A] dark:text-[#10B981] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>{videoUrl ? 'Photos & Video' : 'View Photos'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Exterior Bus Photo Thumbnail with Subtle Media Pill & Vendor Badge Overlays */}
        {photos.length > 0 && (
          <button
            type="button"
            onClick={() => openMediaLightbox('exterior')}
            className="group relative mt-3.5 block w-full h-[180px] sm:h-[200px] rounded-2xl overflow-hidden bg-[#EFECE3] dark:bg-[#1E1E1C] border border-[#E8E4DA] dark:border-[#2A2926] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#171716]"
            aria-label={`Inspect ${vendorBadgeText || 'bus'} photos and video tour`}
          >
            {thumbFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#F2F0E8] to-[#E6E3D8] dark:from-[#1E1E1C] dark:to-[#141413] text-[#52504A] dark:text-[#A39F96] pb-6">
                <Bus className="w-7 h-7 opacity-65" aria-hidden="true" />
                <span className="text-[12px] font-medium">
                  Tap to view photos &amp; walkthrough video
                </span>
              </div>
            ) : (
              <img
                src={photos[0]}
                alt={`${agencyName || 'Topcabs'} ${vehicleType || 'SML Executive AC Bus'} exterior`}
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                onError={() => setThumbFailed(true)}
                className="w-full h-full object-cover object-[50%_58%] group-hover:scale-[1.03] transition-transform duration-300 ease-out"
              />
            )}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0E0D]/75 via-[#0E0E0D]/15 to-transparent"
              aria-hidden="true"
            />

            {/* Bottom Overlay Row: Vendor Badge (Left) + Media Pill (Right) */}
            <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-1.5">
              {vendorBadgeText ? (
                <span className="min-w-0 inline-flex items-center gap-1.5 rounded-full bg-[#141413]/85 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[12px] font-semibold text-[#F4F2EC]">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0"
                  />
                  <span className="truncate">{vendorBadgeText}</span>
                </span>
              ) : (
                <span />
              )}

              {mediaPillLabel && (
                <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-full bg-[#141413]/85 backdrop-blur-md border border-white/15 px-2.5 py-1 font-mono-tabular text-[12px] font-semibold text-white">
                  {videoUrl ? (
                    <Play
                      className="w-2.5 h-2.5 fill-current text-[#34D399] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Camera className="w-2.5 h-2.5 text-[#34D399] shrink-0" aria-hidden="true" />
                  )}
                  <span>{mediaPillLabel}</span>
                </span>
              )}
            </div>
          </button>
        )}

        {/* Feature Pills */}
        {features.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {features.map((feat) => (
              <span
                key={feat}
                className="inline-flex items-center whitespace-nowrap rounded-full bg-[#FAF8F4] dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] px-2.5 py-0.5 text-[12px] font-medium text-[#52504A] dark:text-[#B5B2A8]"
              >
                {feat}
              </span>
            ))}
          </div>
        )}

        {/* Seat Availability Section (Per-Bus show_live_count Toggle) */}
        <div className="mt-4">
          {bus.show_live_count === true ? (
            <>
              <div className="flex items-center justify-between gap-2.5">
                <div
                  className={`flex-1 flex flex-wrap items-center ${isCompactDots ? 'gap-[3px] sm:gap-1' : 'gap-1.5'}`}
                  aria-label={`${Math.min(bookedCount, capacity)} of ${capacity} seats booked`}
                >
                  {Array.from({ length: capacity }).map((_, i) => {
                    const filled = isFull || i < bookedCount
                    const dotColor = isFull
                      ? 'bg-[#141413] dark:bg-[#D6D3C9] border-[#141413] dark:border-[#D6D3C9]'
                      : filled
                        ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981]'
                        : 'bg-white dark:bg-transparent border-[#D6D3C8] dark:border-[#2E2D2A]'
                    return (
                      <span
                        key={i}
                        aria-hidden="true"
                        className={`${
                          isCompactDots
                            ? 'h-[7.5px] sm:h-[8px] w-[10px] sm:w-[14px]'
                            : 'h-[11px] flex-1 min-w-[10px] max-w-[26px]'
                        } rounded-full border transition-colors ${dotColor}`}
                      />
                    )
                  })}
                </div>

                {isFull && (
                  <span className="shrink-0 whitespace-nowrap font-mono-tabular text-[12px] font-bold tracking-tight bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5D399] dark:border-[#F59E0B]/40 text-[#92400E] dark:text-[#F59E0B] px-2.5 py-0.5 rounded-full">
                    {capacity}/{capacity} FULL
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[12.5px]">
                {isFull ? (
                  <p className="text-[#52504A] dark:text-[#A39F96]">
                    <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                      {capacity} / {capacity}
                    </span>{' '}
                    booked
                    {waitlistCount > 0 && (
                      <>
                        {' '}
                        ·{' '}
                        <span className="font-mono-tabular font-medium text-[#92400E] dark:text-[#F59E0B]">
                          {waitlistCount} on waitlist
                        </span>
                      </>
                    )}
                  </p>
                ) : (
                  <p className="text-[#52504A] dark:text-[#A39F96]">
                    <motion.span
                      key={`booked-${bookedCount}`}
                      initial={prefersReduced ? false : { opacity: 0, y: 4, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
                      className="inline-block font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]"
                    >
                      {bookedCount}
                    </motion.span>{' '}
                    / <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">{capacity}</span>{' '}
                    booked ·{' '}
                    <motion.span
                      key={`left-${seatsLeft}`}
                      initial={prefersReduced ? false : { opacity: 0, y: 4, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.3, ease: EASE_EDITORIAL }}
                      className="inline-block font-mono-tabular font-semibold text-[#0F6E4A] dark:text-[#10B981]"
                    >
                      {seatsLeft}
                    </motion.span>{' '}
                    {seatsLeft === 1 ? 'seat left' : 'seats left'}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between gap-2.5">
              <span className="font-mono-tabular text-[12.5px] font-semibold text-[#52504A] dark:text-[#B5B2A8] whitespace-nowrap">
                {capacity} {capacity === 1 ? 'seat' : 'seats'}
              </span>

              {isFull ? (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5D399] dark:border-[#F59E0B]/40 px-2.5 py-0.5 font-mono-tabular text-[12px] font-bold text-[#92400E] dark:text-[#F59E0B]">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-[#F59E0B]"
                  />
                  <span>Bus Full</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 px-2.5 py-0.5 font-mono-tabular text-[12px] font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981]"
                  />
                  <span>Seats Open</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Perforated Ticket Divider with Semicircular Notches */}
      <div className="ticket-divider" aria-hidden="true">
        <div className="ticket-divider-line" />
      </div>

      {/* Bottom Price & Action Bar */}
      <div className="px-4 sm:px-5 pt-2.5 pb-4 flex items-center justify-between gap-3">
        <div className="shrink-0">
          <div className="font-mono-tabular text-[22px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-none">
            {formatFare(bus.fare)}
          </div>
          <div className="text-[12px] text-[#52504A] dark:text-[#A39F96] mt-1 whitespace-nowrap">
            per seat
          </div>
        </div>

        {isFull ? (
          <button
            type="button"
            onClick={() => onWaitlist(bus, route)}
            className="shrink-0 whitespace-nowrap inline-flex items-center justify-center rounded-xl bg-[#FEF3E2] dark:bg-[#F59E0B]/15 hover:bg-[#FDE6C4] dark:hover:bg-[#F59E0B]/25 border border-[#D97706] dark:border-[#F59E0B]/60 text-[#92400E] dark:text-[#F59E0B] font-semibold text-[13px] sm:text-[14px] px-3.5 sm:px-4 py-3 active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] dark:focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#171716] cursor-pointer"
          >
            Bus Full · Join Waitlist
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onBook(bus, route)}
            className="group shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#272725] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[13.5px] sm:text-[14px] px-4 sm:px-5 py-3 shadow-[0_1px_2px_rgba(28,25,20,0.12)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#171716] cursor-pointer"
          >
            <span>Book Seat</span>
            <ArrowRight
              className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        )}
      </div>
    </article>
  )
}
