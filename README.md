# FirstGear — Driving School Management System

A centralized, full-stack web platform for managing end-to-end operations of a driving school: enquiries, learner registrations, courses, scheduling (with conflict prevention), instructor assessments, theory practice tests, licence/RTO tracking, finance, fleet management, and analytics.

> **Language policy:** JavaScript and JSX only. No TypeScript anywhere in this repository.

## Tech Stack

### Frontend (`client/`)
- **React 18** (JSX) + **Vite 6**
- **Tailwind CSS 3** (utility-first styling, light navy/slate + green accent theme)
- **React Router DOM 6** (routing)
- **Axios** (HTTP client with credentials)
- **React Context API** (global state; authentication added in Phase 2)
- **Lucide React** (icons)

### Backend (`server/`)
- **Node.js** + **Express 4** (CommonJS)
- **Prisma ORM 6** + **PostgreSQL**
- **Helmet**, **CORS**, **Morgan**, **Cookie Parser**, **express-rate-limit**
- **dotenv** for environment configuration
- *(Phase 2 adds `bcrypt`, `jsonwebtoken`, and `zod`)*

### Database
- **PostgreSQL 15+** (managed visually via **pgAdmin 4**)

## Project Structure

```text
ODOO/
├── client/                    # React + Vite + Tailwind CSS (JSX)
│   ├── index.html
│   ├── vite.config.js         # Proxies /api -> http://localhost:5000
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── .env.example
│   └── src/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       ├── utils/
│       ├── App.jsx
│       └── main.jsx
├── server/                    # Node.js + Express (CommonJS) + Prisma
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   └── server.js
├── DEVELOPMENT_CHECKLIST.md
└── README.md
```

## Prerequisites

- Node.js 18+ (tested with v24.12.0)
- npm 9+
- PostgreSQL 15+ running locally (default port `5432`)
- pgAdmin 4 (optional, recommended for inspecting tables)

## Phase 1 Setup Instructions

### 1. Create the PostgreSQL database

Open **pgAdmin 4** (or `psql`) and create a database named `firstgear`:

```sql
CREATE DATABASE firstgear;
```

### 2. Configure environment variables

Backend (`server/.env`):
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/firstgear?schema=public"
```
Copy from `server/.env.example` if `server/.env` does not exist and replace `YOUR_PASSWORD` with your PostgreSQL password.

Frontend (`client/.env`):
```env
VITE_API_BASE_URL=/api
```
Using `/api` routes requests through Vite's development proxy to `http://localhost:5000`.

### 3. Install dependencies and generate Prisma Client

```powershell
# Backend
cd server
npm install
npm run prisma:generate

# Frontend
cd ../client
npm install
```

### 4. Run the applications

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```powershell
cd server
npm run dev
```

**Terminal 2 — Frontend App (`http://localhost:5173`)**
```powershell
cd client
npm run dev
```

### 5. Verify Phase 1

- Visit `http://localhost:5000/api/health` in your browser or Postman.
- Visit `http://localhost:5173` — the System Status page fetches `/api/health` through Vite's proxy and displays live Express API and PostgreSQL connectivity status.

## Available Scripts

### Backend (`server/`)
- `npm run dev` — Start Express API with nodemon
- `npm start` — Start Express API in Node
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:validate` — Validate `prisma/schema.prisma`
- `npm run prisma:migrate` — Run Prisma dev migrations (used starting Phase 2)
- `npm run prisma:studio` — Open Prisma Studio

### Frontend (`client/`)
- `npm run dev` — Start Vite dev server
- `npm run build` — Build production bundle
- `npm run preview` — Preview production build

## Current Status

- **Phase 1: Project Setup and Architecture** — Implemented (pending user's PostgreSQL password / `firstgear` database creation if not yet created).
- See [DEVELOPMENT_CHECKLIST.md](./DEVELOPMENT_CHECKLIST.md) for the full 8-phase tracker.
