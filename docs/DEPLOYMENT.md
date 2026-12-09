# Deployment & Database Operations

## Backup & Restore (XAMPP MySQL)

**Backup:**
```bash
C:\xampp\mysql\bin\mysqldump.exe -u root medicore_his > medicore_his_backup.sql
```

**Restore:**
```bash
C:\xampp\mysql\bin\mysql.exe -u root medicore_his < medicore_his_backup.sql
```

*(In production, encrypt backups at rest using GPG/AES-256 or managed cloud KMS.)*
