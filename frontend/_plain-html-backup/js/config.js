/**
 * API base URL (no trailing slash).
 *
 * Default: same hostname as the page, backend port 3000
 * (matches repo-root `.env.example` PORT).
 *
 * Override order (first wins):
 * 1. window.FREEFOOD_API_BASE_URL  (set by /runtime-config.js via API_URL)
 * 2. ?api=http://host:port          (query string before the hash)
 * 3. localStorage freefood.apiBaseUrl
 * 4. page hostname + FREEFOOD_API_PORT (from /runtime-config.js via API_PORT)
 *    or ?apiPort=3001
 * 5. page hostname + 3000
 */
const DEFAULT_API_PORT = 3000;
const FALLBACK_API_BASE_URL = `http://localhost:${DEFAULT_API_PORT}`;

function queryParams() {
  if (typeof location === 'undefined') return new URLSearchParams();
  return new URLSearchParams(location.search);
}

function pageHostApiBase(port) {
  if (typeof location === 'undefined' || !location.hostname) return null;
  const protocol = location.protocol === 'https:' ? 'https:' : 'http:';
  return `${protocol}//${location.hostname}:${port}`;
}

function resolveApiPort() {
  const fromQuery = queryParams().get('apiPort');
  if (fromQuery && /^\d+$/.test(fromQuery)) return Number(fromQuery);

  if (typeof window !== 'undefined' && window.FREEFOOD_API_PORT != null) {
    const n = Number(window.FREEFOOD_API_PORT);
    if (Number.isFinite(n) && n > 0) return n;
  }

  return DEFAULT_API_PORT;
}

export function getApiBaseUrl() {
  if (typeof window !== 'undefined' && window.FREEFOOD_API_BASE_URL) {
    return String(window.FREEFOOD_API_BASE_URL).replace(/\/$/, '');
  }

  const apiParam = queryParams().get('api');
  if (apiParam) return String(apiParam).replace(/\/$/, '');

  try {
    const stored = localStorage.getItem('freefood.apiBaseUrl');
    if (stored) return stored.replace(/\/$/, '');
  } catch {
    /* ignore */
  }

  return (
    pageHostApiBase(resolveApiPort()) || FALLBACK_API_BASE_URL
  ).replace(/\/$/, '');
}

export function setApiBaseUrl(url) {
  const cleaned = String(url || '').trim().replace(/\/$/, '');
  if (!cleaned) {
    localStorage.removeItem('freefood.apiBaseUrl');
    return getApiBaseUrl();
  }
  localStorage.setItem('freefood.apiBaseUrl', cleaned);
  return cleaned;
}
