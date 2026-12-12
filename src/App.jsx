import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import AuthModal from './components/AuthModal'
import HomePage from './pages/HomePage'

const PassPage = lazy(() => import('./pages/PassPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))

function PageFallback() {
  return (
    <div className="min-h-dvh bg-[#F6F5F0] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E4E2DA] px-5 py-4 text-[13.5px] font-medium text-[#6B6860]">
        Loading BPHC Shuttle...
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/pass" element={<PassPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <AuthModal />
      </BrowserRouter>
    </AuthProvider>
  )
}
