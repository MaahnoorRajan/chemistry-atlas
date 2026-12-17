/* Portfolio demos are simulated in this tab. They never call an account or database service. */
(() => {
  const key = 'atlas-local-demo-v1';
  let state;
  try { state = JSON.parse(sessionStorage.getItem(key)); } catch {}
  const save = () => { try { sessionStorage.setItem(key, JSON.stringify(state)); } catch {} };
  const now = () => new Date().toISOString();
  const code = () => crypto.randomUUID().slice(0,8).toUpperCase();
  const seed = () => ({role:'', rooms:[{code:'C1A55001',class_name:'8A'}],
    assignments:[{code:'DE000001',room_code:'C1A55001',class_name:'8A',video_id:'4TlaSEUIjuA',quiz_open:1,archived:0,allow_late:1,due_date:null},
      {code:'DE000002',room_code:'C1A55001',class_name:'8A',video_id:'jNfgGh-aL2g',quiz_open:0,archived:0,allow_late:1,due_date:null}],
    members:[{student_id:'sample-a',student_name:'Aida',room_code:'C1A55001'}, {student_id:'sample-b',student_name:'Bek',room_code:'C1A55001'},
      {student_id:'demo-student',student_name:'Demo Student',room_code:'C1A55001'}], attempts:[], notes:{}, history:[], watches:{}, seeded:false});
  const activate = () => {
    if (!['teacher','student'].includes(state?.role)) return;
    document.body.dataset.role=state.role;
    document.body.dataset.account='local-demo-'+state.role;
    document.body.dataset.demo='true';
  };
  activate();
  document.addEventListener('submit',event => {
    const form=event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const target=new URL(form.action,location.href);
    if (target.origin!==location.origin) return;
    if (target.pathname==='/demo/start') {
      event.preventDefault();
      state ||= seed();
      state.role=target.searchParams.get('as')==='teacher'?'teacher':'student'; save();
      location.assign('/?'+new URLSearchParams({lang:target.searchParams.get('lang')||'en', [state.role==='teacher'?'dashboard':'student']:'1'}));
    } else if (target.pathname==='/demo/end' || target.pathname==='/account/logout' && state?.role) {
      event.preventDefault(); state.role=''; save();
      location.assign('/?'+new URLSearchParams({lang:target.searchParams.get('lang')||'en',auth:'login'}));
    } else if (target.pathname==='/account/google' && state?.role) {
      state.role=''; save();
    }
  },true);
  const originalFetch=window.fetch.bind(window);
  window.fetch=async(input,options={}) => {
    const url=new URL(typeof input==='string'?input:input.url,location.href);
    if (!state?.role || url.origin!==location.origin || !url.pathname.startsWith('/api/')) return originalFetch(input,options);
    let data={};
    try { data=JSON.parse(options.body||'{}'); } catch { return Response.json({error:'invalid'},{status:400}); }
    const post=(options.method||'GET').toUpperCase()==='POST';
    const endpoint=url.pathname.slice(5), assignment=state.assignments.find(a=>a.code===url.searchParams.get('code')?.toUpperCase());
    const teacher=state.role==='teacher', studentId='demo-student';
    const response=(value,status=200)=>{save();return Response.json(value,{status});};
    const fail=(error,status=400)=>response({error},status);
    const score=(video,answers)=>{const keys=questionsFor(video,'en').map(q=>q[2]);return {score:answers.reduce((sum,a,i)=>sum+Number(a===keys[i]),0),total:keys.length};};
    if (!state.seeded) {
      const keys=questionsFor(state.assignments[0].video_id,'en').map(q=>q[2]);
      state.attempts=[{assignment_code:'DE000001',student_id:'sample-a',student_name:'Aida',answers:keys,created_at:now()},
        {assignment_code:'DE000001',student_id:'sample-b',student_name:'Bek',answers:keys.map((v,i)=>i?(v):((v+1)%3)),created_at:now()}];
      state.seeded=true;
    }
    const attempts=a=>state.attempts.filter(t=>t.assignment_code===a.code);
    const memberRooms=()=>state.members.filter(m=>m.student_id===studentId).map(m=>m.room_code);
    if(endpoint==='profile')return response({name:teacher?'Demo Teacher':'Demo Student',email:'',role:state.role,admin:false});
    if(endpoint.startsWith('admin-')||endpoint==='teacher-request')return fail('forbidden',403);
    if(endpoint==='teacher-overview')return teacher?response({name:'Demo Teacher',students:state.members.length,
      assignments:state.assignments.map(a=>({...a,submissions:attempts(a).length})),
      recent:state.attempts.slice(-6).reverse().map(t=>({...state.assignments.find(a=>a.code===t.assignment_code),...t}))}):fail('forbidden',403);
    if(endpoint==='rooms') {
      if(!teacher)return fail('forbidden',403);
      if(post){if(!data.name?.trim()||data.name.length>40)return fail('invalid');state.rooms.push({code:code(),class_name:data.name.trim()});}
      return response(post?{saved:true}:{rooms:state.rooms.map(r=>({...r,students:state.members.filter(m=>m.room_code===r.code).length}))});
    }
    if(endpoint==='assignments'){
      if(!teacher)return fail('forbidden',403);
      if(!post)return response({assignments:state.assignments});
      if(!data.name?.trim()||data.name.length>40||!atlasVideos.some(v=>v.id===data.videoId))return fail('invalid');
      let room=state.rooms.find(r=>r.class_name===data.name.trim());
      if(!room)state.rooms.push(room={code:code(),class_name:data.name.trim()});
      const a={code:code(),class_name:room.class_name,room_code:room.code,video_id:data.videoId,quiz_open:0,due_date:data.dueDate||null,archived:0,allow_late:0};
      state.assignments.unshift(a);return response(a,201);
    }
    if(endpoint==='student-overview')return teacher?fail('forbidden',403):response({assignments:state.assignments.filter(a=>memberRooms().includes(a.room_code)).map(a=>{
      const attempt=attempts(a).find(t=>t.student_id===studentId);return {...a,result:attempt?score(a.video_id,attempt.answers):null,notebook_saved:state.notes[a.code+':'+studentId]?.updated_at||null};}),history:state.history.filter(t=>t.student_id===studentId).map(t=>({...t,...score(t.video_id,t.answers)}))});
    if(endpoint==='enroll'){
      if(teacher)return fail('forbidden',403);
      const roomCode=state.assignments.find(a=>a.code===data.code?.toUpperCase())?.room_code||data.code?.toUpperCase();
      const room=state.rooms.find(r=>r.code===roomCode);if(!room)return fail('notfound',404);
      if(!state.members.some(m=>m.room_code===roomCode&&m.student_id===studentId))state.members.push({room_code:roomCode,student_id:studentId,student_name:'Demo Student'});
      return response({saved:true,room:room.class_name});
    }
    if(!assignment)return fail('notfound',404);
    if(endpoint==='assignment')return response(assignment);
    if(endpoint==='quiz-state') {if(!teacher)return fail('forbidden',403);if(typeof data.open!=='boolean')return fail('invalid');assignment.quiz_open=Number(data.open);return response({quiz_open:assignment.quiz_open});}
    if(endpoint==='assignment-edit'){if(!teacher)return fail('forbidden',403);Object.assign(assignment,{due_date:data.dueDate,archived:Number(data.archived),allow_late:Number(data.allowLate)});if(assignment.archived)assignment.quiz_open=0;return response({saved:true});}
    if(endpoint==='results'){
      if(!teacher)return fail('forbidden',403);
      const keys=questionsFor(assignment.video_id,'en').map(q=>q[2]), rows=attempts(assignment);
      return response({attempts:rows.map(t=>({student_name:t.student_name,...score(assignment.video_id,t.answers)})),missed:keys.map((v,i)=>rows.filter(t=>t.answers[i]!==v).length),answered:keys.map(()=>rows.length),quiz_open:assignment.quiz_open,video_id:assignment.video_id});
    }
    if(endpoint==='roster')return teacher?response({students:state.members.filter(m=>m.room_code===assignment.room_code).map(m=>{const t=attempts(assignment).find(t=>t.student_id===m.student_id);return {...m,result:t?score(assignment.video_id,t.answers):null,cells:{},...state.notes[assignment.code+':'+m.student_id]};})}):fail('forbidden',403);
    if(endpoint==='retake'){
      if(!teacher)return fail('forbidden',403);const t=attempts(assignment).find(t=>t.student_id===data.studentId);
      if(t){state.history.push({...t,video_id:assignment.video_id});state.attempts=state.attempts.filter(a=>a!==t);}return response({saved:true});
    }
    if(endpoint==='notebook'){
      const id=teacher?url.searchParams.get('student'):studentId;if(!id)return fail('invalid');
      const key=assignment.code+':'+id, note=state.notes[key]||{cells:{},feedback:'',updated_at:null};
      if(post){if(teacher)note.feedback=String(data.feedback||'').slice(0,2000);else note.cells=data.cells||{};note.updated_at=now();state.notes[key]=note;}
      return response(post?{saved:true}:note);
    }
    if(teacher)return fail('forbidden',403);
    if(endpoint.startsWith('watch-')){
      if(!assignment.quiz_open)return fail('closed',403);
      if(endpoint==='watch-start'){state.watches[assignment.code]={token:code()};return response(state.watches[assignment.code]);}
      const watch=state.watches[assignment.code];
      if(endpoint==='watch-finish'&&watch?.token===data.token){watch.receipt=code();return response({receipt:watch.receipt});}
      if(endpoint==='watch-check'&&watch?.receipt===data.receipt)return response({finished:true,video_id:assignment.video_id});
      return fail('watch',403);
    }
    if(endpoint==='attempt'){
      const previous=attempts(assignment).find(t=>t.student_id===studentId);
      if(!post)return response(previous?{saved:true,...score(assignment.video_id,previous.answers)}:{saved:false});
      if(previous)return fail('duplicate',409);
      if(!assignment.quiz_open)return fail('closed',403);
      if(assignment.archived)return fail('archived',403);
      if(!state.watches[assignment.code]?.receipt||data.receipt!==state.watches[assignment.code].receipt)return fail('watch',403);
      if(!Array.isArray(data.answers)||data.answers.length!==5||data.answers.some(a=>!Number.isInteger(a)||a<0||a>2))return fail('invalid');
      state.attempts.push({assignment_code:assignment.code,student_id:studentId,student_name:'Demo Student',answers:data.answers,created_at:now()});return response({saved:true},201);
    }
    return fail('notfound',404);
  };
})();
