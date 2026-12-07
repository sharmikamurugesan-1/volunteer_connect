# VolunteerConnect — Live Shift Planner

**Cybernaut SRS 10 (Version 2.0)** — Multi-role volunteer coordination platform built with **Django + Django REST Framework + PostgreSQL** and **React + Vite + TypeScript + Tailwind CSS**.

## Local Setup

### 1. Environment Variables
Copy `.env.example` to `.env` at the project root (or `backend/.env`) and set your local PostgreSQL credentials:
```bash
cp .env.example .env
```

### 2. PostgreSQL Database
Ensure PostgreSQL 16+ is running locally on port `5432` and create the `volunteerconnect` database:
```sql
CREATE DATABASE volunteerconnect;
```

### 3. Backend (Django)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_data --scale full
.\.venv\Scripts\python.exe manage.py runserver
```

### Kaggle Dataset Import (Optional)
Place Kaggle's *Event Recommendation Engine Challenge* CSV files (`events.csv.gz`, `users.csv`, `event_attendees.csv.gz`) inside `data/kaggle/` and run:
```powershell
.\backend\.venv\Scripts\python.exe scripts\import_kaggle_data.py
```
If the Kaggle files are absent, the script automatically runs the synthetic fallback seeder (`seed_data --scale full`).

### API Documentation
Interactive Swagger UI is available at `/api/v1/docs/` (OpenAPI schema at `/api/v1/schema/`).

### 4. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```

### 5. Running Tests
- Backend: `cd backend && .\.venv\Scripts\python.exe -m pytest`
- Frontend: `cd frontend && npm run test`

### 6. Development Seed Accounts (Synthetic Only)
Default password from `SEED_USER_PASSWORD` (dev fallback `DevPass!2026`):
- Administrator: `admin@volunteerconnect.local`
- Organizers: `organizer1@volunteerconnect.local`, `organizer2@volunteerconnect.local`
- Zone Leads: `zonelead1@volunteerconnect.local`, `zonelead2@volunteerconnect.local`
- Volunteers: `volunteer1@volunteerconnect.local` .. `volunteer4@volunteerconnect.local`
