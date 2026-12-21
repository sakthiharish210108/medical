# AuraCare AI — Laravel 12 + React (Vite) Clinic & Telemedicine Platform

Migrated from Next.js to **Laravel 12 (PHP 8.2 REST API)** + **React 19 (Vite + TypeScript + Tailwind CSS v4)** backed by **XAMPP MySQL (`medicine` database)**.

## Palette
- **Cream**: `#FBF7F0` / `#FFF4E6`
- **Ink**: `#141926` / `#0C101A`
- **Bright Red-Orange**: `#F04E23` / `#FF7A45`

## Folder Structure
```
medical/
├── backend/              # Laravel 12 API (PHP 8.2 + MySQL `medicine` DB)
├── frontend/             # React 19 + Vite + TypeScript + Tailwind CSS v4
└── database/schema.sql   # Full XAMPP MySQL schema (`medicine`)
```

## Quick Start (Local XAMPP)
1. Start **MySQL** in **XAMPP Control Panel** (`127.0.0.1:3306`, DB: `medicine`).
2. Start **Laravel Backend** (Terminal 1):
   ```powershell
   cd backend
   C:\xampp\php\php.exe artisan serve --port=8000
   ```
3. Start **React Frontend** (Terminal 2):
   ```powershell
   cd frontend
   npm run dev
   ```
4. Open **`http://localhost:5173`** (Vite automatically proxies `/api/*` to Laravel `http://127.0.0.1:8000`).

## Login Credentials
| Role | Username | Password |
| :--- | :--- | :--- |
| **Doctor** (General) | `dr_priya` | `Doctor@123` |
| **Doctor** (Cardiology) | `dr_elena` | `Doctor@123` |
| **Doctor** (Pediatrics) | `dr_marcus` | `Doctor@123` |
| **Doctor** (Neurology) | `dr_simon` | `Doctor@123` |
| **Receptionist** | `reception01` | `Reception@123` |
| **Patient** | `patient_arjun` | `Patient@123` |

- Allowed Clinic / Demo Phone Numbers: `6382724913`, `7904081930`, `9442705665`, `9489858455`
- Public Waiting Room TV Display: `http://localhost:5173/queue-display`
- GST Compliance: **0% GST** on Doctor Consultation Fees; **5% GST** strictly on medicines & select medical equipment.
