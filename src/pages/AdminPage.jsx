import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  Bus,
  Check,
  ClipboardCheck,
  Clock,
  LayoutGrid,
  Loader2,
  Mail,
  MessagesSquare,
  RefreshCw,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import {
  bookingNeedsRefund,
  buildNextBusLabel,
  formatBusLabel,
  normalizeRouteDisplay,
} from '../lib/format'
import ThemeToggle from '../components/ThemeToggle'
import { SPRING_SNAPPY } from '../lib/motion'
import LiveBoardTab from '../components/admin/LiveBoardTab'
import UtrQueueTab from '../components/admin/UtrQueueTab'
import RefundsTab from '../components/admin/RefundsTab'
import BusesTab from '../components/admin/BusesTab'
import WaitlistTab from '../components/admin/WaitlistTab'
import GroupRequestsTab from '../components/admin/GroupRequestsTab'
import GateCheckInTab from '../components/admin/GateCheckInTab'
import SettingsTeamTab from '../components/admin/SettingsTeamTab'

const ALL_TABS = [
  { id: 'live_board', label: 'Live Board', icon: LayoutGrid, roles: ['owner', 'ops', 'gate'] },
  { id: 'utr', label: 'Verification Queue', icon: Clock, roles: ['owner', 'ops'] },
  { id: 'refunds', label: 'Refunds', icon: RotateCcw, roles: ['owner', 'ops'] },
  { id: 'buses', label: 'Buses & Slots', icon: Bus, roles: ['owner', 'ops'] },
  { id: 'waitlist', label: 'Waitlist', icon: Users, roles: ['owner', 'ops'] },
  {
    id: 'group_requests',
    label: 'Group Requests',
    icon: MessagesSquare,
    roles: ['owner', 'ops'],
  },
  { id: 'checkin', label: 'Gate Check-In', icon: ClipboardCheck, roles: ['owner', 'ops', 'gate'] },
  {
    id: 'settings',
    label: 'Settings & Team',
    opsLabel: 'Settings',
    icon: Settings,
    roles: ['owner', 'ops'],
  },
]

const ROLE_BADGE_STYLES = {
  owner: {
    label: 'OWNER',
    className: 'bg-[#0F6E4A]/30 border-[#10B981]/50 text-[#6EE7B7]',
  },
  ops: {
    label: 'OPS',
    className: 'bg-[#D97706]/25 border-[#F59E0B]/50 text-[#FDE68A]',
  },
  gate: {
    label: 'GATE',
    className: 'bg-white/15 border-white/25 text-white',
  },
}

const VALID_ROLES = new Set(['owner', 'ops', 'gate'])

function getDefaultTabForRole(resolvedRole) {
  const isDesktop =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(min-width: 1024px)').matches
  if (isDesktop) return 'live_board'
  return resolvedRole === 'gate' ? 'checkin' : 'utr'
}

export default function AdminPage() {
  const {
    user,
    loading: authLoading,
    adminRole: ctxRole,
    adminLoading,
    signInWithBitsGoogle,
    signOut,
  } = useAuth()

  const [role, setRole] = useState(null)
  const [roleLoading, setRoleLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(() => getDefaultTabForRole('owner'))
  const [utrNav, setUtrNav] = useState({ key: 0, statusFilter: 'all', focusBusId: '' })

  const [routes, setRoutes] = useState([])
  const [buses, setBuses] = useState([])
  const [bookings, setBookings] = useState([])
  const [waitlist, setWaitlist] = useState([])
  const [groupRequests, setGroupRequests] = useState([])
  const [config, setConfig] = useState(null)
  const [admins, setAdmins] = useState([])
  const [statsMap, setStatsMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [toast, setToast] = useState(null) // { msg, kind }
  const [emailingBusId, setEmailingBusId] = useState('')
  const [waitlistNotifyPrompt, setWaitlistNotifyPrompt] = useState(null) // { bus, newBusNumber, unnotifiedCount }

  const showToast = useCallback((msg, kind = 'ok') => {
    setToast({ msg, kind })
    setTimeout(
      () => {
        setToast((prev) => (prev?.msg === msg ? null : prev))
      },
      kind === 'error' ? 6000 : 3000
    )
  }, [])

  const handleJumpToPending = useCallback(() => {
    setUtrNav({ key: Date.now(), statusFilter: 'pending', focusBusId: '' })
    setActiveTab('utr')
  }, [])

  const handleJumpToVerifyBus = useCallback((busId) => {
    setUtrNav({ key: Date.now(), statusFilter: 'pending', focusBusId: busId })
    setActiveTab('utr')
  }, [])

  // Fetch authoritative role on /admin mount via get_admin_role() RPC (with admin_users fallback)
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setRole(null)
      setRoleLoading(false)
      return
    }

    let active = true
    setRoleLoading(true)

    ;(async () => {
      try {
        const { data: rpcRole, error: rpcErr } = await supabase.rpc('get_admin_role')
        const cleanRpc =
          typeof rpcRole === 'string' ? rpcRole.trim().toLowerCase() : ''

        if (!active) return
        if (!rpcErr && VALID_ROLES.has(cleanRpc)) {
          setRole(cleanRpc)
          setActiveTab(getDefaultTabForRole(cleanRpc))
          setRoleLoading(false)
          return
        }

        // Fallback: read from admin_users
        const { data: row } = await supabase
          .from('admin_users')
          .select('role')
          .ilike('email', user.email.trim().toLowerCase())
          .maybeSingle()

        if (!active) return
        const cleanRow =
          typeof row?.role === 'string' ? row.role.trim().toLowerCase() : ''
        const resolved = VALID_ROLES.has(cleanRow)
          ? cleanRow
          : VALID_ROLES.has(ctxRole || '')
            ? ctxRole
            : null

        setRole(resolved)
        if (resolved) {
          setActiveTab(getDefaultTabForRole(resolved))
        }
      } catch {
        if (!active) return
        setRole(ctxRole || null)
        if (ctxRole) {
          setActiveTab(getDefaultTabForRole(ctxRole))
        }
      } finally {
        if (active) setRoleLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [authLoading, user, ctxRole])

  const visibleTabs = useMemo(() => {
    if (!role) return []
    return ALL_TABS.filter((tab) => tab.roles.includes(role))
  }, [role])

  const effectiveTab = useMemo(() => {
    if (!visibleTabs.length) return 'checkin'
    return visibleTabs.some((t) => t.id === activeTab) ? activeTab : visibleTabs[0].id
  }, [visibleTabs, activeTab])

  const fetchAll = useCallback(
    async ({ silent = false } = {}) => {
      if (!user || !role) return
      if (!silent) setLoading(true)
      else setRefreshing(true)

      try {
        const isGate = role === 'gate'
        const isOwner = role === 'owner'

        const bookingsSelect = isGate
          ? 'id, bus_id, name, bits_id, phone, drop_stop, luggage, flight_or_train, seat_number, pass_code, status, boarded, created_at'
          : '*'

        const [
          routesRes,
          busesRes,
          bookingsRes,
          waitlistRes,
          groupRequestsRes,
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
            .select(bookingsSelect)
            .order('created_at', { ascending: false }),
          isGate
            ? Promise.resolve({ data: [] })
            : supabase
                .from('shuttle_waitlist')
                .select('*')
                .order('created_at', { ascending: true }),
          isGate
            ? Promise.resolve({ data: [] })
            : supabase
                .from('shuttle_group_requests')
                .select('*')
                .order('created_at', { ascending: false }),
          isGate
            ? Promise.resolve({ data: null })
            : supabase.from('shuttle_config').select('*').eq('id', 1).maybeSingle(),
          isOwner
            ? supabase.from('admin_users').select('*').order('created_at', { ascending: true })
            : Promise.resolve({ data: [] }),
          supabase.rpc('get_live_bus_stats'),
        ])

        setRoutes(routesRes.data || [])
        setBuses(busesRes.data || [])
        setBookings(bookingsRes.data || [])
        setWaitlist(waitlistRes.data || [])
        setGroupRequests(groupRequestsRes.data || [])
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
    [user, role, showToast]
  )

  useEffect(() => {
    if (user && role) {
      fetchAll()
    }
  }, [user, role, fetchAll])

  // Live Realtime updates for Admin Portal
  useEffect(() => {
    if (!user || !role) return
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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shuttle_group_requests' },
        () => {
          if (role !== 'gate') fetchAll({ silent: true })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user, role, fetchAll])

  // 30-second silent fallback refresh so Live Board stays fresh if left open on a laptop
  useEffect(() => {
    if (!user || !role) return
    const timer = window.setInterval(() => {
      fetchAll({ silent: true })
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [user, role, fetchAll])

  const handleEmailWaitlist = async (bus, overrides = {}) => {
    if (role === 'gate' || !bus?.id) return
    setEmailingBusId(bus.id)
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.access_token) {
        showToast('Email waitlist failed: missing auth session', 'error')
        return
      }

      const route = routes.find((r) => r.id === bus.route_id)
      const sameSlot = buses.filter(
        (b) =>
          b.route_id === bus.route_id &&
          b.travel_date === bus.travel_date &&
          b.departure_time === bus.departure_time
      )
      const currentNum = Number(bus.bus_number) || 1
      let latestSlotBus = bus
      for (const b of sameSlot) {
        if ((Number(b.bus_number) || 1) >= (Number(latestSlotBus?.bus_number) || 1)) {
          latestSlotBus = b
        }
      }
      const maxNum = Number(latestSlotBus?.bus_number) || currentNum
      const resolvedNewBusNumber =
        Number(overrides.newBusNumber) || (maxNum > currentNum ? maxNum : currentNum + 1)
      const resolvedNewBusLabel =
        (typeof overrides.newBusLabel === 'string' && overrides.newBusLabel.trim()) ||
        (maxNum > currentNum && latestSlotBus
          ? formatBusLabel(latestSlotBus)
          : buildNextBusLabel(bus, resolvedNewBusNumber))

      const origin = window.location.origin || ''
      const bookingUrl =
        origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
          ? origin
          : 'https://bphc-shuttle.vercel.app'

      const res = await fetch('/api/notify-waitlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          busId: bus.id,
          newBusNumber: resolvedNewBusNumber,
          newBusLabel: resolvedNewBusLabel,
          routeName: normalizeRouteDisplay(route, bus.route_id).name,
          travelDate: bus.travel_date,
          departureTime: bus.departure_time,
          fare: bus.fare,
          bookingUrl,
        }),
      })

      const rawText = await res.text()
      let json = null
      try {
        json = rawText ? JSON.parse(rawText) : null
      } catch {
        json = null
      }

      if (res.ok && json?.ok) {
        setWaitlistNotifyPrompt((prev) => (prev?.bus?.id === bus.id ? null : prev))
        await fetchAll({ silent: true })
        const sentCount = Number(json.sentCount || 0)
        const failedCount = Number(json.failedCount || 0)
        if (sentCount === 0) {
          showToast('All waitlisted students were already notified')
        } else if (failedCount > 0) {
          showToast(
            `Emailed ${sentCount} waitlisted student${sentCount > 1 ? 's' : ''} (${failedCount} failed)`,
            'error'
          )
        } else {
          showToast(
            `Emailed ${sentCount} waitlisted student${sentCount > 1 ? 's' : ''} for ${resolvedNewBusLabel}`
          )
        }
      } else {
        const reason =
          json?.error ||
          json?.reason ||
          (rawText.trim().startsWith('<')
            ? `HTTP ${res.status} (API route returned HTML instead of JSON)`
            : `HTTP ${res.status}`)
        showToast(`Email waitlist failed: ${reason}`, 'error')
      }
    } catch (err) {
      showToast(
        `Email waitlist failed: ${err?.message || 'network error'}`,
        'error'
      )
    } finally {
      setEmailingBusId('')
    }
  }

  const handleDuplicateBus = async (bus) => {
    if (role === 'gate') return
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
      const nextLabel = buildNextBusLabel(bus, nextNum)

      const { error } = await supabase.from('shuttle_buses').insert({
        route_id: bus.route_id,
        bus_number: nextNum,
        bus_label: nextLabel,
        travel_date: bus.travel_date,
        departure_time: bus.departure_time,
        arrival_time: bus.arrival_time,
        duration_label: bus.duration_label,
        boarding_point: bus.boarding_point,
        agency_name: bus.agency_name,
        vehicle_type: bus.vehicle_type,
        capacity: bus.capacity,
        fare: bus.fare,
        features: bus.features || [],
        photos: bus.photos || [],
        video_url: bus.video_url || null,
        status: 'open',
        show_live_count: Boolean(bus.show_live_count),
        driver_name: null,
        driver_phone: null,
        bus_plate: null,
        whatsapp_group_url: '',
        coordinator_name: bus.coordinator_name || null,
        coordinator_phone: bus.coordinator_phone || null,
        coordinator_avatar: bus.coordinator_avatar || null,
      })

      if (error) throw error

      const unnotifiedCount = waitlist.filter(
        (entry) => entry.bus_id === bus.id && !entry.notified
      ).length

      await fetchAll({ silent: true })

      if (unnotifiedCount > 0) {
        setToast(null)
        setWaitlistNotifyPrompt({
          bus,
          newBusNumber: nextNum,
          newBusLabel: nextLabel,
          unnotifiedCount,
        })
      } else {
        showToast(`Created ${nextLabel} for ${bus.travel_date} (${bus.departure_time})`)
      }
    } catch (err) {
      showToast(err?.message || 'Failed to duplicate bus slot', 'error')
    }
  }

  const handleBusCreatedFromDuplicate = useCallback(
    (createdBus, sourceBus, fallbackMsg) => {
      if (!sourceBus?.id) {
        if (fallbackMsg) showToast(fallbackMsg)
        return
      }
      const unnotifiedCount = waitlist.filter(
        (entry) => entry.bus_id === sourceBus.id && !entry.notified
      ).length
      if (unnotifiedCount > 0) {
        setToast(null)
        setWaitlistNotifyPrompt({
          bus: sourceBus,
          newBusNumber:
            Number(createdBus?.bus_number) || (Number(sourceBus.bus_number) || 1) + 1,
          newBusLabel: formatBusLabel(createdBus),
          unnotifiedCount,
        })
      } else if (fallbackMsg) {
        showToast(fallbackMsg)
      }
    },
    [waitlist, showToast]
  )

  const pendingCount = useMemo(
    () => bookings.filter((b) => String(b.status || '').toLowerCase() === 'pending').length,
    [bookings]
  )

  const pendingRefundCount = useMemo(
    () => bookings.filter((b) => bookingNeedsRefund(b) && b.refund_sent !== true).length,
    [bookings]
  )

  const newGroupRequestCount = useMemo(
    () =>
      groupRequests.filter((r) => String(r.status || 'new').toLowerCase() === 'new').length,
    [groupRequests]
  )

  // Auth & Role Gate
  if (authLoading || (user && (adminLoading || roleLoading))) {
    return (
      <div className="min-h-svh bg-[#FAF8F4] dark:bg-[#0E0E0D] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival px-6 py-5 text-[14px] text-[#52504A] dark:text-[#A39F96] font-medium">
          Verifying organizer credentials…
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-svh bg-[#FAF8F4] dark:bg-[#0E0E0D] flex flex-col">
        <header className="bg-[#141413] text-white border-b border-white/10 dark:border-[#2A2926] px-4 h-14 flex items-center justify-between">
          <span className="font-extrabold tracking-tight text-[16px]">BPHC ADMIN</span>
          <div className="flex items-center gap-2.5">
            <ThemeToggle variant="admin" className="!p-1.5" />
            <Link
              to="/"
              className="whitespace-nowrap text-[12.5px] text-white/80 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              ← Student View
            </Link>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#141413] dark:bg-[#22211F] text-[#34D399] dark:text-[#10B981] mx-auto flex items-center justify-center">
              <Shield className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-[19px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                Organizer Admin Portal
              </h1>
              <p className="text-[13.5px] text-[#52504A] dark:text-[#A39F96] mt-1">
                Sign in with an authorized{' '}
                <span className="font-mono-tabular whitespace-nowrap text-[#141413] dark:text-[#F4F2EC]">
                  @hyderabad.bits-pilani.ac.in
                </span>{' '}
                organizer account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => signInWithBitsGoogle('/admin')}
              className="w-full whitespace-nowrap rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[14px] py-3 active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] focus-visible:ring-offset-2 cursor-pointer"
            >
              Sign in with BITS Google
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (!role) {
    return (
      <div className="min-h-svh bg-[#FAF8F4] dark:bg-[#0E0E0D] flex flex-col">
        <header className="bg-[#141413] text-white border-b border-white/10 dark:border-[#2A2926] px-4 h-14 flex items-center justify-between">
          <span className="font-extrabold tracking-tight text-[16px]">BPHC ADMIN</span>
          <div className="flex items-center gap-2.5">
            <ThemeToggle variant="admin" className="!p-1.5" />
            <Link
              to="/"
              className="whitespace-nowrap text-[12.5px] text-white/80 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              ← Student View
            </Link>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E0D6] dark:border-[#2A2926] shadow-archival p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 text-[#C93B3B] dark:text-[#FCA5A5] mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-[19px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                Access Restricted
              </h1>
              <p className="text-[13.5px] text-[#52504A] dark:text-[#A39F96] mt-1.5 leading-relaxed">
                <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                  {user.email}
                </span>{' '}
                is not in <code className="font-mono-tabular">admin_users</code>. Ask an Owner to
                add your BITS email in Settings &amp; Team.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                to="/book"
                className="w-full whitespace-nowrap rounded-xl bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] font-semibold text-[13.5px] py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
              >
                Back to Shuttle Booking
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="w-full whitespace-nowrap rounded-xl border border-[#E4E0D6] dark:border-[#2A2926] bg-[#FAF8F4] dark:bg-[#1E1E1C] text-[#52504A] dark:text-[#A39F96] font-semibold text-[13px] py-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC]"
              >
                Sign out
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const roleBadge = ROLE_BADGE_STYLES[role] || ROLE_BADGE_STYLES.gate
  const isLiveBoard = effectiveTab === 'live_board'
  const isRefunds = effectiveTab === 'refunds'
  const containerWidthClass = isLiveBoard
    ? 'max-w-[1400px]'
    : isRefunds
      ? 'max-w-5xl'
      : 'max-w-3xl'

  return (
    <div className="min-h-svh bg-[#FAF8F4] dark:bg-[#0E0E0D] text-[#141413] dark:text-[#F4F2EC] flex flex-col">
      {/* Dark Charcoal Header + Role Badge + Theme Toggle */}
      <header className="sticky top-0 z-30 bg-[#141413] text-white border-b border-white/10 dark:border-[#2A2926]">
        <div
          className={`${containerWidthClass} mx-auto px-4 h-14 flex items-center justify-between gap-2 transition-[max-width] duration-200`}
        >
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <Link
              to="/"
              className="p-1.5 -ml-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              aria-label="Back to student booking"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Link>
            <h1 className="text-[15.5px] sm:text-[17px] font-extrabold tracking-wide uppercase truncate">
              BPHC ADMIN
            </h1>
            <span
              id="admin-role-badge"
              className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono-tabular text-[12px] font-bold tracking-[0.06em] ${roleBadge.className}`}
            >
              {roleBadge.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle variant="admin" className="!p-1.5" />
            <button
              type="button"
              onClick={() => fetchAll({ silent: true })}
              className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 px-3 py-1 text-[12px] font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
              title="Refresh live data"
            >
              <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" aria-hidden="true" />
              <span>Live</span>
              <RefreshCw
                className={`w-3 h-3 text-white/70 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Role-Filtered Tab Bar with Framer Motion layoutId sliding pill */}
        {visibleTabs.length > 1 ? (
          <div className="bg-[#FAF8F4] dark:bg-[#171716] border-t border-[#E4E0D6] dark:border-[#2A2926] border-b border-[#E4E0D6] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC]">
            <nav
              aria-label="Admin sections"
              className={`${containerWidthClass} mx-auto px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar transition-[max-width] duration-200`}
            >
              {visibleTabs.map((tab) => {
                const Icon = tab.icon
                const active = effectiveTab === tab.id
                const badge =
                  tab.id === 'utr' && pendingCount > 0
                    ? pendingCount
                    : tab.id === 'refunds' && pendingRefundCount > 0
                      ? pendingRefundCount
                      : tab.id === 'waitlist' && waitlist.length > 0
                        ? waitlist.length
                        : tab.id === 'group_requests' && newGroupRequestCount > 0
                          ? newGroupRequestCount
                          : null

                return (
                  <button
                    key={tab.id}
                    id={`admin-tab-${tab.id}`}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      if (tab.id === 'utr' && effectiveTab !== 'utr') {
                        setUtrNav((prev) =>
                          prev.focusBusId || prev.statusFilter !== 'all'
                            ? { key: prev.key + 1, statusFilter: 'all', focusBusId: '' }
                            : prev
                        )
                      }
                      setActiveTab(tab.id)
                    }}
                    className={`relative shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] dark:focus-visible:ring-[#F4F2EC] cursor-pointer ${
                      active
                        ? 'text-white dark:text-[#141413]'
                        : 'bg-white dark:bg-[#1E1E1C] border border-[#E4E0D6] dark:border-[#2A2926] text-[#52504A] dark:text-[#A39F96] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-active-tab"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full bg-[#141413] dark:bg-[#F4F2EC] shadow-xs"
                      />
                    )}
                    <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="relative z-10">
                      {role !== 'owner' && tab.opsLabel ? tab.opsLabel : tab.label}
                    </span>
                    {badge !== null && (
                      <span
                        className={`relative z-10 font-mono-tabular text-[12px] font-bold px-1.5 rounded-full ${
                          active
                            ? 'bg-white/20 dark:bg-[#141413]/15 text-white dark:text-[#141413]'
                            : tab.id === 'utr' ||
                                tab.id === 'refunds' ||
                                tab.id === 'group_requests'
                              ? 'bg-[#FEF3E2] dark:bg-[#F59E0B]/20 text-[#92400E] dark:text-[#F59E0B]'
                              : 'bg-[#ECE9E1] dark:bg-[#2A2926] text-[#141413] dark:text-[#F4F2EC]'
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
        ) : (
          <div className="bg-[#FAF8F4] dark:bg-[#171716] border-t border-[#E4E0D6] dark:border-[#2A2926] border-b border-[#E4E0D6] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC]">
            <div
              className={`${containerWidthClass} mx-auto px-4 py-2 flex items-center justify-between text-[12.5px]`}
            >
              <span className="inline-flex items-center gap-1.5 font-bold text-[#141413] dark:text-[#F4F2EC]">
                <ClipboardCheck className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981]" aria-hidden="true" />
                <span>Main Gate Check-In</span>
              </span>
              <span className="font-mono-tabular text-[12px] text-[#52504A] dark:text-[#A39F96] truncate max-w-[55%]">
                {user.email}
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Bottom Notification Stack (Spring Toast + Post-Duplicate Email Prompt) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 w-full max-w-md flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {waitlistNotifyPrompt && (
            <motion.div
              key="admin-waitlist-prompt"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={SPRING_SNAPPY}
              className="pointer-events-auto rounded-2xl bg-[#141413] dark:bg-[#171716] text-white dark:text-[#F4F2EC] border border-white/15 dark:border-[#2A2926] px-4 py-3.5 shadow-2xl flex items-start sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#0F6E4A]/30 dark:bg-[#10B981]/20 border border-[#10B981]/40 text-[#34D399] dark:text-[#10B981] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-[13px] font-semibold leading-snug">
                  {waitlistNotifyPrompt.newBusLabel || `Bus #${waitlistNotifyPrompt.newBusNumber}`}{' '}
                  added! Notify {waitlistNotifyPrompt.unnotifiedCount} waitlisted student
                  {waitlistNotifyPrompt.unnotifiedCount === 1 ? '' : 's'} by email?
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={emailingBusId === waitlistNotifyPrompt.bus.id}
                  onClick={() =>
                    handleEmailWaitlist(waitlistNotifyPrompt.bus, {
                      newBusNumber: waitlistNotifyPrompt.newBusNumber,
                      newBusLabel: waitlistNotifyPrompt.newBusLabel,
                    })
                  }
                  className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-bold text-[12px] px-3 py-2 transition-colors cursor-pointer disabled:opacity-65"
                >
                  {emailingBusId === waitlistNotifyPrompt.bus.id ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Sending…</span>
                    </>
                  ) : (
                    <span>Send Emails</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setWaitlistNotifyPrompt(null)}
                  className="p-1.5 rounded-lg text-white/65 dark:text-[#A39F96] hover:text-white dark:hover:text-[#F4F2EC] hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Dismiss prompt"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {toast && (
            <motion.div
              key={`admin-toast-${toast.msg}`}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={SPRING_SNAPPY}
              className={`pointer-events-auto rounded-xl px-4 py-3 text-[13px] font-semibold shadow-xl flex items-center gap-2 ${
                toast.kind === 'error'
                  ? 'bg-[#C93B3B] text-white'
                  : 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
              }`}
            >
              {toast.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Check className="w-4 h-4 text-[#34D399] dark:text-[#0F6E4A] shrink-0" aria-hidden="true" />
              )}
              <span>{toast.msg}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <main
        className={`flex-1 ${containerWidthClass} w-full mx-auto px-4 ${
          isLiveBoard ? 'py-4 pb-10' : 'py-5 pb-14'
        } transition-[max-width] duration-200`}
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading admin data">
            {isLiveBoard ? (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-16 rounded-xl skeleton-shimmer border border-[#E4E0D6] dark:border-[#2A2926]"
                    />
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <div
                      key={i}
                      className="h-36 rounded-xl skeleton-shimmer border border-[#E4E0D6] dark:border-[#2A2926]"
                    />
                  ))}
                </div>
              </>
            ) : (
              <>
                {role !== 'gate' && (
                  <div className="grid grid-cols-3 gap-2.5">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-20 rounded-2xl skeleton-shimmer border border-[#E4E0D6] dark:border-[#2A2926]"
                      />
                    ))}
                  </div>
                )}
                <div className="h-44 rounded-2xl skeleton-shimmer border border-[#E4E0D6] dark:border-[#2A2926]" />
              </>
            )}
          </div>
        ) : effectiveTab === 'live_board' ? (
          <LiveBoardTab
            adminRole={role}
            buses={buses}
            routes={routes}
            bookings={bookings}
            waitlist={waitlist}
            statsMap={statsMap}
            refreshing={refreshing}
            onRefresh={() => fetchAll({ silent: true })}
            onJumpToPending={handleJumpToPending}
            onJumpToVerifyBus={handleJumpToVerifyBus}
            onToast={showToast}
          />
        ) : effectiveTab === 'utr' && (role === 'owner' || role === 'ops') ? (
          <UtrQueueTab
            key={utrNav.key}
            bookings={bookings}
            buses={buses}
            routes={routes}
            config={config}
            statsMap={statsMap}
            waitlistCount={waitlist.length}
            initialStatusFilter={utrNav.statusFilter}
            focusBusId={utrNav.focusBusId}
            onBookingDeleted={(bookingId) =>
              setBookings((prev) => prev.filter((b) => b.id !== bookingId))
            }
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : effectiveTab === 'refunds' && (role === 'owner' || role === 'ops') ? (
          <RefundsTab
            bookings={bookings}
            buses={buses}
            routes={routes}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : effectiveTab === 'buses' && (role === 'owner' || role === 'ops') ? (
          <BusesTab
            adminRole={role}
            buses={buses}
            routes={routes}
            config={config}
            statsMap={statsMap}
            onBusDuplicated={handleBusCreatedFromDuplicate}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : effectiveTab === 'waitlist' && (role === 'owner' || role === 'ops') ? (
          <WaitlistTab
            waitlist={waitlist}
            buses={buses}
            routes={routes}
            onDuplicateBus={handleDuplicateBus}
            onEmailWaitlist={handleEmailWaitlist}
            emailingBusId={emailingBusId}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : effectiveTab === 'group_requests' && (role === 'owner' || role === 'ops') ? (
          <GroupRequestsTab
            requests={groupRequests}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : effectiveTab === 'settings' && (role === 'owner' || role === 'ops') ? (
          <SettingsTeamTab
            adminRole={role}
            config={config}
            routes={routes}
            admins={admins}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        ) : (
          <GateCheckInTab
            adminRole={role}
            buses={buses}
            routes={routes}
            bookings={bookings}
            onReload={() => fetchAll({ silent: true })}
            onToast={showToast}
          />
        )}
      </main>
    </div>
  )
}
