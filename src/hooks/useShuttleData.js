import { useCallback, useEffect, useMemo, useState } from 'react'
import { BUS_MEDIA_BUCKET, supabase } from '../lib/supabase'
import { isAirportRoute, isStationsRoute, normalizeRouteDisplay } from '../lib/format'

export function getDefaultFleetMedia() {
  const getUrl = (path) =>
    supabase.storage.from(BUS_MEDIA_BUCKET).getPublicUrl(path)?.data?.publicUrl || ''
  return {
    exterior: getUrl('buses/sml-exterior.jpeg'),
    interior: getUrl('buses/sml-interior.jpeg'),
    videoUrl: getUrl('buses/sml-tour.mp4'),
  }
}

export function useShuttleData({ onRefreshNotify } = {}) {
  const [routes, setRoutes] = useState([])
  const [buses, setBuses] = useState([])
  const [statsMap, setStatsMap] = useState({})
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [errorKey, setErrorKey] = useState(0)

  const fetchData = useCallback(
    async ({ silent = false, notify = false } = {}) => {
      if (!silent) setLoading(true)
      else setRefreshing(true)
      setError('')

      try {
        const [routesRes, busesRes, statsRes, configRes] = await Promise.all([
          supabase
            .from('shuttle_routes')
            .select('*')
            .eq('is_active', true)
            .order('sort_order', { ascending: true }),
          supabase
            .from('shuttle_buses')
            .select('*')
            .in('status', ['open', 'confirmed', 'full'])
            .order('travel_date', { ascending: true })
            .order('departure_time', { ascending: true })
            .order('bus_number', { ascending: true }),
          supabase.rpc('get_live_bus_stats'),
          supabase.from('shuttle_config').select('*').eq('id', 1).maybeSingle(),
        ])

        if (routesRes.error) throw routesRes.error
        if (busesRes.error) throw busesRes.error

        const nextRoutes = routesRes.data || []
        const nextBuses = busesRes.data || []
        const nextStats = {}
        if (!statsRes.error && Array.isArray(statsRes.data)) {
          for (const row of statsRes.data) {
            nextStats[row.bus_id] = row
          }
        }

        setRoutes(nextRoutes)
        setBuses(nextBuses)
        setStatsMap(nextStats)
        if (!configRes.error && configRes.data) {
          setConfig(configRes.data)
        }
        if (notify && onRefreshNotify) {
          onRefreshNotify('Live seat counts updated')
        }
      } catch (err) {
        setError(err?.message || 'Could not load shuttles. Please refresh.')
        setErrorKey((prev) => prev + 1)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [onRefreshNotify]
  )

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Subscribe to live Postgres changes on all shuttle tables
  useEffect(() => {
    const channel = supabase
      .channel('bphc-live-shuttles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_buses' }, () => {
        fetchData({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_bookings' }, () => {
        fetchData({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_waitlist' }, () => {
        fetchData({ silent: true })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shuttle_config' }, () => {
        fetchData({ silent: true })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchData])

  const orderedRoutes = useMemo(() => {
    return [...routes].sort((a, b) => {
      const aAir = isAirportRoute(a) ? 0 : isStationsRoute(a) ? 1 : 2
      const bAir = isAirportRoute(b) ? 0 : isStationsRoute(b) ? 1 : 2
      if (aAir !== bAir) return aAir - bAir
      return (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0)
    })
  }, [routes])

  const totalBooked = useMemo(() => {
    if (!buses.length) {
      return Object.values(statsMap).reduce(
        (sum, row) => sum + Number(row?.booked_count || 0),
        0
      )
    }
    return buses.reduce((sum, b) => sum + Number(statsMap[b.id]?.booked_count || 0), 0)
  }, [buses, statsMap])

  const fleetMedia = useMemo(() => {
    const fallback = getDefaultFleetMedia()
    const busWithMedia = buses.find(
      (b) => (Array.isArray(b.photos) && b.photos.length > 0) || b.video_url
    )
    const photos = Array.isArray(busWithMedia?.photos) ? busWithMedia.photos.filter(Boolean) : []
    return {
      exterior: photos[0] || fallback.exterior,
      interior: photos[1] || fallback.interior,
      videoUrl: (busWithMedia?.video_url || '').trim() || fallback.videoUrl,
    }
  }, [buses])

  const minGroupSize = Math.max(1, Number(config?.min_group_size) || 12)
  const showTotalBooked = config?.show_live_seat_count === true

  const airportFare = useMemo(() => {
    const airportBus = buses.find((b) => {
      const route = orderedRoutes.find((r) => r.id === b.route_id)
      return b.route_id === 'airport' || isAirportRoute(route)
    })
    return Number(airportBus?.fare) || 410
  }, [buses, orderedRoutes])

  const stationFare = useMemo(() => {
    const stationBus = buses.find((b) => {
      const route = orderedRoutes.find((r) => r.id === b.route_id)
      return b.route_id === 'stations' || isStationsRoute(route)
    })
    return Number(stationBus?.fare) || 210
  }, [buses, orderedRoutes])

  const getNormalizedRoute = useCallback(
    (routeId) => {
      const raw = orderedRoutes.find((r) => r.id === routeId) || orderedRoutes[0] || null
      return normalizeRouteDisplay(raw, routeId)
    },
    [orderedRoutes]
  )

  return {
    routes,
    orderedRoutes,
    buses,
    statsMap,
    config,
    loading,
    refreshing,
    error,
    errorKey,
    totalBooked,
    minGroupSize,
    showTotalBooked,
    fleetMedia,
    airportFare,
    stationFare,
    getNormalizedRoute,
    fetchData,
  }
}
