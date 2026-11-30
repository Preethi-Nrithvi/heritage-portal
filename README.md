# Karnataka Heritage Portal

A bilingual (English & Kannada) Digital Heritage Preservation and Cultural Information Portal for Karnataka.

## Tech Stack

- **Frontend:** React (Vite), React Router, Axios, Bootstrap
- **Backend:** Python Flask, Flask-CORS, Flask-SQLAlchemy, Flask-JWT-Extended, Flask-Bcrypt, python-dotenv, psycopg2-binary
- **Database:** PostgreSQL
- **Map:** Leaflet + OpenStreetMap

## Folder Structure

```text
heritage-portal/
  README.md
  .gitignore
  backend/
    app.py
    config.py
    requirements.txt
    .env.example
    models/
    routes/
    utils/
    uploads/
    tests/
  frontend/
    package.json
    vite.config.js
    src/
      components/
      pages/
      services/api.js
      i18n/
      assets/
  docs/
    TASKS.md
    PROGRESS.md
```

## Running on Windows

### Prerequisites

- Python 3.10+
- Node.js (LTS)
- PostgreSQL (for database tasks; not required for the `/api/health` check)

### 1. Backend (Flask)

Open PowerShell in `backend\`:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python app.py
```

The backend runs at `http://localhost:5000`.
Health check endpoint: `GET http://localhost:5000/api/health`

> **Note:** If PowerShell blocks `Activate.ps1`, run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` once, or run `.\venv\Scripts\python.exe app.py` directly.

### 2. Frontend (React + Vite)

Open a second PowerShell terminal in `frontend\`:

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173` and connects to the backend at `http://localhost:5000`.

## Adding a feature

Follow the folder conventions below when adding new work so everyone's changes stay organized and easy to merge:

### Backend (Rachana R / API work)

- **Database models:** Add SQLAlchemy models in `backend/models/` (for example `backend/models/site.py`) and import them where needed.
- **API routes:** Add a Flask `Blueprint` in `backend/routes/` (for example `feedback.py`, `quiz.py`, `phrases.py`) and register it in `backend/app.py` inside `create_app()`.
- **Shared helpers & decorators:** Put auth decorators, validators, or image helpers in `backend/utils/`.
- **Tests:** Add pytest files in `backend/tests/`.

### Frontend (Sanjana L / UI work)

- **Pages:** Put full-page views in `frontend/src/pages/` (for example `Feedback.jsx`, `Contact.jsx`, `Quiz.jsx`, `Phrasebook.jsx`, `About.jsx`).
- **Routes & navigation:** Register each page's `<Route>` in `frontend/src/App.jsx` and add navigation links in `frontend/src/components/Navbar.jsx`.
- **Reusable UI components:** Put shared components (cards, loaders, pagination, modals) in `frontend/src/components/`.
- **API calls:** Add Axios request functions in `frontend/src/services/api.js` rather than calling `fetch`/`axios` directly inside pages.
- **Translations & assets:** Put translation files in `frontend/src/i18n/` and static images/icons in `frontend/src/assets/`.

### Content & Documentation (Preethi M / Content & docs)

- **Docs, diagrams, and trackers:** Keep project plans, ER diagrams, wireframes, and status updates in `docs/` (`docs/TASKS.md`, `docs/PROGRESS.md`).
- **Seed data & scripts:** Place SQL schema and seed files (such as `schema.sql` and `seed_districts.sql`) in the repository root or as noted in `docs/TASKS.md`.
