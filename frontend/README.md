# Freefood frontend

React + Vite + TypeScript + Tailwind CSS v4.

The UI calls the Express backend on **the same hostname as the page**, port **3000** by default (repo-root `.env.example` `PORT`). Override with `VITE_API_BASE_URL` or `VITE_API_PORT`.

Dev server: **0.0.0.0:5500** (`strictPort`, no random fallback).

## After `git clone` (classmates)

Prerequisites: Node.js, npm, Docker.

From the **repo root**:

```bash
cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env

docker compose up -d db
npm run install:all

cd backend
npm run seed
npm run dev
# → http://localhost:3000
```

New terminal:

```bash
cd frontend
npm start
# or: npm run dev
```

Open the URL Vite prints (usually **http://127.0.0.1:5500/** or your LAN IP on port 5500).

```powershell
# Terminal A — backend
cd "all the way down to ...\freefood"
docker compose up -d db
cd backend
$env:PORT = "3001"
npm run seed   # first time / reset
npm run dev

# Terminal B — frontend (frontend/.env already has VITE_API_PORT=3001)
cd "D:\Utbildningar\Sundsgården-Backend\FinalProject\freefood\frontend"
npm start
```

Open **http://192.168.0.103:5500/** (prefer the Network URL Vite prints; localhost may fail).

Equivalent without `.env`:

```powershell
$env:VITE_API_PORT = "3001"
npm start
```

## Env vars

| Variable | Meaning |
| --- | --- |
| `VITE_API_BASE_URL` | Full API base, e.g. `http://192.168.0.103:3001` (wins) |
| `VITE_API_PORT` | Port used with page hostname (default `3000`) |

Copy `.env.example` → `.env` and adjust. `.env` is gitignored.

## Build / Docker

```bash
npm run build
npm run preview

docker build -t freefood-frontend --build-arg VITE_API_PORT=3000 .
docker run --rm -p 8080:80 freefood-frontend
```

## Troubleshooting

- **Connection reset on localhost:5500** — use the LAN URL from the Vite terminal.
- **Kunde inte hämta annonser** — backend down or wrong port; check `/health` and `VITE_API_PORT`.
- **Port 5500 in use** — stop the other process; Vite will not pick another port (`strictPort`).
