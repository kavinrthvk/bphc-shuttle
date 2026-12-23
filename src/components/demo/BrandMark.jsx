export default function BrandMark({
  brand,
  size = 'md',
  tone = 'dark',
}) {
  const dims =
    size === 'sm'
      ? 'w-5 h-5 text-[10px]'
      : size === 'lg'
        ? 'w-9 h-9 text-[13px]'
        : 'w-7 h-7 text-[11px]'

  const isLight = tone === 'light'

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
      <span
        className={`${dims} rounded-[4px] overflow-hidden shrink-0 flex items-center justify-center ${
          isLight
            ? 'border border-[#1C1917]/15 bg-[#1C1917]/[0.05]'
            : 'border border-white/15 bg-black/30'
        }`}
      >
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
      className={`${dims} rounded-[4px] shrink-0 flex items-center justify-center font-mono-tabular font-semibold tracking-[0.04em] transition-colors duration-300 ${
        isLight
          ? 'border border-[#1C1917]/20 bg-[#1C1917]/[0.06] text-[#1C1917]'
          : 'border border-white/15 bg-white/[0.06] text-[#F7F5F0]'
      }`}
    >
      {initials}
    </span>
  )
}
