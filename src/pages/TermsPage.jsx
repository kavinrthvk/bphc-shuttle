import { Link } from 'react-router-dom'
import LegalPageLayout from '../components/LegalPageLayout'

const TERMS_SECTIONS = [
  {
    num: '01',
    heading: 'Service',
    body: 'BPHC Shuttle coordinates scheduled AC shuttle transport between BITS Pilani, Hyderabad Campus (Main Gate) and RGIA Airport (HYD) / Hyderabad Railway Stations (Secunderabad Jn, Kacheguda, Charlapalli, Nampally). All fares are displayed and charged in INR (₹).',
  },
  {
    num: '02',
    heading: 'Third-Party Operators',
    body: 'Shuttles are operated by third-party travel agencies; organizers are not liable for traffic or driver delays, route changes, mechanical/AC issues, vehicle substitutions, or operator cancellations.',
  },
  {
    num: '03',
    heading: 'Travel Buffer & Punctuality',
    body: 'Reaching times are estimates; passengers are responsible for choosing a slot with sufficient buffer for flights or trains. Buses depart on time from Main Gate.',
  },
  {
    num: '04',
    heading: 'Luggage & Conduct',
    body: 'Passengers are responsible for their own luggage and personal belongings. Duplicate or invalid payment proofs will be cancelled.',
  },
  {
    num: '05',
    heading: 'Jurisdiction',
    body: 'Governed by the laws of India, with jurisdiction in Hyderabad, Telangana.',
  },
]

export default function TermsPage() {
  return (
    <LegalPageLayout
      eyebrow="TERMS OF SERVICE"
      title="Terms & Conditions"
      subtitle="Please review these terms before booking a seat on BPHC Shuttle."
    >
      <article className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] divide-y divide-[#F1EFE8] dark:divide-[#232220] overflow-hidden">
        {TERMS_SECTIONS.map((sec) => (
          <section key={sec.num} className="p-5 sm:px-6 space-y-1.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
                {sec.num}
              </span>
              <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                {sec.heading}
              </h2>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
              {sec.body}
            </p>
          </section>
        ))}

        <div className="px-5 sm:px-6 py-4 bg-[#FAF9F5] dark:bg-[#1C1C1A] text-[12.5px] text-[#6B6860] dark:text-[#9C9990] leading-relaxed">
          For cancellation and refund terms, please see our{' '}
          <Link
            to="/refund-policy"
            className="font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
          >
            Refund &amp; Cancellation Policy
          </Link>{' '}
          or reach us via{' '}
          <Link
            to="/contact"
            className="font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
          >
            Contact Us
          </Link>
          .
        </div>
      </article>
    </LegalPageLayout>
  )
}
