import { useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { formatDateWithDay, formatTime12h } from '../lib/format'

const GROUP_DESTINATIONS = [
  'RGIA Airport',
  'Secunderabad Jn',
  'Kacheguda',
  'Charlapalli',
  'Nampally',
]

export default function GroupRequestModal({
  minGroupSize = 12,
  defaultDate = '2026-12-16',
  defaultDestination = 'RGIA Airport',
  onClose,
}) {
  const { user } = useAuth()
  const safeMin = Math.max(1, Number(minGroupSize) || 12)

  const defaultName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    (user?.email ? user.email.split('@')[0] : '')

  const [name, setName] = useState(defaultName)
  const [phone, setPhone] = useState('')
  const [destination, setDestination] = useState(
    GROUP_DESTINATIONS.includes(defaultDestination) ? defaultDestination : GROUP_DESTINATIONS[0]
  )
  const [preferredDate, setPreferredDate] = useState(defaultDate || '2026-12-16')
  const [preferredTime, setPreferredTime] = useState('06:00')
  const [groupSize, setGroupSize] = useState(safeMin)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!name.trim()) {
      setError('Please enter your full name.')
      return
    }
    const digits = phone.replace(/\D/g, '')
    if (digits.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp number.')
      return
    }
    if (!destination) {
      setError('Please choose a destination.')
      return
    }
    if (!preferredDate) {
      setError('Please choose a preferred departure date.')
      return
    }
    if (!preferredTime) {
      setError('Please choose a preferred departure time.')
      return
    }
    const parsedSize = Number(groupSize)
    if (!Number.isFinite(parsedSize) || parsedSize < safeMin) {
      setError(`Minimum group size for a dedicated charter is ${safeMin} passengers.`)
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const { error: insertErr } = await supabase.from('shuttle_group_requests').insert({
        user_id: user.id,
        name: name.trim(),
        email: user.email,
        phone: digits,
        destination,
        preferred_date: preferredDate,
        preferred_time: preferredTime,
        group_size: Math.round(parsedSize),
        notes: notes.trim() || null,
        status: 'new',
      })

      if (insertErr) throw insertErr
      setSubmitted(true)
    } catch (err) {
      setError(
        err?.message || 'Unable to submit your group request right now. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const inputCls =
    'w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] px-3 py-2.5 text-[14px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]'
  const labelCls = 'block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 dark:bg-black/75 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-request-modal-title"
    >
      <div
        className="w-full sm:max-w-[460px] max-h-[92dvh] flex flex-col bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3.5 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[10.5px] font-bold uppercase tracking-[0.08em] bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981] px-2.5 py-0.5 rounded-full">
              <Users className="w-3 h-3" />
              <span>Group Charter · {safeMin}+ Seats</span>
            </span>
            <h2
              id="group-request-modal-title"
              className="text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-1.5"
            >
              {submitted ? 'Group Request Submitted' : 'Request a Dedicated Group Bus'}
            </h2>
            <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              {submitted
                ? `${groupSize} passengers · ${destination}`
                : 'Tell us your slot and headcount — we will arrange an AC shuttle.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition cursor-pointer"
            aria-label="Close group request modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4 flex-1">
          {submitted ? (
            <div className="py-3 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <div className="space-y-1.5">
                <p className="text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-snug">
                  Request received — our team will reach out on WhatsApp shortly.
                </p>
                <p className="text-[12.5px] text-[#6B6860] dark:text-[#9C9990]">
                  We&apos;ll message{' '}
                  <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                    +91 {phone}
                  </span>{' '}
                  with vehicle availability and per-seat fare.
                </p>
              </div>

              <div className="rounded-2xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] p-3.5 text-left grid grid-cols-2 gap-2.5 text-[12px]">
                <div>
                  <span className="text-[10.5px] uppercase tracking-wider text-[#78756C] dark:text-[#9C9990] font-semibold block">
                    Destination
                  </span>
                  <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                    {destination}
                  </span>
                </div>
                <div>
                  <span className="text-[10.5px] uppercase tracking-wider text-[#78756C] dark:text-[#9C9990] font-semibold block">
                    Group Size
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                    {groupSize} students
                  </span>
                </div>
                <div className="col-span-2 pt-2 border-t border-[#E4E2DA] dark:border-[#2A2926] flex items-center gap-3 font-mono-tabular text-[#4A4842] dark:text-[#D6D3C9]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#78756C] dark:text-[#9C9990]" />
                    {formatDateWithDay(preferredDate)}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#78756C] dark:text-[#9C9990]" />
                    {formatTime12h(preferredTime)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14px] py-3 transition cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form id="group-request-form" onSubmit={handleSubmit} className="space-y-3.5">
              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 px-3.5 py-2.5 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    Full Name <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={labelCls}>BITS Email</label>
                  <input
                    type="email"
                    readOnly
                    value={user?.email || ''}
                    className="w-full rounded-xl border border-[#EAE8E0] dark:border-[#232220] bg-[#F6F5F0] dark:bg-[#121211] px-3 py-2.5 font-mono-tabular text-[12.5px] text-[#6B6860] dark:text-[#9C9990] cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    WhatsApp Number (10 digits){' '}
                    <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <input
                    id="input-group-phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className={`${inputCls} font-mono-tabular`}
                  />
                </div>

                <div>
                  <label className={labelCls}>
                    Group Size (min {safeMin}){' '}
                    <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <input
                    id="input-group-size"
                    type="number"
                    required
                    min={safeMin}
                    max={120}
                    value={groupSize}
                    onChange={(e) => setGroupSize(e.target.value)}
                    className={`${inputCls} font-mono-tabular font-bold`}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  Destination <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="select-group-destination"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className={`${inputCls} pl-9`}
                  >
                    {GROUP_DESTINATIONS.map((dest) => (
                      <option key={dest} value={dest}>
                        {dest}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    Preferred Date <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <input
                    id="input-group-date"
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className={`${inputCls} font-mono-tabular text-[13px]`}
                  />
                </div>

                <div>
                  <label className={labelCls}>
                    Preferred Time <span className="text-[#C93B3B] dark:text-[#F87171]">*</span>
                  </label>
                  <input
                    id="input-group-time"
                    type="time"
                    required
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className={`${inputCls} font-mono-tabular text-[13px]`}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  Notes{' '}
                  <span className="text-[#8A877E] dark:text-[#7E7B73] font-normal">(optional)</span>
                </label>
                <textarea
                  id="input-group-notes"
                  rows={2}
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Flight/train timing, extra suitcases, preferred vehicle size..."
                  className={`${inputCls} leading-relaxed resize-none`}
                />
              </div>
            </form>
          )}
        </div>

        {/* Footer CTA */}
        {!submitted && (
          <div className="px-5 py-3.5 border-t border-[#EFECE4] dark:border-[#2A2926] bg-[#FAF9F6] dark:bg-[#131312] flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-[13.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#ECEAE3] dark:hover:bg-[#22211F] transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="group-request-form"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] disabled:opacity-50 text-white dark:text-[#0E0E0D] font-semibold text-[14px] px-5 py-2.5 transition cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <span>Submit Request</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
