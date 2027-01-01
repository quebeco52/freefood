import {
  Auth0Provider,
  useAuth0,
  type User as Auth0User,
} from '@auth0/auth0-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, api, setAccessTokenProvider } from '../api';
import type { AppUser } from '../types';

function normalizeDomain(raw?: string): string {
  return (raw ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

const AUTH0_DOMAIN = normalizeDomain(import.meta.env.VITE_AUTH0_DOMAIN);
const AUTH0_CLIENT_ID = (import.meta.env.VITE_AUTH0_CLIENT_ID ?? '').trim();
const AUTH0_AUDIENCE = (import.meta.env.VITE_AUTH0_AUDIENCE ?? '').trim();

export const isAuth0Configured = Boolean(
  AUTH0_DOMAIN && AUTH0_CLIENT_ID && AUTH0_AUDIENCE,
);

export const isSecureAuthOrigin =
  typeof window === 'undefined' || Boolean(window.crypto?.subtle);

export type AuthContextValue = {
  isConfigured: boolean;
  isSecureOrigin: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  user: AppUser | null;
  auth0User?: Auth0User;
  error: string | null;
  login: (returnTo?: string) => Promise<void>;
  logout: () => void;
  getAccessToken: () => Promise<string>;
  retrySync: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function deriveProfile(auth0User: Auth0User): {
  name: string;
  email: string;
} | null {
  const email = auth0User.email?.trim() ?? '';
  const name =
    auth0User.name?.trim() ||
    auth0User.nickname?.trim() ||
    email.split('@')[0]?.trim() ||
    '';

  if (!email || !name) return null;
  return { name, email };
}

function Auth0Bridge({ children }: { children: ReactNode }) {
  const {
    isLoading: auth0Loading,
    isAuthenticated,
    user: auth0User,
    error: auth0Error,
    loginWithRedirect,
    logout: auth0Logout,
    getAccessTokenSilently,
  } = useAuth0();

  const [user, setUser] = useState<AppUser | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const getAccessToken = useCallback(async (): Promise<string> => {
    const token = await getAccessTokenSilently({
      authorizationParams: {
        audience: AUTH0_AUDIENCE,
      },
    });
    if (!token) {
      throw new Error('Kunde inte hämta en giltig Auth0-token.');
    }
    return token;
  }, [getAccessTokenSilently]);

  useEffect(() => {
    if (!auth0Error) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('state') || params.has('code') || params.has('error')) {
      window.history.replaceState(
        {},
        document.title,
        window.location.pathname,
      );
    }
  }, [auth0Error]);

  useEffect(() => {
    setAccessTokenProvider(isAuthenticated ? getAccessToken : null);
    return () => {
      setAccessTokenProvider(null);
    };
  }, [isAuthenticated, getAccessToken]);

  const syncUser = useCallback(async () => {
    if (!isAuthenticated || !auth0User) {
      setUser(null);
      setSyncError(null);
      setSyncing(false);
      return;
    }

    const profile = deriveProfile(auth0User);
    if (!profile) {
      setUser(null);
      setSyncError(
        'Ditt Auth0-konto saknar namn eller e-postadress för att skapa en profil.',
      );
      setSyncing(false);
      return;
    }

    setSyncing(true);
    setSyncError(null);
    try {
      const token = await getAccessToken();
      const synced = await api.syncCurrentUser(profile, token);
      setUser(synced);
    } catch (err) {
      setUser(null);
      setSyncError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Kunde inte synka användarprofilen mot backend.',
      );
    } finally {
      setSyncing(false);
    }
  }, [isAuthenticated, auth0User, getAccessToken]);

  useEffect(() => {
    let active = true;

    async function run() {
      if (!isAuthenticated || !auth0User) {
        if (active) {
          setUser(null);
          setSyncError(null);
          setSyncing(false);
        }
        return;
      }

      const profile = deriveProfile(auth0User);
      if (!profile) {
        if (active) {
          setUser(null);
          setSyncError(
            'Ditt Auth0-konto saknar namn eller e-postadress för att skapa en profil.',
          );
          setSyncing(false);
        }
        return;
      }

      if (active) {
        setSyncing(true);
        setSyncError(null);
      }

      try {
        const token = await getAccessToken();
        const synced = await api.syncCurrentUser(profile, token);
        if (active) setUser(synced);
      } catch (err) {
        if (active) {
          setUser(null);
          setSyncError(
            err instanceof ApiError || err instanceof Error
              ? err.message
              : 'Kunde inte synka användarprofilen mot backend.',
          );
        }
      } finally {
        if (active) setSyncing(false);
      }
    }

    void run();
    return () => {
      active = false;
    };
  }, [isAuthenticated, auth0User, getAccessToken]);

  const login = useCallback(
    async (returnTo?: string) => {
      await loginWithRedirect({
        appState: {
          returnTo:
            returnTo ?? `${window.location.pathname}${window.location.search}`,
        },
      });
    },
    [loginWithRedirect],
  );

  const logout = useCallback(() => {
    setUser(null);
    setSyncError(null);
    auth0Logout({
      logoutParams: {
        returnTo: window.location.origin,
      },
    });
  }, [auth0Logout]);

  const isSyncPending =
    isAuthenticated && Boolean(auth0User) && !user && !syncError;

  return (
    <AuthContext.Provider
      value={{
        isConfigured: true,
        isSecureOrigin: true,
        isLoading: auth0Loading || syncing || isSyncPending,
        isAuthenticated,
        user,
        auth0User,
        error: auth0Error?.message ?? syncError,
        login,
        logout,
        getAccessToken,
        retrySync: syncUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

const unconfiguredValue: AuthContextValue = {
  isConfigured: false,
  isSecureOrigin: isSecureAuthOrigin,
  isLoading: false,
  isAuthenticated: false,
  user: null,
  error: null,
  login: async () => {},
  logout: () => {},
  getAccessToken: async () => {
    throw new Error('Auth0 är inte konfigurerat.');
  },
  retrySync: async () => {},
};

const insecureOriginValue: AuthContextValue = {
  isConfigured: true,
  isSecureOrigin: false,
  isLoading: false,
  isAuthenticated: false,
  user: null,
  error:
    'Auth0 kräver http://localhost:5500 eller HTTPS — webbläsaren tillåter inte inloggning över osäker HTTP på en IP-adress.',
  login: async () => {},
  logout: () => {},
  getAccessToken: async () => {
    throw new Error('Auth0 kräver en säker adress (localhost eller HTTPS).');
  },
  retrySync: async () => {},
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();

  if (!isAuth0Configured) {
    return (
      <AuthContext.Provider value={unconfiguredValue}>
        {children}
      </AuthContext.Provider>
    );
  }

  if (!isSecureAuthOrigin) {
    return (
      <AuthContext.Provider value={insecureOriginValue}>
        {children}
      </AuthContext.Provider>
    );
  }

  return (
    <Auth0Provider
      domain={AUTH0_DOMAIN}
      clientId={AUTH0_CLIENT_ID}
      cacheLocation="localstorage"
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience: AUTH0_AUDIENCE,
        scope: 'openid profile email',
      }}
      onRedirectCallback={(appState) => {
        const target =
          typeof appState?.returnTo === 'string' &&
          appState.returnTo.startsWith('/') &&
          !appState.returnTo.startsWith('//')
            ? appState.returnTo
            : window.location.pathname;
        navigate(target, { replace: true });
      }}
    >
      <Auth0Bridge>{children}</Auth0Bridge>
    </Auth0Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
