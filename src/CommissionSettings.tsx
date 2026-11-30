import { useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'

export default function CommissionSettings({ value, saving, onSave }: { value: number; saving: boolean; onSave: (percent: number) => Promise<boolean> }) {
  const [draft, setDraft] = useState(value)
  return <details className="commission-settings"><summary><SlidersHorizontal size={15}/><span>Ajustes de estimación<small>Comisión de plataforma · {value}%</small></span></summary>
    <form onSubmit={event => { event.preventDefault(); void onSave(draft) }}>
      <label className="settings-field">Comisión estimada de Uber/Cabify<div className="settings-unit-input"><input aria-label="Comisión estimada de la plataforma" type="number" min="0" max="100" step="1" required value={draft} onFocus={e => e.currentTarget.select()} onClick={e => e.currentTarget.select()} onChange={e => setDraft(Number(e.target.value))}/><span>%</span></div></label>
      <p>Solo se aplica a la referencia de ingreso del conductor en viaje compartido. Puedes usar 0 si no corresponde.</p>
      <div className="commission-actions"><small aria-live="polite">{draft !== value ? `Cambio pendiente: ${value}% → ${draft}%` : 'Sin cambios pendientes'}</small><button type="button" className="outline-btn" disabled={saving || draft === value} onClick={() => setDraft(value)}>Cancelar</button><button className="outline-btn" type="submit" disabled={saving || draft === value}><Check size={14}/>{saving ? 'Guardando…' : 'Guardar ajuste'}</button></div>
    </form>
  </details>
}
