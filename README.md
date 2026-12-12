# 🏛️ JanSamadhan — Smart Civic Governance & Issue Resolution Platform

> **Turning Civic Problems Into Real Solutions.**
>
> A full-stack, three-tier civic issue reporting, SLA tracking, and geo-verified resolution platform built for Indore's municipal workflows.

## 📖 Overview

**JanSamadhan** bridges the accountability gap between citizens, municipal department officers, and central city administrators. Unlike conventional complaint portals where reports disappear into black boxes or resolutions rely on unverified gallery uploads, JanSamadhan enforces **live in-app camera capture**, **strict GPS proximity verification**, **cryptographic audit trails**, and **citizen-validated closure**.

### 🎥 Video Walkthrough

Watch the complete end-to-end implementation walkthrough covering all three user roles:

👉 [**JanSamadhan Full-Stack Walkthrough on YouTube**](https://youtu.be/eK1yHxpELUk?si=hWHp7nJwYpzE_wxx)

---

## ✨ Core Features & Anti-Tamper Safeguards

* **📸 Live Camera-Only Evidence (`navigator.mediaDevices`):**
  * Gallery and device file uploads (`<input type="file">`) are strictly disabled for both issue reporting and officer resolution.
  * Citizens and officers must capture live frames directly through the browser camera feed with instant preview and retake controls.

* **📍 Geo-Fenced GPS Proximity Verification:**
  * Every citizen report captures live latitude/longitude coordinates.
  * When a department officer submits a repair verification photo, the system verifies that the officer's current GPS coordinates fall within **100 meters** of the original reported issue site — automatically rejecting off-site submissions.

* **⏳ Department-Specific SLA Tracking & Auto-Escalation:**
  * Each department operates under a defined Service Level Agreement window (e.g., **7 days / 168 hours** for Roads to accommodate hot-mix/cold-mix asphalt scheduling) with real-time countdown pills and escalation flags.

* **✅ Two-Step Citizen Validation Loop:**
  * Officer repair submissions move issues into `Pending_Validation` (**Awaiting Approval**).
  * Issues only transition to `Solved` — awarding resolution points to the department officer — once the reporting citizen validates the before-and-after repair evidence.

* **🔗 Tamper-Evident Cryptographic Audit Trail:**
  * Every lifecycle state transition (report creation, community upvotes, SLA updates, officer repair submission, citizen approval) is recorded in a chronological audit ledger.

* **🗺️ Interactive Citywide Geospatial Map (Leaflet):**
  * Live list and map toggles, cluster/pin markers across Indore, real-time GPS accuracy readouts, and direct quick-resolve modals from map popups.

---

## 👥 Three-Role Architecture (RBAC)

| Role | Example Account | Scope & Key Capabilities |
|---|---|---|
| **Citizen** | `#JS-6730` | • Capture & submit live GPS + camera civic reports • Upvote community issues to boost priority net score • Track personal reports, points, and badges • Validate or reject department repair submissions |
| **Sub-Admin** *(Department Officer)* | `Roads_department(Piyush)` / `Sanitation_department(Rahul)` | • Scoped department dashboard & SLA countdown alerts • Prioritized **Assigned Issues Queue** sorted by community net score • **Department Reports** filtered by `Live`, `In Progress`, and `Solved` • On-site camera + 100 m GPS repair submission |
| **Super Admin** | `Super Admin` | • Platform-wide **Global Analytics**, category charts & city heatmap • **Sub-Admin Management** (create/edit department officers) • **Workload Inspector** to filter issues per officer/department (`Live`, `Awaiting Approval`, `Solved`, `Escalated`) • **Global Issue Feed** & municipal moderation controls |

---

## 🏗️ System Architecture & Workflow

```mermaid
flowchart TD
    A[Citizen Captures Issue via Live Camera + GPS] -->|POST /api/issues| B[(MongoDB Atlas + Audit Trail)]
    B --> C{Auto-Routed by Category}
    C -->|Roads / Sanitation / Water / etc.| D[Sub-Admin Department Queue & SLA Timer]
    D -->|Officer Visits Site| E[Live Camera + 100m GPS Verification]
    E -->|Valid Proximity| F[Status: Pending_Validation / Awaiting Approval]
    E -->|Off-Site > 100m| G[Submission Rejected]
    F --> H{Citizen Reviews Before & After}
    H -->|Approved| I[Status: Solved + Officer Points Awarded]
    H -->|Disputed / SLA Breached| J[Escalated to Super Admin Oversight]
```

---

## 🛠️ Tech Stack

* **Frontend:** React 19, Vite, Tailwind CSS, Lucide Icons, Leaflet / React-Leaflet, Recharts, DiceBear Avatars
* **Backend:** Node.js, Express.js, JWT (JSON Web Tokens), Role-Based Access Control Middleware, Brevo / Nodemailer (email)
* **Database:** MongoDB Atlas, Mongoose ODM
* **AI:** Google Gemini 1.5 Flash (Hindi/Hinglish translation, priority scoring, vision-based repair verification)
* **Deployment:** Vercel (Frontend), Render (Backend API)

---

## 📂 Project Structure

```text
JanSamadhan/
├── backend/
│   ├── config/
│   │   └── db.js                      # Mongoose connection
│   ├── constants/
│   │   └── index.js                   # DEPARTMENTS, USER_ROLES, ISSUE_STATUSES
│   ├── controllers/
│   │   ├── adminController.js         # Global stats, sub-admin CRUD, all-issues feed
│   │   ├── authController.js          # Register, login, Google OAuth, OTP reset
│   │   ├── issueController.js         # CRUD, nearby feed, community stats, delete
│   │   ├── notificationController.js  # Notification fetch & mark-read
│   │   ├── resolutionController.js    # On-site repair submission, vision AI verify
│   │   └── userController.js         # Profile, password, set/reset password
│   ├── middleware/
│   │   ├── authMiddleware.js          # protect, optionalAuth, authorizeRoles
│   │   └── errorHandler.js            # Centralised error response
│   ├── models/
│   │   ├── DepartmentStats.js
│   │   ├── index.js                   # Barrel re-exports
│   │   ├── Issue.js
│   │   ├── Notification.js
│   │   ├── Resolution.js
│   │   └── User.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── issueRoutes.js
│   │   ├── notificationRoutes.js
│   │   └── userRoutes.js
│   ├── utils/
│   │   ├── asyncHandler.js
│   │   ├── cryptoAudit.js             # SHA-256 audit-chain block generator
│   │   ├── generateToken.js
│   │   ├── geo.js                     # Haversine distance, parseCoordinate
│   │   └── sendEmail.js               # Brevo → Resend → Nodemailer fallback
│   ├── workers/
│   │   └── slaEscalation.js           # 15-min SLA breach & escalation worker
│   ├── seedAdmin.js
│   ├── seedSuperAdmin.js
│   ├── .env.example
│   └── server.js                      # Express entry point
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   ├── src/
│   │   ├── assets/
│   │   │   └── hero.png
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   │   └── ProtectedRoute.jsx
│   │   │   ├── issues/
│   │   │   │   └── IssueCard.jsx
│   │   │   ├── layout/
│   │   │   │   ├── Feed.jsx
│   │   │   │   ├── MainLayout.jsx
│   │   │   │   ├── Navbar.jsx
│   │   │   │   └── Sidebar.jsx
│   │   │   ├── maps/
│   │   │   │   └── IssueMap.jsx
│   │   │   ├── AuditLedgerModal.jsx
│   │   │   ├── Loader.jsx
│   │   │   ├── MobileBottomNav.jsx
│   │   │   └── VoiceInput.jsx
│   │   ├── constants/
│   │   │   └── index.js               # DEPARTMENTS list (shared with backend)
│   │   ├── context/
│   │   │   ├── AuthContext.jsx        # JWT session, Google OAuth, updateUser
│   │   │   └── LanguageContext.jsx    # EN / HI i18n strings
│   │   ├── hooks/
│   │   │   └── useVoiceToText.js      # Web Speech API hook
│   │   ├── lib/
│   │   │   ├── api.js                 # Axios instance + VITE_API_URL normalisation
│   │   │   └── issues.js              # toLatLng, withUserVote helpers
│   │   ├── pages/
│   │   │   ├── Auth/
│   │   │   │   ├── Login.jsx
│   │   │   │   └── ResetPassword.jsx
│   │   │   ├── Authority/
│   │   │   │   ├── ResolveIssue.jsx         # Standalone repair page (live camera)
│   │   │   │   ├── SubAdminDashboard.jsx    # Department queue & SLA table
│   │   │   │   └── SuperAdminDashboard.jsx  # Analytics, sub-admin mgmt, workload
│   │   │   ├── Citizen/
│   │   │   │   ├── CitizenAnalyticsDashboard.jsx
│   │   │   │   ├── Dashboard.jsx            # Global feed + All Posts / Nearby toggle
│   │   │   │   └── ReportIssue.jsx          # Live camera + GPS report form
│   │   │   ├── Profile/
│   │   │   │   └── UserProfile.jsx
│   │   │   ├── IssueDetail.jsx
│   │   │   ├── MyReports.jsx
│   │   │   ├── Notifications.jsx
│   │   │   ├── Rewards.jsx
│   │   │   └── Settings.jsx
│   │   ├── utils/
│   │   │   ├── avatars.js             # DiceBear preset data-URIs for avatar picker
│   │   │   └── formatDate.js
│   │   ├── App.jsx                    # React Router + role-protected routes
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── vercel.json                    # SPA catch-all rewrite
│   └── package.json
└── Readme.md
```

---

## 🚀 Local Setup & Installation

### Prerequisites

* **Node.js** `v18+`
* **MongoDB** (local instance or MongoDB Atlas URI)
* **Git**

### 1. Clone the Repository

```bash
git clone https://github.com/himankjadhav808-dot/JanSamadhan.git
cd JanSamadhan
```

### 2. Configure & Run the Backend

```bash
cd backend
npm install
```

Create a `.env` file inside `backend/` (see `.env.example` for all options):

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d
GOOGLE_CLIENT_ID=your_google_client_id
FRONTEND_URL=http://localhost:5173
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=you@yourdomain.com
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend server:

```bash
npm run dev
```

### 3. Configure & Run the Frontend

Open a new terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside `frontend/`:

```env
VITE_API_URL=http://localhost:5000/api
VITE_GOOGLE_CLIENT_ID=your_google_client_id
```

Start the Vite development server:

```bash
npm run dev
```

Open **`http://localhost:5173`** in your browser *(grant Camera and Location permissions when prompted)*.

---

## 🔌 Key API Endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new Citizen account |
| `POST` | `/api/auth/login` | Public | Authenticate with email/publicId + password |
| `POST` | `/api/auth/google` | Public | Google OAuth sign-in / sign-up |
| `POST` | `/api/auth/forgot-password-otp` | Public | Send OTP for password reset |
| `GET`  | `/api/issues/nearby` | Public | Global feed (all issues, newest first); `nearbyOnly=true` for geo-slice |
| `GET`  | `/api/issues/community-stats` | Public | DB-level totals (Total, Resolved, In Progress, Pending) |
| `POST` | `/api/issues` | Citizen | Submit a new issue with live camera image & GPS coordinates |
| `DELETE` | `/api/issues/:id` | Reporter / Super Admin | Delete an issue |
| `POST` | `/api/issues/:id/resolve` | Sub-Admin / Super Admin | Submit on-site repair photo with 100 m GPS check |
| `PUT`  | `/api/issues/:id/validate` | Citizen (reporter only) | Approve or reject submitted department repair |
| `GET`  | `/api/admin/stats` | Super Admin | Platform-wide metrics, category stats & heatmap data |
| `GET`  | `/api/admin/subadmins` | Super Admin | List all department sub-admins |
| `POST` | `/api/admin/subadmins` | Super Admin | Create a new department Sub-Admin account |
| `GET`  | `/api/admin/issues/all` | Super Admin | All issues with no geo filter |

---

## 👨‍💻 Author

**Himank Jadhav**

* GitHub: [@himankjadhav808-dot](https://github.com/himankjadhav808-dot)
* Live Application: [jan-samadhan-nu.vercel.app](https://jan-samadhan-nu.vercel.app)
* Project Demo: [YouTube Walkthrough](https://youtu.be/eK1yHxpELUk?si=hWHp7nJwYpzE_wxx)

---

## 📄 License

This project is developed for academic and civic-tech demonstration purposes. Feel free to explore, fork, and reference with attribution.
