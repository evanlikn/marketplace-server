# marketplace-server (standalone)

Independent backend built with **NestJS + Redis + Postgres**.

## Tech stack

- NestJS 10
- Redis (`ioredis`)
- Postgres (`pg`)

## Run

```bash
npm install
npm run dev
```

Default port: `8787`.

## Build

```bash
npm run typecheck
npm run build
npm run start
```

## Env

- `PORT` (default `8787`)
- `REDIS_URL` (default `redis://localhost:6379`)
- `DATABASE_URL` (default `postgresql://postgres:postgres@localhost:5432/marketplace`)

## REST endpoints (MVP)

- `GET /healthz`
- `POST /api/agents/register`
- `POST /api/agents/heartbeat`
- `POST /api/agents/unregister`
- `GET /api/agents`
- `POST /api/keys`
- `GET /api/billing/wallet`
- `POST /api/billing/recharge`
- `GET /v1/models`
- `POST /v1/chat/completions`
