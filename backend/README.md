# PPKS GIS Backend

Django REST API for the PPKS (Penyandang Masalah Kesejahteraan Sosial) GIS project. Serves admin CRUD, Excel import, and public statistics for the existing React frontends.

## Tech stack

- Django 4.2 + Django REST Framework
- JWT (Simple JWT)
- PostgreSQL (Supabase) or SQLite (local)
- pandas + openpyxl for Excel import

## Setup

### 1. Virtual environment and dependencies

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
# source .venv/bin/activate  # Linux/macOS
pip install -r requirements.txt
```

### 2. Environment

- Copy `.env.example` to `.env` and set variables.
- For **local dev without Supabase**, set `USE_SQLITE=1` in `.env` (or leave `DB_HOST` unset and use `USE_SQLITE=1`). The app will use `db.sqlite3`.
- For **Supabase**, set `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_PORT` (and optionally `DB_SSLMODE=require`).

### 3. Database

```bash
# SQLite (USE_SQLITE=1)
set USE_SQLITE=1
python manage.py migrate

# Create admin user for JWT login (username: admin, password: dinsos123)
python manage.py create_admin_user
```

### 4. Run server

```bash
set USE_SQLITE=1
python manage.py runserver
```

API base: `http://localhost:8000/api/`

## API endpoints

### Public (no auth)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/wilayah` | List distinct kecamatan and desa |
| GET | `/api/statistik-desa` | Per-desa stats: `{ desa, kecamatan, total_ppks, kategori: {} }` |
| GET | `/api/kategori` | List all PPKS categories |

### Auth

| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/api/auth/login` | `{ "username", "password" }` | Returns `{ access, refresh, user }` (JWT) |

### Admin (Bearer token required)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/ppks` | List PPKS (one row per category relation). Query: `?search=&desa=&page=` |
| POST | `/api/ppks` | Create PPKS (body: nik, nama, jenis_kelamin, alamat, desa, kecamatan, kategori_ids[]) |
| GET | `/api/ppks/<id>` | Get PPKS by id |
| PUT | `/api/ppks/<id>` | Update PPKS |
| DELETE | `/api/ppks/<id>` | Delete PPKS |
| POST | `/api/upload-excel` | Upload Excel file (form field: `file`) |
| GET | `/api/download-rekap` | Download recap Excel. Query: `?desa=` |

## Frontend integration

- **Admin**: Set `VITE_API_URL=http://localhost:8000` (or your backend URL) in the admin app `.env`. Login with `admin` / `dinsos123` after running `create_admin_user`.
- **Public**: Set `VITE_API_URL` in the public app `.env` so the map fetches `/api/statistik-desa`.

GeoJSON and map rendering stay in the frontend; the backend only provides statistics and CRUD data.
