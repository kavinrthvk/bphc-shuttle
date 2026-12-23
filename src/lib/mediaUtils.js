/**
 * Client-side media helpers for white-label storefront uploads.
 * - Compresses uploaded images via canvas so they stay safely within localStorage quota.
 * - Validates custom media URLs to prevent unsafe URI schemes.
 */

export function isSafeMediaUrl(url) {
  const trimmed = String(url || '').trim()
  if (!trimmed) return true
  if (trimmed.startsWith('/')) return true
  if (/^https?:\/\//i.test(trimmed)) return true
  if (/^data:image\//i.test(trimmed)) return true
  if (/^blob:/i.test(trimmed)) return true
  return false
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read file.'))
    reader.readAsDataURL(file)
  })
}

export async function compressImageFile(file, { maxWidth = 1600, quality = 0.82 } = {}) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, WebP, or SVG).')
  }

  // SVGs are already vector/text; avoid rasterizing them onto canvas.
  if (file.type === 'image/svg+xml') {
    if (file.size > 512 * 1024) {
      throw new Error('Please keep SVG files under 500 KB.')
    }
    return readAsDataUrl(file)
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Could not decode image file.'))
      el.src = objectUrl
    })

    const srcW = img.naturalWidth || img.width
    const srcH = img.naturalHeight || img.height
    if (!srcW || !srcH) {
      return await readAsDataUrl(file)
    }

    const scale = srcW > maxWidth ? maxWidth / srcW : 1
    const dstW = Math.max(1, Math.round(srcW * scale))
    const dstH = Math.max(1, Math.round(srcH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = dstW
    canvas.height = dstH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return await readAsDataUrl(file)
    }

    ctx.drawImage(img, 0, 0, dstW, dstH)

    // Prefer WebP when supported by the browser, fall back to JPEG
    const webp = canvas.toDataURL('image/webp', quality)
    if (webp.startsWith('data:image/webp')) {
      return webp
    }
    return canvas.toDataURL('image/jpeg', quality)
  } catch {
    return readAsDataUrl(file)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
