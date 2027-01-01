import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api';
import { Alert } from '../components/Alert';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { daysUntil, formatDate, formatDateTime } from '../format';
import type { Listing } from '../types';

export function ListingDetailPage() {
  const { id } = useParams();
  const listingId = Number(id);
  const navigate = useNavigate();
  const { user, isAuthenticated, isConfigured, isSecureOrigin, login } =
    useAuth();

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!Number.isFinite(listingId) || listingId < 1) {
      setError('Ogiltigt annons-id');
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getListing(listingId);
        if (!cancelled) setListing(data);
      } catch (err) {
        if (!cancelled) {
          setListing(null);
          setError(
            err instanceof ApiError
              ? err.message
              : 'Kunde inte hämta annonsen.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [listingId]);

  async function onDelete() {
    if (!listing) return;
    const ok = window.confirm(
      `Ta bort annonsen “${listing.title}”? Den döljs från listan.`,
    );
    if (!ok) return;

    setBusy(true);
    setError(null);
    try {
      await api.deleteListing(listing.id);
      navigate('/');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Kunde inte ta bort annonsen.',
      );
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="page-shell">
        <div className="h-72 animate-pulse rounded-2xl bg-leaf-100/70" />
      </div>
    );
  }

  if (error && !listing) {
    return (
      <div className="page-shell space-y-4">
        <Alert tone="error">{error}</Alert>
        <Link to="/" className="text-sm font-semibold text-leaf-800 underline">
          Tillbaka till listan
        </Link>
      </div>
    );
  }

  if (!listing) return null;

  const days = daysUntil(listing.expiryDate);
  const isOwner = Boolean(user && listing.userId === user.id);
  const isExpired = new Date(listing.expiryDate) <= new Date();
  const canEdit = isOwner && listing.status === 'available';
  const canDelete = isOwner && listing.status === 'available' && !isExpired;

  return (
    <div className="page-shell fade-up max-w-3xl space-y-6">
      <Link
        to="/"
        className="inline-flex text-sm font-semibold text-leaf-800 hover:underline"
      >
        ← Alla annonser
      </Link>

      {error && <Alert tone="error">{error}</Alert>}

      <article className="overflow-hidden rounded-[1.5rem] border border-leaf-900/10 bg-white/85 shadow-[0_16px_40px_-24px_rgba(27,67,50,0.55)]">
        <div className="border-b border-leaf-900/10 bg-leaf-50/80 px-6 py-5 sm:px-8">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={listing.status} />
            <span className="text-sm font-medium text-muted">{listing.city}</span>
          </div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-leaf-950 sm:text-4xl">
            {listing.title}
          </h1>
        </div>

        <div className="space-y-6 px-6 py-6 sm:px-8">
          <p className="whitespace-pre-wrap text-base leading-relaxed text-ink">
            {listing.description}
          </p>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                Hämtas senast
              </dt>
              <dd className="mt-1 font-medium text-leaf-950">
                {formatDate(listing.expiryDate)}
                <span className="ml-2 text-sm text-muted">
                  (
                  {days < 0
                    ? 'utgången'
                    : days === 0
                      ? 'idag'
                      : `${days} dagar kvar`}
                  )
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                Publicerad
              </dt>
              <dd className="mt-1 font-medium text-leaf-950">
                {formatDateTime(listing.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                Ägare (användar-id)
              </dt>
              <dd className="mt-1 font-medium text-leaf-950">#{listing.userId}</dd>
            </div>
          </dl>

          {listing.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {listing.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-leaf-50 px-2.5 py-1 text-sm font-medium text-leaf-800"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {!isAuthenticated && isConfigured && isSecureOrigin && (
            <Alert tone="info">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Logga in för att hantera dina egna annonser.</span>
                <button
                  type="button"
                  onClick={() => void login(`/listings/${listing.id}`)}
                  className="rounded-md bg-leaf-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-leaf-800"
                >
                  Logga in
                </button>
              </div>
            </Alert>
          )}

          {isOwner && (canEdit || canDelete) && (
            <div className="flex flex-wrap gap-3 border-t border-leaf-900/10 pt-5">
              {canEdit && (
                <Link
                  to={`/listings/${listing.id}/edit`}
                  className="rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800"
                >
                  Redigera
                </Link>
              )}
              {canDelete && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onDelete()}
                  className="rounded-lg border border-rose-300 px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-rose-50 disabled:opacity-50"
                >
                  {busy ? 'Tar bort…' : 'Ta bort'}
                </button>
              )}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
