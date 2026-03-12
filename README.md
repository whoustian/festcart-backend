# FestCart Backend

Production-grade Node.js/Express/TypeScript backend for FestCart, a ride-hailing app for golf cart rides at music festivals.

## Tech Stack

- **Runtime**: Node.js 20+ with TypeScript (strict mode)
- **Framework**: Express.js with Socket.io for real-time features
- **Database**: PostgreSQL with Prisma ORM
- **Payments**: Stripe (PaymentIntents + Connect for driver payouts)
- **Auth**: JWT access tokens (15 min) + refresh tokens (7 day, DB-stored)
- **Validation**: Zod schemas on all endpoints
- **Security**: Helmet, CORS, express-rate-limit, bcrypt (12 rounds)

## Prerequisites

- Node.js 20+
- Docker & Docker Compose
- Stripe account (test keys)

## Quick Start

### 1. Clone and install

```bash
cd festcart-backend
npm install
```

### 2. Environment variables

```bash
cp .env.example .env
# Edit .env with your values (especially Stripe keys)
```

### 3. Start services

```bash
docker-compose up -d postgres redis
```

### 4. Database setup

```bash
npx prisma migrate dev --name init
npx prisma generate
```

### 5. Seed data

```bash
npm run db:seed
```

### 6. Run development server

```bash
npm run dev
```

The server starts on `http://localhost:3000`.

## Seed Data

| Role   | Email                    | Password    |
|--------|--------------------------|-------------|
| Admin  | admin@festcart.com       | password123 |
| Rider  | alex@example.com         | password123 |
| Rider  | maria@example.com        | password123 |
| Rider  | james@example.com        | password123 |
| Rider  | sarah@example.com        | password123 |
| Rider  | mike@example.com         | password123 |
| Driver | driver1@example.com      | password123 |
| Driver | driver2@example.com      | password123 |
| Driver | driver3-8@example.com    | password123 |

Plus 1 venue (Desert Oasis Festival Grounds), 14 POIs, and 15 historical rides.

## API Endpoints

### Auth (`/api/auth`)
- `POST /register` — Register new user
- `POST /login` — Login with credentials
- `POST /refresh` — Refresh access token
- `POST /logout` — Invalidate refresh token

### Users (`/api/users`)
- `GET /me` — Get current profile
- `PATCH /me` — Update profile

### Drivers (`/api/drivers`)
- `GET /online` — List online drivers (public)
- `GET /:id/profile` — Get driver profile
- `POST /onboard` — Start Stripe Connect onboarding
- `POST /toggle-online` — Toggle driver status
- `POST /location` — Update GPS coordinates
- `GET /earnings` — Earnings dashboard

### Rides (`/api/rides`)
- `POST /estimate` — Calculate fare estimate
- `POST /request` — Request a new ride
- `POST /:id/accept` — Accept ride (driver)
- `POST /:id/status` — Update ride status
- `POST /:id/complete` — Complete ride
- `POST /:id/cancel` — Cancel ride
- `POST /:id/rate` — Rate completed ride
- `POST /:id/tip` — Add tip
- `GET /active` — Get active ride
- `GET /history` — Ride history (paginated)
- `GET /:id` — Ride details

### Payments (`/api/payments`)
- `POST /setup-intent` — Create SetupIntent for saving card
- `GET /methods` — List saved payment methods
- `DELETE /methods/:id` — Remove payment method
- `POST /webhook` — Stripe webhook handler

### Chat (`/api/chat`)
- `GET /:rideId` — Get chat history
- `POST /:rideId` — Send message

### Venue (`/api/venue`)
- `GET /` — Get active venue with POIs
- `GET /pois` — List POIs (optional `?type=` filter)

### Admin (`/api/admin`)
- `GET /stats` — Dashboard KPIs
- `GET /rides` — All rides (paginated, filterable)
- `GET /users` — All users (paginated, filterable)
- `POST /venues` — Create venue
- `POST /drivers/:id/verify` — Verify driver

## Socket.io Events

### Client to Server
- `driver:update_location` — Send GPS coords
- `driver:go_online` / `driver:go_offline`
- `chat:send` — Send chat message
- `ride:join` / `ride:leave` — Join/leave ride room

### Server to Client
- `ride:requested` / `ride:accepted` / `ride:status_update`
- `ride:completed` / `ride:cancelled`
- `driver:location` — Driver position during active ride
- `drivers:positions` — All online driver positions
- `chat:message` — New chat message

## Development

```bash
npm run dev          # Start with hot reload
npm run typecheck    # Type check without emitting
npm run build        # Production build
npm run db:studio    # Open Prisma Studio
```

## Docker Production

```bash
docker-compose up --build
```

## Project Structure

```
src/
├── config/          # Environment validation, constants
├── middleware/       # Auth, validation, error handling, rate limiting
├── modules/         # Feature modules (auth, users, drivers, rides, etc.)
├── services/        # Business logic (Stripe, geofence, fare, matching)
├── socket/          # Socket.io event handlers
├── lib/             # Prisma client, JWT, bcrypt helpers
└── types/           # Shared TypeScript types
```
