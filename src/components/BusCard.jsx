import { ArrowRight, Bus } from 'lucide-react'
import { formatDuration, formatFare, formatTime12h } from '../lib/format'

export default function BusCard({
  bus,
  route,
  stats,
  onBook,
  onWaitlist,
  onOpenPhotos,
}) {
  const capacity = Math.max(1, Number(bus.capacity || 13))
  const bookedCount = Math.max(0, Number(stats?.booked_count ?? 0))
  const waitlistCount = Math.max(0, Number(stats?.waitlist_count ?? 0))
  const thresholdPct = Number(bus.confirm_threshold_pct || 70)
  const thresholdSeats = Math.ceil((capacity * thresholdPct) / 100)

  const isFull = bookedCount >= capacity || bus.status === 'full'
  const isConfirmed = !isFull && (bus.status === 'confirmed' || bookedCount >= thresholdSeats)
  const remainingToConfirm = Math.max(0, thresholdSeats - bookedCount)

  const photos = Array.isArray(bus.photos) ? bus.photos.filter(Boolean) : []
  const features = Array.isArray(bus.features) ? bus.features.filter(Boolean) : []

  const duration = formatDuration(bus.departure_time, bus.arrival_time, bus.duration_label)
  const routeDestination =
    route?.stops?.length === 1
      ? route.stops[0]
      : route?.name || 'Destination'

  const boardingLabel = bus.boarding_point || 'BPHC Main Gate'
  const vehicleAgency = [bus.vehicle_type, bus.agency_name].filter(Boolean).join(' • ')

  const isCompactDots = capacity > 17

  return (
    <article className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] overflow-hidden">
      <div className="p-4 sm:p-5 pb-3.5">
        {/* Time Row: 06:00 AM --- (1h 30m) --- 07:30 AM */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[20px] sm:text-[22px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] whitespace-nowrap">
            {formatTime12h(bus.departure_time)}
          </span>

          <div className="flex-1 flex items-center gap-1.5 min-w-[70px] px-1">
            <span className="flex-1 border-t border-dashed border-[#D8D5CC] dark:border-[#2E2D2A]" />
            {duration && (
              <span className="shrink-0 font-mono-tabular text-[11px] font-medium text-[#6B6860] dark:text-[#9C9990] bg-[#FAF9F5] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] rounded-full px-2.5 py-0.5">
                {duration}
              </span>
            )}
            <span className="flex-1 border-t border-dashed border-[#D8D5CC] dark:border-[#2E2D2A]" />
          </div>

          <span className="font-mono-tabular text-[20px] sm:text-[22px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] whitespace-nowrap">
            {formatTime12h(bus.arrival_time)}
          </span>
        </div>

        {/* Route & Vehicle info */}
        <div className="mt-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] sm:text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-snug">
              {boardingLabel}{' '}
              <span className="text-[#78756C] dark:text-[#9C9990] font-normal">→</span>{' '}
              {routeDestination}
            </h2>
            {Number(bus.bus_number) > 1 && (
              <span className="shrink-0 font-mono-tabular text-[11px] font-semibold bg-[#F6F5F0] dark:bg-[#22211F] border border-[#E4E2DA] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] px-2 py-0.5 rounded-md">
                Bus #{bus.bus_number}
              </span>
            )}
          </div>

          {vehicleAgency && (
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[#6B6860] dark:text-[#9C9990]">
              <Bus className="w-3.5 h-3.5 text-[#8A877E] dark:text-[#7E7B73] shrink-0" />
              <span className="truncate">{vehicleAgency}</span>
            </p>
          )}
        </div>

        {/* 3-Photo Thumbnail Strip */}
        {photos.length > 0 && (
          <div className="mt-3.5 grid grid-cols-3 gap-2">
            {photos.slice(0, 3).map((src, idx) => {
              const extraCount = idx === 2 && photos.length > 3 ? photos.length - 3 : 0
              return (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => onOpenPhotos(photos, idx, `${boardingLabel} → ${routeDestination}`)}
                  className="group relative aspect-[16/10] rounded-xl overflow-hidden bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#EAE8E0] dark:border-[#2A2926] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#141413]/30 dark:focus:ring-[#F4F2EC]/30"
                  aria-label={`View bus photo ${idx + 1} of ${photos.length}`}
                >
                  <img
                    src={src}
                    alt={`${bus.vehicle_type || 'Shuttle'} photo ${idx + 1}`}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300"
                  />
                  {extraCount > 0 && (
                    <div className="absolute inset-0 bg-[#141413]/55 flex items-center justify-center font-mono-tabular text-[13px] font-bold text-white">
                      +{extraCount}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* Feature Pills */}
        {features.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {features.map((feat) => (
              <span
                key={feat}
                className="inline-flex items-center rounded-full bg-[#FAF9F5] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] px-2.5 py-0.5 text-[11.5px] font-medium text-[#5C5A52] dark:text-[#B5B2A8]"
              >
                {feat}
              </span>
            ))}
          </div>
        )}

        {/* Live Seat-Dot Strip */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-2.5">
            <div
              className={`flex-1 flex flex-wrap items-center ${isCompactDots ? 'gap-1' : 'gap-1.5'}`}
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
                    className={`${
                      isCompactDots
                        ? 'h-[8px] w-[14px]'
                        : 'h-[11px] flex-1 min-w-[10px] max-w-[26px]'
                    } rounded-full border transition-colors ${dotColor}`}
                  />
                )
              })}
            </div>

            {isFull && (
              <span className="shrink-0 font-mono-tabular text-[11px] font-bold tracking-tight bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5D399] dark:border-[#F59E0B]/40 text-[#B45309] dark:text-[#F59E0B] px-2.5 py-0.5 rounded-full">
                {capacity}/{capacity} FULL
              </span>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 text-[12.5px]">
            {isFull ? (
              <p className="text-[#78756C] dark:text-[#9C9990]">
                <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                  {capacity}/{capacity}
                </span>{' '}
                seats filled
                {waitlistCount > 0 && (
                  <>
                    {' '}
                    ·{' '}
                    <span className="font-mono-tabular font-medium text-[#B45309] dark:text-[#F59E0B]">
                      {waitlistCount} on waitlist
                    </span>
                  </>
                )}
              </p>
            ) : isConfirmed ? (
              <p className="text-[#0F6E4A] dark:text-[#10B981] font-semibold">
                Confirmed{' '}
                <span className="font-mono-tabular">
                  ({bookedCount}/{capacity})
                </span>
              </p>
            ) : (
              <p className="text-[#6B6860] dark:text-[#9C9990]">
                <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                  {bookedCount}/{capacity}
                </span>{' '}
                booked ·{' '}
                <span className="font-mono-tabular font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                  {remainingToConfirm}
                </span>{' '}
                more to confirm ({thresholdPct}%)
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Perforated Ticket Divider with Semicircular Notches */}
      <div className="ticket-divider" aria-hidden="true">
        <div className="ticket-divider-line" />
      </div>

      {/* Bottom Price & Action Bar */}
      <div className="px-4 sm:px-5 pt-2.5 pb-4 flex items-center justify-between gap-3">
        <div>
          <div className="font-mono-tabular text-[22px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-none">
            {formatFare(bus.fare)}
          </div>
          <div className="text-[12px] text-[#78756C] dark:text-[#9C9990] mt-1">per seat</div>
        </div>

        {isFull ? (
          <button
            type="button"
            onClick={() => onWaitlist(bus, route)}
            className="inline-flex items-center justify-center rounded-xl bg-[#FEF3E2] dark:bg-[#F59E0B]/15 hover:bg-[#FDE6C4] dark:hover:bg-[#F59E0B]/25 border border-[#D97706] dark:border-[#F59E0B]/60 text-[#B45309] dark:text-[#F59E0B] font-semibold text-[13.5px] sm:text-[14px] px-4 py-3 active:scale-[0.98] transition cursor-pointer"
          >
            Bus Full — Join Waitlist
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onBook(bus, route)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#272725] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14px] px-5 py-3 shadow-[0_1px_2px_rgba(20,20,19,0.12)] active:scale-[0.98] transition cursor-pointer"
          >
            <span>Book Seat</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </article>
  )
}
