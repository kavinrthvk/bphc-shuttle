export default function BrandMark({
  brand,
  size = 'md',
}) {
  const dims =
    size === 'sm'
      ? 'w-5 h-5 text-[10px]'
      : size === 'lg'
        ? 'w-9 h-9 text-[13px]'
        : 'w-7 h-7 text-[11px]'

  const initials = (
    brand?.logoInitials?.trim() ||
    brand?.name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('') ||
    'YB'
  )
    .toUpperCase()
    .slice(0, 3)

  if (brand?.logoImage) {
    return (
      <span className={`${dims} rounded-[4px] overflow-hidden border border-white/15 shrink-0 flex items-center justify-center bg-black/30`}>
        <img
          src={brand.logoImage}
          alt={`${brand.name || 'Brand'} logo`}
          className="w-full h-full object-cover"
        />
      </span>
    )
  }

  return (
    <span
      aria-hidden="true"
      translate="no"
      className={`${dims} rounded-[4px] border border-white/15 bg-white/[0.06] text-[#F7F5F0] shrink-0 flex items-center justify-center font-mono-tabular font-semibold tracking-[0.04em]`}
    >
      {initials}
    </span>
  )
}
