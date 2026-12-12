import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Bus,
  Check,
  ClipboardCheck,
  Clock,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import UtrQueueTab from '../components/admin/UtrQueueTab'
import BusesTab from '../components/admin/BusesTab'
import WaitlistTab from '../components/admin/WaitlistTab'
import GateCheckInTab from '../components/admin/GateCheckInTab'
import SettingsTeamTab from '../components/admin/SettingsTeamTab'

const TABS = [
  { id: 'utr', label: 'Verification Queue', icon: Clock },
  { id: 'buses', label: 'Buses & Slots', icon: Bus },
  { id: 'waitlist', label: 'Waitlist', icon: Users },
  { id: 'checkin', label: 'Gate Check-In', icon: ClipboardCheck },
  { id: 'settings', label: 'Settings & Team', icon: Settings },
]

export default function AdminPage() {
  const { user, loading: authLoading, isAdmin, adminLoading, signInWithBitsGoogle, signOut } =
    useAuth()

  const [activeTab, setActiveTab] = useState('utr')
  const [routes, setRoutes] = useState([])
  const [buses, setBuses] = useState([])
  const [bookings, setBookings] = useState([])
  const [waitlist, setWaitlist] = useState([])
  const [config, setConfig] = useState(null)
  const [admins, setAdmins] = useState([])
  const [statsMap, setStatsMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [toast, setToast] = useState(null) // { msg, kind }

  const showToast = useCallback((msg, kind = 'ok') => {
    setToast({ msg, kind })
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev))
    }, 3000)
  }, [])

  const fetchAll = useCallback(
    async ({ silent = false } = {}) => {
      if (!user || !isAdmin) return
      if (!silent) setLoading(true)
      else setRefreshing(true)

      try {
        const [
          routesRes,
          busesRes,
          bookingsRes,
          waitlistRes,
          configRes,
          adminsRes,
          statsRes,
        ] = await Promise.all([
          supabase.from('shuttle_routes').select('*').order('sort_order', { ascending: true }),
          supabase
            .from('shuttle_buses')
            .select('*')
            .order('travel_date', { ascending: true })
            .order('departure_time', { ascending: true })
            .order('bus_number', { ascending: true }),
          supabase
            .from('shuttle_bookings')
            .select('*')
            .order('created_at', { ascending: false }),
          supabase
            .from('shuttle_waitlist')
            .select('*')
            .order('created_at', { ascending: true }),
          supabase.from('shuttle_config').select('*').eq('id', 1).maybeSingle(),
          supabase.from('admin_users').select('*').order('created_at', { ascending: true }),
          supabase.rpc('get_live_bus_stats'),
        ])

        setRoutes(routesRes.data || [])
        setBuses(busesRes.data || [])
        setBookings(bookingsRes.data || [])
        setWaitlist(waitlistRes.data || [])
        setConfig(configRes.data || null)
        setAdmins(adminsRes.data || [])

        const sMap = {}
        if (Array.isArray(statsRes.data)) {
          for (const row of statsRes.data) sMap[row.bus_id] = row
        }
        setStatsMap(sMap)
      } catch (err) {
        showToast(err?.message || 'Failed to sync admin data', 'error')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, isAdmin, showToast]
  )

  useEffect(() => {
    if (user && isAdmin) {
      fetchAll()
    }
  }, [user, isAdmin, fetchAll])

  // Live Realtime updates for Admin Portal
  useEffect(() => {
    if (!user || !isAdmin) return
    const channel = supabase
      .channel('bphc-admin-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_bookings' }, () => {
        fetchAll({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_buses' }, () => {
        fetchAll({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_waitlist' }, () => {
        fetchAll({ silent: true })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user, isAdmin, fetchAll])

  const handleDuplicateBus = async (bus) => {
    try {
      const sameSlot = buses.filter(
        (b) =>
          b.route_id === bus.route_id &&
          b.travel_date === bus.travel_date &&
          b.departure_time === bus.departure_time
      )
      const maxNum = sameSlot.reduce(
        (max, b) => Math.max(max, Number(b.bus_number) || 1),
        Number(bus.bus_number) || 1
      )
      const nextNum = maxNum + 1

      const { error } = await supabase.from('shuttle_buses').insert({
        route_id: bus.route_id,
        bus_number: nextNum,
        travel_date: bus.travel_date,
        departure_time: bus.departure_time,
        arrival_time: bus.arrival_time,
        duration_label: bus.duration_label,
        boarding_point: bus.boarding_point,
        agency_name: bus.agency_name,
        vehicle_type: bus.vehicle_type,
        capacity: bus.capacity,
        fare: bus.fare,
        confirm_threshold_pct: bus.confirm_threshold_pct,
        features: bus.features || [],
        photos: bus.photos || [],
        status: 'open',
        driver_name: null,
        driver_phone: null,
        bus_plate: null,
      })

      if (error) throw error
      showToast(`Created Bus #${nextNum} for ${bus.travel_date} (${bus.departure_time})`)
      await fetchAll({ silent: true })
    } catch (err) {
      showToast(err?.message || 'Failed to duplicate bus slot', 'error')
    }
  }

  const pendingCount = useMemo(
    () => bookings.filter((b) => String(b.status || '').toLowerCase() === 'pending').length,
    [bookings]
  )

  // Auth Gate
  if (authLoading || (user && adminLoading)) {
    return (
      <div className="min-h-dvh bg-[#F6F5F0] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-[#E4E2DA] px-6 py-5 text-[14px] text-[#6B6860] font-medium">
          Verifying organizer credentials...
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-dvh bg-[#F6F5F0] flex flex-col">
        <header className="bg-[#141413] text-white px-4 h-14 flex items-center justify-between">
          <span className="font-extrabold tracking-tight text-[16px]">BPHC ADMIN</span>
          <Link to="/" className="text-[12.5px] text-white/75 hover:text-white">
            ← Student View
          </Link>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#E4E2DA] p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#141413] text-[#34D399] mx-auto flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-[18px] font-bold text-[#141413]">Organizer Admin Portal</h1>
              <p className="text-[13.5px] text-[#6B6860] mt-1">
                Sign in with an authorized <span className="font-mono-tabular">@hyderabad.bits-pilani.ac.in</span> organizer account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => signInWithBitsGoogle('/admin')}
              className="w-full rounded-xl bg-[#141413] hover:bg-[#262624] text-white font-semibold text-[14px] py-3 transition cursor-pointer"
            >
              Sign in with BITS Google
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="min-h-dvh bg-[#F6F5F0] flex flex-col">
        <header className="bg-[#141413] text-white px-4 h-14 flex items-center justify-between">
          <span className="font-extrabold tracking-tight text-[16px]">BPHC ADMIN</span>
          <Link to="/" className="text-[12.5px] text-white/75 hover:text-white">
            ← Student View
          </Link>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-2xl border border-[#E4E2DA] p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] border border-[#F2C2C2] text-[#C93B3B] mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-[18px] font-bold text-[#141413]">Access Restricted</h1>
              <p className="text-[13.5px] text-[#6B6860] mt-1.5 leading-relaxed">
                <span className="font-mono-tabular font-semibold text-[#141413]">{user.email}</span>{' '}
                is not in <code className="font-mono-tabular">admin_users</code>. Ask an organizer to add your BITS email in Settings &amp; Team.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                to="/"
                className="w-full rounded-xl bg-[#141413] text-white font-semibold text-[13.5px] py-2.5"
              >
                Back to Shuttle Booking
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="w-full rounded-xl border border-[#E4E2DA] bg-[#F6F5F0] text-[#5C5A52] font-semibold text-[13px] py-2 cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[#F6F5F0] text-[#141413] flex flex-col">
      {/* Dark Charcoal Header matching Mockup #2 right */}
      <header className="sticky top-0 z-30 bg-[#141413] text-white border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="p-1.5 -ml-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition"
              aria-label="Back to student booking"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="text-[16px] sm:text-[17px] font-extrabold tracking-wide uppercase truncate">
              BPHC ADMIN
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchAll({ silent: true })}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 px-3 py-1 text-[12px] font-semibold text-white transition cursor-pointer"
              title="Refresh live data"
            >
              <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
              <span>Live</span>
              <RefreshCw className={`w-3 h-3 text-white/70 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 5-Tab Bar */}
        <div className="bg-[#FAF9F5] border-t border-[#E4E2DA] border-b border-[#E4E2DA] text-[#141413]">
          <nav
            aria-label="Admin sections"
            className="max-w-3xl mx-auto px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              const badge =
                tab.id === 'utr' && pendingCount > 0
                  ? pendingCount
                  : tab.id === 'waitlist' && waitlist.length > 0
                    ? waitlist.length
                    : null

              return (
                <button
                  key={tab.id}
                  id={`admin-tab-${tab.id}`}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#141413] text-white shadow-xs'
                      : 'bg-white border border-[#E4E2DA] text-[#5C5A52] hover:text-[#141413]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  {badge !== null && (
                    <span
                      className={`font-mono-tabular text-[10.5px] font-bold px-1.5 py-0.2 rounded-full ${
                        active
                          ? 'bg-white/20 text-white'
                          : tab.id === 'utr'
                            ? 'bg-[#FEF3E2] text-[#B45309]'
                            : 'bg-[#ECEAE3] text-[#141413]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 w-full max-w-sm pointer-events-none">
          <div
            className={`rounded-xl px-4 py-3 text-[13px] font-semibold shadow-xl flex items-center gap-2 ${
              toast.kind === 'error'
                ? 'bg-[#C93B3B] text-white'
                : 'bg-[#141413] text-white'
            }`}
          >
            {toast.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-[#34D399] shrink-0" />
            )}
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5 pb-14">
        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="h-20 rounded-2xl bg-white border border-[#E4E2DA]" />
              <div className="h-20 rounded-2xl bg-white border border-[#E4E2DA]" />
              <div className="h-20 rounded-2xl bg-white border border-[#E4E2DA]" />
            </div>
            <div className="h-44 rounded-2xl bg-white border border-[#E4E2DA]" />
          </div>
        ) : activeTab === 'utr' ? (
          <UtrQueueTab
            bookings={bookings}
            buses={buses}
            routes={routes}
            waitlistCount={waitlist.length}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : activeTab === 'buses' ? (
          <BusesTab
            buses={buses}
            routes={routes}
            statsMap={statsMap}
            onDuplicateBus={handleDuplicateBus}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : activeTab === 'waitlist' ? (
          <WaitlistTab
            waitlist={waitlist}
            buses={buses}
            routes={routes}
            onDuplicateBus={handleDuplicateBus}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : activeTab === 'checkin' ? (
          <GateCheckInTab
            buses={buses}
            routes={routes}
            bookings={bookings}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : (
          <SettingsTeamTab
            config={config}
            routes={routes}
            admins={admins}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        )}
      </main>
    </div>
  )
}
