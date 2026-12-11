import type {
  ApiErrorBody,
  CreateListingInput,
  Listing,
  ListingFilters,
  UpdateListingInput,
} from './types';

const DEFAULT_API_PORT = '3000';

/** Same hostname as the page + backend port (default 3000). */
export function getApiBaseUrl(): string {
  const fromEnv = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv;

  const port = import.meta.env.VITE_API_PORT || DEFAULT_API_PORT;
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:${port}`;
  }
  return `http://localhost:${port}`;
}

export class ApiError extends Error {
  status: number;
  body: ApiErrorBody | null;
  url: string;

  constructor(
    status: number,
    message: string,
    body: ApiErrorBody | null = null,
    url = '',
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.url = url;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  let res: Response;

  try {
    res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
      ...init,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new ApiError(
      0,
      `Kunde inte nå API:t (${url}). ${reason}. Är backend igång på rätt port?`,
      null,
      url,
    );
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { error: text };
    }
  }

  if (!res.ok) {
    const errBody = (body ?? null) as ApiErrorBody | null;
    throw new ApiError(
      res.status,
      errBody?.error
        ? `${errBody.error} (HTTP ${res.status}, ${url})`
        : `Request failed (HTTP ${res.status}, ${url})`,
      errBody,
      url,
    );
  }

  return body as T;
}

function toQuery(filters: ListingFilters): string {
  const params = new URLSearchParams();
  if (filters.city?.trim()) params.set('city', filters.city.trim());
  if (filters.tag?.trim()) params.set('tag', filters.tag.trim());
  if (filters.q?.trim()) params.set('q', filters.q.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  getBaseUrl: getApiBaseUrl,

  health(): Promise<{ status: string }> {
    return request('/health');
  },

  async listListings(filters: ListingFilters = {}): Promise<Listing[]> {
    const data = await request<Listing[]>(`/listings${toQuery(filters)}`);
    if (!Array.isArray(data)) {
      throw new ApiError(
        0,
        `Oväntat svar från ${getApiBaseUrl()}/listings — förväntade en array.`,
        null,
        `${getApiBaseUrl()}/listings`,
      );
    }
    return data;
  },

  getListing(id: number): Promise<Listing> {
    return request(`/listings/${id}`);
  },

  createListing(input: CreateListingInput): Promise<Listing> {
    return request('/listings', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateListing(id: number, input: UpdateListingInput): Promise<Listing> {
    return request(`/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  deleteListing(id: number): Promise<void> {
    return request(`/listings/${id}`, { method: 'DELETE' });
  },
};
