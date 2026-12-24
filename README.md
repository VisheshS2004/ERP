# Enterprise ERP Suite

Multi-tenant, offline-capable Enterprise Resource Planning (ERP) monorepo built with **Next.js 15**, **Express**, **PostgreSQL (`PGlite` / Supabase)**, and **Electron** for Windows.

---

## Architecture & Workspaces

This repository uses npm workspaces (`apps/*`):

| Workspace | Package | Description |
| :--- | :--- | :--- |
| `apps/web` | `@erp/web` | Next.js 15 + React 19 + Tailwind CSS frontend (static export enabled, runs on port `3000`). |
| `apps/server` | `@erp/server` | Express + TypeScript REST API (port `5001`) with JWT auth, RBAC, and multi-company (`tenant_id`) isolation. |
| `apps/desktop` | `@erp/desktop` | Electron 35 desktop wrapper that runs the Express backend and serves the bundled frontend standalone on Windows. |

### Database Modes
* **Cloud PostgreSQL mode (Supabase):** When `CLOUD_DATABASE_URL` is set in `apps/server/.env`, the server connects directly to PostgreSQL via `pg.Pool` with SSL and initializes/verifies the multi-tenant schema automatically.
* **Offline local mode (`PGlite`):** When `CLOUD_DATABASE_URL` is left empty, the server runs an embedded `@electric-sql/pglite` database persisted on disk (`apps/server/db_data` in development, or `%APPDATA%\Enterprise ERP Suite\db_data` via `ERP_DB_DIR` in the packaged desktop app).

---

## Key Features

* **Multi-Company Authentication & RBAC:**
  * Register multiple independent companies (`/register`), each isolated by `tenant_id`.
  * Login with **Company Name + Username + Password** (`/login`) and multi-account session switching.
  * Role-based access control: `ADMIN`, `READ_ONLY_ADMIN` (read-only enforcement in middleware), and `EMPLOYEE`.
* **Inventory & Multi-Tier Units (`/inventory`):**
  * Custom unit creation (inline `+ Add New Unit...`) and compound packaging hierarchies.
  * Stock inward receipts with vendor payables, transporter freight (`Kacha` / `Pakka` breakdown), and inward entry deletion guarded against available stock.
* **Vendors & Payables (`/vendors`):** Vendor ledger, payment vouchers, manual balance adjustments, settlement tracking, and fixed item purchase pricing.
* **Billing & Customers (`/billing`, `/customers`):** Cash and On-Account invoicing, customer ledgers, credit scores, and settlements.
* **Transporters (`/transporters`):** Freight accrual (`Kacha` / `Pakka` quantities and rates) and payouts.
* **Salary Credits (`/salary-credits`), DND & Coupons (`/dnd-coupons`), and Reports (`/reports`):** Monthly salary tracking, damage/replacement & coupon collection, business metrics, and employee audit trails.

---

## Prerequisites

* **Node.js** 20+ (tested on Node 22) and **npm**
* *(Optional)* **Supabase / PostgreSQL** connection string for shared multi-PC cloud data

---

## Setup & Development

1. **Install dependencies** from the repository root:
   ```powershell
   npm install
   ```

2. **Configure environment variables:**
   * Copy `apps/server/.env.example` to `apps/server/.env`:
     ```env
     PORT=5001
     NODE_ENV=development
     JWT_SECRET=change_this_to_a_strong_secret
     ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
     CLOUD_DATABASE_URL=
     SYNC_INTERVAL_MS=15000
     ```
     > **Supabase tip:** Use the **Session pooler** connection string (`...pooler.supabase.com:5432`) with `?sslmode=require` so it works reliably on IPv4-only networks. Leave `CLOUD_DATABASE_URL` empty to run 100% locally with PGlite.
   * Copy `apps/web/.env.example` to `apps/web/.env.local` if you need a custom API URL (defaults to `http://localhost:5001/api`).

3. **Run in development mode** (starts backend on `:5001` and web on `:3000`):
   ```powershell
   npm run dev
   ```
   Or run workspaces individually:
   ```powershell
   npm run dev:server
   npm run dev:web
   npm run dev:desktop
   ```

---

## Building & Packaging for Windows (`.exe`)

1. **Build all workspaces** (`@erp/server`, `@erp/web` static export, and `@erp/desktop`):
   ```powershell
   npm run build
   ```

2. **Package the standalone Windows application:**
   ```powershell
   npm run package:win --workspace=@erp/desktop
   ```
   This compiles `@erp/desktop`, stages `apps/web/out`, `apps/server/dist`, `apps/server/.env`, and runtime dependencies via `apps/desktop/scripts/prepare-bundle.js`, and packages a standalone Windows folder under `apps/desktop/dist-installer/` containing `Enterprise ERP Suite.exe`.

3. **Distributing to another Windows PC:**
   * Zip the entire `Enterprise ERP Suite-win32-x64` output folder and extract it on the target Windows PC.
   * Run `Enterprise ERP Suite.exe` (no Node.js or PostgreSQL installation required on the target machine).

---

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Run `@erp/server` and `@erp/web` concurrently in dev mode. |
| `npm run build` | Build all workspaces (`server`, `web`, `desktop`). |
| `npm run start` | Start compiled `@erp/server`. |
| `npm run package:win --workspace=@erp/desktop` | Stage bundle and build standalone Windows `.exe` package. |
