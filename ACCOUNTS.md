# Chemistry Atlas accounts

Production uses Google sign-in through Firebase Authentication and Firestore for classroom records. No SMTP, password signup, or SMS is required.

The server verifies a fresh Google ID token and issues a Secure, HttpOnly session cookie. Browser authentication state is cleared after exchange. Refresh preserves the server session; logout revokes Firebase refresh tokens and clears the cookie.

## Roles

New accounts are students by default. Selecting Teacher requests approval; it never grants privileges. The verified owner has administrator access under **Account → Teacher approvals**. Verify applicants independently before approving them. Roles and administrator flags are server-controlled Firestore profile fields and cannot be changed through profile edits.

Firestore client reads/writes are denied. The Vercel server checks identity, roles, ownership, and enrollment on classroom requests. Keep the Admin SDK credential server-only. See [LAUNCH.md](LAUNCH.md).

## Demos

Teacher Demo and Student Demo use simulated records in the current browser tab's session storage. No authentication service or database is contacted. Refresh and role switching preserve the demo; closing the tab ends it. Demo records never enter real classrooms. Exit demo returns to the underlying account or sign-in page.

## Live verification — December 17, 2026

Owner Google sign-in, refreshed session, profile save, logout, signed-out dashboard protection, and both demos passed. Separate fixtures and synthetic live Firestore records covered ownership isolation. Two real Google accounts were not tested end to end.
