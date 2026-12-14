export const MAX_PAYMENT_PROOF_BYTES = 15 * 1024 * 1024 // 15 MB
export const PAYMENT_PROOF_MAX_DIMENSION = 1200
export const PAYMENT_PROOF_JPEG_QUALITY = 0.78

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i

/**
 * Validate that a selected File is an image and within the 15 MB original size limit.
 * Returns an error string if invalid, or '' when valid.
 */
export function validatePaymentProofFile(file) {
  if (!file) {
    return 'Please choose a payment screenshot to upload.'
  }

  const mime = String(file.type || '').toLowerCase()
  const hasImageMime = mime.startsWith('image/')
  const hasImageExt = !mime && IMAGE_EXT_REGEX.test(file.name || '')

  if (!hasImageMime && !hasImageExt) {
    return 'Please select a valid image file (PNG, JPG, WebP, etc.).'
  }

  if (file.size > MAX_PAYMENT_PROOF_BYTES) {
    return 'Screenshot exceeds the 15 MB limit. Please choose a smaller image.'
  }

  return ''
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.decoding = 'async'

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(img)
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(
        new Error(
          'Could not read this image file. Please upload a standard PNG, JPG, or WebP screenshot.'
        )
      )
    }

    img.src = objectUrl
  })
}

function canvasToJpegBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to compress screenshot. Please try another image.'))
          return
        }
        resolve(blob)
      },
      'image/jpeg',
      quality
    )
  })
}

/**
 * Resize an image on an offscreen <canvas> so its max width/height is `maxDimension` (1200px)
 * preserving aspect ratio, and export as JPEG (`quality: 0.78`) so UTR numbers & timestamps stay sharp.
 */
export async function compressPaymentProofImage(
  file,
  {
    maxDimension = PAYMENT_PROOF_MAX_DIMENSION,
    quality = PAYMENT_PROOF_JPEG_QUALITY,
  } = {}
) {
  const validationError = validatePaymentProofFile(file)
  if (validationError) {
    throw new Error(validationError)
  }

  const img = await loadImageElement(file)
  const srcW = img.naturalWidth || img.width
  const srcH = img.naturalHeight || img.height

  if (!srcW || !srcH) {
    throw new Error('Could not read image dimensions. Please try another screenshot.')
  }

  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH))
  const targetW = Math.max(1, Math.round(srcW * scale))
  const targetH = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Image compression is not supported in this browser.')
  }

  // Paint a white background before drawing so PNG screenshots with transparency don't turn black in JPEG
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, targetW, targetH)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, targetW, targetH)

  let blob
  try {
    blob = await canvasToJpegBlob(canvas, quality)
  } finally {
    canvas.width = 0
    canvas.height = 0
  }

  const baseName = (file.name || 'payment-proof').replace(/\.[^/.]+$/, '') || 'payment-proof'
  const compressedFile = new File([blob], `${baseName}.jpg`, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  })

  return {
    file: compressedFile,
    width: targetW,
    height: targetH,
    originalSize: file.size,
    compressedSize: compressedFile.size,
  }
}
