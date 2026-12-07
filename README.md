# Whiskey Golf

Fantasy golf draft app (API + web) in a pnpm workspace.

## Quickstart (local, no hosting)

Prerequisites:

- Node.js 22+ (24 recommended)
- [pnpm](https://pnpm.io/) 10+
- Docker with Compose (for Postgres)

From the repo root:

```bash
pnpm install
pnpm setup:local
```

`setup:local` copies `.env.example` → `.env` (if missing), starts Postgres via Docker Compose, pushes the Drizzle schema, and seeds demo data.

Then run the API and web (two terminals):

```bash
pnpm dev:api
pnpm dev:web
```

Open [http://localhost:5173](http://localhost:5173). The Vite dev server proxies `/api` to the API on port 3000.

### Demo logins

Password for every account: `demo1234`

| Username       | Role / notes                          |
|----------------|----------------------------------------|
| `commissioner` | Demo Commissioner (owns sample events) |
| `alice`        | Demo player                            |
| `bob`          | Demo player                            |
| `carol`        | Demo player                            |

Seeded data includes:

- **Demo Masters Draft** — public tournament with a golfer pool and a partly finished snake draft (Alice to pick next)
- **Demo Live Cup** — locked/live tournament ready for commissioner results entry
- **Demo Open Classic** — completed tournament so the leaderboard has standings

### Useful scripts

| Command | What it does |
|---------|----------------|
| `pnpm setup:local` | One-command DB + schema + seed |
| `pnpm db:up` / `pnpm db:down` | Start/stop Postgres only |
| `pnpm db:push` | Push Drizzle schema |
| `pnpm db:seed` | Re-run the demo seed (idempotent) |
| `pnpm dev:api` | API server (`@workspace/api-server`) |
| `pnpm dev:web` | Web app (`@workspace/whiskey-golf`) |

Environment defaults live in `.env.example` (`DATABASE_URL`, `SESSION_SECRET`, CORS, web port, API proxy target).

## Stack notes

See `replit.md` for the monorepo layout, feature list, and DB tables.
