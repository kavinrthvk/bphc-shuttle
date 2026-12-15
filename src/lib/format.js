export const BITS_DOMAIN = 'hyderabad.bits-pilani.ac.in'

export function isBitsEmail(email) {
  if (!email || typeof email !== 'string') return false
  return email.trim().toLowerCase().endsWith(`@${BITS_DOMAIN}`)
}

/**
 * Parse time strings such as "06:00", "06:00:00", "18:30", or "06:00 AM" into minutes from midnight.
 */
export function parseTimeToMinutes(value) {
  if (!value) return null
  const str = String(value).trim().toUpperCase()
  const ampmMatch = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/)
  if (ampmMatch) {
    let h = parseInt(ampmMatch[1], 10)
    const m = parseInt(ampmMatch[2], 10)
    const period = ampmMatch[3]
    if (period === 'PM' && h !== 12) h += 12
    if (period === 'AM' && h === 12) h = 0
    return h * 60 + m
  }
  const h24Match = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (h24Match) {
    const h = parseInt(h24Match[1], 10)
    const m = parseInt(h24Match[2], 10)
    return h * 60 + m
  }
  return null
}

/**
 * Format a time string cleanly as "06:00 AM".
 */
export function formatTime12h(value) {
  if (!value) return '--:--'
  const mins = parseTimeToMinutes(value)
  if (mins === null) return String(value).trim()
  const total = ((mins % 1440) + 1440) % 1440
  const h24 = Math.floor(total / 60)
  const m = total % 60
  const period = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`
}

/**
 * Convert a time value to HH:MM (24h) for HTML <input type="time">.
 */
export function toTimeInputValue(value) {
  const mins = parseTimeToMinutes(value)
  if (mins === null) return '06:00'
  const total = ((mins % 1440) + 1440) % 1440
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/**
 * Derive a compact duration string like "1h 30m".
 */
export function formatDuration(depTime, arrTime, explicitLabel) {
  if (explicitLabel && String(explicitLabel).trim()) {
    return String(explicitLabel).trim()
  }
  const dep = parseTimeToMinutes(depTime)
  const arr = parseTimeToMinutes(arrTime)
  if (dep === null || arr === null) return ''
  let diff = arr - dep
  if (diff <= 0) diff += 1440
  const h = Math.floor(diff / 60)
  const m = diff % 60
  if (h > 0 && m > 0) return `${h}h ${m}m`
  if (h > 0) return `${h}h`
  return `${m}m`
}

/**
 * Parse YYYY-MM-DD safely without timezone drift.
 */
function parseLocalDate(isoDate) {
  if (!isoDate) return null
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return new Date(isoDate)
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function formatDateShort(isoDate) {
  const d = parseLocalDate(isoDate)
  if (!d || Number.isNaN(d.getTime())) return String(isoDate || '')
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`
}

export function formatDateWithDay(isoDate) {
  const d = parseLocalDate(isoDate)
  if (!d || Number.isNaN(d.getTime())) return String(isoDate || '')
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()} • ${SHORT_DAYS[d.getDay()]}`
}

export function formatTicketDate(isoDate) {
  const d = parseLocalDate(isoDate)
  if (!d || Number.isNaN(d.getTime())) return String(isoDate || '').toUpperCase()
  return `${SHORT_MONTHS[d.getMonth()].toUpperCase()} ${String(d.getDate()).padStart(2, '0')}`
}

export function formatFare(amount) {
  const num = Number(amount || 0)
  return `₹${num.toLocaleString('en-IN')}`
}

export function padTwo(num) {
  if (num === null || num === undefined || num === '') return '--'
  return String(num).padStart(2, '0')
}

export function buildUpiDeepLink({ upiId, amount, note }) {
  const params = new URLSearchParams({
    pa: (upiId || '').trim(),
    pn: 'BPHC Shuttle',
    am: String(Number(amount || 0)),
    cu: 'INR',
    tn: note || 'BPHC Shuttle Seat Booking',
  })
  return `upi://pay?${params.toString()}`
}

export function generatePassCode() {
  const num = Math.floor(1000 + Math.random() * 9000)
  return `BPHC-${num}`
}

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea')
    el.value = text
    el.setAttribute('readonly', '')
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok
  } catch {
    return false
  }
}

export function downloadCsv(filename, headers, rows) {
  const escapeCell = (cell) => {
    const val = cell === null || cell === undefined ? '' : String(cell)
    if (/[",\n\r]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`
    }
    return val
  }
  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const LUGGAGE_OPTIONS = [
  'Backpack only',
  '1 Suitcase',
  '2 Suitcases',
  '3+ Bags',
]

export const DEFAULT_FEATURE_TAGS = [
  'AC',
  'Pushback',
  'Luggage',
  'USB Charging',
  'GPS Tracked',
  'Reading Lights',
]

export const BUS_STATUS_OPTIONS = [
  'open',
  'confirmed',
  'full',
  'paused',
  'cancelled',
]

export const DEFAULT_REFUND_POLICY =
  '100% full refund if a bus slot is cancelled by the organizers.'

/**
 * Normalize refund policy copy so legacy 70% threshold / 12h prior text
 * never surfaces in student-facing UI even if still present in DB config.
 */
export function getDisplayRefundPolicy(rawPolicy) {
  const trimmed = typeof rawPolicy === 'string' ? rawPolicy.trim() : ''
  if (!trimmed) return DEFAULT_REFUND_POLICY
  if (
    /70%|confirm(?:ation|s)?\s*(?:at|threshold)|12\s*(?:h|hr|hrs|hour|hours)\b/i.test(
      trimmed
    )
  ) {
    return DEFAULT_REFUND_POLICY
  }
  return trimmed
}

/**
 * Return the primary display label for a bus:
 * bus.bus_label if set, otherwise "Bus #<bus_number>".
 */
export function formatBusLabel(bus) {
  const label = typeof bus?.bus_label === 'string' ? bus.bus_label.trim() : ''
  if (label) return label
  return `Bus #${bus?.bus_number || 1}`
}

/**
 * Derive a sensible next label when duplicating a bus via "+ Add Bus":
 * e.g. "Bus @16 #1 A" -> "Bus @16 #1 A (2)",
 *      "Bus @16 #1 A (2)" -> "Bus @16 #1 A (3)",
 *      or fallback to "Bus #<nextNum>".
 */
export function buildNextBusLabel(bus, nextNum = 2) {
  const baseLabel = typeof bus?.bus_label === 'string' ? bus.bus_label.trim() : ''
  if (!baseLabel) return `Bus #${nextNum}`
  const suffixMatch = baseLabel.match(/^(.*?)\s*\((\d+)\)$/)
  if (suffixMatch) {
    const root = suffixMatch[1].trim()
    const currentCopy = parseInt(suffixMatch[2], 10)
    return `${root} (${Math.max(Number(nextNum) || 2, currentCopy + 1)})`
  }
  return `${baseLabel} (${Number(nextNum) || 2})`
}

export const DEFAULT_STATION_STOPS = ['Secunderabad Jn']

export function isStationsRoute(route, routeId) {
  const id = String(route?.id || routeId || '').trim().toLowerCase()
  const name = String(route?.name || '').trim().toLowerCase()
  const code = String(route?.code || '').trim().toUpperCase()
  return (
    id === 'stations' ||
    id.includes('station') ||
    id.includes('rail') ||
    name.includes('station') ||
    name.includes('secunderabad') ||
    name.includes('rail') ||
    code === 'SC' ||
    code === 'SC+' ||
    code === 'RAIL'
  )
}

export function isAirportRoute(route, routeId) {
  if (isStationsRoute(route, routeId)) return false
  const id = String(route?.id || routeId || '').trim().toLowerCase()
  const name = String(route?.name || '').trim().toLowerCase()
  const code = String(route?.code || '').trim().toUpperCase()
  return id === 'airport' || id.includes('airport') || name.includes('rgia') || name.includes('airport') || code === 'HYD'
}

/**
 * Normalize route display metadata so 'stations' always resolves cleanly to
 * Secunderabad Jn (Secunderabad Railway Station) with 'Secunderabad Jn' as its sole drop stop.
 */
export function normalizeRouteDisplay(route, routeId) {
  const stations = isStationsRoute(route, routeId)
  const rawCode = String(route?.code || '').trim().toUpperCase()
  const rawName = String(route?.name || '').trim()
  const rawSubtitle = String(route?.subtitle || '').trim()
  const rawStops = Array.isArray(route?.stops) ? route.stops.filter(Boolean) : []

  if (stations) {
    const code = !rawCode || rawCode === 'HYD' || rawCode === 'SC+' ? 'SC' : rawCode
    const subtitle =
      !rawSubtitle ||
      /^direct via orr$/i.test(rawSubtitle) ||
      /kacheguda|charlapalli|nampally/i.test(rawSubtitle)
        ? 'Secunderabad Railway Station'
        : rawSubtitle
    return {
      id: route?.id || routeId || 'stations',
      isStations: true,
      code,
      name: 'Secunderabad Jn',
      subtitle,
      stops: DEFAULT_STATION_STOPS,
    }
  }

  return {
    id: route?.id || routeId || 'airport',
    isStations: false,
    code: rawCode || 'HYD',
    name: rawName || 'RGIA Airport',
    subtitle: rawSubtitle || 'Direct via ORR',
    stops: rawStops.length > 0 ? rawStops : ['RGIA Airport Terminal'],
  }
}

/**
 * Clean admin pill metadata distinguishing RGIA Airport vs Secunderabad Jn (RAIL).
 */
export function getRoutePillMeta(route, routeId) {
  if (isStationsRoute(route, routeId)) {
    return {
      label: 'RAIL',
      isStations: true,
      className:
        'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24] border-[#F5D399] dark:border-[#F59E0B]/40',
    }
  }
  if (isAirportRoute(route, routeId)) {
    return {
      label: 'RGIA',
      isStations: false,
      className:
        'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#CBE7D7] dark:border-[#10B981]/35',
    }
  }
  const code = String(route?.code || routeId || 'BUS').trim().toUpperCase().slice(0, 6)
  return {
    label: code,
    isStations: false,
    className:
      'bg-[#F6F5F0] dark:bg-[#22211F] text-[#4A4842] dark:text-[#D6D3C9] border-[#DFDDD4] dark:border-[#33322E]',
  }
}

export function getPaymentMethodKey(rawMethod) {
  const m = String(rawMethod || 'upi').trim().toLowerCase()
  if (m === 'cash') return 'cash'
  if (m === 'netbanking' || m === 'net_banking' || m === 'net banking') return 'netbanking'
  return 'upi'
}

/**
 * Determine whether a booking requires a refund:
 * - Already marked refunded -> true
 * - Cash bookings -> excluded unless marked paid (verified / confirmed)
 * - UPI / Net Banking -> included unless explicitly rejected / cancelled
 */
export function bookingNeedsRefund(booking) {
  if (!booking) return false
  if (booking.refund_sent === true) return true
  const st = String(booking.status || 'pending').trim().toLowerCase()
  const method = getPaymentMethodKey(booking.payment_method)
  if (method === 'cash') {
    return st === 'verified' || st === 'confirmed'
  }
  return st !== 'rejected' && st !== 'cancelled'
}

export function formatShortTimestamp(isoTimestamp) {
  if (!isoTimestamp) return ''
  const d = new Date(isoTimestamp)
  if (Number.isNaN(d.getTime())) return ''
  const month = SHORT_MONTHS[d.getMonth()]
  const day = d.getDate()
  let h = d.getHours()
  const mins = String(d.getMinutes()).padStart(2, '0')
  const period = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${month} ${day}, ${h}:${mins} ${period}`
}
