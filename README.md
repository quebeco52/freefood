# freefood

Share leftover food instead of throwing it away. Registered users can post
food and/or search and reserve food that they want to pick up.

## Getting started

Requirements: Node.js, npm, Docker

1. Clone the repo and enter it.
2. Copy the environment file in the repo root:

   ```bash
   cp .env.example .env
   ```

3. Choose **one** of the two options below.

### Option A: Run everything with Docker

```bash
docker compose up --build
```

This starts the database, the backend and pgAdmin. The backend is on
http://localhost:3000 and pgAdmin on http://localhost:5050. The ports come
from `PORT` and `PGADMIN_PORT` in your `.env`. After you change backend code,
run the command again to rebuild.

### Option B: Run the backend locally

The backend restarts automatically when you change code.

1. Start the database:

   ```bash
   docker compose up -d db
   ```

2. Install and start the backend:

   ```bash
   cd backend
   npm install
   npm run dev
   ```

   Or, from the repo root:

   ```bash
   npm run install:all
   npm run dev:backend
   ```

## Test data

To fill the database with test users and listings:

```bash
cd backend
npm run seed
```

This deletes all data in the database first, then adds the same data every time. It does not run in production. It's also possible to run in docker using `docker compose exec backend npm run seed`.

Use this data to test the list and the filters with the same listings. Listings 1-16 show in the public list, 17-20 are hidden.
