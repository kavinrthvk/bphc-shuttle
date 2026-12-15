import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Banknote,
  Eye,
  Headset,
  ImagePlus,
  Landmark,
  Loader2,
  Plus,
  Save,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { supabase, uploadToBusMedia } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { BITS_DOMAIN, isBitsEmail } from '../../lib/format'
import PersonAvatar from '../PersonAvatar'
import { SPLASH_SEEN_KEY } from '../SplashIntro'

const SPLASH_OPTIONS = [
  {
    value: 'tagline',
    label: 'Tagline',
    hint: 'Shows “Skip the cab hunt.” editorial reveal with the gliding shuttle bar.',
  },
  {
    value: 'live_count',
    label: 'Live Count',
    hint: 'Counts up total booked seats live (automatically falls back to Tagline while bookings are 0).',
  },
  {
    value: 'off',
    label: 'Off',
    hint: 'Skips the intro overlay so students land directly on the shuttle schedule.',
  },
]

const ROLE_OPTIONS = [
  {
    value: 'owner',
    short: 'OWNER',
    label: 'Owner — Full access (UPI, Routes, Team)',
  },
  {
    value: 'ops',
    short: 'OPS',
    label: 'Ops — Buses, Waitlist & Payment Verification',
  },
  {
    value: 'gate',
    short: 'GATE',
    label: 'Gate — Main Gate QR Check-In only',
  },
]

const ROLE_PILL_STYLE = {
  owner:
    'bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] border-[#B8DFCD] dark:border-[#10B981]/40',
  ops: 'bg-[#FEF3E2] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B] border-[#F5C26B] dark:border-[#F59E0B]/45',
  gate: 'bg-[#F6F5F0] dark:bg-[#22211F] text-[#4A4842] dark:text-[#D6D3C9] border-[#DFDDD4] dark:border-[#33322E]',
}

function normalizeContacts(raw) {
  if (!Array.isArray(raw)) return []
  return raw.map((c) => ({
    name: c?.name || '',
    role: c?.role || '',
    phone: c?.phone || '',
    avatar_url: c?.avatar_url || '',
  }))
}

function normalizeSplashModeValue(val) {
  const clean = typeof val === 'string' ? val.trim().toLowerCase() : ''
  return SPLASH_OPTIONS.some((o) => o.value === clean) ? clean : 'tagline'
}

export default function SettingsTeamTab({
  adminRole = 'owner',
  config,
  routes,
  admins,
  onReload,
  onToast,
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isOwner = adminRole === 'owner'

  // Splash Intro, Group Charter & Net Banking/Cash state (visible to owner & ops)
  const [splashMode, setSplashMode] = useState(() =>
    normalizeSplashModeValue(config?.splash_mode)
  )
  const [savingSplash, setSavingSplash] = useState(false)
  const [showLiveSeatCount, setShowLiveSeatCount] = useState(
    () => config?.show_live_seat_count === true
  )
  const [savingLiveSeatCount, setSavingLiveSeatCount] = useState(false)
  const [minGroupSize, setMinGroupSize] = useState(() =>
    String(Math.max(1, Number(config?.min_group_size) || 12))
  )
  const [savingMinGroup, setSavingMinGroup] = useState(false)

  const [enableNetbanking, setEnableNetbanking] = useState(
    () => config?.enable_netbanking !== false
  )
  const [bankAccountName, setBankAccountName] = useState(config?.bank_account_name || '')
  const [bankName, setBankName] = useState(config?.bank_name || '')
  const [bankAccountNumber, setBankAccountNumber] = useState(
    config?.bank_account_number || ''
  )
  const [bankIfsc, setBankIfsc] = useState((config?.bank_ifsc || '').toUpperCase())
  const [enableCash, setEnableCash] = useState(() => config?.enable_cash !== false)
  const [cashInstructions, setCashInstructions] = useState(
    config?.cash_payment_instructions ||
      'Pay exact cash to a shuttle coordinator on campus. Your ticket will be verified once cash is received.'
  )
  const [savingPaymentMethods, setSavingPaymentMethods] = useState(false)

  // Config state
  const [upiId, setUpiId] = useState(config?.upi_id || '')
  const [qrUrl, setQrUrl] = useState(config?.qr_url || '')
  const [waitlistWhatsappUrl, setWaitlistWhatsappUrl] = useState(
    config?.waitlist_whatsapp_url || ''
  )
  const [supportWhatsapp, setSupportWhatsapp] = useState(config?.support_whatsapp || '')
  const [refundPolicy, setRefundPolicy] = useState(config?.refund_policy || '')
  const [supportContacts, setSupportContacts] = useState(() =>
    normalizeContacts(config?.support_contacts)
  )
  const [defaultCoordName, setDefaultCoordName] = useState(
    config?.default_coordinator_name || ''
  )
  const [defaultCoordPhone, setDefaultCoordPhone] = useState(
    config?.default_coordinator_phone || ''
  )
  const [defaultCoordAvatar, setDefaultCoordAvatar] = useState(
    config?.default_coordinator_avatar || ''
  )

  const [savingConfig, setSavingConfig] = useState(false)
  const [savingContacts, setSavingContacts] = useState(false)
  const [uploadingQr, setUploadingQr] = useState(false)
  const [uploadingKey, setUploadingKey] = useState('')

  // Route editor state
  const [routeModal, setRouteModal] = useState(null) // null | 'new' | routeObj

  // Admin team state
  const [newAdminEmail, setNewAdminEmail] = useState('')
  const [newAdminRole, setNewAdminRole] = useState('ops')
  const [addingAdmin, setAddingAdmin] = useState(false)
  const [updatingRoleEmail, setUpdatingRoleEmail] = useState('')
  const [removingAdmin, setRemovingAdmin] = useState('')

  useEffect(() => {
    if (!config) return
    setSplashMode(normalizeSplashModeValue(config.splash_mode))
    setShowLiveSeatCount(config.show_live_seat_count === true)
    setMinGroupSize(String(Math.max(1, Number(config.min_group_size) || 12)))
    setEnableNetbanking(config.enable_netbanking !== false)
    setBankAccountName(config.bank_account_name || '')
    setBankName(config.bank_name || '')
    setBankAccountNumber(config.bank_account_number || '')
    setBankIfsc((config.bank_ifsc || '').toUpperCase())
    setEnableCash(config.enable_cash !== false)
    setCashInstructions(
      config.cash_payment_instructions ||
        'Pay exact cash to a shuttle coordinator on campus. Your ticket will be verified once cash is received.'
    )
    setUpiId(config.upi_id || '')
    setQrUrl(config.qr_url || '')
    setWaitlistWhatsappUrl(config.waitlist_whatsapp_url || '')
    setSupportWhatsapp(config.support_whatsapp || '')
    setRefundPolicy(config.refund_policy || '')
    setSupportContacts(normalizeContacts(config.support_contacts))
    setDefaultCoordName(config.default_coordinator_name || '')
    setDefaultCoordPhone(config.default_coordinator_phone || '')
    setDefaultCoordAvatar(config.default_coordinator_avatar || '')
  }, [config])

  const handleToggleShowLiveSeatCount = async () => {
    if (savingLiveSeatCount) return
    const nextValue = !showLiveSeatCount
    setShowLiveSeatCount(nextValue)
    setSavingLiveSeatCount(true)
    try {
      const { error } = await supabase
        .from('shuttle_config')
        .update({
          show_live_seat_count: nextValue,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) throw error
      onToast(
        nextValue
          ? 'Total seats booked counter shown on home top'
          : 'Total seats booked counter hidden on home top'
      )
      await onReload()
    } catch (err) {
      setShowLiveSeatCount(!nextValue)
      onToast(err?.message || 'Could not update total booked counter setting', 'error')
    } finally {
      setSavingLiveSeatCount(false)
    }
  }

  const handleSelectSplashMode = async (nextMode) => {
    if (savingSplash || nextMode === splashMode) return
    const previousMode = splashMode
    setSplashMode(nextMode)
    setSavingSplash(true)
    try {
      const { error } = await supabase
        .from('shuttle_config')
        .update({
          splash_mode: nextMode,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) throw error
      const opt = SPLASH_OPTIONS.find((o) => o.value === nextMode)
      onToast(`Splash Intro set to ${opt?.label || nextMode}`)
      await onReload()
    } catch (err) {
      setSplashMode(previousMode)
      onToast(err?.message || 'Could not update Splash Intro mode', 'error')
    } finally {
      setSavingSplash(false)
    }
  }

  const handlePreviewSplash = () => {
    try {
      sessionStorage.removeItem(SPLASH_SEEN_KEY)
    } catch {
      // ignore storage errors
    }
    navigate('/')
  }

  const handleSaveMinGroupSize = async (e) => {
    e.preventDefault()
    const parsed = Math.round(Number(minGroupSize))
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100) {
      onToast('Enter a valid minimum group size between 1 and 100', 'error')
      return
    }
    setSavingMinGroup(true)
    try {
      const { error } = await supabase
        .from('shuttle_config')
        .update({
          min_group_size: parsed,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) throw error
      setMinGroupSize(String(parsed))
      onToast(`Minimum group request size updated to ${parsed}+`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not update minimum group size', 'error')
    } finally {
      setSavingMinGroup(false)
    }
  }

  const handleSavePaymentMethods = async (e) => {
    e.preventDefault()
    setSavingPaymentMethods(true)
    try {
      const cleanIfsc = bankIfsc.trim().toUpperCase()
      const { error } = await supabase
        .from('shuttle_config')
        .update({
          enable_netbanking: Boolean(enableNetbanking),
          bank_account_name: bankAccountName.trim() || null,
          bank_name: bankName.trim() || null,
          bank_account_number: bankAccountNumber.trim() || null,
          bank_ifsc: cleanIfsc || null,
          enable_cash: Boolean(enableCash),
          cash_payment_instructions: cashInstructions.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) throw error
      setBankIfsc(cleanIfsc)
      onToast('Net Banking & Cash settings saved')
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not save Net Banking & Cash settings', 'error')
    } finally {
      setSavingPaymentMethods(false)
    }
  }

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingQr(true)
    try {
      const publicUrl = await uploadToBusMedia(file, 'qr')
      setQrUrl(publicUrl)
      onToast('UPI QR uploaded — click Save Settings to publish')
    } catch (err) {
      onToast(err?.message || 'Failed to upload QR image', 'error')
    } finally {
      setUploadingQr(false)
      e.target.value = ''
    }
  }

  const handleSaveConfig = async (e) => {
    e.preventDefault()
    setSavingConfig(true)
    try {
      const parsedMinGroup = Math.max(1, Math.round(Number(minGroupSize) || 12))
      const { error } = await supabase
        .from('shuttle_config')
        .update({
          upi_id: upiId.trim(),
          qr_url: qrUrl.trim(),
          waitlist_whatsapp_url: waitlistWhatsappUrl.trim(),
          support_whatsapp: supportWhatsapp.trim(),
          refund_policy: refundPolicy.trim(),
          splash_mode: splashMode,
          show_live_seat_count: showLiveSeatCount,
          min_group_size: parsedMinGroup,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
      if (error) throw error
      onToast('Shuttle settings saved')
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not save settings', 'error')
    } finally {
      setSavingConfig(false)
    }
  }

  const handleAddContactRow = () => {
    setSupportContacts((prev) => [
      ...prev,
      { name: '', role: 'Shuttle Organizer', phone: '', avatar_url: '' },
    ])
  }

  const handleUpdateContact = (idx, field, value) => {
    setSupportContacts((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    )
  }

  const handleRemoveContact = (idx) => {
    setSupportContacts((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleContactAvatarUpload = async (idx, e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingKey(`contact-${idx}`)
    try {
      const publicUrl = await uploadToBusMedia(file, 'avatars')
      handleUpdateContact(idx, 'avatar_url', publicUrl)
      onToast('Organizer photo uploaded — click Save Support & Coordinator')
    } catch (err) {
      onToast(err?.message || 'Failed to upload profile photo', 'error')
    } finally {
      setUploadingKey('')
      e.target.value = ''
    }
  }

  const handleDefaultCoordAvatarUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingKey('default-coord')
    try {
      const publicUrl = await uploadToBusMedia(file, 'avatars')
      setDefaultCoordAvatar(publicUrl)
      onToast('Coordinator photo uploaded — click Save Support & Coordinator')
    } catch (err) {
      onToast(err?.message || 'Failed to upload coordinator photo', 'error')
    } finally {
      setUploadingKey('')
      e.target.value = ''
    }
  }

  const handleSaveContactsAndCoordinator = async (e) => {
    e.preventDefault()
    setSavingContacts(true)
    try {
      const cleanedContacts = supportContacts
        .map((c) => ({
          name: c.name.trim(),
          role: c.role.trim(),
          phone: c.phone.replace(/\D/g, '').slice(0, 12),
          avatar_url: c.avatar_url.trim(),
        }))
        .filter((c) => c.name || c.phone)

      const { error } = await supabase
        .from('shuttle_config')
        .update({
          support_contacts: cleanedContacts,
          default_coordinator_name: defaultCoordName.trim(),
          default_coordinator_phone: defaultCoordPhone.replace(/\D/g, '').slice(0, 12),
          default_coordinator_avatar: defaultCoordAvatar.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)

      if (error) throw error
      onToast('Support organizers & default Gate Coordinator saved')
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not save support contacts', 'error')
    } finally {
      setSavingContacts(false)
    }
  }

  const handleAddAdmin = async (e) => {
    e.preventDefault()
    const clean = newAdminEmail.trim().toLowerCase()
    if (!isBitsEmail(clean)) {
      onToast(`Admin email must end with @${BITS_DOMAIN}`, 'error')
      return
    }
    setAddingAdmin(true)
    try {
      const { error } = await supabase.from('admin_users').insert({
        email: clean,
        role: newAdminRole,
        added_by: user?.email || null,
      })
      if (error) throw error
      setNewAdminEmail('')
      onToast(`Added ${clean} as ${newAdminRole.toUpperCase()}`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not add admin', 'error')
    } finally {
      setAddingAdmin(false)
    }
  }

  const handleChangeRole = async (email, nextRole) => {
    if (email.toLowerCase() === user?.email?.toLowerCase()) {
      onToast('You cannot change your own role here', 'error')
      return
    }
    setUpdatingRoleEmail(email)
    try {
      const { error } = await supabase
        .from('admin_users')
        .update({ role: nextRole })
        .eq('email', email)
      if (error) throw error
      onToast(`Updated ${email} to ${nextRole.toUpperCase()}`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not update role', 'error')
    } finally {
      setUpdatingRoleEmail('')
    }
  }

  const handleRemoveAdmin = async (email) => {
    if (admins.length <= 1) {
      onToast('At least one admin must remain', 'error')
      return
    }
    if (email.toLowerCase() === user?.email?.toLowerCase()) {
      onToast('You cannot remove your own active admin account here', 'error')
      return
    }
    setRemovingAdmin(email)
    try {
      const { error } = await supabase.from('admin_users').delete().eq('email', email)
      if (error) throw error
      onToast(`Removed ${email} from team`)
      await onReload()
    } catch (err) {
      onToast(err?.message || 'Could not remove admin', 'error')
    } finally {
      setRemovingAdmin('')
    }
  }

  const inputCls =
    'w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] text-[#141413] dark:text-[#F4F2EC] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]'
  const labelCls = 'block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1'

  const activeSplashOption =
    SPLASH_OPTIONS.find((opt) => opt.value === splashMode) || SPLASH_OPTIONS[0]

  return (
    <div className="space-y-5">
      {/* 0. Splash Intro (Visible to Owner & Ops) */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926] flex items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981]" />
              <span>Splash Intro</span>
            </h3>
            <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              2-second full-screen welcome overlay shown once per session on{' '}
              <code className="font-mono-tabular">/</code>.
            </p>
          </div>

          <button
            id="btn-preview-splash"
            type="button"
            onClick={handlePreviewSplash}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] text-[#141413] dark:text-[#F4F2EC] text-[12px] font-semibold px-3 py-1.5 transition cursor-pointer"
            title="Clear session flag and preview the Splash Intro on /"
          >
            <Eye className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981]" />
            <span>Preview</span>
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div
            role="radiogroup"
            aria-label="Splash Intro mode"
            className="bg-[#ECEAE3] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-1 rounded-xl grid grid-cols-3 gap-1"
          >
            {SPLASH_OPTIONS.map((opt) => {
              const active = splashMode === opt.value
              return (
                <button
                  key={opt.value}
                  id={`splash-mode-${opt.value}`}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={savingSplash}
                  onClick={() => handleSelectSplashMode(opt.value)}
                  className={`rounded-lg py-2 px-2.5 text-[12.5px] font-semibold transition cursor-pointer disabled:opacity-70 ${
                    active
                      ? 'bg-[#141413] dark:bg-[#F4F2EC] text-white dark:text-[#141413] shadow-xs'
                      : 'text-[#5C5A52] dark:text-[#9C9990] hover:text-[#141413] dark:hover:text-[#F4F2EC]'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-[12px] text-[#6B6860] dark:text-[#9C9990]">
            <span>{activeSplashOption.hint}</span>
            {savingSplash && (
              <span className="shrink-0 inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Saving...</span>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 0a. Home Top Total Seats Booked Counter (Visible to Owner & Ops) */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="label-show-live-seat-count"
              className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC] flex items-center gap-2"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  showLiveSeatCount
                    ? 'bg-[#0F6E4A] dark:bg-[#10B981] animate-pulse'
                    : 'bg-[#A6A298] dark:bg-[#5E5C55]'
                }`}
              />
              <span>Show Total Seats Booked at Top of Home Page</span>
            </h3>
            <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              Controls only the global total bookings pill at the top of{' '}
              <code className="font-mono-tabular">/</code>. Per-bus live seat counts are toggled
              independently in Buses or Live Board.
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2.5">
            {savingLiveSeatCount ? (
              <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[#0F6E4A] dark:text-[#10B981]">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Saving</span>
              </span>
            ) : (
              <span
                className={`font-mono-tabular text-[11px] font-bold uppercase tracking-[0.04em] px-2 py-0.5 rounded-full border ${
                  showLiveSeatCount
                    ? 'bg-[#E8F5EE] dark:bg-[#10B981]/15 border-[#CBE7D7] dark:border-[#10B981]/35 text-[#0F6E4A] dark:text-[#10B981]'
                    : 'bg-[#F6F5F0] dark:bg-[#22211F] border-[#E4E2DA] dark:border-[#2A2926] text-[#78756C] dark:text-[#9C9990]'
                }`}
              >
                {showLiveSeatCount ? 'Shown' : 'Hidden'}
              </span>
            )}

            <button
              id="toggle-show-live-seat-count"
              type="button"
              role="switch"
              aria-labelledby="label-show-live-seat-count"
              aria-checked={showLiveSeatCount}
              disabled={savingLiveSeatCount}
              onClick={handleToggleShowLiveSeatCount}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-60 ${
                showLiveSeatCount
                  ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981]'
                  : 'bg-[#DFDDD4] dark:bg-[#2E2D2A] border-[#D0CEC4] dark:border-[#3A3935]'
              }`}
            >
              <span
                className={`inline-block h-4.5 w-4.5 rounded-full bg-white dark:bg-[#0E0E0D] shadow-xs transition-transform ${
                  showLiveSeatCount ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* 0b. Group Charter Minimum Size (Visible to Owner & Ops) */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926]">
          <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981]" />
            <span>Minimum Group Request Size</span>
          </h3>
          <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
            Updates the Group Charter card heading and form minimum live on{' '}
            <code className="font-mono-tabular">/</code>.
          </p>
        </div>

        <form
          onSubmit={handleSaveMinGroupSize}
          className="p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        >
          <div className="flex-1 max-w-[240px]">
            <label htmlFor="input-min-group-size" className={labelCls}>
              Minimum Passengers (min_group_size)
            </label>
            <input
              id="input-min-group-size"
              type="number"
              min={1}
              max={100}
              required
              value={minGroupSize}
              onChange={(e) => setMinGroupSize(e.target.value)}
              className={`${inputCls} font-mono-tabular font-bold text-[15px]`}
            />
          </div>

          <button
            type="submit"
            disabled={savingMinGroup}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-50 text-white dark:text-[#141413] font-semibold text-[13px] px-4 py-2.5 transition cursor-pointer"
          >
            {savingMinGroup ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Save Minimum</span>
          </button>
        </form>
      </section>

      {/* 0c. Net Banking & Cash Payment Options (Visible to Owner & Ops) */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926]">
          <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC] flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981]" />
            <span>Net Banking &amp; Cash</span>
          </h3>
          <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
            Toggle Net Banking and Cash payment tabs in the booking modal and edit live transfer details.
          </p>
        </div>

        <form onSubmit={handleSavePaymentMethods} className="p-4 space-y-5">
          {/* Net Banking Toggle + Bank Details */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF9F5] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC]">
                  Enable Net Banking
                </p>
                <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990]">
                  Shows the Net Banking tab alongside UPI QR with bank transfer details &amp; receipt upload.
                </p>
              </div>
              <button
                id="toggle-enable-netbanking"
                type="button"
                role="switch"
                aria-checked={enableNetbanking}
                onClick={() => setEnableNetbanking((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  enableNetbanking
                    ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981]'
                    : 'bg-[#DFDDD4] dark:bg-[#2E2D2A] border-[#D0CEC4] dark:border-[#3A3935]'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 rounded-full bg-white dark:bg-[#0E0E0D] shadow-xs transition-transform ${
                    enableNetbanking ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="input-bank-account-name" className={labelCls}>
                  Account Holder Name
                </label>
                <input
                  id="input-bank-account-name"
                  type="text"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="Aaryan Iyer"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="input-bank-name" className={labelCls}>
                  Bank Name
                </label>
                <input
                  id="input-bank-name"
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="State Bank of India"
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="input-bank-account-number" className={labelCls}>
                  Account Number
                </label>
                <input
                  id="input-bank-account-number"
                  type="text"
                  inputMode="numeric"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value.replace(/\s+/g, ''))}
                  placeholder="123456789012"
                  className={`${inputCls} font-mono-tabular`}
                />
              </div>

              <div>
                <label htmlFor="input-bank-ifsc" className={labelCls}>
                  IFSC Code
                </label>
                <input
                  id="input-bank-ifsc"
                  type="text"
                  maxLength={15}
                  value={bankIfsc}
                  onChange={(e) => setBankIfsc(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="SBIN0021093"
                  className={`${inputCls} font-mono-tabular uppercase`}
                />
              </div>
            </div>
          </div>

          {/* Cash Toggle + Instructions */}
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#2A2926] space-y-3.5">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF9F5] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[#141413] dark:text-[#F4F2EC] flex items-center gap-1.5">
                  <Banknote className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
                  <span>Enable Cash Payments</span>
                </p>
                <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990]">
                  Allows students to reserve a pending cash request without uploading a screenshot.
                </p>
              </div>
              <button
                id="toggle-enable-cash"
                type="button"
                role="switch"
                aria-checked={enableCash}
                onClick={() => setEnableCash((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  enableCash
                    ? 'bg-[#0F6E4A] dark:bg-[#10B981] border-[#0F6E4A] dark:border-[#10B981]'
                    : 'bg-[#DFDDD4] dark:bg-[#2E2D2A] border-[#D0CEC4] dark:border-[#3A3935]'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 rounded-full bg-white dark:bg-[#0E0E0D] shadow-xs transition-transform ${
                    enableCash ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div>
              <label htmlFor="input-cash-instructions" className={labelCls}>
                Cash Instructions
              </label>
              <textarea
                id="input-cash-instructions"
                rows={3}
                value={cashInstructions}
                onChange={(e) => setCashInstructions(e.target.value)}
                placeholder="Pay exact cash to a shuttle coordinator on campus. Your ticket will be verified once cash is received."
                className={`${inputCls} leading-relaxed`}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPaymentMethods}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-50 text-white dark:text-[#141413] font-semibold text-[13.5px] px-5 py-2.5 transition cursor-pointer"
            >
              {savingPaymentMethods ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Net Banking &amp; Cash</span>
            </button>
          </div>
        </form>
      </section>

      {isOwner && (
        <>
      {/* 1. Payment, WhatsApp & Policy Config */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926]">
          <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC]">
            UPI Payment, WhatsApp &amp; Refund Policy
          </h3>
          <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990]">
            Updates live across the booking modal, waitlist screen, and footer.
          </p>
        </div>

        <form onSubmit={handleSaveConfig} className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>UPI ID</label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="bphcshuttle@upi"
                className={`${inputCls} font-mono-tabular`}
              />
            </div>

            <div>
              <label className={labelCls}>Support WhatsApp (number or link)</label>
              <input
                type="text"
                value={supportWhatsapp}
                onChange={(e) => setSupportWhatsapp(e.target.value)}
                placeholder="919876543210 or https://wa.me/..."
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Waitlist WhatsApp Group Invite Link</label>
            <input
              type="url"
              value={waitlistWhatsappUrl}
              onChange={(e) => setWaitlistWhatsappUrl(e.target.value)}
              placeholder="https://chat.whatsapp.com/..."
              className={inputCls}
            />
          </div>

          {/* UPI QR Upload */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC]">
                Custom UPI QR Image (optional — auto-generates from UPI ID if blank)
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F5EE] dark:bg-[#10B981]/15 hover:bg-[#D9EFE2] dark:hover:bg-[#10B981]/25 border border-[#B8DFCD] dark:border-[#10B981]/40 text-[#0F6E4A] dark:text-[#10B981] text-[12px] font-semibold px-3 py-1 cursor-pointer transition">
                {uploadingQr ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span>{uploadingQr ? 'Uploading...' : 'Upload QR'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingQr}
                  onChange={handleQrUpload}
                  className="hidden"
                />
              </label>
            </div>

            {qrUrl && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F6F5F0] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926]">
                <div className="bg-white p-1.5 rounded-lg border border-[#E4E2DA] shrink-0">
                  <img
                    src={qrUrl}
                    alt="Uploaded UPI QR"
                    className="w-14 h-14 rounded object-contain bg-white"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono-tabular text-[11.5px] text-[#5C5A52] dark:text-[#9C9990] truncate">
                    {qrUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => setQrUrl('')}
                    className="mt-1 text-[12px] font-semibold text-[#C93B3B] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    Remove custom QR (use auto-generated)
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className={labelCls}>Refund Policy</label>
            <textarea
              rows={3}
              value={refundPolicy}
              onChange={(e) => setRefundPolicy(e.target.value)}
              placeholder="100% full refund if a bus slot is cancelled by the organizers."
              className={`${inputCls} leading-relaxed`}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-50 text-white dark:text-[#141413] font-semibold text-[13.5px] px-5 py-2.5 transition cursor-pointer"
            >
              {savingConfig ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Settings</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Support Organizers (/support) & Default Gate Coordinator */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926] flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC] flex items-center gap-1.5">
              <Headset className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981]" />
              <span>Support Organizers &amp; Default Gate Coordinator</span>
            </h3>
            <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
              Shown on <code className="font-mono-tabular">/support</code>, Boarding Pass coordinator cards, and Verification stamps.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddContactRow}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] text-[12px] font-semibold px-3 py-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Organizer</span>
          </button>
        </div>

        <form onSubmit={handleSaveContactsAndCoordinator} className="p-4 space-y-5">
          {/* Organizers List */}
          <div className="space-y-3">
            <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#78756C] dark:text-[#9C9990]">
              Talk to Organizers ({supportContacts.length})
            </p>

            {supportContacts.length === 0 ? (
              <p className="text-[12.5px] text-[#6B6860] dark:text-[#9C9990] rounded-xl border border-dashed border-[#DFDDD4] dark:border-[#2E2D2A] p-4 text-center">
                No support organizers added yet. Click &ldquo;Add Organizer&rdquo; to add up to 3 campus coordinators with profile photos and WhatsApp numbers.
              </p>
            ) : (
              <div className="space-y-3">
                {supportContacts.map((contact, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#FAF9F5] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <PersonAvatar
                          src={contact.avatar_url}
                          name={contact.name || `O${idx + 1}`}
                          size="sm"
                        />
                        <label className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#1E1E1C] border border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC] text-[#141413] dark:text-[#F4F2EC] text-[11.5px] font-semibold px-2.5 py-1.5 cursor-pointer transition">
                          {uploadingKey === `contact-${idx}` ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3 h-3" />
                          )}
                          <span>
                            {uploadingKey === `contact-${idx}`
                              ? 'Uploading...'
                              : contact.avatar_url
                                ? 'Change Photo'
                                : 'Upload Photo'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingKey === `contact-${idx}`}
                            onChange={(e) => handleContactAvatarUpload(idx, e)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveContact(idx)}
                        className="p-1.5 rounded-lg text-[#8A877E] dark:text-[#7E7B73] hover:text-[#C93B3B] dark:hover:text-[#F87171] hover:bg-[#FDECEC] dark:hover:bg-[#C93B3B]/15 transition cursor-pointer"
                        aria-label="Remove organizer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                          Name
                        </label>
                        <input
                          type="text"
                          value={contact.name}
                          onChange={(e) => handleUpdateContact(idx, 'name', e.target.value)}
                          placeholder="Ishit"
                          className={`${inputCls} !py-1.5 text-[13px]`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                          Role
                        </label>
                        <input
                          type="text"
                          value={contact.role}
                          onChange={(e) => handleUpdateContact(idx, 'role', e.target.value)}
                          placeholder="Fleet & Operations"
                          className={`${inputCls} !py-1.5 text-[13px]`}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                          10-Digit WhatsApp
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          value={contact.phone}
                          onChange={(e) =>
                            handleUpdateContact(
                              idx,
                              'phone',
                              e.target.value.replace(/\D/g, '').slice(0, 12)
                            )
                          }
                          placeholder="9876543210"
                          className={`${inputCls} !py-1.5 font-mono-tabular text-[13px]`}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Default Gate Coordinator */}
          <div className="pt-4 border-t border-[#EFECE4] dark:border-[#2A2926] space-y-3">
            <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#78756C] dark:text-[#9C9990] flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#0F6E4A] dark:text-[#10B981]" />
              <span>Default Main Gate Coordinator (Fallback for all buses)</span>
            </p>

            <div className="rounded-xl bg-[#FAF9F5] dark:bg-[#121211] border border-[#E4E2DA] dark:border-[#2A2926] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <PersonAvatar
                    src={defaultCoordAvatar}
                    name={defaultCoordName || 'GC'}
                    size="sm"
                  />
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#1E1E1C] border border-[#DFDDD4] dark:border-[#2A2926] hover:border-[#141413] dark:hover:border-[#F4F2EC] text-[#141413] dark:text-[#F4F2EC] text-[11.5px] font-semibold px-2.5 py-1.5 cursor-pointer transition">
                    {uploadingKey === 'default-coord' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3 h-3" />
                    )}
                    <span>
                      {uploadingKey === 'default-coord'
                        ? 'Uploading...'
                        : defaultCoordAvatar
                          ? 'Change Photo'
                          : 'Upload Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingKey === 'default-coord'}
                      onChange={handleDefaultCoordAvatarUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {defaultCoordAvatar && (
                  <button
                    type="button"
                    onClick={() => setDefaultCoordAvatar('')}
                    className="text-[11.5px] font-semibold text-[#C93B3B] dark:text-[#F87171] hover:underline cursor-pointer"
                  >
                    Remove photo
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                    Coordinator Name
                  </label>
                  <input
                    type="text"
                    value={defaultCoordName}
                    onChange={(e) => setDefaultCoordName(e.target.value)}
                    placeholder="Ishit"
                    className={`${inputCls} !py-1.5 text-[13px]`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                    10-Digit Phone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={defaultCoordPhone}
                    onChange={(e) =>
                      setDefaultCoordPhone(e.target.value.replace(/\D/g, '').slice(0, 12))
                    }
                    placeholder="9876543210"
                    className={`${inputCls} !py-1.5 font-mono-tabular text-[13px]`}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingContacts || Boolean(uploadingKey)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-50 text-white dark:text-[#141413] font-semibold text-[13.5px] px-5 py-2.5 transition cursor-pointer"
            >
              {savingContacts ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Support &amp; Coordinator</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Routes & Drop Stops */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926] flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC]">
              Routes &amp; Drop Stops
            </h3>
            <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990]">
              Controls route tabs on the home page and drop-stop options in booking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRouteModal('new')}
            className="inline-flex items-center gap-1 rounded-xl bg-[#0F6E4A] dark:bg-[#10B981] hover:bg-[#0B5A3C] dark:hover:bg-[#059669] text-white dark:text-[#0E0E0D] text-[12.5px] font-semibold px-3 py-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Route</span>
          </button>
        </div>

        <div className="divide-y divide-[#F1EFE8] dark:divide-[#232220]">
          {routes.map((route) => (
            <div key={route.id} className="p-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-[14.5px] text-[#141413] dark:text-[#F4F2EC]">
                    {route.name}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-bold bg-[#F6F5F0] dark:bg-[#22211F] border border-[#E4E2DA] dark:border-[#2A2926] text-[#141413] dark:text-[#F4F2EC] px-2 py-0.5 rounded">
                    BPHC → {route.code}
                  </span>
                  {!route.is_active && (
                    <span className="font-mono-tabular text-[10.5px] uppercase text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FDECEC] dark:bg-[#C93B3B]/15 px-2 py-0.5 rounded-full">
                      Hidden
                    </span>
                  )}
                </div>
                {route.subtitle && (
                  <p className="text-[12.5px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
                    {route.subtitle}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(route.stops || []).map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-[#FAF9F5] dark:bg-[#1E1E1C] border border-[#E4E2DA] dark:border-[#2A2926] px-2.5 py-0.5 text-[11.5px] text-[#4A4842] dark:text-[#B8B5AC]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRouteModal(route)}
                className="shrink-0 rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] px-3 py-1.5 text-[12.5px] font-semibold text-[#141413] dark:text-[#F4F2EC] cursor-pointer"
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Manage Admins & Roles (Owner Only) */}
      <section className="bg-white dark:bg-[#171716] rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] overflow-hidden">
        <div className="px-4 py-3.5 bg-[#FAF9F5] dark:bg-[#1C1C1A] border-b border-[#ECEAE3] dark:border-[#2A2926]">
          <h3 className="font-bold text-[15px] text-[#141413] dark:text-[#F4F2EC] flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#0F6E4A] dark:text-[#10B981]" />
            <span>Organizer Team &amp; Roles (admin_users)</span>
          </h3>
          <p className="text-[12px] text-[#6B6860] dark:text-[#9C9990] mt-0.5">
            Assign <span className="font-mono-tabular">@{BITS_DOMAIN}</span> accounts to{' '}
            <strong className="text-[#141413] dark:text-[#F4F2EC]">Owner</strong>,{' '}
            <strong className="text-[#141413] dark:text-[#F4F2EC]">Ops</strong>, or{' '}
            <strong className="text-[#141413] dark:text-[#F4F2EC]">Gate</strong> tiers.
          </p>
        </div>

        <div className="p-4 space-y-4">
          <form onSubmit={handleAddAdmin} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                  BITS Email
                </label>
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder={`volunteer@${BITS_DOMAIN}`}
                  className={`${inputCls} font-mono-tabular text-[13px]`}
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#5C5A52] dark:text-[#B8B5AC] mb-1">
                  Access Tier
                </label>
                <select
                  id="select-new-admin-role"
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value)}
                  className={`${inputCls} text-[13px] font-medium`}
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={addingAdmin}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] disabled:opacity-50 text-white dark:text-[#141413] font-semibold text-[13px] px-4 py-2 transition cursor-pointer"
              >
                {addingAdmin ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                <span>Add Team Member</span>
              </button>
            </div>
          </form>

          <div className="divide-y divide-[#F1EFE8] dark:divide-[#232220] border border-[#ECEAE3] dark:border-[#2A2926] rounded-xl overflow-hidden">
            {admins.map((adm) => {
              const isSelf = adm.email?.toLowerCase() === user?.email?.toLowerCase()
              const currentRole = String(adm.role || 'gate').toLowerCase()
              const pillStyle = ROLE_PILL_STYLE[currentRole] || ROLE_PILL_STYLE.gate
              const isUpdating = updatingRoleEmail === adm.email

              return (
                <div
                  key={adm.email}
                  className="px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-[#171716] text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="font-mono-tabular font-semibold text-[#141413] dark:text-[#F4F2EC] truncate">
                      {adm.email}
                      {isSelf && (
                        <span className="ml-2 font-sans text-[10.5px] font-semibold bg-[#E8F5EE] dark:bg-[#10B981]/15 text-[#0F6E4A] dark:text-[#10B981] px-2 py-0.5 rounded-full">
                          You
                        </span>
                      )}
                    </p>
                    {adm.added_by && (
                      <p className="text-[11px] text-[#8A877E] dark:text-[#7E7B73] mt-0.5">
                        Added by {adm.added_by}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isSelf ? (
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 font-mono-tabular text-[11px] font-bold uppercase ${pillStyle}`}
                        title="You cannot demote or remove your own Owner account"
                      >
                        {currentRole} · Locked
                      </span>
                    ) : (
                      <>
                        <div className="relative flex items-center">
                          <select
                            aria-label={`Role for ${adm.email}`}
                            disabled={isUpdating || removingAdmin === adm.email}
                            value={currentRole}
                            onChange={(e) => handleChangeRole(adm.email, e.target.value)}
                            className="rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#FAF9F5] dark:bg-[#1E1E1C] hover:border-[#141413] dark:hover:border-[#F4F2EC] focus:bg-white dark:focus:bg-[#141413] px-2.5 py-1.5 text-[12px] font-semibold text-[#141413] dark:text-[#F4F2EC] cursor-pointer disabled:opacity-50 max-w-[230px]"
                          >
                            {ROLE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {isUpdating && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F6E4A] dark:text-[#10B981] ml-1.5" />
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={removingAdmin === adm.email || isUpdating}
                          onClick={() => handleRemoveAdmin(adm.email)}
                          className="p-1.5 rounded-lg text-[#8A877E] dark:text-[#7E7B73] hover:text-[#C93B3B] dark:hover:text-[#F87171] hover:bg-[#FDECEC] dark:hover:bg-[#C93B3B]/15 transition cursor-pointer disabled:opacity-50"
                          aria-label={`Remove ${adm.email}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {routeModal && (
        <RouteEditorModal
          route={routeModal === 'new' ? null : routeModal}
          nextOrder={routes.length + 1}
          onClose={() => setRouteModal(null)}
          onSaved={async (msg) => {
            setRouteModal(null)
            onToast(msg)
            await onReload()
          }}
        />
      )}
        </>
      )}
    </div>
  )
}

function RouteEditorModal({ route, nextOrder, onClose, onSaved }) {
  const isEdit = Boolean(route?.id)
  const [id, setId] = useState(route?.id || '')
  const [code, setCode] = useState(route?.code || '')
  const [name, setName] = useState(route?.name || '')
  const [subtitle, setSubtitle] = useState(route?.subtitle || '')
  const [sortOrder, setSortOrder] = useState(route?.sort_order ?? nextOrder)
  const [isActive, setIsActive] = useState(route?.is_active ?? true)
  const [stops, setStops] = useState(Array.isArray(route?.stops) ? route.stops : [])
  const [newStop, setNewStop] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const addStop = () => {
    const clean = newStop.trim()
    if (!clean) return
    if (!stops.includes(clean)) setStops((prev) => [...prev, clean])
    setNewStop('')
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const cleanId = (isEdit ? route.id : id || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
    if (!cleanId || !name.trim() || !code.trim()) {
      setError('Route ID, Name, and Code are required.')
      return
    }
    if (stops.length === 0) {
      setError('Add at least one drop stop.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const payload = {
        id: cleanId,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        subtitle: subtitle.trim(),
        stops,
        sort_order: Number(sortOrder) || 1,
        is_active: isActive,
      }
      const { error: err } = await supabase.from('shuttle_routes').upsert(payload)
      if (err) throw err
      await onSaved(isEdit ? `Updated route ${payload.name}` : `Added route ${payload.name}`)
    } catch (err) {
      setError(err?.message || 'Failed to save route.')
    } finally {
      setSaving(false)
    }
  }

  const inputCls =
    'w-full rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-white dark:bg-[#1E1E1C] text-[#141413] dark:text-[#F4F2EC] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#141413] dark:focus:border-[#F4F2EC]'
  const labelCls = 'block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141413]/55 dark:bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[440px] bg-white dark:bg-[#171716] rounded-t-3xl sm:rounded-2xl border border-[#E4E2DA] dark:border-[#2A2926] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#EFECE4] dark:border-[#2A2926] flex items-center justify-between">
          <h3 className="text-[17px] font-bold text-[#141413] dark:text-[#F4F2EC]">
            {isEdit ? `Edit Route: ${route.name}` : 'Add Shuttle Route'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6860] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-3.5">
          {error && (
            <div className="rounded-xl bg-[#FDECEC] dark:bg-[#C93B3B]/15 border border-[#F2C2C2] dark:border-[#C93B3B]/40 px-3 py-2 text-[12.5px] text-[#B91C1C] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Route Slug ID</label>
              <input
                type="text"
                required
                disabled={isEdit}
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="gachibowli"
                className={`${inputCls} font-mono-tabular text-[13px] disabled:bg-[#F6F5F0] dark:disabled:bg-[#121211]`}
              />
            </div>
            <div>
              <label className={labelCls}>Pass Code (3–4 chars)</label>
              <input
                type="text"
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="HYD"
                className={`${inputCls} font-mono-tabular text-[13px] uppercase`}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Display Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="RGIA Airport"
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className={labelCls}>Subtitle</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Direct via ORR"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Order</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className={`${inputCls} font-mono-tabular`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#4A4842] dark:text-[#B8B5AC] mb-1.5">
              Drop Stops
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {stops.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-full bg-[#F6F5F0] dark:bg-[#22211F] border border-[#DFDDD4] dark:border-[#2A2926] px-2.5 py-1 text-[12px] text-[#141413] dark:text-[#F4F2EC]"
                >
                  <span>{s}</span>
                  <button
                    type="button"
                    onClick={() => setStops((prev) => prev.filter((item) => item !== s))}
                    className="text-[#78756C] dark:text-[#9C9990] hover:text-[#C93B3B] dark:hover:text-[#F87171] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newStop}
                onChange={(e) => setNewStop(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addStop()
                  }
                }}
                placeholder="Add stop (e.g. RGIA Airport Terminal)"
                className={`${inputCls} !py-1.5 text-[13px] flex-1`}
              />
              <button
                type="button"
                onClick={addStop}
                className="rounded-xl border border-[#DFDDD4] dark:border-[#2A2926] bg-[#F6F5F0] dark:bg-[#22211F] hover:bg-[#ECEAE3] dark:hover:bg-[#2A2926] text-[#141413] dark:text-[#F4F2EC] px-3 py-1.5 text-[12.5px] font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-[13px] font-medium text-[#141413] dark:text-[#F4F2EC] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#0F6E4A] dark:accent-[#10B981]"
            />
            <span>Active (visible to students)</span>
          </label>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-[13.5px] font-semibold text-[#5C5A52] dark:text-[#9C9990] hover:bg-[#F6F5F0] dark:hover:bg-[#22211F] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] dark:bg-[#F4F2EC] hover:bg-[#262624] dark:hover:bg-[#E7E4DC] text-white dark:text-[#141413] font-semibold text-[13.5px] px-5 py-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Route</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
