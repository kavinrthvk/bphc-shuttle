import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  ACCENT_TINTS,
  COACH_GALLERY_OPTIONS,
  DEFAULT_BRAND,
  DEMO_PRESETS,
  DEMO_STORAGE_KEY,
  PRESET_ORDER,
  createDefaultStorefront,
  createInitialDemoState,
  generatePassCode,
  getAccentById,
} from '../data/demoPresets'

const DemoContext = createContext(null)

function readPresetFromUrl() {
  if (typeof window === 'undefined') return ''
  try {
    const params = new URLSearchParams(window.location.search)
    const p = (params.get('preset') || '').trim().toLowerCase()
    return PRESET_ORDER.includes(p) ? p : ''
  } catch {
    return ''
  }
}

function readStoredState() {
  const urlPreset = readPresetFromUrl()
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY)
    if (!raw) return createInitialDemoState(urlPreset || 'treks')
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 6) {
      return createInitialDemoState(urlPreset || 'treks')
    }

    const base = createInitialDemoState('treks')
    const activePresetId =
      urlPreset || (PRESET_ORDER.includes(parsed.activePresetId) ? parsed.activePresetId : 'treks')

    const tripsByPreset = { ...base.tripsByPreset }
    const bookingsByPreset = { ...base.bookingsByPreset }
    const showLiveSeatCountByPreset = { ...base.showLiveSeatCountByPreset }
    const myPassIdsByPreset = { ...base.myPassIdsByPreset }
    const storefrontByPreset = { ...base.storefrontByPreset }

    for (const id of PRESET_ORDER) {
      if (Array.isArray(parsed.tripsByPreset?.[id])) {
        tripsByPreset[id] = parsed.tripsByPreset[id]
      }
      if (Array.isArray(parsed.bookingsByPreset?.[id])) {
        bookingsByPreset[id] = parsed.bookingsByPreset[id]
      }
      if (typeof parsed.showLiveSeatCountByPreset?.[id] === 'boolean') {
        showLiveSeatCountByPreset[id] = parsed.showLiveSeatCountByPreset[id]
      }
      if (Array.isArray(parsed.myPassIdsByPreset?.[id])) {
        myPassIdsByPreset[id] = parsed.myPassIdsByPreset[id]
      }
      const defStore = createDefaultStorefront(id)
      const savedStore = parsed.storefrontByPreset?.[id]
      if (savedStore && typeof savedStore === 'object') {
        const merged = { ...defStore, ...savedStore }
        if (typeof merged.heroVideoUrl === 'string' && merged.heroVideoUrl.startsWith('blob:')) {
          merged.heroVideoUrl = defStore.heroVideoUrl
        }
        merged.heroMediaType = merged.heroMediaType === 'photo' ? 'photo' : 'video'
        storefrontByPreset[id] = merged
      }
    }

    const rawAccentId = parsed.brand?.accentId
    const safeAccentId = ACCENT_TINTS.some((t) => t.id === rawAccentId)
      ? rawAccentId
      : DEFAULT_BRAND.accentId

    return {
      version: 6,
      brand: {
        name: String(parsed.brand?.name || base.brand.name).slice(0, 32),
        tagline: String(parsed.brand?.tagline || base.brand.tagline).slice(0, 72),
        logoInitials: String(parsed.brand?.logoInitials || '').slice(0, 3),
        logoImage: typeof parsed.brand?.logoImage === 'string' ? parsed.brand.logoImage : '',
        accentId: safeAccentId,
      },
      activePresetId,
      tripsByPreset,
      bookingsByPreset,
      showLiveSeatCountByPreset,
      myPassIdsByPreset,
      storefrontByPreset,
    }
  } catch {
    return createInitialDemoState(urlPreset || 'treks')
  }
}

export function DemoProvider({ children }) {
  const [state, setState] = useState(() => readStoredState())
  const [sessionVideoByPreset, setSessionVideoByPreset] = useState({})
  const sessionVideoRef = useRef({})

  useEffect(() => {
    const urls = sessionVideoRef.current
    return () => {
      for (const u of Object.values(urls)) {
        if (u) URL.revokeObjectURL(u)
      }
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors if user uploads large custom images
    }
  }, [state])

  // Sync changes across open tabs (/ and /demo/admin)
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === DEMO_STORAGE_KEY) {
        setState(readStoredState())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const accent = useMemo(() => getAccentById(state.brand.accentId), [state.brand.accentId])
  const preset = DEMO_PRESETS[state.activePresetId] || DEMO_PRESETS.treks
  const skin = preset.skin

  const defaultStorefront = useMemo(
    () => createDefaultStorefront(preset.id),
    [preset.id]
  )
  const storedStorefront = state.storefrontByPreset?.[preset.id]
  const activeSessionVideo = sessionVideoByPreset[preset.id] || ''
  const storefront = useMemo(() => {
    const merged = { ...defaultStorefront, ...(storedStorefront || {}) }
    if (merged.heroMediaType === 'video' && activeSessionVideo) {
      return { ...merged, heroVideoUrl: activeSessionVideo, isLocalVideoSession: true }
    }
    return { ...merged, isLocalVideoSession: false }
  }, [defaultStorefront, storedStorefront, activeSessionVideo])

  const clearSessionVideoForPreset = useCallback((presetId) => {
    const existing = sessionVideoRef.current[presetId]
    if (existing) {
      URL.revokeObjectURL(existing)
      delete sessionVideoRef.current[presetId]
    }
    setSessionVideoByPreset((prev) => {
      if (!prev[presetId]) return prev
      const next = { ...prev }
      delete next[presetId]
      return next
    })
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--wl-accent', accent.hex)
    root.style.setProperty('--wl-accent-rgb', accent.rgb)
    root.style.setProperty('--wl-accent-ink', accent.ink)
    root.style.setProperty('--wl-bg', skin.pageBg)
  }, [accent, skin.pageBg])

  const rawTrips = useMemo(
    () => state.tripsByPreset[preset.id] || [],
    [state.tripsByPreset, preset.id]
  )
  const bookings = useMemo(
    () => state.bookingsByPreset[preset.id] || [],
    [state.bookingsByPreset, preset.id]
  )
  const myPassIds = useMemo(
    () => state.myPassIdsByPreset[preset.id] || [],
    [state.myPassIdsByPreset, preset.id]
  )
  const showLiveSeatCount = state.showLiveSeatCountByPreset[preset.id] !== false

  // Reconcile live seat occupancy directly from active (non-refunded) bookings
  const trips = useMemo(() => {
    return rawTrips.map((trip) => {
      const activeBookings = bookings.filter(
        (b) => b.tripId === trip.id && b.status !== 'refunded'
      )
      const reservedSeats = activeBookings.reduce((sum, b) => sum + (Number(b.seats) || 0), 0)
      const capacity = Math.max(1, Number(trip.capacity) || 20)
      const remainingSeats = Math.max(0, capacity - reservedSeats)
      const boardedSeats = activeBookings
        .filter((b) => b.boarded)
        .reduce((sum, b) => sum + (Number(b.seats) || 0), 0)
      const activeBookingCount = activeBookings.length
      const occupancyPct = Math.min(100, Math.round((reservedSeats / capacity) * 100))
      const effectiveShowLiveCount = showLiveSeatCount && trip.showLiveCount !== false

      let availabilityLabel = 'Seats Open'
      if (!trip.bookingsOpen) {
        availabilityLabel = 'Bookings Closed'
      } else if (remainingSeats === 0) {
        availabilityLabel = 'Sold Out'
      } else if (remainingSeats <= 4 || occupancyPct >= 80) {
        availabilityLabel = 'Limited Seats'
      }

      return {
        ...trip,
        capacity,
        reservedSeats,
        remainingSeats,
        boardedSeats,
        activeBookingCount,
        occupancyPct,
        effectiveShowLiveCount,
        availabilityLabel,
      }
    })
  }, [rawTrips, bookings, showLiveSeatCount])

  const updateBrand = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      brand: {
        ...prev.brand,
        ...patch,
      },
    }))
  }, [])

  const updateStorefront = useCallback(
    (patch) => {
      if (Object.prototype.hasOwnProperty.call(patch, 'heroVideoUrl')) {
        clearSessionVideoForPreset(state.activePresetId)
      }
      setState((prev) => {
        const pid = prev.activePresetId
        const def = createDefaultStorefront(pid)
        return {
          ...prev,
          storefrontByPreset: {
            ...prev.storefrontByPreset,
            [pid]: {
              ...def,
              ...(prev.storefrontByPreset?.[pid] || {}),
              ...patch,
            },
          },
        }
      })
    },
    [clearSessionVideoForPreset, state.activePresetId]
  )

  const setSessionHeroVideo = useCallback(
    (file) => {
      if (!file) return ''
      const pid = state.activePresetId
      const existing = sessionVideoRef.current[pid]
      if (existing) URL.revokeObjectURL(existing)
      const blobUrl = URL.createObjectURL(file)
      sessionVideoRef.current[pid] = blobUrl
      setSessionVideoByPreset((prev) => ({ ...prev, [pid]: blobUrl }))
      setState((prev) => {
        const activeId = prev.activePresetId
        const def = createDefaultStorefront(activeId)
        return {
          ...prev,
          storefrontByPreset: {
            ...prev.storefrontByPreset,
            [activeId]: {
              ...def,
              ...(prev.storefrontByPreset?.[activeId] || {}),
              heroMediaType: 'video',
            },
          },
        }
      })
      return blobUrl
    },
    [state.activePresetId]
  )

  const restoreStorefrontDefaults = useCallback(
    (section = 'all') => {
      const pid = state.activePresetId
      if (section === 'hero' || section === 'all') {
        clearSessionVideoForPreset(pid)
      }
      setState((prev) => {
        const activeId = prev.activePresetId
        const def = createDefaultStorefront(activeId)
        const current = { ...def, ...(prev.storefrontByPreset?.[activeId] || {}) }
        let next = current
        if (section === 'copy') {
          next = {
            ...current,
            heroHeadline: def.heroHeadline,
            heroSubtitle: def.heroSubtitle,
            heroCtaLabel: def.heroCtaLabel,
            scheduleHeading: def.scheduleHeading,
            scheduleSubtitle: def.scheduleSubtitle,
            cabinTitle: def.cabinTitle,
            cabinDescription: def.cabinDescription,
          }
        } else if (section === 'hero') {
          next = {
            ...current,
            heroMediaType: def.heroMediaType,
            heroVideoUrl: def.heroVideoUrl,
            heroPhotoUrl: def.heroPhotoUrl,
          }
        } else if (section === 'exterior') {
          next = { ...current, defaultExteriorPhoto: def.defaultExteriorPhoto }
        } else if (section === 'interior') {
          next = { ...current, defaultInteriorPhoto: def.defaultInteriorPhoto }
        } else {
          next = def
        }
        return {
          ...prev,
          storefrontByPreset: {
            ...prev.storefrontByPreset,
            [activeId]: next,
          },
        }
      })
    },
    [clearSessionVideoForPreset, state.activePresetId]
  )

  const setActivePreset = useCallback((presetId) => {
    if (!DEMO_PRESETS[presetId]) return
    setState((prev) => ({
      ...prev,
      activePresetId: presetId,
    }))
  }, [])

  const setGlobalShowLiveSeatCount = useCallback((enabled) => {
    setState((prev) => ({
      ...prev,
      showLiveSeatCountByPreset: {
        ...prev.showLiveSeatCountByPreset,
        [prev.activePresetId]: Boolean(enabled),
      },
    }))
  }, [])

  // Fleet CRUD & Visibility
  const addTrip = useCallback((tripInput) => {
    const gallery =
      COACH_GALLERY_OPTIONS.find((g) => g.id === tripInput.galleryId) || COACH_GALLERY_OPTIONS[0]
    const id = `coach-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
    setState((prev) => {
      const targetPreset = DEMO_PRESETS[prev.activePresetId] || DEMO_PRESETS.treks
      const current = prev.tripsByPreset[targetPreset.id] || []
      const customExteriorPhoto = String(tripInput.customExteriorPhoto || '').trim()
      const customInteriorPhoto = String(tripInput.customInteriorPhoto || '').trim()
      const resolvedExterior = customExteriorPhoto || tripInput.exteriorPhoto || gallery.exterior
      const resolvedInterior = customInteriorPhoto || tripInput.interiorPhoto || gallery.interior
      const newTrip = {
        id,
        originCode: String(tripInput.originCode || 'HYD').trim().toUpperCase(),
        destinationCode: String(tripInput.destinationCode || 'DEST').trim().toUpperCase(),
        routeTitle: String(tripInput.routeTitle || 'Origin → Destination').trim(),
        corridor: String(tripInput.corridor || 'Direct Express').trim(),
        departureDate: String(tripInput.departureDate || 'Sat, 27 Dec').trim(),
        departureTime: String(tripInput.departureTime || '08:00 PM').trim(),
        arrivalTime: String(tripInput.arrivalTime || '07:00 AM').trim(),
        duration: String(tripInput.duration || '1h 30m').trim(),
        vehicle: String(tripInput.vehicle || '22-Seater Executive AC Coach').trim(),
        capacity: Math.max(4, Number(tripInput.capacity) || 22),
        price: targetPreset.paymentRequired ? Math.max(0, Number(tripInput.price) || 0) : 0,
        pickupPoints:
          Array.isArray(tripInput.pickupPoints) && tripInput.pickupPoints.length > 0
            ? tripInput.pickupPoints
            : ['Main Pickup Gate'],
        boardingGate: String(tripInput.boardingGate || 'Bay 01').trim(),
        cardImage: customExteriorPhoto || tripInput.cardImage || gallery.exterior,
        exteriorPhoto: resolvedExterior,
        interiorPhoto: resolvedInterior,
        customExteriorPhoto,
        customInteriorPhoto,
        specs: gallery.specs,
        showLiveCount: tripInput.showLiveCount !== false,
        bookingsOpen: tripInput.bookingsOpen !== false,
      }
      return {
        ...prev,
        tripsByPreset: {
          ...prev.tripsByPreset,
          [targetPreset.id]: [...current, newTrip],
        },
      }
    })
    return id
  }, [])

  const updateTrip = useCallback((tripId, patch) => {
    setState((prev) => {
      const pid = prev.activePresetId
      const list = prev.tripsByPreset[pid] || []
      const gallery = patch.galleryId
        ? COACH_GALLERY_OPTIONS.find((g) => g.id === patch.galleryId)
        : null
      return {
        ...prev,
        tripsByPreset: {
          ...prev.tripsByPreset,
          [pid]: list.map((t) => {
            if (t.id !== tripId) return t
            const hasExtPatch = Object.prototype.hasOwnProperty.call(patch, 'customExteriorPhoto')
            const hasIntPatch = Object.prototype.hasOwnProperty.call(patch, 'customInteriorPhoto')
            const customExteriorPhoto = hasExtPatch
              ? String(patch.customExteriorPhoto || '').trim()
              : String(t.customExteriorPhoto || '').trim()
            const customInteriorPhoto = hasIntPatch
              ? String(patch.customInteriorPhoto || '').trim()
              : String(t.customInteriorPhoto || '').trim()
            const exteriorPhoto =
              customExteriorPhoto || (gallery ? gallery.exterior : t.exteriorPhoto)
            const interiorPhoto =
              customInteriorPhoto || (gallery ? gallery.interior : t.interiorPhoto)
            const cardImage =
              customExteriorPhoto || (gallery ? gallery.exterior : t.cardImage)
            return {
              ...t,
              ...patch,
              customExteriorPhoto,
              customInteriorPhoto,
              exteriorPhoto,
              interiorPhoto,
              cardImage,
              specs: gallery ? gallery.specs : t.specs,
            }
          }),
        },
      }
    })
  }, [])

  const deleteBusSafe = useCallback(
    (tripId) => {
      const activeBookings = bookings.filter(
        (b) => b.tripId === tripId && b.status !== 'refunded'
      )
      if (activeBookings.length > 0) {
        return {
          ok: false,
          activeCount: activeBookings.length,
          error: `Cannot delete coach with ${activeBookings.length} active booking${
            activeBookings.length === 1 ? '' : 's'
          }. Cancel coach & queue refunds first.`,
        }
      }
      setState((prev) => {
        const pid = prev.activePresetId
        return {
          ...prev,
          tripsByPreset: {
            ...prev.tripsByPreset,
            [pid]: (prev.tripsByPreset[pid] || []).filter((t) => t.id !== tripId),
          },
        }
      })
      return { ok: true }
    },
    [bookings]
  )

  const cancelCoachAndQueueRefunds = useCallback((tripId, reason = 'Departure cancelled by operator') => {
    let affected = 0
    setState((prev) => {
      const pid = prev.activePresetId
      const nextTrips = (prev.tripsByPreset[pid] || []).map((t) =>
        t.id === tripId ? { ...t, bookingsOpen: false } : t
      )
      const nextBookings = (prev.bookingsByPreset[pid] || []).map((b) => {
        if (b.tripId === tripId && b.status !== 'refunded') {
          affected += 1
          return {
            ...b,
            status: 'refunded',
            boarded: false,
            payment_flagged: false,
            refund_sent: false,
            note: b.note ? `${b.note} · ${reason}` : reason,
          }
        }
        return b
      })
      return {
        ...prev,
        tripsByPreset: { ...prev.tripsByPreset, [pid]: nextTrips },
        bookingsByPreset: { ...prev.bookingsByPreset, [pid]: nextBookings },
      }
    })
    return affected
  }, [])

  // Booking & Verification Mutations
  const createBooking = useCallback(
    ({
      tripId,
      passengerName,
      phone,
      pickupPoint,
      seats,
      paymentMode,
      proofUrl = '',
      utr = '',
      flightNote = '',
      manual = false,
      statusOverride,
      note = '',
    }) => {
      const targetPreset = DEMO_PRESETS[state.activePresetId] || DEMO_PRESETS.treks
      const trip = (state.tripsByPreset[targetPreset.id] || []).find((t) => t.id === tripId)
      if (!trip) return null

      const seatCount = Math.max(1, Math.min(8, Number(seats) || 1))
      const mode = targetPreset.paymentRequired
        ? paymentMode || targetPreset.paymentModes[0]
        : 'Complimentary'
      const amount = targetPreset.paymentRequired ? (Number(trip.price) || 0) * seatCount : 0
      const resolvedStatus =
        statusOverride || (targetPreset.paymentRequired && !manual ? 'pending' : 'approved')

      const newBooking = {
        id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        passCode: generatePassCode(targetPreset.id),
        tripId: trip.id,
        passengerName: passengerName.trim(),
        phone: phone.replace(/\D/g, '').slice(0, 10),
        pickupPoint: pickupPoint || trip.pickupPoints[0] || 'Main Pickup',
        seats: seatCount,
        amount,
        paymentMode: mode,
        status: resolvedStatus,
        payment_flagged: false,
        flag_note: '',
        boarded: false,
        utr: targetPreset.paymentRequired ? utr.trim() : '',
        proofUrl: targetPreset.paymentRequired ? proofUrl : '',
        refund_sent: false,
        refunded_at: null,
        refund_note: '',
        refund_email_sent_at: null,
        flightNote: flightNote.trim(),
        manual: Boolean(manual),
        createdAt: new Date().toISOString(),
        note: note.trim(),
      }

      setState((prev) => {
        const pid = targetPreset.id
        return {
          ...prev,
          bookingsByPreset: {
            ...prev.bookingsByPreset,
            [pid]: [newBooking, ...(prev.bookingsByPreset[pid] || [])],
          },
          myPassIdsByPreset: manual
            ? prev.myPassIdsByPreset
            : {
                ...prev.myPassIdsByPreset,
                [pid]: [newBooking.id, ...(prev.myPassIdsByPreset[pid] || [])],
              },
        }
      })

      return newBooking
    },
    [state.activePresetId, state.tripsByPreset]
  )

  const approveBooking = useCallback((bookingId, patch = {}) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  ...patch,
                  status: 'approved',
                  payment_flagged: false,
                  flag_note: '',
                }
              : b
          ),
        },
      }
    })
  }, [])

  const flagBooking = useCallback((bookingId, flagNote, patch = {}) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  ...patch,
                  status: 'flagged',
                  payment_flagged: true,
                  flag_note: String(flagNote || '').trim() || 'Flagged for callback verification',
                }
              : b
          ),
        },
      }
    })
  }, [])

  const moveBookingToRefunds = useCallback((bookingId, note) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  status: 'refunded',
                  boarded: false,
                  payment_flagged: false,
                  note: note !== undefined ? note : b.note,
                }
              : b
          ),
        },
      }
    })
  }, [])

  const updateBookingDetails = useCallback((bookingId, patch) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) =>
            b.id === bookingId ? { ...b, ...patch } : b
          ),
        },
      }
    })
  }, [])

  const deleteBookingSafe = useCallback((bookingId) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).filter((b) => b.id !== bookingId),
        },
        myPassIdsByPreset: {
          ...prev.myPassIdsByPreset,
          [pid]: (prev.myPassIdsByPreset[pid] || []).filter((id) => id !== bookingId),
        },
      }
    })
  }, [])

  // Refunds Desk Mutations
  const toggleRefundSent = useCallback((bookingId) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) => {
            if (b.id !== bookingId) return b
            const nextSent = !b.refund_sent
            return {
              ...b,
              refund_sent: nextSent,
              refunded_at: nextSent ? new Date().toISOString() : null,
            }
          }),
        },
      }
    })
  }, [])

  const updateRefundNote = useCallback((bookingId, refundNote) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) =>
            b.id === bookingId ? { ...b, refund_note: refundNote } : b
          ),
        },
      }
    })
  }, [])

  const toggleRefundNotified = useCallback((bookingId) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  refund_email_sent_at: b.refund_email_sent_at ? null : new Date().toISOString(),
                }
              : b
          ),
        },
      }
    })
  }, [])

  // Gate Check-In Mutation
  const toggleBoarded = useCallback((bookingId, forceValue) => {
    setState((prev) => {
      const pid = prev.activePresetId
      return {
        ...prev,
        bookingsByPreset: {
          ...prev.bookingsByPreset,
          [pid]: (prev.bookingsByPreset[pid] || []).map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  boarded: typeof forceValue === 'boolean' ? forceValue : !b.boarded,
                }
              : b
          ),
        },
      }
    })
  }, [])

  const resetDemo = useCallback(() => {
    for (const u of Object.values(sessionVideoRef.current)) {
      if (u) URL.revokeObjectURL(u)
    }
    sessionVideoRef.current = {}
    setSessionVideoByPreset({})
    const fresh = createInitialDemoState(state.activePresetId)
    setState(fresh)
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh))
    } catch {
      // Ignore storage error
    }
  }, [state.activePresetId])

  const myBookings = useMemo(
    () => bookings.filter((b) => myPassIds.includes(b.id)),
    [bookings, myPassIds]
  )

  const value = useMemo(
    () => ({
      brand: state.brand,
      accent,
      activePresetId: state.activePresetId,
      preset,
      skin,
      storefront,
      defaultStorefront,
      trips,
      bookings,
      myBookings,
      showLiveSeatCount,
      updateBrand,
      updateStorefront,
      restoreStorefrontDefaults,
      setSessionHeroVideo,
      setActivePreset,
      setGlobalShowLiveSeatCount,
      addTrip,
      updateTrip,
      deleteBusSafe,
      cancelCoachAndQueueRefunds,
      createBooking,
      approveBooking,
      flagBooking,
      moveBookingToRefunds,
      updateBookingDetails,
      deleteBookingSafe,
      toggleRefundSent,
      updateRefundNote,
      toggleRefundNotified,
      toggleBoarded,
      resetDemo,
    }),
    [
      state.brand,
      accent,
      state.activePresetId,
      preset,
      skin,
      storefront,
      defaultStorefront,
      trips,
      bookings,
      myBookings,
      showLiveSeatCount,
      updateBrand,
      updateStorefront,
      restoreStorefrontDefaults,
      setSessionHeroVideo,
      setActivePreset,
      setGlobalShowLiveSeatCount,
      addTrip,
      updateTrip,
      deleteBusSafe,
      cancelCoachAndQueueRefunds,
      createBooking,
      approveBooking,
      flagBooking,
      moveBookingToRefunds,
      updateBookingDetails,
      deleteBookingSafe,
      toggleRefundSent,
      updateRefundNote,
      toggleRefundNotified,
      toggleBoarded,
      resetDemo,
    ]
  )

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo() {
  const ctx = useContext(DemoContext)
  if (!ctx) {
    throw new Error('useDemo must be used inside DemoProvider')
  }
  return ctx
}
