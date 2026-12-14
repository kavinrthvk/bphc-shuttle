import { useMemo, useState } from 'react'
import {
  Calendar,
  Clock,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  StickyNote,
  Users,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { formatDateWithDay, formatTime12h } from '../../lib/format'

const STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'closed', label: 'Closed' },
]

const STATUS_BADGE_STYLES = {
  new: 'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5D399] dark:border-[#F59E0B]/40',
  contacted:
    'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40',
  closed:
    'bg-[#F6F5F0] dark:bg-[#22211F] text-[#6B6860] dark:text-[#9C9990] border-[#DFDDD4] dark:border-[#33322E]',
}

function getTenDigitPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '')
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10)
  }
  return digits
}

export default function GroupRequestsTab({ requests, onReload, onToast }) {
  const [statusFilter, setStatusFilter] = useState('all')
  const [updatingId, setUpdatingId] = useState('')

  const counts = useMemo(() => {
    const c = { all: requests.length, new: 0, contacted: 0, closed: 0 }
    for (const r of requests) {
      const st = String(r.status || 'new').toLowerCase()
      if (st === 'contacted') c.contacted += 1
      else if (st === 'closed') c.closed += 1
      else c.new += 1
    }
    return c
  }, [requests])

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'all') return requests
    return requests.filter(
      (r) => String(r.status || 'new').toLowerCase() === statusFilter
    )
  }, [requests, statusFilter])

  const handleChangeStatus = async (reqItem, nextStatus) => {
    const currentStatus = String(reqItem.status || 'new').toLowerCase()
    if (currentStatus === nextStatus || updatingId === reqItem.id) return

    setUpdatingId(reqItem.id)
    try {
      const { error } = await supabase
        .from('shuttle_group_requests')
        .update({ status: nextStatus })
        .eq('id', reqItem.id)
      if (error) throw error
      onToast(`Marked ${reqItem.name}'s request as ${nextStatus}`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to update request status', 'error')
    } finally {
      setUpdatingId('')
    }
  }

  return (
    <div className="space-y-4">
      {/* Status Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'new', label: `New (${counts.new})` },
          { id: 'contacted', label: `Contacted (${counts.contacted})` },
          { id: 'closed', label: `Closed (${counts.closed})` },
        ].map((pill) => {
          const active = statusFilter === pill.id
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                  : 'bg-white dark:bg-[#171716] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
              }`}
            >
              {pill.label}
            </button>
          )
        })}
      </div>

      {filteredRequests.length === 0 ? (
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-8 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#6B6860] dark:text-[#9C9990] mx-auto flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <p className="text-[15px] font-bold text-[#141413] dark:text-[#F4F2EC]">
            {statusFilter === 'all'
              ? 'No group charter requests yet'
              : `No ${statusFilter} group requests`}
          </p>
          <p className="text-[13px] text-[#6B6860] dark:text-[#9C9990]">
            Dedicated AC shuttle requests submitted from the home page will appear here live.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRequests.map((reqItem) => {
            const st = String(reqItem.status || 'new').toLowerCase()
            const badgeCls = STATUS_BADGE_STYLES[st] || STATUS_BADGE_STYLES.new
            const tenDigit = getTenDigitPhone(reqItem.phone)
            const waUrl = tenDigit ? `https://wa.me/91${tenDigit}` : ''
            const isUpdating = updatingId === reqItem.id

            return (
              <article
                key={reqItem.id}
                className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden"
              >
                {/* Header */}
                <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926] flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC]">
                        {reqItem.name || 'Student'}
                      </h3>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase ${badgeCls}`}
                      >
                        {st}
                      </span>
                    </div>
                    {reqItem.email && (
                      <p className="mt-0.5 inline-flex items-center gap-1.5 font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] break-all">
                        <Mail className="w-3 h-3 shrink-0" />
                        <span>{reqItem.email}</span>
                      </p>
                    )}
                  </div>

                  <span className="shrink-0 font-mono-tabular text-[12px] font-bold bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] px-2.5 py-1 rounded-full">
                    {reqItem.group_size} seats
                  </span>
                </div>

                {/* Details */}
                <div className="p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px]">
                    <div className="rounded-xl bg-[#F6F5F0] dark:bg-[#121211] border border-[#EAE8E0] dark:border-[#232220] px-3 py-2 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#78756C] dark:text-[#9C9990]">
                          Destination
                        </span>
                        <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                          {reqItem.destination || '—'}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F6F5F0] dark:bg-[#121211] border border-[#EAE8E0] dark:border-[#232220] px-3 py-2 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#78756C] dark:text-[#9C9990]">
                          Preferred Slot
                        </span>
                        <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC] inline-flex items-center gap-1.5 flex-wrap">
                          <span>
                            {reqItem.preferred_date
                              ? formatDateWithDay(reqItem.preferred_date)
                              : '—'}
                          </span>
                          <span className="text-[#8A877E] dark:text-[#7E7B73]">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#78756C] dark:text-[#9C9990]" />
                            {reqItem.preferred_time
                              ? formatTime12h(reqItem.preferred_time)
                              : '—'}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {reqItem.notes?.trim() && (
                    <div className="rounded-xl bg-[#FAF9F5] dark:bg-[#1E1E1C] border border-[#EAE8E0] dark:border-[#2A2926] px-3 py-2.5 flex items-start gap-2 text-[12.5px] text-[#4A4842] dark:text-[#C5C2B8]">
                      <StickyNote className="w-3.5 h-3.5 text-[#78756C] dark:text-[#9C9990] shrink-0 mt-0.5" />
                      <p className="leading-relaxed whitespace-pre-wrap">{reqItem.notes.trim()}</p>
                    </div>
                  )}

                  {/* Actions Row: 1-tap WhatsApp + 3-way Status Toggle */}
                  <div className="pt-2 border-t border-[#F1EFE8] dark:border-[#232220] flex flex-wrap items-center justify-between gap-2.5">
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-semibold text-[12.5px] px-3.5 py-2 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                        <span className="font-mono-tabular text-[11.5px] opacity-90">
                          ({tenDigit})
                        </span>
                      </a>
                    ) : (
                      <span className="text-[12px] text-[#8A877E] dark:text-[#7E7B73]">
                        No phone provided
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      {isUpdating && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F6E4A] dark:text-[#10B981]" />
                      )}
                      <div
                        role="radiogroup"
                        aria-label={`Status for ${reqItem.name}`}
                        className="bg-[#ECEAE3] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-0.5 rounded-xl inline-flex items-center gap-0.5"
                      >
                        {STATUS_OPTIONS.map((opt) => {
                          const active = st === opt.value
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              disabled={isUpdating}
                              onClick={() => handleChangeStatus(reqItem, opt.value)}
                              className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition cursor-pointer disabled:opacity-60 ${
                                active
                                  ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] shadow-xs'
                                  : 'text-[#5C5A52] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
