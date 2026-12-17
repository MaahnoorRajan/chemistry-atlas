import assert from 'node:assert/strict';
import {createFirestoreApi} from './firestore.mjs';
import worker,{quizCatalog,watchToken,watchAge,validDueDate} from '../dist/server/index.js';

// Transactional fixture: exercises authorization and API behavior without cloud writes.
function memoryFirestore(){
 const rows=new Map();let tail=Promise.resolve();
 const snap=(id)=>({exists:rows.has(id),data:()=>structuredClone(rows.get(id))});
 const collection=name=>({
  doc(id=crypto.randomUUID()){
   const path=name+'/'+id;
   return {id,path,get:async()=>snap(path),create:async data=>{assert.ok(!rows.has(path));rows.set(path,structuredClone(data));},
    update:async data=>{assert.ok(rows.has(path));rows.set(path,{...rows.get(path),...structuredClone(data)});},
    set:async(data,options)=>rows.set(path,{...(options?.merge?rows.get(path):{}),...structuredClone(data)})};
  },
  where(field,operator,value){
   const query={limit(n){this.n=n;return this;},async get(){return {docs:[...rows].filter(([key,row])=>key.startsWith(name+'/')&&(operator==='in'?value.includes(row[field]):row[field]===value)).slice(0,this.n||Infinity).map(([key])=>snap(key))};}};return query;
  }
 });
 return {rows,collection,runTransaction(callback){
   const result=tail.then(async()=>{const writes=[];const value=await callback({get:ref=>ref.get(),create:(ref,data)=>writes.push(()=>ref.create(data)),set:(ref,data,options)=>writes.push(()=>ref.set(data,options)),update:(ref,data)=>writes.push(()=>ref.update(data)),delete:ref=>writes.push(()=>rows.delete(ref.path))});for(const write of writes)await write();return value;});tail=result.catch(()=>{});return result;
 }};
}
const db=memoryFirestore(), env={DEMO_SESSION_KEY:'local-fixture-secret-never-deploy'};
const api=createFirestoreApi({db,catalog:quizCatalog,watchToken,watchAge,validDueDate,env});
const identity=(id,role='student',admin=false)=>({role,cookies:[],user:{id,email:id+'@example.test',user_metadata:{atlas_name:id},app_metadata:{chemistry_atlas_admin:admin}}});
const teacherA=identity('teacher-a','teacher'),teacherB=identity('teacher-b','teacher'),studentA=identity('student-a'),studentB=identity('student-b');
async function call(session,path,data){
 const request=new Request('https://atlas.test/api/'+path,{method:data?'POST':'GET',...(data?{body:JSON.stringify(data)}:{})});
 const result=await api(request,session,new URL(request.url));return {status:result.status,...await result.json()};
}
assert.equal((await call({cookies:[]},'assignments')).status,401);
assert.equal((await call(studentA,'assignments')).status,403);
const video=Object.keys(quizCatalog)[0];
const a=await call(teacherA,'assignments',{name:'8A',videoId:video,dueDate:null});assert.equal(a.status,201);
assert.equal((await call(teacherB,'assignment?code='+a.code)).status,404);
assert.equal((await call(teacherB,'results?code='+a.code)).status,404);
assert.equal((await call(studentB,'roster?code='+a.code)).status,403);
assert.equal((await call(studentA,'quiz-state?code='+a.code,{open:true})).status,403);
assert.equal((await call(studentA,'enroll',{code:'BAD'})).status,404);
await call(studentA,'enroll',{code:a.code});
assert.equal((await call(studentA,'student-overview')).assignments.length,1);
assert.equal((await call(studentB,'student-overview')).assignments.length,0);
assert.equal((await call(studentA,'watch-start?code='+a.code,{})).error,'closed');
await call(teacherA,'quiz-state?code='+a.code,{open:true});
const start=await call(studentA,'watch-start?code='+a.code,{});
assert.equal((await call(studentA,'watch-finish?code='+a.code,{token:start.token,videoId:video,duration:1})).error,'watch');
const validReceipt=await watchToken(studentA.user.id,env,a.code,'finished');
assert.equal((await call(studentB,'attempt?code='+a.code,{receipt:validReceipt,answers:quizCatalog[video].keys})).error,'watch');
const [one,two]=await Promise.all([call(studentA,'attempt?code='+a.code,{receipt:validReceipt,answers:quizCatalog[video].keys}),call(studentA,'attempt?code='+a.code,{receipt:validReceipt,answers:quizCatalog[video].keys})]);
assert.deepEqual([one.status,two.status].sort(),[201,409]);
assert.equal((await call(studentA,'attempt?code='+a.code)).score,5);
assert.equal((await call(studentB,'attempt?code='+a.code+'&student=student-a')).saved,false);
const readingKey=quizCatalog[video].readingKeys[0];
assert.equal((await call(studentA,'notebook?code='+a.code,{cells:{[readingKey]:'Private observation'}})).saved,true);
assert.deepEqual((await call(studentB,'notebook?code='+a.code+'&student=student-a')).cells,{});
assert.equal((await call(teacherB,'notebook?code='+a.code+'&student=student-a')).status,404);
await call(teacherA,'notebook?code='+a.code+'&student=student-a',{feedback:'Good observation'});
assert.equal((await call(studentA,'notebook?code='+a.code)).feedback,'Good observation');
assert.equal((await call(teacherA,'roster?code='+a.code)).students[0].result.score,5);
await call(teacherA,'retake?code='+a.code,{studentId:'student-a'});
assert.equal((await call(studentA,'attempt?code='+a.code)).saved,false);
assert.equal((await call(studentA,'student-overview')).history.length,1);
await call(teacherA,'assignment-edit?code='+a.code,{archived:true,allowLate:false,dueDate:null});
assert.equal((await call(studentA,'attempt?code='+a.code,{receipt:validReceipt,answers:quizCatalog[video].keys})).error,'archived');
assert.equal((await call(studentA,'admin-requests')).status,403);
await db.collection('users').doc(studentA.user.id).create({role:'student',admin:false});
await call(studentA,'teacher-request',{});
assert.equal((await call(studentA,'admin-decision',{userId:studentA.user.id,decision:'approved'})).status,403);
const admin=identity('site-owner','teacher',true);
await call(admin,'admin-decision',{userId:studentA.user.id,decision:'approved'});
assert.equal((await db.collection('users').doc(studentA.user.id).get()).data().role,'teacher');
const services={session:async()=>studentA};
const bridge={...env,AUTH_PROVIDER:'firebase',FIREBASE:services,FIREBASE_API:api};
const forbidden=await worker.fetch(new Request('https://atlas.test/api/teacher-request',{method:'POST',headers:{Origin:'https://attacker.test'},body:'{}'}),bridge);
assert.equal(forbidden.status,403);
const profile=await worker.fetch(new Request('https://atlas.test/api/profile'),bridge);assert.equal((await profile.json()).name,'student-a');
const publicPage=await worker.fetch(new Request('https://atlas.test/?lang=en'),{AUTH_PROVIDER:'firebase'});
assert.equal(publicPage.status,200);assert.match(await publicPage.text(),/data-auth-provider="firebase"/);
console.log('PASS: Firestore classroom workflows, concurrent duplicate protection, private records across accounts, role approval, video receipt binding, CSRF, and public outage fallback');
