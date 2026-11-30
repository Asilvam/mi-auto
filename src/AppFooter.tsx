import { version } from '../package.json'

export default function AppFooter({ onHelp }: { onHelp: () => void }) {
  return <footer className="workspace-footer"><div><span>© {new Date().getFullYear()} <b>Mi Auto</b><span className="workspace-footer-tagline"> · Rutas que rinden</span></span><small>v{version}{import.meta.env.DEV ? ' · Local' : ''}</small><div><span>Quintero, Chile</span><button type="button" onClick={onHelp}>Ayuda</button></div></div></footer>
}
