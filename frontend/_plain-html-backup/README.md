# Freefood frontend

Plain HTML + JavaScript (ES modules). Tailwind CSS is compiled with the Tailwind CLI. A small Node script (`server.mjs`) serves the files — no Vite/React.

The UI talks to the Express backend on **the same hostname as the page**, port **3000** by default (same as repo-root `.env.example`).

## After `git clone` (classmates — normal setup)

Prerequisites: **Node.js**, **npm**, **Docker**.

From the **repo root** (`freefood/`):

```bash
# 1) Environment
cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env

# 2) Database
docker compose up -d db /only starts the database container part since we will start the server from the backend (see no.5)

# 3) Install backend + frontend
npm run install:all

# 4) Seed demo data (optional but recommended)
cd backend
npm run seed
cd ..

# 5) Start backend (terminal A) — listens on PORT from .env (default 3000)
cd backend
npm run dev
# or from root: npm run dev:backend

# 6) Start frontend (terminal B)
cd frontend
npm start
# or from root: npm run dev:frontend
```

Open the URL printed by the frontend (usually **http://127.0.0.1:5500/** or your LAN IP on port 5500).

Check the API: http://localhost:3000/health → `{"status":"ok"}`.

### Windows PowerShell one-liner equivalents

```powershell
cd path\to\freefood
Copy-Item .env.example .env -ErrorAction SilentlyContinue
docker compose up -d db
npm run install:all
cd backend; npm run seed; npm run dev
# new terminal:
cd path\to\freefood\frontend; npm start
```

## API port override (no code edits)

| Method | Example |
| --- | --- |
| Env when starting frontend | `API_PORT=3001 npm start` |
| Full API URL env | `API_URL=http://192.168.0.103:3001 npm start` |
| Query param (port) | `http://127.0.0.1:5500/?apiPort=3001#/` |
| Query param (full URL) | `http://127.0.0.1:5500/?api=http://192.168.0.103:3001#/` |

`API_PORT` / `API_URL` are injected via `/runtime-config.js`.

## Troubleshooting

- **Blank / connection reset on localhost:5500** — another app may intercept loopback. Use the LAN URL printed by `npm start` (e.g. `http://192.168.x.x:5500/`).
- **“Kunde inte hämta annonser”** — backend not running, wrong port, or DB down. Confirm `docker compose up -d db`, `npm run dev` in `backend`, and open `/health`. If the backend is not on 3000, restart the frontend with `API_PORT=<that-port>`.
- **Stale API URL** — clear with DevTools → Application → Local Storage → remove `freefood.apiBaseUrl`, then hard-refresh.
- **Port 5500 busy** — stop the other process, or `PORT=5501 npm start`.

## Docker image (optional)

```bash
docker build -t freefood-frontend .
docker run --rm -p 8080:80 freefood-frontend
```

Nginx serves the static build; the browser still uses `location.hostname:3000` unless you override with `?api=` / `?apiPort=`.
