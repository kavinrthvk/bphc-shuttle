import { useState } from 'react'

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'B'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const SIZE_CLASSES = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-11 h-11 text-[13px]',
  lg: 'w-13 h-13 text-[15px]',
}

export default function PersonAvatar({ src, name = '', size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false)
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md
  const showImage = Boolean(src?.trim()) && !failed

  if (showImage) {
    return (
      <img
        src={src}
        alt={name || 'Organizer'}
        onError={() => setFailed(true)}
        className={`${sizeCls} rounded-full object-cover shrink-0 border border-[#E4E2DA] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#1E1E1C] ${className}`}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={`${sizeCls} rounded-full shrink-0 inline-flex items-center justify-center font-mono-tabular font-bold bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border border-[#CBE7D7] dark:border-[#10B981]/35 ${className}`}
    >
      {getInitials(name)}
    </span>
  )
}
