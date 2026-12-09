const dateFmt = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

const dateTimeFmt = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(value) {
  return dateFmt.format(new Date(value));
}

export function formatDateTime(value) {
  return dateTimeFmt.format(new Date(value));
}

export function toDatetimeLocalValue(value) {
  const d = value ? new Date(value) : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function daysUntil(value) {
  const target = new Date(value).getTime();
  return Math.ceil((target - Date.now()) / (24 * 60 * 60 * 1000));
}

export function parseTags(input) {
  return String(input || '')
    .split(/[,#]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .filter((tag, i, arr) => arr.indexOf(tag) === i);
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function expiryLabel(expiryDate) {
  const days = daysUntil(expiryDate);
  if (days < 0) return 'Utgången';
  if (days === 0) return 'Går ut idag';
  if (days === 1) return '1 dag kvar';
  return `${days} dagar kvar`;
}
