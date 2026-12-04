# BusFlow frontend

## Framework

**React 18 + Vite 6** (TypeScript). Not Next.js.

- UI: Tailwind CSS, React Router 7
- Map: Leaflet
- Live updates: Socket.IO client
- Backend: NestJS at `VITE_API_BASE_URL` (default `http://127.0.0.1:4000`)

## Run

The frontend starts independently. Login, bus data, and live updates require a compatible NestJS API at `http://127.0.0.1:4000` or the endpoint configured in `.env`. The server is specified in the [capstone report](../../report/BusFlow-Capstone-Report.pdf).

```bash
cd BusFlow-frontend/CAPSTONE-PROJECT-main
cp .env.example .env
npm ci
npm run dev
```

Open **http://localhost:5173**

Run `npm run build` to emit the production site to `dist/`. The project `.npmrc` enables the legacy peer dependency resolution used by the lockfile. `docker-compose.yml` is a reference for the original service layout and points to sibling applications that are external to this checkout.

### Demo login (local backend seed)

| Role | Aadhaar | Password |
|------|---------|----------|
| Passenger | `234123412346` | `passenger123` |
| Driver | `499118665019` | `driver123` |
| Authority | `200000000009` | `authority123` |

## Where occupancy appears

1. **Passenger dashboard** (`/passenger`) — **Available Buses** list, right side of each card: green/yellow/red `% Occupancy`.
2. **Passenger tracking** (`/passenger/track/:busId`) — occupancy card under the map.
3. **Authority dashboard** — fleet list occupancy column.
4. **Driver dashboard** — occupancy for the selected bus.

Device updates occupancy with `POST /telemetry/occupancy` on the backend; the UI reads it from `GET /buses` and Socket.IO `bus:update` / `occupancy:update`.
