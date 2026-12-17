import worker, {quizCatalog,watchToken,watchAge,validDueDate} from '../dist/server/index.js';
import { database } from '../worker/postgres.mjs';
import {firebaseServices} from '../worker/firebase.mjs';
import {createFirestoreApi} from '../worker/firestore.mjs';

let db;
export default {
 async fetch(request) {
  const env={...process.env};
  if(env.AUTH_PROVIDER==='firebase'){
    const path=new URL(request.url).pathname;
    if(['/', '/index.html'].includes(path)||path.startsWith('/account/')||path.startsWith('/api/')&&path!=='/api/firebase-config'){
      try {
        env.FIREBASE=firebaseServices(env);
        env.FIREBASE_API=createFirestoreApi({db:env.FIREBASE.db,catalog:quizCatalog,watchToken,watchAge,validDueDate,env});
      } catch { /* Public pages and browser demos must remain available during account outages. */ }
    }
  } else if(env.DATABASE_URL) {db ||= database(env.DATABASE_URL);env.DB=db;}
  return worker.fetch(request,env);
 }
};
