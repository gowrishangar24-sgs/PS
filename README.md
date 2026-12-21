# Planet Salvage — MERN Salvage Vehicle Auction Platform

React (Vite, `.jsx`) + Bootstrap 5 frontend · Node/Express + MongoDB Atlas (Mongoose) backend · JWT auth · Nodemailer (Gmail SMTP) · node-cron jobs.

```
planet-salvage-mern/
├── backend/    Express API  (server.js, seed.js, src/{config,models,controllers,routes,middleware,services,jobs,utils})
└── frontend/   React app    (src/{main.jsx,App.jsx,styles,services,context,components,pages})
```

## 1. Prerequisites
Node.js 18+ and a free MongoDB Atlas cluster.

## 2. MongoDB Atlas
1. Create a cluster → **Database Access**: add a user with read/write rights.
2. **Network Access**: add your IP (or `0.0.0.0/0` for testing).
3. **Connect → Drivers**: copy the `mongodb+srv://…` string and put the database name in it, e.g. `…mongodb.net/planet-salvage?retryWrites=true&w=majority`.

## 3. Gmail App Password (for OTP + admin alert emails)
1. Turn on 2-Step Verification for the Gmail account you want to send from.
2. Go to <https://myaccount.google.com/apppasswords>, create an app password named "Planet Salvage".
3. Put the Gmail address in `MAIL_USER` and the 16-character password in `MAIL_PASS` (spaces are ignored).

> Without `MAIL_USER` / `MAIL_PASS` the API still runs: emails are printed to the console and saved in `EmailLog` as `pending_smtp`, and OTP codes are shown in the server console **and** on the verify screen (dev mode only).

## 4. Backend
```bash
cd backend
cp .env.example .env        # fill in MONGODB_URI, JWT_SECRET, MAIL_USER, MAIL_PASS, admin emails/passwords
npm install
npm run seed                # creates admins, demo customer, site config, 8 vehicles
npm run dev                 # or: npm start   → http://localhost:5000
```

## 5. Frontend
```bash
cd frontend
cp .env.example .env        # leave empty for local dev (Vite proxies /api and /uploads to :5000)
npm install
npm run dev                 # → http://localhost:5173
```

## 6. Logins (defaults from `.env.example`)
| Who | URL | Email | Password |
|---|---|---|---|
| Admin 1 (post & manage vehicle ads) | `/login` → `/admin-1/dashboard` | `admin1@planetsalvages.com` | `Admin1@12345` |
| Admin 2 (live ops, bids, customers, inquiries, bank/site config, email logs) | `/login` → `/admin-2/dashboard` | `admin2@planetsalvages.com` | `Admin2@12345` |
| Demo customer | `/login` | `demo@planetsalvages.com` | `Demo@12345` |

Set `ADMIN1_EMAIL` / `ADMIN2_EMAIL` to real inboxes: **login alerts, every bid alert and settlement emails go to both**. Admin credentials are re-synced from `.env` each time the server starts.

## 7. Testing the 3-bid atomic flow
1. Sign in as the demo customer, open any live vehicle (`/vehicles/:id`).
2. Place a bid at or above the minimum. The panel shows **Attempts used 1 / 3**, and both admins get `[Planet Salvage] Bid #1/3 — … — ₹…` (Attempt 1 of 3).
3. Use a second customer (register a new account) to outbid, then bid again as the demo user. Bids 2 and 3 email as "Attempt 2 of 3" and **FINAL BID (3 of 3)**.
4. A 4th attempt is rejected with `403 Maximum of 3 bid increases reached for this vehicle.` and the button is disabled.
5. **Race test:** fire the same bid twice at once, e.g. two simultaneous `curl -X POST /api/vehicles/<id>/bids -d '{"amount":…}'` calls. Only one wins; the loser gets `409` and its attempt slot is refunded (attempts used stays correct).
6. Inspect results in Admin 2 → **Bid tracking** (accepted bids + per-customer counter) and **Email logs** (`sent` / `pending_smtp` / `failed`).

## 8. Auction automation (node-cron)
* Every minute: live vehicles past `auctionEndsAt` are settled → `sold` (reserve + quorum met), `unsold` (below reserve / quorum not met, holds rolled back) or `expired` (no bids). Winner + both admins are emailed on a sale.
* Every 10 minutes: expired OTPs are deleted (plus a MongoDB TTL index).

## 9. Images
Drop optional artwork in `frontend/public/images/` — `hero-cars.jpg` overrides the bundled `hero-cars.svg`. Vehicle photos can be uploaded in the admin form (stored in `backend/uploads`) or pasted as URLs; vehicles without a photo show an SVG placeholder.

## 10. Production notes
Set `NODE_ENV=production`, a long random `JWT_SECRET`, `FRONTEND_URL` to your site origin, and in the frontend `.env` set `VITE_API_URL` (e.g. `https://api.example.com/api`) and `VITE_FILE_BASE` (e.g. `https://api.example.com`). Build with `npm run build` in `frontend/`.
