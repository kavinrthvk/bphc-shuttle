import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import { DemoProvider } from './context/DemoContext'
import AuthModal from './components/AuthModal'
import DemoLandingPage from './pages/DemoLandingPage'

const DemoAdminPage = lazy(() => import('./pages/DemoAdminPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const PassPage = lazy(() => import('./pages/PassPage'))
const SupportPage = lazy(() => import('./pages/SupportPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const RefundPolicyPage = lazy(() => import('./pages/RefundPolicyPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))

function PageFallback() {
  return (
    <div className="min-h-svh bg-[#0C0C0B] flex items-center justify-center p-4">
      <div className="bg-[#141412] rounded-[6px] border border-[#F5F1E8]/14 px-5 py-3.5 font-mono-tabular text-[12.5px] uppercase tracking-[0.12em] text-[#B4AEA2]">
        Loading…
      </div>
    </div>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <DemoProvider>
            <BrowserRouter>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<DemoLandingPage />} />
                  <Route path="/demo" element={<DemoLandingPage />} />
                  <Route path="/demo/admin" element={<DemoAdminPage />} />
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
          </DemoProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
