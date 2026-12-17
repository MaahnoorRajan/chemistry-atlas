# Deployment

Production: **https://chemistry-atlas-delta.vercel.app/?lang=en**

GitHub main deploys to Vercel Hobby. Firebase project chemistry-atlas uses Spark, Google Authentication, and Firestore Standard in Europe multi-region eur3. No billing upgrade, SMS, or Cloud Functions is required.

## Vercel server configuration

| Variable | Purpose |
| --- | --- |
| AUTH_PROVIDER=firebase | Select Firebase sessions and Firestore |
| AUTH_MODE=google | Google-only accounts |
| SITE_AUTH_ORIGIN | Canonical HTTPS production origin |
| FIREBASE_PROJECT_ID | Firebase project identifier |
| FIREBASE_API_KEY | Public web API key |
| FIREBASE_AUTH_DOMAIN | Firebase authentication domain |
| FIREBASE_APP_ID | Registered web application identifier |
| FIREBASE_SERVICE_ACCOUNT | Confidential Admin SDK JSON, server secret only |
| DEMO_SESSION_KEY | Server signing secret for retained workflows |

Use .env.example for names only. Never commit credentials or expose the Admin SDK JSON in browser code. /api/firebase-config returns only public identifiers. Environment changes require redeployment.

## Firebase setup

1. Enable Google in Firebase Authentication and register the web app.
2. Add the exact production hostname to authorized domains; localhost is needed for development.
3. Keep Google OAuth homepage, privacy, and terms links consistent with the published site. The Google app is external and in production.
4. Deploy committed rules: `firebase deploy --only firestore:rules --project chemistry-atlas`. Client database access must remain denied; server authorization handles classroom requests.
5. Configure Vercel, deploy, and test Google sign-in, session refresh, profile saves, logout, account isolation, and both demos.

Bootstrap the first administrator only after verifying the owner's Google identity through trusted server tooling. Never accept roles/admin flags from browser input. The owner can then use Account → Teacher approvals.

## Build and checks

Use Node.js 24: `npm ci`, `npm run check`, `npm run build`. The build checks lessons/quizzes and imports the server under Vercel-compatible module-loading restrictions.

Run `node worker/local-demo.test.mjs`, `node worker/firebase.test.mjs`, and `node worker/firestore.test.mjs`. Video/caption availability and educator review require separate validation.

## Free scope and rollback

Demos use browser storage independently of Firebase. Real accounts remain subject to provider availability and free quotas; no keepalive jobs are used. Queries are bounded for small portfolio classrooms; large rosters/history need pagination before expansion.

Legacy Supabase/PostgreSQL and Cloudflare/D1 adapters remain for intentional rollback, not automatic fallback on failed account requests. They are not used when AUTH_PROVIDER=firebase. Preserve legacy data until retention and rollback decisions are made. See [migration notes](docs/FIREBASE_MIGRATION.md).
