import { useEffect, useState } from 'react'
import { History, LoaderCircle, MapPin, Search } from 'lucide-react'
import { useAuth } from './auth'
import { shortPlaceAddress } from './trip-route-display'

export type PlaceSuggestion = {
  id: string
  name: string
  fullAddress: string
  coordinates: [number, number]
}

type Props = {
  id: string
  label: string
  scope: 'quintero' | 'valparaiso'
  value: string
  selectedPlace: PlaceSuggestion | null
  placeholder: string
  onChange: (value: string) => void
  onSelect: (place: PlaceSuggestion | null) => void
  recentAddresses?: string[]
  onPickOnMap?: () => void
}

export default function PlaceSearch({ id, label, scope, value, selectedPlace, placeholder, onChange, onSelect, recentAddresses = [], onPickOnMap }: Props) {
  const { apiFetch } = useAuth()
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const [searching, setSearching] = useState(false)
  const [focused, setFocused] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const isSelected = Boolean(selectedPlace && selectedPlace.fullAddress === value)
  const recentMatches = recentAddresses
    .filter(address => scope !== 'quintero' || /quintero/i.test(address))
    .filter(address => !value.trim() || address.toLocaleLowerCase('es-CL').includes(value.trim().toLocaleLowerCase('es-CL')))
    .slice(0, 5)

  useEffect(() => {
    const query = value.trim()
    if (query.length < 3 || isSelected) {
      setSuggestions([])
      setSearching(false)
      setSearchError(false)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      setSearchError(false)
      void apiFetch<PlaceSuggestion[]>(`routes/places?q=${encodeURIComponent(query)}&scope=${scope}`, { signal: controller.signal })
        .then((places) => { if (!controller.signal.aborted) setSuggestions(places) })
        .catch(() => { if (!controller.signal.aborted) { setSuggestions([]); setSearchError(true) } })
        .finally(() => { if (!controller.signal.aborted) setSearching(false) })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [apiFetch, isSelected, scope, value])

  const choose = (place: PlaceSuggestion) => {
    onChange(place.fullAddress)
    onSelect(place)
    setSuggestions([])
    setFocused(false)
  }

  const chooseRecent = async (address: string) => {
    setSearching(true)
    setSearchError(false)
    try {
      const places = await apiFetch<PlaceSuggestion[]>(`routes/places?q=${encodeURIComponent(address)}&scope=${scope}`)
      if (!places[0]) { setSearchError(true); return }
      choose({ ...places[0], fullAddress: address })
    } catch {
      setSearchError(true)
    } finally {
      setSearching(false)
    }
  }

  return <div className="place-field">
    <label htmlFor={id}><small>{label}</small></label>
    <div className={`place-input-wrap ${isSelected ? 'place-selected' : ''}`}>
      <input
        id={id}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={focused && suggestions.length > 0}
        aria-controls={`${id}-suggestions`}
        autoComplete="off"
        value={isSelected ? shortPlaceAddress(value) : value}
        placeholder={placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => window.setTimeout(() => setFocused(false), 160)}
        onChange={(event) => { onChange(event.target.value); onSelect(null) }}
        onKeyDown={(event) => { if (event.key === 'Escape') setFocused(false) }}
      />
      {searching ? <LoaderCircle className="place-search-icon spinning" size={14}/> : isSelected && onPickOnMap ? <button type="button" className="place-map-button" title="Cambiar destino en el mapa" aria-label="Cambiar destino en el mapa" onMouseDown={(event) => event.preventDefault()} onClick={onPickOnMap}><MapPin size={14}/></button> : isSelected ? <MapPin className="place-search-icon selected" size={14}/> : <Search className="place-search-icon" size={14}/>}
    </div>
    {focused && !isSelected && (recentMatches.length > 0 || value.trim().length >= 3) && <div id={`${id}-suggestions`} className="place-suggestions" role="listbox" aria-label={`Sugerencias para ${label.toLowerCase()}`}>
      {recentMatches.length > 0 && <><div className="place-suggestion-message recent-address-heading">Direcciones usadas</div>{recentMatches.map(address => <button type="button" role="option" aria-selected="false" className="place-suggestion recent-address-option" key={address} onMouseDown={(event) => event.preventDefault()} onClick={() => void chooseRecent(address)}>
        <History size={15}/><span><b>{shortPlaceAddress(address)}</b><small>{address}</small></span>
      </button>)}</>}
      {searching && value.trim().length >= 3 && <div className="place-suggestion-message">Buscando lugares en {scope === 'quintero' ? 'Quintero' : 'la Región de Valparaíso'}…</div>}
      {!searching && searchError && value.trim().length >= 3 && <div className="place-suggestion-message place-suggestion-error">No se pudo recuperar esta dirección. Prueba buscándola de nuevo.</div>}
      {!searching && value.trim().length >= 3 && suggestions.length === 0 && recentMatches.length === 0 && !searchError && <div className="place-suggestion-message">No encontramos lugares. Prueba otra dirección.</div>}
      {!searching && suggestions.map((place) => <button type="button" role="option" aria-selected="false" className="place-suggestion" key={place.id} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(place)}>
        <MapPin size={15}/><span><b>{place.name}</b><small>{place.fullAddress}</small></span>
      </button>)}
    </div>}
    {isSelected && <span className="place-selection-note">Ubicación seleccionada</span>}
    {!isSelected && recentMatches.length === 0 && value.trim().length > 0 && value.trim().length < 3 && <span className="place-selection-note">Escribe al menos 3 caracteres</span>}
  </div>
}
