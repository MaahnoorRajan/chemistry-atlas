# Chemistry Atlas

![Chemistry Atlas](docs/project-banner.svg)

**Watch an experiment. Record observations. Turn a lesson into learning.**

A multilingual chemistry learning platform for teachers and students in Kyrgyzstan. Video lessons, experiment guides, observation notebooks, and teacher-assigned quizzes come together in one classroom workflow.

| Project overview | Details |
| --- | --- |
| **Creator** | [Maahnoor Rajan](https://github.com/MaahnoorRajan) |
| **Purpose** | Make chemistry lessons easier to explore, teach, and review |
| **Audience** | Teachers, students, and portfolio reviewers |
| **Languages** | Kyrgyz · Russian · English |
| **Learning library** | 18 video lessons · 9 topics · 5 quiz questions per lesson |
| **Live website** | [chemistry-atlas-delta.vercel.app](https://chemistry-atlas-delta.vercel.app/?lang=en) |
| **Try it** | Sign in → Teacher Demo or Student Demo; no account needed |
| **Status** | Deployed portfolio project; educator content review remains |

[**Open the live website**](https://chemistry-atlas-delta.vercel.app/?lang=en) · [Account guide](ACCOUNTS.md) · [Deployment](LAUNCH.md) · [Security](SECURITY.md)

![Node.js](https://img.shields.io/badge/Node.js-24-43853d?logo=nodedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-f7df1e?logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%2B_Firestore-ffca28?logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-111111?logo=vercel)

## Explore without an account

Open the [live website](https://chemistry-atlas-delta.vercel.app/?lang=en), select **Sign in**, and choose a demo:

| Demo | What to explore |
| --- | --- |
| **Teacher Demo** | Sample classroom, assignments, student rosters, quiz results, and feedback |
| **Student Demo** | Assigned videos, lesson guides, observation notebooks, and quiz access |

Each visitor receives simulated classroom data stored only in the current browser tab. Teacher and student demos work without an authentication or database service. Refreshing preserves the demo; closing the tab ends it. Demo records never enter real classrooms. Google sign-in supports personal accounts; teacher privileges require approval.

## Features

| For learners | For teachers |
| --- | --- |
| Kyrgyz, Russian, and English interfaces and lesson guides | Separate teacher dashboard |
| 18 video lessons across 9 topics | Class codes, enrollment, and rosters |
| Search, video thumbnails, and honeycomb topic navigation | Teacher-controlled quiz release |
| Materials, safety, procedures, and observation tables beside the learning workflow | Due dates, late-submission settings, and archiving |
| Five-question quizzes for every lesson | Scores, submission status, and retake history |
| Downloadable HTML lesson sheets, printable to PDF | Saved student notebooks and teacher feedback |

### Classroom workflow

```mermaid
flowchart LR
    A[Teacher assigns a lesson] --> B[Student joins with a code]
    B --> C[Watch the video]
    C --> D[Follow the guide and record observations]
    D --> E[Complete the released quiz]
    E --> F[Teacher reviews progress and notebooks]
```

Quizzes require teacher release and video completion. The server checks trusted video durations, elapsed time, and signed receipts. These controls support the learning workflow; they cannot establish human attention or prevent every form of client manipulation.

## Engineering highlights

- **Firebase Google authentication:** verified ID-token exchange and secure, HttpOnly session cookies managed on the server through Firebase Authentication.
- **Trusted roles and ownership checks:** teacher/admin privileges use server-controlled Firestore profiles, with authorization on classroom operations.
- **Persistent learning records:** Firestore stores enrollment, assignments, submissions, observations, feedback, and retake history.
- **Independent demos:** a browser-local workspace lets reviewers explore both roles without creating accounts or contacting a database.
- **Shared backend:** one application handler supports Vercel's Node.js runtime and the earlier Cloudflare Workers/D1 deployment.
- **Browser-native frontend:** HTML, CSS, and JavaScript, with a custom asset build and versioned frontend references.

## Architecture

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | HTML · CSS · JavaScript | Responsive lessons, search, dashboards, and chemistry visuals |
| Server | Node.js 24 · Vercel Functions | Request handling, authorization, and classroom workflows |
| Identity | Firebase Authentication · Google OAuth | Google sign-in and secure session management |
| Data | Firestore | Classes, assignments, submissions, notebooks, and feedback |
| Local development | Node.js · SQLite | Persistent local classroom data and migration setup |
| Privileged operations | Protected server API | Administrator-approved teacher access |
| Delivery | GitHub → Vercel | Automatic deployment from the main branch |

```mermaid
flowchart TD
    UI[Browser: HTML / CSS / JavaScript] --> API[Vercel Node.js function]
    API --> Handler[Shared application handler]
    Handler --> Auth[Firebase Authentication]
    Auth --> Google[Google OAuth]
    Handler --> DB[(Firestore)]
    Handler --> Approval[Protected teacher-approval API]
    UI --> Video[YouTube privacy-enhanced player]
```

Production Firestore client reads/writes are denied. The Vercel server uses a confidential Admin SDK credential and enforces identity, roles, ownership, and enrollment. Browser demos do not contact Firestore.

## Run locally

Use **Node.js 24** and npm. A Firebase project is required for real Google accounts; demos run entirely in the browser.

```bash
git clone https://github.com/MaahnoorRajan/chemistry-atlas.git
cd chemistry-atlas
npm ci
```

Copy `.env.example` to `.env.local` and configure your Firebase values. Keep the Firebase Admin credential server-only. Never commit real credentials.

```bash
npm run dev
```

Open **http://localhost:3000/?lang=en**. The development server creates `.local/atlas.sqlite` and applies migrations automatically. This local classroom database is separate from production. For local Google login, add localhost to Firebase authorized domains.

```bash
npm run check
npm run build
```

`check` validates the Vercel adapter's syntax. `build` compiles the shared handler and validates that every lesson has consistent five-question quizzes and localized lesson content. These commands do not replace browser and account-isolation testing.

## Repository map

| Path | Purpose |
| --- | --- |
| `api/index.js` | Vercel entry point |
| `dist/` | Editable frontend source, lessons, and public policy pages |
| `worker/` | Backend modules, build script, and local server |
| `worker/postgres.mjs` | PostgreSQL adapter |
| `worker/video-durations.json` | Trusted video durations |
| `drizzle/` | SQLite/D1 migrations |
| `postgres/schema.sql` | Bootstrap for a new PostgreSQL database |
| `supabase/functions/` | Protected teacher-approval function |

Despite its name, `dist/` contains the editable frontend source. Generated `dist/server/` output is ignored by Git. See [LAUNCH.md](LAUNCH.md) before provisioning a database; do not rerun the bootstrap on an existing database.

## Deployment and validation

Hosted on **Vercel Hobby**, with Firebase Authentication and PostgreSQL. Commits to the connected GitHub `main` branch trigger deployment. Environment variables and callback configuration are documented in [LAUNCH.md](LAUNCH.md).

The December 17, 2026 Firebase release passed live owner Google sign-in, refreshed session, profile save, logout, signed-out dashboard protection, and both demos. Automated account/classroom suites and synthetic live Firestore isolation tests passed. Two real Google identities and complete external-video playback were not exhaustively tested. See [migration notes](docs/FIREBASE_MIGRATION.md).

## Project status

This is a deployed educational portfolio project. Chemistry content and translations still need educator review before formal classroom adoption. External video and caption availability depends on publishers. Downloaded lesson sheets work offline; video playback and account synchronization require internet access.

The project responds to an internship brief for a localized chemistry platform. It is not an official ministry product or an endorsed national curriculum resource.

## Credits and rights

- [Experimentium](https://www.experimentium.org/): referenced videos and learning resources.
- [American Chemical Society](https://www.acs.org/education/activities/red-cabbage-indicator.html): red cabbage indicator activity reference.
- [LabXchange](https://www.labxchange.org/): educational-library and interface inspiration.
- [Kyrgyzstan STEM portal](https://stem.edu.gov.kg/): local educational context.
- [Vecteezy](https://www.vecteezy.com/): supplied atom illustration used in the brand mark.

Third-party materials retain their copyrights and licenses. This repository does not grant redistribution rights to those materials. No general open-source license has been assigned to the original code; contact the author about reuse.

**Created by [Maahnoor Rajan](https://github.com/MaahnoorRajan).**


