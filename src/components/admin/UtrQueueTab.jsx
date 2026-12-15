import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Banknote,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { createPaymentProofSignedUrl, supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import {
  LUGGAGE_OPTIONS,
  copyToClipboard,
  formatBusLabel,
  formatDateShort,
  formatFare,
  formatTime12h,
  generatePassCode,
  getRoutePillMeta,
  normalizeRouteDisplay,
  padTwo,
  parseTimeToMinutes,
} from '../../lib/format'
import PersonAvatar from '../PersonAvatar'

const VERIFIER_STORAGE_KEY = 'bphc_shuttle_verifier_name'

function getTenDigitPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '')
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10)
  }
  return digits.slice(-10)
}

function resolveBookingFlag(bk, overrides) {
  if (!bk) return { flagged: false, note: '' }
  const ov = overrides && Object.prototype.hasOwnProperty.call(overrides, bk.id) ? overrides[bk.id] : null
  const flagged = ov && ov.payment_flagged !== undefined ? Boolean(ov.payment_flagged) : bk.payment_flagged === true
  const rawNote = ov && ov.flag_note !== undefined ? ov.flag_note : bk.flag_note
  return {
    flagged,
    note: typeof rawNote === 'string' ? rawNote.trim() : '',
  }
}

function getPaymentMethodMeta(rawMethod) {
  const m = String(rawMethod || 'upi').trim().toLowerCase()
  if (m === 'cash') {
    return {
      key: 'cash',
      label: 'CASH',
      badgeClass:
        'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
    }
  }
  if (m === 'netbanking' || m === 'net_banking' || m === 'net banking') {
    return {
      key: 'netbanking',
      label: 'NET BANKING',
      badgeClass:
        'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40',
    }
  }
  return {
    key: 'upi',
    label: 'UPI',
    badgeClass:
      'bg-[#F6F5F0] dark:bg-[#22211F] text-[#4A4842] dark:text-[#D6D3C9] border-[#DFDDD4] dark:border-[#33322E]',
  }
}

export default function UtrQueueTab({
  bookings,
  buses,
  routes,
  config,
  statsMap = {},
  waitlistCount,
  initialStatusFilter = 'all',
  focusBusId = '',
  onBookingDeleted,
  onReload,
  onToast,
}) {
  const { user } = useAuth()

  const [search, setSearch] = useState('')
  const [busFilter, setBusFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter)
  const [busyId, setBusyId] = useState('')
  const [rejectPrompt, setRejectPrompt] = useState(null) // { booking, bus }
  const [manualOpen, setManualOpen] = useState(false)
  const [expandedOverrides, setExpandedOverrides] = useState(() =>
    focusBusId ? { [focusBusId]: true } : {}
  ) // { [busKey]: boolean }

  // Internal "Flag to Call & Verify" state (strictly admin-only, zero student notifications)
  const [flagOverrides, setFlagOverrides] = useState({}) // { [id]: { payment_flagged, flag_note } }
  const [flagBusyId, setFlagBusyId] = useState('')
  const [editingNoteId, setEditingNoteId] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [savingNoteId, setSavingNoteId] = useState('')

  // Safe Delete Rejected / Waitlisted booking state
  const [deletedIds, setDeletedIds] = useState(() => new Set())
  const [deleteTarget, setDeleteTarget] = useState(null) // { booking, bus }
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  // Signed URL cache for private `payment-proofs` screenshots
  const [signedUrls, setSignedUrls] = useState({})
  const requestedPathsRef = useRef(new Set())
  const [proofModal, setProofModal] = useState(null) // { booking, bus, route }

  // Smoothly scroll to the focused bus accordion when jumping from Live Board
  useEffect(() => {
    if (!focusBusId) return
    const rafId = window.requestAnimationFrame(() => {
      const el = document.getElementById(`bus-accordion-${focusBusId}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [focusBusId])

  // Build selectable "Verified by" organizer identity options from support_contacts + current Google profile
  const verifierOptions = useMemo(() => {
    const list = []
    const contacts = Array.isArray(config?.support_contacts) ? config.support_contacts : []
    for (const c of contacts) {
      if (c?.name?.trim()) {
        list.push({
          name: c.name.trim(),
          avatar: c.avatar_url?.trim() || '',
          label: c.role?.trim() ? `${c.name.trim()} (${c.role.trim()})` : c.name.trim(),
        })
      }
    }
    const googleName =
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name ||
      (user?.email ? user.email.split('@')[0] : '')
    const googleAvatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || ''
    if (
      googleName &&
      !list.some((o) => o.name.toLowerCase() === googleName.trim().toLowerCase())
    ) {
      list.push({
        name: googleName.trim(),
        avatar: googleAvatar,
        label: `${googleName.trim()} (You)`,
      })
    }
    if (config?.default_coordinator_name?.trim()) {
      const defName = config.default_coordinator_name.trim()
      if (!list.some((o) => o.name.toLowerCase() === defName.toLowerCase())) {
        list.push({
          name: defName,
          avatar: config.default_coordinator_avatar?.trim() || '',
          label: `${defName} (Coordinator)`,
        })
      }
    }
    return list
  }, [config, user])

  const [selectedVerifierName, setSelectedVerifierName] = useState(() => {
    try {
      return localStorage.getItem(VERIFIER_STORAGE_KEY) || ''
    } catch {
      return ''
    }
  })

  const activeVerifier = useMemo(() => {
    if (!verifierOptions.length) {
      const fallback =
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split('@')[0] ||
        'BPHC Admin'
      return { name: fallback, avatar: user?.user_metadata?.avatar_url || '' }
    }
    const match = verifierOptions.find((o) => o.name === selectedVerifierName)
    return match || verifierOptions[0]
  }, [verifierOptions, selectedVerifierName, user])

  const handleSelectVerifier = (nextName) => {
    setSelectedVerifierName(nextName)
    try {
      localStorage.setItem(VERIFIER_STORAGE_KEY, nextName)
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    const paths = Array.from(
      new Set(
        bookings
          .map((bk) => bk.payment_proof_url)
          .filter(
            (p) =>
              Boolean(p) &&
              p !== 'CASH_ON_CAMPUS' &&
              !requestedPathsRef.current.has(p)
          )
      )
    )
    if (!paths.length) return

    let cancelled = false
    for (const p of paths) requestedPathsRef.current.add(p)

    Promise.all(
      paths.map(async (path) => {
        try {
          const url = await createPaymentProofSignedUrl(path, 3600)
          return [path, url]
        } catch {
          return [path, '']
        }
      })
    ).then((entries) => {
      if (cancelled) return
      setSignedUrls((prev) => {
        const next = { ...prev }
        for (const [path, url] of entries) {
          if (url) next[path] = url
        }
        return next
      })
    })

    return () => {
      cancelled = true
    }
  }, [bookings])

  const busMap = useMemo(() => {
    const m = {}
    for (const b of buses) m[b.id] = b
    return m
  }, [buses])

  const routeMap = useMemo(() => {
    const m = {}
    for (const r of routes) m[r.id] = r
    return m
  }, [routes])

  const visibleBookings = useMemo(
    () => bookings.filter((bk) => !deletedIds.has(bk.id)),
    [bookings, deletedIds]
  )

  const kpis = useMemo(() => {
    let totalBooked = 0
    let pending = 0
    let verified = 0
    let waitlisted = 0
    let rejected = 0
    let flagged = 0
    let collected = 0

    for (const bk of visibleBookings) {
      const st = String(bk.status || 'pending').toLowerCase()
      if (st !== 'rejected' && st !== 'cancelled' && st !== 'waitlisted') {
        totalBooked += 1
      }
      if (st === 'pending') pending += 1
      if (st === 'verified' || st === 'confirmed') {
        verified += 1
        collected += Number(bk.fare_paid || busMap[bk.bus_id]?.fare || 0)
      }
      if (st === 'waitlisted') waitlisted += 1
      if (st === 'rejected' || st === 'cancelled') rejected += 1
      if (resolveBookingFlag(bk, flagOverrides).flagged) flagged += 1
    }
    return { totalBooked, pending, verified, waitlisted, rejected, flagged, collected }
  }, [visibleBookings, busMap, flagOverrides])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return visibleBookings.filter((bk) => {
      if (busFilter !== 'all' && bk.bus_id !== busFilter) return false
      const st = String(bk.status || 'pending').toLowerCase()
      const flagState = resolveBookingFlag(bk, flagOverrides)
      if (statusFilter !== 'all') {
        if (statusFilter === 'flagged') {
          if (!flagState.flagged) return false
        } else if (statusFilter === 'verified') {
          if (st !== 'verified' && st !== 'confirmed') return false
        } else if (statusFilter === 'rejected') {
          if (st !== 'rejected' && st !== 'cancelled') return false
        } else if (st !== statusFilter) {
          return false
        }
      }
      if (!q) return true
      return (
        String(bk.utr || '').toLowerCase().includes(q) ||
        String(bk.bits_id || '').toLowerCase().includes(q) ||
        String(bk.name || '').toLowerCase().includes(q) ||
        String(bk.phone || '').toLowerCase().includes(q) ||
        String(bk.pass_code || '').toLowerCase().includes(q) ||
        flagState.note.toLowerCase().includes(q)
      )
    })
  }, [visibleBookings, busFilter, statusFilter, search, flagOverrides])

  const busBookingCountsMap = useMemo(() => {
    const map = {}
    for (const bk of visibleBookings) {
      const key = bk.bus_id || '__unassigned__'
      if (!map[key]) {
        map[key] = { activeBooked: 0, pending: 0, flagged: 0 }
      }
      const st = String(bk.status || 'pending').toLowerCase()
      if (st !== 'rejected' && st !== 'cancelled' && st !== 'waitlisted') {
        map[key].activeBooked += 1
      }
      if (st === 'pending') {
        map[key].pending += 1
      }
      if (resolveBookingFlag(bk, flagOverrides).flagged) {
        map[key].flagged += 1
      }
    }
    return map
  }, [visibleBookings, flagOverrides])

  const groupedByBus = useMemo(() => {
    const map = new Map()
    for (const bk of filtered) {
      const key = bk.bus_id || '__unassigned__'
      if (!map.has(key)) {
        map.set(key, [])
      }
      map.get(key).push(bk)
    }

    const groups = Array.from(map.entries()).map(([key, items]) => {
      const bus = key === '__unassigned__' ? null : busMap[key] || null
      const route = bus ? routeMap[bus.route_id] || null : null
      const counts = busBookingCountsMap[key] || { activeBooked: 0, pending: 0, flagged: 0 }
      const liveStat = bus ? statsMap?.[bus.id] : null
      const bookedCount =
        liveStat?.booked_count !== undefined && liveStat?.booked_count !== null
          ? Number(liveStat.booked_count)
          : counts.activeBooked
      const pendingCount = counts.pending
      const flaggedCount = counts.flagged
      const sortedItems = [...items].sort((a, b) => {
        const aFlagged = resolveBookingFlag(a, flagOverrides).flagged ? 0 : 1
        const bFlagged = resolveBookingFlag(b, flagOverrides).flagged ? 0 : 1
        const aPending = String(a.status || 'pending').toLowerCase() === 'pending' ? 0 : 1
        const bPending = String(b.status || 'pending').toLowerCase() === 'pending' ? 0 : 1
        if (aPending !== bPending) return aPending - bPending
        if (aFlagged !== bFlagged) return aFlagged - bFlagged
        return String(b.created_at || '').localeCompare(String(a.created_at || ''))
      })

      return {
        key,
        bus,
        route,
        items: sortedItems,
        bookedCount,
        capacity: Number(bus?.capacity || 0),
        pendingCount,
        flaggedCount,
      }
    })

    groups.sort((a, b) => {
      const aHasPending = a.pendingCount > 0 ? 1 : 0
      const bHasPending = b.pendingCount > 0 ? 1 : 0
      if (aHasPending !== bHasPending) return bHasPending - aHasPending
      if (a.pendingCount !== b.pendingCount && a.pendingCount > 0) {
        return b.pendingCount - a.pendingCount
      }
      if (!a.bus && b.bus) return 1
      if (a.bus && !b.bus) return -1
      if (!a.bus && !b.bus) return 0
      const dateCmp = String(a.bus.travel_date || '').localeCompare(String(b.bus.travel_date || ''))
      if (dateCmp !== 0) return dateCmp
      const aMins = parseTimeToMinutes(a.bus.departure_time) ?? 0
      const bMins = parseTimeToMinutes(b.bus.departure_time) ?? 0
      if (aMins !== bMins) return aMins - bMins
      return (Number(a.bus.bus_number) || 0) - (Number(b.bus.bus_number) || 0)
    })

    return groups
  }, [filtered, busMap, routeMap, busBookingCountsMap, statsMap, flagOverrides])

  const isNarrowedFilter =
    statusFilter !== 'all' || busFilter !== 'all' || search.trim().length > 0

  const isGroupExpanded = (group) => {
    if (expandedOverrides[group.key] !== undefined) {
      return expandedOverrides[group.key]
    }
    if (focusBusId && statusFilter === initialStatusFilter && !search.trim() && busFilter === 'all') {
      return group.key === focusBusId
    }
    if (isNarrowedFilter) return true
    return group.pendingCount > 0
  }

  const toggleGroupExpanded = (group) => {
    const current = isGroupExpanded(group)
    setExpandedOverrides((prev) => ({
      ...prev,
      [group.key]: !current,
    }))
  }

  const triggerStatusEmail = async (bookingId, status, labelPrefix) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.access_token) {
        onToast(`${labelPrefix} (email failed: missing auth session)`, 'error')
        return
      }
      const res = await fetch('/api/send-status-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          bookingId,
          status,
          siteOrigin: window.location.origin,
        }),
      })
      const rawText = await res.text()
      let json = null
      try {
        json = rawText ? JSON.parse(rawText) : null
      } catch {
        json = null
      }

      if (res.ok && (json?.ok || json?.sent)) {
        onToast(`${labelPrefix} & email sent`)
      } else {
        const reason =
          json?.error ||
          json?.reason ||
          (rawText.trim().startsWith('<')
            ? `HTTP ${res.status} (API route returned HTML instead of JSON)`
            : `HTTP ${res.status}`)
        onToast(`${labelPrefix} (email failed: ${reason})`, 'error')
      }
    } catch (err) {
      onToast(
        `${labelPrefix} (email failed: ${err?.message || 'network error'})`,
        'error'
      )
    }
  }

  const handleOpenProof = async (booking, bus, route) => {
    setProofModal({ booking, bus, route })
    const path = booking.payment_proof_url
    if (path && !signedUrls[path]) {
      try {
        const url = await createPaymentProofSignedUrl(path, 3600)
        if (url) {
          setSignedUrls((prev) => ({ ...prev, [path]: url }))
        }
      } catch (err) {
        onToast(err?.message || 'Could not load payment screenshot', 'error')
      }
    }
  }

  const handleToggleFlag = async (booking) => {
    if (flagBusyId) return
    const current = resolveBookingFlag(booking, flagOverrides)
    const nextFlagged = !current.flagged
    setFlagBusyId(booking.id)
    setFlagOverrides((prev) => ({
      ...prev,
      [booking.id]: { payment_flagged: nextFlagged, flag_note: current.note },
    }))
    if (nextFlagged) {
      setEditingNoteId(booking.id)
      setNoteDraft(current.note)
    } else if (editingNoteId === booking.id) {
      setEditingNoteId('')
      setNoteDraft('')
    }

    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({ payment_flagged: nextFlagged })
        .eq('id', booking.id)
      if (error) throw error
      onToast(
        nextFlagged
          ? `Flagged ${booking.name} — call to verify (internal only)`
          : `Unflagged ${booking.name}`
      )
      await onReload()
    } catch (err) {
      setFlagOverrides((prev) => {
        const next = { ...prev }
        delete next[booking.id]
        return next
      })
      if (nextFlagged) {
        setEditingNoteId((prev) => (prev === booking.id ? '' : prev))
        setNoteDraft('')
      }
      onToast(err?.message || 'Could not update internal flag', 'error')
    } finally {
      setFlagOverrides((prev) => {
        const next = { ...prev }
        delete next[booking.id]
        return next
      })
      setFlagBusyId('')
    }
  }

  const handleSaveFlagNote = async (booking) => {
    if (savingNoteId) return
    const cleanNote = noteDraft.trim()
    setSavingNoteId(booking.id)
    setFlagOverrides((prev) => ({
      ...prev,
      [booking.id]: { payment_flagged: true, flag_note: cleanNote },
    }))
    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({
          payment_flagged: true,
          flag_note: cleanNote || null,
        })
        .eq('id', booking.id)
      if (error) throw error
      setEditingNoteId('')
      setNoteDraft('')
      onToast(cleanNote ? 'Flag note saved' : 'Flag note cleared')
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not save flag note', 'error')
    } finally {
      setFlagOverrides((prev) => {
        const next = { ...prev }
        delete next[booking.id]
        return next
      })
      setSavingNoteId('')
    }
  }

  const handleApprove = async (booking) => {
    setBusyId(booking.id)
    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({
          status: 'verified',
          verified_by_name: activeVerifier.name || null,
          verified_by_avatar: activeVerifier.avatar || null,
          payment_flagged: false,
        })
        .eq('id', booking.id)
      if (error) throw error
      if (proofModal?.booking?.id === booking.id) {
        setProofModal(null)
      }
      if (editingNoteId === booking.id) {
        setEditingNoteId('')
        setNoteDraft('')
      }
      await onReload()
      // Non-blocking email notification
      triggerStatusEmail(booking.id, 'verified', 'Verified')
    } catch (err) {
      onToast(err?.message || 'Failed to approve booking', 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleWaitlist = async (booking) => {
    setBusyId(booking.id)
    if (proofModal?.booking?.id === booking.id) {
      setProofModal(null)
    }
    try {
      // 1. Update booking status to 'waitlisted' (frees seat in live availability)
      const { error: updErr } = await supabase
        .from('shuttle_bookings')
        .update({ status: 'waitlisted' })
        .eq('id', booking.id)
      if (updErr) throw updErr

      // 2. Sync student into shuttle_waitlist without creating duplicates
      let waitlistSyncErr = null
      if (booking.bus_id) {
        const cleanEmail = String(booking.student_email || '').trim().toLowerCase()
        let existingWl = null

        if (cleanEmail) {
          const { data: byEmail } = await supabase
            .from('shuttle_waitlist')
            .select('id, notified')
            .eq('bus_id', booking.bus_id)
            .ilike('student_email', cleanEmail)
            .limit(1)
            .maybeSingle()
          if (byEmail) existingWl = byEmail
        }

        if (!existingWl && booking.user_id) {
          const { data: byUser } = await supabase
            .from('shuttle_waitlist')
            .select('id, notified')
            .eq('bus_id', booking.bus_id)
            .eq('user_id', booking.user_id)
            .limit(1)
            .maybeSingle()
          if (byUser) existingWl = byUser
        }

        if (!existingWl) {
          const { error: wlErr } = await supabase.from('shuttle_waitlist').insert({
            bus_id: booking.bus_id,
            user_id: booking.user_id || null,
            name: booking.name || 'Student',
            student_email: cleanEmail || null,
            bits_id: booking.bits_id || '',
            phone: booking.phone || '',
            drop_stop: booking.drop_stop || '',
            notified: false,
          })
          if (wlErr && wlErr.code !== '23505') {
            waitlistSyncErr = wlErr
          }
        } else if (existingWl.notified) {
          await supabase
            .from('shuttle_waitlist')
            .update({ notified: false })
            .eq('id', existingWl.id)
        }
      }

      await onReload()

      if (waitlistSyncErr) {
        onToast(
          `Moved to Waitlist (waitlist sync failed: ${waitlistSyncErr.message || 'unknown error'})`,
          'error'
        )
      }

      // 3. Send reassuring waitlisted status email
      triggerStatusEmail(booking.id, 'waitlisted', 'Moved to Waitlist')
    } catch (err) {
      onToast(err?.message || 'Failed to move booking to waitlist', 'error')
    } finally {
      setBusyId('')
    }
  }

  const executeReject = async (booking, reopenBus = false) => {
    setBusyId(booking.id)
    setRejectPrompt(null)
    if (proofModal?.booking?.id === booking.id) {
      setProofModal(null)
    }
    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({
          status: 'rejected',
          payment_flagged: false,
        })
        .eq('id', booking.id)
      if (error) throw error

      if (editingNoteId === booking.id) {
        setEditingNoteId('')
        setNoteDraft('')
      }

      let prefix = 'Rejected'
      if (reopenBus && booking.bus_id) {
        const { error: busErr } = await supabase
          .from('shuttle_buses')
          .update({ status: 'open' })
          .eq('id', booking.bus_id)
        if (busErr) throw busErr
        prefix = `Rejected & reopened ${formatBusLabel(busMap[booking.bus_id])}`
      }
      await onReload()
      // Non-blocking rejection email notification
      triggerStatusEmail(booking.id, 'rejected', prefix)
    } catch (err) {
      onToast(err?.message || 'Failed to reject booking', 'error')
    } finally {
      setBusyId('')
    }
  }

  const handleRejectClick = (booking) => {
    const bus = busMap[booking.bus_id]
    if (bus && bus.status === 'full') {
      setProofModal(null)
      setRejectPrompt({ booking, bus })
      return
    }
    executeReject(booking, false)
  }

  const handleConfirmDeleteBooking = async () => {
    if (!deleteTarget?.booking || deleting) return
    const targetBooking = deleteTarget.booking
    setDeleting(true)
    setDeleteError('')
    try {
      const { error } = await supabase.rpc('delete_booking_safe', {
        p_booking_id: targetBooking.id,
      })
      if (error) throw error

      setDeletedIds((prev) => {
        const next = new Set(prev)
        next.add(targetBooking.id)
        return next
      })
      onBookingDeleted?.(targetBooking.id)

      if (proofModal?.booking?.id === targetBooking.id) {
        setProofModal(null)
      }
      if (editingNoteId === targetBooking.id) {
        setEditingNoteId('')
        setNoteDraft('')
      }
      setDeleteTarget(null)
      onToast(`Deleted ${targetBooking.name || 'student'}'s booking request`)
      await onReload()
    } catch (err) {
      const msg = err?.message || 'Could not delete booking request'
      setDeleteError(msg)
      onToast(msg, 'error')
    } finally {
      setDeleting(false)
    }
  }

  const handleReopenBus = async (bus) => {
    setBusyId(`reopen-${bus.id}`)
    try {
      const { error } = await supabase
        .from('shuttle_buses')
        .update({ status: 'open' })
        .eq('id', bus.id)
      if (error) throw error
      onToast(`${formatBusLabel(bus)} status flipped back to open`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Failed to reopen bus', 'error')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-4">
      {/* KPI Strip matching Mockup #2 right */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C] dark:text-[#9C9990]">Booked</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-tight mt-1">
            {kpis.totalBooked}
          </p>
        </div>

        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C] dark:text-[#9C9990]">Pending</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-tight mt-1 flex items-center gap-1.5">
            <span>{kpis.pending}</span>
            {kpis.pending > 0 && (
              <span className="w-2.5 h-2.5 rounded-full bg-[#D97706] dark:bg-[#F59E0B]" />
            )}
          </p>
        </div>

        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C] dark:text-[#9C9990]">Verified</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#0F6E4A] dark:text-[#10B981] leading-tight mt-1">
            {kpis.verified}
          </p>
        </div>

        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C] dark:text-[#9C9990]">Waitlist</p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-tight mt-1">
            {waitlistCount}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-medium text-[#78756C] dark:text-[#9C9990]">Collected</p>
          <p className="font-mono-tabular text-[20px] sm:text-[21px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-tight mt-1 truncate">
            {formatFare(kpis.collected)}
          </p>
        </div>
      </div>

      {/* Controls + "Approving as" Verifier Selector */}
      <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A877E] dark:text-[#7E7B73] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search BITS ID, name, pass code, phone, or note..."
              className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] pl-9 pr-3 py-2 text-[13.5px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:bg-white dark:focus:bg-[#141413] focus:border-[#141413] dark:focus:border-[#F4F2EC]"
            />
          </div>

          <select
            value={busFilter}
            onChange={(e) => setBusFilter(e.target.value)}
            className="rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] px-3 py-2 text-[13px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:bg-white dark:focus:bg-[#141413] focus:border-[#141413] dark:focus:border-[#F4F2EC]"
          >
            <option value="all">All Buses</option>
            {buses.map((b) => {
              const pill = getRoutePillMeta(routeMap[b.route_id], b.route_id)
              return (
                <option key={b.id} value={b.id}>
                  {formatBusLabel(b)} ({pill.label}) · {formatDateShort(b.travel_date)}{' '}
                  {formatTime12h(b.departure_time)}
                </option>
              )
            })}
          </select>

          <button
            type="button"
            onClick={() => setManualOpen(true)}
            disabled={buses.length === 0}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-40 text-white dark:text-[#141413] font-semibold text-[13px] px-3.5 py-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Manual Booking</span>
          </button>
        </div>

        {/* Status pills + Verified-By selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: `All (${visibleBookings.length})` },
              { id: 'pending', label: `Pending (${kpis.pending})` },
              { id: 'verified', label: `Verified (${kpis.verified})` },
              { id: 'waitlisted', label: `Waitlisted (${kpis.waitlisted})` },
              { id: 'rejected', label: `Rejected (${kpis.rejected})` },
              { id: 'flagged', label: `Flagged (${kpis.flagged})`, isFlagTab: true },
            ].map((tab) => {
              const isSelected = statusFilter === tab.id
              const tabClasses = tab.isFlagTab
                ? isSelected
                  ? 'bg-[#C2410C] dark:bg-[#EA580C] text-white border border-[#C2410C] dark:border-[#EA580C]'
                  : kpis.flagged > 0
                    ? 'bg-[#FFF1EB] dark:bg-[#EA580C]/15 text-[#C2410C] dark:text-[#FB923C] border border-[#FDBA74] dark:border-[#EA580C]/45 hover:bg-[#FFE4D6] dark:hover:bg-[#EA580C]/25'
                    : 'bg-[#F6F5F0] dark:bg-[#1E1E1C] text-[#5C5A52] dark:text-[#9C9990] border border-transparent hover:bg-[#ECEAE3] dark:hover:bg-[#262523]'
                : isSelected
                  ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                  : 'bg-[#F6F5F0] dark:bg-[#1E1E1C] text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#ECEAE3] dark:hover:bg-[#262523]'

              return (
                <button
                  key={tab.id}
                  id={`filter-status-${tab.id}`}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold transition cursor-pointer ${tabClasses}`}
                >
                  {tab.isFlagTab && <Flag className="w-3 h-3 shrink-0" />}
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          {verifierOptions.length > 0 && (
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F6F5F0] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] pl-2 pr-2.5 py-1 text-[11.5px]">
              <PersonAvatar
                src={activeVerifier.avatar}
                name={activeVerifier.name}
                size="xs"
              />
              <span className="text-[#78756C] dark:text-[#9C9990] font-medium hidden sm:inline">
                Verifying as:
              </span>
              <select
                aria-label="Verified by identity"
                value={activeVerifier.name}
                onChange={(e) => handleSelectVerifier(e.target.value)}
                className="bg-transparent font-semibold text-[#141413] dark:text-[#F4F2EC] focus:outline-none cursor-pointer text-[12px]"
              >
                {verifierOptions.map((opt) => (
                  <option
                    key={opt.name}
                    value={opt.name}
                    className="bg-white dark:bg-[#171716] text-[#141413] dark:text-[#F4F2EC]"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Section Heading */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
          {statusFilter === 'flagged'
            ? 'Flagged — Call to Verify'
            : statusFilter === 'pending'
              ? 'Pending Payment Verification'
              : statusFilter === 'waitlisted'
                ? 'Waitlisted Bookings'
                : 'Verification Queue by Bus'}
        </h2>
        <div className="flex items-center gap-2.5">
          {groupedByBus.length > 1 && (
            <button
              type="button"
              onClick={() => {
                const allOpen = groupedByBus.every((g) => isGroupExpanded(g))
                const next = {}
                for (const g of groupedByBus) next[g.key] = !allOpen
                setExpandedOverrides(next)
              }}
              className="text-[11.5px] font-semibold text-[#6B6860] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC] transition cursor-pointer"
            >
              {groupedByBus.every((g) => isGroupExpanded(g)) ? 'Collapse all' : 'Expand all'}
            </button>
          )}
          <span className="font-mono-tabular text-[12px] text-[#78756C] dark:text-[#9C9990]">
            {filtered.length} shown · {groupedByBus.length}{' '}
            {groupedByBus.length === 1 ? 'bus' : 'buses'}
          </span>
        </div>
      </div>

      {/* Collapsible Accordion Sections Grouped by Bus */}
      {groupedByBus.length === 0 ? (
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-8 text-center text-[13.5px] text-[#6B6860] dark:text-[#9C9990]">
          No bookings match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByBus.map((group) => {
            const { bus, route, items, bookedCount, capacity, pendingCount, flaggedCount } = group
            const expanded = isGroupExpanded(group)
            const busTitle = bus ? formatBusLabel(bus) : 'Unassigned Bus'
            const routePill = bus ? getRoutePillMeta(route, bus.route_id) : null

            const isFocused = Boolean(focusBusId && focusBusId === group.key)

            return (
              <section
                key={group.key}
                id={`bus-accordion-${group.key}`}
                className={`scroll-mt-32 bg-white dark:bg-[#171716] rounded-2xl border overflow-hidden transition ${
                  isFocused
                    ? 'border-[#D97706] dark:border-[#F59E0B] ring-2 ring-[#D97706]/25 dark:ring-[#F59E0B]/25'
                    : 'border-[#E4E2DA] dark:border-[#2A2926]'
                }`}
              >
                {/* Accordion Header */}
                <button
                  type="button"
                  onClick={() => toggleGroupExpanded(group)}
                  aria-expanded={expanded}
                  className="w-full px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] hover:bg-[#F3F1EA] dark:hover:bg-[#22211F] transition flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC]">
                        {busTitle}
                      </span>
                      {routePill && (
                        <span
                          className={`font-mono-tabular text-[10.5px] font-bold uppercase tracking-wider rounded-full border px-2 py-0.5 leading-none ${routePill.className}`}
                        >
                          {routePill.label}
                        </span>
                      )}
                      {bus?.status === 'full' && (
                        <span className="font-mono-tabular text-[10px] font-bold uppercase rounded-full bg-[#FEF3E2] dark:bg-[#F59E0B]/15 border border-[#F5C26B] dark:border-[#F59E0B]/40 text-[#B45309] dark:text-[#F59E0B] px-2 py-0.5">
                          Full
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 flex-wrap font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990]">
                      {bus ? (
                        <>
                          <span>
                            {formatDateShort(bus.travel_date)} · {formatTime12h(bus.departure_time)}
                          </span>
                          <span>·</span>
                          <span className="font-semibold text-[#141413] dark:text-[#F4F2EC]">
                            {bookedCount}/{capacity || '?'} booked
                          </span>
                        </>
                      ) : (
                        <span>Bus details unavailable</span>
                      )}
                      {isNarrowedFilter && (
                        <>
                          <span>·</span>
                          <span>
                            {items.length} matching
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
                    {flaggedCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1EB] dark:bg-[#EA580C]/20 border border-[#FDBA74] dark:border-[#EA580C]/50 text-[#C2410C] dark:text-[#FB923C] font-mono-tabular text-[11px] font-bold px-2 py-0.5">
                        <Flag className="w-3 h-3 fill-current" />
                        <span>{flaggedCount}</span>
                      </span>
                    )}
                    {pendingCount > 0 ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3E2] dark:bg-[#F59E0B]/20 border border-[#F5C26B] dark:border-[#F59E0B]/50 text-[#B45309] dark:text-[#F59E0B] font-mono-tabular text-[11.5px] font-bold px-2.5 py-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] dark:bg-[#F59E0B]" />
                        <span>{pendingCount} pending</span>
                      </span>
                    ) : (
                      <span className="rounded-full bg-white dark:bg-[#171716] border border-[#E4E2DA] dark:border-[#2A2926] text-[#6B6860] dark:text-[#9C9990] font-mono-tabular text-[11px] font-semibold px-2.5 py-0.5">
                        {items.length} {items.length === 1 ? 'booking' : 'bookings'}
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-[#6B6860] dark:text-[#9C9990] transition-transform duration-200 ${
                        expanded ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {/* Accordion Body: Booking Rows */}
                {expanded && (
                  <div className="divide-y divide-[#EFECE4] dark:divide-[#232220] border-t border-[#ECEAE3] dark:border-[#2A2926]">
                    {items.map((bk) => {
                      const st = String(bk.status || 'pending').toLowerCase()
                      const isBusy = busyId === bk.id
                      const isFlagBusy = flagBusyId === bk.id
                      const methodMeta = getPaymentMethodMeta(bk.payment_method)
                      const isCashBooking = methodMeta.key === 'cash'
                      const fareDisplay = formatFare(bk.fare_paid ?? bus?.fare)
                      const proofPath = bk.payment_proof_url
                      const proofSignedUrl = proofPath ? signedUrls[proofPath] : ''
                      const { flagged: isFlagged, note: flagNote } = resolveBookingFlag(
                        bk,
                        flagOverrides
                      )
                      const isEditingNote = editingNoteId === bk.id
                      const tenDigitPhone = getTenDigitPhone(bk.phone)
                      const canDeleteRequest = st === 'rejected' || st === 'waitlisted'

                      return (
                        <div
                          key={bk.id}
                          className={`p-4 space-y-2.5 transition-colors ${
                            isFlagged
                              ? 'bg-[#FFF7F2]/85 dark:bg-[#EA580C]/[0.07]'
                              : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC]">
                                  {bk.name}
                                </span>
                                <span className="text-[#B5B2A7] dark:text-[#4A4842]">•</span>
                                <span className="font-mono-tabular text-[13px] font-medium text-[#5C5A52] dark:text-[#B8B5AC]">
                                  {bk.bits_id}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase tracking-wide border ${methodMeta.badgeClass}`}
                                >
                                  {methodMeta.label}
                                </span>
                                {bk.is_manual && (
                                  <span className="font-mono-tabular text-[10px] font-bold uppercase bg-[#F6F5F0] dark:bg-[#22211F] border border-[#E4E2DA] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#9C9990] px-1.5 py-0.5 rounded">
                                    Manual
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 flex items-center gap-2 flex-wrap text-[12.5px] text-[#6B6860] dark:text-[#9C9990]">
                                <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                                  {fareDisplay}
                                </span>
                                <span>·</span>
                                <span className="font-mono-tabular">
                                  {st === 'waitlisted' ? 'Waitlisted' : `Seat ${padTwo(bk.seat_number)}`}
                                </span>
                                {bk.pass_code && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono-tabular text-[#4A4842] dark:text-[#B8B5AC]">
                                      {bk.pass_code}
                                    </span>
                                  </>
                                )}
                                {bk.utr?.trim() && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono-tabular text-[#4A4842] dark:text-[#B8B5AC] inline-flex items-center gap-1">
                                      Ref:{' '}
                                      <strong className="text-[#141413] dark:text-[#F4F2EC]">
                                        {bk.utr.trim()}
                                      </strong>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          await copyToClipboard(bk.utr.trim())
                                          onToast('Reference copied')
                                        }}
                                        className="text-[#78756C] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC] cursor-pointer"
                                        aria-label="Copy reference"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono-tabular text-[10.5px] font-bold uppercase border ${
                                st === 'verified' || st === 'confirmed'
                                  ? 'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40'
                                  : st === 'rejected' || st === 'cancelled'
                                    ? 'bg-[#FDECEC] dark:bg-[#C93B3B]/15 text-[#B91C1C] dark:text-[#FCA5A5] border-[#F2C2C2] dark:border-[#C93B3B]/45'
                                    : 'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45'
                              }`}
                            >
                              {st}
                            </span>
                          </div>

                          {/* Internal Flagged Callout: Badge + Optional Note + 1-Tap Call & WhatsApp */}
                          {isFlagged && (
                            <div className="rounded-xl bg-[#FFF1EB] dark:bg-[#EA580C]/12 border border-[#FDBA74] dark:border-[#EA580C]/45 px-3 py-2.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap min-w-0">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#C2410C] dark:bg-[#EA580C] text-white font-mono-tabular text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                                    <Flag className="w-3 h-3 fill-current" />
                                    <span>FLAGGED · CALL TO VERIFY</span>
                                  </span>

                                  {!isEditingNote && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNoteId(bk.id)
                                        setNoteDraft(flagNote)
                                      }}
                                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#9A3412] dark:text-[#FDBA74] hover:underline cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      <span>{flagNote ? 'Edit note' : '+ Add note'}</span>
                                    </button>
                                  )}
                                </div>

                                {/* 1-tap Call & WhatsApp buttons directly on flagged row */}
                                {bk.phone && (
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <a
                                      href={`tel:${bk.phone}`}
                                      className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#171716] hover:bg-[#FAF9F5] dark:hover:bg-[#22211F] border border-[#FDBA74] dark:border-[#EA580C]/50 text-[#9A3412] dark:text-[#FDBA74] font-semibold text-[11.5px] px-2.5 py-1 transition"
                                    >
                                      <Phone className="w-3 h-3" />
                                      <span>Call</span>
                                    </a>
                                    {tenDigitPhone.length === 10 && (
                                      <a
                                        href={`https://wa.me/91${tenDigitPhone}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-semibold text-[11.5px] px-2.5 py-1 transition"
                                      >
                                        <MessageCircle className="w-3 h-3" />
                                        <span>WhatsApp</span>
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>

                              {flagNote && !isEditingNote && (
                                <p className="text-[12.5px] text-[#7C2D12] dark:text-[#FED7AA] leading-snug">
                                  <span className="font-semibold">Note:</span> {flagNote}
                                </p>
                              )}

                              {isEditingNote && (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault()
                                    handleSaveFlagNote(bk)
                                  }}
                                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 pt-0.5"
                                >
                                  <input
                                    type="text"
                                    autoFocus
                                    value={noteDraft}
                                    onChange={(e) => setNoteDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') {
                                        setEditingNoteId('')
                                        setNoteDraft('')
                                      }
                                    }}
                                    placeholder="Optional internal note (e.g. Not credited in UPI yet)"
                                    className="flex-1 rounded-lg border border-[#FDBA74] dark:border-[#EA580C]/50 bg-white dark:bg-[#171716] px-2.5 py-1.5 text-[12.5px] text-[#141413] dark:text-[#F4F2EC] placeholder:text-[#9A7B69] dark:placeholder:text-[#9C9990] focus:outline-none focus:border-[#C2410C] dark:focus:border-[#FB923C]"
                                  />
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="submit"
                                      disabled={savingNoteId === bk.id}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[#C2410C] dark:bg-[#EA580C] hover:bg-[#9A3412] dark:hover:bg-[#DC2626] disabled:opacity-50 text-white font-semibold text-[12px] px-3 py-1.5 transition cursor-pointer"
                                    >
                                      {savingNoteId === bk.id && (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      )}
                                      <span>Save Note</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNoteId('')
                                        setNoteDraft('')
                                      }}
                                      className="rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-[#7C2D12] dark:text-[#FDBA74] hover:bg-[#FFE4D6] dark:hover:bg-[#EA580C]/20 transition cursor-pointer"
                                    >
                                      Done
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          )}

                          {/* Drop Stop, Contact & Verified-By line */}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6B6860] dark:text-[#9C9990] pt-1 border-t border-[#F3F1EA] dark:border-[#232220]">
                            <span>
                              {bk.drop_stop || route?.name || 'Destination'} (
                              {bk.luggage || 'Standard'})
                              {bk.flight_or_train?.trim()
                                ? ` · ${bk.flight_or_train.trim()}`
                                : ''}
                            </span>
                            <div className="flex items-center gap-2.5">
                              {st === 'verified' && bk.verified_by_name?.trim() && (
                                <span className="inline-flex items-center gap-1 text-[11.5px] text-[#0F6E4A] dark:text-[#10B981] font-medium">
                                  <UserCheck className="w-3 h-3" />
                                  <span>{bk.verified_by_name}</span>
                                </span>
                              )}
                              {bk.phone && (
                                <a
                                  href={`tel:${bk.phone}`}
                                  className="inline-flex items-center gap-1 font-mono-tabular font-medium text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                                >
                                  <Phone className="w-3 h-3" />
                                  {bk.phone}
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Action Pills + Payment Screenshot Thumbnail / Cash Notice */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {isCashBooking ? (
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border font-semibold text-[12px] px-3 py-1 ${
                                  st === 'verified' || st === 'confirmed'
                                    ? 'border-[#B8DFCD] dark:border-[#10B981]/40 bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981]'
                                    : 'border-[#F5C26B] dark:border-[#F59E0B]/45 bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
                                }`}
                              >
                                <Banknote className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {st === 'verified' || st === 'confirmed'
                                    ? `Cash collected (${fareDisplay})`
                                    : `Cash — collect ${fareDisplay} before approving`}
                                </span>
                              </span>
                            ) : proofPath ? (
                              <button
                                type="button"
                                onClick={() => handleOpenProof(bk, bus, route)}
                                className="inline-flex items-center gap-2 rounded-full border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] hover:bg-white dark:hover:bg-[#262523] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[12.5px] pl-1.5 pr-3.5 py-1 transition cursor-pointer"
                              >
                                {proofSignedUrl ? (
                                  <img
                                    src={proofSignedUrl}
                                    alt="Payment proof"
                                    className="w-6 h-6 rounded-full object-cover border border-[#E4E2DA] dark:border-[#2A2926]"
                                  />
                                ) : (
                                  <span className="w-6 h-6 rounded-full bg-[#ECEAE3] dark:bg-[#262523] flex items-center justify-center">
                                    <ImageIcon className="w-3.5 h-3.5 text-[#6B6860] dark:text-[#9C9990]" />
                                  </span>
                                )}
                                <span>View Screenshot</span>
                              </button>
                            ) : null}

                            {st !== 'verified' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleApprove(bk)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] disabled:opacity-50 text-white dark:text-[#0E0E0D] font-semibold text-[12.5px] px-4 py-1.5 transition cursor-pointer"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>Approve</span>
                              </button>
                            )}

                            {(st === 'pending' || isFlagged) && (
                              <button
                                id={`btn-flag-${bk.id}`}
                                type="button"
                                disabled={isBusy || isFlagBusy}
                                onClick={() => handleToggleFlag(bk)}
                                aria-pressed={isFlagged}
                                className={`inline-flex items-center gap-1.5 rounded-full border font-semibold text-[12.5px] px-3.5 py-1.5 transition cursor-pointer disabled:opacity-50 ${
                                  isFlagged
                                    ? 'bg-[#FFF1EB] dark:bg-[#EA580C]/20 border-[#EA580C] dark:border-[#FB923C]/70 text-[#C2410C] dark:text-[#FB923C] hover:bg-[#FFE4D6] dark:hover:bg-[#EA580C]/30'
                                    : 'bg-white dark:bg-[#1E1E1C] border-[#DFDDD4] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#B8B5AC] hover:border-[#EA580C] dark:hover:border-[#FB923C] hover:text-[#C2410C] dark:hover:text-[#FB923C]'
                                }`}
                                title={
                                  isFlagged
                                    ? 'Click to clear internal flag'
                                    : 'Flag internally to call & verify (student is NOT notified)'
                                }
                              >
                                {isFlagBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Flag
                                    className={`w-3.5 h-3.5 ${isFlagged ? 'fill-current' : ''}`}
                                  />
                                )}
                                <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
                              </button>
                            )}

                            {st !== 'waitlisted' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleWaitlist(bk)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3E2] dark:bg-[#F59E0B]/15 hover:bg-[#FDE6C4] dark:hover:bg-[#F59E0B]/25 border border-[#D97706] dark:border-[#F59E0B]/60 disabled:opacity-50 text-[#B45309] dark:text-[#F59E0B] font-semibold text-[12.5px] px-3.5 py-1.5 transition cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>Waitlist</span>
                              </button>
                            )}

                            {st !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRejectClick(bk)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#C93B3B] hover:bg-[#A92F2F] disabled:opacity-50 text-white font-semibold text-[12.5px] px-4 py-1.5 transition cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}

                            {canDeleteRequest && (
                              <button
                                id={`btn-delete-booking-${bk.id}`}
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setDeleteError('')
                                  setDeleteTarget({ booking: bk, bus })
                                }}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#F2C2C2] dark:border-[#C93B3B]/45 bg-[#FDECEC]/65 dark:bg-[#C93B3B]/10 hover:bg-[#FDECEC] dark:hover:bg-[#C93B3B]/20 disabled:opacity-50 text-[#B91C1C] dark:text-[#FCA5A5] font-semibold text-[12.5px] px-3.5 py-1.5 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}

                            {(st === 'rejected' || st === 'waitlisted') && bus?.status === 'full' && (
                              <button
                                type="button"
                                disabled={busyId === `reopen-${bus.id}`}
                                onClick={() => handleReopenBus(bus)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3E2] dark:bg-[#F59E0B]/15 hover:bg-[#FDE6C4] dark:hover:bg-[#F59E0B]/25 border border-[#D97706] dark:border-[#F59E0B]/60 text-[#B45309] dark:text-[#F59E0B] font-semibold text-[12px] px-3.5 py-1.5 transition cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reopen {formatBusLabel(bus)} to Open</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      {/* Full Payment Screenshot Viewer Modal */}
      {proofModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/70 dark:bg-black/80 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setProofModal(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Payment screenshot verification"
        >
          <div
            className="w-full sm:max-w-[500px] max-h-[92dvh] flex flex-col bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-bold text-[15.5px] text-[#141413] dark:text-[#F4F2EC]">
                    {proofModal.booking.name}
                  </h3>
                  <span className="font-mono-tabular text-[12.5px] text-[#6B6860] dark:text-[#9C9990]">
                    {proofModal.booking.bits_id}
                  </span>
                </div>
                <p className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                  Expected:{' '}
                  <strong className="text-[#141413] dark:text-[#F4F2EC]">
                    {formatFare(proofModal.booking.fare_paid ?? proofModal.bus?.fare)}
                  </strong>
                  {proofModal.bus && (
                    <>
                      {' '}
                      · {formatBusLabel(proofModal.bus)} ·{' '}
                      {formatDateShort(proofModal.bus.travel_date)}{' '}
                      {formatTime12h(proofModal.bus.departure_time)}
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofModal(null)}
                className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
                aria-label="Close screenshot"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-[#F6F5F0] dark:bg-[#0E0E0D] overflow-y-auto flex-1 flex flex-col items-center justify-center min-h-[260px]">
              {signedUrls[proofModal.booking.payment_proof_url] ? (
                <>
                  <img
                    src={signedUrls[proofModal.booking.payment_proof_url]}
                    alt={`Payment proof from ${proofModal.booking.name}`}
                    className="max-h-[60vh] w-auto max-w-full rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] bg-white shadow-sm object-contain"
                  />
                  <a
                    href={signedUrls[proofModal.booking.payment_proof_url]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC]"
                  >
                    <span>Open full image</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#6B6860] dark:text-[#9C9990] text-[13px]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Loading private screenshot...</span>
                </div>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3.5 border-t border-[#EFECE4] dark:border-[#2A2926] bg-white dark:bg-[#171716] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setProofModal(null)}
                className="rounded-xl px-3 py-2 text-[13px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
              >
                Close
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const liveProofBk =
                    visibleBookings.find((b) => b.id === proofModal.booking.id) ||
                    proofModal.booking
                  const proofStatus = String(liveProofBk.status || 'pending').toLowerCase()
                  const proofFlagged = resolveBookingFlag(liveProofBk, flagOverrides).flagged
                  return (
                    <>
                      {proofStatus !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busyId === liveProofBk.id}
                          onClick={() => handleRejectClick(liveProofBk)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#C93B3B] hover:bg-[#A92F2F] disabled:opacity-50 text-white font-semibold text-[12.5px] px-3.5 py-2 transition cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                      )}
                      {proofStatus !== 'waitlisted' && (
                        <button
                          type="button"
                          disabled={busyId === liveProofBk.id}
                          onClick={() => handleWaitlist(liveProofBk)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3E2] dark:bg-[#F59E0B]/15 hover:bg-[#FDE6C4] dark:hover:bg-[#F59E0B]/25 border border-[#D97706] dark:border-[#F59E0B]/60 disabled:opacity-50 text-[#B45309] dark:text-[#F59E0B] font-semibold text-[12.5px] px-3.5 py-2 transition cursor-pointer"
                        >
                          <Clock className="w-4 h-4" />
                          <span>Waitlist</span>
                        </button>
                      )}
                      {(proofStatus === 'pending' || proofFlagged) && (
                        <button
                          type="button"
                          disabled={busyId === liveProofBk.id || flagBusyId === liveProofBk.id}
                          onClick={() => {
                            const wasFlagged = proofFlagged
                            handleToggleFlag(liveProofBk)
                            if (!wasFlagged) {
                              setProofModal(null)
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full border font-semibold text-[12.5px] px-3.5 py-2 transition cursor-pointer disabled:opacity-50 ${
                            proofFlagged
                              ? 'bg-[#FFF1EB] dark:bg-[#EA580C]/20 border-[#EA580C] dark:border-[#FB923C]/70 text-[#C2410C] dark:text-[#FB923C]'
                              : 'bg-white dark:bg-[#1E1E1C] border-[#DFDDD4] dark:border-[#2A2926] text-[#5C5A52] dark:text-[#B8B5AC] hover:border-[#EA580C] dark:hover:border-[#FB923C] hover:text-[#C2410C] dark:hover:text-[#FB923C]'
                          }`}
                        >
                          <Flag className={`w-3.5 h-3.5 ${proofFlagged ? 'fill-current' : ''}`} />
                          <span>{proofFlagged ? 'Flagged' : 'Flag'}</span>
                        </button>
                      )}
                      {proofStatus !== 'verified' && (
                        <button
                          type="button"
                          disabled={busyId === liveProofBk.id}
                          onClick={() => handleApprove(liveProofBk)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] disabled:opacity-50 text-white dark:text-[#0E0E0D] font-semibold text-[12.5px] px-4 py-2 transition cursor-pointer"
                        >
                          {busyId === liveProofBk.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                          <span>Approve</span>
                        </button>
                      )}
                    </>
                  )
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject-on-Full-Bus Confirmation Modal */}
      {rejectPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 dark:bg-black/75 p-4"
          onClick={() => setRejectPrompt(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                Reject booking on a FULL bus?
              </h3>
              <p className="text-[13px] text-[#6B6860] dark:text-[#9C9990] mt-1 leading-relaxed">
                {formatBusLabel(rejectPrompt.bus)} is currently marked{' '}
                <span className="font-mono-tabular font-semibold text-[#B45309] dark:text-[#F59E0B]">
                  full
                </span>
                . Flipping it back to{' '}
                <span className="font-mono-tabular font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                  open
                </span>{' '}
                lets the freed seat be booked right away.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => executeReject(rejectPrompt.booking, true)}
                className="w-full rounded-xl bg-[#C93B3B] hover:bg-[#A92F2F] text-white font-semibold text-[13.5px] py-2.5 px-4 transition cursor-pointer"
              >
                Reject &amp; Reopen Bus (Recommended)
              </button>
              <button
                type="button"
                onClick={() => executeReject(rejectPrompt.booking, false)}
                className="w-full rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#1E1E1C] hover:bg-[#ECEAE3] dark:hover:bg-[#262523] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[13.5px] py-2.5 px-4 transition cursor-pointer"
              >
                Reject Only (Keep Bus Full)
              </button>
              <button
                type="button"
                onClick={() => setRejectPrompt(null)}
                className="w-full text-[13px] font-medium text-[#6B6860] dark:text-[#9C9990] py-1.5 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Rejected / Waitlisted Booking Confirmation Dialog */}
      {deleteTarget?.booking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/55 dark:bg-black/75 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!deleting) setDeleteTarget(null)
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-booking-dialog-title"
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 text-[#C93B3B] dark:text-[#FCA5A5] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="delete-booking-dialog-title"
                  className="text-[16px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-snug"
                >
                  Permanently delete {deleteTarget.booking.name || 'this student'}&apos;s booking
                  request?
                </h3>
                <p className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-1">
                  {deleteTarget.booking.bits_id || '—'} ·{' '}
                  {String(deleteTarget.booking.status || '').toUpperCase()}
                  {deleteTarget.bus ? ` · ${formatBusLabel(deleteTarget.bus)}` : ''}
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/45 px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C] dark:text-[#FCA5A5] leading-relaxed">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#1E1E1C] hover:bg-[#ECEAE3] dark:hover:bg-[#262523] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[13px] px-4 py-2 transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                id="confirm-delete-booking-btn"
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteBooking}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C93B3B] hover:bg-[#A92F2F] text-white font-semibold text-[13px] px-4 py-2 transition cursor-pointer disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Request</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual / Offline Booking Modal */}
      {manualOpen && (
        <ManualBookingModal
          buses={buses}
          routes={routes}
          bookings={bookings}
          verifier={activeVerifier}
          onClose={() => setManualOpen(false)}
          onSaved={async () => {
            setManualOpen(false)
            onToast('Manual booking added')
            await onReload()
          }}
        />
      )}
    </div>
  )
}

function ManualBookingModal({ buses, routes, bookings, verifier, onClose, onSaved }) {
  const routeMap = useMemo(() => {
    const m = {}
    for (const r of routes) m[r.id] = r
    return m
  }, [routes])

  const [busId, setBusId] = useState(buses[0]?.id || '')
  const selectedBus = buses.find((b) => b.id === busId) || buses[0]
  const selectedRouteMeta = normalizeRouteDisplay(
    routeMap[selectedBus?.route_id],
    selectedBus?.route_id
  )
  const stops = selectedRouteMeta.stops

  const [name, setName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [bitsId, setBitsId] = useState('')
  const [phone, setPhone] = useState('')
  const [dropStop, setDropStop] = useState(stops[0] || '')
  const [luggage, setLuggage] = useState('1 Suitcase')
  const [flightOrTrain, setFlightOrTrain] = useState('')
  const [utr, setUtr] = useState(
    () => `CASH-${Math.floor(100000 + Math.random() * 900000)}`
  )
  const [farePaid, setFarePaid] = useState(selectedBus?.fare ?? 410)
  const [status, setStatus] = useState('verified')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const handleBusChange = (nextId) => {
    setBusId(nextId)
    const nextBus = buses.find((b) => b.id === nextId)
    if (nextBus) {
      setFarePaid(nextBus.fare)
      const nextStops = normalizeRouteDisplay(routeMap[nextBus.route_id], nextBus.route_id).stops
      if (nextStops.length > 0) setDropStop(nextStops[0])
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!busId || !name.trim() || !bitsId.trim() || phone.replace(/\D/g, '').length !== 10) {
      setError('Please fill Bus, Name, BITS ID, and a 10-digit phone number.')
      return
    }
    setError('')
    setSaving(true)
    try {
      const busBookings = bookings.filter((b) => {
        const st = String(b.status || '').toLowerCase()
        return b.bus_id === busId && st !== 'rejected' && st !== 'cancelled' && st !== 'waitlisted'
      })
      const usedSeats = new Set(busBookings.map((b) => Number(b.seat_number)))
      let nextSeat = 1
      while (usedSeats.has(nextSeat)) nextSeat += 1

      const { error: insertErr } = await supabase.from('shuttle_bookings').insert({
        bus_id: busId,
        name: name.trim(),
        student_email:
          studentEmail.trim().toLowerCase() ||
          `${bitsId.trim().toLowerCase()}@hyderabad.bits-pilani.ac.in`,
        bits_id: bitsId.trim().toUpperCase(),
        phone: phone.replace(/\D/g, ''),
        drop_stop: dropStop || stops[0] || 'Destination',
        luggage,
        flight_or_train: flightOrTrain.trim() || null,
        utr: utr.trim() || 'CASH',
        fare_paid: Number(farePaid || selectedBus?.fare || 0),
        seat_number: nextSeat,
        pass_code: generatePassCode(),
        status,
        payment_method: paymentMethod,
        payment_proof_url: null,
        verified_by_name: status === 'verified' ? verifier?.name || null : null,
        verified_by_avatar: status === 'verified' ? verifier?.avatar || null : null,
        boarded: false,
        is_manual: true,
      })

      if (insertErr) throw insertErr

      if (selectedBus && busBookings.length + 1 >= Number(selectedBus.capacity || 0)) {
        await supabase.from('shuttle_buses').update({ status: 'full' }).eq('id', busId)
      }

      await onSaved()
    } catch (err) {
      setError(err?.message || 'Failed to add manual booking.')
    } finally {
      setSaving(false)
    }
  }

  const inputCls =
    'w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] text-[#141413] dark:text-[#F4F2EC] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 dark:bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[460px] max-h-[90dvh] flex flex-col bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-center justify-between">
          <div>
            <h3 className="text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC]">
              Add Manual / Offline Booking
            </h3>
            <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990]">
              For cash or direct organizer payments
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-3.5 overflow-y-auto flex-1">
          {error && (
            <div className="rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 px-3 py-2 text-[12.5px] text-[#B91C1C] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
              Bus Slot
            </label>
            <select value={busId} onChange={(e) => handleBusChange(e.target.value)} className={inputCls}>
              {buses.map((b) => {
                const rm = normalizeRouteDisplay(routeMap[b.route_id], b.route_id)
                return (
                  <option key={b.id} value={b.id}>
                    {formatBusLabel(b)} · {formatDateShort(b.travel_date)} ·{' '}
                    {formatTime12h(b.departure_time)} · {b.boarding_point || 'BITS Main Gate'} →{' '}
                    {rm.name}
                  </option>
                )
              })}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                Student Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rohan Verma"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                BITS ID *
              </label>
              <input
                type="text"
                required
                value={bitsId}
                onChange={(e) => setBitsId(e.target.value.toUpperCase())}
                placeholder="2024A7PS0123H"
                className={`${inputCls} font-mono-tabular text-[13px] uppercase`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                WhatsApp (10 digits) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="9876543210"
                className={`${inputCls} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                BITS Email (for Pass)
              </label>
              <input
                type="email"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="f20240123@hyderabad.bits-pilani.ac.in"
                className={`${inputCls} text-[12.5px]`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                Drop Stop
              </label>
              <select value={dropStop} onChange={(e) => setDropStop(e.target.value)} className={inputCls}>
                {stops.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                Luggage
              </label>
              <select value={luggage} onChange={(e) => setLuggage(e.target.value)} className={inputCls}>
                {LUGGAGE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                Fare (₹)
              </label>
              <input
                type="number"
                value={farePaid}
                onChange={(e) => setFarePaid(e.target.value)}
                className={`${inputCls} font-mono-tabular`}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className={inputCls}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="netbanking">Net Banking</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                Status
              </label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
                <option value="verified">verified</option>
                <option value="pending">pending</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
                Flight/Train
              </label>
              <input
                type="text"
                value={flightOrTrain}
                onChange={(e) => setFlightOrTrain(e.target.value)}
                placeholder="Optional"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1">
              Payment Reference / Cash Note
            </label>
            <input
              type="text"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              className={`${inputCls} font-mono-tabular text-[13px]`}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-[13.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] font-semibold text-[13.5px] px-5 py-2 transition cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Booking</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
