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
