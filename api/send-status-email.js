import { createClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatTime12h(value) {
  if (!value) return '--:--'
  const str = String(value).trim().toUpperCase()
  const ampm = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/)
  if (ampm) {
    return `${String(parseInt(ampm[1], 10)).padStart(2, '0')}:${ampm[2]} ${ampm[3]}`
  }
  const h24 = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!h24) return str
  const h = parseInt(h24[1], 10)
  const m = h24[2]
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${String(h12).padStart(2, '0')}:${m} ${period}`
}

function formatDateReadable(isoDate) {
  if (!isoDate) return ''
  const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return String(isoDate)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return `${months[d.getMonth()]} ${d.getDate()} (${days[d.getDay()]})`
}

function padTwo(num) {
  if (num === null || num === undefined || num === '') return '--'
  return String(num).padStart(2, '0')
}

function formatBusLabel(bus) {
  const label = typeof bus?.bus_label === 'string' ? bus.bus_label.trim() : ''
  if (label) return label
  return `Bus #${bus?.bus_number || 1}`
}

function buildSupportWhatsAppUrl(config, siteOrigin, customText) {
  const contacts = Array.isArray(config?.support_contacts) ? config.support_contacts : []
  const firstPhone =
    contacts.find((c) => c?.phone)?.phone ||
    config?.default_coordinator_phone ||
    config?.support_whatsapp ||
    ''

  if (!firstPhone) return `${siteOrigin}/support`
  if (/^https?:\/\//i.test(firstPhone)) return firstPhone
  const digits = String(firstPhone).replace(/\D/g, '')
  if (!digits) return `${siteOrigin}/support`
  const withCc = digits.length === 10 ? `91${digits}` : digits
  const message =
    customText ||
    'Hi! My BPHC Shuttle payment screenshot was rejected — could you please help me re-verify?'
  return `https://wa.me/${withCc}?text=${encodeURIComponent(message)}`
}

function getEmailRouteMeta(route, bus) {
  const id = String(route?.id || bus?.route_id || '').trim().toLowerCase()
  const name = String(route?.name || '').trim()
  const rawCode = String(route?.code || '').trim().toUpperCase()
  const isStations =
    id === 'stations' ||
    id.includes('station') ||
    id.includes('rail') ||
    name.toLowerCase().includes('station') ||
    name.toLowerCase().includes('secunderabad') ||
    rawCode === 'SC' ||
    rawCode === 'SC+' ||
    rawCode === 'RAIL'

  if (isStations) {
    return {
      isStations: true,
      code: !rawCode || rawCode === 'HYD' || rawCode === 'SC+' ? 'SC' : rawCode,
      name: 'Secunderabad Jn',
    }
  }
  return {
    isStations: false,
    code: rawCode || 'HYD',
    name: name || 'RGIA Airport',
  }
}

function renderVerifiedEmailHtml({ booking, bus, route, siteOrigin }) {
  const routeMeta = getEmailRouteMeta(route, bus)
  const routeCode = routeMeta.code
  const routeName = routeMeta.name
  const dateStr = formatDateReadable(bus?.travel_date)
  const timeStr = formatTime12h(bus?.departure_time)
  const busLabel = formatBusLabel(bus)
  const seatNum = padTwo(booking.seat_number)
  const boardingGate = bus?.boarding_point || 'BITS Main Gate'
  const dropStop = routeMeta.isStations ? 'Secunderabad Jn' : booking.drop_stop || routeName
  const operatorLine = bus?.agency_name?.trim()
    ? `Operated by ${bus.agency_name.trim()}${bus?.vehicle_type?.trim() ? ` · ${bus.vehicle_type.trim()}` : ''}`
    : bus?.vehicle_type?.trim() || ''
  const verifiedBy = booking.verified_by_name?.trim() || ''
  const whatsappGroupUrl = bus?.whatsapp_group_url?.trim() || ''
  const passUrl = `${siteOrigin}/pass`

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background-color:#F6F5F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F5F0;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #E4E2DA;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:26px 26px 18px;text-align:center;border-bottom:1px dashed #DFDDD4;">
              <div style="display:inline-block;background-color:#0F6E4A;color:#FFFFFF;font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.08em;padding:5px 14px;border-radius:999px;">
                VERIFIED BOARDING PASS
              </div>
              <h1 style="margin:16px 0 4px;font-size:28px;font-weight:800;letter-spacing:-0.02em;color:#141413;">
                BPHC &rarr; ${escapeHtml(routeCode)}
              </h1>
              <p style="margin:0;font-size:13.5px;color:#6B6860;">
                ${escapeHtml(boardingGate)} &rarr; ${escapeHtml(dropStop)}
              </p>
              ${
                operatorLine
                  ? `<p style="margin:6px 0 0;font-size:12px;color:#4A4842;font-weight:600;">${escapeHtml(operatorLine)}</p>`
                  : ''
              }
              ${
                verifiedBy
                  ? `<p style="margin:8px 0 0;font-size:12px;color:#0F6E4A;font-weight:600;">Verified by ${escapeHtml(verifiedBy)}</p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:22px 26px;">
              <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#141413;">
                Hi <strong>${escapeHtml(booking.name)}</strong>, your ${
                  String(booking.payment_method || '').toLowerCase() === 'cash'
                    ? 'cash payment'
                    : String(booking.payment_method || '').toLowerCase() === 'netbanking'
                      ? 'Net Banking payment'
                      : 'payment'
                } has been verified and your seat is confirmed.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #EAE8E0;border-radius:12px;border-collapse:separate;background-color:#FAF9F5;">
                <tr>
                  <td style="padding:12px 14px;border-bottom:1px solid #EAE8E0;border-right:1px solid #EAE8E0;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Pass Code</div>
                    <div style="font-family:monospace;font-size:15px;font-weight:700;color:#141413;margin-top:3px;">${escapeHtml(booking.pass_code || 'CONFIRMED')}</div>
                  </td>
                  <td style="padding:12px 14px;border-bottom:1px solid #EAE8E0;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Date &amp; Time</div>
                    <div style="font-family:monospace;font-size:14px;font-weight:700;color:#141413;margin-top:3px;">${escapeHtml(dateStr)} · ${escapeHtml(timeStr)}</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 14px;border-bottom:1px solid #EAE8E0;border-right:1px solid #EAE8E0;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Bus &amp; Seat</div>
                    <div style="font-family:monospace;font-size:14px;font-weight:700;color:#141413;margin-top:3px;">${escapeHtml(busLabel)} · Seat ${escapeHtml(seatNum)}</div>
                  </td>
                  <td style="padding:12px 14px;border-bottom:1px solid #EAE8E0;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Boarding Gate</div>
                    <div style="font-size:13.5px;font-weight:700;color:#141413;margin-top:3px;">${escapeHtml(boardingGate)}</div>
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding:12px 14px;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Route &amp; Drop Stop</div>
                    <div style="font-size:13.5px;font-weight:600;color:#141413;margin-top:3px;">${escapeHtml(routeName)} — ${escapeHtml(dropStop)}</div>
                  </td>
                </tr>
              </table>

              ${
                whatsappGroupUrl
                  ? `<div style="margin-top:20px;text-align:center;">
                      <a href="${escapeHtml(whatsappGroupUrl)}" style="display:block;background-color:#0F6E4A;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 18px;border-radius:12px;">
                        Join Bus WhatsApp Group &rarr;
                      </a>
                    </div>`
                  : ''
              }

              <div style="margin-top:12px;text-align:center;">
                <a href="${escapeHtml(passUrl)}" style="display:block;background-color:#141413;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 18px;border-radius:12px;">
                  Open My Boarding Pass &amp; QR
                </a>
              </div>

              <p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#78756C;text-align:center;">
                Please arrive at ${escapeHtml(boardingGate)} at least 15 minutes before departure with your QR pass ready.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 26px;background-color:#FAF9F5;border-top:1px solid #EFECE4;text-align:center;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#8A877E;font-weight:600;">
              BITS Pilani Hyderabad Campus &bull; Student Transit
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function renderRejectedEmailHtml({ booking, bus, route, config, siteOrigin }) {
  const routeName = getEmailRouteMeta(route, bus).name
  const dateStr = formatDateReadable(bus?.travel_date)
  const timeStr = formatTime12h(bus?.departure_time)
  const busLabel = formatBusLabel(bus)
  const supportWaUrl = buildSupportWhatsAppUrl(config, siteOrigin)

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background-color:#F6F5F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F5F0;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #E4E2DA;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:26px 26px 18px;text-align:center;border-bottom:1px dashed #DFDDD4;">
              <div style="display:inline-block;background-color:#FDECEC;border:1px solid #F2C2C2;color:#B91C1C;font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.08em;padding:5px 14px;border-radius:999px;">
                PAYMENT NOT VERIFIED
              </div>
              <h1 style="margin:14px 0 4px;font-size:21px;font-weight:800;color:#141413;">
                Action Needed on Your Shuttle Booking
              </h1>
              <p style="margin:0;font-size:13.5px;color:#6B6860;">
                ${escapeHtml(busLabel)} · ${escapeHtml(routeName)} · ${escapeHtml(dateStr)} · ${escapeHtml(timeStr)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 26px;">
              <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#141413;">
                Hi <strong>${escapeHtml(booking.name)}</strong>,
              </p>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#5C5A52;">
                We could not verify the payment submitted for your BPHC Shuttle booking (<strong>${escapeHtml(booking.bits_id)}</strong>), so your seat has been released back to the bus pool.
              </p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#5C5A52;">
                If your payment was debited and this was a mistake, please tap the button below to message our support organizers directly on WhatsApp with your payment receipt—we will resolve it immediately.
              </p>

              <div style="text-align:center;">
                <a href="${escapeHtml(supportWaUrl)}" style="display:block;background-color:#0F6E4A;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 18px;border-radius:12px;">
                  Message Support on WhatsApp &rarr;
                </a>
              </div>

              <div style="margin-top:10px;text-align:center;">
                <a href="${escapeHtml(siteOrigin)}" style="display:block;background-color:#F6F5F0;border:1px solid #E4E2DA;color:#141413;text-decoration:none;font-size:13.5px;font-weight:600;padding:11px 18px;border-radius:12px;">
                  Book Another Seat
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 26px;background-color:#FAF9F5;border-top:1px solid #EFECE4;text-align:center;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#8A877E;font-weight:600;">
              BITS Pilani Hyderabad Campus &bull; Student Transit
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function renderWaitlistedEmailHtml({ booking, bus, route, config, siteOrigin }) {
  const routeMeta = getEmailRouteMeta(route, bus)
  const routeName = routeMeta.name
  const dateStr = formatDateReadable(bus?.travel_date)
  const timeStr = formatTime12h(bus?.departure_time)
  const busLabel = formatBusLabel(bus)
  const dropStop = routeMeta.isStations ? 'Secunderabad Jn' : booking.drop_stop || routeName
  const passUrl = `${siteOrigin}/pass`
  const supportWaUrl = buildSupportWhatsAppUrl(
    config,
    siteOrigin,
    `Hi! My BPHC Shuttle booking for ${busLabel} (${booking.bits_id || booking.name}) was moved to the waitlist — I wanted to check on priority/refund.`
  )

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background-color:#F6F5F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F5F0;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #E4E2DA;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:26px 26px 18px;text-align:center;border-bottom:1px dashed #DFDDD4;">
              <div style="display:inline-block;background-color:#FEF3E2;border:1px solid #F5C26B;color:#B45309;font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.08em;padding:5px 14px;border-radius:999px;">
                MOVED TO WAITLIST
              </div>
              <h1 style="margin:14px 0 4px;font-size:21px;font-weight:800;color:#141413;">
                You&apos;re on the Priority Waitlist
              </h1>
              <p style="margin:0;font-size:13.5px;color:#6B6860;">
                ${escapeHtml(busLabel)} · ${escapeHtml(routeName)} · ${escapeHtml(dateStr)} · ${escapeHtml(timeStr)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 26px;">
              <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#141413;">
                Hi <strong>${escapeHtml(booking.name)}</strong>,
              </p>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#5C5A52;">
                Your booking request for <strong>${escapeHtml(busLabel)}</strong> has been moved to the <strong>Waitlist</strong>.
              </p>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#5C5A52;">
                You will get <strong>priority notification</strong> if an extra bus is added for this slot or a seat opens up. If you already transferred via UPI and we aren&apos;t able to confirm a seat (or if you prefer not to wait), you will receive a <strong>100% full refund</strong>.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #EAE8E0;border-radius:12px;border-collapse:separate;background-color:#FAF9F5;margin-bottom:18px;">
                <tr>
                  <td style="padding:11px 14px;border-bottom:1px solid #EAE8E0;border-right:1px solid #EAE8E0;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Bus Slot</div>
                    <div style="font-family:monospace;font-size:13.5px;font-weight:700;color:#141413;margin-top:3px;">${escapeHtml(busLabel)}</div>
                  </td>
                  <td style="padding:11px 14px;border-bottom:1px solid #EAE8E0;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Date &amp; Time</div>
                    <div style="font-family:monospace;font-size:13.5px;font-weight:700;color:#141413;margin-top:3px;">${escapeHtml(dateStr)} · ${escapeHtml(timeStr)}</div>
                  </td>
                </tr>
                <tr>
                  <td colspan="2" style="padding:11px 14px;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Route &amp; Drop Stop</div>
                    <div style="font-size:13px;font-weight:600;color:#141413;margin-top:3px;">${escapeHtml(routeName)} — ${escapeHtml(dropStop)}</div>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;">
                <a href="${escapeHtml(passUrl)}" style="display:block;background-color:#141413;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 18px;border-radius:12px;">
                  View Waitlist Status
                </a>
              </div>

              <div style="margin-top:10px;text-align:center;">
                <a href="${escapeHtml(supportWaUrl)}" style="display:block;background-color:#0F6E4A;color:#FFFFFF;text-decoration:none;font-size:13.5px;font-weight:700;padding:12px 18px;border-radius:12px;">
                  Message Support on WhatsApp &rarr;
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 26px;background-color:#FAF9F5;border-top:1px solid #EFECE4;text-align:center;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#8A877E;font-weight:600;">
              BITS Pilani Hyderabad Campus &bull; Student Transit
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function renderRefundNoticeEmailHtml({ booking, bus, route }) {
  const routeMeta = getEmailRouteMeta(route, bus)
  const routeName = routeMeta.name
  const dateStr = formatDateReadable(bus?.travel_date)
  const timeStr = formatTime12h(bus?.departure_time)
  const busLabel = formatBusLabel(bus)
  const rawAmount = Number(booking.fare_paid ?? bus?.fare ?? 0)
  const amountText = `₹${rawAmount.toLocaleString('en-IN')}`
  const rawMethod = String(booking.payment_method || 'upi').trim().toLowerCase()
  const methodLabel =
    rawMethod === 'cash'
      ? 'Cash'
      : rawMethod === 'netbanking' || rawMethod === 'net_banking' || rawMethod === 'net banking'
        ? 'Net Banking'
        : 'UPI'
  const refundNote = typeof booking.refund_note === 'string' ? booking.refund_note.trim() : ''
  const scheduleLine = [dateStr, timeStr].filter(Boolean).join(' · ')
  const statusPhrase = booking.refund_sent ? 'processed' : 'initiated'

  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background-color:#F6F5F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141413;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F6F5F0;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background-color:#FAF8F4;border:1px solid #E4E2DA;border-top:3px solid #0F6E4A;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:28px 28px 20px;border-bottom:1px dashed #DFDDD4;">
              <div style="display:inline-block;background-color:#EDF7F2;border:1px solid #C6E3D4;color:#0F6E4A;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:10.5px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;padding:5px 12px;border-radius:999px;">
                <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background-color:#0F6E4A;vertical-align:middle;margin-right:6px;"></span>
                100% FULL REFUND CONFIRMATION
              </div>
              <h1 style="margin:16px 0 6px;font-family:Georgia,'Times New Roman',Times,serif;font-size:28px;font-weight:400;line-height:1.22;letter-spacing:-0.015em;color:#141413;">
                An honest update before we call it off<span style="color:#0F6E4A;">.</span>
              </h1>
              <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;color:#6B6860;">
                ${escapeHtml(busLabel)} &middot; ${escapeHtml(routeName)}${scheduleLine ? ` &middot; ${escapeHtml(scheduleLine)}` : ''}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#141413;">
                Dear <strong>${escapeHtml(booking.name || 'Student')}</strong>,
              </p>
              <p style="margin:0 0 14px;font-size:14.5px;line-height:1.7;color:#3E3D38;">
                We built <strong>BPHC Shuttle</strong> with a simple goal: so BITS Hyderabad students wouldn&rsquo;t have to overpay or scramble for last-minute cabs to <strong>RGIA Airport</strong> and <strong>Secunderabad Jn</strong>. Our platform and AC buses were completely ready for <strong>Dec 16 &amp; 17</strong>, but bookings came in far below what was required to sustain operations&mdash;so we have had to reluctantly call off the service and put the venture on hold.
              </p>
              <p style="margin:0 0 20px;font-size:14.5px;line-height:1.7;color:#3E3D38;">
                We are <strong>100% sincerely sorry</strong> for the inconvenience this causes to your travel plans. We want to confirm that your full refund of <strong style="color:#0F6E4A;">${escapeHtml(amountText)}</strong> for <strong>${escapeHtml(busLabel)}</strong> has been ${escapeHtml(statusPhrase)}.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFFFFF;border:1px solid #E4E2DA;border-left:3px solid #0F6E4A;border-radius:12px;border-collapse:separate;margin-bottom:20px;">
                <tr>
                  <td style="padding:13px 16px;border-bottom:1px solid #EFECE4;border-right:1px solid #EFECE4;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Full Refund Amount</div>
                    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:18px;font-weight:700;color:#0F6E4A;margin-top:4px;">${escapeHtml(amountText)}</div>
                  </td>
                  <td style="padding:13px 16px;border-bottom:1px solid #EFECE4;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Bus Slot</div>
                    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:14px;font-weight:700;color:#141413;margin-top:4px;">${escapeHtml(busLabel)}</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:13px 16px;${refundNote ? 'border-bottom:1px solid #EFECE4;' : ''}border-right:1px solid #EFECE4;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Route &amp; Date</div>
                    <div style="font-size:13px;font-weight:600;color:#141413;margin-top:4px;">${escapeHtml(routeName)}${dateStr ? ` &middot; ${escapeHtml(dateStr)}` : ''}</div>
                  </td>
                  <td style="padding:13px 16px;${refundNote ? 'border-bottom:1px solid #EFECE4;' : ''}">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Payment Mode</div>
                    <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;font-weight:600;color:#141413;margin-top:4px;">${escapeHtml(methodLabel)}</div>
                  </td>
                </tr>
                ${
                  refundNote
                    ? `<tr>
                        <td colspan="2" style="padding:12px 16px;">
                          <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Refund Reference / Note</div>
                          <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;font-weight:600;color:#141413;margin-top:4px;">${escapeHtml(refundNote)}</div>
                        </td>
                      </tr>`
                    : ''
                }
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F0F7F3;border:1px solid #CBE5D6;border-radius:12px;margin-bottom:22px;">
                <tr>
                  <td style="padding:15px 17px;">
                    <div style="font-size:10.5px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#0F6E4A;margin-bottom:5px;">
                      Need Help With Your Refund?
                    </div>
                    <p style="margin:0;font-size:13.5px;line-height:1.6;color:#141413;">
                      If you have not received your refund yet or have any questions, please call us directly at <a href="tel:8421330688" style="color:#0F6E4A;font-weight:700;text-decoration:underline;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">8421330688</a> (or reply to this email) and we will resolve it immediately.
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 6px;font-size:14px;line-height:1.6;color:#3E3D38;">
                Thank you for your patience, your trust, and for backing a student-built effort. Wishing you safe travels home.
              </p>
              <p style="margin:14px 0 0;font-size:14px;line-height:1.6;color:#141413;">
                Warm regards,<br />
                <strong>Team BPHC Shuttle</strong><br />
                <a href="https://bphc-shuttle.vercel.app" style="color:#0F6E4A;text-decoration:none;font-size:13px;font-weight:600;">https://bphc-shuttle.vercel.app</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;background-color:#F3F0E8;border-top:1px solid #E4E2DA;text-align:center;font-size:10px;letter-spacing:0.1em;text-transform:uppercase;color:#78756C;font-weight:600;">
              BITS Pilani Hyderabad Campus &bull; BPHC Shuttle
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, error: 'Method not allowed' })
  }

  try {
    const authHeader = req.headers.authorization || req.headers.Authorization || ''
    const match = String(authHeader).match(/^Bearer\s+(.+)$/i)
    if (!match) {
      console.error('send-status-email: missing Authorization Bearer token')
      return res.status(401).json({ ok: false, error: 'Missing Authorization Bearer token' })
    }
    const token = match[1].trim()

    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
    const supabaseKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY

    if (!supabaseUrl || !supabaseKey) {
      const msg = 'Missing SUPABASE_URL or SUPABASE_ANON_KEY / VITE_SUPABASE_PUBLISHABLE_KEY'
      console.error('send-status-email config error:', msg)
      return res.status(500).json({ ok: false, error: msg })
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })

    // 1. Verify JWT user
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser(token)

    if (userErr || !user?.email) {
      const msg = userErr?.message || 'Invalid or expired Supabase session token'
      console.error('send-status-email auth error:', msg)
      return res.status(401).json({ ok: false, error: msg })
    }

    // 2. Verify caller is owner or ops admin
    let role = null
    const { data: rpcRole, error: rpcErr } = await supabase.rpc('get_admin_role')
    if (!rpcErr && typeof rpcRole === 'string') {
      role = rpcRole.trim().toLowerCase()
    } else {
      const { data: adminRow, error: adminErr } = await supabase
        .from('admin_users')
        .select('role')
        .ilike('email', user.email.trim().toLowerCase())
        .maybeSingle()
      if (adminErr) {
        console.error('send-status-email admin_users lookup error:', adminErr)
      }
      role = typeof adminRow?.role === 'string' ? adminRow.role.trim().toLowerCase() : null
    }

    if (role !== 'owner' && role !== 'ops') {
      const msg = `Owner or Ops admin role required (got: ${role || 'none'})`
      console.error('send-status-email forbidden:', { email: user.email, role, rpcErr })
      return res.status(403).json({ ok: false, error: msg })
    }

    // 3. Parse payload
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
    const { bookingId, status } = body
    const cleanStatus = String(status || '').toLowerCase()
    const isRefundNotice =
      cleanStatus === 'refund_notice' || cleanStatus === 'refund_confirmed'

    if (
      !bookingId ||
      (cleanStatus !== 'verified' &&
        cleanStatus !== 'rejected' &&
        cleanStatus !== 'waitlisted' &&
        !isRefundNotice)
    ) {
      return res.status(400).json({
        ok: false,
        error:
          'bookingId and status (verified|rejected|waitlisted|refund_notice|refund_confirmed) are required',
      })
    }

    // 4. Validate Gmail SMTP credentials (stripping accidental spaces in Gmail App Password)
    const smtpEmail = String(process.env.SMTP_EMAIL || '').trim()
    const smtpPass = String(process.env.SMTP_APP_PASSWORD || '').replace(/\s+/g, '')
    if (!smtpEmail || !smtpPass) {
      const msg = 'SMTP_EMAIL or SMTP_APP_PASSWORD is not configured in Vercel'
      console.error('send-status-email SMTP config missing:', {
        hasEmail: Boolean(smtpEmail),
        hasPass: Boolean(smtpPass),
      })
      return res.status(500).json({ ok: false, error: msg })
    }

    // 5. Load authoritative booking, bus, route, and config rows from Supabase
    const { data: booking, error: bkErr } = await supabase
      .from('shuttle_bookings')
      .select('*')
      .eq('id', bookingId)
      .maybeSingle()

    if (bkErr || !booking) {
      const msg = bkErr?.message || 'Booking not found'
      console.error('send-status-email booking lookup failed:', msg)
      return res.status(404).json({ ok: false, error: msg })
    }

    if (!booking.student_email) {
      return res.status(400).json({ ok: false, error: 'No student email on booking' })
    }

    const [{ data: bus }, { data: config }] = await Promise.all([
      supabase.from('shuttle_buses').select('*').eq('id', booking.bus_id).maybeSingle(),
      supabase.from('shuttle_config').select('*').eq('id', 1).maybeSingle(),
    ])

    let route = null
    if (bus?.route_id) {
      const { data: routeRow } = await supabase
        .from('shuttle_routes')
        .select('*')
        .eq('id', bus.route_id)
        .maybeSingle()
      route = routeRow || null
    }

    const proto = req.headers['x-forwarded-proto'] || 'https'
    const host = req.headers['x-forwarded-host'] || req.headers.host || ''
    const fallbackOrigin = host ? `${proto}://${host}` : 'https://bphc-shuttle.vercel.app'
    const siteOrigin =
      typeof body.siteOrigin === 'string' && /^https?:\/\//i.test(body.siteOrigin)
        ? body.siteOrigin.replace(/\/+$/, '')
        : fallbackOrigin

    const routeMeta = getEmailRouteMeta(route, bus)
    const routeCode = routeMeta.code
    const routeName = routeMeta.name
    const busLabel = formatBusLabel(bus)
    const dateStr = formatDateReadable(bus?.travel_date)
    const timeStr = formatTime12h(bus?.departure_time)

    const subject = isRefundNotice
      ? 'BPHC Shuttle — Important Update & Your 100% Refund'
      : cleanStatus === 'verified'
        ? `Boarding Pass Verified — BPHC → ${routeCode} (${dateStr} ${timeStr})`
        : cleanStatus === 'waitlisted'
          ? `Moved to Waitlist — ${busLabel} (${dateStr} ${timeStr})`
          : `Action Needed: BPHC Shuttle Payment Verification (${routeName})`

    const html = isRefundNotice
      ? renderRefundNoticeEmailHtml({ booking, bus, route })
      : cleanStatus === 'verified'
        ? renderVerifiedEmailHtml({ booking, bus, route, siteOrigin })
        : cleanStatus === 'waitlisted'
          ? renderWaitlistedEmailHtml({ booking, bus, route, config, siteOrigin })
          : renderRejectedEmailHtml({ booking, bus, route, config, siteOrigin })

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: smtpEmail,
        pass: smtpPass,
      },
    })

    await transporter.sendMail({
      from: `"BPHC Shuttle" <${smtpEmail}>`,
      replyTo: smtpEmail,
      to: booking.student_email,
      subject,
      html,
    })

    if (isRefundNotice) {
      const sentAt = new Date().toISOString()
      const { error: markErr } = await supabase
        .from('shuttle_bookings')
        .update({ refund_email_sent_at: sentAt })
        .eq('id', bookingId)
      if (markErr) {
        console.error('send-status-email refund_email_sent_at update error:', markErr)
      }
      return res.status(200).json({
        ok: true,
        sent: true,
        to: booking.student_email,
        refundEmailSentAt: sentAt,
      })
    }

    return res.status(200).json({ ok: true, sent: true, to: booking.student_email })
  } catch (err) {
    console.error('send-status-email error:', err)
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Failed to send status email',
    })
  }
}
