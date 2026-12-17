// Server-only Firebase integration. Never include credentials in the asset build.
import {initializeApp, cert, getApps} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';

const sessionName='__Host-atlas-firebase';
const maxAge=7*24*60*60;
const readCookie=(request,name)=>(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
const sessionCookie=(value,age=maxAge)=>`${sessionName}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const redirect=(url,cookies=[])=>{const r=new Response(null,{status:303,headers:{Location:url,'Cache-Control':'no-store'}});for(const c of cookies)r.headers.append('Set-Cookie',c);return r;};
const sameOrigin=(request,url)=>request.headers.get('origin')===url.origin&&request.headers.get('sec-fetch-site')!=='cross-site';

export function firebaseServices(env) {
  const credentials=JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
  if(credentials.project_id!==env.FIREBASE_PROJECT_ID)throw new Error('Firebase project configuration mismatch');
  const app=getApps().find(a=>a.name==='chemistry-atlas')||initializeApp({credential:cert(credentials),projectId:env.FIREBASE_PROJECT_ID},'chemistry-atlas');
  return createFirebaseAccounts({auth:getAuth(app),db:getFirestore(app),env});
}

export function createFirebaseAccounts({auth,db,env}) {
  const config={apiKey:env.FIREBASE_API_KEY,authDomain:env.FIREBASE_AUTH_DOMAIN,projectId:env.FIREBASE_PROJECT_ID,appId:env.FIREBASE_APP_ID};
  async function session(request) {
    const value=readCookie(request,sessionName);
    if(!value)return {cookies:[]};
    try {
      const decoded=await auth.verifySessionCookie(value,true);
      if(!decoded.email_verified||decoded.firebase?.sign_in_provider!=='google.com')return {cookies:[]};
      const profile=await db.collection('users').doc(decoded.uid).get();
      if(!profile.exists)return {cookies:[]};
      const data=profile.data();
      const role=data.role==='teacher'?'teacher':'student';
      return {role,cookies:[],firebase:true,uid:decoded.uid,user:{id:decoded.uid,email:decoded.email,user_metadata:{atlas_name:data.name||decoded.name||''},
        app_metadata:{chemistry_atlas_role:role,chemistry_atlas_admin:data.admin===true}}};
    } catch(error) {
      const invalid=['auth/session-cookie-expired','auth/session-cookie-revoked','auth/invalid-session-cookie','auth/user-disabled','auth/user-not-found','auth/argument-error'].includes(error.code);
      return {cookies:[],unavailable:!invalid};
    }
  }
  async function action(request,url) {
    const lang=['en','ru','ky'].includes(url.searchParams.get('lang'))?url.searchParams.get('lang'):'en';
    if(request.method!=='POST')return new Response(null,{status:405});
    if(!sameOrigin(request,url))return json({error:'forbidden'},403);
    if(url.pathname==='/account/logout') {
      const current=await session(request);
      if(current.uid)await auth.revokeRefreshTokens(current.uid);
      return redirect('/?lang='+lang,[sessionCookie('',0)]);
    }
    if(url.pathname==='/account/firebase') {
      try {
        const data=await request.json();
        if(typeof data.idToken!=='string'||data.idToken.length>10000)return json({error:'invalid'},400);
        const decoded=await auth.verifyIdToken(data.idToken,true);
        if(!decoded.email_verified||decoded.firebase?.sign_in_provider!=='google.com'||Math.abs(Date.now()/1000-decoded.auth_time)>300)return json({error:'credentials'},401);
        const ref=db.collection('users').doc(decoded.uid);
        await db.runTransaction(async tx=>{
          const existing=await tx.get(ref);
          if(!existing.exists)tx.create(ref,{name:String(decoded.name||'').slice(0,60),email:decoded.email,role:'student',admin:false,created_at:new Date().toISOString()});
        });
        const profile=(await ref.get()).data();
        const teacherPending=data.preferredRole==='teacher'&&profile.role!=='teacher';
        if(teacherPending){
          const application=db.collection('teacher_requests').doc(decoded.uid);
          await db.runTransaction(async tx=>{const existing=await tx.get(application);if(!existing.exists)tx.create(application,{user_id:decoded.uid,email:decoded.email,display_name:profile.name,status:'pending',created_at:new Date().toISOString()});});
        }
        const value=await auth.createSessionCookie(data.idToken,{expiresIn:maxAge*1000});
        const response=json({saved:true,role:profile.role,teacherPending});response.headers.append('Set-Cookie',sessionCookie(value));
        // Clear obsolete Supabase/demo cookies; a real sign-in must not inherit a server demo.
        for(const name of ['__Host-atlas-demo','__Host-atlas-access','__Host-atlas-refresh'])response.headers.append('Set-Cookie',`${name}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`);
        return response;
      } catch(error) {return json({error:error.code?.startsWith('auth/')?'credentials':'unavailable'},error.code?.startsWith('auth/')?401:503);}
    }
    if(url.pathname==='/account/profile') {
      const current=await session(request);if(!current.uid)return json({error:'signin'},401);
      const form=await request.formData(),name=String(form.get('name')||'').trim();
      if(!name||name.length>60)return redirect('/?lang='+lang+'&auth=profile&status=invalid');
      await db.collection('users').doc(current.uid).update({name});
      await auth.updateUser(current.uid,{displayName:name});
      return redirect('/?lang='+lang+'&auth=profile&status=saved');
    }
    return redirect('/?lang='+lang+'&auth=login&status=googleSetup');
  }
  return {session,action,config,auth,db};
}
