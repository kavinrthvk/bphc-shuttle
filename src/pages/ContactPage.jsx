import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import LegalPageLayout from '../components/LegalPageLayout'
import PersonAvatar from '../components/PersonAvatar'

const ENV_SUPPORT_EMAIL = String(import.meta.env.VITE_SUPPORT_EMAIL || '').trim()
const FALLBACK_SUPPORT_EMAIL = 'bphcshuttle@gmail.com'

function normalizePhone(rawPhone) {
  const raw = String(rawPhone || '').trim()
  if (!raw) return { display: '', tel: '', wa: '' }
  if (/^https?:\/\//i.test(raw)) {
    return { display: 'WhatsApp Support', tel: '', wa: raw }
  }
  const digits = raw.replace(/\D/g, '')
  if (!digits) return { display: raw, tel: '', wa: '' }
  const withCc = digits.length === 10 ? `91${digits}` : digits
  const ten = withCc.length === 12 && withCc.startsWith('91') ? withCc.slice(2) : digits
  const display =
    ten.length === 10 ? `+91 ${ten.slice(0, 5)} ${ten.slice(5)}` : `+${withCc}`
  return {
    display,
    tel: `tel:+${withCc}`,
    wa: `https://wa.me/${withCc}?text=${encodeURIComponent(
      'Hi! I have a question regarding BPHC Shuttle.'
    )}`,
  }
}

export default function ContactPage() {
  const [config, setConfig] = useState(null)
  const [apiEmail, setApiEmail] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    Promise.all([
      supabase
        .from('shuttle_config')
        .select('*')
        .eq('id', 1)
        .maybeSingle()
        .then(({ data }) => data || null)
        .catch(() => null),
      fetch('/api/public-contact')
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => (json?.ok && typeof json.email === 'string' ? json.email.trim() : ''))
        .catch(() => ''),
    ]).then(([cfg, emailFromApi]) => {
      if (!mounted) return
      setConfig(cfg)
      setApiEmail(emailFromApi)
      setLoading(false)
    })

    return () => {
      mounted = false
    }
  }, [])

  const supportEmail = useMemo(() => {
    const cfgEmail = typeof config?.support_email === 'string' ? config.support_email.trim() : ''
    return cfgEmail || ENV_SUPPORT_EMAIL || apiEmail || FALLBACK_SUPPORT_EMAIL
  }, [config, apiEmail])

  const coordinators = useMemo(() => {
    const raw = Array.isArray(config?.support_contacts) ? config.support_contacts : []
    const valid = raw.filter((c) => c && (c.name?.trim() || c.phone?.trim()))
    if (valid.length > 0) return valid

    const fallbackPhone =
      config?.default_coordinator_phone?.trim() || config?.support_whatsapp?.trim() || ''
    const fallbackName = config?.default_coordinator_name?.trim() || ''
    if (fallbackName || fallbackPhone) {
      return [
        {
          name: fallbackName || 'BPHC Shuttle Desk',
          role: 'Main Gate & Operations',
          phone: fallbackPhone,
          avatar_url: config?.default_coordinator_avatar?.trim() || '',
        },
      ]
    }
    return []
  }, [config])

  return (
    <LegalPageLayout
      eyebrow="CONTACT & SUPPORT"
      title="Contact Us"
      subtitle="Reach the BPHC Shuttle team for booking queries, payment assistance, or boarding coordination."
      updatedLabel="BITS Pilani, Hyderabad Campus"
    >
      <article className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] divide-y divide-[#F1EFE8] dark:divide-[#232220] overflow-hidden">
        {/* Platform */}
        <div className="p-5 sm:px-6 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] flex items-center justify-center shrink-0 mt-0.5">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#78756C] dark:text-[#9C9990]">
              Platform
            </p>
            <p className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-0.5">
              BPHC Shuttle
            </p>
            <p className="text-[12.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              Scheduled AC campus shuttle coordination for BITS Pilani, Hyderabad Campus.
            </p>
          </div>
        </div>

        {/* Campus Address */}
        <div className="p-5 sm:px-6 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#0F6E4A] dark:text-[#10B981] flex items-center justify-center shrink-0 mt-0.5">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#78756C] dark:text-[#9C9990]">
              Campus Address
            </p>
            <address className="not-italic text-[13.5px] leading-relaxed text-[#141413] dark:text-[#F4F2EC] font-medium mt-1">
              BITS Pilani, Hyderabad Campus, Jawahar Nagar, Kapra Mandal, Medchal District,
              Hyderabad, Telangana – 500078, India
            </address>
          </div>
        </div>

        {/* Email */}
        <div className="p-5 sm:px-6 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#0F6E4A] dark:text-[#10B981] flex items-center justify-center shrink-0 mt-0.5">
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#78756C] dark:text-[#9C9990]">
              Email
            </p>
            <a
              href={`mailto:${supportEmail}`}
              className="inline-block font-mono-tabular text-[14px] font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline break-all mt-1"
            >
              {supportEmail}
            </a>
            <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              For payment queries, refunds, and data correction or deletion requests.
            </p>
          </div>
        </div>

        {/* Support Phone / WhatsApp */}
        <div className="p-5 sm:px-6 space-y-3">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#0F6E4A] dark:text-[#10B981] flex items-center justify-center shrink-0 mt-0.5">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#78756C] dark:text-[#9C9990]">
                Support Phone / WhatsApp
              </p>
              <p className="text-[12.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                Direct coordinator support for bookings, boarding, and travel-day assistance.
              </p>
            </div>
          </div>

          <div className="pl-0 sm:pl-12 space-y-2.5">
            {loading ? (
              <div className="h-14 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] animate-pulse" />
            ) : coordinators.length > 0 ? (
              coordinators.map((person, idx) => {
                const links = normalizePhone(person.phone)
                return (
                  <div
                    key={`${person.name}-${idx}`}
                    className="rounded-xl bg-[#FAF9F5] dark:bg-[#1E1E1C] border border-[#EAE8E0] dark:border-[#2A2926] px-3.5 py-3 flex items-center justify-between gap-3 flex-wrap"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PersonAvatar
                        src={person.avatar_url}
                        name={person.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC] truncate">
                          {person.name}
                        </p>
                        <p className="text-[11.5px] text-[#6B6860] dark:text-[#9C9990] truncate">
                          {person.role || 'Shuttle Coordinator'}
                        </p>
                        {links.display && (
                          <p className="font-mono-tabular text-[12px] font-semibold text-[#141413] dark:text-[#F4F2EC] mt-0.5">
                            {links.display}
                          </p>
                        )}
                      </div>
                    </div>

                    {(links.wa || links.tel) && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {links.wa && (
                          <a
                            href={links.wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl bg-[#E8F5EE] dark:bg-[#10B981]/15 hover:bg-[#D9EFE2] dark:hover:bg-[#10B981]/25 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] font-semibold text-[11.5px] px-2.5 py-1.5 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                        {links.tel && (
                          <a
                            href={links.tel}
                            className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-[#171716] hover:bg-[#F6F5F0] dark:hover:bg-[#262523] border border-[#E4E2DA] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] p-1.5 transition"
                            aria-label={`Call ${person.name}`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              <p className="text-[13px] text-[#6B6860] dark:text-[#9C9990]">
                Visit our{' '}
                <Link
                  to="/support"
                  className="font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                >
                  Support &amp; FAQs
                </Link>{' '}
                page or email us directly at{' '}
                <a
                  href={`mailto:${supportEmail}`}
                  className="font-mono-tabular font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                >
                  {supportEmail}
                </a>
                .
              </p>
            )}
          </div>
        </div>

        {/* Support Hours */}
        <div className="p-5 sm:px-6 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] flex items-center justify-center shrink-0 mt-0.5">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#78756C] dark:text-[#9C9990]">
              Support Hours
            </p>
            <p className="font-mono-tabular text-[13.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] mt-1">
              9:00 AM – 10:00 PM IST
            </p>
            <p className="text-[12.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              Daily during travel dates
            </p>
          </div>
        </div>
      </article>
    </LegalPageLayout>
  )
}
