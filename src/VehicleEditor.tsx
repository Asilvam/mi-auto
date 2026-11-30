import { useState } from 'react'
import { ArrowLeft, CarFront, Check, Fuel } from 'lucide-react'
import { litersPer100FromKmPerLiter } from './vehicle-metrics'
import { settingsChanges, type VehicleSettings } from './vehicle-settings'

export function SettingsChanges({ changes }: { changes: string[] }) {
  return <div className="settings-changes" aria-live="polite"><b>{changes.length ? 'Cambios pendientes' : 'Sin cambios pendientes'}</b>{changes.length > 0 && <p>{changes.join(' · ')}</p>}</div>
}

export default function VehicleEditor({ value, configured, saving, onSave, onCancel }: {
  value: VehicleSettings
  configured: boolean
  saving: boolean
  onSave: (value: Partial<VehicleSettings>) => Promise<boolean>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(value)
  const changes = settingsChanges(value, draft)
  const field = <K extends keyof VehicleSettings>(key: K, next: VehicleSettings[K]) => setDraft(current => ({ ...current, [key]: next }))

  return <div className="content settings-page vehicle-editor-page">
    <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> MI VEHÍCULO</div><h1>{configured ? 'Editar vehículo' : 'Configurar vehículo'}</h1><p className="subheading">Los datos de tu auto y su consumo, en un solo lugar.</p></div><button type="button" className="text-btn" disabled={saving} onClick={onCancel}><ArrowLeft size={15}/> Volver a mi vehículo</button></div>
    <form onSubmit={event => { event.preventDefault(); const { name, make, model, year, fuelType, efficiencyKmPerLiter, fuelPriceClp } = draft; void onSave({ name, make, model, year, fuelType, efficiencyKmPerLiter, fuelPriceClp }) }}>
      <div className="settings-page-grid">
        <section className="settings-card"><header><span><CarFront size={20}/></span><div><h2>Datos del auto</h2><p>Identifica tu vehículo principal.</p></div></header>
          <div className="settings-fields">
            <label className="settings-field span-two">Nombre del auto<input required maxLength={60} value={draft.name} onChange={e => field('name', e.target.value)}/><small>Así aparecerá en Mi Auto.</small></label>
            <label className="settings-field">Marca<input maxLength={60} placeholder="Ej. Toyota" value={draft.make} onChange={e => field('make', e.target.value)}/></label>
            <label className="settings-field">Modelo<input maxLength={60} placeholder="Ej. Yaris" value={draft.model} onChange={e => field('model', e.target.value)}/></label>
            <label className="settings-field">Año<input type="number" min="1950" max="2100" placeholder="Ej. 2020" value={draft.year} onChange={e => field('year', e.target.value)}/></label>
            <label className="settings-field">Combustible<select value={draft.fuelType} onChange={e => field('fuelType', e.target.value as VehicleSettings['fuelType'])}><option value="gasoline">Bencina</option><option value="diesel">Diésel</option><option value="hybrid">Híbrido</option><option value="electric">Eléctrico</option><option value="other">Otro</option></select></label>
          </div>
        </section>
        <section className="settings-card"><header><span className="peach"><Fuel size={20}/></span><div><h2>Consumo</h2><p>Usamos estos valores para estimar el gasto de tus rutas.</p></div></header>
          <label className="settings-field">Rendimiento<div className="settings-unit-input"><input aria-label="Rendimiento en kilómetros por litro" required type="number" min="0.1" max="100" step="0.01" value={draft.efficiencyKmPerLiter || ''} onFocus={e => e.currentTarget.select()} onChange={e => field('efficiencyKmPerLiter', Number(e.target.value))}/><span>km/L</span></div></label>
          <div className="consumption-equivalent"><small>Consumo equivalente</small><output>{draft.efficiencyKmPerLiter > 0 ? litersPer100FromKmPerLiter(draft.efficiencyKmPerLiter).toFixed(1).replace('.', ',') : '—'} <span>L/100 km</span></output><p>Se calcula automáticamente desde el rendimiento.</p></div>
          <label className="settings-field">Precio del combustible<div className="settings-unit-input"><span>$</span><input aria-label="Precio del combustible por litro" required type="number" min="0" max="1000000" step="1" value={draft.fuelPriceClp} onFocus={e => e.currentTarget.select()} onChange={e => field('fuelPriceClp', Number(e.target.value))}/><span>CLP/L</span></div></label>
        </section>
      </div>
      <div className="settings-savebar"><SettingsChanges changes={changes}/><div><button type="button" className="outline-btn" disabled={saving} onClick={onCancel}>Cancelar</button><button type="submit" className="primary-btn" disabled={saving || (configured && changes.length === 0)}><Check size={16}/>{saving ? 'Guardando…' : 'Guardar cambios'}</button></div></div>
    </form>
  </div>
}
