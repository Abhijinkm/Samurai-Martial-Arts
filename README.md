# Samurai Martial Arts Academy – Management System (Abu Dhabi, UAE)

A full-stack MERN (MongoDB, Express.js, React.js, Node.js) academy management portal built for **Samurai Martial Arts Academy, Abu Dhabi, UAE**, featuring a black, dark grey, and gold Samurai UI.

---

## Project Structure

```text
├── backend/
│   ├── config/
│   │   ├── constants.js        # Martial arts styles, batches, fee packages
│   │   └── db.js               # MongoDB connection setup
│   ├── controllers/            # MVC controllers (Auth, Students, Attendance, Fees, Dashboard, Reports)
│   ├── middleware/             # JWT protect, Multer photo upload, validation, error handler
│   ├── models/                 # Mongoose schemas (Admin, Student, Attendance, Payment, Counter)
│   ├── routes/                 # Express REST API routes
│   ├── tests/                  # Integration tests (node:test + supertest + mongodb-memory-server)
│   ├── uploads/students/       # Uploaded student profile photos
│   ├── utils/                  # ID/Receipt generators, date helpers, seedAdmin.js
│   ├── .env.example            # Sample backend environment configuration
│   ├── app.js                  # Express application setup
│   └── server.js               # Server entry point
│
└── frontend/
    ├── src/
    │   ├── api/                # Axios client with JWT interceptors
    │   ├── components/         # Layout, SamuraiEmblem, Modals (Receipt, CollectPayment, EditStudent, Confirm)
    │   ├── context/            # AuthContext
    │   ├── pages/              # Login, Dashboard, Admission, Students, StudentProfile, Attendance, Fees, Reports
    │   └── utils/              # AED formatters, PDF (jsPDF) & Excel (SheetJS) report exporters
    ├── .env.example            # Sample frontend environment configuration
    ├── tailwind.config.js      # Custom black/obsidian & gold theme
    └── vite.config.js          # Vite config with /api and /uploads proxy
```

---

## Features

1. **Admin Authentication (JWT + bcryptjs)**
   - Secure password hashing with 12 salt rounds.
   - Protected REST API endpoints and JWT-authenticated React routes.
   - Change Password modal in the admin sidebar.

2. **Admin Dashboard (Real-Time MongoDB Aggregations)**
   - Total Students, Active Students, Today's Present & Absent counts.
   - Monthly Fee Collection (AED) and Pending Fees (count + total AED).
   - 6-Month Revenue Trend chart, Active Martial Arts Style breakdown, Recent Payments, and Recent Admissions.

3. **Student Admission & Management**
   - Auto-generated atomic Student IDs (`SMAA-YYYY-XXXX`).
   - Profile photo upload (`multipart/form-data` via Multer).
   - Full search & filter by name, ID, phone, batch, style, package type, and status.
   - Edit student details, delete with confirmation modal, and view full individual profiles with attendance & payment history.

4. **Attendance Management**
   - Daily attendance roster with date selector, batch filter, and search.
   - Single-click Present/Absent marking and bulk attendance saving.
   - Compound database unique index (`student + dateKey`) preventing duplicate entries on the same date.
   - Monthly attendance history with attendance percentage and day-by-day status badges.

5. **Dual Fee Collection System**
   - **Method 1: Monthly Package** — monthly subscription, payment date, auto-calculated next due date, Paid/Pending/Expired status, and automatic expiry tracking.
   - **Method 2: Attendance Count Package** — automatically counts unbilled Present classes, applies price per class, calculates total payable AED, marks classes as billed upon payment, and records full payment history.
   - **Official Payment Receipts** — printable and downloadable PDF receipts (`RCP-YYYY-XXXX`).

6. **Reports & Export (PDF & Excel)**
   - Daily Attendance Report, Monthly Attendance Report, Monthly Fee Collection Report, and Pending Payment Report.
   - One-click export to **PDF** (`jspdf` + `jspdf-autotable`) and **Excel** (`.xlsx` via `xlsx`).

---

## Installation & Local Setup

### Prerequisites
- **Node.js** v18+ (tested on v24)
- **MongoDB** (Local Community Server or MongoDB Atlas cluster)

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your MongoDB URI and a strong `JWT_SECRET`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/samurai_academy
JWT_SECRET=replace_with_a_strong_random_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

ADMIN_NAME=Sensei Admin
ADMIN_EMAIL=admin@samuraiacademy.ae
ADMIN_PASSWORD=Samurai@2026
```

Seed the initial admin account (also auto-checked on server boot if zero admins exist):

```bash
npm run seed
```

Start the backend API server:

```bash
npm run dev
```

The API will run at `http://localhost:5000`.

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser and sign in with the admin credentials configured in `backend/.env`.

---

## Running Backend API Tests

The backend includes an end-to-end integration test suite (`node:test` + `supertest` + `mongodb-memory-server`) covering auth, admissions, duplicate attendance prevention, Monthly & Attendance Count billing, expiry tracking, dashboard stats, and reports:

```bash
cd backend
npm test
```

---

## Production Deployment

### Backend (Render / Railway / VPS with PM2)
1. Set environment variables in your host:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `MONGO_URI=<your-mongodb-atlas-uri>`
   - `JWT_SECRET=<strong-64-char-secret>`
   - `CLIENT_URL=https://your-frontend-domain.com`
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
2. Run `npm install --omit=dev` and start with `npm start` (or `pm2 start server.js --name samurai-api`).
3. Ensure `backend/uploads/` is on persistent storage (or mount a persistent disk/volume) so uploaded student profile photos persist across restarts.

### Frontend (Vercel / Netlify / Nginx)
1. Set environment variables:
   - `VITE_API_URL=https://your-api-domain.com/api`
   - `VITE_ASSET_URL=https://your-api-domain.com`
2. Build the static bundle:
   ```bash
   cd frontend
   npm run build
   ```
3. Deploy the generated `frontend/dist/` folder and configure SPA fallback routing (`/* -> /index.html`).
