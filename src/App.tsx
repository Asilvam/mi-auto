import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, CarFront, Check, ChevronDown, Clock3, Expand, Fuel, LocateFixed, MapPin, Navigation, Plus, Route, Settings2, ShieldCheck, SlidersHorizontal, Users, Wallet, X, Trash2 } from 'lucide-react'
import LoginScreen from './LoginScreen'
import AppHeader from './AppHeader'
import AppFooter from './AppFooter'
import VehicleEditor from './VehicleEditor'
import BaseSettings from './BaseSettings'
import CommissionSettings from './CommissionSettings'
import { vehicleSettingsPayload, type FuelType, type VehicleSettings } from './vehicle-settings'
import { useAuth } from './auth'
import { notify } from './notifications'
import RouteMap from './RouteMap'
import { monthMetrics, weekDistance } from './trip-metrics'
import { isWaitingForWorkspace, needsWorkspaceRetry, STARTUP_TIMEOUT_MS } from './app-startup'
import PlaceSearch, { type PlaceSuggestion } from './PlaceSearch'
import { litersPer100FromKmPerLiter, recordedFuelSpend, registeredKilometers } from './vehicle-metrics'
import { appendDeliveryStop, buildRouteRequest } from './route-request'
import type { MapCoordinates } from './base-map'
import { formatDuration } from './duration-format'
import { reverseGeocodeMapbox } from './reverse-geocode'
import { sharedTripParticipantLabel, sharedTripRowSummary, splitSharedTripCost } from './shared-trip-cost'
import { distanceKmToMeters, estimateRecordedTripCost } from './recorded-trip'
import { recentTripDate, shortPlaceAddress, tripRouteDisplay } from './trip-route-display'
import { routeChoicePreview, routeForChoice, type RouteChoice } from './route-choice'
import { isValidDestinationSelection } from './destination-selection'
import { completedStopsForDisplay, currentDeliveryLeg, markNextStopCompleted, nextStopToComplete } from './delivery-progress'
import { deliveryFeeClp, deliveryResultClp, sortDeliveryRates } from './delivery-rates'
import { collectRecentAddresses } from './recent-addresses'
import { DEFAULT_PLATFORM_COMMISSION_PERCENT, estimateAppPassengerFare, estimateDriverEarnings } from './app-fare'

type Trip = { id: string; title: string; date: string; dateISO: string; mode: 'Viaje compartido' | 'Delivery'; status: 'planned' | 'in_progress' | 'completed'; km: number; durationSeconds: number; amount: number; fuel: number; tolls: number; deliveryFee: number; perPerson: number; places: number; start: string; end: string; stops: string[]; completedStops: string[]; routeGeometry?: RouteOption['geometry'] }
type DeliveryRate = { id: string; label: string; startTime: string; endTime: string; amountClp: number }
type RouteOption = { id: string; distanceMeters: number; durationSeconds: number; fareDistanceMeters?: number | null; fareDurationSeconds?: number | null; fuelCostClp: number; tollsClp: number; totalCostClp: number; geometry: { type: 'LineString'; coordinates: [number, number][] }; outboundGeometry?: { type: 'LineString'; coordinates: [number, number][] }; returnGeometry?: { type: 'LineString'; coordinates: [number, number][] } | null; stopOrder: string[] }
type RoutePlan = { preferences: { economical: RouteOption | null; fastest: RouteOption | null }; alternatives: RouteOption[]; notice: string }
const fuelTypeLabels: Record<FuelType, string> = { gasoline: 'Bencina', diesel: 'Diésel', hybrid: 'Híbrido', electric: 'Eléctrico', other: 'Otro' }
const money = (n: number) => '$' + Math.round(n).toLocaleString('es-CL')

function App() {
  const auth = useAuth()
  const [dataReady, setDataReady] = useState(false)
  const [startupTimedOut, setStartupTimedOut] = useState(false)
  const [tab, setTab] = useState('Resumen')
  const [trips, setTrips] = useState<Trip[]>([])
  const [modal, setModal] = useState(false)
  const [completionModal, setCompletionModal] = useState(false)
  const [completingDelivery, setCompletingDelivery] = useState(false)
  const [actualDistanceKm, setActualDistanceKm] = useState('')
  const [actualTollsClp, setActualTollsClp] = useState('0')
  const [end, setEnd] = useState('')
  const [destinationPlace, setDestinationPlace] = useState<PlaceSuggestion | null>(null)
  const [destinationCoordinates, setDestinationCoordinates] = useState<MapCoordinates | null>(null)
  const [resolvingDestination, setResolvingDestination] = useState(false)
  const [baseAddress, setBaseAddress] = useState('')
  const [baseCoordinates, setBaseCoordinates] = useState<MapCoordinates | null>(null)
  const [basePlace, setBasePlace] = useState<PlaceSuggestion | null>(null)
  const [draftBaseAddress, setDraftBaseAddress] = useState('')
  const [draftBaseCoordinates, setDraftBaseCoordinates] = useState<MapCoordinates | null>(null)
  const [draftBasePlace, setDraftBasePlace] = useState<PlaceSuggestion | null>(null)
  const [settingsReturnTab, setSettingsReturnTab] = useState('Resumen')
  const [basePointSelectionConfirmed, setBasePointSelectionConfirmed] = useState(false)
  const [resolvingBaseAddress, setResolvingBaseAddress] = useState(false)
  const baseAddressLookupId = useRef(0)
  const destinationLookupId = useRef(0)
  const draftDestinationLookupId = useRef(0)
  const [km, setKm] = useState('')
  const [passengers, setPassengers] = useState('3')
  const [mode, setMode] = useState<'Viaje compartido' | 'Delivery'>('Viaje compartido')
  const [kmPerLiter, setKmPerLiter] = useState(12.2)
  const litersPer100 = litersPer100FromKmPerLiter(kmPerLiter)
  const [fuelPrice, setFuelPrice] = useState(1350)
  const [platformCommissionPercent, setPlatformCommissionPercent] = useState(DEFAULT_PLATFORM_COMMISSION_PERCENT)
  const [vehicleName, setVehicleName] = useState('Mi auto')
  const [vehicleMake, setVehicleMake] = useState('')
  const [vehicleModel, setVehicleModel] = useState('')
  const [vehicleYear, setVehicleYear] = useState('')
  const [fuelType, setFuelType] = useState<FuelType>('gasoline')
  const [showSettings, setShowSettings] = useState(false)
  const [showBasePicker, setShowBasePicker] = useState(false)
  const [routeChoice, setRouteChoice] = useState<RouteChoice>('Económica')
  const [routePlan, setRoutePlan] = useState<RoutePlan | null>(null)
  const [activeLegState, setActiveLegState] = useState<{ key: string; plan: RoutePlan | null; error: boolean }>({ key: '', plan: null, error: false })
  const [legRetry, setLegRetry] = useState(0)
  const [showFullMap, setShowFullMap] = useState(false)
  const [pickingDestination, setPickingDestination] = useState(false)
  const [draftDestination, setDraftDestination] = useState<PlaceSuggestion | null>(null)
  const [resolvingDraftDestination, setResolvingDraftDestination] = useState(false)
  const [planning, setPlanning] = useState(false)
  const [stops, setStops] = useState<string[]>([])
  const [newStop, setNewStop] = useState('')
  const [newStopPlace, setNewStopPlace] = useState<PlaceSuggestion | null>(null)
  const [tolls, setTolls] = useState(0)
  const [deliveryRates, setDeliveryRates] = useState<DeliveryRate[]>([])
  const [currentDeliveryRate, setCurrentDeliveryRate] = useState<DeliveryRate | null>(null)
  const [deliveryRateEditorOpen, setDeliveryRateEditorOpen] = useState(false)
  const [savingRates, setSavingRates] = useState(false)
  const [filter, setFilter] = useState('Todos')
  const [query, setQuery] = useState('')
  const [vehicleConfigured, setVehicleConfigured] = useState(false)
  const [savingVehicle, setSavingVehicle] = useState(false)
  useEffect(() => {
    const waiting = auth.loading || Boolean(auth.user && !dataReady)
    if (!waiting) { setStartupTimedOut(false); return }
    const timeout = window.setTimeout(() => setStartupTimedOut(true), STARTUP_TIMEOUT_MS)
    return () => window.clearTimeout(timeout)
  }, [auth.loading, auth.user?.id, dataReady])
  useEffect(() => {
    if (!auth.user) { setDataReady(false); return }
    let active = true
    void Promise.all([
      auth.apiFetch<any[]>('trips'),
      auth.apiFetch<any[]>('vehicles'),
      auth.apiFetch<{ rules: DeliveryRate[]; currentRule: DeliveryRate | null }>('pricing/delivery'),
    ]).then(([savedTrips, vehicles, pricing]) => {
      if (!active) return
      const mappedTrips: Trip[] = savedTrips.map((t) => { const dateISO = t.completedAt ?? t.startedAt ?? t.createdAt; return { id: t._id, title: `${t.origin} → ${t.destination}`, date: new Date(dateISO).toLocaleString('es-CL'), dateISO, mode: t.type === 'delivery' ? 'Delivery' : 'Viaje compartido', status: t.status ?? 'completed', km: t.distanceMeters / 1000, durationSeconds: t.durationSeconds ?? 0, amount: t.totalCostClp, fuel: t.fuelCostClp ?? 0, tolls: t.tollsClp ?? 0, deliveryFee: t.deliveryFeeClp ?? 0, perPerson: t.costPerParticipantClp ?? 0, places: t.participantCount ?? 1, start: t.origin, end: t.destination, stops: t.stops ?? [], completedStops: t.completedStops ?? [], routeGeometry: t.routeGeometry } })
      setTrips(mappedTrips)
      const activeDeliveryTrip = mappedTrips.find((trip) => trip.mode === 'Delivery' && trip.status === 'in_progress')
      if (activeDeliveryTrip) { setEnd(activeDeliveryTrip.end); setMode('Delivery'); setTolls(activeDeliveryTrip.tolls); setStops(activeDeliveryTrip.stops); setTab('Delivery') }
      setDeliveryRates(pricing.rules)
      setCurrentDeliveryRate(pricing.currentRule)
      const primary = vehicles.find(v => v.isPrimary)
      if (primary) {
        setVehicleConfigured(true)
        setVehicleName(primary.name || 'Mi auto')
        setVehicleMake(primary.make || '')
        setVehicleModel(primary.model || '')
        setVehicleYear(primary.year ? String(primary.year) : '')
        setFuelType(primary.fuelType || 'gasoline')
        setBaseAddress(primary.baseAddress || '')
        const savedBaseCoordinates = Array.isArray(primary.baseCoordinates) && primary.baseCoordinates.length === 2
          ? primary.baseCoordinates as MapCoordinates
          : null
        setBaseCoordinates(savedBaseCoordinates)
        if (primary.baseAddress && savedBaseCoordinates) {
          setBasePlace({ id: 'saved-base', name: primary.baseAddress, fullAddress: primary.baseAddress, coordinates: savedBaseCoordinates })
        } else if (primary.baseAddress) {
          void auth.apiFetch<PlaceSuggestion[]>(`routes/places?q=${encodeURIComponent(primary.baseAddress)}`)
            .then((places) => {
              if (!active || !places[0]) return
              const base = { ...places[0], fullAddress: primary.baseAddress }
              setBaseCoordinates(base.coordinates)
              setBasePlace(base)
            }).catch(() => undefined)
        }
        setKmPerLiter(primary.efficiencyKmPerLiter)
        setFuelPrice(primary.fuelPriceClp)
        setPlatformCommissionPercent(primary.platformCommissionPercent ?? DEFAULT_PLATFORM_COMMISSION_PERCENT)
      }
      else setVehicleConfigured(false)
      setDataReady(true)
    }).catch(e => { if (active) { notify(e instanceof Error ? e.message : 'No se pudieron cargar tus datos', 'error'); setDataReady(true) } })
    return () => { active = false }
  }, [auth.user?.id])
  useEffect(() => {
    if (!auth.user) return
    const refreshCurrentRate = () => {
      void auth.apiFetch<{ rules: DeliveryRate[]; currentRule: DeliveryRate | null }>('pricing/delivery')
        .then(pricing => { setDeliveryRates(pricing.rules); setCurrentDeliveryRate(pricing.currentRule) })
        .catch(() => undefined)
    }
    const timer = window.setInterval(refreshCurrentRate, 60_000)
    return () => window.clearInterval(timer)
  }, [auth.user?.id])
  const tripCost = useMemo(() => Number(km || 0) * litersPer100 / 100 * fuelPrice, [km, litersPer100, fuelPrice])
  const shownTrips = trips.filter(t => (filter === 'Todos' || t.mode === filter) && `${t.title} ${t.start} ${t.end}`.toLowerCase().includes(query.toLowerCase()))
  const selectedRoute = routeForChoice(routePlan, routeChoice)
  const routePreviews = routeChoicePreview(routePlan)
  const orderedDeliveryRates = useMemo(() => sortDeliveryRates(deliveryRates), [deliveryRates])
  const recentAddresses = useMemo(() => collectRecentAddresses(trips, baseAddress), [trips, baseAddress])
  const sharedTripCost = mode === 'Viaje compartido' && selectedRoute
    ? splitSharedTripCost(selectedRoute.totalCostClp, Number(passengers))
    : null
  const sharedRecordedCost = estimateRecordedTripCost(Number(actualDistanceKm) || 0, kmPerLiter, fuelPrice, Number(actualTollsClp) || 0)
  const sharedRecordedSplit = splitSharedTripCost(sharedRecordedCost.totalCostClp, Number(passengers))
  const appPassengerFare = mode === 'Viaje compartido' && selectedRoute?.fareDistanceMeters != null && selectedRoute.fareDurationSeconds != null
    ? estimateAppPassengerFare(selectedRoute.fareDistanceMeters, selectedRoute.fareDurationSeconds)
    : null
  const driverEarnings = appPassengerFare == null ? null : estimateDriverEarnings(appPassengerFare, platformCommissionPercent)
  const { monthKm, monthSpend } = monthMetrics(trips)
  const averageEfficiency = trips.length ? kmPerLiter : 0
  const currentSettings: VehicleSettings = { name: vehicleName, make: vehicleMake, model: vehicleModel, year: vehicleYear, fuelType, efficiencyKmPerLiter: kmPerLiter, fuelPriceClp: fuelPrice, baseAddress, baseCoordinates, platformCommissionPercent }
  const openVehicleEditor = () => { setTab('Mi vehículo'); setShowSettings(true) }
  const openBaseSettings = () => {
    baseAddressLookupId.current++
    setResolvingBaseAddress(false)
    setBasePointSelectionConfirmed(false)
    setDraftBaseAddress(baseAddress)
    setDraftBaseCoordinates(baseCoordinates)
    setDraftBasePlace(basePlace)
    if (tab !== 'Configuración') setSettingsReturnTab(tab)
    setTab('Configuración')
  }
  const closeBaseSettings = () => {
    baseAddressLookupId.current++
    setResolvingBaseAddress(false)
    setShowBasePicker(false)
    setTab(settingsReturnTab)
  }
  const pickBaseCoordinates = useCallback((coordinates: MapCoordinates) => {
    const lookupId = ++baseAddressLookupId.current
    setDraftBaseCoordinates(coordinates)
    setBasePointSelectionConfirmed(false)
    setResolvingBaseAddress(true)
    void reverseGeocodeMapbox(coordinates, import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN as string | undefined)
      .then((address) => {
        if (lookupId !== baseAddressLookupId.current) return
        const resolvedAddress = address ?? `Punto en Quintero (${coordinates[1].toFixed(5)}, ${coordinates[0].toFixed(5)}), Chile`
        const place = { id: `map-picked-${coordinates[0]},${coordinates[1]}`, name: resolvedAddress.split(',')[0], fullAddress: resolvedAddress, coordinates }
        setDraftBaseAddress(resolvedAddress)
        setDraftBasePlace(place)
        notify(address ? 'Dirección actualizada desde el mapa' : 'Punto marcado con coordenadas; no encontramos una dirección cercana.')
      })
      .catch(() => {
        if (lookupId !== baseAddressLookupId.current) return
        const resolvedAddress = `Punto en Quintero (${coordinates[1].toFixed(5)}, ${coordinates[0].toFixed(5)}), Chile`
        const place = { id: `map-picked-${coordinates[0]},${coordinates[1]}`, name: resolvedAddress, fullAddress: resolvedAddress, coordinates }
        setDraftBaseAddress(resolvedAddress)
        setDraftBasePlace(place)
        notify('Punto marcado, pero no se pudo resolver la dirección. Se guardarán sus coordenadas.')
      })
      .finally(() => {
        if (lookupId === baseAddressLookupId.current) setResolvingBaseAddress(false)
      })
  }, [])
  const planRoute = async (options: { routeStops?: string[]; targetPlace?: PlaceSuggestion | null; targetCoordinates?: MapCoordinates | null; targetMode?: 'Viaje compartido' | 'Delivery'; choice?: RouteChoice } = {}) => {
    const routeStops = options.routeStops ?? stops
    const targetPlace = options.targetPlace === undefined ? destinationPlace : options.targetPlace
    const targetCoordinates = options.targetCoordinates === undefined ? destinationCoordinates : options.targetCoordinates
    const targetMode = options.targetMode ?? mode
    const selectedChoice = options.choice ?? routeChoice
    if (!vehicleConfigured) { notify('Primero configura tu vehículo'); openVehicleEditor(); return }
    if (!baseAddress.trim()) { notify('Configura el punto base de salida y regreso'); openBaseSettings(); return }
    if (targetMode === 'Viaje compartido' && resolvingDestination && !options.targetPlace) { notify('Espera mientras buscamos la dirección del punto seleccionado'); return }
    if (targetMode === 'Viaje compartido' && !isValidDestinationSelection(targetPlace)) { notify('Selecciona y valida una dirección antes de calcular la ruta'); return }
    if (targetMode === 'Delivery' && routeStops.length === 0) { notify('Agrega al menos una parada de delivery'); return }
    setPlanning(true)
    try {
      const request = buildRouteRequest({ mode: targetMode, baseAddress, destination: targetPlace?.fullAddress ?? '', destinationCoordinates: targetCoordinates, stops: routeStops, tollsClp: tolls, participantCount: Number(passengers) || 1 })
      const result = await auth.apiFetch<RoutePlan>('routes/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) })
      if (targetMode === 'Delivery') {
        const pricing = await auth.apiFetch<{ currentRule: DeliveryRate | null }>('pricing/delivery')
        setCurrentDeliveryRate(pricing.currentRule)
      }
      setRoutePlan(result)
      setEnd(targetMode === 'Delivery' ? baseAddress.trim() : targetPlace!.fullAddress)
      const choice = routeForChoice(result, selectedChoice)
      if (choice) setKm((choice.distanceMeters / 1000).toFixed(1))
      if (!choice) notify(`Mapbox no encontró una ruta ${selectedChoice.toLowerCase()}`)
      return result
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudo calcular la ruta', 'error'); return null }
    finally { setPlanning(false) }
  }
  const pickDestinationCoordinates = useCallback((coordinates: MapCoordinates) => {
    const lookupId = ++draftDestinationLookupId.current
    setPickingDestination(true)
    setShowFullMap(true)
    setDraftDestination({ id: `draft-${coordinates[0]},${coordinates[1]}`, name: 'Buscando dirección…', fullAddress: 'Buscando dirección…', coordinates })
    setResolvingDraftDestination(true)
    void reverseGeocodeMapbox(coordinates, import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN as string | undefined)
      .then((address) => {
        if (lookupId !== draftDestinationLookupId.current) return
        const resolvedAddress = address ?? `Punto seleccionado (${coordinates[1].toFixed(5)}, ${coordinates[0].toFixed(5)}), Región de Valparaíso, Chile`
        const place = { id: `map-destination-${coordinates[0]},${coordinates[1]}`, name: resolvedAddress.split(',')[0], fullAddress: resolvedAddress, coordinates }
        setDraftDestination(place)
        notify(address ? 'Punto encontrado. Confírmalo para recalcular.' : 'Punto marcado con coordenadas. Confírmalo para recalcular.')
      })
      .catch(() => {
        if (lookupId !== draftDestinationLookupId.current) return
        const resolvedAddress = `Punto seleccionado (${coordinates[1].toFixed(5)}, ${coordinates[0].toFixed(5)}), Región de Valparaíso, Chile`
        const place = { id: `map-destination-${coordinates[0]},${coordinates[1]}`, name: 'Punto seleccionado', fullAddress: resolvedAddress, coordinates }
        setDraftDestination(place)
        notify('Punto marcado con coordenadas exactas. Confírmalo para recalcular.')
      })
      .finally(() => {
        if (lookupId === draftDestinationLookupId.current) setResolvingDraftDestination(false)
      })
  }, [])
  const openDestinationPicker = () => {
    setDraftDestination(destinationPlace)
    setResolvingDraftDestination(false)
    setPickingDestination(true)
    setShowFullMap(true)
  }
  const openFullRouteMap = () => {
    setPickingDestination(false)
    setDraftDestination(null)
    setShowFullMap(true)
  }
  const closeFullMap = () => {
    draftDestinationLookupId.current++
    setShowFullMap(false)
    setPickingDestination(false)
    setDraftDestination(null)
    setResolvingDraftDestination(false)
  }
  const confirmDraftDestination = async () => {
    if (resolvingDraftDestination) { notify('Espera a que terminemos de identificar el punto'); return }
    if (!isValidDestinationSelection(draftDestination)) { notify('Marca un punto válido en el mapa antes de confirmar'); return }
    let place = draftDestination!
    if (place.id.startsWith('map-destination-')) {
      const lookupId = draftDestinationLookupId.current
      setResolvingDraftDestination(true)
      try {
        const address = await reverseGeocodeMapbox(place.coordinates, import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN as string | undefined, undefined, true)
        const resolvedAddress = address ?? `Punto seleccionado (${place.coordinates[1].toFixed(5)}, ${place.coordinates[0].toFixed(5)}), Región de Valparaíso, Chile`
        place = { ...place, id: `confirmed-${place.id}`, name: resolvedAddress.split(',')[0], fullAddress: resolvedAddress }
      } catch {
        notify('No se pudo validar la dirección para guardarla. Intenta nuevamente.', 'error')
        return
      } finally {
        if (lookupId === draftDestinationLookupId.current) setResolvingDraftDestination(false)
      }
      if (lookupId !== draftDestinationLookupId.current) return
      setDraftDestination(place)
    }
    const result = await planRoute({ targetPlace: place, targetCoordinates: place.coordinates, targetMode: 'Viaje compartido' })
    if (result) {
      setDestinationPlace(place)
      setDestinationCoordinates(place.coordinates)
      setResolvingDestination(false)
      closeFullMap()
    }
  }
  const selectRouteChoice = (choice: RouteChoice) => {
    setRouteChoice(choice)
    if (!routePlan) {
      if (mode === 'Viaje compartido' && destinationPlace) void planRoute({ targetPlace: destinationPlace, targetCoordinates: destinationCoordinates, choice })
      else if (mode === 'Delivery' && stops.length > 0) void planRoute({ routeStops: stops, targetMode: 'Delivery', choice })
    }
  }
  const activeDelivery = trips.find((trip) => trip.mode === 'Delivery' && trip.status === 'in_progress')
  const deliveryStopsInOrder = activeDelivery?.stops ?? selectedRoute?.stopOrder.slice(1, -1) ?? stops
  const nextDeliveryStop = activeDelivery ? nextStopToComplete(deliveryStopsInOrder, activeDelivery.completedStops) : null
  const navigatingDelivery = mode === 'Delivery' ? activeDelivery : undefined
  const activeLeg = navigatingDelivery ? currentDeliveryLeg(navigatingDelivery.start, navigatingDelivery.stops, navigatingDelivery.completedStops) : null
  const activeLegKey = navigatingDelivery && activeLeg ? JSON.stringify([navigatingDelivery.id, activeLeg.origin, activeLeg.destination]) : ''
  const legOrigin = activeLeg?.origin
  const legDestination = activeLeg?.destination
  useEffect(() => {
    if (!activeLegKey || !legOrigin || !legDestination) return
    let cancelled = false
    setActiveLegState({ key: activeLegKey, plan: null, error: false })
    void auth.apiFetch<RoutePlan>('routes/plan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'delivery', origin: legOrigin, destination: legDestination, roundTrip: false }),
    }).then(plan => {
      if (!cancelled) setActiveLegState({ key: activeLegKey, plan, error: !plan.preferences.economical && !plan.preferences.fastest })
    }).catch(error => {
      if (cancelled) return
      setActiveLegState({ key: activeLegKey, plan: null, error: true })
      notify(error instanceof Error ? error.message : 'No se pudo cargar el trayecto hacia la siguiente entrega', 'error')
    })
    return () => { cancelled = true }
  }, [activeLegKey, legOrigin, legDestination, auth.apiFetch, legRetry])
  const currentLegPlan = activeLegState.key === activeLegKey ? activeLegState.plan : null
  const mapRoute = navigatingDelivery ? routeForChoice(currentLegPlan, routeChoice) : selectedRoute
  const mapDestination = navigatingDelivery ? mapRoute?.geometry.coordinates[mapRoute.geometry.coordinates.length - 1] ?? null : destinationCoordinates
  const showMapBase = mode === 'Delivery' && (!activeLeg || activeLeg.origin === navigatingDelivery?.start || activeLeg.returning)
  const mapLegend = <span className="route-legend"><span><i className={`legend-line ${activeLeg?.returning ? 'return' : 'outbound'}`}/>{activeLeg ? activeLeg.returning ? 'Regreso a base' : 'Entrega actual' : 'Ida'}</span>{!activeLeg && <span><i className="legend-line return"/> Regreso</span>}</span>
  const mapSummary = navigatingDelivery
    ? mapRoute ? `${(mapRoute.distanceMeters / 1000).toFixed(1).replace('.', ',')} km · ${formatDuration(mapRoute.durationSeconds)}` : activeLegState.key === activeLegKey && activeLegState.error ? 'No se pudo cargar el trayecto' : 'Cargando trayecto actual…'
    : selectedRoute ? `${(selectedRoute.distanceMeters / 1000).toFixed(1).replace('.', ',')} km · ${money(selectedRoute.totalCostClp)}` : baseCoordinates ? 'Base · vista de 8 cuadras' : 'Marca la base en el mapa para centrar'
  const openTripModal = () => {
    if (selectedRoute) setActualDistanceKm((selectedRoute.distanceMeters / 1000).toFixed(1))
    setActualTollsClp(String(tolls))
    setModal(true)
  }
  const openDeliveryCompletion = () => {
    if (!activeDelivery) return
    const nextPendingStop = nextStopToComplete(activeDelivery.stops, activeDelivery.completedStops)
    if (nextPendingStop) { notify(`Completa primero la parada ${shortPlaceAddress(nextPendingStop)}.`); return }
    setActualDistanceKm(activeDelivery.km.toFixed(1))
    setActualTollsClp(String(activeDelivery.tolls))
    setCompletionModal(true)
  }
  const updateStopProgress = async (stop: string) => {
    if (!activeDelivery) return
    const completedStops = markNextStopCompleted(deliveryStopsInOrder, activeDelivery.completedStops, stop)
    if (completedStops === activeDelivery.completedStops) return
    try {
      const result = await auth.apiFetch<{ completedStops: string[] }>(`trips/${activeDelivery.id}/progress`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ completedStops }),
      })
      setTrips((currentTrips) => currentTrips.map((trip) => trip.id === activeDelivery.id ? { ...trip, completedStops: result.completedStops } : trip))
      const next = nextStopToComplete(deliveryStopsInOrder, result.completedStops)
      notify(next ? `Entrega lista. Sigue con ${shortPlaceAddress(next)}.` : 'Todas las entregas están listas. Puedes finalizar el Delivery.')
    } catch (error) { notify(error instanceof Error ? error.message : 'No se pudo actualizar el progreso del delivery', 'error') }
  }
  const updateActiveDelivery = async (plannedRoute?: RoutePlan) => {
    if (!activeDelivery) return
    const planned = plannedRoute ?? await planRoute()
    const route = routeChoice === 'Económica' ? planned?.preferences.economical : planned?.preferences.fastest
    if (!route) return
    try {
      const deliveryStops = route.stopOrder.slice(1, -1)
      const updated = await auth.apiFetch<any>(`trips/${activeDelivery.id}/route`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ distanceMeters: Math.round(route.distanceMeters), durationSeconds: Math.round(route.durationSeconds), tollsClp: tolls, stops: deliveryStops, routeGeometry: route.geometry }) })
      setTrips((currentTrips) => currentTrips.map((trip) => trip.id === activeDelivery.id ? { ...trip, km: updated.distanceMeters / 1000, durationSeconds: updated.durationSeconds, amount: updated.totalCostClp, fuel: updated.fuelCostClp, tolls: updated.tollsClp, date: new Date(updated.startedAt).toLocaleString('es-CL'), stops: deliveryStops, completedStops: updated.completedStops ?? trip.completedStops.filter((stop) => deliveryStops.includes(stop)), routeGeometry: updated.routeGeometry ?? route.geometry } : trip))
      notify('Ruta de delivery actualizada con las nuevas paradas', 'success')
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudo actualizar el delivery', 'error') }
  }
  const completeDelivery = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!activeDelivery) return
    const distanceMeters = distanceKmToMeters(Number(actualDistanceKm))
    const tollsClp = Math.max(0, Math.round(Number(actualTollsClp) || 0))
    if (distanceMeters < 1) { notify('Ingresa los kilómetros reales recorridos'); return }
    setCompletingDelivery(true)
    try {
      const saved = await auth.apiFetch<any>(`trips/${activeDelivery.id}/complete`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ distanceMeters, tollsClp }) })
      setTrips((currentTrips) => currentTrips.map((trip) => trip.id === activeDelivery.id ? { ...trip, status: 'completed', km: saved.distanceMeters / 1000, amount: saved.totalCostClp, fuel: saved.fuelCostClp, tolls: saved.tollsClp, date: new Date(saved.completedAt).toLocaleString('es-CL') } : trip))
      setCompletionModal(false)
      notify('Delivery finalizado con kilómetros y peajes registrados', 'success')
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudo finalizar el delivery', 'error') }
    finally { setCompletingDelivery(false) }
  }
  const saveDeliveryRates = async () => {
    if (savingRates) return
    setSavingRates(true)
    try {
      const result = await auth.apiFetch<{ rules: DeliveryRate[] }>('pricing/delivery', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules: orderedDeliveryRates }) })
      setDeliveryRates(result.rules)
      const current = await auth.apiFetch<{ currentRule: DeliveryRate | null }>('pricing/delivery')
      setCurrentDeliveryRate(current.currentRule)
      setDeliveryRateEditorOpen(false)
      notify('Valor modificado', 'success')
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudieron guardar las tarifas', 'error') }
    finally { setSavingRates(false) }
  }
  const createTrip = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!baseAddress.trim() || (mode === 'Viaje compartido' && !destinationPlace) || (mode === 'Delivery' && stops.length === 0)) { notify('Completa el punto base y los datos de la ruta antes de guardarla'); return }
    if (!vehicleConfigured) { notify('Primero configura tu vehículo'); openVehicleEditor(); return }
    try {
      if (!selectedRoute) { notify('Calcula la ruta con Mapbox antes de guardarla'); return }
      const pricing = mode === 'Delivery' ? await auth.apiFetch<{ currentRule: DeliveryRate | null }>('pricing/delivery') : null
      if (pricing) setCurrentDeliveryRate(pricing.currentRule)
      const destination = mode === 'Delivery' ? baseAddress.trim() : destinationPlace!.fullAddress
      const savedStops = mode === 'Delivery' ? selectedRoute.stopOrder.slice(1, -1) : []
      const recordedDistanceMeters = mode === 'Viaje compartido' ? distanceKmToMeters(Number(actualDistanceKm)) : Math.round(selectedRoute.distanceMeters)
      const recordedTollsClp = mode === 'Viaje compartido' ? Math.max(0, Math.round(Number(actualTollsClp) || 0)) : tolls
      const saved = await auth.apiFetch<any>('trips', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: mode === 'Delivery' ? 'delivery' : 'shared', status: mode === 'Delivery' ? 'in_progress' : 'completed', origin: baseAddress.trim(), destination, stops: savedStops, distanceMeters: recordedDistanceMeters, durationSeconds: Math.round(selectedRoute.durationSeconds), tollsClp: recordedTollsClp, participantCount: Number(passengers), deliveryFeeClp: deliveryFeeClp(pricing?.currentRule), routeGeometry: selectedRoute.geometry }) })
      const completedAt = saved.completedAt ?? new Date().toISOString()
      const entry: Trip = { id: saved._id, title: `${saved.origin} → ${saved.destination}`, date: new Date(completedAt).toLocaleString('es-CL'), dateISO: saved.startedAt ?? completedAt, mode, status: saved.status, km: saved.distanceMeters / 1000, durationSeconds: saved.durationSeconds ?? selectedRoute.durationSeconds, amount: saved.totalCostClp, fuel: saved.fuelCostClp, tolls: saved.tollsClp, deliveryFee: saved.deliveryFeeClp, perPerson: saved.costPerParticipantClp, places: saved.participantCount, start: saved.origin, end: saved.destination, stops: saved.stops ?? [], completedStops: saved.completedStops ?? [], routeGeometry: saved.routeGeometry ?? selectedRoute.geometry }
      setTrips([entry, ...trips]); setStops(savedStops); setModal(false); setTab(mode === 'Delivery' ? 'Delivery' : 'Historial'); notify(mode === 'Delivery' ? 'Delivery iniciado. Sigue la primera parada.' : 'Ruta guardada en tu historial')
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudo guardar la ruta', 'error') }
  }
  const saveSettings = async (changes: Partial<VehicleSettings>, message: string) => {
    if (savingVehicle) return false
    setSavingVehicle(true)
    const next = { ...currentSettings, ...changes }
    try {
      await auth.apiFetch('vehicles/primary', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(vehicleSettingsPayload(next)) })
      setVehicleName(next.name.trim() || 'Mi auto'); setVehicleMake(next.make.trim()); setVehicleModel(next.model.trim()); setVehicleYear(next.year); setFuelType(next.fuelType)
      setKmPerLiter(next.efficiencyKmPerLiter); setFuelPrice(Math.round(next.fuelPriceClp)); setPlatformCommissionPercent(next.platformCommissionPercent)
      setBaseAddress(next.baseAddress.trim()); setBaseCoordinates(next.baseCoordinates)
      setBasePlace(next.baseCoordinates ? { id: 'saved-base', name: next.baseAddress, fullAddress: next.baseAddress.trim(), coordinates: next.baseCoordinates } : null)
      setVehicleConfigured(true)
      if (next.baseAddress !== baseAddress || JSON.stringify(next.baseCoordinates) !== JSON.stringify(baseCoordinates) || next.efficiencyKmPerLiter !== kmPerLiter || next.fuelPriceClp !== fuelPrice) setRoutePlan(null)
      notify(message, 'success')
      return true
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudieron guardar los cambios', 'error'); return false }
    finally { setSavingVehicle(false) }
  }

  const addStop = async () => {
    if (!newStopPlace || planning) return
    const nextStops = appendDeliveryStop(stops, newStopPlace.fullAddress)
    setStops(nextStops)
    setNewStop('')
    setNewStopPlace(null)
    setRoutePlan(null)
    const planned = await planRoute({ routeStops: nextStops, targetMode: 'Delivery' })
    if (activeDelivery && planned) await updateActiveDelivery(planned)
  }
  const removeStop = async (index: number) => {
    const nextStops = stops.filter((_, stopIndex) => stopIndex !== index)
    setStops(nextStops)
    setRoutePlan(null)
    if (nextStops.length === 0) return
    const planned = await planRoute({ routeStops: nextStops, targetMode: 'Delivery' })
    if (activeDelivery && planned) await updateActiveDelivery(planned)
  }
  const openPlanner = (nextMode: 'Viaje compartido' | 'Delivery') => {
    setMode(nextMode)
    setRoutePlan(null)
    setEnd(nextMode === 'Delivery' ? baseAddress : destinationPlace?.fullAddress ?? '')
    if (nextMode === 'Delivery') setDestinationCoordinates(null)
    setTab(nextMode)
  }

  if (isWaitingForWorkspace(auth.loading, Boolean(auth.user), dataReady, startupTimedOut)) return <div className="auth-loading">Preparando tu espacio de Mi Auto…</div>
  if (needsWorkspaceRetry(auth.loading, Boolean(auth.user), dataReady, startupTimedOut)) return <main className="startup-error" role="alert"><div><h1>No pudimos conectar con Mi Auto</h1><p>El servidor tardó demasiado en responder. Comprueba que el backend esté iniciado y vuelve a intentar.</p><button className="primary-btn" onClick={() => window.location.reload()}>Reintentar</button></div></main>
  if (!auth.user) return <LoginScreen />

  return <div className="app-shell">
    <AppHeader user={auth.user} page={tab} onSignOut={() => void auth.signOut()} onNavigate={page => {
      if (page === 'Delivery' || page === 'Viaje compartido') openPlanner(page)
      else if (page === 'Configuración') openBaseSettings()
      else setTab(page)
    }}/>
    <main className="workspace-main" id="workspace-content">
      {(tab === 'Resumen' || tab === 'Viaje compartido' || tab === 'Delivery') && <div className={`content ${tab !== 'Resumen' ? 'planner-content' : ''}`}>
        {tab === 'Resumen' ? <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> {new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).toUpperCase()}</div><h1>Hola, {auth.user.name.split(' ')[0]} <span className="wave">✳</span></h1><p className="subheading">Tus rutas, costos y kilómetros, todo en un solo lugar.</p></div></div> : <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> PLANIFICAR</div><h1>{tab === 'Delivery' ? 'Delivery' : 'Viaje compartido'}</h1><p className="subheading">{tab === 'Delivery' ? 'Organiza entregas en Quintero y vuelve a tu base.' : 'Calcula el viaje desde tu base, divide gastos y compara alternativas.'}</p></div><button className="text-btn planner-back" onClick={() => setTab('Resumen')}><ArrowRight size={15}/> Volver al resumen</button></div>}
        {tab === 'Resumen' && <div className="stats-grid">
          <Stat label="KILÓMETROS DEL MES" value={monthKm.toFixed(1).replace('.', ',')} unit="km" change="" up caption="rutas guardadas" icon={<Route size={18}/>} color="green"/>
          <Stat label="COSTO DE VIAJES" value={money(monthSpend)} unit="" change="" up={false} caption="combustible + peajes" icon={<Wallet size={18}/>} color="sand"/>
          <Stat label="RUTAS REGISTRADAS" value={String(trips.length)} unit="" change="" up caption="en tu historial" icon={<Navigation size={18}/>} color="blue"/>
          <Stat label="RENDIMIENTO CONFIGURADO" value={averageEfficiency.toFixed(1).replace('.', ',')} unit="km/l" change="" up caption={trips.length ? 'de tu vehículo' : 'configura tu vehículo'} icon={<Fuel size={18}/>} color="rose"/>
        </div>}

        {tab === 'Resumen' ? <section className="planner-launchers" aria-label="Elegir qué planificar">
          <button type="button" className="planner-launcher shared" onClick={() => openPlanner('Viaje compartido')}><span className="planner-launcher-icon"><Users size={19}/></span><span className="planner-launcher-copy"><b>Viaje compartido</b><small>Calcula gastos de ida y vuelta y cuánto aporta cada persona.</small></span><span className="planner-launcher-action">Planificar <ArrowRight size={15}/></span></button>
          <button type="button" className="planner-launcher delivery" onClick={() => openPlanner('Delivery')}><span className="planner-launcher-icon"><Navigation size={19}/></span><span className="planner-launcher-copy"><b>Delivery</b><small>Agrega entregas, organiza la ruta y registra su tarifa.</small></span><span className="planner-launcher-action">Planificar <ArrowRight size={15}/></span></button>
        </section> : <>
        <div className="section-heading"><div><h2>{activeDelivery && mode === 'Delivery' ? 'Delivery en curso' : mode === 'Delivery' ? 'Plan de entregas' : 'Ruta de ida y vuelta'}</h2><p>{mode === 'Delivery' ? activeDelivery ? 'Sigue las paradas en orden y vuelve a tu base al terminar.' : 'Agrega paradas; se visitarán antes de volver a la base.' : 'Selecciona un destino en la Región de Valparaíso para calcular.'}</p></div><button className="text-btn" onClick={openFullRouteMap}>Ver mapa completo <Expand size={14}/></button></div>
        {mode === 'Delivery' && !activeDelivery && <section className="delivery-rate-panel" aria-label="Tarifas de delivery"><div className="delivery-rate-panel-head"><div><span className="delivery-rate-eyebrow">COBRO POR HORARIO · CHILE</span><b>{currentDeliveryRate ? `Ahora: ${currentDeliveryRate.label} · ${money(currentDeliveryRate.amountClp)} por viaje` : 'Ahora: Gratis · $0 por viaje'}</b><small>Se aplica el precio al iniciar. Fuera de los horarios configurados, el delivery es gratis.</small></div><button type="button" className="text-btn" aria-expanded={deliveryRateEditorOpen} onClick={() => setDeliveryRateEditorOpen(open => !open)}>{deliveryRateEditorOpen ? 'Cerrar edición' : 'Editar tarifas'}</button></div><div className="delivery-rate-list">{orderedDeliveryRates.map(rate => <div key={rate.id} className={`delivery-rate-item ${currentDeliveryRate?.id === rate.id ? 'current' : ''}`}><b>{rate.label}</b><span>{rate.startTime}–{rate.endTime}</span><strong>{rate.amountClp === 0 ? 'Gratis · $0' : money(rate.amountClp)}</strong>{currentDeliveryRate?.id === rate.id && <small>Vigente</small>}</div>)}</div>{deliveryRateEditorOpen && <form className="pricing-editor delivery-pricing-editor" onSubmit={event => { event.preventDefault(); void saveDeliveryRates() }}><div className="pricing-editor-head"><div><b>Configurar tramos</b><small>Precios por viaje según hora de inicio</small></div><button type="button" className="icon-btn" aria-label="Agregar tramo horario" onClick={() => setDeliveryRates(rates => [...rates, { id: crypto.randomUUID(), label: 'Nuevo horario', startTime: '20:00', endTime: '22:00', amountClp: 1000 }])}><Plus size={16}/></button></div>{orderedDeliveryRates.map((rate, index) => <div className="rate-row" key={rate.id}><div className="rate-row-header"><label className="rate-field">Nombre del tramo<input aria-label={`Nombre tarifa ${index + 1}`} value={rate.label} onChange={e => setDeliveryRates(rates => rates.map(item => item.id === rate.id ? { ...item, label: e.target.value } : item))}/></label><button type="button" className="icon-btn rate-delete" aria-label={`Eliminar tramo ${rate.label}`} onClick={() => setDeliveryRates(rates => rates.filter(item => item.id !== rate.id))}><Trash2 size={15}/></button></div><div className="rate-row-hours"><label className="rate-field">Desde<input aria-label={`Desde ${rate.label}`} type="time" value={rate.startTime} onChange={e => setDeliveryRates(rates => rates.map(item => item.id === rate.id ? { ...item, startTime: e.target.value } : item))}/></label><label className="rate-field">Hasta<input aria-label={`Hasta ${rate.label}`} type="text" inputMode="numeric" placeholder="24:00" value={rate.endTime} onChange={e => setDeliveryRates(rates => rates.map(item => item.id === rate.id ? { ...item, endTime: e.target.value } : item))}/></label></div><label className="rate-field">Precio por viaje<div className="rate-price-input"><span>$</span><input aria-label={`Tarifa CLP ${rate.label}`} type="number" min="0" step="1" onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} value={rate.amountClp} onChange={e => setDeliveryRates(rates => rates.map(item => item.id === rate.id ? { ...item, amountClp: Number(e.target.value) } : item))}/><small>CLP</small></div></label></div>)}<button type="submit" className="outline-btn full" disabled={savingRates || deliveryRates.length === 0}><Check size={15}/>{savingRates ? 'Guardando tarifas…' : 'Guardar tarifas'}</button><small className="pricing-hint">Enter guarda los cambios. Los tramos no deben superponerse. Usa 24:00 para cerrar el día.</small></form>}</section>}
        <div className="route-card">
          <div className="route-left">
            <div className={`base-summary ${mode === 'Delivery' && !baseCoordinates ? 'needs-base-marker' : ''}`}><span className="base-pin"><MapPin size={16}/></span><div><small>SALIDA Y REGRESO</small><b title={baseAddress}>{baseAddress ? shortPlaceAddress(baseAddress) : 'Configura tu punto base'}</b><small>{mode === 'Delivery' ? baseCoordinates ? 'Punto base ubicado en el mapa' : 'Falta ubicar la base exacta en el mapa' : ''}</small></div><button type="button" onClick={openBaseSettings}>{baseAddress ? 'Ajustar base' : 'Configurar base'}</button></div>
            {mode === 'Viaje compartido' ? <div className="route-destination"><PlaceSearch id="route-destination" label="DESTINO DEL VIAJE · REGIÓN DE VALPARAÍSO" scope="valparaiso" value={end} selectedPlace={destinationPlace} recentAddresses={recentAddresses} placeholder="Busca una comuna o dirección en la V Región" onChange={value => { destinationLookupId.current++; setResolvingDestination(false); setEnd(value); setDestinationPlace(null); setDestinationCoordinates(null); setRoutePlan(null) }} onSelect={place => { destinationLookupId.current++; setResolvingDestination(false); if (place) { setDestinationPlace(place); setDestinationCoordinates(place.coordinates); setEnd(place.fullAddress); setRoutePlan(null); void planRoute({ targetPlace: place, targetCoordinates: place.coordinates, targetMode: 'Viaje compartido' }) } else setRoutePlan(null) }} onPickOnMap={openDestinationPicker}/><p>La ruta se recalcula al confirmar una dirección. El pin abre el mapa para cambiar el destino con precisión.</p></div> : <div className="delivery-stops"><div className="delivery-stops-heading"><div><b>Paradas de entrega</b><small>{activeDelivery ? 'Completa la parada actual para avanzar a la siguiente.' : 'Se agregan antes del regreso a tu base · Quintero.'}</small></div><span>{activeDelivery ? `${activeDelivery.completedStops.length}/${activeDelivery.stops.length}` : stops.length}</span></div><div className="stop-list">{deliveryStopsInOrder.map((stop, index) => { const completed = Boolean(activeDelivery?.completedStops.includes(stop)); const isNext = activeDelivery && stop === nextDeliveryStop; return <div key={`${stop}-${index}`} className={`stop-chip ${completed ? 'is-complete' : ''} ${isNext ? 'is-next' : ''}`}><i>{completed ? <Check size={12}/> : index + 1}</i><span className="stop-address" title={stop}>{shortPlaceAddress(stop)}{isNext && <small>Siguiente parada</small>}</span>{activeDelivery && isNext && <button type="button" className="stop-progress-btn" aria-label={`Marcar como realizada: ${stop}`} onClick={() => void updateStopProgress(stop)}><Check size={12}/><span>Marcar lista</span></button>}{!activeDelivery && <button type="button" className="stop-remove" aria-label={`Quitar ${stop}`} onClick={() => void removeStop(index)}><X size={13}/></button>}</div> })}{activeDelivery && !nextDeliveryStop && <div className="delivery-all-stops-done"><Check size={14}/> Todas las paradas están listas. Puedes finalizar el Delivery.</div>}</div><div className="stop-add"><PlaceSearch id="delivery-stop" label="AGREGAR DIRECCIÓN · QUINTERO" scope="quintero" value={newStop} selectedPlace={newStopPlace} recentAddresses={recentAddresses} placeholder="Busca dónde entregar en Quintero" onChange={value => { setNewStop(value); setNewStopPlace(null) }} onSelect={place => { if (place) { setNewStopPlace(place); setNewStop(place.fullAddress) } else setNewStopPlace(null) }}/><button type="button" className="add-stop-btn" disabled={!newStopPlace || planning} onClick={() => void addStop()}><Plus size={15}/><span>{planning ? 'Calculando…' : 'Agregar parada'}</span></button></div></div>}
            <div className={`route-fields ${mode === 'Delivery' ? 'route-fields-delivery' : ''}`}><label>Peajes estimados<input type="number" min="0" step="100" onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} value={tolls} onChange={e => { setTolls(Number(e.target.value)); setRoutePlan(null) }}/></label>{mode === 'Viaje compartido' && <label>Personas que aportan (incluye conductor)<input type="number" min="1" max="50" onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} value={passengers} onChange={e => setPassengers(e.target.value)}/></label>}</div>
            {mode === 'Viaje compartido' && <CommissionSettings value={platformCommissionPercent} saving={savingVehicle} onSave={percent => saveSettings({ platformCommissionPercent: percent }, 'Ajuste de estimación guardado')}/>}
            <div className="route-options"><button type="button" aria-pressed={routeChoice === 'Económica'} className={routeChoice === 'Económica' ? 'selected' : ''} onClick={() => selectRouteChoice('Económica')}><Wallet size={15}/><span><b>Económica</b><small>{routePreviews.economical ? `${money(routePreviews.economical.totalCostClp)} · ${(routePreviews.economical.distanceMeters / 1000).toFixed(1).replace('.', ',')} km` : 'Calcula el costo menor'}</small></span><i/></button><button type="button" aria-pressed={routeChoice === 'Más rápida'} className={routeChoice === 'Más rápida' ? 'selected' : ''} onClick={() => selectRouteChoice('Más rápida')}><Clock3 size={15}/><span><b>Más rápida</b><small>{routePreviews.fastest ? `${Math.round(routePreviews.fastest.durationSeconds / 60)} min · ${money(routePreviews.fastest.totalCostClp)}` : 'Calcula el menor tiempo'}</small></span><i/></button></div>
            {routePreviews.economical && routePreviews.fastest && routePreviews.economical.id === routePreviews.fastest.id && <p className="route-single-option-note">Mapbox encontró una sola alternativa para este destino.</p>}
            <button className="outline-btn route-action" disabled={planning} onClick={() => void (activeDelivery && mode === 'Delivery' ? updateActiveDelivery() : planRoute())}><LocateFixed size={16}/>{planning ? 'Calculando…' : routePlan || activeDelivery ? 'Recalcular ruta' : 'Calcular ruta'}</button>
            {routePlan && <div className="route-result">
              {mode === 'Delivery' && selectedRoute && <section className="delivery-price-summary" aria-label="Estimación del delivery"><div><small>Gasto estimado del auto</small><b>{money(selectedRoute.totalCostClp)}</b></div><div><small>{currentDeliveryRate ? `Tarifa · ${currentDeliveryRate.label}` : 'Tarifa vigente'}</small><b>{deliveryFeeClp(currentDeliveryRate) === 0 ? 'Gratis · $0' : money(deliveryFeeClp(currentDeliveryRate))}</b></div><div><small>Resultado estimado <span>(tarifa − gasto del auto)</span></small><b>{money(deliveryResultClp(deliveryFeeClp(currentDeliveryRate), selectedRoute.totalCostClp))}</b></div></section>}
              {sharedTripCost && selectedRoute && <section className="shared-cost-summary" aria-label="Estimación de gastos del viaje compartido">
                <div className="shared-cost-total"><span>Gasto total estimado</span><b>{money(sharedTripCost.totalCostClp)}</b></div>
                <div className="shared-cost-breakdown"><span>Combustible <b>{money(selectedRoute.fuelCostClp)}</b></span><span>Peajes <b>{money(selectedRoute.tollsClp)}</b></span></div>
                <div className="shared-cost-split"><span><b>Aporte por persona</b><small>Se divide entre {sharedTripParticipantLabel(sharedTripCost.participantCount)}</small></span><strong>{money(sharedTripCost.costPerParticipantClp)}</strong></div>
                {driverEarnings && <div className="app-fare-summary">
                  <div className="app-fare-heading"><span><b>Tarifa bruta estimada al pasajero</b><small>Referencia tipo Cabify Valparaíso · solo ida</small></span><strong>{money(driverEarnings.grossFareClp)}</strong></div>
                  <div className="app-fare-fee"><span>Descuento de plataforma ({driverEarnings.commissionPercent}%)</span><b>−{money(driverEarnings.platformFeeClp)}</b></div>
                  <div className="app-fare-net"><span><b>Ingreso neto estimado del conductor</b><small>Antes del gasto de combustible y peajes</small></span><strong>{money(driverEarnings.netDriverEarningsClp)}</strong></div>
                  <div className={`app-fare-margin ${driverEarnings.netDriverEarningsClp - sharedTripCost.totalCostClp < 0 ? 'negative' : ''}`}><span>Saldo tras cubrir el gasto del auto (ida y vuelta)</span><b>{money(driverEarnings.netDriverEarningsClp - sharedTripCost.totalCostClp)}</b></div>
                  <small className="app-fare-note">Estimación referencial: $724 base + $320/km + $95/min, mínimo $1.500. Comisión editable en Datos del vehículo. Sin tarifa dinámica ni peajes de ida.</small>
                </div>}
              </section>}
              <b>{selectedRoute ? `${(selectedRoute.distanceMeters / 1000).toFixed(1).replace('.', ',')} km · ${Math.round(selectedRoute.durationSeconds / 60)} min` : 'Sin ruta'}</b><span>{routePlan.notice}</span>{activeDelivery && mode === 'Delivery' ? <button className="primary-btn" disabled={!selectedRoute || planning} onClick={() => void updateActiveDelivery()}><Route size={15}/> Recalcular delivery activo</button> : <button className="primary-btn" disabled={!selectedRoute} onClick={openTripModal}><Plus size={15}/>{mode === 'Delivery' ? 'Iniciar delivery' : 'Guardar viaje compartido'}</button>}
            </div>}
          </div>
          <div className="map-panel">{activeLeg && <div className="active-leg-heading"><div><small>{activeLeg.returning ? 'REGRESO A BASE' : 'ENTREGA ACTUAL'}</small><b>{shortPlaceAddress(activeLeg.destination)}</b><span>Desde {shortPlaceAddress(activeLeg.origin)}</span></div>{activeLegState.key === activeLegKey && activeLegState.error && <button type="button" className="outline-btn" onClick={() => setLegRetry(value => value + 1)}>Reintentar trayecto</button>}</div>}<div className="map-topline"><span><MapPin size={14}/> Quintero, Valparaíso</span><span className="map-tag">{mapRoute ? 'RUTA MAPBOX' : 'MAPBOX'}</span></div><RouteMap geometry={mapRoute?.geometry} outboundGeometry={activeLeg?.returning ? undefined : mapRoute?.outboundGeometry} returnGeometry={activeLeg ? null : mapRoute?.returnGeometry} returnOnly={activeLeg?.returning} baseCoordinates={baseCoordinates} destinationCoordinates={mode === 'Viaje compartido' || activeLeg ? mapDestination : null} showBaseMarker={showMapBase} onPickDestination={mode === 'Viaje compartido' ? pickDestinationCoordinates : undefined}/><div className="map-bottom">{mapLegend}<span className="map-distance">{mapSummary}</span></div></div>
        </div>
        </>}

        {activeDelivery && (tab === 'Delivery' || tab === 'Resumen') && <div className="active-delivery"><div><span className="delivery-pulse"/><div><b>Delivery en curso</b><small>{activeDelivery.start} → {activeDelivery.end} · {activeDelivery.completedStops.length}/{activeDelivery.stops.length} entregas · {activeDelivery.km.toFixed(1)} km</small></div></div><button type="button" className="outline-btn" onClick={openDeliveryCompletion}><Check size={15}/> Finalizar delivery</button></div>}
        {tab === 'Resumen' && <>
        <div className="lower-grid"><section className="panel recent-panel"><div className="panel-head"><div><h2>Rutas recientes</h2><p>Tu actividad más reciente</p></div><button className="text-btn" onClick={() => setTab('Historial')}>Ver historial <ArrowRight size={15}/></button></div><div className="recent-list">{trips.slice(0,3).map((trip, i) => <TripRow key={trip.id} trip={trip} i={i}/>)}</div></section>
          <section className="panel efficiency-panel"><div className="panel-head"><div><h2>Kilómetros recientes</h2><p>Actividad real guardada</p></div><button className="icon-btn soft"><SlidersHorizontal size={16}/></button></div><div className="chart"><div className="chart-grid"><span>30 km</span><span>20 km</span><span>10 km</span><span>0 km</span></div><div className="bars">{weekDistance(trips).map(({ day, km: dayKm, height }, i) => <div className="bar-col" key={`${day}-${i}`}><div className={`bar ${i === (new Date().getDay() + 6) % 7 ? 'highlight' : ''}`} style={{ height: `${height}%` }}/><small>{day}</small><em>{dayKm.toFixed(1)}</em></div>)}</div></div><div className="chart-foot"><span>Últimos 7 días</span><b>{weekDistance(trips).reduce((sum, item) => sum + item.km, 0).toFixed(1).replace('.', ',')} km</b></div></section>
        </div>
        <div className="route-estimation-note">Los costos son estimaciones basadas en el rendimiento configurado de tu vehículo. <button onClick={openVehicleEditor}>Ajustar consumo y combustible</button></div>
        </>}
      </div>}

      {tab === 'Historial' && <div className="content history-content"><div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> TU ACTIVIDAD</div><h1>Historial de rutas</h1><p className="subheading">Revisa kilómetros, costos estimados y recorridos guardados.</p></div><button className="primary-btn" onClick={openTripModal}><Plus size={18}/> Registrar ruta</button></div><div className="history-summary"><div><small>RUTAS GUARDADAS</small><b>{trips.length}</b></div><div><small>KILÓMETROS REGISTRADOS</small><b>{trips.reduce((s,t)=>s+t.km,0).toFixed(1).replace('.',',')} km</b></div><div><small>COSTO TOTAL EST.</small><b>{money(trips.reduce((s,t)=>s+t.amount,0))}</b></div></div><div className="history-tools"><div className="searchbox"><input placeholder="Buscar origen o destino…" value={query} onChange={e=>setQuery(e.target.value)}/><span>⌕</span></div><div className="filter-group">{['Todos','Viaje compartido','Delivery'].map(f=><button className={filter===f?'chosen':''} key={f} onClick={()=>setFilter(f)}>{f}</button>)}</div></div><div className="panel history-table"><div className="table-head"><span>RUTA</span><span>TIPO</span><span>FECHA</span><span>DISTANCIA</span><span>COSTO EST.</span><span/></div>{shownTrips.map((t,i)=><TripRow key={t.id} trip={t} i={i} detailed/>)}{shownTrips.length===0&&<div className="empty">No hay rutas que coincidan con tu búsqueda.</div>}</div></div>}

      {tab === 'Mi vehículo' && (showSettings ? <VehicleEditor value={currentSettings} configured={vehicleConfigured} saving={savingVehicle} onCancel={() => setShowSettings(false)} onSave={async changes => { const saved = await saveSettings(changes, 'Vehículo actualizado'); if (saved) setShowSettings(false); return saved }}/>
        : <VehicleProfile configured={vehicleConfigured} name={vehicleName} make={vehicleMake} model={vehicleModel} year={vehicleYear} fuelType={fuelType} kmPerLiter={kmPerLiter} litersPer100={litersPer100} fuelPrice={fuelPrice} trips={trips} onEdit={openVehicleEditor}/>)}
      {tab === 'Configuración' && <BaseSettings value={currentSettings} draft={{ ...currentSettings, baseAddress: draftBaseAddress, baseCoordinates: draftBaseCoordinates }} selectedPlace={draftBasePlace} recentAddresses={recentAddresses} resolving={resolvingBaseAddress} saving={savingVehicle} confirmed={basePointSelectionConfirmed}
        onAddressChange={value => { baseAddressLookupId.current++; setResolvingBaseAddress(false); setBasePointSelectionConfirmed(false); setDraftBaseAddress(value); setDraftBaseCoordinates(null); setDraftBasePlace(null) }}
        onSelect={place => { baseAddressLookupId.current++; setResolvingBaseAddress(false); setDraftBasePlace(place); setDraftBaseCoordinates(place?.coordinates ?? null); setBasePointSelectionConfirmed(false); if (place) setDraftBaseAddress(place.fullAddress) }}
        onOpenMap={() => setShowBasePicker(true)} onCancel={closeBaseSettings}
        onSave={() => { void (async () => {
          let address = draftBaseAddress
          const coordinates = draftBaseCoordinates
          if (coordinates && draftBasePlace?.id.startsWith('map-picked-')) {
            const lookupId = baseAddressLookupId.current
            setResolvingBaseAddress(true)
            try {
              address = await reverseGeocodeMapbox(coordinates, import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN as string | undefined, undefined, true)
                ?? `Punto en Quintero (${coordinates[1].toFixed(5)}, ${coordinates[0].toFixed(5)}), Chile`
            } catch {
              notify('No se pudo validar la dirección para guardarla. Intenta nuevamente.', 'error')
              return
            } finally {
              if (lookupId === baseAddressLookupId.current) setResolvingBaseAddress(false)
            }
            if (lookupId !== baseAddressLookupId.current) return
            setDraftBaseAddress(address)
            setDraftBasePlace({ ...draftBasePlace, id: `confirmed-${draftBasePlace.id}`, name: address.split(',')[0], fullAddress: address })
          }
          if (await saveSettings({ baseAddress: address, baseCoordinates: coordinates }, 'Punto base guardado')) closeBaseSettings()
        })() }}/>}
    </main>
    <AppFooter onHelp={() => notify('Planifica un viaje compartido o un delivery. Configura el rendimiento en Mi vehículo y tu salida y regreso en Configuración → Punto base.')}/>

    {showFullMap && <div className="full-map-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closeFullMap() }}><section className={`full-map-dialog ${pickingDestination ? 'is-picking-destination' : ''}`} role="dialog" aria-modal="true" aria-label={pickingDestination ? 'Cambiar destino' : 'Mapa completo de la ruta'}><header className="full-map-header"><div><small>{pickingDestination ? 'CAMBIAR DESTINO' : 'MAPA AMPLIADO'}</small><b>{pickingDestination ? (draftDestination ? shortPlaceAddress(draftDestination.fullAddress) : 'Marca un nuevo punto') : mapSummary}</b><span>{pickingDestination ? 'El mapa está centrado en unas cuadras alrededor del punto. Marca otra ubicación y confírmala.' : activeLeg ? `Hacia ${shortPlaceAddress(activeLeg.destination)}` : selectedRoute ? 'Vista centrada en el recorrido completo, ida y vuelta.' : 'Al calcular, el mapa encuadrará la ruta completa.'}</span></div><button type="button" className="icon-btn" aria-label="Cerrar mapa" onClick={closeFullMap}><X size={19}/></button></header><div className="map-panel full-map-panel"><div className="map-topline"><span><MapPin size={14}/> {pickingDestination ? 'Punto de destino' : 'Quintero, Valparaíso'}</span><span className="map-tag">{pickingDestination ? 'SELECCIÓN' : mapRoute ? 'RUTA MAPBOX' : 'MAPBOX'}</span></div><RouteMap geometry={pickingDestination ? undefined : mapRoute?.geometry} outboundGeometry={pickingDestination || activeLeg?.returning ? undefined : mapRoute?.outboundGeometry} returnGeometry={pickingDestination || activeLeg ? undefined : mapRoute?.returnGeometry} returnOnly={!pickingDestination && activeLeg?.returning} baseCoordinates={baseCoordinates} showBaseMarker={showMapBase} destinationCoordinates={pickingDestination ? draftDestination?.coordinates ?? destinationCoordinates : mapDestination} destinationPickerMode={pickingDestination} onPickDestination={mode === 'Viaje compartido' && pickingDestination ? pickDestinationCoordinates : undefined}/><div className="map-bottom">{pickingDestination ? <><span className="map-distance">{resolvingDraftDestination ? 'Buscando la dirección del punto…' : draftDestination ? `Seleccionado: ${shortPlaceAddress(draftDestination.fullAddress)}` : 'Haz clic en el mapa para elegir el nuevo destino'}</span><span className="map-distance">Acerca el mapa con + o − para ajustar el punto</span></> : <>{mapLegend}<span className="map-distance">{mapSummary}</span></>}</div></div>{pickingDestination && <footer className="destination-picker-actions"><span>{resolvingDraftDestination ? 'Espera a que se valide la dirección.' : 'La ruta se actualizará solo al confirmar este destino.'}</span><button type="button" className="outline-btn" onClick={closeFullMap}>Cancelar</button><button type="button" className="primary-btn" disabled={planning || resolvingDraftDestination || !isValidDestinationSelection(draftDestination)} onClick={() => void confirmDraftDestination()}><Check size={15}/>{planning ? 'Recalculando…' : 'Confirmar y recalcular'}</button></footer>}</section></div>}
    {modal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><form className="trip-modal" role="dialog" aria-modal="true" aria-labelledby="trip-modal-title" onSubmit={createTrip}><div className="modal-head"><div><div className="eyebrow"><span className="eyebrow-line"/> NUEVO REGISTRO</div><h2 id="trip-modal-title">{mode === 'Delivery' ? 'Iniciar delivery' : 'Guardar viaje compartido'}</h2><p>La ruta completa incluye el regreso a tu punto base.</p></div><button type="button" className="icon-btn" aria-label="Cerrar registro" onClick={()=>setModal(false)}><X size={19}/></button></div><div className="modal-route-kind">{mode === 'Delivery' ? <Navigation size={16}/> : <Users size={16}/>} {mode}</div><section className="trip-modal-route" aria-label="Recorrido a confirmar">
        <div className="trip-modal-base"><span className="trip-modal-point"><MapPin size={16}/></span><div><small>Salida y regreso</small><b title={baseAddress}>{shortPlaceAddress(baseAddress)}</b></div></div>
        <div className="trip-modal-stops"><h3>{mode === 'Delivery' ? `Paradas de entrega (${deliveryStopsInOrder.length})` : 'Destino'}</h3>
          <ol>{(mode === 'Delivery' ? deliveryStopsInOrder : [end]).map((address, index) => <li key={`${address}-${index}`}><span>{index + 1}</span><p title={address}>{shortPlaceAddress(address)}</p></li>)}</ol>
          {mode === 'Delivery' && <p className="trip-modal-return"><Route size={14}/> Al completar las entregas, vuelves a tu base.</p>}
        </div>
      </section><div className="form-two"><label className="form-label">{mode === 'Viaje compartido' ? 'Kilómetros reales del odómetro' : 'Distancia estimada, ida y vuelta'}<input type={mode === 'Viaje compartido' ? 'number' : 'text'} min="0.1" max="2000" step="0.1" onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} value={mode === 'Viaje compartido' ? actualDistanceKm : selectedRoute ? `${(selectedRoute.distanceMeters / 1000).toFixed(1).replace('.', ',')} km` : 'Calcula la ruta primero'} readOnly={mode === 'Delivery'} required={mode === 'Viaje compartido'} onChange={event => setActualDistanceKm(event.target.value)}/>{mode === 'Viaje compartido' && <small>Confirma los kilómetros recorridos con el odómetro.</small>}</label><label className="form-label">Tiempo estimado, ida y vuelta<input type="text" value={selectedRoute ? formatDuration(selectedRoute.durationSeconds) : 'Calcula la ruta primero'} readOnly/></label></div>{mode === 'Viaje compartido' && <label className="form-label">Personas que aportan (incluye conductor)<input type="number" min="1" max="50" step="1" onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} value={passengers} onChange={e=>setPassengers(e.target.value)}/></label>}<div className="form-two"><label className="form-label">{mode === 'Viaje compartido' ? 'Peajes reales' : 'Peajes estimados'}<input type="number" min="0" max="10000000" step="1" onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} value={mode === 'Viaje compartido' ? actualTollsClp : tolls} readOnly={mode === 'Delivery'} onChange={event => setActualTollsClp(event.target.value)}/></label>{mode === 'Viaje compartido' && <label className="form-label">Gasto del auto recalculado<input type="text" readOnly value={money(sharedRecordedCost.totalCostClp)}/></label>}</div><div className="estimate"><div><Fuel size={17}/><span>{mode === 'Delivery' ? `Gasto auto · ${money(tolls)} en peajes` : 'Gasto recalculado con los datos reales'}</span></div><b>{money(mode === 'Viaje compartido' ? sharedRecordedCost.totalCostClp : selectedRoute?.totalCostClp ?? tripCost)}</b><small>{mode === 'Delivery' ? `Tarifa de este delivery: ${deliveryFeeClp(currentDeliveryRate) === 0 ? 'Gratis · $0' : `${currentDeliveryRate!.label} · ${money(deliveryFeeClp(currentDeliveryRate))}`}` : `Se divide entre ${sharedTripParticipantLabel(sharedRecordedSplit.participantCount)}: ${money(sharedRecordedSplit.costPerParticipantClp)} c/u`}</small></div>{mode === 'Viaje compartido' && driverEarnings && sharedTripCost && <div className="fare-modal-summary"><div><span>Tarifa bruta de referencia (ida)</span><b>{money(driverEarnings.grossFareClp)}</b></div><div><span>Ingreso neto estimado conductor</span><b>{money(driverEarnings.netDriverEarningsClp)}</b></div><small>Referencia tipo Cabify Valparaíso; el valor real de cada app puede variar.</small></div>}<button type="submit" className="primary-btn full"><Check size={17}/> {mode === 'Delivery' ? 'Iniciar delivery' : 'Guardar en historial'}</button><p className="modal-footnote">El combustible se estima con el rendimiento configurado; usa los kilómetros y peajes reales.</p></form></div>}
    {completionModal && activeDelivery && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !completingDelivery) setCompletionModal(false) }}><form className="trip-modal" onSubmit={completeDelivery}><div className="modal-head"><div><div className="eyebrow"><span className="eyebrow-line"/> CIERRE DE RECORRIDO</div><h2>Finalizar delivery</h2><p>Registra la distancia recorrida y los peajes que pagaste.</p></div><button type="button" className="icon-btn" disabled={completingDelivery} onClick={() => setCompletionModal(false)}><X size={19}/></button></div><div className="form-two"><label className="form-label">Kilómetros reales<input type="number" min="0.1" max="2000" step="0.1" value={actualDistanceKm} onChange={event => setActualDistanceKm(event.target.value)} required/><small>Confirma la distancia total con el odómetro.</small></label><label className="form-label">Peajes pagados<input type="number" min="0" max="10000000" step="1" value={actualTollsClp} onChange={event => setActualTollsClp(event.target.value)} required/><small>Ingresa el monto real, o 0 si no pagaste.</small></label></div><div className="estimate"><div><Fuel size={17}/><span>Combustible estimado con tu rendimiento</span></div><b>{money(estimateRecordedTripCost(Number(actualDistanceKm) || 0, kmPerLiter, fuelPrice, Number(actualTollsClp) || 0).totalCostClp)}</b><small>Se actualizan kilómetros, gasto de combustible y peajes del historial. La tarifa de delivery se conserva.</small></div><button type="submit" className="primary-btn full" disabled={completingDelivery}><Check size={17}/>{completingDelivery ? 'Guardando cierre…' : 'Guardar y finalizar'}</button></form></div>}
    {showBasePicker && <div className="base-picker-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setShowBasePicker(false)}}><section className="base-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="base-picker-title"><header><div><small>UBICACIÓN DEL VEHÍCULO</small><h2 id="base-picker-title">Marca la esquina exacta</h2><p>{resolvingBaseAddress ? 'Buscando la dirección del punto…' : draftBaseAddress ? shortPlaceAddress(draftBaseAddress) : 'Haz clic donde está tu casa para fijar el punto base.'}</p></div><button type="button" className="icon-btn" aria-label="Cerrar mapa" onClick={()=>setShowBasePicker(false)}><X size={18}/></button></header><RouteMap baseCoordinates={draftBaseCoordinates} onPickBase={pickBaseCoordinates}/><footer><span>El punto vuelve al formulario. Pulsa Guardar base para conservarlo.</span><button type="button" className="primary-btn" disabled={!draftBaseCoordinates || resolvingBaseAddress} onClick={()=>{setBasePointSelectionConfirmed(true);setShowBasePicker(false);notify(draftBaseAddress === baseAddress && JSON.stringify(draftBaseCoordinates) === JSON.stringify(baseCoordinates) ? 'Este punto ya es tu base guardada.' : 'Punto seleccionado. Pulsa Guardar base para guardarlo en tu cuenta.')}}><Check size={15}/>{resolvingBaseAddress ? 'Buscando dirección…' : 'Usar este punto'}</button></footer></section></div>}
  </div>
}

function VehicleProfile({ configured, name, make, model, year, fuelType, kmPerLiter, litersPer100, fuelPrice, trips, onEdit }: {
  configured: boolean; name: string; make: string; model: string; year: string; fuelType: FuelType
  kmPerLiter: number; litersPer100: number; fuelPrice: number; trips: Trip[]; onEdit: () => void
}) {
  const totalKm = registeredKilometers(trips)
  const totalFuelSpend = recordedFuelSpend(trips)
  const vehicleDescription = [make, model, year].filter(Boolean).join(' · ')

  return <div className="content vehicle-content">
    <div className="welcome-row">
      <div><div className="eyebrow"><span className="eyebrow-line"/> PERFIL DE CONDUCCIÓN</div><h1>Mi vehículo</h1><p className="subheading">La información que usamos para estimar tus rutas y consumos.</p></div>
      <button className="primary-btn" onClick={onEdit}><Settings2 size={17}/>{configured ? 'Editar vehículo' : 'Configurar vehículo'}</button>
    </div>
    <section className={`vehicle-hero ${configured ? '' : 'vehicle-unconfigured'}`}>
      <div className="vehicle-illustration" aria-hidden="true"><div className="vehicle-sun"/><div className="vehicle-road vehicle-road-one"/><div className="vehicle-road vehicle-road-two"/><div className="vehicle-icon"><CarFront size={70} strokeWidth={1.35}/></div><span>MI AUTO · QUINTERO</span></div>
      <div className="vehicle-summary">
        <div className={`vehicle-status ${configured ? 'is-configured' : ''}`}><i/>{configured ? 'VEHÍCULO PRINCIPAL' : 'FICHA PENDIENTE'}</div>
        <h2>{configured ? name : 'Cuéntanos de tu auto'}</h2>
        <p>{configured ? (vehicleDescription || 'Agrega marca, modelo y año para completar la ficha.') : 'Completa sus datos para calcular costos de combustible y comparar rutas.'}</p>
        <div className="vehicle-tags">{configured && <span>{fuelTypeLabels[fuelType]}</span>}{configured && year && <span>{year}</span>}<span>{configured ? 'Datos guardados en tu cuenta' : 'Solo toma un minuto'}</span></div>
        <button className="vehicle-edit-link" onClick={onEdit}><Settings2 size={15}/>{configured ? 'Actualizar ficha del vehículo' : 'Completar ficha del vehículo'}<ArrowRight size={15}/></button>
      </div>
    </section>
    <section className="vehicle-metrics" aria-label="Resumen del vehículo">
      <article className="vehicle-metric metric-mint"><small>RENDIMIENTO</small><b>{configured ? `${kmPerLiter.toFixed(1).replace('.', ',')} km/L` : 'Por configurar'}</b><span>{configured ? 'Kilómetros por litro' : 'Dato del vehículo'}</span></article>
      <article className="vehicle-metric metric-peach"><small>CONSUMO EQUIVALENTE</small><b>{configured ? `${litersPer100.toFixed(1).replace('.', ',')} L` : '—'}</b><span>{configured ? 'Litros cada 100 km' : 'Se calcula desde km/L'}</span></article>
      <article className="vehicle-metric metric-yellow"><small>KILÓMETROS REGISTRADOS</small><b>{totalKm.toFixed(1).replace('.', ',')} km</b><span>En tus rutas guardadas</span></article>
      <article className="vehicle-metric metric-lilac"><small>COMBUSTIBLE REGISTRADO</small><b>{money(totalFuelSpend)}</b><span>{configured ? `Referencia: ${money(fuelPrice)} por litro` : 'Gasto guardado en tus rutas'}</span></article>
    </section>
    <div className="vehicle-note"><ShieldCheck size={18}/><span><b>Cómo usamos estos datos</b><br/>El rendimiento y el precio por litro alimentan las estimaciones. Los kilómetros y gastos mostrados vienen de tus rutas guardadas; no leemos el odómetro automáticamente.</span></div>
  </div>
}

function Stat({label,value,unit,change,up,caption,icon,color}:{label:string,value:string,unit:string,change:string,up:boolean,caption:string,icon:React.ReactNode,color:string}) { return <div className="stat-card"><div className={`stat-icon ${color}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}<span>{unit}</span></div><div className="stat-change">{change&&<b className={up?'up':'down'}>{up?<ArrowUpRight size={13}/>:<ArrowDownRight size={13}/>} {change}</b>}<span>{caption}</span></div></div> }
function TripRow({ trip, i, detailed = false }: { trip: Trip; i: number; detailed?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const route = tripRouteDisplay(trip)
  const completedStops = completedStopsForDisplay(trip.status, trip.stops, trip.completedStops)
  const detailsId = `trip-details-${trip.id}`
  if (!detailed) return <article className="recent-trip" aria-label={route.title}>
    <div className="recent-trip-main">
      <span className={`recent-trip-icon ${trip.mode === 'Delivery' ? 'is-delivery' : 'is-shared'}`}>{trip.mode === 'Delivery' ? <Navigation size={17}/> : <Route size={17}/>}</span>
      <div className="recent-trip-copy">
        <div className="recent-trip-heading"><b title={route.title}>{route.title}</b>{trip.status === 'in_progress' && <span>En curso</span>}</div>
        <p title={route.subtitle}>{route.subtitle}</p>
        <div className="recent-trip-meta"><time dateTime={trip.dateISO} title={trip.date}>{recentTripDate(trip.dateISO)}</time><span>{trip.km.toFixed(1).replace('.', ',')} km · {formatDuration(trip.durationSeconds)}</span></div>
      </div>
    </div>
    <div className="recent-trip-cost"><div><small>Gasto del auto</small><b>{money(trip.amount)}</b></div><small className="recent-trip-charge">{trip.mode === 'Delivery' ? trip.deliveryFee === 0 ? 'Delivery gratis' : `Cobro delivery ${money(trip.deliveryFee)}` : `${trip.places} personas · ${money(trip.perPerson)} c/u`}</small></div>
  </article>
  return <div className={`trip-row ${detailed ? 'detailed' : ''} ${expanded ? 'expanded' : ''}`}>
    <div className="trip-route"><div className={`trip-icon tone-${i % 3}`}>{trip.mode === 'Delivery' ? <Navigation size={16}/> : <Route size={16}/>}</div><div className="trip-route-copy"><b title={route.title}>{route.title}</b><small title={route.subtitle}>{route.subtitle}</small></div></div>
    <div className="trip-type"><span className={trip.mode === 'Delivery' ? 'delivery-badge' : 'shared-badge'}>{trip.mode}</span></div>
    <div className="trip-date">{trip.date}</div>
    <div className="trip-km"><b>{trip.km.toFixed(1).replace('.', ',')} km</b><small>{formatDuration(trip.durationSeconds)}</small></div>
    <div className="trip-cost"><b>{money(trip.amount)}</b><small title={trip.mode === 'Delivery' ? `Tarifa de delivery: ${money(trip.deliveryFee)}` : `${sharedTripParticipantLabel(trip.places)} aportan al gasto`}>{trip.mode === 'Delivery' ? `tarifa ${money(trip.deliveryFee)}` : sharedTripRowSummary(trip.places, trip.perPerson)}</small></div>
    {detailed && <button type="button" className="row-more" title={expanded ? 'Ocultar detalles' : 'Ver detalles'} aria-label={expanded ? 'Ocultar detalles del recorrido' : 'Ver detalles del recorrido'} aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpanded((value) => !value)}><ChevronDown size={16}/></button>}
    {detailed && expanded && <section className="trip-details" id={detailsId}>
      <div className="trip-detail-points"><div><small>ORIGEN</small><p title={trip.start}>{shortPlaceAddress(trip.start)}</p></div><div><small>{trip.mode === 'Delivery' ? 'REGRESO A LA BASE' : 'DESTINO'}</small><p title={trip.end}>{shortPlaceAddress(trip.end)}</p></div></div>
      <div className="trip-detail-costs"><div><small>COMBUSTIBLE ESTIMADO</small><b>{money(trip.fuel)}</b></div><div><small>PEAJES REGISTRADOS</small><b>{money(trip.tolls)}</b></div><div><small>GASTO DEL AUTO</small><b>{money(trip.amount)}</b></div>
        {trip.mode === 'Viaje compartido' ? <div><small>APORTE POR PERSONA · {sharedTripParticipantLabel(trip.places)}</small><b>{money(trip.perPerson)} c/u</b></div> : <div><small>TARIFA DEL DELIVERY</small><b>{money(trip.deliveryFee)}</b></div>}
      </div>
      {trip.mode === 'Delivery' && <div className="trip-detail-stops"><div><small>PARADAS DE ENTREGA</small><b>{completedStops.length} de {trip.stops.length} realizadas</b></div>{trip.stops.length > 0 && <ol>{trip.stops.map((stop, index) => <li key={`${stop}-${index}`} className={completedStops.includes(stop) ? 'is-complete' : ''}><span>{index + 1}</span><p title={stop}>{shortPlaceAddress(stop)}</p><small>{completedStops.includes(stop) ? 'Realizada' : 'Pendiente'}</small></li>)}</ol>}</div>}
    </section>}
  </div>
}
export default App
