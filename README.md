# AuraCare AI — Telemedicine & Clinic Appointment Booking System

Full-stack outpatient clinic and telemedicine platform built with **Next.js (App Router + TypeScript)**, **Tailwind CSS**, **XAMPP MySQL (`medicine` database via `mysql2`)**, **Cloudinary**, and **`@react-pdf/renderer`**.

## Theme Palette
- **Cream**: `#FBF7F0` / `#FFF4E6` (bright warm workspace canvas, soft highlights, borders `#E8DFCF`)
- **Ink**: `#141926` / `#0C101A` (navigation sidebar, deep headers, crisp high-contrast typography)
- **Bright Red-Orange**: `#F04E23` / `#FF7A45` (primary CTAs, AI highlights, active token glow, hover accents)

## Database Setup (XAMPP MySQL — `medicine`)
1. Open **XAMPP Control Panel** and start **MySQL** (`127.0.0.1:3306`).
2. Ensure database **`medicine`** exists in phpMyAdmin (optional SQL schema file available at [database/schema.sql](database/schema.sql); tables also auto-create on first request).
3. `.env.local` defaults match XAMPP out of the box:
   ```env
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=medicine
   ```
4. Start the app (`npm run dev`) and visit **`http://localhost:3000/api/seed`** (or click **Seed Now** on `/login`).

## Separate Role Login Credentials
| Role | Username | Password | Email | Portal |
| :--- | :--- | :--- | :--- | :--- |
| **Doctor** (General) | `dr_priya` | `Doctor@123` | `priya.nair@auracare.ai` | `/doctor/dashboard` |
| **Doctor** (Cardiology) | `dr_elena` | `Doctor@123` | `elena.vance@auracare.ai` | `/doctor/dashboard` |
| **Doctor** (Pediatrics) | `dr_marcus` | `Doctor@123` | `marcus.chen@auracare.ai` | `/doctor/dashboard` |
| **Doctor** (Neurology) | `dr_simon` | `Doctor@123` | `simon.kapoor@auracare.ai` | `/doctor/dashboard` |
| **Receptionist** | `reception01` | `Reception@123` | `reception@auracare.ai` | `/reception/dashboard` |
| **Patient** | `patient_arjun` | `Patient@123` | `arjun.mehta@auracare.ai` | `/patient/dashboard` |

- Sample Returning Family Phone Lookup: `7904081930` (3 linked profiles)
- Allowed Contact Numbers: `6382724913`, `7904081930`, `9442705665`, `9489858455`
- Sample UHIDs: `AC-2026-101`, `AC-2026-102`, `AC-2026-103`, `AC-2026-104`
- Public Waiting Room TV Display: `/queue-display`
- GST Compliance: **0% GST** on Doctor Consultation Fee; **5% GST** strictly on prescribed medicines & select medical equipment.
