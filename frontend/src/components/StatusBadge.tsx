import type { ListingStatus } from '../types';

const styles: Record<ListingStatus, string> = {
  available: 'bg-leaf-100 text-leaf-900',
  reserved: 'bg-amber-100 text-amber-900',
  collected: 'bg-slate-200 text-slate-700',
  not_collected: 'bg-orange-100 text-orange-900',
  removed: 'bg-rose-100 text-rose-800',
};

const labels: Record<ListingStatus, string> = {
  available: 'Tillgänglig',
  reserved: 'Reserverad',
  collected: 'Hämtad',
  not_collected: 'Ej hämtad',
  removed: 'Borttagen',
};

export function StatusBadge({ status }: { status: ListingStatus }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}
