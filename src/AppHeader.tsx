import { Activity, CarFront, ChevronDown, History, LogOut, MapPin, Navigation, Settings2, Users } from 'lucide-react'

const navigation = [
  { key: 'Resumen', label: 'Resumen', icon: Activity },
  { key: 'Viaje compartido', label: 'Viaje compartido', icon: Users },
  { key: 'Delivery', label: 'Delivery', icon: Navigation },
  { key: 'Historial', label: 'Historial de rutas', icon: History },
  { key: 'Mi vehículo', label: 'Mi vehículo', icon: CarFront },
  { key: 'Configuración', label: 'Configuración', icon: Settings2 },
]

export default function AppHeader({ user, page, onNavigate, onSignOut }: {
  user: { name: string; email: string }
  page: string
  onNavigate: (page: string) => void
  onSignOut: () => void
}) {
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <header className="workspace-header">
    <div className="workspace-header-inner">
      <button type="button" className="workspace-brand" aria-label="Mi Auto, ir al resumen" onClick={() => onNavigate('Resumen')}><span><Navigation size={21} fill="currentColor"/></span><div><b>mi auto</b><small>Rutas que rinden</small></div></button>
      <div className="workspace-header-actions">
        <span className="workspace-location"><MapPin size={14}/> Quintero, Chile</span>
        <button type="button" className="workspace-config-button" aria-label="Configuración" title="Configuración" onClick={() => onNavigate('Configuración')}><Settings2 size={19}/></button>
        <details className="workspace-account"><summary><span className="workspace-avatar">{initials || 'MA'}</span><span className="workspace-account-copy"><b>{user.name || 'Mi cuenta'}</b><small>Cuenta Google</small></span><ChevronDown size={14}/></summary><div className="workspace-account-menu"><b>{user.name || 'Mi cuenta'}</b><span>{user.email}</span><button type="button" onClick={onSignOut}><LogOut size={16}/> Cerrar sesión</button></div></details>
      </div>
    </div>
    <nav className="workspace-navigation" aria-label="Navegación principal"><div>{navigation.map(({ key, label, icon: Icon }) => <button type="button" key={key} className={key === 'Configuración' ? 'workspace-config-nav' : ''} aria-label={label} aria-current={page === key ? 'page' : undefined} onClick={() => onNavigate(key)}><Icon size={17}/><span>{label}</span></button>)}</div></nav>
  </header>
}
