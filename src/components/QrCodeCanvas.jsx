import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function QrCodeCanvas({ value, size = 148, alt = 'QR Code', className = '' }) {
  const [dataUrl, setDataUrl] = useState('')

  useEffect(() => {
    let active = true
    if (!value) {
      setDataUrl('')
      return
    }
    QRCode.toDataURL(String(value), {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#141413',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url)
      })
      .catch(() => {
        if (active) setDataUrl('')
      })
    return () => {
      active = false
    }
  }, [value, size])

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-lg bg-[#F6F5F0] border border-[#E4E2DA] flex items-center justify-center text-[11px] font-mono text-[#78756C] ${className}`}
      >
        QR
      </div>
    )
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      width={size}
      height={size}
      className={`block rounded-md ${className}`}
    />
  )
}
