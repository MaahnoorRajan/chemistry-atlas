import assert from 'node:assert/strict';
import {createFirebaseAccounts} from './firebase.mjs';
const users=new Map();let revoked='';
const identity={uid:'firebase-user-a',email:'a@example.test',email_verified:true,name:'Teacher Candidate',auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:'google.com'}};
const db={
  collection(name){
    assert.equal(name,'users');
    return {doc(id){return {
      id,
      async get(){return {exists:users.has(id),data:()=>users.get(id)};},
      async update(data){users.set(id,{...users.get(id),...data});}
    };}};
  },
  async runTransaction(fn){return fn({get:ref=>ref.get(),create(ref,data){assert.ok(!users.has(ref.id));users.set(ref.id,data);}});}
};
const auth={async verifyIdToken(token,revocation){assert.equal(revocation,true);if(token==='bad')throw Object.assign(Error(),{code:'auth/invalid-id-token'});return identity;},
  async verifySessionCookie(value,revocation){assert.equal(revocation,true);assert.equal(value,'trusted-session');return identity;},
  async createSessionCookie(token,options){assert.equal(options.expiresIn,604800000);return 'trusted-session';},async revokeRefreshTokens(uid){revoked=uid;},async updateUser(){}};
const service=createFirebaseAccounts({auth,db,env:{FIREBASE_PROJECT_ID:'atlas-test'}});
const request=(path,body,origin='https://atlas.test')=>new Request('https://atlas.test'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
async function login(token='valid',origin){const r=request('/account/firebase',{idToken:token,role:'teacher',admin:true},origin);return service.action(r,new URL(r.url));}
assert.equal((await login('valid','https://attacker.test')).status,403);
assert.equal((await login('bad')).status,401);
identity.auth_time-=600;assert.equal((await login()).status,401);identity.auth_time+=600;
identity.email_verified=false;assert.equal((await login()).status,401);identity.email_verified=true;
identity.firebase.sign_in_provider='anonymous';assert.equal((await login()).status,401);identity.firebase.sign_in_provider='google.com';
const success=await login();assert.equal(success.status,200);
assert.match(success.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/);
assert.equal(users.get(identity.uid).role,'student');assert.equal(users.get(identity.uid).admin,false);
const signedIn=new Request('https://atlas.test/',{headers:{Cookie:'__Host-atlas-firebase=trusted-session'}});
assert.equal((await service.session(signedIn)).role,'student');
users.set(identity.uid,{...users.get(identity.uid),role:'teacher',admin:true});
await login();assert.equal((await service.session(signedIn)).role,'teacher');
assert.equal((await service.session(signedIn)).user.app_metadata.chemistry_atlas_admin,true);
assert.equal((await service.session(new Request('https://atlas.test/'))).role,undefined);
const logout=new Request('https://atlas.test/account/logout?lang=en',{method:'POST',headers:{Origin:'https://atlas.test',Cookie:'__Host-atlas-firebase=trusted-session'}});
assert.equal((await service.action(logout,new URL(logout.url))).status,303);assert.equal(revoked,identity.uid);
console.log('PASS: Firebase session exchange, CSRF, token age, verified Google identity, server-owned roles, preserved approvals, and logout revocation');
