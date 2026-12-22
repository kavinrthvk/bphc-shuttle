import { useMemo, useState } from 'react'
import {
  Check,
  Copy,
  Eye,
  Lock,
  MailCheck,
  Phone,
  RotateCcw,
  X,
} from 'lucide-react'
import { formatINR } from '../../../data/demoPresets'
import { useDemo } from '../../../context/DemoContext'

function formatTimestamp(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

export default function AdminRefundsTab({ role, onToast }) {
  const {
    brand,
    preset,
    skin,
    accent,
    trips,
    bookings,
    toggleRefundSent,
    updateRefundNote,
    toggleRefundNotified,
  } = useDemo()

  const isOwner = role === 'owner'
  const [filter, setFilter] = useState('all') // all | queued | sent
  const [zoomProof, setZoomProof] = useState(null)
  const [copiedId, setCopiedId] = useState('')

  const tripById = useMemo(() => {
    const map = {}
    for (const t of trips) map[t.id] = t
    return map
  }, [trips])

  const refundBookings = useMemo(
    () => bookings.filter((b) => b.status === 'refunded'),
    [bookings]
  )

  const queuedList = useMemo(
    () => refundBookings.filter((b) => !b.refund_sent),
    [refundBookings]
  )
  const sentList = useMemo(
    () => refundBookings.filter((b) => b.refund_sent),
    [refundBookings]
  )

  const queuedTotal = useMemo(
    () => queuedList.reduce((sum, b) => sum + (Number(b.amount) || 0), 0),
    [queuedList]
  )
  const sentTotal = useMemo(
    () => sentList.reduce((sum, b) => sum + (Number(b.amount) || 0), 0),
    [sentList]
  )

  const visibleRefunds = useMemo(() => {
    if (filter === 'queued') return queuedList
    if (filter === 'sent') return sentList
    return refundBookings
  }, [filter, queuedList, sentList, refundBookings])

  const handleCopyWhatsAppMessage = async (booking) => {
    const trip = tripById[booking.tripId]
    const amtText = preset.paymentRequired ? formatINR(booking.amount) : 'your reservation'
    const refPart = booking.refund_note
      ? ` Reference: ${booking.refund_note}.`
      : ''
    const msg = `Hi ${booking.passengerName}, this is ${brand.name}. Your refund of ${amtText} for ${
      trip?.routeTitle || 'your departure'
    } (Pass ${booking.passCode}) has been ${
      booking.refund_sent ? 'processed' : 'queued for transfer'
    }.${refPart} Please reply here if you need any assistance.`

    try {
      await navigator.clipboard.writeText(msg)
      setCopiedId(booking.id)
      onToast?.(`Copied WhatsApp refund message for ${booking.passengerName}.`)
      setTimeout(() => setCopiedId(''), 2000)
    } catch {
      onToast?.('Clipboard unavailable in this browser context.')
    }
  }

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div
          className="rounded-[8px] p-4"
          style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
        >
          <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93]">
            Refunds Queued
          </p>
          <p className="font-mono-tabular text-[24px] font-semibold text-[#F0B69F] mt-1">
            {queuedList.length}
            {preset.paymentRequired && (
              <span className="text-[14px] font-normal text-[#C8C3B8] ml-2">
                · {formatINR(queuedTotal)}
              </span>
            )}
          </p>
        </div>

        <div
          className="rounded-[8px] p-4"
          style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
        >
          <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93]">
            Refunds Completed
          </p>
          <p className="font-mono-tabular text-[24px] font-semibold text-[#B6E5CB] mt-1">
            {sentList.length}
            {preset.paymentRequired && (
              <span className="text-[14px] font-normal text-[#C8C3B8] ml-2">
                · {formatINR(sentTotal)}
              </span>
            )}
          </p>
        </div>

        <div
          className="rounded-[8px] p-4 flex flex-col justify-between"
          style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
        >
          <p className="font-mono-tabular text-[10.5px] uppercase tracking-[0.12em] text-[#A49E93]">
            Filter Queue
          </p>
          <div className="flex items-center gap-1.5 mt-2">
            {[
              { id: 'all', label: `All (${refundBookings.length})` },
              { id: 'queued', label: `Queued (${queuedList.length})` },
              { id: 'sent', label: `Sent (${sentList.length})` },
            ].map((tab) => {
              const active = filter === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className="whitespace-nowrap rounded-[5px] px-2.5 py-1.5 font-mono-tabular text-[11px] font-medium transition-colors cursor-pointer"
                  style={
                    active
                      ? { backgroundColor: skin.ctaBg, color: skin.ctaInk }
                      : {
                          backgroundColor: skin.pageBg,
                          color: '#B4AEA2',
                          border: `1px solid ${skin.hairline}`,
                        }
                  }
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {!isOwner && (
        <div
          className="rounded-[6px] px-4 py-3 flex items-center gap-2.5 text-[12.5px] text-[#E5E7EB]"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
          }}
        >
          <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Ops View:</strong> You can inspect proofs, update notes, and copy WhatsApp
            messages. Marking a refund as settled is locked to the <strong>Owner</strong> role.
          </span>
        </div>
      )}

      {/* Refund Rows */}
      {visibleRefunds.length === 0 ? (
        <div
          className="rounded-[8px] p-10 text-center space-y-2"
          style={{ backgroundColor: skin.surfaceBg, border: `1px solid ${skin.hairline}` }}
        >
          <RotateCcw className="w-6 h-6 mx-auto text-[#8E887E]" aria-hidden="true" />
          <p className="text-[14.5px] font-medium text-[#E5DFD3]">No bookings in this refund view.</p>
          <p className="text-[12.5px] text-[#9A948A]">
            Move a booking to Refunds from the Verification modal or cancel a coach from Fleet to
            populate the Refunds Desk.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visibleRefunds.map((b) => {
            const trip = tripById[b.tripId]
            return (
              <div
                key={b.id}
                data-refund-row={b.passCode}
                className="rounded-[8px] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                style={{
                  backgroundColor: skin.surfaceBg,
                  border: `1px solid ${
                    b.refund_sent ? 'rgba(126,200,160,0.28)' : skin.hairline
                  }`,
                }}
              >
                {/* Left: Original Proof Thumbnail */}
                <div className="lg:col-span-3 flex items-center gap-3">
                  {b.proofUrl ? (
                    <button
                      type="button"
                      onClick={() => setZoomProof({ booking: b, trip })}
                      className="group relative w-16 h-20 rounded-[5px] overflow-hidden shrink-0 border border-white/15 bg-black cursor-pointer"
                    >
                      <img
                        src={b.proofUrl}
                        alt={`Original payment proof for ${b.passengerName}`}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Eye className="w-4 h-4 text-white" aria-hidden="true" />
                      </span>
                    </button>
                  ) : (
                    <div
                      className="w-16 h-20 rounded-[5px] shrink-0 flex items-center justify-center text-center px-1.5 font-mono-tabular text-[10px] text-[#8E887E]"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px dashed ${skin.hairline}`,
                      }}
                    >
                      No Proof ({b.paymentMode})
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="text-[14.5px] font-semibold text-[#F5F1E8] truncate">
                      {b.passengerName}
                    </p>
                    <p className="font-mono-tabular text-[11.5px] text-[#A49E93] mt-0.5">
                      {b.passCode} · {b.seats} seat{b.seats === 1 ? '' : 's'}
                    </p>
                    <a
                      href={`tel:${b.phone}`}
                      className="mt-1 inline-flex items-center gap-1 font-mono-tabular text-[12px] text-[#E5DFD3] hover:underline"
                    >
                      <Phone className="w-3 h-3" style={{ color: accent.hex }} aria-hidden="true" />
                      <span>{b.phone}</span>
                    </a>
                  </div>
                </div>

                {/* Middle: Route, Amount, Refund UTR / Note */}
                <div className="lg:col-span-5 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-[#F5F1E8]">
                      {trip?.routeTitle || 'Removed Coach'}
                    </span>
                    <span
                      className="font-mono-tabular text-[11px] px-2 py-0.5 rounded-[4px]"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairline}`,
                        color: accent.hex,
                      }}
                    >
                      {preset.paymentRequired ? formatINR(b.amount) : 'Complimentary'} ·{' '}
                      {b.paymentMode}
                    </span>
                  </div>

                  {b.note && <p className="text-[12px] text-[#A49E93]">{b.note}</p>}

                  <div>
                    <label
                      htmlFor={`refund-note-${b.id}`}
                      className="block font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-[#8E887E] mb-1"
                    >
                      Refund UTR / Settlement Note
                    </label>
                    <input
                      id={`refund-note-${b.id}`}
                      type="text"
                      value={b.refund_note || ''}
                      onChange={(e) => updateRefundNote(b.id, e.target.value)}
                      placeholder="Enter refund UTR or team member initials…"
                      className="w-full rounded-[6px] px-3 py-2 font-mono-tabular text-[12.5px] text-[#F5F1E8] placeholder:text-[#787268]"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairlineStrong}`,
                      }}
                    />
                  </div>
                </div>

                {/* Right: Settlement Toggles + Copy WhatsApp */}
                <div className="lg:col-span-4 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={!isOwner}
                    onClick={() => {
                      toggleRefundSent(b.id)
                      onToast?.(
                        !b.refund_sent
                          ? `Marked refund sent for ${b.passengerName}.`
                          : `Reverted refund to queued for ${b.passengerName}.`
                      )
                    }}
                    className="w-full whitespace-nowrap inline-flex items-center justify-between gap-2 rounded-[6px] px-3.5 py-2.5 text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={
                      b.refund_sent
                        ? {
                            backgroundColor: 'rgba(22, 101, 52, 0.35)',
                            border: '1px solid rgba(126, 200, 160, 0.4)',
                            color: '#B6E5CB',
                          }
                        : {
                            backgroundColor: skin.pageBg,
                            border: `1px solid ${skin.hairlineStrong}`,
                            color: '#F5F1E8',
                          }
                    }
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {!isOwner ? (
                        <Lock className="w-3.5 h-3.5 text-[#9A948A]" aria-hidden="true" />
                      ) : (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {b.refund_sent
                          ? 'Refund Sent'
                          : isOwner
                            ? 'Mark Refund Sent'
                            : 'Mark Sent (Owner only)'}
                      </span>
                    </span>
                    {b.refunded_at && (
                      <span className="font-mono-tabular text-[10.5px] opacity-85">
                        {formatTimestamp(b.refunded_at)}
                      </span>
                    )}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        toggleRefundNotified(b.id)
                        onToast?.(
                          !b.refund_email_sent_at
                            ? `Recorded refund notification sent to ${b.passengerName}.`
                            : `Cleared notification stamp for ${b.passengerName}.`
                        )
                      }}
                      className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-2.5 py-2 text-[11.5px] font-medium transition-colors cursor-pointer"
                      style={
                        b.refund_email_sent_at
                          ? {
                              backgroundColor: 'rgba(126, 200, 160, 0.14)',
                              border: '1px solid rgba(126, 200, 160, 0.35)',
                              color: '#B6E5CB',
                            }
                          : {
                              backgroundColor: skin.pageBg,
                              border: `1px solid ${skin.hairline}`,
                              color: '#C8C3B8',
                            }
                      }
                    >
                      <MailCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{b.refund_email_sent_at ? 'Notified ✓' : 'Mark Notified'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyWhatsAppMessage(b)}
                      className="whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[6px] px-2.5 py-2 text-[11.5px] font-medium text-[#E5DFD3] hover:text-white transition-colors cursor-pointer"
                      style={{
                        backgroundColor: skin.pageBg,
                        border: `1px solid ${skin.hairline}`,
                      }}
                    >
                      {copiedId === b.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#7EC8A0]" aria-hidden="true" />
                          <span className="text-[#B6E5CB]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" style={{ color: accent.hex }} aria-hidden="true" />
                          <span>Copy WA Msg</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Proof Lightbox */}
      {zoomProof && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 backdrop-blur-[4px]"
          onClick={() => setZoomProof(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-[8px] overflow-hidden shadow-2xl"
            style={{
              backgroundColor: skin.surfaceBg,
              border: `1px solid ${skin.hairlineStrong}`,
            }}
          >
            <div
              className="px-4 py-3 flex items-center justify-between"
              style={{ borderBottom: `1px solid ${skin.hairline}` }}
            >
              <div>
                <p className="text-[13.5px] font-semibold text-[#F5F1E8]">
                  {zoomProof.booking.passengerName} · {zoomProof.booking.passCode}
                </p>
                <p className="font-mono-tabular text-[11.5px] text-[#9A948A]">
                  UTR: {zoomProof.booking.utr || '—'} · {formatINR(zoomProof.booking.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomProof(null)}
                aria-label="Close receipt lightbox"
                className="p-1.5 rounded-[5px] text-[#B4AEA2] hover:text-white cursor-pointer"
                style={{ border: `1px solid ${skin.hairline}` }}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 bg-black flex justify-center">
              <img
                src={zoomProof.booking.proofUrl}
                alt={`Payment screenshot for ${zoomProof.booking.passengerName}`}
                className="max-h-[70vh] w-auto object-contain rounded-[4px]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
