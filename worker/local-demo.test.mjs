import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=await readFile(new URL('../dist/local-demo.js',import.meta.url),'utf8');
const content=await Promise.all(['content','lab-sheets','lesson-details','atlas'].map(name=>readFile(new URL('../dist/'+name+'.js',import.meta.url),'utf8')));
function browser(storage=new Map()) {
  const events={}; let network=0;
  class Form { constructor(action){this.action=action;} }
  const context={URL,URLSearchParams,Response,crypto,HTMLFormElement:Form,location:{href:'https://atlas.test/?lang=en',origin:'https://atlas.test',assign(value){this.next=value;}},
    sessionStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},document:{body:{dataset:{}},addEventListener:(name,fn)=>events[name]=fn}};
  context.window={fetch:()=>{network++;throw new Error('Backend intentionally unavailable');}};
  vm.createContext(context); vm.runInContext(source,context); vm.runInContext(content.join('\n'),context);
  return {context,storage,network:()=>network,async api(endpoint,data){const result=await context.window.fetch('/api/'+endpoint,data?{method:'POST',body:JSON.stringify(data)}:{});return {status:result.status,...await result.json()};},
    start(role){let prevented=false;events.submit({target:new Form('https://atlas.test/demo/start?lang=en&as='+role),preventDefault(){prevented=true;}});assert.ok(prevented);}};
}
const guest=browser(); guest.start('teacher');
let teacher=browser(guest.storage);
assert.equal(teacher.context.document.body.dataset.role,'teacher');
assert.equal((await teacher.api('teacher-overview')).assignments.length,2);
assert.equal((await teacher.api('results?code=DE000001')).attempts.length,2);
const created=await teacher.api('assignments',{name:'9B',videoId:'4TlaSEUIjuA'});
assert.equal(created.status,201);
assert.equal((await teacher.api('rooms')).rooms.length,2);
await teacher.api('quiz-state?code='+created.code,{open:true});
teacher.start('student'); const student=browser(guest.storage);
assert.equal((await student.api('teacher-overview')).status,403);
assert.equal((await student.api('enroll',{code:created.code})).saved,true);
assert.ok((await student.api('student-overview')).assignments.some(a=>a.code===created.code));
assert.equal((await student.api('assignment?code=BAD')).status,404);
assert.equal((await student.api('attempt?code='+created.code,{answers:[0,0,0,0,0]})).error,'watch');
const start=await student.api('watch-start?code='+created.code,{});
const finish=await student.api('watch-finish?code='+created.code,{token:start.token});
await student.api('notebook?code='+created.code,{cells:{'0-0':'Observation'}});
assert.equal((await student.api('attempt?code='+created.code,{receipt:finish.receipt,answers:[0,0,0,0,0]})).saved,true);
const refreshed=browser(guest.storage);
assert.equal((await refreshed.api('notebook?code='+created.code)).cells['0-0'],'Observation');
assert.equal((await refreshed.api('attempt?code='+created.code)).saved,true);
refreshed.start('teacher');teacher=browser(guest.storage);
assert.equal((await teacher.api('results?code='+created.code)).attempts.length,1);
assert.equal((await teacher.api('roster?code='+created.code)).students.length,1);
await teacher.api('retake?code='+created.code,{studentId:'demo-student'});
assert.equal((await teacher.api('results?code='+created.code)).attempts.length,0);
const other=browser();other.start('student');
assert.equal((await browser(other.storage).api('assignment?code='+created.code)).status,404);
for(const b of [guest,teacher,student,refreshed,other])assert.equal(b.network(),0);
const worker=(await import('../dist/server/index.js')).default;
const page=await worker.fetch(new Request('https://atlas.test/?lang=en'),{});
assert.equal(page.status,200);assert.match(await page.text(),/local-demo.js\?v=/);
assert.equal((await worker.fetch(new Request('https://atlas.test/local-demo.js'),{})).status,200);
console.log('PASS: independent demos, role controls, classroom workflow, refresh, visitor isolation, and public page with no backend');
