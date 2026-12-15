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

function renderWaitlistOpenEmailHtml({
  studentName,
  newBusLabel,
  routeName,
  travelDate,
  departureTime,
  fare,
  bookingUrl,
}) {
  const fareFormatted = Number(fare || 0).toLocaleString('en-IN')
  const greetingName = studentName?.trim() || 'there'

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
                NEW BUS OPEN &bull; ${escapeHtml(newBusLabel).toUpperCase()}
              </div>
              <h1 style="margin:15px 0 4px;font-size:24px;font-weight:800;letter-spacing:-0.02em;color:#141413;">
                BPHC &rarr; ${escapeHtml(routeName)}
              </h1>
              <p style="margin:0;font-family:monospace;font-size:13.5px;font-weight:600;color:#6B6860;">
                ${escapeHtml(travelDate)} &middot; ${escapeHtml(departureTime)} &middot; &#8377;${escapeHtml(fareFormatted)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 26px;">
              <p style="margin:0 0 12px;font-size:14.5px;line-height:1.55;color:#141413;">
                Hi <strong>${escapeHtml(greetingName)}</strong>,
              </p>
              <p style="margin:0 0 20px;font-size:14.5px;line-height:1.6;color:#4A4842;">
                Good news &mdash; we just opened <strong>${escapeHtml(newBusLabel)}</strong> for <strong>BITS Pilani Hyderabad Main Gate &rarr; ${escapeHtml(routeName)}</strong> on <strong>${escapeHtml(travelDate)}</strong> at <strong>${escapeHtml(departureTime)}</strong> (<strong>&#8377;${escapeHtml(fareFormatted)}</strong>). Seats are first-come, first-served.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #EAE8E0;border-radius:12px;border-collapse:separate;background-color:#FAF9F5;margin-bottom:22px;">
                <tr>
                  <td style="padding:12px 14px;border-right:1px solid #EAE8E0;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Departure</div>
                    <div style="font-family:monospace;font-size:14px;font-weight:700;color:#141413;margin-top:3px;">${escapeHtml(travelDate)} · ${escapeHtml(departureTime)}</div>
                  </td>
                  <td style="padding:12px 14px;width:50%;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#78756C;font-weight:700;">Bus &amp; Fare</div>
                    <div style="font-family:monospace;font-size:14px;font-weight:700;color:#0F6E4A;margin-top:3px;">${escapeHtml(newBusLabel)} · &#8377;${escapeHtml(fareFormatted)}</div>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;">
                <a href="${escapeHtml(bookingUrl)}" style="display:block;background-color:#0F6E4A;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:14px 20px;border-radius:12px;">
                  Claim Your Seat &rarr;
                </a>
              </div>

              <p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#78756C;text-align:center;">
                You received this alert because you joined the BPHC Shuttle waitlist for this slot.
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, error: 'Method not allowed' })
  }

  try {
    const authHeader = req.headers.authorization || req.headers.Authorization || ''
    const match = String(authHeader).match(/^Bearer\s+(.+)$/i)
    if (!match) {
      console.error('notify-waitlist: missing Authorization Bearer token')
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
      console.error('notify-waitlist config error:', msg)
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

    // 1. Verify caller JWT
    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser(token)

    if (userErr || !user?.email) {
      const msg = userErr?.message || 'Invalid or expired Supabase session token'
      console.error('notify-waitlist auth error:', msg)
      return res.status(401).json({ ok: false, error: msg })
    }

    // 2. Verify owner or ops admin role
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
        console.error('notify-waitlist admin_users lookup error:', adminErr)
      }
      role = typeof adminRow?.role === 'string' ? adminRow.role.trim().toLowerCase() : null
    }

    if (role !== 'owner' && role !== 'ops') {
      const msg = `Owner or Ops admin role required (got: ${role || 'none'})`
      console.error('notify-waitlist forbidden:', { email: user.email, role, rpcErr })
      return res.status(403).json({ ok: false, error: msg })
    }

    // 3. Parse payload
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
    const { busId } = body
    if (!busId) {
      return res.status(400).json({ ok: false, error: 'busId is required' })
    }

    // 4. Validate Gmail SMTP credentials (stripping accidental spaces)
    const smtpEmail = String(process.env.SMTP_EMAIL || '').trim()
    const smtpPass = String(process.env.SMTP_APP_PASSWORD || '').replace(/\s+/g, '')
    if (!smtpEmail || !smtpPass) {
      const msg = 'SMTP_EMAIL or SMTP_APP_PASSWORD is not configured in Vercel'
      console.error('notify-waitlist SMTP config missing:', {
        hasEmail: Boolean(smtpEmail),
        hasPass: Boolean(smtpPass),
      })
      return res.status(500).json({ ok: false, error: msg })
    }

    // 5. Fetch unnotified waitlist rows + bus/route details for fallback
    const [{ data: waitlistRows, error: wlErr }, { data: busRow }] = await Promise.all([
      supabase
        .from('shuttle_waitlist')
        .select('id, name, student_email, bits_id, notified')
        .eq('bus_id', busId)
        .or('notified.eq.false,notified.is.null')
        .order('created_at', { ascending: true }),
      supabase.from('shuttle_buses').select('*').eq('id', busId).maybeSingle(),
    ])

    if (wlErr) {
      console.error('notify-waitlist query error:', wlErr)
      return res.status(500).json({ ok: false, error: wlErr.message || 'Failed to read waitlist' })
    }

    const recipients = (waitlistRows || []).filter(
      (row) => row?.student_email && String(row.student_email).includes('@')
    )

    if (recipients.length === 0) {
      return res.status(200).json({ ok: true, sentCount: 0 })
    }

    let fallbackRouteName = ''
    if (!body.routeName && busRow?.route_id) {
      const { data: routeRow } = await supabase
        .from('shuttle_routes')
        .select('name')
        .eq('id', busRow.route_id)
        .maybeSingle()
      fallbackRouteName = routeRow?.name || busRow.route_id
    }

    const newBusNumber = Number(body.newBusNumber) || (Number(busRow?.bus_number) || 1) + 1
    const baseBusLabel = typeof busRow?.bus_label === 'string' ? busRow.bus_label.trim() : ''
    const fallbackNewBusLabel = baseBusLabel
      ? `${baseBusLabel} (${newBusNumber})`
      : `Bus #${newBusNumber}`
    const newBusLabel =
      (typeof body.newBusLabel === 'string' && body.newBusLabel.trim()) || fallbackNewBusLabel
    const rawRouteName = String(body.routeName || fallbackRouteName || '').trim()
    const isStations =
      String(busRow?.route_id || '').toLowerCase() === 'stations' ||
      /station|secunderabad|rail/i.test(rawRouteName)
    const routeName = isStations ? 'Secunderabad Jn' : rawRouteName || 'RGIA Airport'
    const travelDate = formatDateReadable(body.travelDate || busRow?.travel_date || '')
    const departureTime = formatTime12h(body.departureTime || busRow?.departure_time || '')
    const fare = body.fare ?? busRow?.fare ?? 0
    const bookingUrl =
      typeof body.bookingUrl === 'string' && /^https?:\/\//i.test(body.bookingUrl.trim())
        ? body.bookingUrl.trim()
        : 'https://bphc-shuttle.vercel.app'

    const subject = `New Bus Open (${newBusLabel}): BITS Main Gate → ${routeName} (${travelDate} · ${departureTime})`

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: smtpEmail,
        pass: smtpPass,
      },
    })

    const sentIds = []
    let lastSendError = null

    for (const student of recipients) {
      try {
        const html = renderWaitlistOpenEmailHtml({
          studentName: student.name,
          newBusLabel,
          routeName,
          travelDate,
          departureTime,
          fare,
          bookingUrl,
        })

        await transporter.sendMail({
          from: `"BPHC Shuttle" <${smtpEmail}>`,
          to: student.student_email.trim(),
          subject,
          html,
        })
        sentIds.push(student.id)
      } catch (sendErr) {
        lastSendError = sendErr
        console.error('notify-waitlist send failed for', student.student_email, sendErr)
      }
    }

    if (sentIds.length > 0) {
      const { error: updErr } = await supabase
        .from('shuttle_waitlist')
        .update({ notified: true })
        .in('id', sentIds)

      if (updErr) {
        console.error('notify-waitlist mark notified error:', updErr)
      }
    }

    if (sentIds.length === 0 && lastSendError) {
      return res.status(500).json({
        ok: false,
        error: lastSendError?.message || 'Failed to send waitlist emails',
      })
    }

    return res.status(200).json({
      ok: true,
      sentCount: sentIds.length,
      failedCount: recipients.length - sentIds.length,
    })
  } catch (err) {
    console.error('notify-waitlist error:', err)
    return res.status(500).json({
      ok: false,
      error: err?.message || 'Failed to notify waitlist',
    })
  }
}
