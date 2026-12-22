import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  DEMO_PRESETS,
  DEMO_STORAGE_KEY,
  PRESET_ORDER,
  createInitialDemoState,
  generatePassCode,
  getAccentById,
} from '../data/demoPresets'

const DemoContext = createContext(null)

function readStoredState() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY)
    if (!raw) return createInitialDemoState()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
      return createInitialDemoState()
    }
    const base = createInitialDemoState()
    const activePresetId = PRESET_ORDER.includes(parsed.activePresetId)
      ? parsed.activePresetId
      : 'treks'
    const bookingsByPreset = { ...base.bookingsByPreset }
    const myPassIdsByPreset = { ...base.myPassIdsByPreset }
    for (const id of PRESET_ORDER) {
      if (Array.isArray(parsed.bookingsByPreset?.[id])) {
        bookingsByPreset[id] = parsed.bookingsByPreset[id]
      }
      if (Array.isArray(parsed.myPassIdsByPreset?.[id])) {
        myPassIdsByPreset[id] = parsed.myPassIdsByPreset[id]
      }
    }
    return {
      version: 1,
      brand: {
        name: String(parsed.brand?.name || base.brand.name).slice(0, 32),
        tagline: String(parsed.brand?.tagline || base.brand.tagline).slice(0, 72),
        accentId: parsed.brand?.accentId || base.brand.accentId,
      },
      activePresetId,
      bookingsByPreset,
      myPassIdsByPreset,
    }
  } catch {
    return createInitialDemoState()
  }
}

export function DemoProvider({ children }) {
  const [state, setState] = useState(() => readStoredState())

  // Persist to localStorage whenever state updates
  useEffect(() => {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore quota failures when storing large custom image uploads
    }
  }, [state])

  // Keep multiple tabs (/ and /demo/admin) synchronized live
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

  // Apply dynamic brand accent CSS custom properties + document title
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--wl-accent', accent.hex)
    root.style.setProperty('--wl-accent-rgb', accent.rgb)
    root.style.setProperty('--wl-accent-ink', accent.ink)
  }, [accent])

  const preset = DEMO_PRESETS[state.activePresetId] || DEMO_PRESETS.treks
  const bookings = useMemo(
    () => state.bookingsByPreset[preset.id] || [],
    [state.bookingsByPreset, preset.id]
  )
  const myPassIds = useMemo(
    () => state.myPassIdsByPreset[preset.id] || [],
    [state.myPassIdsByPreset, preset.id]
  )

  // Derive live seat occupancy per trip (refunded bookings release seats automatically)
  const tripsWithOccupancy = useMemo(() => {
    return preset.trips.map((trip) => {
      const activeBookings = bookings.filter(
        (b) => b.tripId === trip.id && b.status !== 'refunded'
      )
      const reservedSeats = activeBookings.reduce((sum, b) => sum + (Number(b.seats) || 0), 0)
      const remainingSeats = Math.max(0, trip.capacity - reservedSeats)
      const boardedSeats = activeBookings
        .filter((b) => b.boarded)
        .reduce((sum, b) => sum + (Number(b.seats) || 0), 0)
      return {
        ...trip,
        reservedSeats,
        remainingSeats,
        boardedSeats,
        occupancyPct: Math.min(100, Math.round((reservedSeats / trip.capacity) * 100)),
      }
    })
  }, [preset.trips, bookings])

  const updateBrand = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      brand: {
        ...prev.brand,
        ...patch,
      },
    }))
  }, [])

  const setActivePreset = useCallback((presetId) => {
    if (!DEMO_PRESETS[presetId]) return
    setState((prev) => ({
      ...prev,
      activePresetId: presetId,
    }))
  }, [])

  const createBooking = useCallback(
    ({ tripId, passengerName, phone, pickupPoint, seats, proofUrl = '', utr = '' }) => {
      const targetPreset = DEMO_PRESETS[state.activePresetId] || DEMO_PRESETS.treks
      const trip = targetPreset.trips.find((t) => t.id === tripId)
      if (!trip) return null

      const seatCount = Math.max(1, Math.min(6, Number(seats) || 1))
      const newBooking = {
        id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        passCode: generatePassCode(targetPreset.id),
        tripId: trip.id,
        passengerName: passengerName.trim(),
        phone: phone.replace(/\D/g, '').slice(0, 10),
        pickupPoint,
        seats: seatCount,
        amount: targetPreset.paymentRequired ? trip.price * seatCount : 0,
        status: targetPreset.paymentRequired ? 'pending' : 'approved',
        boarded: false,
        utr: utr.trim(),
        proofUrl,
        createdAt: new Date().toISOString(),
        note: '',
      }

      setState((prev) => {
        const currentBookings = prev.bookingsByPreset[targetPreset.id] || []
        const currentMyIds = prev.myPassIdsByPreset[targetPreset.id] || []
        return {
          ...prev,
          bookingsByPreset: {
            ...prev.bookingsByPreset,
            [targetPreset.id]: [newBooking, ...currentBookings],
          },
          myPassIdsByPreset: {
            ...prev.myPassIdsByPreset,
            [targetPreset.id]: [newBooking.id, ...currentMyIds],
          },
        }
      })

      return newBooking
    },
    [state.activePresetId]
  )

  const updateBookingStatus = useCallback(
    (bookingId, status, note) => {
      const presetId = state.activePresetId
      setState((prev) => {
        const list = prev.bookingsByPreset[presetId] || []
        return {
          ...prev,
          bookingsByPreset: {
            ...prev.bookingsByPreset,
            [presetId]: list.map((b) =>
              b.id === bookingId
                ? {
                    ...b,
                    status,
                    boarded: status === 'refunded' ? false : b.boarded,
                    note: note !== undefined ? note : b.note,
                  }
                : b
            ),
          },
        }
      })
    },
    [state.activePresetId]
  )

  const toggleBoarded = useCallback(
    (bookingId, forceValue) => {
      const presetId = state.activePresetId
      setState((prev) => {
        const list = prev.bookingsByPreset[presetId] || []
        return {
          ...prev,
          bookingsByPreset: {
            ...prev.bookingsByPreset,
            [presetId]: list.map((b) =>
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
    },
    [state.activePresetId]
  )

  const resetDemo = useCallback(() => {
    const fresh = createInitialDemoState()
    setState(fresh)
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh))
    } catch {
      // Ignore storage error
    }
  }, [])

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
      trips: tripsWithOccupancy,
      bookings,
      myBookings,
      updateBrand,
      setActivePreset,
      createBooking,
      updateBookingStatus,
      toggleBoarded,
      resetDemo,
    }),
    [
      state.brand,
      accent,
      state.activePresetId,
      preset,
      tripsWithOccupancy,
      bookings,
      myBookings,
      updateBrand,
      setActivePreset,
      createBooking,
      updateBookingStatus,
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
