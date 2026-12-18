# Chemistry Atlas

![Chemistry Atlas](docs/project-banner.svg)

![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-f7df1e?logo=javascript&logoColor=black) ![Node.js 24](https://img.shields.io/badge/Node.js-24-43853d?logo=nodedotjs&logoColor=white) ![Firebase](https://img.shields.io/badge/Firebase-Authentication_%2B_Firestore-ffca28?logo=firebase&logoColor=black) ![Vercel](https://img.shields.io/badge/Vercel-Live-111111?logo=vercel)

Chemistry Atlas is a chemistry learning platform for teachers and students in Kyrgyzstan, built with JavaScript, Node.js, Firebase, and Vercel. Teachers organize classes, assign video lessons, control quiz access, and review student work. Students watch experiments, follow practical guides, record observations, and complete five-question quizzes. Visitors can explore both roles without creating an account.

**[Open the live website](https://chemistry-atlas-delta.vercel.app/?lang=en)** · **[Try Teacher and Student Demos](https://chemistry-atlas-delta.vercel.app/?lang=en&auth=login)**

| Project | Details |
| --- | --- |
| Creator | [Maahnoor Rajan](https://github.com/MaahnoorRajan) |
| Purpose | An educational portfolio project inspired by a localized chemistry-platform internship brief |
| Languages | Kyrgyz, Russian, and English |
| Library | 18 video lessons, 9 topics, and 5 quiz questions per lesson |
| Real accounts | Google sign-in through Firebase Authentication |
| Classroom storage | Firestore, accessed through the authorized server API |
| Hosting | Vercel Hobby; Firebase Spark |

## Try the demos — no account needed

Open the [demo entry page](https://chemistry-atlas-delta.vercel.app/?lang=en&auth=login) and choose **Teacher Demo** or **Student Demo**. Google sign-in is optional and is not needed for either demo.

| Teacher Demo | Student Demo |
| --- | --- |
| Explore a sample 8A classroom with fictional students and scores | See assigned lessons and whether their quizzes are open |
| Create a class or assign a lesson with an optional deadline | Join a class with a class or assignment code |
| Open or close quizzes and change assignment settings | Watch the assigned video before opening its released quiz |
| Review rosters, scores, and the most-missed questions | Complete five questions and view the saved score |
| Read observation notebooks and leave feedback | Save observations and read teacher feedback |
| Allow retakes and archive assignments | View previous scores after a teacher permits a retake |

To follow one complete workflow:

1. Start **Teacher Demo**, create an assignment, and select **Open quiz**. Note its assignment code.
2. Switch to **Student Demo** using the banner in the **same tab**. Join with that code and open the lesson.
3. Watch the full video, record observations, select **Save notebook**, then open and complete the quiz.
4. Switch back to **Teacher Demo** to review the student's score and notebook, send feedback, or allow a retake.

The built-in **The Bohr model** assignment (`DE000001`) already has an open quiz and sample results. **Test pH indicators** demonstrates a closed quiz: its lesson remains available while quiz access stays locked.

Demo data is simulated and stored only in the current tab's session storage. Refreshing and switching roles preserve the workspace. A separate fresh tab has its own sample data, so custom demo class codes and links are **not shared between tabs or visitors**. Closing the tab ends that workspace. **Exit demo** returns to the sign-in page or underlying real account. Demo records never enter real classrooms, and demo workflows do not call Firebase Authentication or Firestore. The website and external videos still need an internet connection.

## Learning and classroom features

| Learning library | Classroom tools |
| --- | --- |
| Searchable videos, thumbnails, and honeycomb topic navigation | Separate teacher dashboard and student assignment list |
| Materials, safety guidance, procedures, and reading tables below each video | Class codes, enrollment, rosters, and assignment deadlines |
| Kyrgyz, Russian, and English interfaces and guides | Teacher-controlled quiz release, archiving, and retakes |
| Five-question quizzes for all 18 lessons | Scores, submission status, and previous attempts |
| Saved observation notebooks | Teacher notebook review and feedback |
| Downloadable HTML lesson sheets, printable to PDF | Administrator review of teacher-access requests |

For real assignments, the server checks trusted video durations, elapsed time, and signed completion receipts before accepting a quiz. These checks support the learning workflow; they cannot prove human attention. The portfolio demos simulate classroom records locally.

## Firebase and application architecture

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | HTML, CSS, JavaScript | Lessons, search, dashboards, localization, and chemistry visuals |
| Demo workspace | Browser session storage | Independent teacher/student sample workflows |
| Server | Node.js 24, Vercel Functions | Session verification, authorization, and classroom API |
| Authentication | Firebase Authentication, Google OAuth | Real Google accounts and verified identity |
| Database | Firestore Standard | Profiles, classrooms, assignments, submissions, notebooks, and feedback |
| Administration | Protected server API | Teacher-access approval and server-controlled roles |
| Delivery | GitHub main → Vercel | Automatic production deployments |

```mermaid
flowchart LR
    Visitor[Visitor] --> Demo[Browser-local demo workspace]
    User[Real account] --> Google[Google via Firebase Authentication]
    Google --> Server[Vercel server: verify identity and session]
    Server --> Roles[Role, ownership, and enrollment checks]
    Roles --> DB[(Firestore)]
```

Firestore client reads and writes are denied by the committed rules. The server uses Firebase Admin SDK credentials and enforces access on every classroom request. New real accounts are students by default; choosing Teacher requests approval. Profile edits cannot grant teacher or administrator access. Logout revokes refresh tokens and clears the Secure, HttpOnly session cookie.

## Run locally

Install **Node.js 24** and npm, then:

```sh
git clone https://github.com/MaahnoorRajan/chemistry-atlas.git
cd chemistry-atlas
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/?lang=en). Public lessons and browser-local demos can be explored without Firebase credentials. Real Google accounts require the Firebase configuration below. The development server also initializes the retained SQLite database for the legacy adapter; with `AUTH_PROVIDER=firebase`, real classroom records use the configured Firestore project. Use a separate development project to keep test records out of production.

## Set up real Google accounts with Firebase

1. Create your own Firebase project on **Spark**, register a web app, and enable the **Google** sign-in provider in Authentication.
2. Create the default Firestore database in production mode. This deployment uses Europe multi-region `eur3`; choose the location deliberately when creating your own database.
3. Copy `.env.example` to the ignored `.env.local` file for development. In Vercel, add the equivalent environment variables to the project's server settings:

   | Variable | Value or purpose |
   | --- | --- |
   | `AUTH_PROVIDER` | `firebase` |
   | `AUTH_MODE` | `google` |
   | `SITE_AUTH_ORIGIN` | Your canonical HTTPS website origin |
   | `FIREBASE_PROJECT_ID` | Your Firebase project ID |
   | `FIREBASE_API_KEY` | Public web app API key |
   | `FIREBASE_AUTH_DOMAIN` | Your project's Firebase authentication domain |
   | `FIREBASE_APP_ID` | Your registered web app ID |
   | `FIREBASE_SERVICE_ACCOUNT` | Confidential Admin SDK service-account JSON, server only |
   | `DEMO_SESSION_KEY` | A random server signing secret for retained server workflows |

4. Add your website's exact hostname to Firebase Authentication's **Authorized domains**. Add localhost only for local development. Test account sessions on an authorized HTTPS deployment; production cookies are Secure.
5. Review `firebase.json` and the project alias in `.firebaserc` before using your own project. Deploy the committed database rules with the official Firebase CLI:

   ```sh
   firebase login
   firebase deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID
   ```

6. Deploy to Vercel and test Google sign-in, refreshed sessions, logout, and private-record isolation. Environment changes require a new deployment. Bootstrap the first administrator only through trusted server tooling after verifying the owner's Google identity; subsequent teacher requests are reviewed under **Account → Teacher approvals**.

Firebase web configuration is public identification, not permission to read the database. The Admin SDK credential contains a private key: keep it in ignored local configuration and Vercel server secrets. Never put it in frontend files, `NEXT_PUBLIC_` variables, screenshots, or GitHub. No email/password signup, SMTP service, phone authentication, Cloud Functions, or billing upgrade is needed for this release. Real accounts remain subject to provider availability and free quotas; the demos remain independent.

See [deployment instructions](LAUNCH.md), [account roles](ACCOUNTS.md), [Firebase migration notes](docs/FIREBASE_MIGRATION.md), and [security reporting](SECURITY.md).

## Validation

```sh
npm run check
npm run build
node worker/local-demo.test.mjs
node worker/firebase.test.mjs
node worker/firestore.test.mjs
```

The build checks localized lesson/quiz consistency and imports the server under Vercel-compatible module-loading restrictions. Automated suites cover backend-independent demos, role boundaries, session exchange, CSRF, classroom ownership, duplicate submissions, notebook records, and video-receipt binding.

Live visitor testing on December 17–18, 2026 covered both fresh demos, assignment creation and enrollment, invalid-code recovery, a complete 4:35 video followed by a five-question quiz scored 5/5, score persistence after refresh, saved observations, teacher feedback, retake history, archiving, lesson-sheet download, language switching, and isolation between visitor tabs. The resulting class-list, deadline, and retake-result refresh fixes were deployed and retested. Final fresh demo dashboards showed no JavaScript console errors.

Live owner Google sign-in, profile save, refreshed sessions, and logout were also verified. Synthetic live Firestore records tested isolation across student and teacher identities. Two real Google accounts and full playback of every external video were not tested end to end.

## Project guide

| Path | Contents |
| --- | --- |
| `dist/` | Editable frontend source, lesson content, and public policy pages |
| `dist/local-demo.js` | Browser-local demo workspaces and simulated classroom API |
| `dist/firebase-auth.js` | Browser Google sign-in and server session exchange |
| `api/index.js` | Vercel entry point |
| `worker/firebase.mjs` | Server identity verification and account sessions |
| `worker/firestore.mjs` | Authorized Firestore classroom workflows |
| `worker/*.test.mjs` | Automated account, classroom, and demo checks |
| `worker/video-durations.json` | Trusted video-duration catalogue |
| `firestore.rules` / `firebase.json` | Database access rules and Firebase configuration |
| `docs/` | Project artwork and migration notes |
| `drizzle/`, `postgres/`, `supabase/` | Retained earlier SQLite/D1 and Supabase implementation |

Despite its name, `dist/` contains editable source. Generated `dist/server/`, dependencies, local credentials, and deployment metadata are ignored. Earlier adapters are retained for intentional rollback and are not used for production accounts when `AUTH_PROVIDER=firebase`.

## Project status and credits

Chemistry Atlas is an educational portfolio project, not an official ministry product or an endorsed national curriculum resource. Chemistry content and translations need educator review before formal classroom adoption. YouTube playback and captions depend on the publishers. Downloaded lesson sheets can be used offline; account synchronization requires internet access.

| Source | Contribution |
| --- | --- |
| [Experimentium](https://www.experimentium.org/) | Referenced videos and learning resources |
| [American Chemical Society](https://www.acs.org/education/activities/red-cabbage-indicator.html) | Red cabbage indicator activity reference |
| [LabXchange](https://www.labxchange.org/) | Educational-library and interface inspiration |
| [Kyrgyzstan STEM portal](https://stem.edu.gov.kg/) | Local educational context |
| [Vecteezy](https://www.vecteezy.com/) | Supplied atom illustration used in the brand mark |

Third-party materials retain their respective copyrights and licenses. This repository does not grant redistribution rights to those materials. No general open-source license has been assigned to the original code; contact the author about reuse.

**Created by [Maahnoor Rajan](https://github.com/MaahnoorRajan).**
