import { Link } from 'react-router-dom'
import LegalPageLayout from '../components/LegalPageLayout'

export default function RefundPolicyPage() {
  return (
    <LegalPageLayout
      eyebrow="REFUND POLICY"
      title="Refund & Cancellation Policy"
      subtitle="Clear, transparent refund timelines for BPHC Shuttle bookings."
    >
      <article className="bg-white dark:bg-[#171716] rounded-[20px] border border-[#E4E2DA] dark:border-[#2A2926] shadow-[0_1px_3px_rgba(20,20,19,0.04)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] divide-y divide-[#F1EFE8] dark:divide-[#232220] overflow-hidden">
        <section className="p-5 sm:px-6 space-y-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
              01
            </span>
            <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Organizer / Slot Cancellation
            </h2>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
            If a bus slot is cancelled before departure, a{' '}
            <strong className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
              100% full refund
            </strong>{' '}
            is initiated automatically and credited back to the original payment method within{' '}
            <strong className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
              5–7 business days
            </strong>
            .
          </p>
        </section>

        <section className="p-5 sm:px-6 space-y-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
              02
            </span>
            <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Passenger Cancellation / No-Shows
            </h2>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
            Confirmed bookings are non-refundable for late arrivals, no-shows, or missed departures.
          </p>
        </section>

        <section className="p-5 sm:px-6 space-y-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-tabular text-[11px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
              03
            </span>
            <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Duplicate / Failed Payments
            </h2>
          </div>
          <p className="text-[13.5px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC] pl-6">
            If a payment is debited twice or fails to generate a confirmed seat, contact us with
            your transaction reference/UTR for a full refund within{' '}
            <strong className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
              5–7 business days
            </strong>
            .
          </p>
        </section>

        <div className="px-5 sm:px-6 py-4 bg-[#FAF9F5] dark:bg-[#1C1C1A] text-[12.5px] text-[#6B6860] dark:text-[#9C9990] leading-relaxed">
          Need help with a refund or duplicate transaction? Reach out with your UTR/payment
          reference on{' '}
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
