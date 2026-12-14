import { createClient } from '@supabase/supabase-js'
import {
  MAX_PAYMENT_PROOF_BYTES,
  compressPaymentProofImage,
  validatePaymentProofFile,
} from './imageCompression'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

export const BUS_MEDIA_BUCKET = 'bus-media'
export const PAYMENT_PROOFS_BUCKET = 'payment-proofs'
export { MAX_PAYMENT_PROOF_BYTES }

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
)

function extractFileExt(file) {
  const fromName = (file?.name || '').split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (fromName && fromName.length <= 5 && fromName !== (file?.name || '').toLowerCase()) {
    return fromName
  }
  const fromMime = (file?.type || '').split('/')[1]?.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (fromMime === 'jpeg') return 'jpg'
  return fromMime || 'jpg'
}

/**
 * Upload an image to the public `bus-media` storage bucket and return its public URL.
 */
export async function uploadToBusMedia(file, folder = 'buses') {
  const ext = extractFileExt(file)
  const safeBase = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .slice(0, 32)
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const path = `${folder}/${unique}-${safeBase || 'photo'}.${ext || 'jpg'}`

  const { error: uploadError } = await supabase.storage
    .from(BUS_MEDIA_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    })

  if (uploadError) {
    throw uploadError
  }

  const { data } = supabase.storage.from(BUS_MEDIA_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/**
 * Compress (if not already compressed) and upload a payment screenshot to the private
 * `payment-proofs` bucket at `${userId}/${Date.now()}.jpg`.
 * Returns the storage path (to be passed as `p_payment_proof_url` to `book_seat`).
 */
export async function uploadPaymentProof(
  file,
  userId,
  { alreadyCompressed = false, onStage } = {}
) {
  const validationError = validatePaymentProofFile(file)
  if (validationError) {
    throw new Error(validationError)
  }
  if (!userId) {
    throw new Error('You must be signed in to upload a payment screenshot.')
  }

  let fileToUpload = file
  if (!alreadyCompressed) {
    onStage?.('compressing')
    const result = await compressPaymentProofImage(file)
    fileToUpload = result.file
  }

  onStage?.('uploading')
  const ext = extractFileExt(fileToUpload) || 'jpg'
  const path = `${userId}/${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from(PAYMENT_PROOFS_BUCKET)
    .upload(path, fileToUpload, {
      cacheControl: '3600',
      upsert: false,
      contentType: fileToUpload.type || 'image/jpeg',
    })

  if (uploadError) {
    throw uploadError
  }

  return path
}

/**
 * Generate a temporary signed URL for a private payment proof path.
 */
export async function createPaymentProofSignedUrl(path, expiresInSeconds = 3600) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path

  const { data, error } = await supabase.storage
    .from(PAYMENT_PROOFS_BUCKET)
    .createSignedUrl(path, expiresInSeconds)

  if (error) {
    throw error
  }
  return data?.signedUrl || ''
}
