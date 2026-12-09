import { Link, NavLink, Outlet } from 'react-router-dom';
import { getApiBaseUrl } from '../api';
import { useDemoUser } from '../context/DemoUserContext';

const navClass = ({ isActive }: { isActive: boolean }) =>
  [
    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-leaf-900 text-leaf-50'
      : 'text-leaf-900/80 hover:bg-leaf-100 hover:text-leaf-950',
  ].join(' ');

export function Layout() {
  const { user, users, setUserId } = useDemoUser();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-leaf-900/10 bg-sand-50/85 backdrop-blur-md">
        <div className="page-shell flex flex-wrap items-center justify-between gap-3 py-3">
          <Link to="/" className="group flex items-center gap-2">
            <span
              aria-hidden
              className="grid h-9 w-9 place-items-center rounded-lg bg-leaf-900 text-leaf-300 transition-transform group-hover:-rotate-6"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                <path d="M12 3c-2.4 3.6-6 6.2-6 10.2a6 6 0 0 0 12 0C18 9.2 14.4 6.6 12 3Z" />
              </svg>
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight text-leaf-950 sm:text-2xl">
              Freefood
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              Hitta mat
            </NavLink>
            <NavLink to="/listings/new" className={navClass}>
              Lägg upp
            </NavLink>
          </nav>

          <label className="flex items-center gap-2 text-sm text-muted">
            <span className="hidden sm:inline">Agerar som</span>
            <select
              className="rounded-md border border-leaf-900/15 bg-white px-2.5 py-1.5 text-sm text-ink shadow-sm outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
              value={user.id}
              onChange={(e) => setUserId(Number(e.target.value))}
              aria-label="Välj demoanvändare"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.city}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <main className="flex-1 py-8 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-leaf-900/10 py-6 text-center text-sm text-muted">
        <div className="page-shell">
          Dela överbliven mat i stället för att slänga den.
          {/* API-bas UI kept commented for later
          <form>…</form>
          */}
          <span className="mt-1 block text-xs">
            API: <span className="font-medium text-leaf-800">{getApiBaseUrl()}</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
