# Firebase migration

Production switched to Firebase on December 17, 2026. The trusted owner Google identity was imported, Vercel credentials configured, Firestore rules deployed, and live sign-in/logout verified.

| Setting | Value |
| --- | --- |
| Hosting | Existing Chemistry Atlas Vercel Hobby project |
| Firebase project | `chemistry-atlas`, Spark plan |
| Identity | Google sign-in; no password/email signup or phone authentication |
| Database | Firestore Standard, `(default)`, Europe multi-region `eur3` |
| Database access | Vercel server only; Firestore client reads/writes denied |
| Demos | Browser session storage; no authentication or database connection |

Set the `FIREBASE_*` variables from `.env.example` in Vercel's server environment. `FIREBASE_SERVICE_ACCOUNT` contains confidential JSON; never add a `NEXT_PUBLIC_` prefix, embed it in assets, or commit its file. The web API key and web app configuration are public identifiers, not authorization credentials.

Production uses `AUTH_PROVIDER=firebase` to select Firebase sessions and Firestore; the previous Supabase adapter remains available for an intentional rollback. Never fall back to a second identity provider when a private account request fails.

Existing verified Google identities must be linked using their Google provider ID from the trusted account export. Preserve existing Firebase identities if present. Do not grant roles from browser-submitted metadata or link accounts solely from an unverified email address. Preserve the old database until migration verification is complete.

The server checks revoked/expired Firebase session cookies, requires verified Google identities, creates student profiles by default, and requires administrator approval for teachers. Profile edits cannot change roles. Sign-out revokes existing Firebase refresh tokens and clears the server cookie.

## Free-plan scope

Do not enable billing, Cloud Functions, scheduled backups, paid storage, SMS, or artificial keepalive jobs for this portfolio release. Lesson downloads are generated in the browser. Queries have bounded result sizes to control work; the current release is designed for small portfolio classrooms, with up to 50 class groups and 200 assignments per teacher and 30 joined groups per student. Large rosters/history need pagination before expansion. Provider outages and free usage quotas can still affect real accounts; the demos remain independent.

## Validation

Vercel's Node loader currently rejects the ESM-only `jose` dependency when `jwks-rsa` loads it through CommonJS. The npm override scopes `jose@5.10.0` to `jwks-rsa`; it retains the signing-key APIs needed by the current Firebase SDK. The build imports the server with `--no-experimental-require-module` so an incompatible dependency fails during the build rather than on a visitor request.

Run `node worker/build.mjs`, `node worker/local-demo.test.mjs`, `node worker/firebase.test.mjs`, and `node worker/firestore.test.mjs`.

Before cutover, test real Google login/logout, teacher approval, profile persistence, assignment creation/enrollment, notebook saves, quiz submission/retakes, CSRF rejection, and private-record isolation between two identities. Check the Firestore client API rejects unauthenticated access. Re-test both demos after cutover. Keep secrets and personal data out of test output.

## Release evidence — December 17, 2026

Live owner Google login, session refresh, profile save, logout, signed-out dashboard protection, and both demos passed. Automated account/classroom suites passed. Synthetic records in the actual Firestore database verified assignment/notebook persistence and isolation between two student and two teacher identities. Direct unauthenticated Firestore reads/writes returned 403; test records were cleaned up. Two real Google accounts were not tested end to end. Full external-video playback and educator review remain separate tasks.

