import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  Clock,
  HelpCircle,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import PersonAvatar from '../components/PersonAvatar'
import ThemeToggle from '../components/ThemeToggle'
import BottomNav from '../components/BottomNav'

const QUICK_FAQS = [
  {
    q: 'How does payment verification and seat confirmation work?',
    a: 'Your seat is reserved the moment you upload your UPI payment screenshot. Organizers verify screenshots in batches and flip your ticket status from PENDING VERIFICATION to VERIFIED—you will also receive a confirmation email on your BITS mail.',
  },
  {
    q: 'When do I get the Bus WhatsApp group link and driver details?',
    a: 'As soon as your payment is verified, the emerald "Join Bus WhatsApp Group" button unlocks directly on My Ticket (/pass) and in your confirmation email. Driver name, phone number, and vehicle plate appear on your pass before departure.',
  },
  {
    q: 'What if my shuttle does not reach 70% capacity?',
    a: 'Each slot confirms once 70% of seats are booked (at least 12 hours before departure). If organizers have to merge or cancel a slot, you get a choice of an alternate slot or a 100% UPI refund.',
  },
  {
    q: 'How much luggage can I bring on the shuttle?',
    a: 'Standard booking covers 1 suitcase plus a backpack. If you are travelling with 2 suitcases or 3+ bags, select that option while booking so organizers allocate the right carrier/boot space.',
  },
  {
    q: 'My bus is full or my flight/train timing changed — what should I do?',
    a: 'Tap "Join Waitlist" on any full bus—no payment needed. Once enough students join, organizers launch Bus #2 and notify waitlisted students first on WhatsApp. For timing changes, ping any organizer above on WhatsApp.',
  },
]

function normalizePhoneLink(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '')
  if (!digits) return { tel: '', wa: '' }
  const withCc = digits.length === 10 ? `91${digits}` : digits
  return {
    tel: `tel:+${withCc}`,
    wa: `https://wa.me/${withCc}?text=${encodeURIComponent(
      'Hi! I have a question regarding BPHC Winter Break Shuttle.'
    )}`,
  }
}

export default function SupportPage() {
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [openFaq, setOpenFaq] = useState(0)

  useEffect(() => {
    let mounted = true
    supabase
      .from('shuttle_config')
      .select('*')
      .eq('id', 1)
      .maybeSingle()
      .then(({ data }) => {
        if (mounted) {
          setConfig(data || null)
          setLoading(false)
        }
      })
      .catch(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const organizers = useMemo(() => {
    const raw = Array.isArray(config?.support_contacts) ? config.support_contacts : []
    const valid = raw.filter((c) => c && (c.name?.trim() || c.phone?.trim()))
    if (valid.length > 0) return valid

    // Graceful fallback if support_contacts hasn't been populated yet
    if (config?.default_coordinator_name || config?.support_whatsapp) {
      return [
        {
          name: config.default_coordinator_name || 'BPHC Shuttle Desk',
          role: 'Main Gate & Operations',
          phone: config.default_coordinator_phone || config.support_whatsapp || '',
          avatar_url: config.default_coordinator_avatar || '',
        },
      ]
    }
    return []
  }, [config])

  const refundPolicy =
    config?.refund_policy?.trim() ||
    'Bus confirms at 70% capacity (12 hrs before departure). 100% refund if cancelled by organizers.'

  return (
    <div className="min-h-dvh bg-[#F6F5F0] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#F6F5F0]/95 dark:bg-[#0E0E0D]/95 backdrop-blur-md border-b border-[#E4E2DA] dark:border-[#2A2926]">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link
            to="/"
            className="p-2 -ml-2 rounded-xl text-[#141413] dark:text-[#F4F2EC] hover:bg-[#ECEAE3] dark:hover:bg-[#1E1E1C] transition"
            aria-label="Back to shuttles"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>

          <div className="text-center">
            <h1 className="text-[16px] font-bold tracking-tight text-[#141413] dark:text-[#F4F2EC] leading-none">
              Support &amp; FAQs
            </h1>
            <p className="text-[10px] font-medium tracking-[0.07em] uppercase text-[#78756C] dark:text-[#9C9990] mt-1">
              BPHC Student Transit Team
            </p>
          </div>

          <ThemeToggle className="!p-1.5" />
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 pt-5 pb-28 space-y-4">
        {/* Card 1: Talk to Organizers */}
        <section className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] overflow-hidden">
          <div className="px-5 pt-5 pb-4 border-b border-[#EFECE4] dark:border-[#2A2926]">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#CBE7D7] dark:border-[#10B981]/35 px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-semibold uppercase tracking-wider text-[#0F6E4A] dark:text-[#10B981]">
                <Users className="w-3 h-3" />
                Organizers
              </span>
            </div>
            <h2 className="text-[18px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-2">
              Talk to Organizers
            </h2>
            <p className="text-[13px] text-[#6B6860] dark:text-[#9C9990] mt-0.5 leading-relaxed">
              Need help with payment verification, luggage, or boarding? Message or call a campus coordinator directly.
            </p>
          </div>

          <div className="divide-y divide-[#F1EFE8] dark:divide-[#232220]">
            {loading ? (
              [1, 2, 3].map((i) => (
                <div key={i} className="px-5 py-4 flex items-center gap-3 animate-pulse">
                  <div className="w-11 h-11 rounded-full bg-[#ECEAE3] dark:bg-[#262523] shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 rounded bg-[#ECEAE3] dark:bg-[#262523]" />
                    <div className="h-3 w-24 rounded bg-[#F6F5F0] dark:bg-[#22211F]" />
                  </div>
                  <div className="h-9 w-24 rounded-xl bg-[#ECEAE3] dark:bg-[#262523]" />
                </div>
              ))
            ) : organizers.length === 0 ? (
              <div className="px-5 py-6 text-center text-[13px] text-[#6B6860] dark:text-[#9C9990]">
                Organizer contact cards will appear here once added in Admin Settings.
              </div>
            ) : (
              organizers.map((person, idx) => {
                const links = normalizePhoneLink(person.phone)
                return (
                  <div
                    key={`${person.name}-${idx}`}
                    className="px-5 py-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PersonAvatar
                        src={person.avatar_url}
                        name={person.name}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-[14.5px] text-[#141413] dark:text-[#F4F2EC] truncate">
                          {person.name}
                        </p>
                        <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] truncate">
                          {person.role || 'Shuttle Organizer'}
                        </p>
                      </div>
                    </div>

                    {links.tel && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={links.wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F5EE] dark:bg-[#10B981]/15 hover:bg-[#D9EFE2] dark:hover:bg-[#10B981]/25 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] font-semibold text-[12px] px-3 py-2 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={links.tel}
                          className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#1E1E1C] hover:bg-[#F6F5F0] dark:hover:bg-[#262523] border border-[#E4E2DA] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] p-2 transition"
                          aria-label={`Call ${person.name}`}
                          title={`Call ${person.name}`}
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </section>

        {/* Card 2: Boarding & Policy */}
        <section className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] p-5 space-y-4">
          <div>
            <h2 className="text-[16.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Boarding &amp; Refund Policy
            </h2>
            <p className="text-[13px] text-[#5C5A52] dark:text-[#B8B5AC] leading-relaxed mt-1.5">
              {refundPolicy}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] p-3 flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0 mt-0.5" />
              <div>
                <p className="text-[12px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                  BPHC Main Gate
                </p>
                <p className="text-[11.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                  Report 15 mins before departure with your QR pass ready.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] p-3 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0 mt-0.5" />
              <div>
                <p className="text-[12px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                  Verified Pass &amp; Group
                </p>
                <p className="text-[11.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                  Bus WhatsApp group unlocks automatically once verified.
                </p>
              </div>
            </div>
          </div>

          {config?.waitlist_whatsapp_url?.trim() && (
            <a
              href={config.waitlist_whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] hover:bg-[#ECEAE3] dark:hover:bg-[#262523] border border-[#E4E2DA] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[13px] py-2.5 px-4 transition"
            >
              <Clock className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
              <span>Join General Waitlist &amp; Updates Group</span>
            </a>
          )}
        </section>

        {/* Card 3: Quick FAQs Accordion */}
        <section className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981]" />
            <h2 className="text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Quick FAQs
            </h2>
          </div>

          <div className="divide-y divide-[#F1EFE8] dark:divide-[#232220]">
            {QUICK_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#FAF9F5] dark:hover:bg-[#1C1C1A] transition cursor-pointer"
                  >
                    <span className="text-[13.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] leading-snug">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#78756C] dark:text-[#9C9990] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-[13px] leading-relaxed text-[#5C5A52] dark:text-[#9C9990]">
                      {item.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  )
}
