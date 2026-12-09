# Security & Privacy Architecture

> **Notice:** MediCore HIS is a portfolio prototype designed with privacy-by-design principles (data minimization, least privilege, auditability). It is **not** certified or legally compliant with DPDP Act 2023, HIPAA, or any clinical standard.

## Authentication & Session Management
- **JWT in `httpOnly` cookie** (`medicore_token`), `SameSite=lax` (configurable via `COOKIE_SAMESITE`), `Secure` in production.
- **Bcrypt** password hashing with cost factor 12 (`BCRYPT_COST`).
- **Account Lockout**: 5 consecutive failed logins lock the account for 15 minutes (`423 ACCOUNT_LOCKED`).
- **Active Check**: Every authenticated request verifies `user.isActive` in MySQL.

## CSRF Mitigation
- Cookie-based auth uses `SameSite=lax` plus a custom `X-Requested-With: XMLHttpRequest` header requirement on state-changing requests in production.

## Role-Based Access Control (RBAC)
- Enforced in backend middleware (`authorize(...roles)`) and service-level policies (`hasCareRelationship(doctorId, patientId)`).
- `ADMIN` has no clinical-note read access by default (principle of least privilege).
- `RECEPTIONIST` and `LAB_TECH` receive `403 FORBIDDEN` on clinical notes.

## Logging & Upload Policy
- **Pino** redacts `req.headers.cookie`, `authorization`, `password*`, `token*`, and clinical note fields.
- **Uploads**: Multer restricts to PDF/PNG/JPG (`<= 5 MB`), stores outside web root with random UUID filenames, and validates magic bytes.
