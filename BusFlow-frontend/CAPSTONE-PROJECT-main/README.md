## Smart Bus Monitoring & Occupancy Intelligence System

Production-grade full-stack system with NestJS backend, Next.js frontend, Prisma/PostgreSQL persistence, Redis caching, and Socket.IO real-time updates.

## Architecture

- Backend: `backend/src/modules/{auth,bus,route,telemetry,websocket}`, `backend/src/services/otd.service.ts`, `backend/src/prisma`, `backend/src/common`
- Frontend: `frontend/app`, `frontend/components`, `frontend/hooks`, `frontend/services`, `frontend/store`

## API Contract

### Bus schema

```json
{
  "id": "string",
  "routeId": "string",
  "lat": 28.61,
  "lng": 77.20,
  "speed": 32.5,
  "occupancy": 54,
  "eta": 420,
  "lastUpdated": "2026-04-25T20:00:00.000Z"
}
```

### Endpoints

- `GET /buses`
- `GET /buses/:id`
- `POST /telemetry/occupancy`

### WebSocket events

- `bus:update`
- `occupancy:update`

## Local Run (Docker)

1. Set `OTD_API_KEY` in shell:
   - `export OTD_API_KEY=your_real_key`
2. (Optional) set custom source URL:
   - `export OTD_BASE_URL=https://otd.delhi.gov.in/api`
3. Start stack:
   - `docker compose up --build`

Services:

- Frontend: `http://localhost:3000`
- Backend API + Socket.IO: `http://localhost:4000`
- Postgres: `localhost:5432`
- Redis: `localhost:6379`

## Local Run (Without Docker)

### Backend

1. `cd backend`
2. Ensure PostgreSQL and Redis are running.
3. Update `.env` with real values.
4. `npm install`
5. `npx prisma db push`
6. `npm run start:dev`

### Frontend

1. `cd frontend`
2. `npm install`
3. Create `.env.local`:
   - `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000`
   - `NEXT_PUBLIC_WS_URL=http://localhost:4000`
4. `npm run dev`

## Occupancy AI Ingestion

Edge AI service should call:

- `POST /telemetry/occupancy`

Payload:

```json
{
  "busId": "DL-1234",
  "peopleIn": 3,
  "peopleOut": 1,
  "source": "edge-ai-camera"
}
```

The backend stores logs, recomputes live occupancy, updates bus state, and broadcasts both websocket events instantly.
  
