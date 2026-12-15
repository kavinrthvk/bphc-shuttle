import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Mail,
  MailCheck,
  MessageCircle,
  Phone,
  Save,
  Search,
  Send,
  X,
  ZoomIn,
} from 'lucide-react'
import { createPaymentProofSignedUrl, supabase } from '../../lib/supabase'
import {
  bookingNeedsRefund,
  copyToClipboard,
  formatBusLabel,
  formatDateShort,
  formatFare,
  formatShortTimestamp,
  formatTime12h,
  getPaymentMethodKey,
  getRoutePillMeta,
  normalizeRouteDisplay,
} from '../../lib/format'

function getTenDigitPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '')
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10)
  }
  return digits.slice(-10)
}

function getPaymentMethodBadge(rawMethod) {
  const key = getPaymentMethodKey(rawMethod)
  if (key === 'cash') {
    return {
      key: 'cash',
      label: 'CASH',
      className:
        'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
    }
  }
  if (key === 'netbanking') {
    return {
      key: 'netbanking',
      label: 'NET BANKING',
      className:
        'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40',
    }
  }
  return {
    key: 'upi',
    label: 'UPI',
    className:
      'bg-[#F6F5F0] dark:bg-[#22211F] text-[#4A4842] dark:text-[#D6D3C9] border-[#DFDDD4] dark:border-[#33322E]',
  }
}

function getBookingStatusBadge(rawStatus) {
  const st = String(rawStatus || 'pending').trim().toLowerCase()
  if (st === 'verified' || st === 'confirmed') {
    return {
      key: 'confirmed',
      label: 'CONFIRMED',
      className:
        'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40',
    }
  }
  if (st === 'rejected' || st === 'cancelled') {
    return {
      key: 'rejected',
      label: st.toUpperCase(),
      className:
        'bg-[#FDECEC] dark:bg-[#C93B3B]/15 text-[#B91C1C] dark:text-[#FCA5A5] border-[#F2C2C2] dark:border-[#C93B3B]/45',
    }
  }
  if (st === 'waitlisted') {
    return {
      key: 'waitlisted',
      label: 'WAITLISTED',
      className:
        'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
    }
  }
  return {
    key: 'pending',
    label: 'PENDING',
    className:
      'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
  }
}

function mergeBookingState(bk, localOverrides) {
  const ov = localOverrides[bk.id]
  if (!ov) return bk
  return { ...bk, ...ov }
}

function getBookingFare(bk, bus) {
  return Number(bk?.fare_paid ?? bus?.fare ?? 0)
}

export default function RefundsTab({
  bookings = [],
  buses = [],
  routes = [],
  onReload,
  onToast,
}) {
  const [search, setSearch] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('all') // all | upi | netbanking | cash
  const [refundFilter, setRefundFilter] = useState('all') // all | pending | sent
  const [statusFilter, setStatusFilter] = useState('all') // all | confirmed | pending | rejected | waitlisted

  // Local optimistic overrides so checklist toggles, notes, and sent mail badges respond instantly
  const [localOverrides, setLocalOverrides] = useState({})
  const [noteDrafts, setNoteDrafts] = useState({})
  const [togglingId, setTogglingId] = useState('')
  const [savingNoteId, setSavingNoteId] = useState('')
  const [sendingEmailId, setSendingEmailId] = useState('')

  // Bulk "Send to All Refunded (Unsent)" confirmation modal + progress state
  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [bulkProgress, setBulkProgress] = useState(null) // null | { current, total, sent, failed }

  // Signed URL cache for private `payment-proofs` screenshots
  const [signedUrls, setSignedUrls] = useState({})
  const requestedPathsRef = useRef(new Set())
  const [lightboxBookingId, setLightboxBookingId] = useState('')

  const busMap = useMemo(() => {
    const map = {}
    for (const b of buses) map[b.id] = b
    return map
  }, [buses])

  const routeMap = useMemo(() => {
    const map = {}
    for (const r of routes) map[r.id] = r
    return map
  }, [routes])

  // Merge server bookings with optimistic local updates
  const mergedBookings = useMemo(
    () => bookings.map((bk) => mergeBookingState(bk, localOverrides)),
    [bookings, localOverrides]
  )

  // Generate signed URLs for all bookings that have a real private payment screenshot path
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

  // Top Summary Bar metrics & filter badge counts
  const metrics = useMemo(() => {
    let needRefundCount = 0
    let sentCount = 0
    let pendingCount = 0
    let remainingAmount = 0
    let sentAmount = 0
    let totalRefundAmount = 0

    const byPayment = { all: mergedBookings.length, upi: 0, netbanking: 0, cash: 0 }
    const byStatus = {
      all: mergedBookings.length,
      confirmed: 0,
      pending: 0,
      rejected: 0,
      waitlisted: 0,
    }

    for (const bk of mergedBookings) {
      const bus = busMap[bk.bus_id]
      const amount = getBookingFare(bk, bus)
      const methodKey = getPaymentMethodKey(bk.payment_method)
      const st = String(bk.status || 'pending').trim().toLowerCase()
      const isSent = bk.refund_sent === true
      const needs = bookingNeedsRefund(bk)

      byPayment[methodKey] = (byPayment[methodKey] || 0) + 1
      if (st === 'verified' || st === 'confirmed') byStatus.confirmed += 1
      else if (st === 'rejected' || st === 'cancelled') byStatus.rejected += 1
      else if (st === 'waitlisted') byStatus.waitlisted += 1
      else byStatus.pending += 1

      if (needs) {
        needRefundCount += 1
        totalRefundAmount += amount
        if (isSent) {
          sentCount += 1
          sentAmount += amount
        } else {
          pendingCount += 1
          remainingAmount += amount
        }
      }
    }

    return {
      needRefundCount,
      sentCount,
      pendingCount,
      remainingAmount,
      sentAmount,
      totalRefundAmount,
      byPayment,
      byStatus,
    }
  }, [mergedBookings, busMap])

  // Eligible recipients for bulk "Send to All Refunded (Unsent)"
  const unsentRefundedBookings = useMemo(() => {
    return mergedBookings.filter(
      (bk) =>
        bk.refund_sent === true &&
        !bk.refund_email_sent_at &&
        Boolean(String(bk.student_email || '').trim())
    )
  }, [mergedBookings])

  const unsentRefundedTotalAmount = useMemo(
    () =>
      unsentRefundedBookings.reduce(
        (sum, bk) => sum + getBookingFare(bk, busMap[bk.bus_id]),
        0
      ),
    [unsentRefundedBookings, busMap]
  )

  // Filtered and operationally prioritized list
  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase()

    const list = mergedBookings.filter((bk) => {
      const methodKey = getPaymentMethodKey(bk.payment_method)
      if (paymentFilter !== 'all' && methodKey !== paymentFilter) return false

      const isSent = bk.refund_sent === true
      const needs = bookingNeedsRefund(bk)
      if (refundFilter === 'sent' && !isSent) return false
      if (refundFilter === 'pending' && (!needs || isSent)) return false

      const st = String(bk.status || 'pending').trim().toLowerCase()
      if (statusFilter !== 'all') {
        if (statusFilter === 'confirmed') {
          if (st !== 'verified' && st !== 'confirmed') return false
        } else if (statusFilter === 'rejected') {
          if (st !== 'rejected' && st !== 'cancelled') return false
        } else if (st !== statusFilter) {
          return false
        }
      }

      if (!q) return true
      const bus = busMap[bk.bus_id]
      const busLabel = bus ? formatBusLabel(bus).toLowerCase() : ''
      const routeName = bus
        ? normalizeRouteDisplay(routeMap[bus.route_id], bus.route_id).name.toLowerCase()
        : ''
      return (
        String(bk.name || '').toLowerCase().includes(q) ||
        String(bk.phone || '').toLowerCase().includes(q) ||
        String(bk.student_email || '').toLowerCase().includes(q) ||
        String(bk.bits_id || '').toLowerCase().includes(q) ||
        busLabel.includes(q) ||
        routeName.includes(q) ||
        String(bk.refund_note || '').toLowerCase().includes(q) ||
        String(bk.utr || '').toLowerCase().includes(q)
      )
    })

    // Sort: pending refunds first -> refunded (email unsent) -> refunded (email sent) -> unpaid cash/rejected
    const getPriority = (bk) => {
      const needs = bookingNeedsRefund(bk)
      const isSent = bk.refund_sent === true
      const mailSent = Boolean(bk.refund_email_sent_at)
      if (needs && !isSent) return 0
      if (isSent && !mailSent) return 1
      if (isSent && mailSent) return 2
      return 3
    }

    return [...list].sort((a, b) => {
      const pDiff = getPriority(a) - getPriority(b)
      if (pDiff !== 0) return pDiff
      return String(b.created_at || '').localeCompare(String(a.created_at || ''))
    })
  }, [
    mergedBookings,
    paymentFilter,
    refundFilter,
    statusFilter,
    search,
    busMap,
    routeMap,
  ])

  const lightboxBooking = useMemo(
    () => mergedBookings.find((b) => b.id === lightboxBookingId) || null,
    [mergedBookings, lightboxBookingId]
  )
  const lightboxBus = lightboxBooking ? busMap[lightboxBooking.bus_id] || null : null
  const lightboxRoute = lightboxBus
    ? normalizeRouteDisplay(routeMap[lightboxBus.route_id], lightboxBus.route_id)
    : null

  const handleToggleRefundSent = async (bk) => {
    if (togglingId) return
    const nextSent = !(bk.refund_sent === true)
    const nextRefundedAt = nextSent ? new Date().toISOString() : null
    const prevOverride = localOverrides[bk.id]

    setTogglingId(bk.id)
    setLocalOverrides((prev) => ({
      ...prev,
      [bk.id]: {
        ...(prev[bk.id] || {}),
        refund_sent: nextSent,
        refunded_at: nextRefundedAt,
      },
    }))

    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({
          refund_sent: nextSent,
          refunded_at: nextRefundedAt,
        })
        .eq('id', bk.id)
      if (error) throw error

      onToast(
        nextSent
          ? `Marked refund sent for ${bk.name || 'student'}`
          : `Unmarked refund for ${bk.name || 'student'}`
      )
      await onReload()
      setLocalOverrides((prev) => {
        const next = { ...prev }
        delete next[bk.id]
        return next
      })
    } catch (err) {
      setLocalOverrides((prev) => {
        const next = { ...prev }
        if (prevOverride) next[bk.id] = prevOverride
        else delete next[bk.id]
        return next
      })
      onToast(err?.message || 'Could not update refund status', 'error')
    } finally {
      setTogglingId('')
    }
  }

  const handleSaveRefundNote = async (bk) => {
    if (savingNoteId) return
    const rawDraft =
      noteDrafts[bk.id] !== undefined ? noteDrafts[bk.id] : bk.refund_note || ''
    const cleanNote = String(rawDraft).trim()
    const currentSaved = String(bk.refund_note || '').trim()
    if (cleanNote === currentSaved) return

    const prevOverride = localOverrides[bk.id]
    setSavingNoteId(bk.id)
    setLocalOverrides((prev) => ({
      ...prev,
      [bk.id]: {
        ...(prev[bk.id] || {}),
        refund_note: cleanNote || null,
      },
    }))

    try {
      const { error } = await supabase
        .from('shuttle_bookings')
        .update({
          refund_note: cleanNote || null,
        })
        .eq('id', bk.id)
      if (error) throw error

      setNoteDrafts((prev) => {
        const next = { ...prev }
        delete next[bk.id]
        return next
      })
      onToast(cleanNote ? `Saved refund note for ${bk.name}` : `Cleared refund note for ${bk.name}`)
      await onReload()
      setLocalOverrides((prev) => {
        const next = { ...prev }
        delete next[bk.id]
        return next
      })
    } catch (err) {
      setLocalOverrides((prev) => {
        const next = { ...prev }
        if (prevOverride) next[bk.id] = prevOverride
        else delete next[bk.id]
        return next
      })
      onToast(err?.message || 'Could not save refund note', 'error')
    } finally {
      setSavingNoteId('')
    }
  }

  const sendRefundEmailRequest = async (bk, accessToken) => {
    const res = await fetch('/api/send-status-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        bookingId: bk.id,
        status: 'refund_notice',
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

    if (!res.ok || !(json?.ok || json?.sent)) {
      const reason =
        json?.error ||
        json?.reason ||
        (rawText.trim().startsWith('<')
          ? `HTTP ${res.status} (API route returned HTML instead of JSON)`
          : `HTTP ${res.status}`)
      throw new Error(reason)
    }

    const sentAt = json?.refundEmailSentAt || new Date().toISOString()
    setLocalOverrides((prev) => ({
      ...prev,
      [bk.id]: {
        ...(prev[bk.id] || {}),
        refund_email_sent_at: sentAt,
      },
    }))
    return sentAt
  }

  const handleSendSingleRefundEmail = async (bk) => {
    if (sendingEmailId || bulkProgress) return
    if (!bk.student_email?.trim()) {
      onToast('No student email on this booking', 'error')
      return
    }
    setSendingEmailId(bk.id)
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.access_token) {
        throw new Error('Missing active admin session token')
      }

      await sendRefundEmailRequest(bk, session.access_token)
      onToast(`Refund email sent to ${bk.student_email}`)
      await onReload()
      setLocalOverrides((prev) => {
        const next = { ...prev }
        delete next[bk.id]
        return next
      })
    } catch (err) {
      onToast(`Refund email failed: ${err?.message || 'unknown error'}`, 'error')
    } finally {
      setSendingEmailId('')
    }
  }

  const handleBulkSendRefundEmails = async () => {
    if (bulkProgress || unsentRefundedBookings.length === 0) return
    const targets = [...unsentRefundedBookings]
    setBulkProgress({ current: 0, total: targets.length, sent: 0, failed: 0 })

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.access_token) {
        onToast('Bulk send failed: missing active admin session', 'error')
        setBulkProgress(null)
        return
      }

      let sent = 0
      let failed = 0
      let lastError = ''

      for (let i = 0; i < targets.length; i += 1) {
        const bk = targets[i]
        setBulkProgress({ current: i + 1, total: targets.length, sent, failed })
        try {
          await sendRefundEmailRequest(bk, session.access_token)
          sent += 1
        } catch (err) {
          failed += 1
          lastError = err?.message || 'error'
        }
        setBulkProgress({ current: i + 1, total: targets.length, sent, failed })
      }

      setBulkModalOpen(false)
      await onReload()
      setLocalOverrides({})

      if (failed === 0) {
        onToast(`Sent ${sent} refund confirmation email${sent === 1 ? '' : 's'}`)
      } else if (sent === 0) {
        onToast(`Failed to send refund emails: ${lastError}`, 'error')
      } else {
        onToast(`Sent ${sent} refund emails (${failed} failed: ${lastError})`, 'error')
      }
    } finally {
      setBulkProgress(null)
    }
  }

  const handleOpenLightbox = async (bk) => {
    setLightboxBookingId(bk.id)
    const path = bk.payment_proof_url
    if (path && path !== 'CASH_ON_CAMPUS' && !signedUrls[path]) {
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

  return (
    <div className="space-y-4">
      {/* 1. Top Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#78756C] dark:text-[#9C9990]">
            Need Refund
          </p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-tight mt-1">
            {metrics.needRefundCount}
          </p>
          <p className="text-[11px] text-[#78756C] dark:text-[#9C9990] mt-0.5">
            Excl. unpaid cash &amp; rejected
          </p>
        </div>

        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#78756C] dark:text-[#9C9990]">
            Refunds Sent
          </p>
          <p className="font-mono-tabular text-[24px] font-bold text-[#0F6E4A] dark:text-[#10B981] leading-tight mt-1">
            {metrics.sentCount}
          </p>
          <p className="font-mono-tabular text-[11px] text-[#0F6E4A] dark:text-[#10B981] mt-0.5">
            {formatFare(metrics.sentAmount)} refunded
          </p>
        </div>

        <div
          className={`rounded-2xl border p-3.5 ${
            metrics.pendingCount > 0
              ? 'bg-[#FEF3E2]/65 dark:bg-[#F59E0B]/10 border-[#F5C26B] dark:border-[#F59E0B]/45'
              : 'bg-white dark:bg-[#171716] border-[#E4E2DA] dark:border-[#2A2926]'
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#92400E] dark:text-[#FBBF24]">
            Pending Refunds
          </p>
          <p
            className={`font-mono-tabular text-[24px] font-bold leading-tight mt-1 flex items-center gap-2 ${
              metrics.pendingCount > 0
                ? 'text-[#B45309] dark:text-[#F59E0B]'
                : 'text-[#141413] dark:text-[#F4F2EC]'
            }`}
          >
            <span>{metrics.pendingCount}</span>
            {metrics.pendingCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#D97706] dark:bg-[#F59E0B]" />
            )}
          </p>
          <p className="text-[11px] text-[#78756C] dark:text-[#9C9990] mt-0.5">
            {unsentRefundedBookings.length > 0
              ? `${unsentRefundedBookings.length} refunded mail unsent`
              : 'All sent refunds emailed'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#78756C] dark:text-[#9C9990]">
            Remaining to Refund
          </p>
          <p className="font-mono-tabular text-[23px] font-bold text-[#141413] dark:text-[#F4F2EC] leading-tight mt-1 truncate">
            {formatFare(metrics.remainingAmount)}
          </p>
          <p className="font-mono-tabular text-[11px] text-[#78756C] dark:text-[#9C9990] mt-0.5">
            of {formatFare(metrics.totalRefundAmount)} total
          </p>
        </div>
      </div>

      {/* 2. Search, Classification Filters & Bulk Email Toolbar */}
      <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A877E] dark:text-[#7E7B73] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="refunds-search-input"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name, phone, email, bus label, BITS ID, or refund note..."
              className="w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] pl-9 pr-3 py-2 text-[13.5px] text-[#141413] dark:text-[#F4F2EC] focus:outline-none focus:bg-white dark:focus:bg-[#141413] focus:border-[#141413] dark:focus:border-[#F4F2EC]"
            />
          </div>

          <button
            id="btn-bulk-send-refund-emails"
            type="button"
            disabled={unsentRefundedBookings.length === 0 || Boolean(bulkProgress)}
            onClick={() => setBulkModalOpen(true)}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] disabled:opacity-45 text-white dark:text-[#0E0E0D] font-semibold text-[12.5px] px-4 py-2 transition cursor-pointer"
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span>
              Send to All Refunded (Unsent
              {unsentRefundedBookings.length > 0 ? `: ${unsentRefundedBookings.length}` : ''})
            </span>
          </button>
        </div>

        {/* Filter Rows */}
        <div className="space-y-2 pt-0.5">
          {/* Payment Method Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#78756C] dark:text-[#9C9990] mr-1 w-[74px] shrink-0">
              Payment
            </span>
            {[
              { id: 'all', label: `All (${metrics.byPayment.all})` },
              { id: 'upi', label: `UPI (${metrics.byPayment.upi})` },
              { id: 'netbanking', label: `Net Banking (${metrics.byPayment.netbanking})` },
              { id: 'cash', label: `Cash (${metrics.byPayment.cash})` },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaymentFilter(opt.id)}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold transition cursor-pointer ${
                  paymentFilter === opt.id
                    ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                    : 'bg-[#F6F5F0] dark:bg-[#1E1E1C] text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#ECEAE3] dark:hover:bg-[#262523]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Refund Status Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#78756C] dark:text-[#9C9990] mr-1 w-[74px] shrink-0">
              Refund
            </span>
            {[
              { id: 'all', label: `All (${mergedBookings.length})` },
              { id: 'pending', label: `Pending Refund (${metrics.pendingCount})` },
              { id: 'sent', label: `Refund Sent (${metrics.sentCount})` },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRefundFilter(opt.id)}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold transition cursor-pointer ${
                  refundFilter === opt.id
                    ? opt.id === 'sent'
                      ? 'bg-[#0F6E4A] dark:bg-[#10B981] text-white dark:text-[#0E0E0D]'
                      : opt.id === 'pending'
                        ? 'bg-[#D97706] dark:bg-[#F59E0B] text-white dark:text-[#0E0E0D]'
                        : 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                    : 'bg-[#F6F5F0] dark:bg-[#1E1E1C] text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#ECEAE3] dark:hover:bg-[#262523]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Booking Status Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#78756C] dark:text-[#9C9990] mr-1 w-[74px] shrink-0">
              Booking
            </span>
            {[
              { id: 'all', label: `All (${metrics.byStatus.all})` },
              { id: 'confirmed', label: `Confirmed (${metrics.byStatus.confirmed})` },
              { id: 'pending', label: `Pending (${metrics.byStatus.pending})` },
              { id: 'rejected', label: `Rejected (${metrics.byStatus.rejected})` },
              ...(metrics.byStatus.waitlisted > 0
                ? [{ id: 'waitlisted', label: `Waitlisted (${metrics.byStatus.waitlisted})` }]
                : []),
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-full px-3 py-1 text-[12px] font-semibold transition cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413]'
                    : 'bg-[#F6F5F0] dark:bg-[#1E1E1C] text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#ECEAE3] dark:hover:bg-[#262523]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-[15.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
          Refund Checklist &amp; Payment Verification
        </h2>
        <span className="font-mono-tabular text-[12px] text-[#78756C] dark:text-[#9C9990]">
          {filteredBookings.length} of {mergedBookings.length} shown
        </span>
      </div>

      {/* 3. Checklist Row / Card List with Side-by-Side Payment Screenshots */}
      {filteredBookings.length === 0 ? (
        <div className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] p-8 text-center text-[13.5px] text-[#6B6860] dark:text-[#9C9990]">
          No bookings match the selected refund filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((bk) => {
            const bus = busMap[bk.bus_id] || null
            const routeMeta = bus ? normalizeRouteDisplay(routeMap[bus.route_id], bus.route_id) : null
            const routePill = bus ? getRoutePillMeta(routeMap[bus.route_id], bus.route_id) : null
            const busLabel = bus ? formatBusLabel(bus) : 'Unassigned Bus'
            const fareAmount = getBookingFare(bk, bus)
            const fareDisplay = formatFare(fareAmount)

            const methodBadge = getPaymentMethodBadge(bk.payment_method)
            const statusBadge = getBookingStatusBadge(bk.status)
            const isCash = methodBadge.key === 'cash'
            const isRefundSent = bk.refund_sent === true
            const needsRefund = bookingNeedsRefund(bk)
            const isUnpaidCash = isCash && !needsRefund

            const proofPath = bk.payment_proof_url
            const hasScreenshot = Boolean(proofPath && proofPath !== 'CASH_ON_CAMPUS' && !isCash)
            const proofSignedUrl = hasScreenshot ? signedUrls[proofPath] : ''

            const noteValue =
              noteDrafts[bk.id] !== undefined ? noteDrafts[bk.id] : bk.refund_note || ''
            const noteDirty =
              String(noteValue).trim() !== String(bk.refund_note || '').trim()

            const mailSentAt = bk.refund_email_sent_at
            const tenDigitPhone = getTenDigitPhone(bk.phone)
            const isToggling = togglingId === bk.id
            const isSavingNote = savingNoteId === bk.id
            const isSendingMail = sendingEmailId === bk.id

            return (
              <article
                key={bk.id}
                className={`bg-white dark:bg-[#171716] rounded-2xl border overflow-hidden transition ${
                  isRefundSent
                    ? 'border-[#B8DFCD] dark:border-[#10B981]/35'
                    : isUnpaidCash
                      ? 'border-[#E4E2DA] dark:border-[#2A2926] opacity-80'
                      : 'border-[#E4E2DA] dark:border-[#2A2926]'
                }`}
              >
                <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5">
                  {/* Left: Side-by-Side Payment Screenshot Thumbnail */}
                  <div className="sm:w-36 shrink-0">
                    {isCash ? (
                      <div className="h-24 sm:h-full min-h-[96px] rounded-xl border border-dashed border-[#DFDDD4] dark:border-[#2E2D2A] bg-[#FAF9F5] dark:bg-[#121211] flex flex-col items-center justify-center gap-1.5 px-2.5 text-center">
                        <Banknote className="w-5 h-5 text-[#B45309] dark:text-[#F59E0B]" />
                        <span className="text-[11px] font-semibold text-[#6B6860] dark:text-[#9C9990] leading-tight">
                          No screenshot (Cash)
                        </span>
                      </div>
                    ) : hasScreenshot ? (
                      <button
                        type="button"
                        onClick={() => handleOpenLightbox(bk)}
                        className="group relative w-full h-36 sm:h-full min-h-[124px] rounded-xl overflow-hidden border border-[#E4E2DA] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#0E0E0D] block cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0F6E4A]/40"
                        aria-label={`Zoom payment screenshot for ${bk.name}`}
                      >
                        {proofSignedUrl ? (
                          <img
                            src={proofSignedUrl}
                            alt={`Payment screenshot for ${bk.name}`}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-200"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#78756C] dark:text-[#9C9990]">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span className="text-[11px] font-medium">Loading proof...</span>
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-2 py-1.5 flex items-center justify-center gap-1 text-[11px] font-semibold text-white">
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Zoom Proof</span>
                        </div>
                      </button>
                    ) : (
                      <div className="h-24 sm:h-full min-h-[96px] rounded-xl border border-dashed border-[#DFDDD4] dark:border-[#2E2D2A] bg-[#FAF9F5] dark:bg-[#121211] flex flex-col items-center justify-center gap-1.5 px-2.5 text-center">
                        <ImageIcon className="w-5 h-5 text-[#8A877E] dark:text-[#6E6B64]" />
                        <span className="text-[11px] font-medium text-[#78756C] dark:text-[#9C9990] leading-tight">
                          No screenshot uploaded
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Right: Student Info, Trip Summary, Refund Checklist & Email Controls */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    {/* Top Info Row */}
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC]">
                              {bk.name || 'Unnamed Student'}
                            </h3>
                            {bk.bits_id && (
                              <span className="font-mono-tabular text-[12px] font-medium text-[#6B6860] dark:text-[#9C9990]">
                                {bk.bits_id}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase border ${methodBadge.className}`}
                            >
                              {methodBadge.label}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase border ${statusBadge.className}`}
                            >
                              {statusBadge.label}
                            </span>
                            {isUnpaidCash && (
                              <span className="rounded-full px-2 py-0.5 font-mono-tabular text-[10px] font-semibold bg-[#F6F5F0] dark:bg-[#22211F] border border-[#DFDDD4] dark:border-[#33322E] text-[#78756C] dark:text-[#9C9990]">
                                Cash Unpaid — No Refund Needed
                              </span>
                            )}
                          </div>

                          {/* Email & Clickable Phone */}
                          <div className="mt-1 flex items-center gap-2.5 flex-wrap text-[12.5px] text-[#5C5A52] dark:text-[#B8B5AC]">
                            {bk.student_email ? (
                              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                                <span className="truncate">{bk.student_email}</span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await copyToClipboard(bk.student_email)
                                    onToast('Email copied')
                                  }}
                                  className="text-[#8A877E] dark:text-[#7E7B73] hover:text-[#141413] dark:hover:text-[#F4F2EC] cursor-pointer shrink-0"
                                  aria-label="Copy email"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </span>
                            ) : (
                              <span className="text-[#8A877E] dark:text-[#7E7B73]">No email</span>
                            )}

                            {bk.phone && (
                              <>
                                <span className="text-[#CBC8BC] dark:text-[#3D3C38]">·</span>
                                <a
                                  href={`tel:${bk.phone}`}
                                  className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-[#0F6E4A] dark:text-[#10B981] hover:underline"
                                >
                                  <Phone className="w-3 h-3 shrink-0" />
                                  <span>{bk.phone}</span>
                                </a>
                                {tenDigitPhone.length === 10 && (
                                  <a
                                    href={`https://wa.me/91${tenDigitPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:text-[#0F6E4A] dark:hover:text-[#10B981]"
                                    title="Open WhatsApp chat"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>WA</span>
                                  </a>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {/* Fare */}
                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono-tabular text-[19px] font-bold leading-none ${
                              isRefundSent
                                ? 'text-[#0F6E4A] dark:text-[#10B981]'
                                : 'text-[#141413] dark:text-[#F4F2EC]'
                            }`}
                          >
                            {fareDisplay}
                          </div>
                          {isRefundSent && (
                            <div className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wide text-[#0F6E4A] dark:text-[#10B981] mt-1">
                              Refunded
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bus Label + Route + Date + UTR ref */}
                      <div className="flex items-center gap-1.5 flex-wrap font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990]">
                        <span className="font-bold text-[#141413] dark:text-[#F4F2EC]">
                          {busLabel}
                        </span>
                        {routePill && (
                          <span
                            className={`rounded-full border px-1.5 py-0.2 text-[9.5px] font-bold uppercase ${routePill.className}`}
                          >
                            {routePill.label}
                          </span>
                        )}
                        {routeMeta && <span>· {routeMeta.name}</span>}
                        {bus?.travel_date && (
                          <span>
                            · {formatDateShort(bus.travel_date)}{' '}
                            {bus.departure_time ? formatTime12h(bus.departure_time) : ''}
                          </span>
                        )}
                        {bk.utr?.trim() && (
                          <span className="inline-flex items-center gap-1 text-[#4A4842] dark:text-[#B8B5AC]">
                            · Ref: <strong>{bk.utr.trim()}</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Controls: 1-Tap Refund Sent Toggle + Inline refund_note + Send Refund Email */}
                    <div className="pt-2.5 border-t border-[#EFECE4] dark:border-[#232220] flex flex-col lg:flex-row lg:items-center gap-2.5">
                      {/* 1-Tap Refund Sent Checkbox / Toggle */}
                      <button
                        id={`refund-toggle-${bk.id}`}
                        type="button"
                        role="checkbox"
                        aria-checked={isRefundSent}
                        disabled={isToggling}
                        onClick={() => handleToggleRefundSent(bk)}
                        className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-[12.5px] font-bold transition cursor-pointer disabled:opacity-60 ${
                          isRefundSent
                            ? 'bg-[#E8F5EE] dark:bg-[#10B981]/18 border-[#0F6E4A] dark:border-[#10B981] text-[#0F6E4A] dark:text-[#10B981]'
                            : 'bg-[#FAF9F5] dark:bg-[#1E1E1C] border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#0F6E4A] dark:hover:border-[#10B981] text-[#141413] dark:text-[#F4F2EC]'
                        }`}
                      >
                        <span
                          className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center transition ${
                            isRefundSent
                              ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981] text-white dark:text-[#0E0E0D]'
                              : 'bg-white dark:bg-[#141413] border-[#CBC8BC] dark:border-[#3D3C38]'
                          }`}
                        >
                          {isToggling ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : isRefundSent ? (
                            <Check className="w-3 h-3 stroke-[3]" />
                          ) : null}
                        </span>
                        <span className="flex flex-col items-start leading-tight">
                          <span>{isRefundSent ? 'Refund Sent' : 'Mark Refund Sent'}</span>
                          {isRefundSent && bk.refunded_at && (
                            <span className="font-mono-tabular text-[10px] font-medium opacity-80">
                              {formatShortTimestamp(bk.refunded_at)}
                            </span>
                          )}
                        </span>
                      </button>

                      {/* Inline refund_note Input */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault()
                          handleSaveRefundNote(bk)
                        }}
                        className="flex-1 flex items-center gap-1.5 min-w-0"
                      >
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [bk.id]: e.target.value }))
                          }
                          onBlur={() => {
                            if (noteDirty) handleSaveRefundNote(bk)
                          }}
                          placeholder="Refund note (e.g. UTR last 4 / Paid by Kavin)"
                          aria-label={`Refund note for ${bk.name}`}
                          className="flex-1 min-w-0 rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] focus:bg-white dark:focus:bg-[#141413] focus:border-[#141413] dark:focus:border-[#F4F2EC] px-3 py-2 text-[12.5px] font-mono-tabular text-[#141413] dark:text-[#F4F2EC] placeholder:font-sans placeholder:text-[#8A877E] dark:placeholder:text-[#7E7B73] focus:outline-none"
                        />
                        {(noteDirty || isSavingNote) && (
                          <button
                            type="submit"
                            disabled={isSavingNote}
                            className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-50 text-white dark:text-[#141413] font-semibold text-[12px] px-3 py-2 transition cursor-pointer"
                          >
                            {isSavingNote ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>Save</span>
                          </button>
                        )}
                      </form>

                      {/* Per-Row Send Refund Email / Mail Sent Badge */}
                      <div className="shrink-0 flex items-center justify-end">
                        {mailSentAt ? (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] px-3 py-2 text-[12px] font-semibold"
                            title={`Refund email sent at ${new Date(mailSentAt).toLocaleString()}`}
                          >
                            <MailCheck className="w-4 h-4 shrink-0" />
                            <span className="flex flex-col leading-tight">
                              <span>Mail Sent</span>
                              <span className="font-mono-tabular text-[10px] opacity-80">
                                {formatShortTimestamp(mailSentAt)}
                              </span>
                            </span>
                          </span>
                        ) : (
                          <button
                            id={`btn-send-refund-email-${bk.id}`}
                            type="button"
                            disabled={
                              !bk.student_email?.trim() || isSendingMail || Boolean(bulkProgress)
                            }
                            onClick={() => handleSendSingleRefundEmail(bk)}
                            className={`inline-flex items-center gap-1.5 rounded-xl font-semibold text-[12.5px] px-3.5 py-2 transition cursor-pointer disabled:opacity-45 ${
                              isRefundSent
                                ? 'bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#272725] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413]'
                                : 'border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] text-[#141413] dark:text-[#F4F2EC]'
                            }`}
                            title={
                              bk.student_email?.trim()
                                ? `Send 100% refund confirmation email to ${bk.student_email}`
                                : 'No email address on booking'
                            }
                          >
                            {isSendingMail ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Sending...</span>
                              </>
                            ) : (
                              <>
                                <Send className="w-3.5 h-3.5" />
                                <span>Send Refund Email</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* 4. Click-to-Zoom Payment Screenshot Lightbox Modal */}
      {lightboxBooking && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/75 dark:bg-black/85 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setLightboxBookingId('')}
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed payment screenshot"
        >
          <div
            className="w-full sm:max-w-[560px] max-h-[92dvh] flex flex-col bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-[15.5px] text-[#141413] dark:text-[#F4F2EC]">
                    {lightboxBooking.name}
                  </h3>
                  <span className="font-mono-tabular text-[13px] font-bold text-[#0F6E4A] dark:text-[#10B981]">
                    {formatFare(getBookingFare(lightboxBooking, lightboxBus))}
                  </span>
                </div>
                <p className="font-mono-tabular text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                  {lightboxBus ? formatBusLabel(lightboxBus) : 'Shuttle'}
                  {lightboxRoute ? ` · ${lightboxRoute.name}` : ''}
                  {lightboxBus?.travel_date ? ` · ${formatDateShort(lightboxBus.travel_date)}` : ''}
                  {lightboxBooking.phone ? ` · ${lightboxBooking.phone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxBookingId('')}
                className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
                aria-label="Close screenshot"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Screenshot Image */}
            <div className="p-4 bg-[#F6F5F0] dark:bg-[#0E0E0D] overflow-y-auto flex-1 flex flex-col items-center justify-center min-h-[280px]">
              {signedUrls[lightboxBooking.payment_proof_url] ? (
                <>
                  <img
                    src={signedUrls[lightboxBooking.payment_proof_url]}
                    alt={`Payment proof from ${lightboxBooking.name}`}
                    className="max-h-[58vh] w-auto max-w-full rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] bg-white shadow-sm object-contain"
                  />
                  <a
                    href={signedUrls[lightboxBooking.payment_proof_url]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC]"
                  >
                    <span>Open full resolution image</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </>
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#6B6860] dark:text-[#9C9990] text-[13px]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Loading private payment screenshot...</span>
                </div>
              )}
            </div>

            {/* Footer Actions right inside lightbox */}
            <div className="px-5 py-3.5 border-t border-[#EFECE4] dark:border-[#2A2926] bg-white dark:bg-[#171716] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                disabled={togglingId === lightboxBooking.id}
                onClick={() => handleToggleRefundSent(lightboxBooking)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12.5px] font-bold transition cursor-pointer disabled:opacity-60 ${
                  lightboxBooking.refund_sent
                    ? 'bg-[#E8F5EE] dark:bg-[#10B981]/18 border-[#0F6E4A] dark:border-[#10B981] text-[#0F6E4A] dark:text-[#10B981]'
                    : 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981] text-white dark:text-[#0E0E0D]'
                }`}
              >
                {togglingId === lightboxBooking.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>
                  {lightboxBooking.refund_sent ? 'Refund Sent ✓' : 'Mark Refund Sent'}
                </span>
              </button>

              <div className="flex items-center gap-2">
                {lightboxBooking.refund_email_sent_at ? (
                  <span className="inline-flex items-center gap-1 rounded-xl bg-[#E8F5EE] dark:bg-[#10B981]/15 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] px-3 py-2 text-[12px] font-semibold">
                    <MailCheck className="w-3.5 h-3.5" />
                    <span>Mail Sent</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={
                      !lightboxBooking.student_email?.trim() ||
                      sendingEmailId === lightboxBooking.id ||
                      Boolean(bulkProgress)
                    }
                    onClick={() => handleSendSingleRefundEmail(lightboxBooking)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-45 text-white dark:text-[#141413] font-semibold text-[12.5px] px-3.5 py-2 transition cursor-pointer"
                  >
                    {sendingEmailId === lightboxBooking.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Send Refund Email</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setLightboxBookingId('')}
                  className="rounded-xl px-3 py-2 text-[12.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Bulk "Send to All Refunded (Unsent)" Confirmation Modal */}
      {bulkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/60 dark:bg-black/80 backdrop-blur-[2px] p-4"
          onClick={() => {
            if (!bulkProgress) setBulkModalOpen(false)
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-refund-email-title"
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-start justify-between gap-3">
              <div>
                <h3
                  id="bulk-refund-email-title"
                  className="text-[16.5px] font-bold text-[#141413] dark:text-[#F4F2EC]"
                >
                  Send Refund Confirmation Emails?
                </h3>
                <p className="text-[12.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                  Emails all <strong>{unsentRefundedBookings.length}</strong> students marked{' '}
                  <span className="text-[#0F6E4A] dark:text-[#10B981] font-semibold">
                    Refund Sent
                  </span>{' '}
                  who have not been emailed yet (total{' '}
                  <span className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC]">
                    {formatFare(unsentRefundedTotalAmount)}
                  </span>
                  ).
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(bulkProgress)}
                onClick={() => setBulkModalOpen(false)}
                className="p-1 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] disabled:opacity-40 cursor-pointer"
                aria-label="Close confirmation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 overflow-y-auto flex-1 space-y-2">
              <div className="rounded-xl bg-[#FAF9F5] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-3 text-[12px] text-[#5C5A52] dark:text-[#B8B5AC] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  Subject: <strong>BPHC Shuttle — Important Update &amp; Your 100% Refund</strong>.
                  Previously emailed students are automatically skipped.
                </span>
              </div>

              <div className="divide-y divide-[#F1EFE8] dark:divide-[#232220] border border-[#E4E2DA] dark:border-[#2A2926] rounded-xl overflow-hidden">
                {unsentRefundedBookings.map((bk) => {
                  const bus = busMap[bk.bus_id]
                  return (
                    <div
                      key={bk.id}
                      className="px-3 py-2 bg-white dark:bg-[#171716] flex items-center justify-between gap-2 text-[12px]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#141413] dark:text-[#F4F2EC] truncate">
                          {bk.name}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#78756C] dark:text-[#9C9990] truncate">
                          {bk.student_email} · {bus ? formatBusLabel(bus) : 'Shuttle'}
                        </p>
                      </div>
                      <span className="font-mono-tabular font-bold text-[#0F6E4A] dark:text-[#10B981] shrink-0">
                        {formatFare(getBookingFare(bk, bus))}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#EFECE4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1C1C1A] flex items-center justify-between gap-2">
              {bulkProgress ? (
                <div className="flex items-center gap-2 text-[12.5px] font-mono-tabular font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    Sending {bulkProgress.current}/{bulkProgress.total} ({bulkProgress.sent} sent
                    {bulkProgress.failed > 0 ? `, ${bulkProgress.failed} failed` : ''})...
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="rounded-xl border border-[#E4E2DA] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] text-[#141413] dark:text-[#F4F2EC] font-semibold text-[13px] px-4 py-2 transition cursor-pointer"
                >
                  Cancel
                </button>
              )}

              <button
                id="confirm-bulk-refund-send"
                type="button"
                disabled={Boolean(bulkProgress) || unsentRefundedBookings.length === 0}
                onClick={handleBulkSendRefundEmails}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] disabled:opacity-50 text-white dark:text-[#0E0E0D] font-semibold text-[13px] px-4 py-2 transition cursor-pointer"
              >
                {bulkProgress ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      Confirm &amp; Send {unsentRefundedBookings.length} Email
                      {unsentRefundedBookings.length === 1 ? '' : 's'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
