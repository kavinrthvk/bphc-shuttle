import { useState } from 'react'
import { ShieldCheck, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { BITS_DOMAIN } from '../lib/format'

export default function AuthModal() {
  const { authModal, closeAuthPrompt, signInWithBitsGoogle } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!authModal.open) return null

  const handleLogin = async () => {
    setError('')
    setBusy(true)
    try {
      await signInWithBitsGoogle(authModal.redirectPath)
    } catch (err) {
      setError(err?.message || 'Unable to start Google Sign-In. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 dark:bg-black/75 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={closeAuthPrompt}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="w-full sm:max-w-[400px] bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4 flex items-start justify-between gap-3 border-b border-[#EFECE4] dark:border-[#2A2926]">
          <div>
            <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#0F6E4A] dark:text-[#10B981]">
              BITS Hyderabad Verified
            </p>
            <h2
              id="auth-modal-title"
              className="text-[19px] font-bold text-[#141413] dark:text-[#F4F2EC] mt-0.5"
            >
              Sign in with BITS Google
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAuthPrompt}
            className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition cursor-pointer"
            aria-label="Close sign-in prompt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-[14px] leading-relaxed text-[#5C5A52] dark:text-[#B8B5AC]">
            {authModal.reason}
          </p>

          <div className="flex items-start gap-2.5 rounded-xl bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] p-3">
            <ShieldCheck className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0 mt-0.5" />
            <p className="text-[12.5px] leading-snug text-[#5C5A52] dark:text-[#9C9990]">
              Only{' '}
              <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                @{BITS_DOMAIN}
              </span>{' '}
              accounts can book seats, join waitlists, or view boarding passes.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 px-3.5 py-2.5 text-[13px] text-[#B91C1C] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          <button
            id="btn-google-signin"
            type="button"
            disabled={busy}
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] active:scale-[0.99] text-white dark:text-[#141413] font-semibold text-[14.5px] py-3.5 px-4 transition disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
              />
              <path
                fill="#34A853"
                d="M3.5 7.4l3.2 2.3C7.6 7.7 9.6 6.2 12 6.2c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"
              />
              <path
                fill="#FBBC05"
                d="M12 21.6c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5C4.8 19.3 8.1 21.6 12 21.6z"
              />
              <path
                fill="#4285F4"
                d="M21.2 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.2-1 2.2-2.1 2.9l3 2.5c1.8-1.6 2.8-4.1 2.8-7.7z"
              />
            </svg>
            {busy ? 'Redirecting to Google...' : 'Continue with BITS Google'}
          </button>
        </div>
      </div>
    </div>
  )
}
