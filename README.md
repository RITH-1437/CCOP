# CCOP — Cambodia Career Opportunity Platform

A decoupled full-stack web platform centralizing internships, scholarships, fellowships, jobs, and training programs in Cambodia, with automated feed aggregation, deadline reminders, personal bookmarking/application tracking, and an administrative analytics control center.

## Repository Structure

```text
CCOP/
├── backend/    # Laravel 13 RESTful API (Sanctum, Services, Policies, Scheduled Commands)
├── frontend/   # Standalone React 19 + TypeScript + Vite + Tailwind CSS v4 SPA
└── docs/       # Proposal PDF & PostgreSQL schema / ERD
```

## Backend Setup (`CCOP/backend`)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan storage:link
php artisan migrate --seed
php artisan serve
```

- **Database:** `backend/.env.example` targets PostgreSQL (`DB_CONNECTION=pgsql`, `DB_DATABASE=ccop`) matching `docs/database/schema-v1.sql`. All migrations also support SQLite for local development and testing (`phpunit.xml` uses SQLite `:memory:`).
- **Demo Accounts (seeded):**
  - **Admin:** `admin@ccop.edu.kh` / `Password123!`
  - **Student:** `student@ccop.edu.kh` / `Password123!`
- **Scheduled Artisan Commands:**
  - `php artisan ccop:collect-opportunities` — syncs active `OpportunitySource` JSON/RSS/HTML feeds with SSRF protection (scheduled hourly).
  - `php artisan ccop:send-deadline-alerts --days=3` — dispatches in-system/email/Telegram deadline reminders (scheduled daily).
- **Tests:**
  ```bash
  php artisan test
  ```

## Frontend Setup (`CCOP/frontend`)

```bash
cd frontend
npm install
cp .env.example .env   # optional; dev server proxies /api and /storage to http://127.0.0.1:8000
npm run dev            # http://localhost:5173
```

- **Build & Typecheck:**
  ```bash
  npm run typecheck
  npm run build
  ```
