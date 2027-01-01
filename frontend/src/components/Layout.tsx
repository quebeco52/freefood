import { Link, NavLink, Outlet } from 'react-router-dom';
import { getApiBaseUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import { Alert } from './Alert';

const navClass = ({ isActive }: { isActive: boolean }) =>
  [
    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-leaf-900 text-leaf-50'
      : 'text-leaf-900/80 hover:bg-leaf-100 hover:text-leaf-950',
  ].join(' ');

export function Layout() {
  const {
    isConfigured,
    isSecureOrigin,
    isLoading,
    isAuthenticated,
    user,
    auth0User,
    error,
    login,
    logout,
    retrySync,
  } = useAuth();

  const displayName =
    user?.name || auth0User?.name || auth0User?.email || 'Inloggad';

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

          <div className="flex items-center gap-2.5 text-sm">
            {!isConfigured ? (
              <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                Auth0 ej konfigurerat
              </span>
            ) : !isSecureOrigin ? (
              <span className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                Kräver localhost / HTTPS
              </span>
            ) : isLoading ? (
              <span className="text-muted">Laddar…</span>
            ) : isAuthenticated ? (
              <>
                <span
                  className="hidden max-w-44 truncate font-medium text-leaf-950 sm:inline"
                  title={user?.email || auth0User?.email}
                >
                  {displayName}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-md border border-leaf-900/15 bg-white px-3 py-1.5 text-sm font-semibold text-leaf-900 shadow-sm transition hover:bg-leaf-50"
                >
                  Logga ut
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void login()}
                className="rounded-md bg-leaf-900 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-leaf-800"
              >
                Logga in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 py-8 sm:py-10">
        {error && (
          <div className="page-shell mb-6">
            <Alert tone="error">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{error}</span>
                {isAuthenticated && !user && (
                  <button
                    type="button"
                    onClick={() => void retrySync()}
                    className="rounded-md border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-900 transition hover:bg-rose-50"
                  >
                    Försök igen
                  </button>
                )}
              </div>
            </Alert>
          </div>
        )}
        <Outlet />
      </main>

      <footer className="border-t border-leaf-900/10 py-6 text-center text-sm text-muted">
        <div className="page-shell">
          Dela överbliven mat i stället för att slänga den.
          {/* API-bas UI kept commented for later
          <form>…</form>
          */}
          <span className="mt-1 block text-xs">
            API:{' '}
            <span className="font-medium text-leaf-800">
              {getApiBaseUrl()}
            </span>
          </span>
        </div>
      </footer>
    </div>
  );
}
