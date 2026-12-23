# 🌾 KrishiGo — Smart Agricultural Equipment Sharing Marketplace

KrishiGo is an on-demand, three-sided sharing marketplace (**Farmers**, **Equipment Owners**, and **Platform Admins**) built with the MERN stack. Think of it as **"Ola for Tractors"** — designed specifically for Tier 2, Tier 3, and rural regions of Maharashtra, enabling smallholder farmers to rent nearby verified machinery while helping equipment owners monetize idle assets.

---

## 🛠️ Tech Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router v7, Zustand (persisted auth store), Tailwind CSS, Framer Motion, Axios, React Icons |
| **Backend** | Node.js 22 (ESM), Express 5, MongoDB & Mongoose 9, JWT (HTTP-only cookies + Bearer), bcryptjs, Multer, node-cron |
| **Security** | Helmet, CORS, Express Rate Limit, AES-256-GCM encryption (`crypto`), HMAC-SHA256 timing-safe webhook verification |
| **Cloud & Payments** | Razorpay (Checkout Orders + Webhooks), Cloudinary (public media + authenticated private KYC storage) |
| **Testing & CI** | Node.js built-in test runner (`node:test`), ESLint 10, GitHub Actions CI (`.github/workflows/ci.yml`) |

---

## 💡 Engineering Highlights (What I Built)

* **Concurrency-Safe Booking Engine**: Prevents double-booking the same equipment on the same date at the database level using a MongoDB **unique partial index** on `{ equipment: 1, serviceDate: 1 }` filtered to active statuses (`pending`, `confirmed`, `in_progress`).
* **Geospatial Discovery (`2dsphere`)**: Implements MongoDB `$nearSphere` radius queries combined with Haversine distance calculation and multi-criteria sorting (distance → rating → price).
* **Secure Payment & Webhook Pipeline**: Separates `express.raw` for `/api/payments/webhook` before `express.json`, verifies Razorpay checkout & webhook HMAC-SHA256 signatures using `crypto.timingSafeEqual`, and cross-verifies payment capture/amount directly with Razorpay's API.
* **PII & KYC Security**:
  * Encrypts owner bank account numbers at rest using **AES-256-GCM** (`BANK_ENCRYPTION_KEY`).
  * Uploads Aadhaar and PAN documents to Cloudinary as **authenticated** assets and serves time-limited signed URLs to admins.
  * Masks farmer/owner phone numbers until a booking is confirmed and any required advance payment is collected.
* **Idempotent Weekly Payouts & Automation**: Tracks `payout` references on `Booking` records so weekly payout generation never double-pays a booking, alongside `node-cron` jobs that auto-expire unresponded bookings after 6 hours and reset monthly cancellation counters.
* **Risk-Based Commitment & Trust System**: Dynamically triggers advance payments (₹200–₹500), tiered platform commissions (10% / 15%), time-windowed cancellation penalties, peer ratings, and an admin dispute-resolution workflow.

---

## 🚀 Key Product Flows

* **Farmer**: Geospatial equipment search & category filters, local land-unit conversion (`acres`, `bigha`, `hectare`), instant booking with dynamic price & fee breakdown, Razorpay advance/final payments or cash, live booking timeline, ratings, and dispute filing.
* **Equipment Owner**: Multi-step equipment onboarding with dynamic spec fields, KYC verification tracker (Aadhaar, PAN, bank account), listing edit/activate/deactivate controls, booking request accept/reject/complete/cash-confirmation, and weekly payout statements.
* **Admin**: Platform KPI & GMV dashboard, KYC verification queue (signed document inspection), full registered & active equipment management (approve/reject/suspend/activate), user suspension/reactivation, dispute ruling resolution, and weekly owner payout generation & settlement.
* **Bilingual UX**: English and Marathi (मराठी) support tailored for rural adoption.

---

## 🏗️ Architecture & Booking State Machine

```mermaid
flowchart LR
  Client["React + Vite + Zustand SPA"] -->|REST + JWT / Cookie| API["Express 5 API Server"]
  API --> Auth["Auth & Role Guard (Farmer / Owner / Admin)"]
  API --> Geo["MongoDB 2dsphere ($nearSphere)"]
  API --> Pay["Razorpay Orders + HMAC Webhooks"]
  API --> KYC["AES-256-GCM Bank Encryption + Cloudinary Authenticated KYC"]
  API --> Cron["node-cron (Booking Expiry & Monthly Reset)"]
```

```mermaid
stateDiagram-v2
  [*] --> pending: Farmer creates booking
  pending --> confirmed: Owner accepts (within 6h)
  pending --> expired: Cron expires (>6h)
  pending --> cancelled_owner: Owner rejects
  pending --> cancelled_farmer: Farmer cancels
  confirmed --> in_progress: Owner marks service done
  confirmed --> cancelled_farmer: Farmer cancels (tiered penalty)
  confirmed --> cancelled_owner: Owner cancels (penalty)
  in_progress --> completed: Cash confirmed / Razorpay verified
  confirmed --> disputed: Dispute filed
  in_progress --> disputed: Dispute filed
  completed --> disputed: Dispute filed
  disputed --> completed: Admin resolves dispute
```

---

## 🔌 REST API Overview

| Module | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **Auth** | `/api/auth` | `POST /send-otp`, `POST /verify-otp`, `POST /admin-login`, `POST /complete-profile`, `GET /me`, `POST /logout` |
| **KYC** | `/api/kyc` | `POST /submit` (multipart Aadhaar/PAN), `GET /status` |
| **Equipment** | `/api/equipment` | `GET /` (geospatial search), `GET /:id`, `POST /`, `GET /owner/mine`, `PUT /:id`, `DELETE /:id` |
| **Bookings** | `/api/bookings` | `POST /`, `GET /farmer/mine`, `GET /owner/mine`, `GET /:id`, `PUT /:id/accept`, `PUT /:id/reject`, `PUT /:id/cancel`, `PUT /:id/complete`, `PUT /:id/payment`, `PUT /:id/rate`, `POST /:id/dispute` |
| **Payments** | `/api/payments` | `POST /create-order`, `POST /verify`, `POST /webhook`, `GET /booking/:bookingId`, `GET /owner/payouts` |
| **Admin** | `/api/admin` | `GET /dashboard`, `GET /analytics`, `GET /users`, `PUT /users/:id/suspend`, `PUT /users/:id/activate`, `GET /kyc`, `PUT /kyc/:userId`, `GET /equipment`, `GET /equipment/queue`, `PUT /equipment/:id`, `GET /disputes`, `PUT /disputes/:id/resolve`, `GET /payouts`, `POST /payouts/generate`, `PUT /payouts/:id` |

---

## 📁 Repository Structure

```
KrishiGo/
├── .github/workflows/ci.yml   # Automated CI: backend tests + frontend lint & build
├── Backend/                   # Node.js + Express 5 API Server
│   ├── src/
│   │   ├── config/            # DB connection, Cloudinary, Multer, Razorpay, admin seed
│   │   ├── controllers/       # Business logic handlers (auth, kyc, equipment, booking, payment, admin)
│   │   ├── middlewares/       # JWT protect & role restriction middleware
│   │   ├── models/            # Mongoose schemas (User, Equipment, Booking, Otp, Payout, Dispute)
│   │   ├── routes/            # REST API route definitions
│   │   └── utils/             # Commission, penalties, units, AES-256-GCM crypto, cron, OTP/SMS
│   ├── tests/                 # Node.js unit tests (booking rules, crypto, OTP, units)
│   └── index.js               # Server entry point
│
├── Frontend/                  # React + Vite Single Page Application
│   ├── src/
│   │   ├── components/        # Responsive layouts (Sidebar, BottomNav, Role layouts) & UI primitives
│   │   ├── i18n/              # English and Marathi translation dictionaries
│   │   ├── pages/             # Landing, Public Explore, Auth, Farmer, Owner, and Admin views
│   │   ├── services/          # Axios API client with auth interceptors
│   │   ├── store/             # Zustand persistent global auth store
│   │   └── utils/             # Currency/date/unit formatters & role navigation config
│   ├── index.html             # Client HTML + Razorpay Checkout script
│   └── tailwind.config.js     # Custom colors and font themes (Outfit, Playfair Display)
│
└── Docs/                      # Product Requirements & Policy frameworks
```

---

## 🧪 Live Demo Mode (Public Portfolio Access)

When deployed for recruiters/public visitors without a paid SMS gateway (`DEMO_MODE=true` on Backend, `VITE_DEMO_MODE=true` on Frontend):
* **Farmer / Owner Login**: Enter any valid 10-digit Indian mobile number (`6–9xxxxxxxxx`) and use the demo OTP `123456` (created and validated in MongoDB with rate-limiting and attempt caps).
* **Admin Login** (`/admin-login`): Sign in using your configured `ADMIN_EMAIL` (default demo: `admin@krishigo.in`) and password.

---

## ⚙️ Local Setup & Verification

### Prerequisites
* [Node.js](https://nodejs.org/) (v20+ / v22 recommended)
* [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) or a running local MongoDB instance

### 1. Backend Setup
```bash
cd Backend
npm install
```
Create `Backend/.env`:
```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
DEMO_MODE=true
ADMIN_EMAIL=admin@krishigo.in
ADMIN_PHONE=9999999999
ADMIN_PASSWORD_HASH=your_bcrypt_hash
BANK_ENCRYPTION_KEY=64_char_hex_encryption_key
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
CLIENT_URL=http://localhost:5173
```
Seed the admin user and run the server:
```bash
npm run seed
npm run dev
```

### 2. Frontend Setup
```bash
cd Frontend
npm install
```
Create `Frontend/.env`:
```env
VITE_API_BASE_URL=http://localhost:5000
VITE_DEMO_MODE=true
```
Start the client:
```bash
npm run dev
```

### 3. Tests, Linting & Build
```bash
# Backend unit tests
cd Backend && npm test

# Frontend lint & production build
cd Frontend && npm run lint && npm run build
```

---

## 📈 Startup Business Policies (MVP)

### Commission Structure
* Bookings under ₹5,000 → **10% platform fee**
* Bookings ₹5,000 and above → **15% platform fee** *(deducted from the Owner's weekly payout statement)*

### Farmer Cancellation Penalties
* **> 24 hours prior**: Free cancellation, full refund of advance.
* **12–24 hours prior**: **25% booking value** penalty.
* **6–12 hours prior**: **50% booking value** penalty + **0.2 rating drop**.
* **< 6 hours prior**: **75% booking value** penalty + **0.5 rating drop**.

### Owner Cancellation Penalties
* **> 24 hours prior**: Free cancellation.
* **6–24 hours prior**: **₹500 penalty** + **0.3 rating drop**.
* **< 6 hours prior**: **₹1,000 penalty** + **0.5 rating drop**.

---

## 🛡️ License

This project is licensed under the ISC License.
