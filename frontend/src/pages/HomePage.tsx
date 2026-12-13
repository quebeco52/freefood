import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api';
import { Alert } from '../components/Alert';
import { ListingCard } from '../components/ListingCard';
import type { Listing } from '../types';

const SUGGESTED_TAGS = [
  'vegan',
  'vegetariskt',
  'frukt',
  'bröd',
  'mejeri',
  'skafferi',
];

export function HomePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [tag, setTag] = useState('');
  const [applied, setApplied] = useState({ q: '', city: '', tag: '' });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api.listListings({
          q: applied.q || undefined,
          city: applied.city || undefined,
          tag: applied.tag || undefined,
        });
        if (!cancelled) setListings(data);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Kunde inte hämta annonser. Är backend igång?',
          );
          setListings([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [applied]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setApplied({ q: q.trim(), city: city.trim(), tag: tag.trim() });
  }

  function clearFilters() {
    setQ('');
    setCity('');
    setTag('');
    setApplied({ q: '', city: '', tag: '' });
  }

  const hasFilters = Boolean(applied.q || applied.city || applied.tag);

  return (
    <div className="page-shell space-y-10">
      <section className="fade-up relative overflow-hidden rounded-[1.75rem] border border-leaf-900/10 bg-leaf-900 px-6 py-10 text-leaf-50 sm:px-10 sm:py-14">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 20%, #52b788 0%, transparent 35%), radial-gradient(circle at 10% 90%, #2d6a4f 0%, transparent 40%)',
          }}
        />
        <div className="relative max-w-2xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-leaf-300">
            Maträddning nära dig
          </p>
          <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
            Freefood
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-leaf-100 sm:text-lg">
            Dela överbliven mat i stället för att slänga den. Sök bland
            lediga annonser eller lägg upp det du inte hinner äta upp.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#listings"
              className="rounded-lg bg-leaf-100 px-4 py-2.5 text-sm font-semibold text-leaf-950 transition hover:bg-white"
            >
              Bläddra annonser
            </a>
            <Link
              to="/listings/new"
              className="rounded-lg border border-leaf-300/40 px-4 py-2.5 text-sm font-semibold text-leaf-50 transition hover:bg-white/10"
            >
              Lägg upp mat
            </Link>
          </div>
        </div>
      </section>

      <section id="listings" className="fade-up-delay space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-leaf-950 sm:text-3xl">
              Lediga annonser
            </h2>
            <p className="mt-1 text-sm text-muted">
              Filtrera på stad, tagg eller fritext.
            </p>
          </div>
          {!loading && (
            <p className="text-sm font-medium text-muted">
              {listings.length} träff{listings.length === 1 ? '' : 'ar'}
            </p>
          )}
        </div>

        <form
          onSubmit={onSubmit}
          className="grid gap-3 rounded-2xl border border-leaf-900/10 bg-white/70 p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto_auto]"
        >
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-leaf-900">Sök</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Titel eller beskrivning"
              className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-leaf-900">Stad</span>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="t.ex. Stockholm"
              className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-leaf-900">Tagg</span>
            <input
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="t.ex. vegan"
              list="tag-suggestions"
              className="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300"
            />
            <datalist id="tag-suggestions">
              {SUGGESTED_TAGS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </label>
          <button
            type="submit"
            className="self-end rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800"
          >
            Filtrera
          </button>
          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters && !q && !city && !tag}
            className="self-end rounded-lg border border-leaf-900/15 px-4 py-2.5 text-sm font-semibold text-leaf-900 transition hover:bg-leaf-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Rensa
          </button>
        </form>

        {error && <Alert tone="error">{error}</Alert>}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl bg-leaf-100/70"
              />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <Alert tone="info">
            Inga tillgängliga annonser matchar filtren.
            {hasFilters ? ' Prova att rensa och söka igen.' : ''}
          </Alert>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing, index) => (
              <ListingCard key={listing.id} listing={listing} index={index} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
