import { api, ApiError } from './api.js';
import { setApiBaseUrl } from './config.js';
import {
  DEMO_USERS,
  getDemoUser,
  getStoredUserId,
  setStoredUserId,
} from './demoUsers.js';
import {
  daysUntil,
  escapeHtml,
  expiryLabel,
  formatDate,
  formatDateTime,
  parseTags,
  toDatetimeLocalValue,
} from './format.js';

const SUGGESTED_TAGS = [
  'vegan',
  'vegetariskt',
  'frukt',
  'bröd',
  'mejeri',
  'skafferi',
];

const STATUS_LABEL = {
  available: 'Tillgänglig',
  reserved: 'Reserverad',
  collected: 'Hämtad',
  removed: 'Borttagen',
};

const STATUS_CLASS = {
  available: 'bg-leaf-100 text-leaf-900',
  reserved: 'bg-amber-100 text-amber-900',
  collected: 'bg-slate-200 text-slate-700',
  removed: 'bg-rose-100 text-rose-800',
};

function $(id) {
  return document.getElementById(id);
}

function parseRoute() {
  const raw = (location.hash || '#/').replace(/^#/, '') || '/';
  const path = raw.split('?')[0];
  const parts = path.split('/').filter(Boolean);

  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'listings' && parts[1] === 'new') return { name: 'create' };
  if (parts[0] === 'listings' && parts[2] === 'edit') {
    return { name: 'edit', id: Number(parts[1]) };
  }
  if (parts[0] === 'listings' && parts[1]) {
    return { name: 'detail', id: Number(parts[1]) };
  }
  return { name: 'home' };
}

function navClass(active) {
  return active
    ? 'rounded-md px-3 py-2 text-sm font-medium bg-leaf-900 text-leaf-50'
    : 'rounded-md px-3 py-2 text-sm font-medium text-leaf-900/80 hover:bg-leaf-100 hover:text-leaf-950';
}

function statusBadge(status) {
  const cls = STATUS_CLASS[status] || STATUS_CLASS.available;
  const label = STATUS_LABEL[status] || status;
  return `<span class="inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${cls}">${escapeHtml(label)}</span>`;
}

function alertHtml(tone, message) {
  const tones = {
    error: 'border-rose-200 bg-rose-50 text-rose-900',
    info: 'border-leaf-100 bg-leaf-50 text-leaf-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  };
  return `<div role="alert" class="rounded-xl border px-4 py-3 text-sm leading-relaxed ${tones[tone] || tones.info}">${escapeHtml(message)}</div>`;
}

function formatFetchError(err, fallback) {
  if (err instanceof ApiError) {
    const bits = [err.message];
    if (err.url && !err.message.includes(err.url)) bits.push(`URL: ${err.url}`);
    if (err.status) bits.push(`HTTP ${err.status}`);
    return bits.join(' — ');
  }
  return fallback;
}

function renderShell(route) {
  const user = getDemoUser(getStoredUserId());
  const options = DEMO_USERS.map(
    (u) =>
      `<option value="${u.id}" ${u.id === user.id ? 'selected' : ''}>${escapeHtml(u.name)} · ${escapeHtml(u.city)}</option>`,
  ).join('');

  $('app').innerHTML = `
    <div class="flex min-h-screen flex-col">
      <header class="sticky top-0 z-20 border-b border-leaf-900/10 bg-sand-50/85 backdrop-blur-md">
        <div class="page-shell flex flex-wrap items-center justify-between gap-3 py-3">
          <a href="#/" class="group flex items-center gap-2">
            <span aria-hidden class="grid h-9 w-9 place-items-center rounded-lg bg-leaf-900 text-leaf-300 transition-transform group-hover:-rotate-6">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor"><path d="M12 3c-2.4 3.6-6 6.2-6 10.2a6 6 0 0 0 12 0C18 9.2 14.4 6.6 12 3Z"/></svg>
            </span>
            <span class="font-display text-xl font-extrabold tracking-tight text-leaf-950 sm:text-2xl">Freefood</span>
          </a>
          <nav class="flex items-center gap-1">
            <a href="#/" class="${navClass(route.name === 'home')}">Hitta mat</a>
            <a href="#/listings/new" class="${navClass(route.name === 'create')}">Lägg upp</a>
          </nav>
          <label class="flex items-center gap-2 text-sm text-muted">
            <span class="hidden sm:inline">Agerar som</span>
            <select id="demo-user" class="rounded-md border border-leaf-900/15 bg-white px-2.5 py-1.5 text-sm text-ink shadow-sm outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" aria-label="Välj demoanvändare">
              ${options}
            </select>
          </label>
        </div>
      </header>
      <main id="main" class="flex-1 py-8 sm:py-10"></main>
      <footer class="border-t border-leaf-900/10 py-6 text-sm text-muted">
        <div class="page-shell flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p>Dela överbliven mat i stället för att slänga den.</p>
          <!--
          <form id="api-url-form" class="flex flex-wrap items-center gap-2">
            <label class="font-medium text-leaf-900" for="api-base-input">API-bas</label>
            <input id="api-base-input" name="apiBase" value="${escapeHtml(api.getBaseUrl())}" class="min-w-[16rem] flex-1 rounded-md border border-leaf-900/15 bg-white px-2.5 py-1.5 text-sm text-ink outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
            <button type="submit" class="rounded-md bg-leaf-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-leaf-800">Spara</button>
          </form>
          -->
        </div>
      </footer>
    </div>
  `;

  const demoUserSelect = $('demo-user');
  if (demoUserSelect) {
    demoUserSelect.addEventListener('change', (e) => {
      setStoredUserId(Number(e.target.value));
      render();
    });
  }

  const apiUrlForm = $('api-url-form');
  if (apiUrlForm) {
    apiUrlForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const next = String(new FormData(e.target).get('apiBase') || '').trim();
      if (next) setApiBaseUrl(next);
      else {
        localStorage.removeItem('freefood.apiBaseUrl');
      }
      render();
    });
  }
}

function listingCard(listing, index) {
  const urgent = daysUntil(listing.expiryDate) <= 2;
  const tags = (listing.tags || [])
    .slice(0, 4)
    .map(
      (tag) =>
        `<span class="rounded-md bg-leaf-50 px-2 py-0.5 text-xs font-medium text-leaf-800">${escapeHtml(tag)}</span>`,
    )
    .join('');

  return `
    <article class="soft-rise group relative overflow-hidden rounded-2xl border border-leaf-900/10 bg-white/80 p-5 shadow-[0_10px_30px_-18px_rgba(27,67,50,0.45)] transition duration-300 hover:-translate-y-0.5 hover:border-leaf-700/30" style="animation-delay:${Math.min(index, 8) * 45}ms">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        ${statusBadge(listing.status)}
        <span class="text-xs font-medium uppercase tracking-wide text-muted">${escapeHtml(listing.city)}</span>
        <span class="ml-auto text-xs font-semibold ${urgent ? 'text-warn' : 'text-muted'}">${escapeHtml(expiryLabel(listing.expiryDate))}</span>
      </div>
      <h2 class="font-display text-xl font-bold leading-snug text-leaf-950">
        <a href="#/listings/${listing.id}" class="after:absolute after:inset-0 after:content-['']">${escapeHtml(listing.title)}</a>
      </h2>
      <p class="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">${escapeHtml(listing.description)}</p>
      <div class="mt-4 flex flex-wrap items-center gap-2">
        ${tags}
        <span class="ml-auto text-xs text-muted">Till ${escapeHtml(formatDate(listing.expiryDate))}</span>
      </div>
    </article>
  `;
}

async function renderHome() {
  const main = $('main');
  const params = new URLSearchParams((location.hash.split('?')[1] || ''));
  const applied = {
    q: params.get('q') || '',
    city: params.get('city') || '',
    tag: params.get('tag') || '',
  };

  main.innerHTML = `
    <div class="page-shell space-y-10">
      <section class="fade-up relative overflow-hidden rounded-[1.75rem] border border-leaf-900/10 bg-leaf-900 px-6 py-10 text-leaf-50 sm:px-10 sm:py-14">
        <div aria-hidden class="pointer-events-none absolute inset-0 opacity-40" style="background-image:radial-gradient(circle at 85% 20%, #52b788 0%, transparent 35%), radial-gradient(circle at 10% 90%, #2d6a4f 0%, transparent 40%)"></div>
        <div class="relative max-w-2xl">
          <p class="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-leaf-300">Maträddning nära dig</p>
          <h1 class="font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">Freefood</h1>
          <p class="mt-4 max-w-xl text-base leading-relaxed text-leaf-100 sm:text-lg">Dela överbliven mat i stället för att slänga den. Sök bland lediga annonser eller lägg upp det du inte hinner äta upp.</p>
          <div class="mt-7 flex flex-wrap gap-3">
            <a href="#listings" class="rounded-lg bg-leaf-100 px-4 py-2.5 text-sm font-semibold text-leaf-950 transition hover:bg-white">Bläddra annonser</a>
            <a href="#/listings/new" class="rounded-lg border border-leaf-300/40 px-4 py-2.5 text-sm font-semibold text-leaf-50 transition hover:bg-white/10">Lägg upp mat</a>
          </div>
        </div>
      </section>

      <section id="listings" class="fade-up-delay space-y-5">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 class="font-display text-2xl font-bold text-leaf-950 sm:text-3xl">Lediga annonser</h2>
            <p class="mt-1 text-sm text-muted">Filtrera på stad, tagg eller fritext.</p>
          </div>
          <p id="result-count" class="text-sm font-medium text-muted"></p>
        </div>

        <form id="filter-form" class="grid gap-3 rounded-2xl border border-leaf-900/10 bg-white/70 p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto_auto]">
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-leaf-900">Sök</span>
            <input name="q" value="${escapeHtml(applied.q)}" placeholder="Titel eller beskrivning" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-leaf-900">Stad</span>
            <input name="city" value="${escapeHtml(applied.city)}" placeholder="t.ex. Stockholm" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-leaf-900">Tagg</span>
            <input name="tag" value="${escapeHtml(applied.tag)}" placeholder="t.ex. vegan" list="tag-suggestions" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
            <datalist id="tag-suggestions">${SUGGESTED_TAGS.map((t) => `<option value="${t}"></option>`).join('')}</datalist>
          </label>
          <button type="submit" class="self-end rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800">Filtrera</button>
          <button type="button" id="clear-filters" class="self-end rounded-lg border border-leaf-900/15 px-4 py-2.5 text-sm font-semibold text-leaf-900 transition hover:bg-leaf-50">Rensa</button>
        </form>

        <div id="listings-status"></div>
        <div id="listings-grid" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          ${Array.from({ length: 6 }).map(() => '<div class="h-44 animate-pulse rounded-2xl bg-leaf-100/70"></div>').join('')}
        </div>
      </section>
    </div>
  `;

  $('filter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const next = new URLSearchParams();
    for (const key of ['q', 'city', 'tag']) {
      const v = String(fd.get(key) || '').trim();
      if (v) next.set(key, v);
    }
    const qs = next.toString();
    location.hash = qs ? `#/?${qs}` : '#/';
  });

  $('clear-filters').addEventListener('click', () => {
    location.hash = '#/';
  });

  const status = $('listings-status');
  const grid = $('listings-grid');

  try {
    const listings = await api.listListings(applied);
    $('result-count').textContent = `${listings.length} träff${listings.length === 1 ? '' : 'ar'}`;
    if (listings.length === 0) {
      status.innerHTML = alertHtml(
        'info',
        applied.q || applied.city || applied.tag
          ? 'Inga tillgängliga annonser matchar filtren. Prova att rensa och söka igen.'
          : 'Inga tillgängliga annonser just nu.',
      );
      grid.innerHTML = '';
    } else {
      status.innerHTML = '';
      grid.innerHTML = listings.map(listingCard).join('');
    }
  } catch (err) {
    status.innerHTML = alertHtml(
      'error',
      formatFetchError(
        err,
        'Kunde inte hämta annonser. Är backend igång?',
      ),
    );
    grid.innerHTML = '';
    $('result-count').textContent = '';
  }
}

async function renderDetail(id) {
  const main = $('main');
  main.innerHTML = `<div class="page-shell"><div class="h-72 animate-pulse rounded-2xl bg-leaf-100/70"></div></div>`;

  if (!Number.isFinite(id) || id < 1) {
    main.innerHTML = `<div class="page-shell space-y-4">${alertHtml('error', 'Ogiltigt annons-id')}<a href="#/" class="text-sm font-semibold text-leaf-800 underline">Tillbaka till listan</a></div>`;
    return;
  }

  try {
    const listing = await api.getListing(id);
    const user = getDemoUser(getStoredUserId());
    const isOwner = listing.userId === user.id;
    const canEdit = isOwner && listing.status !== 'collected';
    const days = daysUntil(listing.expiryDate);
    const tags = (listing.tags || [])
      .map(
        (tag) =>
          `<span class="rounded-md bg-leaf-50 px-2.5 py-1 text-sm font-medium text-leaf-800">${escapeHtml(tag)}</span>`,
      )
      .join('');

    main.innerHTML = `
      <div class="page-shell fade-up max-w-3xl space-y-6">
        <a href="#/" class="inline-flex text-sm font-semibold text-leaf-800 hover:underline">← Alla annonser</a>
        <div id="detail-error"></div>
        <article class="overflow-hidden rounded-[1.5rem] border border-leaf-900/10 bg-white/85 shadow-[0_16px_40px_-24px_rgba(27,67,50,0.55)]">
          <div class="border-b border-leaf-900/10 bg-leaf-50/80 px-6 py-5 sm:px-8">
            <div class="mb-3 flex flex-wrap items-center gap-2">
              ${statusBadge(listing.status)}
              <span class="text-sm font-medium text-muted">${escapeHtml(listing.city)}</span>
            </div>
            <h1 class="font-display text-3xl font-extrabold tracking-tight text-leaf-950 sm:text-4xl">${escapeHtml(listing.title)}</h1>
          </div>
          <div class="space-y-6 px-6 py-6 sm:px-8">
            <p class="whitespace-pre-wrap text-base leading-relaxed text-ink">${escapeHtml(listing.description)}</p>
            <dl class="grid gap-4 sm:grid-cols-2">
              <div>
                <dt class="text-xs font-semibold uppercase tracking-wide text-muted">Hämtas senast</dt>
                <dd class="mt-1 font-medium text-leaf-950">${escapeHtml(formatDate(listing.expiryDate))}
                  <span class="ml-2 text-sm text-muted">(${days < 0 ? 'utgången' : days === 0 ? 'idag' : `${days} dagar kvar`})</span>
                </dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase tracking-wide text-muted">Publicerad</dt>
                <dd class="mt-1 font-medium text-leaf-950">${escapeHtml(formatDateTime(listing.createdAt))}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold uppercase tracking-wide text-muted">Ägare (användar-id)</dt>
                <dd class="mt-1 font-medium text-leaf-950">#${listing.userId}</dd>
              </div>
            </dl>
            ${tags ? `<div class="flex flex-wrap gap-2">${tags}</div>` : ''}
            ${
              !isOwner
                ? alertHtml(
                    'info',
                    'Reservation via API finns ännu inte i backend. Kontakta ägaren utanför appen tills vidare.',
                  )
                : ''
            }
            ${
              isOwner
                ? `<div class="flex flex-wrap gap-3 border-t border-leaf-900/10 pt-5">
                    ${canEdit ? `<a href="#/listings/${listing.id}/edit" class="rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800">Redigera</a>` : ''}
                    <button type="button" id="delete-listing" class="rounded-lg border border-rose-300 px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-rose-50">Ta bort</button>
                  </div>`
                : ''
            }
          </div>
        </article>
      </div>
    `;

    const deleteBtn = $('delete-listing');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        const ok = window.confirm(
          `Ta bort annonsen “${listing.title}”? Den döljs från listan.`,
        );
        if (!ok) return;
        deleteBtn.disabled = true;
        deleteBtn.textContent = 'Tar bort…';
        try {
          await api.deleteListing(listing.id);
          location.hash = '#/';
        } catch (err) {
          $('detail-error').innerHTML = alertHtml(
            'error',
            err instanceof ApiError ? err.message : 'Kunde inte ta bort annonsen.',
          );
          deleteBtn.disabled = false;
          deleteBtn.textContent = 'Ta bort';
        }
      });
    }
  } catch (err) {
    main.innerHTML = `<div class="page-shell space-y-4">${alertHtml('error', err instanceof ApiError ? err.message : 'Kunde inte hämta annonsen.')}<a href="#/" class="text-sm font-semibold text-leaf-800 underline">Tillbaka till listan</a></div>`;
  }
}

async function renderForm(mode, id) {
  const main = $('main');
  const user = getDemoUser(getStoredUserId());
  main.innerHTML = `<div class="page-shell"><div class="h-80 animate-pulse rounded-2xl bg-leaf-100/70"></div></div>`;

  let initial = {
    title: '',
    description: '',
    city: user.city,
    tags: '',
    expiryDate: toDatetimeLocalValue(),
  };

  if (mode === 'edit') {
    if (!Number.isFinite(id) || id < 1) {
      main.innerHTML = `<div class="page-shell space-y-4">${alertHtml('error', 'Ogiltigt annons-id')}<a href="#/" class="text-sm font-semibold text-leaf-800 underline">Tillbaka</a></div>`;
      return;
    }
    try {
      const listing = await api.getListing(id);
      initial = {
        title: listing.title,
        description: listing.description,
        city: listing.city,
        tags: (listing.tags || []).join(', '),
        expiryDate: toDatetimeLocalValue(listing.expiryDate),
      };
    } catch (err) {
      main.innerHTML = `<div class="page-shell space-y-4">${alertHtml('error', err instanceof ApiError ? err.message : 'Kunde inte ladda annonsen.')}<a href="#/" class="text-sm font-semibold text-leaf-800 underline">Tillbaka</a></div>`;
      return;
    }
  }

  const backHref = mode === 'edit' ? `#/listings/${id}` : '#/';

  main.innerHTML = `
    <div class="page-shell fade-up max-w-2xl space-y-6">
      <div>
        <a href="${backHref}" class="text-sm font-semibold text-leaf-800 hover:underline">← Tillbaka</a>
        <h1 class="mt-3 font-display text-3xl font-extrabold tracking-tight text-leaf-950 sm:text-4xl">${mode === 'create' ? 'Lägg upp mat' : 'Redigera annons'}</h1>
        <p class="mt-2 text-sm text-muted">${
          mode === 'create'
            ? `Publiceras som ${escapeHtml(user.name)} (id ${user.id}). Auth saknas ännu i backend — välj användare i menyn.`
            : 'Uppdatera fälten och spara. Utgångsdatum måste ligga i framtiden.'
        }</p>
      </div>
      <div id="form-error"></div>
      <form id="listing-form" class="space-y-4 rounded-[1.5rem] border border-leaf-900/10 bg-white/85 p-6 shadow-sm sm:p-8">
        <label class="block text-sm">
          <span class="mb-1 block font-medium text-leaf-900">Titel</span>
          <input name="title" required maxlength="255" value="${escapeHtml(initial.title)}" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
        </label>
        <label class="block text-sm">
          <span class="mb-1 block font-medium text-leaf-900">Beskrivning</span>
          <textarea name="description" required rows="5" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300">${escapeHtml(initial.description)}</textarea>
        </label>
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-leaf-900">Stad</span>
            <input name="city" required maxlength="255" value="${escapeHtml(initial.city)}" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block font-medium text-leaf-900">Hämtas senast</span>
            <input name="expiryDate" required type="datetime-local" value="${escapeHtml(initial.expiryDate)}" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
          </label>
        </div>
        <label class="block text-sm">
          <span class="mb-1 block font-medium text-leaf-900">Taggar (kommaseparerade)</span>
          <input name="tags" value="${escapeHtml(initial.tags)}" placeholder="vegan, frukt, bröd" class="w-full rounded-lg border border-leaf-900/15 bg-white px-3 py-2 outline-none focus:border-leaf-700 focus:ring-2 focus:ring-leaf-300" />
        </label>
        <div class="flex flex-wrap gap-3 pt-2">
          <button type="submit" id="save-btn" class="rounded-lg bg-leaf-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-leaf-800">${mode === 'create' ? 'Publicera' : 'Spara ändringar'}</button>
          <a href="${backHref}" class="rounded-lg border border-leaf-900/15 px-4 py-2.5 text-sm font-semibold text-leaf-900 transition hover:bg-leaf-50">Avbryt</a>
        </div>
      </form>
    </div>
  `;

  $('listing-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      title: String(fd.get('title') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      city: String(fd.get('city') || '').trim(),
      tags: parseTags(String(fd.get('tags') || '')),
      expiryDate: new Date(String(fd.get('expiryDate'))).toISOString(),
    };

    const btn = $('save-btn');
    btn.disabled = true;
    btn.textContent = 'Sparar…';
    $('form-error').innerHTML = '';

    try {
      if (mode === 'create') {
        const created = await api.createListing({ ...payload, userId: user.id });
        location.hash = `#/listings/${created.id}`;
        return;
      }
      const updated = await api.updateListing(id, payload);
      location.hash = `#/listings/${updated.id}`;
    } catch (err) {
      $('form-error').innerHTML = alertHtml(
        'error',
        err instanceof ApiError ? err.message : 'Kunde inte spara annonsen.',
      );
      btn.disabled = false;
      btn.textContent = mode === 'create' ? 'Publicera' : 'Spara ändringar';
    }
  });
}

async function render() {
  const route = parseRoute();
  renderShell(route);

  if (route.name === 'home') await renderHome();
  else if (route.name === 'detail') await renderDetail(route.id);
  else if (route.name === 'create') await renderForm('create');
  else if (route.name === 'edit') await renderForm('edit', route.id);
  else await renderHome();
}

window.addEventListener('hashchange', () => {
  void render();
});

if (!location.hash) location.hash = '#/';
else void render();
