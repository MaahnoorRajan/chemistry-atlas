# Security reports

Please report suspected vulnerabilities privately to **maahnoor.rajan12@gmail.com**. Include the affected feature and reproduction steps using synthetic data. Do not post credentials, student records, or exploit details in public issues.

## Implemented boundaries

- Firebase Google authentication with verified ID tokens and secure, HttpOnly session cookies.
- Teacher/admin authorization based on server-controlled Firestore profiles.
- Role and ownership/enrollment checks on classroom operations.
- Firestore client access denied; authorized server access only. The Admin SDK bypasses rules, so server ownership checks are essential.
- Browser-local demo records isolated from real accounts.
- Origin checks on state-changing requests and signed video-completion receipts.

These describe implementation properties, not an independent security audit. Video-completion controls cannot prove human attention.

Keep `.env.local`, `.local/`, `.vercel/`, runtime credentials, and database files out of commits. Use `.env.example` for variable names only. Store production secrets in provider settings. Firebase web configuration identifies clients; the Admin SDK private key must stay server-side.

See [LAUNCH.md](LAUNCH.md) for deployment and privileged account setup.

