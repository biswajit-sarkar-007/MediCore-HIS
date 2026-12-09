# Architecture & Design Decisions

1. **ADMIN Clinical Note Restriction**: `ADMIN` can view aggregate analytics, audit logs, and manage users, but cannot read individual patient clinical notes (`medical_records`) to enforce least privilege.
2. **Appointment Concurrency**: `createAppointment` and reschedule use `SELECT id FROM doctors WHERE id = ? FOR UPDATE` inside `prisma.$transaction` to serialize concurrent bookings for the same doctor.
3. **Database**: Configured for local XAMPP MySQL (`medicore_his`) with an isolated `medicore_his_test` database for Jest integration tests.
4. **Interoperability Honesty**: FHIR endpoints are labeled "FHIR R4-style read-only mapping (demo)" and HL7 v2 is labeled "mock HL7 v2 integration".
