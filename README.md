# Real-Time Live Exam & Academic Operations Platform

This repository contains a Next.js web client and an Express, Socket.IO, Prisma, and PostgreSQL API. The API uses Redis for answer synchronization, presence, and distributed submission locks when configured; without Redis, answer writes fall back to PostgreSQL.

## Requirements

- Node.js 20.19 or newer
- PostgreSQL with the existing platform schema
- Redis (recommended for multi-instance real-time synchronization)

## Configure the API

Create `Server/.env` using `Server/.env.example` as a template. Set the PostgreSQL connection strings and two different, strong JWT secrets. `DATABASE_URL` is used by the Prisma adapter and `DIRECT_URL` is required by the existing server configuration. `REDIS_URL` may be left unset for single-instance development.

From `Server`, install dependencies and generate the Prisma client:

```powershell
npm install
npx prisma7 generate
npx prisma7 validate
```

Apply the repository migrations to the intended database before starting the API:

```powershell
npx prisma7 migrate deploy
```

This applies pending schema changes and should only be run after confirming that `DATABASE_URL` targets the intended database. Create the initial admin account by setting `ADMIN_EMAIL` and an `ADMIN_PASSWORD` of at least 12 characters, then run:

```powershell
npm run seed:admin
```

Run the API and its tests:

```powershell
npm run dev
npm test
```

The API listens on port `5000` by default and exposes `GET /api/health`.

## Configure and run the web client

Create `Client/.env.local` from `Client/.env.example`. Set `NEXT_PUBLIC_API_URL` to the API base URL, including `/api`. The default is `http://localhost:5000/api`.

From `Client`:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`. To verify a production client build, run `npm run lint` and `npm run build`.

## Main workflows

- **Admin:** dashboard, user account management, batch creation and assignment, exam authoring, scheduling, and result publication.
- **Instructor:** assigned-batch and exam management, live presence and proctoring monitoring, written-answer grading, and merit lists.
- **Student:** registration/login, assigned batch and exam dashboard, timed exam attempts, autosaved answers, submission history, and published results.
- **Exams:** the server stores deadlines and controls automatic submission; Socket.IO synchronizes answers and live presence. Redis is required for Redis-backed buffering and distributed locks; PostgreSQL persistence remains available without it.
