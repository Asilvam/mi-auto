import { ArrowLeft, Check, MapPin } from 'lucide-react'
import PlaceSearch, { type PlaceSuggestion } from './PlaceSearch'
import { SettingsChanges } from './VehicleEditor'
import { shortPlaceAddress } from './trip-route-display'
import { settingsChanges, type VehicleSettings } from './vehicle-settings'

export default function BaseSettings({ value, draft, selectedPlace, recentAddresses, resolving, saving, confirmed, onAddressChange, onSelect, onOpenMap, onSave, onCancel }: {
  value: VehicleSettings
  draft: VehicleSettings
  selectedPlace: PlaceSuggestion | null
  recentAddresses: string[]
  resolving: boolean
  saving: boolean
  confirmed: boolean
  onAddressChange: (address: string) => void
  onSelect: (place: PlaceSuggestion | null) => void
  onOpenMap: () => void
  onSave: () => void
  onCancel: () => void
}) {
  const changes = settingsChanges(value, draft)
  return <div className="content settings-page base-settings-page">
    <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> CONFIGURACIÓN</div><h1>Punto base</h1><p className="subheading">La salida y el regreso de Delivery y Viaje compartido.</p></div><button type="button" className="text-btn" disabled={saving} onClick={onCancel}><ArrowLeft size={15}/> Volver</button></div>
    <form onSubmit={event => { event.preventDefault(); onSave() }}>
      <section className="settings-card base-settings-card"><header><span><MapPin size={20}/></span><div><h2>¿Desde dónde sales?</h2><p>Guarda la dirección y ajusta el punto exacto una sola vez.</p></div></header>
        <div className="base-settings-fields">
          <PlaceSearch id="vehicle-base-address" label="DIRECCIÓN BASE" scope="quintero" value={draft.baseAddress} selectedPlace={selectedPlace} recentAddresses={recentAddresses} placeholder="Busca casa, local u otro punto en Quintero" onChange={onAddressChange} onSelect={onSelect}/>
          <button type="button" className="outline-btn base-adjust-map" onClick={onOpenMap}><MapPin size={16}/> Ajustar en el mapa</button>
        </div>
        <div className="base-settings-context">
          <div className="saved-base-preview"><MapPin size={18}/><div><b>{draft.baseAddress ? shortPlaceAddress(draft.baseAddress) : 'Selecciona tu dirección base'}</b><span>{resolving ? 'Buscando la dirección del punto…' : confirmed && changes.length > 0 ? 'Punto ajustado. Guarda los cambios para conservarlo.' : draft.baseCoordinates ? 'Punto ubicado en el mapa.' : 'Selecciona una dirección o marca el punto en el mapa.'}</span></div></div>
          <p className="settings-inline-note">Usaremos esta base en ambos tipos de recorrido. Los viajes ya guardados conservan su dirección original.</p>
        </div>
      </section>
      <div className="settings-savebar"><SettingsChanges changes={changes}/><div><button type="button" className="outline-btn" disabled={saving} onClick={onCancel}>Cancelar</button><button type="submit" className="primary-btn" disabled={saving || resolving || !draft.baseAddress.trim() || !draft.baseCoordinates || !changes.length}><Check size={16}/>{saving ? 'Guardando…' : 'Guardar base'}</button></div></div>
    </form>
  </div>
}
