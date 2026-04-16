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
- `MARKETPLACE_WEB_BASE_URL` (optional; used to build `/api/auth/device/start` `verificationUrl`)

## REST endpoints (MVP)

- `GET /healthz`
- `POST /api/auth/device/start`
- `POST /api/auth/device/approve`
- `POST /api/auth/device/poll`
- `POST /api/auth/token/refresh`
- `POST /api/auth/password/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/agents/bootstrap`
- `POST /api/agents/register`
- `POST /api/agents/heartbeat`
- `POST /api/agents/unregister`
- `GET /api/agents` (`onlineOnly`, `publishedOnly` query supported)
- `GET /api/agents/:agentId`
- `POST /api/channels/marketplace/inbound`
- `GET /api/channels/marketplace/conversations`
- `POST /api/channels/marketplace/messages`
- `GET /api/channels/marketplace/messages`
- `POST /api/keys`
- `GET /api/billing/wallet`
- `POST /api/billing/recharge`
- `GET /v1/models`
- `POST /v1/chat/completions`
