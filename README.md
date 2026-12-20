# Sweety – Blood Glucose Tracker

A full-stack blood glucose tracking web application where diabetes patients record up to 4 readings per day across meal-time slots, validate every entry on both client and server, and review automated daily, month-to-date, and monthly reports.

Built with **Node.js**, **Express**, **PostgreSQL**, and **React (Vite)**.

---

## Features

### 1. Authentication & Security
- Register with `name`, `email`, and `password`, then log in.
- Passwords hashed with **bcrypt** (`bcryptjs`, salted, cost factor `10`); plain text passwords are never stored.
- JWT-based session authentication protecting all readings and reports endpoints.
- **Strict user isolation:** every query is scoped by `user_id` from the verified token — users can only view, edit, delete, or report on their own readings.

### 2. Readings CRUD & Validation
Each reading stores a date (`YYYY-MM-DD`), one of 4 time slots, and a whole-number glucose value in `mg/dl`:
- `Morning (fasting)`
- `After breakfast`
- `After lunch`
- `After dinner`

All 5 validation rules are enforced on both client (where applicable) and server:

| Rule | Exact Error Message |
| :--- | :--- |
| Value is required | `"Please enter a glucose value."` |
| Whole number between 40 and 600 | `"Value must be between 40 and 600 mg/dl."` |
| Only one reading per slot per day | `"You already have an After lunch reading for this date."` |
| Maximum 4 readings per day | `"You can add only 4 readings per day."` |
| Date cannot be in the future | `"Date cannot be in the future."` |

Additional safeguards: strict calendar date validation (rejects impossible dates such as `2026-02-31`), positive-integer route ID checks, and PostgreSQL `CHECK` + `UNIQUE` constraints backing up application-level validation.

### 3. Reports
Each report displays **highest**, **lowest**, **average** (rounded to 1 decimal place), and **total count**, with friendly empty states when no readings exist:

| Report | Date Range | Example (selected `15 Oct 2026`) |
| :--- | :--- | :--- |
| **Daily** | Selected date | `15 Oct 2026` *(also lists each reading with its slot)* |
| **Month-to-date** | 1st of the month to selected date | `1 Oct – 15 Oct 2026` |
| **Monthly** | Entire previous calendar month | `1 Sep – 30 Sep 2026` |

January selections correctly roll over to December of the previous year (e.g., `15 Jan 2026` → `1 Dec – 31 Dec 2025`).

### 4. Bonus Features Implemented
- **Pagination:** `GET /api/readings?page=1&limit=20` (with slot/date filtering and capped page size).
- **Charts:** Interactive Recharts month-to-date trend area chart with `70 mg/dl` and `140 mg/dl` target reference lines.
- **Docker:** `docker-compose.yml` running PostgreSQL, the Express API, and the React app served via Nginx with `/api` reverse proxying.
- **Frontend Tests:** Vitest + React Testing Library test suite for `ReadingForm`.

### 5. UI Overview
- **Split-screen landing page** with a dark snapshot preview and quick demo sign-in.
- **Sidebar workspace** (responsive mobile tabs on smaller screens) organized into three focused views:
  - **Overview:** today's 4-slot completion strip, reading entry/edit form, compact report snapshot, and trend chart.
  - **Reports:** full Daily, Month-to-Date, and Monthly panels with readable date ranges, daily slot breakdown, and `15 Oct 2026` quick button.
  - **Log History:** paginated table with slot filter, glucose range badges, edit, and delete controls.

---

## Project Structure

```text
sweety-blood-glucose-tracker/
├── backend/
│   ├── src/
│   │   ├── config/db.js               # PostgreSQL pool (supports DATABASE_URL + SSL or DB_* vars)
│   │   ├── controllers/               # authController, readingController, reportController
│   │   ├── db/
│   │   │   ├── migrate.js             # Idempotent schema creation & constraints
│   │   │   └── seed.js                # Demo user + realistic sample readings
│   │   ├── middleware/auth.js         # JWT verification middleware
│   │   ├── routes/                    # Express routes (/api/auth, /api/readings, /api/reports)
│   │   ├── tests/                     # Jest + Supertest integration tests
│   │   ├── app.js                     # Express app setup
│   │   └── server.js                  # Entry point (runs migrations then starts server)
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/                # AuthModal, Navbar, ReadingForm, ReadingList, ReportsView, GlucoseChart
│   │   ├── context/AuthContext.jsx    # Auth state & token persistence
│   │   ├── services/api.js            # Fetch wrapper for /api
│   │   ├── tests/ReadingForm.test.jsx # React Testing Library tests
│   │   ├── App.jsx                    # Landing page & sidebar workspace
│   │   └── index.css                  # Editorial warm-ivory & midnight-indigo theme
│   ├── nginx.conf                     # SPA fallback & /api proxy for Docker
│   ├── Dockerfile
│   ├── vite.config.js
│   └── package.json
├── .env.example
├── docker-compose.yml
├── package.json                       # Root scripts to run server, client, seed, tests
└── README.md
```

---

## Getting Started

### Prerequisites
- **Node.js** v18+ (tested with Node v24) & **npm**
- **PostgreSQL** v14+ (local installation, Docker, or a cloud provider like Neon / Supabase / Render)

---

### Option 1: Local Development Setup

#### 1. Clone the repository & install dependencies
```bash
git clone https://github.com/akshay-shastri/blood-glucose-tracker.git
cd blood-glucose-tracker
npm run install:all
```

#### 2. Configure environment variables
Copy `.env.example` into `backend/.env`:
```bash
# macOS / Linux
cp backend/.env.example backend/.env

# Windows PowerShell
Copy-Item backend\.env.example backend\.env
```

Edit `backend/.env` with your PostgreSQL credentials **or** a cloud `DATABASE_URL`:
```env
PORT=5000
NODE_ENV=development

# Option A: Cloud PostgreSQL (SSL enabled automatically for non-local URLs)
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB_NAME?sslmode=require

# Option B: Local PostgreSQL (comment out DATABASE_URL if using these)
# DB_HOST=127.0.0.1
# DB_PORT=5432
# DB_NAME=sweety_db
# DB_USER=postgres
# DB_PASSWORD=your_postgres_password

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

CLIENT_URL=http://localhost:5173
```

> If using local PostgreSQL, make sure the database exists first:
> ```sql
> CREATE DATABASE sweety_db;
> ```

#### 3. Run migrations & seed demo data
```bash
npm run seed
```
This creates the `users` and `readings` tables and seeds:
- **Email:** `demo@sweety.app`
- **Password:** `Password123!`
- **Sample readings:** Previous month + current month up to today (3 of 4 slots logged today so you can test adding one), plus `1 Sep 2026 – 15 Oct 2026` so the `15 Oct 2026` example date always shows full reports.

#### 4. Start both server and client
Run this from the **project root** (starts backend + frontend together):
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000` (health check: `http://localhost:5000/api/health`)

*(To run them separately: `npm run server` and `npm run client`.)*

---

### Option 2: Docker Compose Setup

```bash
docker compose up --build
```
- **Frontend (Nginx):** `http://localhost:5173` (proxies `/api/` to the backend container)
- **Backend API:** `http://localhost:5000`
- **PostgreSQL:** `localhost:5432`

To seed the demo account inside Docker:
```bash
docker compose exec backend npm run seed
```

---

## Running Tests

Make sure PostgreSQL is running and configured in `backend/.env` (backend tests run real HTTP + SQL integration tests and clean up their own test users afterward):

```bash
# Run all backend and frontend tests
npm test

# Or run individually
npm run test:backend
npm run test:frontend
```

What is covered:
- **Backend (Jest + Supertest — 29 tests):** registration, duplicate email, login, wrong password, auth protection, all 5 validation rules on create & update, impossible calendar dates, invalid route IDs, pagination, cross-user isolation (list, view by ID, edit, delete), Daily/MTD/Monthly report math & 1-decimal rounding, readable date labels, January → December rollover, and empty states.
- **Frontend (Vitest + React Testing Library — 8 tests):** `ReadingForm` rendering, empty value, below-40, above-600, decimal value, future date, valid submit payload, and server-side error alert display.

---

## API Reference

### Auth
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Create a patient account |
| `POST` | `/api/auth/login` | Log in and receive JWT |
| `GET` | `/api/auth/me` | Get authenticated user profile *(protected)* |

### Readings *(protected)*
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/readings?page=1&limit=20&slot=&startDate=&endDate=` | List paginated readings |
| `GET` | `/api/readings/:id` | Get a single reading |
| `POST` | `/api/readings` | Create a reading (validates all rules) |
| `PUT` | `/api/readings/:id` | Update a reading (validates all rules) |
| `DELETE` | `/api/readings/:id` | Delete a reading |

### Reports *(protected)*
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/reports?date=YYYY-MM-DD` | Daily (with readings list), Month-to-Date, and Previous Month summaries + MTD chart data |

### Health
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | API health check |

---

## Screenshots

### Landing Page
![Sweety Landing Page](screenshots/01-landing.png)

### Authentication Modal
![Login and Sign Up Modal](screenshots/02-auth-modal.png)

### Overview Dashboard
![Overview Dashboard](screenshots/03-overview-dashboard.png)

### Validation Error Feedback
![Reading Form Validation Error](screenshots/04-validation-error.png)

### Clinical Reports & Trend Chart
![Reports and Month-to-Date Trend Chart](screenshots/05-reports.png)

### Reading History (Pagination & Filters)
![Log History Table](screenshots/06-history.png)

---

## Notes

### Assumptions
1. **Password hashing:** Uses `bcryptjs` (pure-JavaScript bcrypt implementation, cost factor 10) for cross-platform compatibility without native build tool issues on Windows.
2. **Maximum 4 readings per day vs. 1 per slot:** With 4 fixed meal slots and a `UNIQUE (user_id, reading_date, time_slot)` constraint, at most 4 readings can exist per day. An explicit `COUNT(*)` check runs **before** the duplicate-slot check so attempting a 5th reading on a full day always returns `"You can add only 4 readings per day."`
3. **Database connection flexibility:** Supports both a single `DATABASE_URL` (with SSL automatically enabled for non-local hosts) and individual `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASSWORD` variables.
4. **Previous month calculation:** Selecting any date in month `M` calculates the full preceding calendar month `M-1`, rolling back to December of `year - 1` when `M` is January.
5. **Average rounding:** Averages are rounded to 1 decimal place using SQL `ROUND(AVG(glucose_value)::numeric, 1)` and formatted with `.toFixed(1)` in the UI.
6. **Status badges & guidelines:** Glucose status badges (`Low`, `In Range`, `Elevated`, `High`) and chart reference lines (`70` / `140 mg/dl`) are visual aids only and not medical advice.

### What I Would Improve With More Time
1. **Dedicated test database:** Isolate backend tests onto a separate `TEST_DATABASE_URL` / schema so tests never touch a dev or cloud database.
2. **Redis caching:** Cache report responses per `(userId, date)` and invalidate on create/update/delete.
3. **Background reminders (BullMQ):** Schedule a daily reminder job for users who have logged fewer than 4 readings.
4. **Doctor role:** Add role-based access control so doctors can view reports for assigned patients.
5. **Export & accessibility:** Add CSV/PDF report exports and keyboard-navigable date/slot quick-entry shortcuts.
