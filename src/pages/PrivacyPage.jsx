import { Link } from 'react-router-dom'
import LegalPageLayout from '../components/LegalPageLayout'

export default function PrivacyPage() {
  return (
    <LegalPageLayout
      eyebrow="PRIVACY POLICY"
      title="Privacy Policy"
      subtitle="How BPHC Shuttle collects, uses, and protects your booking details."
    >
      <article className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] divide-y divide-[#F1EFE8] dark:divide-[#232220] overflow-hidden">
        <section className="p-5 sm:px-6 space-y-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
              01
            </span>
            <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Data Collected
            </h2>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
            Name, institute email address, phone number, and selected bus/boarding details.
          </p>
        </section>

        <section className="p-5 sm:px-6 space-y-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
              02
            </span>
            <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Usage
            </h2>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
            Used solely to confirm bookings, issue digital boarding passes, coordinate boarding at
            Main Gate, and send trip/status emails. We do not sell or share personal data with third
            parties except as needed for payment processing and bus boarding coordination.
          </p>
        </section>

        <section className="p-5 sm:px-6 space-y-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
              03
            </span>
            <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Payment Security
            </h2>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
            Payments are processed securely via UPI / authorized payment gateway partners; we never
            store UPI PINs, bank credentials, or card details.
          </p>
        </section>

        <section className="p-5 sm:px-6 space-y-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
              04
            </span>
            <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Data Requests
            </h2>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
            Users can request correction or deletion of their booking data by emailing our support
            contact listed on{' '}
            <Link
              to="/contact"
              className="font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
            >
              /contact
            </Link>
            .
          </p>
        </section>
      </article>
    </LegalPageLayout>
  )
}
