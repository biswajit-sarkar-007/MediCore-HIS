# MediCore HIS — Hospital Information Management System

Full-stack Hospital Information Management System built with **React 18 + Vite + Tailwind CSS**, **Node.js + Express 4**, and **MySQL (XAMPP) + Prisma ORM**.

> **Disclaimer:** All demo patient, staff, and clinical data in this repository and seed script is **100% fictional**.

## Key Capabilities

1. **Hospital Software Applications (HIS)**: Patient registration (`PAT-1001`+), duplicate detection, doctor directory & weekly schedules, and transaction-locked appointment booking.
2. **HIS, EMR/EHR, LIS & PACS Integration**:
   - **EMR**: Draft → Sign → Immutable Amendment workflow, vitals, prescriptions, ICD-10 diagnosis typeahead, care-relationship enforcement.
   - **LIS**: Lab order queue, sample collection, processing, revisioned results, magic-byte-validated file attachments, doctor verification.
   - **Interoperability Extensions**: FHIR R4-style read-only mapping (`/api/fhir/*`), mock HL7 v2 `ORM^O01` / `ORU^R01` ingestion (`/api/integrations/hl7/lab`), and Radiology/PACS metadata (`/api/radiology/studies`).
3. **Database Management & Reports**: Normalized MySQL schema (`medicore_his`), Prisma migrations, idempotent seed script, Admin SQL-aggregated dashboard, and 5 operational reports with JSON/CSV/PDF export.
4. **Patient Data Security & Privacy**: `httpOnly` JWT cookies, bcrypt (cost 12), backend-enforced RBAC + care-relationship policies, Zod validation, rate limiting, Helmet, CORS allow-list, pino log redaction, and append-only audit logs.
5. **Technical Support & Troubleshooting**: `/api/health` diagnostics, centralized `errorHandler`, `X-Request-Id` tracing, Swagger UI (`/api/docs`), Audit Logs viewer, and Jest + Supertest automated test suite.

## Quick Start (XAMPP MySQL)

1. Ensure XAMPP **MySQL** is running and database `medicore_his` exists.
2. Backend setup:
   ```bash
   cd server
   npx prisma migrate deploy
   node prisma/seed.js
   npm run dev
   ```
3. Frontend setup:
   ```bash
   cd client
   npm run dev
   ```
4. Open `http://localhost:5173` (API docs at `http://localhost:5000/api/docs`).

## Demo Accounts (Fictional)
Password for all seeded accounts: `Medicore@2026!`
- **Admin**: `admin@medicore.test`
- **Doctor**: `doctor1@medicore.test`
- **Receptionist**: `reception1@medicore.test`
- **Lab Tech**: `lab1@medicore.test`

## Running Tests
```bash
cd server
npm test
```
