<div align="center">

# ✈️ AirBooking

**A flight booking platform with an admin approval workflow, real-time flight status and a full admin console.**

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-6.1-092E20?logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/DRF-REST_API-A30000)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-000000?logo=jsonwebtokens)

[Demo video](#-demo) · [Quick start](#-quick-start) · [Features](#-features) · [API docs](#-api-documentation) · [Screenshots](#-screenshots)

</div>

Built for the **YuAI Soft Solutions Python Full Stack Developer Intern** assignment. Users register and wait for an admin to approve them, then search flights, book seats, manage their trips and watch live flight status. Admins approve users, manage the flight schedule and see booking statistics.

## 🎬 Demo

**Video walkthrough (6 min):** [▶ Watch Demo Video](https://drive.google.com/file/d/1IoUp24OdzNSF2xhdA2wceqTuqy-8p-MJ/view)
Part 1: full demo. Part 2: approval rules and real-time updates.

**Try it yourself:** log in as `admin` / `Admin@12345` or `demo` / `Demo@12345` after the [quick start](#-quick-start).

## 📸 Screenshots

| Login | Flight search |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Flight search](docs/screenshots/search.png) |

| Register | Registration submitted |
|---|---|
| ![Register](docs/screenshots/register.png) | ![Registration success](docs/screenshots/registration-success.png) |

| Login blocked until approved |
|---|
| ![Awaiting approval](docs/screenshots/awaiting-approval.png) |

| Flight details + live tracking | My Trips |
|---|---|
| ![Flight details](docs/screenshots/flight-detail.png) | ![My Trips](docs/screenshots/my-trips.png) |

| Admin overview | Pending approvals |
|---|---|
| ![Admin overview](docs/screenshots/admin-overview.png) | ![Pending users](docs/screenshots/admin-pending.png) |

| Flight management | Mobile |
|---|---|
| ![Admin flights](docs/screenshots/admin-flights.png) | ![Mobile](docs/screenshots/mobile.png) |

## ⚡ Quick start

You need Python 3.12+, Node.js 20.19+ and Git.

```powershell
# 1. Backend
git clone https://github.com/jisnapm/AirBooking.git
cd AirBooking
python -m venv venv
venv\Scripts\activate                 # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                # macOS/Linux: cp .env.example .env
python manage.py migrate
python manage.py seed_data            # demo accounts + 20 sample flights
python manage.py runserver            # http://127.0.0.1:8000
```

```powershell
# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                           # http://localhost:5173
```

Open **http://localhost:5173** (use `localhost`, not `127.0.0.1`, because CORS allows that origin).

### Demo accounts (created by `seed_data`)

| Role | Username | Password | Notes |
|---|---|---|---|
| Admin | `admin` | `Admin@12345` | Full admin console |
| User | `demo` | `Demo@12345` | Approved, can book |
| User | `pending_user` | `Pending@12345` | Still pending, login is refused |

To see the approval flow, register a new account, log in as `admin` and approve it under **Admin → Pending users**.

> ℹ️ Payment is **simulated** and fails about 10% of the time on purpose to exercise the rollback logic. If a booking says "payment failed", try again. No seats are lost.

## 🧭 Assignment checklist

| Requirement | Status | Where |
|---|---|---|
| User registration with admin approval | ✅ | `accounts/` |
| JWT auth, refresh tokens, session handling | ✅ | `accounts/`, `frontend/src/api/axios.js` |
| Flight search with filters (airport, date, availability) | ✅ | `GET /api/flights/search/` |
| Booking creation and management | ✅ | `flights/` |
| "My Trips" | ✅ | `frontend/src/pages/MyTrips.jsx` |
| User dashboard and admin dashboard | ✅ | `frontend/src/pages/` |
| Admin: approve users, list/update flights and status | ✅ | `/api/admin/...` |
| Approval email through Celery | ✅ | `accounts/tasks.py` |
| Real-time flight status (AirLabs / OpenSky) | ✅ | `GET /api/flights/{id}/live/` |
| Responsive design, form validation, error handling | ✅ | Tailwind + client and server validation |
| README, `requirements.txt`, `package.json`, admin credentials | ✅ | this file |

## ✨ Features

### For users
- Register, then wait for approval. A clear "awaiting approval" message appears at login.
- Search flights by origin, destination, date and "available only".
- Flight page with schedule, seats left, status and **live tracking**.
- Book 1 to 9 seats. The price is calculated on the server.
- **My Trips** with Upcoming, Past and Cancelled tabs. Bookings move to Past automatically after departure.
- Cancel a booking: seats go back on sale and payment becomes `refunded`.

### For admins
- Approve or reject pending users (approval sends an email).
- Add, edit, delete flights and change their status (`on_time`, `delayed`, `cancelled`). Users see status changes within seconds.
- Statistics: confirmed and cancelled bookings, revenue, bookings per flight, users by status.

### Extra features beyond the brief
- **Approval enforced on every request**, not only at login. A user who is no longer approved loses API access and cannot refresh tokens.
- **Refresh-token rotation + blacklisting** and a `logout` endpoint that invalidates the refresh token.
- **Race-safe booking** inside a database transaction with a row lock (the lock is effective on PostgreSQL; SQLite serialises writes).
- **Booking cancellation** with seat restoration and refund status.
- **Admin statistics** endpoint and dashboard tab.
- **Reject flow** for pending users.
- Flights with bookings **cannot be deleted** (HTTP 409). Cancel them instead.
- Flights cannot be created with a **departure time in the past**.
- **Real SMTP email** (Gmail) with automatic console fallback when no credentials are set.
- **AirLabs with OpenSky fallback** for live status, cached to protect API limits.
- `seed_data` management command and ready-to-send `APIDOC.http` request collection.
- Live polling: flight page every 15 s, My Trips every 20 s.

## 🏗️ How it works

### Approval workflow
```mermaid
sequenceDiagram
    actor U as User
    actor A as Admin
    participant API as Django API
    participant C as Celery task
    U->>API: POST /auth/register/
    API-->>U: 201 Created - status pending
    U->>API: POST /auth/login/
    API-->>U: 401 awaiting admin approval
    A->>API: POST /admin/users/ID/approve/
    API->>C: send_approval_email
    C-->>U: approval email
    U->>API: POST /auth/login/
    API-->>U: access and refresh tokens
```

### Architecture
```mermaid
flowchart LR
    R["React + Vite<br/>Tailwind, Axios"] -->|JWT| D["Django REST API"]
    D --> DB[("SQLite")]
    D --> Q["Celery<br/>approval emails"]
    D --> AL["AirLabs API"]
    D -. fallback .-> OS["OpenSky Network"]
    Q --> M["Gmail SMTP or console"]
```

### Data model
```mermaid
erDiagram
    USER ||--o{ BOOKING : makes
    FLIGHT ||--o{ BOOKING : has
    USER {
        int id
        string username
        string email
        string approval_status "pending, approved, rejected"
        bool is_staff
    }
    FLIGHT {
        int id
        string flight_no
        string airline
        string origin
        string destination
        datetime departure_time
        datetime arrival_time
        decimal price
        int total_seats
        int available_seats
        string status "on_time, delayed, cancelled"
    }
    BOOKING {
        int id
        string booking_reference
        int seats_booked
        decimal total_price
        string payment_status "paid, failed, refunded"
        string status "confirmed, cancelled"
        datetime created_at
    }
```

### Project structure
```
AirBooking/
├── AirBooking/          Django settings, urls, Celery app
├── accounts/            custom User, auth views, approval workflow, email task
├── flights/             Flight + Booking models, booking logic, live status,
│   │                    admin endpoints, seed_data command
│   └── management/commands/seed_data.py
├── frontend/
│   └── src/
│       ├── api/         Axios instance with token refresh
│       ├── context/     AuthContext
│       ├── components/  Navbar, FlightCard, StatusBadge, LiveTracker, ProtectedRoute
│       └── pages/       Login, Register, Search, FlightDetail, MyTrips, admin/*
├── APIDOC.http          every endpoint as a ready request (VS Code REST Client)
├── requirements.txt
└── .env.example
```

## 🔧 Configuration

Copy `.env.example` to `.env` in the project root.

| Variable | Required | Purpose |
|---|---|---|
| `SECRET_KEY` | yes | Django secret key (any long random string) |
| `DEBUG` | yes | `True` for local development |
| `AIRLABS_API_KEY` | no | Enables AirLabs live status. Without it, OpenSky is used. |
| `SMTP_USER`, `SMTP_PASSWORD` | no | Gmail address and **app password** for real emails. Without them, emails print in the `runserver` terminal. |
| `CELERY_EAGER` | no | `True` (default) runs tasks inline, so no Redis is needed. |

Optional frontend setting: `frontend/.env` with `VITE_API_URL=http://host:8000/api`.

**Running a real Celery worker** (optional): set `CELERY_EAGER=False`, start Redis, then
`celery -A AirBooking worker -l info --pool=solo` (`--pool=solo` is needed on Windows).

## 📡 API documentation

Base URL `http://127.0.0.1:8000/api`. Protected endpoints need `Authorization: Bearer <access_token>`. Every request below is ready to send from [`APIDOC.http`](APIDOC.http).

### Authentication
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register/` | Create an account (status `pending`) |
| POST | `/auth/login/` | Returns `access`, `refresh`, `username`, `role`, `approval_status`. Pending or rejected users get 401 with a message. |
| POST | `/auth/token/refresh/` | New access **and** refresh token (rotation). Blocked for non-approved users. |
| POST | `/auth/logout/` | Blacklists the given refresh token |

<details>
<summary>Example request and response</summary>

```http
POST /api/auth/register/
{ "username": "alice", "email": "alice@example.com",
  "password": "StrongPass@123", "password2": "StrongPass@123" }
```
```http
POST /api/auth/login/       (before approval)
401  { "detail": "Your account is awaiting admin approval." }
```
</details>

### Flights
| Method | Endpoint | Description |
|---|---|---|
| GET | `/flights/search/` | Upcoming flights. Params: `origin`, `destination`, `date` (YYYY-MM-DD), `available=true` |
| GET | `/flights/{id}/` | Flight details |
| GET | `/flights/{id}/live/` | Live status: position, altitude, speed. Returns `{"available": false, "reason": "..."}` when not airborne. |

Example: `GET /flights/search/?origin=COK&destination=DEL&available=true`

### Bookings
| Method | Endpoint | Description |
|---|---|---|
| POST | `/bookings/` | Body `{ "flight_id": 1, "seats": 2 }` (1 to 9 seats). Failed payment returns 402 and reserves nothing. |
| GET | `/bookings/` | Your bookings |
| GET | `/bookings/{id}/` | One of your bookings (404 for someone else's) |
| POST | `/bookings/{id}/cancel/` | Cancel: seats restored, payment `refunded`. Not allowed after departure. |

### Admin (staff only)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/users/pending/` | Users awaiting approval |
| POST | `/admin/users/{id}/approve/` | Approve and send the email |
| POST | `/admin/users/{id}/reject/` | Reject |
| GET, POST | `/admin/flights/` | List all flights / create one (future departure only) |
| GET, PUT, DELETE | `/admin/flights/{id}/` | View, update, delete (409 if bookings exist) |
| PUT | `/admin/flights/{id}/status/` | `{ "status": "on_time" \| "delayed" \| "cancelled" }` |
| GET | `/admin/stats/` | Totals, revenue, bookings per flight, users by status |

<details>
<summary>Create flight example</summary>

```json
{ "flight_no": "AI900", "airline": "Air India", "origin": "COK", "destination": "MAA",
  "departure_time": "2027-06-01T08:00:00Z", "arrival_time": "2027-06-01T09:15:00Z",
  "price": "3500.00", "total_seats": 120 }
```
</details>

Errors follow DRF conventions: field errors as `{"field": ["message"]}`, others as `{"detail": "..."}` or `{"error": "..."}`.

## 📡 Real-time flight status

- **Admin status changes** show up on flight pages (every 15 s) and My Trips (every 20 s) without a reload.
- **Live tracking** asks [AirLabs](https://airlabs.co) first (lookup by flight number). If it has nothing, it falls back to the [OpenSky Network](https://opensky-network.org), which covers aircraft over India for IndiGo, Air India, Vistara, SpiceJet, Air India Express and Akasa. Results are cached for 1 to 2 minutes.
- The `seed_data` flights have made-up schedules, so they normally show "not in the air". For a live demo, add a flight as admin using the number of a flight that is airborne right now.

## 🔒 Security notes

- Passwords validated with Django's password validators; tokens are short-lived (30 min access, 7 day refresh, rotated and blacklisted).
- Secrets live in `.env` (git-ignored). The repository contains no keys or tokens.
- Booking price, seat counts and ownership are enforced on the server. The frontend only displays them.
- Users can only see their own bookings (404 otherwise).

## 🛠️ Troubleshooting

| Problem | Fix |
|---|---|
| "Could not reach server" on login | Start `runserver`, and open the app at `http://localhost:5173` (CORS allows exactly this origin). |
| `ModuleNotFoundError` after pulling | `pip install -r requirements.txt` inside the activated venv |
| Approval email not received | Without `SMTP_USER`/`SMTP_PASSWORD` it prints in the `runserver` terminal. For Gmail use an **app password**. |
| Live tracking says "not in the air" | Expected for seeded flights. Use a real airborne flight number. |
| Styles missing in the frontend | Restart `npm run dev` |
| Login says "awaiting admin approval" | Approve the user as admin, or use the demo accounts |

## 🚧 Limitations and next steps

- Updates use polling, not WebSockets, which keeps the setup simple.
- Payment is simulated; no real gateway is connected.
- SQLite is used for easy setup. The seat-locking code is designed for PostgreSQL in production.
- Times are stored in UTC and shown in IST (`Asia/Kolkata`).
- Ideas: password reset by email, pagination, WebSocket updates, PDF tickets, automated test suite.

---
Built by **Jisna P M** · [GitHub](https://github.com/jisnapm)
