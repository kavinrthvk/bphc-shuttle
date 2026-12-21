import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useShuttleData } from '../hooks/useShuttleData'
import { normalizeRouteDisplay } from '../lib/format'
import TopBar from '../components/TopBar'
import ShuttleSlotsSection from '../components/ShuttleSlotsSection'
import BookingModal from '../components/BookingModal'
import WaitlistModal from '../components/WaitlistModal'
import GroupRequestModal from '../components/GroupRequestModal'
import PhotoLightbox from '../components/PhotoLightbox'
import BottomNav from '../components/BottomNav'
import { EditorialToast } from '../components/MotionPrimitives'

export default function HomePage() {
  const { user, isAdmin, openAuthPrompt, consumePendingAction } = useAuth()
  const toastTimerRef = useRef(null)
  const [toast, setToast] = useState(null)

  const [selectedRouteId, setSelectedRouteId] = useState('')
  const [selectedDate, setSelectedDate] = useState('')

  const [bookingTarget, setBookingTarget] = useState(null)
  const [waitlistTarget, setWaitlistTarget] = useState(null)
  const [groupRequestOpen, setGroupRequestOpen] = useState(false)
  const [mediaLightbox, setMediaLightbox] = useState(null)

  const showToast = useCallback((message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ id: Date.now(), message })
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 2400)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  const {
    orderedRoutes,
    buses,
    statsMap,
    config,
    loading,
    refreshing,
    error,
    errorKey,
    totalBooked,
    minGroupSize,
    showTotalBooked,
    fetchData,
  } = useShuttleData({ onRefreshNotify: showToast })

  // Resume pending booking/waitlist/group-request modal right after Google OAuth redirect
  useEffect(() => {
    if (!user || loading) return
    const pending = consumePendingAction()
    if (!pending) return

    if (pending.action === 'group_request') {
      setGroupRequestOpen(true)
      return
    }
    if (!buses.length) return

    if (pending.action === 'book' && pending.busId) {
      const targetBus = buses.find((b) => b.id === pending.busId)
      if (targetBus) {
        const targetRoute = orderedRoutes.find((r) => r.id === targetBus.route_id)
        setSelectedRouteId(targetBus.route_id)
        setSelectedDate(targetBus.travel_date)
        setBookingTarget({ bus: targetBus, route: targetRoute })
      }
    } else if (pending.action === 'waitlist' && pending.busId) {
      const targetBus = buses.find((b) => b.id === pending.busId)
      if (targetBus) {
        const targetRoute = orderedRoutes.find((r) => r.id === targetBus.route_id)
        setSelectedRouteId(targetBus.route_id)
        setSelectedDate(targetBus.travel_date)
        setWaitlistTarget({ bus: targetBus, route: targetRoute })
      }
    }
  }, [user, loading, buses, orderedRoutes, consumePendingAction])

  const activeRouteRaw =
    orderedRoutes.find((r) => r.id === selectedRouteId) || orderedRoutes[0] || null
  const activeRoute = normalizeRouteDisplay(activeRouteRaw, selectedRouteId)

  const handleBookClick = (bus, route) => {
    if (!user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to book your seat.',
        { action: 'book', busId: bus.id },
        '/book'
      )
      return
    }
    setBookingTarget({ bus, route })
  }

  const handleWaitlistClick = (bus, route) => {
    if (!user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to join the waitlist.',
        { action: 'waitlist', busId: bus.id },
        '/book'
      )
      return
    }
    setWaitlistTarget({ bus, route })
  }

  const handleGroupRequestClick = () => {
    if (!user) {
      openAuthPrompt(
        'Sign in with your BITS Hyderabad Google account to request a dedicated group shuttle.',
        { action: 'group_request' },
        '/book'
      )
      return
    }
    setGroupRequestOpen(true)
  }

  return (
    <div className="min-h-svh overflow-x-clip bg-[#FAF8F4] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#141413] dark:focus:bg-[#F4F2EC] focus:text-white dark:focus:text-[#141413] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-semibold focus:shadow-lg"
      >
        Skip to shuttles
      </a>

      <TopBar totalBooked={totalBooked} showTotalBooked={showTotalBooked} />

      <main
        id="main-content"
        className="flex-1 max-w-xl w-full mx-auto px-4 pt-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))]"
      >
        {/* Compact Editorial Header */}
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div>
            <h1 className="font-serif text-[28px] sm:text-[32px] leading-none tracking-[-0.02em] text-[#141413] dark:text-[#F4F2EC]">
              Live <em className="italic">departures</em>
              <span className="text-[#0F6E4A] dark:text-[#10B981]">.</span>
            </h1>
          </div>
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC] whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Overview</span>
          </Link>
        </div>

        <ShuttleSlotsSection
          orderedRoutes={orderedRoutes}
          buses={buses}
          statsMap={statsMap}
          loading={loading}
          refreshing={refreshing}
          error={error}
          errorKey={errorKey}
          isAdmin={isAdmin}
          selectedRouteId={selectedRouteId}
          selectedDate={selectedDate}
          onSelectRoute={setSelectedRouteId}
          onSelectDate={setSelectedDate}
          onRefresh={() => fetchData({ silent: true, notify: true })}
          onRetry={() => fetchData()}
          onBook={handleBookClick}
          onWaitlist={handleWaitlistClick}
          onOpenMedia={(media) => setMediaLightbox(media)}
          layoutScope="book"
        />

        {/* Dark-Cardstock Editorial Group Charter Card */}
        <section
          aria-label="Group charter request"
          className="mt-6 bg-[#141413] dark:bg-[#171716] rounded-[20px] border border-[#2A2926] text-[#F4F2EC] shadow-archival overflow-hidden"
        >
          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <div className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#10B981]"
                />
                <span className="font-mono-tabular text-[12px] font-bold uppercase tracking-[0.12em] text-[#34D399]">
                  GROUP CHARTER
                </span>
              </div>

              <h2 className="font-serif text-[24px] leading-tight text-[#F4F2EC] [text-wrap:pretty]">
                Travelling in a group of <em className="italic">{minGroupSize}+</em>?
              </h2>

              <p className="text-[13.5px] text-[#B5B2A8] leading-relaxed [text-wrap:pretty]">
                Request a dedicated AC shuttle to RGIA Airport or Secunderabad Jn for your exact departure time.
              </p>
            </div>

            <button
              id="btn-request-group-bus"
              type="button"
              onClick={handleGroupRequestClick}
              className="group shrink-0 w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#F4F2EC] hover:bg-[#E7E4DC] text-[#141413] font-semibold text-[13.5px] whitespace-nowrap px-4 py-3 active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141413] cursor-pointer"
            >
              <Users className="w-4 h-4 text-[#0F6E4A] shrink-0" aria-hidden="true" />
              <span>Request Group Bus</span>
              <ArrowRight
                className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>

        {/* Minimal Public Compliance Footer */}
        <footer className="mt-8 pt-5 border-t border-[#E4E0D6] dark:border-[#2A2926]">
          <nav
            aria-label="Legal and contact links"
            className="flex items-center justify-center flex-wrap gap-x-2.5 gap-y-1.5 text-[12.5px] text-[#52504A] dark:text-[#A39F96]"
          >
            <Link
              to="/terms"
              className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
            >
              Terms
            </Link>
            <span className="text-[#C8C5BA] dark:text-[#3A3935]" aria-hidden="true">
              ·
            </span>
            <Link
              to="/refund-policy"
              className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
            >
              Refund Policy
            </Link>
            <span className="text-[#C8C5BA] dark:text-[#3A3935]" aria-hidden="true">
              ·
            </span>
            <Link
              to="/privacy"
              className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
            >
              Privacy
            </Link>
            <span className="text-[#C8C5BA] dark:text-[#3A3935]" aria-hidden="true">
              ·
            </span>
            <Link
              to="/contact"
              className="whitespace-nowrap rounded px-1 py-0.5 hover:text-[#141413] dark:hover:text-[#F4F2EC] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
            >
              Contact
            </Link>
          </nav>
        </footer>
      </main>

      <EditorialToast toast={toast} />

      {/* Modals */}
      {bookingTarget && (
        <BookingModal
          bus={bookingTarget.bus}
          route={bookingTarget.route}
          config={config}
          onClose={() => setBookingTarget(null)}
          onBooked={() => fetchData({ silent: true })}
        />
      )}

      {waitlistTarget && (
        <WaitlistModal
          bus={waitlistTarget.bus}
          route={waitlistTarget.route}
          config={config}
          onClose={() => setWaitlistTarget(null)}
          onJoined={() => fetchData({ silent: true })}
        />
      )}

      {groupRequestOpen && (
        <GroupRequestModal
          minGroupSize={minGroupSize}
          defaultDate={selectedDate || '2026-12-16'}
          defaultDestination={activeRoute.isStations ? 'Secunderabad Jn' : 'RGIA Airport'}
          onClose={() => setGroupRequestOpen(false)}
        />
      )}

      {mediaLightbox && (
        <PhotoLightbox
          photos={mediaLightbox.photos}
          videoUrl={mediaLightbox.videoUrl}
          initialTab={mediaLightbox.initialTab}
          title={mediaLightbox.title}
          subtitle={mediaLightbox.subtitle}
          onClose={() => setMediaLightbox(null)}
        />
      )}

      <BottomNav />
    </div>
  )
}
