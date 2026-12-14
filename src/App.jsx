import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import AuthModal from './components/AuthModal'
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
    <div className="min-h-dvh bg-[#F6F5F0] dark:bg-[#0E0E0D] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] px-5 py-4 text-[13.5px] font-medium text-[#6B6860] dark:text-[#9C9990]">
        Loading BPHC Shuttle...
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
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
  )
}
