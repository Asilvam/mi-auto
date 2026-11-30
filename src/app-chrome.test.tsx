import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import AppHeader from './AppHeader'
import AppFooter from './AppFooter'
import { version } from '../package.json'

describe('common application layout', () => {
  it('puts the current account and all destinations in the header with the active page identified', () => {
    const html = renderToStaticMarkup(<AppHeader user={{ name: 'Alejandro Silva', email: 'test@example.com' }} page="Configuración" onNavigate={vi.fn()} onSignOut={vi.fn()}/>)
    expect(html).toContain('Alejandro Silva')
    expect(html).toContain('Cerrar sesión')
    expect(html).toContain('Navegación principal')
    expect(html).toContain('aria-label="Configuración" aria-current="page"')
    for (const label of ['Resumen', 'Viaje compartido', 'Delivery', 'Historial de rutas', 'Mi vehículo']) expect(html).toContain(`aria-label="${label}"`)
  })

  it('shows a common footer with the real package version and help access', () => {
    const html = renderToStaticMarkup(<AppFooter onHelp={vi.fn()}/>)
    expect(html).toContain('<footer')
    expect(html).toContain('Mi Auto')
    expect(html).toContain(version)
    expect(html).toContain('Quintero, Chile')
    expect(html).toContain('Ayuda')
  })
})
