import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import AuthModal from './components/AuthModal'
import LandingPage from './pages/LandingPage'
import HomePage from './pages/HomePage'

const PassPage = lazy(() => import('./pages/PassPage'))
const SupportPage = lazy(() => import('./pages/SupportPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const RefundPolicyPage = lazy(() => import('./pages/RefundPolicyPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))

function PageFallback() {
  return (
    <div className="min-h-svh bg-[#FAF8F4] dark:bg-[#0E0E0D] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival px-5 py-4 text-[13.5px] font-medium text-[#52504A] dark:text-[#A39F96]">
        Loading BPHC Shuttle…
      </div>
    </div>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/book" element={<HomePage />} />
                <Route path="/pass" element={<PassPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/refund-policy" element={<RefundPolicyPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <AuthModal />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
