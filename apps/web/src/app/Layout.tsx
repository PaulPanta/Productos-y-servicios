import { BookOpen, HandHeart, Info, MessagesSquare, SlidersHorizontal } from "lucide-react"
import { Suspense } from "react"
import { NavLink, Outlet } from "react-router-dom"
import { Spinner } from "../components/ui"
import { BackendStatusPill } from "../features/status"

const NAV = [
  { to: "/", label: "Conversación", icon: MessagesSquare, end: true },
  { to: "/diccionario", label: "Diccionario", icon: BookOpen, end: false },
  { to: "/calibracion", label: "Calibración", icon: SlidersHorizontal, end: false },
  { to: "/acerca", label: "Acerca", icon: Info, end: false },
] as const

export function Layout() {
  return (
    <div className="app-shell">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="app-header">
        <div className="app-header__inner">
          <NavLink to="/" className="brand" aria-label="Señas, inicio">
            <span className="brand__logo" aria-hidden="true">
              <HandHeart size={20} />
            </span>
            <span className="brand__text">
              <span className="brand__name">Señas</span>
              <span className="brand__tag">LSP ↔ Español</span>
            </span>
          </NavLink>
          <nav className="app-nav" aria-label="Principal">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => (isActive ? "app-nav__link app-nav__link--active" : "app-nav__link")}
              >
                <Icon size={18} aria-hidden="true" />
                <span className="app-nav__label">{label}</span>
              </NavLink>
            ))}
          </nav>
          <BackendStatusPill />
        </div>
      </header>
      <main id="contenido" className="app-main" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="page-loading">
              <Spinner size={24} label="Cargando página" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <footer className="app-footer">
        <p>
          Variante actual: <strong>Lengua de Señas Peruana (LSP)</strong>. Cada país de Latinoamérica tiene su propia lengua de señas; las
          configuraciones son aproximaciones y deben validarse con la comunidad sorda.
        </p>
      </footer>
    </div>
  )
}
