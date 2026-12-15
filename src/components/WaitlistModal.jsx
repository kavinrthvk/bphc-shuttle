import { useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, ExternalLink, Loader2, MessageCircle, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import {
  buildNextBusLabel,
  formatBusLabel,
  formatDateWithDay,
  formatTime12h,
  normalizeRouteDisplay,
} from '../lib/format'

export default function WaitlistModal({ bus, route, config, onClose, onJoined }) {
  const { user } = useAuth()

  const normalizedRoute = useMemo(
    () => normalizeRouteDisplay(route, bus?.route_id),
    [route, bus?.route_id]
  )
  const stops = normalizedRoute.stops

  const defaultName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    (user?.email ? user.email.split('@')[0] : '')

  const [name, setName] = useState(defaultName)
  const [bitsId, setBitsId] = useState('')
  const [phone, setPhone] = useState('')
  const [dropStop, setDropStop] = useState(stops[0] || '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  if (!bus) return null

  const nextBusNum = (Number(bus.bus_number) || 1) + 1
  const currentBusLabel = formatBusLabel(bus)
  const nextBusLabel = buildNextBusLabel(bus, nextBusNum)
  const whatsappUrl = config?.waitlist_whatsapp_url?.trim() || ''

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Please enter your full name.')
      return
    }
    if (bitsId.trim().length < 8) {
      setError('Please enter a valid BITS ID (e.g. 2024A7PS0123H).')
      return
    }
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp number.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const { error: insertErr } = await supabase.from('shuttle_waitlist').insert({
        bus_id: bus.id,
        user_id: user.id,
        name: name.trim(),
        student_email: user.email,
        bits_id: bitsId.trim().toUpperCase(),
        phone: digits,
        drop_stop: dropStop,
      })

      if (insertErr) throw insertErr

      setSubmitted(true)
      if (onJoined) {
        await onJoined()
      }
    } catch (err) {
      setError(err?.message || 'Unable to join waitlist. You may already be waitlisted for this bus.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 dark:bg-black/75 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="waitlist-modal-title"
    >
      <div
        className="w-full sm:max-w-[430px] bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-4 pb-3.5 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-start justify-between gap-3">
          <div>
            <span className="inline-block font-mono-tabular text-[11px] font-bold uppercase tracking-wider bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5D399] dark:border-[#F59E0B]/40 text-[#B45309] dark:text-[#F59E0B] px-2.5 py-0.5 rounded-full">
              Waitlist · {currentBusLabel} Full
            </span>
            <h2
              id="waitlist-modal-title"
              className="text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1.5"
            >
              {submitted ? "You're on the Waitlist" : 'Join Waitlist for Next Bus'}
            </h2>
            <p className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              {bus.boarding_point || 'BITS Main Gate'} → {normalizedRoute.name} ·{' '}
              {formatDateWithDay(bus.travel_date)} · {formatTime12h(bus.departure_time)}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition cursor-pointer"
            aria-label="Close waitlist modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {submitted ? (
            <div className="text-center py-2 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <p className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                  You&apos;re on the waitlist — we&apos;ll WhatsApp you if we add {nextBusLabel}
                </p>
                <p className="text-[13px] text-[#6B6860] dark:text-[#9C9990]">
                  We&apos;ll notify{' '}
                  <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                    {phone}
                  </span>{' '}
                  as soon as a seat frees up or a second bus opens for this slot.
                </p>
              </div>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-semibold text-[14px] py-3 px-4 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Join Waitlist WhatsApp Group</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#1E1E1C] hover:bg-[#ECEAE3] dark:hover:bg-[#262523] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[13.5px] py-2.5 transition cursor-pointer"
              >
                Back to Shuttles
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 px-3.5 py-2.5 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 text-[14px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                    BITS ID <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={bitsId}
                    onChange={(e) => setBitsId(e.target.value.toUpperCase())}
                    placeholder="2024A7PS0123H"
                    maxLength={16}
                    className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 font-mono-tabular text-[13.5px] uppercase text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                    WhatsApp Number <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 font-mono-tabular text-[14px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                  Drop Stop
                </label>
                <select
                  value={dropStop}
                  onChange={(e) => setDropStop(e.target.value)}
                  className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 text-[14px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]"
                >
                  {stops.map((stop) => (
                    <option key={stop} value={stop}>
                      {stop}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] leading-relaxed">
                No payment required now. If enough students join the waitlist, organizers open {nextBusLabel} and ping you first on WhatsApp.
              </p>

              <div className="pt-1 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2.5 text-[13.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D97706] dark:bg-[#F59E0B] hover:bg-[#B45309] dark:hover:bg-[#D97706] disabled:opacity-60 text-white dark:text-[#141413] font-semibold text-[14px] px-5 py-2.5 transition cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Joining...</span>
                    </>
                  ) : (
                    <span>Join Waitlist</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
