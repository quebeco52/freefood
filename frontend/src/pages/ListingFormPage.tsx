import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api';
import { Alert } from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { parseTags, toDatetimeLocalValue } from '../format';

type Mode = 'create' | 'edit';

export function ListingFormPage({ mode }: { mode: Mode }) {
  const { id } = useParams();
  const listingId = Number(id);
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isConfigured,
    isSecureOrigin,
    isLoading: authLoading,
    isAuthenticated,
    user,
    error: authError,
    login,
    retrySync,
  } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [expiryDate, setExpiryDate] = useState(() => toDatetimeLocalValue());
  const [ownerId, setOwnerId] = useState<number | null>(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'edit') return;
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
        const listing = await api.getListing(listingId);
        if (cancelled) return;
        setTitle(listing.title);
        setDescription(listing.description);
        setCity(listing.city);
        setTagsInput(listing.tags.join(', '));
        setExpiryDate(toDatetimeLocalValue(listing.expiryDate));
        setOwnerId(listing.userId);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Kunde inte ladda annonsen.',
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
  }, [mode, listingId]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const tags = parseTags(tagsInput);
    const expiryIso = new Date(expiryDate).toISOString();

    try {
      if (mode === 'create') {
        const created = await api.createListing({
          title: title.trim(),
          description: description.trim(),
          city: city.trim(),
          tags,
          expiryDate: expiryIso,
        });
        navigate(`/listings/${created.id}`);
        return;
      }

      const updated = await api.updateListing(listingId, {
        title: title.trim(),
        description: description.trim(),
        city: city.trim(),
        tags,
        expiryDate: expiryIso,
      });
      navigate(`/listings/${updated.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Kunde inte spara annonsen.',
      );
      setSaving(false);
    }
  }

  const backHref = mode === 'edit' ? `/listings/${listingId}` : '/';

  if (authLoading || (mode === 'edit' && loading)) {
    return (
      <div className="page-shell max-w-2xl">
        <div className="h-80 animate-pulse rounded-2xl bg-leaf-100/70" />
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="page-shell max-w-2xl space-y-4">
        <Link
          to={backHref}
          className="text-sm font-semibold text-leaf-800 hover:underline"
        >
          ← Tillbaka
        </Link>
        <Alert tone="error">
          Auth0 är inte konfigurerat i frontend. Sätt{' '}
          <code>VITE_AUTH0_DOMAIN</code>, <code>VITE_AUTH0_CLIENT_ID</code>{' '}
          och <code>VITE_AUTH0_AUDIENCE</code> i <code>.env</code> i projektroten.
        </Alert>
      </div>
    );
  }

  if (!isSecureOrigin) {
    return (
      <div className="page-shell max-w-2xl space-y-4">
        <Link
          to={backHref}
          className="text-sm font-semibold text-leaf-800 hover:underline"
        >
          ← Tillbaka
        </Link>
        <Alert tone="error">
          {authError ??
            'Öppna sidan via http://localhost:5500 eller HTTPS för att kunna logga in med Auth0.'}
        </Alert>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="page-shell fade-up max-w-2xl space-y-6">
        <Link
          to={backHref}
          className="text-sm font-semibold text-leaf-800 hover:underline"
        >
          ← Tillbaka
        </Link>
        <div className="space-y-4 rounded-[1.5rem] border border-leaf-900/10 bg-white/85 p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-leaf-950 sm:text-3xl">
            {mode === 'create'
              ? 'Logga in för att lägga upp mat'
              : 'Logga in för att redigera annonsen'}
          </h1>
          <p className="text-sm text-muted">
            Du behöver vara inloggad med ditt konto för att skapa eller ändra
            annonser.
          </p>
          <button
            type="button"
            onClick={() => void login(`${location.pathname}${location.search}`)}
            className="rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800"
          >
            Logga in
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-shell max-w-2xl space-y-4">
        <Link
          to={backHref}
          className="text-sm font-semibold text-leaf-800 hover:underline"
        >
          ← Tillbaka
        </Link>
        <Alert tone="error">
          {authError ?? 'Kunde inte hämta din användarprofil från backend.'}
        </Alert>
        <button
          type="button"
          onClick={() => void retrySync()}
          className="rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800"
        >
          Försök igen
        </button>
      </div>
    );
  }

  if (mode === 'edit' && ownerId !== null && ownerId !== user.id) {
    return (
      <div className="page-shell max-w-2xl space-y-4">
        <Link
          to={backHref}
          className="text-sm font-semibold text-leaf-800 hover:underline"
        >
          ← Tillbaka
        </Link>
        <Alert tone="error">Du kan bara redigera dina egna annonser.</Alert>
      </div>
    );
  }

  return (
    <div className="page-shell fade-up max-w-2xl space-y-6">
      <div>
        <Link
          to={backHref}
          className="text-sm font-semibold text-leaf-800 hover:underline"
        >
          ← Tillbaka
        </Link>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-leaf-950 sm:text-4xl">
          {mode === 'create' ? 'Lägg upp mat' : 'Redigera annons'}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {mode === 'create'
            ? `Publiceras som ${user.name}.`
            : 'Uppdatera fälten och spara. Utgångsdatum måste ligga i framtiden.'}
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <form
        onSubmit={(e) => void onSubmit(e)}
        className="space-y-4 rounded-[1.5rem] border border-leaf-900/10 bg-white/85 p-6 shadow-sm sm:p-8"
      >
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-leaf-900">Titel</span>
          <input
            required
            maxLength={255}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
          />
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-leaf-900">
            Beskrivning
          </span>
          <textarea
            required
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-leaf-900">Stad</span>
            <input
              required
              maxLength={255}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="t.ex. Stockholm"
              className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-leaf-900">
              Hämtas senast
            </span>
            <input
              required
              type="datetime-local"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
            />
          </label>
        </div>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-leaf-900">
            Taggar (kommaseparerade)
          </span>
          <input
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="vegan, frukt, bröd"
            className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
          />
        </label>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800 disabled:opacity-50"
          >
            {saving
              ? 'Sparar…'
              : mode === 'create'
                ? 'Publicera'
                : 'Spara ändringar'}
          </button>
          <Link
            to={backHref}
            className="rounded-lg border border-leaf-900/15 px-4 py-2.5 text-sm font-semibold text-leaf-900 transition hover:bg-leaf-50"
          >
            Avbryt
          </Link>
        </div>
      </form>
    </div>
  );
}
