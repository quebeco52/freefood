import { Link } from 'react-router-dom';
import { daysUntil, expiryLabel, formatDate } from '../format';
import type { Listing } from '../types';
import { StatusBadge } from './StatusBadge';

export function ListingCard({
  listing,
  index = 0,
}: {
  listing: Listing;
  index?: number;
}) {
  const urgent = daysUntil(listing.expiryDate) <= 2;

  return (
    <article
      className="soft-rise group relative overflow-hidden rounded-2xl border border-leaf-900/10 bg-white/80 p-5 shadow-[0_10px_30px_-18px_rgba(27,67,50,0.45)] transition duration-300 hover:-translate-y-0.5 hover:border-leaf-700/30 hover:shadow-[0_18px_40px_-20px_rgba(27,67,50,0.5)]"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={listing.status} />
        <span className="text-xs font-medium uppercase tracking-wide text-muted">
          {listing.city}
        </span>
        <span
          className={`ml-auto text-xs font-semibold ${urgent ? 'text-warn' : 'text-muted'}`}
        >
          {expiryLabel(listing.expiryDate)}
        </span>
      </div>

      <h2 className="font-display text-xl font-bold leading-snug text-leaf-950">
        <Link
          to={`/listings/${listing.id}`}
          className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {listing.title}
        </Link>
      </h2>

      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">
        {listing.description}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {listing.tags.slice(0, 4).map((tag) => (
          <span
            key={tag}
            className="rounded-md bg-leaf-50 px-2 py-0.5 text-xs font-medium text-leaf-800"
          >
            {tag}
          </span>
        ))}
        <span className="ml-auto text-xs text-muted">
          Till {formatDate(listing.expiryDate)}
        </span>
      </div>
    </article>
  );
}
