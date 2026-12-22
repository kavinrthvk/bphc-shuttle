import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import {
  AlertTriangle,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Power,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { formatINR } from '../../../data/demoPresets'
import { useDemo } from '../../../context/DemoContext'
import CoachEditorModal from './CoachEditorModal'

export default function AdminFleetTab({ role, onToast, onSwitchToRefunds }) {
  const {
    preset,
    skin,
    accent,
    trips,
    showLiveSeatCount,
    setGlobalShowLiveSeatCount,
    updateTrip,
    deleteBusSafe,
    cancelCoachAndQueueRefunds,
  } = useDemo()

  const isOwner = role === 'owner'
  const [editorTrip, setEditorTrip] = useState(null)
  const [creatingNew, setCreatingNew] = useState(false)
  const [deleteDialog, setDeleteDialog] = useState(null) // { trip, activeCount, error }

  const handleToggleGlobalLiveCount = () => {
    const next = !showLiveSeatCount
    setGlobalShowLiveSeatCount(next)
    onToast?.(
      next
        ? 'Storefront now displays live remaining seat counts.'
        : 'Exact seat numbers hidden on storefront — showing calm Open / Limited status.'
    )
  }

  const handleDeleteAttempt = (trip) => {
    if (!isOwner) return
    if (trip.activeBookingCount > 0) {
      setDeleteDialog({
        trip,
        blocked: true,
        activeCount: trip.activeBookingCount,
        message: `Blocked by delete_bus_safe: ${trip.activeBookingCount} active booking${
          trip.activeBookingCount === 1 ? '' : 's'
        } exist on ${trip.routeTitle}. Cancel the coach and queue passenger refunds first.`,
      })
    } else {
      setDeleteDialog({
        trip,
        blocked: false,
        activeCount: 0,
        message: `Remove "${trip.routeTitle}" (${trip.departureDate} · ${trip.departureTime}) permanently? It has 0 active bookings.`,
      })
    }
  }

  const handleConfirmCleanDelete = () => {
    if (!deleteDialog?.trip) return
    const res = deleteBusSafe(deleteDialog.trip.id)
    if (res.ok) {
      onToast?.(`Removed ${deleteDialog.trip.routeTitle} from active fleet.`)
      setDeleteDialog(null)
    } else {
      setDeleteDialog({
        trip: deleteDialog.trip,
        blocked: true,
        activeCount: res.activeCount,
        message: res.error,
      })
    }
  }

  const handleBulkCancelAndRefund = () => {
    if (!deleteDialog?.trip) return
    const affected = cancelCoachAndQueueRefunds(
      deleteDialog.trip.id,
      `Coach cancelled (${deleteDialog.trip.routeTitle}) — full refund queued`
    )
    onToast?.(
      `Closed ${deleteDialog.trip.routeTitle} and queued ${affected} booking${
        affected === 1 ? '' : 's'
      } in Refunds Desk.`
    )
    setDeleteDialog(null)
    onSwitchToRefunds?.()
  }

  return (
    <div className="space-y-5">
      {/* Global Storefront Visibility Card + Add Coach Button */}
      <div
        className="rounded-[8px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: skin.surfaceBg,
          border: `1px solid ${skin.hairline}`,
        }}
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className="w-9 h-9 rounded-[6px] shrink-0 flex items-center justify-center mt-0.5"
            style={{
              backgroundColor: skin.pageBg,
              border: `1px solid ${skin.hairlineStrong}`,
            }}
          >
            {showLiveSeatCount ? (
              <Eye className="w-4 h-4" style={{ color: accent.hex }} aria-hidden="true" />
            ) : (
              <EyeOff className="w-4 h-4 text-[#B4AEA2]" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold text-[#F5F1E8]">
                Show Live Seat Count on Storefront
              </h2>
              <span
                className="font-mono-tabular text-[10.5px] uppercase tracking-[0.1em] px-2 py-0.5 rounded-[4px]"
                style={{
                  backgroundColor: showLiveSeatCount
                    ? 'rgba(126,200,160,0.14)'
                    : 'rgba(200,169,126,0.14)',
                  color: showLiveSeatCount ? '#B6E5CB' : '#E6CFA8',
                }}
              >
                {showLiveSeatCount ? 'Visible on /' : 'Hidden on /'}
              </span>
            </div>
            <p className="text-[12.5px] text-[#A49E93] mt-1 leading-relaxed">
              Toggle OFF during early sales to replace exact counts (&ldquo;14 of 22 Open&rdquo;)
              with calm availability labels (&ldquo;Seats Open&rdquo; / &ldquo;Limited Seats&rdquo;)
              while keeping live numbers visible here.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            id="btn-toggle-global-live-count"
            type="button"
            role="switch"
            aria-checked={showLiveSeatCount}
            onClick={handleToggleGlobalLiveCount}
            className="whitespace-nowrap inline-flex items-center gap-2.5 rounded-[6px] px-3.5 py-2.5 text-[12.5px] font-medium text-[#F5F1E8] transition-colors cursor-pointer"
            style={{
              backgroundColor: skin.pageBg,
              border: `1px solid ${showLiveSeatCount ? accent.hex : skin.hairlineStrong}`,
            }}
          >
            <span
              className="relative inline-flex h-5 w-9 items-center rounded-full transition-colors"
              style={{
                backgroundColor: showLiveSeatCount ? '#16A34A' : 'rgba(255,255,255,0.18)',
              }}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  showLiveSeatCount ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
            <span>{showLiveSeatCount ? 'Live Count ON' : 'Live Count OFF'}</span>
          </button>

          <button
            id="btn-add-new-coach"
            type="button"
            onClick={() => setCreatingNew(true)}
            className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] px-4 py-2.5 text-[12.5px] font-semibold cursor-pointer hover:opacity-92 transition-opacity"
            style={{ backgroundColor: skin.ctaBg, color: skin.ctaInk }}
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add New Departure / Coach</span>
          </button>
        </div>
      </div>

      {/* Coach Cards Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {trips.map((trip) => (
          <div
            key={trip.id}
            data-fleet-trip={trip.id}
            className="rounded-[8px] overflow-hidden flex flex-col justify-between"
            style={{
              backgroundColor: skin.surfaceBg,
              border: `1px solid ${skin.hairline}`,
            }}
          >
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-32 h-36 sm:h-28 rounded-[6px] overflow-hidden shrink-0 border border-white/10 bg-black">
                <img
                  src={trip.cardImage || trip.exteriorPhoto}
                  alt={trip.vehicle}
                  width={256}
                  height={224}
                  className="w-full h-full object-cover scale-[1.07] origin-[40%_40%]"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[16px] font-semibold text-[#F5F1E8] truncate">
                      {trip.routeTitle}
                    </h3>
                    <p className="font-mono-tabular text-[12px] text-[#A49E93] mt-0.5">
                      {trip.departureDate} · {trip.departureTime} → {trip.arrivalTime}
                    </p>
                  </div>

                  <span
                    className="shrink-0 whitespace-nowrap font-mono-tabular text-[10.5px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-[4px]"
                    style={{
                      backgroundColor: trip.bookingsOpen
                        ? 'rgba(126,200,160,0.14)'
                        : 'rgba(217,138,108,0.16)',
                      color: trip.bookingsOpen ? '#B6E5CB' : '#F0B69F',
                    }}
                  >
                    {trip.bookingsOpen ? 'Open' : 'Closed'}
                  </span>
                </div>

                <p className="text-[12.5px] text-[#D4CEC2] truncate">
                  {trip.vehicle} · {trip.boardingGate}
                  {preset.paymentRequired ? ` · ${formatINR(trip.price)}` : ' · Complimentary'}
                </p>

                {/* Live Admin Inventory Bar (Always visible in Admin!) */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono-tabular text-[11.5px]">
                    <span className="text-[#E5DFD3]">
                      {trip.reservedSeats}/{trip.capacity} seats booked ({trip.activeBookingCount}{' '}
                      active)
                    </span>
                    <span style={{ color: accent.hex }}>{trip.remainingSeats} open</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${trip.occupancyPct}%`,
                        backgroundColor: accent.hex,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Control Footer */}
            <div
              className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2"
              style={{
                backgroundColor: skin.pageBg,
                borderTop: `1px solid ${skin.hairline}`,
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = trip.showLiveCount === false
                    updateTrip(trip.id, { showLiveCount: next })
                    onToast?.(
                      `${trip.routeTitle}: storefront live seat count ${next ? 'shown' : 'hidden'}.`
                    )
                  }}
                  className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium text-[#D4CEC2] hover:text-white cursor-pointer"
                  style={{ border: `1px solid ${skin.hairline}` }}
                >
                  {trip.showLiveCount !== false ? (
                    <Eye className="w-3.5 h-3.5 text-[#7EC8A0]" aria-hidden="true" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#9A948A]" aria-hidden="true" />
                  )}
                  <span>{trip.showLiveCount !== false ? 'Count Shown' : 'Count Hidden'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !trip.bookingsOpen
                    updateTrip(trip.id, { bookingsOpen: next })
                    onToast?.(
                      `${trip.routeTitle}: bookings ${next ? 're-opened' : 'closed'} on storefront.`
                    )
                  }}
                  className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium text-[#D4CEC2] hover:text-white cursor-pointer"
                  style={{ border: `1px solid ${skin.hairline}` }}
                >
                  <Power
                    className={`w-3.5 h-3.5 ${trip.bookingsOpen ? 'text-[#7EC8A0]' : 'text-[#F0B69F]'}`}
                    aria-hidden="true"
                  />
                  <span>{trip.bookingsOpen ? 'Close Bookings' : 'Reopen Bookings'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorTrip(trip)}
                  className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium text-[#F5F1E8] hover:bg-white/10 cursor-pointer"
                  style={{ border: `1px solid ${skin.hairlineStrong}` }}
                >
                  <Edit3 className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  disabled={!isOwner}
                  onClick={() => handleDeleteAttempt(trip)}
                  title={isOwner ? 'Delete coach safely' : 'Owner only'}
                  className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-[11.5px] font-medium transition-colors disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                  style={{
                    border: isOwner
                      ? '1px solid rgba(248, 113, 113, 0.35)'
                      : `1px solid ${skin.hairline}`,
                    color: isOwner ? '#FCA5A5' : '#8E887E',
                  }}
                >
                  {isOwner ? (
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{isOwner ? 'Delete' : 'Owner only'}</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Safe Delete Coach Protection Modal */}
      {deleteDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-[4px]"
          onClick={() => setDeleteDialog(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] rounded-[8px] p-5 sm:p-6 space-y-4 shadow-[0_28px_80px_rgba(0,0,0,0.9)]"
            style={{
              backgroundColor: skin.surfaceBg,
              border: `1px solid ${
                deleteDialog.blocked ? 'rgba(217,138,108,0.5)' : 'rgba(248,113,113,0.45)'
              }`,
            }}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  deleteDialog.blocked ? 'text-[#F0B69F]' : 'text-red-400'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.12em] text-[#A49E93]">
                  {deleteDialog.blocked ? 'Safe Delete Protection Triggered' : 'Confirm Coach Deletion'}
                </p>
                <h3 className="text-[17px] font-semibold text-[#F5F1E8] mt-0.5">
                  {deleteDialog.trip.routeTitle}
                </h3>
                <p className="text-[13px] text-[#D4CEC2] leading-relaxed mt-2">
                  {deleteDialog.message}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteDialog(null)}
                className="whitespace-nowrap rounded-[6px] px-3.5 py-2 text-[12.5px] font-medium text-[#B4AEA2] hover:text-white cursor-pointer"
                style={{ border: `1px solid ${skin.hairline}` }}
              >
                Cancel
              </button>

              {deleteDialog.blocked ? (
                <button
                  id="btn-cancel-coach-queue-refunds"
                  type="button"
                  onClick={handleBulkCancelAndRefund}
                  className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-[6px] bg-[#D98A6C] text-[#140F0B] px-4 py-2 text-[12.5px] font-semibold cursor-pointer hover:opacity-92"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cancel Coach &amp; Queue All Refunds</span>
                </button>
              ) : (
                <button
                  id="btn-confirm-delete-coach"
                  type="button"
                  onClick={handleConfirmCleanDelete}
                  className="whitespace-nowrap rounded-[6px] bg-red-500 text-white px-4 py-2 text-[12.5px] font-semibold cursor-pointer hover:bg-red-600"
                >
                  Delete Coach Permanently
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Coach Modal */}
      <AnimatePresence>
        {(creatingNew || editorTrip) && (
          <CoachEditorModal
            trip={editorTrip}
            onClose={() => {
              setCreatingNew(false)
              setEditorTrip(null)
            }}
            onSaved={onToast}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
