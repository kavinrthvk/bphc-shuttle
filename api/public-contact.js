export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ ok: false, error: 'Method not allowed' })
  }

  const email = String(
    process.env.SUPPORT_EMAIL ||
      process.env.VITE_SUPPORT_EMAIL ||
      process.env.SMTP_EMAIL ||
      ''
  ).trim()

  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300')
  return res.status(200).json({ ok: true, email })
}
