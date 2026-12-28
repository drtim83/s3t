# S3T — Solutioning, Sizing and Scoping Tool

[![Live App](https://img.shields.io/badge/Live%20App-s3t--platform.netlify.app-blue?style=flat-square)](https://s3t-platform.netlify.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

**S3T** is a modern, enterprise-grade cloud platform designed for solution architects, presales engineers, and delivery teams to collaboratively size, scope, estimate, and generate Statements of Work (SOW) and cost models with high precision.

---

## 🌐 Live Application

- **Production URL:** [https://s3t-platform.netlify.app](https://s3t-platform.netlify.app)
- **Repository:** [https://github.com/drtim83/s3t](https://github.com/drtim83/s3t)

---

## 🧪 Quick Demo Access

### Option A — Interactive Demo Sandbox (Web & Mobile, no backend required)

Sign in without any Firebase configuration or production data access:

- **Accepted credentials** (case-insensitive): `demo` / `demo`, `Demo` / `demo`, or `demo@s3t-demo.com` / `demo`
- **One-click launch:** Click **Enter Demo Account (1-Click)** on `/auth/login` (web) or **Try Demo Sandbox (Demo / demo)** on the mobile login screen.
- **Isolation & controls:** Runs entirely in browser `localStorage` with zero Cloud Firestore reads or writes. Use **Reset Demo Data** and **Exit Demo** in the top banner anytime.

**Pre-loaded sample data (160 hrs/PM = 20 man-days/PM):**
- **5 simulation projects + 1 template:**
  - *Enterprise Data Migration Delivery (3-Year Program)* (`active`, Fixed Price, 36 mo, **4,474 MD / 223.7 PM**, public share link `/share/demo-data-migration-3yr`)
  - *Enterprise ML Platform & Predictive Suite (12 Months)* (`active`, T&M, 12 mo, **818 MD / 40.9 PM**)
  - *Generative AI Enterprise Pilot (3 Months)* (`active`, Fixed Price, 3 mo, **200 MD / 10.0 PM**)
  - *Enterprise Data Governance & AI Compliance Program (18 Months)* (`draft`, Fixed Price, 18 mo, **1,294 MD / 64.7 PM** — Recommended #1)
  - *Agentic AI Operations & Workflow Automation Rollout (9 Months)* (`on_hold`, Capped T&M, 9 mo, **636 MD / 31.8 PM** — Recommended #2)
  - *Enterprise AI & Data Delivery Blueprint (Template)* (`is_template: true`)
- **5 Simulator presets + Man-Days & Day Rate KPIs:** *Baseline Plan*, *Competitive Bid*, *Fixed-Price Risk Shield*, *Scope Creep (+20% Overrun)*, and *Offshore Blended Factory*, plus effort-overrun/cost-shift sliders and a Fixed Price / T&M toggle.
- **3 AI SOW Parser quick-load presets:** *Digital Banking*, *Cloud Modernization*, and *AI Data Lakehouse*.

### Option B — Firebase Auth Test Accounts (Real Firebase backend, optional)

To test against a real Firebase project instead of the local sandbox, provision these accounts via [`scripts/seed-firebase-demo-users.mjs`](scripts/seed-firebase-demo-users.mjs) (see [Section 5](#5-netlify-deployment--seeding-firebase-demo-accounts)):

| Role | Email |
| :--- | :--- |
| Admin | `admin@s3t-demo.com` |
| Pre Sales Solution Architect | `user@s3t-demo.com` |
| Approver | `approver@s3t-demo.com` |
| Auditor | `auditor@s3t-demo.com` |
| Demo User | `demo@s3t-demo.com` |

- **Default password:** `Test1234!` (override via `DEMO_PASSWORD`, minimum 8 characters).
- **Important distinction:** `demo` / `demo` always enters the local **Demo Sandbox** (Firebase Auth requires passwords of at least 6 characters). Signing in with `demo@s3t-demo.com` + `Test1234!` (or any other `@s3t-demo.com` account above) authenticates against Firebase Auth once provisioned.
- **Security note:** Deploy the hardened `firestore.rules` (`firebase deploy --only firestore:rules`) before exposing shared Firebase accounts publicly.

---

## 🚀 Key Features

- **Project Scoping & WBS Editor:** Hierarchical Work Breakdown Structure (WBS) with task estimation, dependencies, roles, automated cost rollups, and live WBS ↔ Effort reconciliation.
- **Effort & Resource Planning:** Multi-resource rate card modeling, blended day rates, offshore/onshore ratios, and contingency buffers.
- **Procurement & Third-Party Costs:** Software licensing, cloud infrastructure, hardware, and subcontractor cost modeling with `.xlsx`/`.csv` BoQ import and multi-currency forex conversions.
- **Milestones, Cashflow & RAID EMV:** Model billing milestones against monthly cost burn (working-capital deficit & break-even) and quantify risk EMV (`P × Impact`) to justify risk reserve %.
- **RFP Document Vault & AI RFP/Response Parser:** Upload client RFPs, RFP Responses, SOWs, BoQs, and Addenda (PDF/DOCX/XLSX/CSV/TXT) with auto text extraction and AI parsing into WBS, RAID, Milestones, and RFP Requirement Coverage Checks.
- **Malaysian RFP Compliance Matrix (`/compliance`):** Zero-token deterministic import of bilingual BM/EN Word & Excel *Jadual Pematuhan* tables (incl. merged 2-row headers), Mandatory (`M`) coverage & disqualification risk alerts, chunked context-cached AI drafting (`draft-compliance.mts`), one-click **Push Gaps to RAID**, and submission-ready bilingual `.xlsx`/`.docx` export.
- **Stripe Paywall, BYOK & AI Credit Metering (`/billing`):** Two-tier Option A plans (**Basic \$29.99/mo + BYOK**, **Pro \$69.99/mo + 1,500 managed AI credits/mo + Enterprise Suite**), zero trial (Demo Sandbox & narrated videos serve as preview), 8% Malaysian SST support, and browser-only BYOK key forwarding (`X-User-AI-Key`, never stored or logged server-side).
- **Executive Portfolio & Capacity Heatmap:** Cross-project pipeline TCV, weighted margin, and 12M/24M/36M monthly FTE capacity heatmaps by role category.
- **Margin-Floor Governance Approval:** Tier 1–3 approval gates (`35%` / `25%` margin-floor policy), Pricing Version Snapshots & BAFO Diff, and an immutable approval audit trail.
- **Interactive Simulations, Analytics & Resizable UI:** Margin, blended cost, risk buffers, real-time Gantt schedule views, and a persisted drag-to-resize/collapsible navigation sidebar (`180–440 px`).
- **Help & Guide Walkthrough Videos:** Built-in MP4 guided tours showcasing the S3T Scoping-Reticle monogram, demo sandbox, pre-sales commercial suite, portfolio governance, and delivery planning.
- **Client Sharing & Templates:** One-click read-only secure external share links and reusable project blueprint templates.
- **Export Formats:** High-fidelity 7-sheet Excel (`.xlsx`) workbooks, DOCX proposals (with Payment Schedule & RAID items), and PDF summary reports.
- **Mobile Companion App:** React Native / Expo cross-platform mobile companion for reviewing estimates, approvals, and executive dashboards on iOS & Android.

---

## 🛠 Tech Stack

### Web App (`web/`)
- **Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS + Radix UI / Lucide icons
- **State & Data:** TanStack React Query, Zustand, Date-fns, Recharts
- **Exporting:** `docx`, `jspdf`, `jspdf-autotable`, `html2canvas`

### Backend & Cloud Services
- **Backend as a Service:** Google Firebase
- **Authentication:** Firebase Auth (Email & Password, Profile sync)
- **Database:** Cloud Firestore (Document Store with offline caching and real-time synchronization)
- **Security:** Granular Firestore Security Rules (`firestore.rules`)
- **Analytics:** Google Analytics 4 (`measurementId`)

### Mobile App (`mobile/`)
- **Framework:** React Native + Expo SDK 53 + TypeScript
- **State:** Zustand
- **Navigation:** React Navigation (Native Stack)

---

## 💻 Getting Started

### Prerequisites
- Node.js >= 22
- npm or yarn

### 1. Web Application

```bash
cd web
npm install
cp .env.example .env   # Optional if only using the demo / demo sandbox
npm run dev
```

Build for production:
```bash
npm run build
```

### 2. Environment Variables (`web/.env`)

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-messaging-id
VITE_FIREBASE_APP_ID=your-app-id
VITE_FIREBASE_MEASUREMENT_ID=your-measurement-id
```

### 3. Mobile Application

```bash
cd mobile
npm install
cp .env.example .env
npx expo start
```

### 4. Deploying Firestore Security Rules

Deploy the rules in `firestore.rules` via the Firebase Console or Firebase CLI:
```bash
firebase deploy --only firestore:rules
```

### 5. Netlify Deployment & Seeding Firebase Demo Accounts

- **Netlify Deployment (`master`):** [`netlify.toml`](netlify.toml) builds `web/` with Node 22 (`base = "web"`, `publish = "dist"`). In Netlify Site Settings, configure the `VITE_FIREBASE_*` environment variables and trigger a deploy from `master`.
- **Seeding Firebase Auth Accounts:** To provision the accounts listed in [Quick Demo Access](#option-b--firebase-auth-test-accounts-real-firebase-backend-optional), set `VITE_FIREBASE_API_KEY` (or populate `web/.env`) and run:
  ```bash
  node scripts/seed-firebase-demo-users.mjs
  ```
  Override the default password (`Test1234!`) via `DEMO_PASSWORD` (minimum 8 characters), or create accounts individually via `/auth/signup` or the Firebase Console. Deploy the hardened `firestore.rules` (`firebase deploy --only firestore:rules`) before exposing shared Firebase accounts publicly.

---

## 👨‍💻 Author & Credits

**Designed, Architected, and Developed by:**
### **Dr Timothy Tok**
- **GitHub:** [@drtim83](https://github.com/drtim83)
- **Live Platform:** [https://s3t-platform.netlify.app](https://s3t-platform.netlify.app)

---

## 📄 License

MIT
