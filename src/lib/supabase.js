import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

export const BUS_MEDIA_BUCKET = 'bus-media'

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

/**
 * Upload an image to the `bus-media` storage bucket and return its public URL.
 */
export async function uploadToBusMedia(file, folder = 'buses') {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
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
