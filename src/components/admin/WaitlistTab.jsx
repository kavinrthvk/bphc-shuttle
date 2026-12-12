import { useMemo, useState } from 'react'
import { Check, Copy, CopyPlus, MessageSquare, Phone, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import {
  copyToClipboard,
  formatDateWithDay,
  formatFare,
  formatTime12h,
} from '../../lib/format'

export default function WaitlistTab({
  waitlist,
  buses,
  routes,
  onDuplicateBus,
  onReload,
  onToast,
}) {
  const [togglingId, setTogglingId] = useState('')

  const busMap = useMemo(() => {
    const m = {}
    for (const b of buses) m[b.id] = b
    return m
  }, [buses])

  const routeMap = useMemo(() => {
    const m = {}
    for (const r of routes) m[r.id] = r
    return m
  }, [routes])

  const groups = useMemo(() => {
    const map = new Map()
    for (const entry of waitlist) {
      const key = entry.bus_id || 'unassigned'
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(entry)
    }
    return Array.from(map.entries()).map(([busId, items]) => ({
      busId,
      bus: busMap[busId] || null,
      items,
    }))
  }, [waitlist, busMap])

  const handleCopyNumbers = async (items) => {
    const numbers = Array.from(
      new Set(items.map((i) => String(i.phone || '').trim()).filter(Boolean))
    )
    if (!numbers.length) {
      onToast('No phone numbers to copy', 'error')
      return
    }
    await copyToClipboard(numbers.join('\n'))
    onToast(`Copied ${numbers.length} WhatsApp number${numbers.length > 1 ? 's' : ''}`)
  }

  const handleCopyAlertMessage = async (bus, route) => {
    const nextBusNum = (Number(bus?.bus_number) || 1) + 1
    const siteUrl = window.location.origin
    const msg = [
      `🚌 *BPHC Shuttle — Bus #${nextBusNum} Now Open!*`,
      ``,
      `Route: ${route?.name || 'Shuttle'} (${bus?.boarding_point || 'BPHC Main Gate'})`,
      `Date: ${bus ? formatDateWithDay(bus.travel_date) : 'Upcoming'}`,
      `Departure: ${bus ? formatTime12h(bus.departure_time) : 'Scheduled'}`,
      bus?.fare ? `Fare: ${formatFare(bus.fare)} per seat` : '',
      ``,
      `You were on the waitlist for this slot — book your seat now before it fills up:`,
      siteUrl,
    ]
      .filter((line) => line !== undefined)
      .join('\n')

    await copyToClipboard(msg)
    onToast('Ready WhatsApp alert message copied')
  }

  const handleToggleNotified = async (entry) => {
    setTogglingId(entry.id)
    try {
      const { error } = await supabase
        .from('shuttle_waitlist')
        .update({ notified: !entry.notified })
        .eq('id', entry.id)
      if (error) throw error
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to update notified status', 'error')
    } finally {
      setTogglingId('')
    }
  }

  if (groups.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E4E2DA] p-8 text-center space-y-2">
        <div className="w-11 h-11 rounded-2xl bg-[#F6F5F0] border border-[#E4E2DA] text-[#6B6860] mx-auto flex items-center justify-center">
          <Users className="w-5 h-5" />
        </div>
        <p className="text-[15px] font-bold text-[#141413]">No students on the waitlist</p>
        <p className="text-[13px] text-[#6B6860]">
          When a bus fills up and students tap &ldquo;Join Waitlist&rdquo;, they&apos;ll appear grouped by slot here.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {groups.map(({ busId, bus, items }) => {
        const route = bus ? routeMap[bus.route_id] : null
        const nextBusNum = (Number(bus?.bus_number) || 1) + 1

        return (
          <section
            key={busId}
            className="bg-white rounded-2xl border border-[#E4E2DA] overflow-hidden"
          >
            {/* Group Header */}
            <div className="px-4 py-3.5 bg-[#FAF9F5] border-b border-[#ECEAE3] space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-[15px] text-[#141413]">
                    {route?.name || 'Shuttle Slot'} · Bus #{bus?.bus_number || 1}
                  </h3>
                  {bus && (
                    <p className="font-mono-tabular text-[12px] text-[#6B6860] mt-0.5">
                      {formatDateWithDay(bus.travel_date)} · {formatTime12h(bus.departure_time)} ·{' '}
                      {formatFare(bus.fare)}
                    </p>
                  )}
                </div>

                <span className="shrink-0 font-mono-tabular text-[12px] font-bold bg-[#FEF3E2] border border-[#F5D399] text-[#B45309] px-2.5 py-1 rounded-full">
                  {items.length} waiting
                </span>
              </div>

              {/* 1-Click Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyNumbers(items)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD4] bg-white hover:border-[#141413] text-[#141413] font-semibold text-[12px] px-3.5 py-1.5 transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy WhatsApp Numbers</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyAlertMessage(bus, route)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDDD4] bg-white hover:border-[#141413] text-[#141413] font-semibold text-[12px] px-3.5 py-1.5 transition cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#0F6E4A]" />
                  <span>Copy Ready Alert Message</span>
                </button>

                {bus && (
                  <button
                    type="button"
                    onClick={() => onDuplicateBus(bus)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0F6E4A] hover:bg-[#0B5A3C] text-white font-semibold text-[12px] px-3.5 py-1.5 transition cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>+ Add Bus #{nextBusNum}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Waitlisted Students */}
            <div className="divide-y divide-[#F1EFE8]">
              {items.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-[13px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono-tabular text-[11.5px] text-[#8A877E]">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-[#141413]">{entry.name}</span>
                      <span className="text-[#C5C2B7]">•</span>
                      <span className="font-mono-tabular text-[12px] text-[#5C5A52]">
                        {entry.bits_id}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 flex-wrap text-[12px] text-[#6B6860]">
                      <span>Drop: {entry.drop_stop || '—'}</span>
                      {entry.phone && (
                        <>
                          <span>·</span>
                          <a
                            href={`https://wa.me/91${entry.phone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[#0F6E4A] hover:underline"
                          >
                            <Phone className="w-3 h-3" />
                            {entry.phone}
                          </a>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={togglingId === entry.id}
                    onClick={() => handleToggleNotified(entry)}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold border transition cursor-pointer ${
                      entry.notified
                        ? 'bg-[#E8F5EE] text-[#0F6E4A] border-[#B8DFCD]'
                        : 'bg-[#FAF9F5] text-[#6B6860] border-[#DFDDD4] hover:border-[#141413]'
                    }`}
                  >
                    {entry.notified && <Check className="w-3 h-3" />}
                    <span>{entry.notified ? 'Notified' : 'Mark Notified'}</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
