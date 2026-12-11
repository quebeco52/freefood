import { getApiBaseUrl } from './config.js';

export class ApiError extends Error {
  /**
   * @param {number} status HTTP status, or 0 for network/CORS failures
   * @param {string} message
   * @param {unknown} [body]
   * @param {string} [url]
   */
  constructor(status, message, body = null, url = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.url = url;
  }
}

async function request(path, init = {}) {
  const url = `${getApiBaseUrl()}${path}`;
  let res;

  try {
    res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
      ...init,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new ApiError(
      0,
      `Kunde inte nå API:t (${url}). ${reason}. Är backend igång på rätt port? (Om localhost:3000 är upptagen av t.ex. Cursor: starta backend med PORT=3001.)`,
      null,
      url,
    );
  }

  if (res.status === 204) return undefined;

  const text = await res.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { error: text };
    }
  }

  if (!res.ok) {
    const serverMsg =
      body && typeof body === 'object' && 'error' in body && body.error
        ? String(body.error)
        : null;
    throw new ApiError(
      res.status,
      serverMsg
        ? `${serverMsg} (HTTP ${res.status}, ${url})`
        : `Request failed (HTTP ${res.status}, ${url})`,
      body,
      url,
    );
  }

  return body;
}

function toQuery(filters = {}) {
  const params = new URLSearchParams();
  if (filters.city?.trim()) params.set('city', filters.city.trim());
  if (filters.tag?.trim()) params.set('tag', filters.tag.trim());
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  getBaseUrl: getApiBaseUrl,

  health() {
    return request('/health');
  },

  async listListings(filters = {}) {
    const data = await request(`/listings${toQuery(filters)}`);
    if (!Array.isArray(data)) {
      throw new ApiError(
        0,
        `Oväntat svar från ${getApiBaseUrl()}/listings — förväntade en array.`,
        data,
        `${getApiBaseUrl()}/listings`,
      );
    }
    return data;
  },

  getListing(id) {
    return request(`/listings/${id}`);
  },

  createListing(input) {
    return request('/listings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateListing(id, input) {
    return request(`/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  deleteListing(id) {
    return request(`/listings/${id}`, { method: 'DELETE' });
  },
};
