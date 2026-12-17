// Private application API. All reads and writes use the verified server identity.
export function createFirestoreApi({db,catalog,watchToken,watchAge,validDueDate,env}) {
  const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
  const fail=(error,status=400)=>json({error},status);
  const now=()=>new Date().toISOString();
  const newCode=()=>crypto.randomUUID().slice(0,8).toUpperCase();
  const ref=(collection,id)=>db.collection(collection).doc(id);
  const get=async(collection,id)=>{const doc=await ref(collection,id).get();return doc.exists?doc.data():null;};
  const list=async(collection,field,value,limit=200)=>{const snapshot=await db.collection(collection).where(field,'==',value).limit(limit).get();return snapshot.docs.map(d=>d.data());};
  const score=(video,answers)=>({score:answers.reduce((sum,a,i)=>sum+Number(a===catalog[video].keys[i]),0),total:catalog[video].keys.length});
  const name=user=>String(user.user_metadata?.atlas_name||'Student').slice(0,60);
  const studentKey=(code,uid)=>code+'_'+uid;
  const member=(room,user)=>({room_code:room.code,owner_id:room.owner_id,student_id:user.id,student_name:name(user)});
  const enroll=async(room,user)=>ref('members',studentKey(room.code,user.id)).set(member(room,user),{merge:true});
  return async function api(request,session,url) {
    const {user,role}=session;if(!role)return fail('signin',401);
    const teacher=role==='teacher',admin=user.app_metadata?.chemistry_atlas_admin===true;
    const endpoint=url.pathname.slice(5),post=request.method==='POST';
    if(!['GET','POST'].includes(request.method))return fail('invalid',405);
    if(post&&Number(request.headers.get('content-length')||0)>32768)return fail('invalid',413);
    let data={};if(post){try{const text=await request.text();if(text.length>32768)return fail('invalid',413);data=JSON.parse(text);}catch{return fail('invalid');}}
    if(endpoint==='teacher-request'&&post&&!teacher){
      const target=ref('teacher_requests',user.id);
      await db.runTransaction(async tx=>{const current=await tx.get(target);if(!current.exists)tx.create(target,{user_id:user.id,email:user.email,display_name:name(user),status:'pending',created_at:now()});});
      return json({saved:true});
    }
    if(endpoint.startsWith('admin-')){
      if(!admin)return fail('forbidden',403);
      if(endpoint==='admin-requests'&&!post)return json({requests:await list('teacher_requests','status','pending'),canApprove:true});
      if(endpoint==='admin-decision'&&post){
        if(!['approved','rejected'].includes(data.decision)||typeof data.userId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(data.userId))return fail('invalid');
        const application=ref('teacher_requests',data.userId),profile=ref('users',data.userId);
        const result=await db.runTransaction(async tx=>{const [a,u]=await Promise.all([tx.get(application),tx.get(profile)]);if(!a.exists||a.data().status!=='pending'||!u.exists)return false;
          if(data.decision==='approved')tx.update(profile,{role:'teacher'});tx.update(application,{status:data.decision,reviewed_by:user.id,reviewed_at:now()});return true;});
        return result?json({saved:true}):fail('notfound',404);
      }
      return fail('notfound',404);
    }
    if(endpoint==='rooms'){
      if(!teacher)return fail('forbidden',403);
      const rooms=await list('rooms','owner_id',user.id,50);
      if(!post){const members=await list('members','owner_id',user.id,500);return json({rooms:rooms.map(r=>({...r,students:members.filter(m=>m.room_code===r.code).length}))});}
      const className=typeof data.name==='string'?data.name.trim():'';
      if(!className||className.length>40)return fail('invalid');
      if(rooms.length>=50)return fail('limit',429);
      if(!rooms.some(r=>r.class_name===className)){const code=newCode();await ref('rooms',code).create({code,class_name:className,owner_id:user.id,created_at:now()});}
      return json({saved:true},201);
    }
    if(endpoint==='assignments'||endpoint==='teacher-overview'){
      if(!teacher)return fail('forbidden',403);
      const assignments=await list('assignments','owner_id',user.id);
      assignments.sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
      if(endpoint==='teacher-overview'){
        const [members,attempts]=await Promise.all([list('members','owner_id',user.id,500),list('attempts','owner_id',user.id,500)]);
        return json({name:name(user),students:new Set(members.map(m=>m.student_id)).size,
          assignments:assignments.map(a=>({...a,submissions:attempts.filter(t=>t.assignment_code===a.code).length})),
          recent:attempts.sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,6).map(t=>{const a=assignments.find(a=>a.code===t.assignment_code);return {student_name:t.student_name,created_at:t.created_at,code:a?.code,class_name:a?.class_name,video_id:a?.video_id};})});
      }
      if(!post)return json({assignments});
      const className=typeof data.name==='string'?data.name.trim():'';
      if(!className||className.length>40||!Object.hasOwn(catalog,data.videoId)||data.dueDate!=null&&!validDueDate(data.dueDate))return fail('invalid');
      if(assignments.length>=200)return fail('limit',429);
      const rooms=await list('rooms','owner_id',user.id,50);let room=rooms.find(r=>r.class_name===className);
      if(!room){if(rooms.length>=50)return fail('limit',429);const code=newCode();room={code,class_name:className,owner_id:user.id,created_at:now()};await ref('rooms',code).create(room);}
      const code=newCode(),assignment={code,class_name:className,room_code:room.code,owner_id:user.id,video_id:data.videoId,due_date:data.dueDate||null,quiz_open:0,archived:0,allow_late:0,created_at:now()};
      await ref('assignments',code).create(assignment);return json(assignment,201);
    }
    if(endpoint==='enroll'&&post){
      if(teacher)return fail('forbidden',403);
      const code=String(data.code||'').trim().toUpperCase();if(!/^[A-F0-9]{8}$/.test(code))return fail('notfound',404);
      const assignment=await get('assignments',code),room=await get('rooms',assignment?.room_code||code);
      if(!room||assignment?.archived)return fail('notfound',404);
      const memberships=await list('members','student_id',user.id,31);
      if(memberships.length>=30&&!memberships.some(m=>m.room_code===room.code))return fail('limit',429);
      await enroll(room,user);return json({saved:true,room:room.class_name});
    }
    if(endpoint==='student-overview'&&!post){
      if(teacher)return fail('forbidden',403);
      const [members,attempts,notes,history]=await Promise.all([list('members','student_id',user.id,30),list('attempts','student_id',user.id),list('notebooks','student_id',user.id),list('history','student_id',user.id)]);
      const rooms=[...new Set(members.map(m=>m.room_code))];
      const snapshot=rooms.length?await db.collection('assignments').where('room_code','in',rooms).limit(200).get():{docs:[]};
      return json({assignments:snapshot.docs.map(d=>{const a=d.data(),t=attempts.find(t=>t.assignment_code===a.code);return {...a,result:t?score(a.video_id,t.answers):null,notebook_saved:notes.find(n=>n.assignment_code===a.code)?.updated_at||null};}),
        history:history.map(h=>({...h,...score(h.video_id,h.answers)}))});
    }
    const code=url.searchParams.get('code')?.toUpperCase();
    if(!/^[A-F0-9]{8}$/.test(code||''))return fail('notfound',404);
    const assignment=await get('assignments',code);
    if(!assignment||teacher&&assignment.owner_id!==user.id)return fail('notfound',404);
    if(!Object.hasOwn(catalog,assignment.video_id))return fail('notfound',404);
    const ownKey=studentKey(code,user.id),quiz=catalog[assignment.video_id];
    if(endpoint==='assignment'&&!post){const {owner_id,...publicAssignment}=assignment;return json(publicAssignment);}
    if(['quiz-state','assignment-edit'].includes(endpoint)&&post){
      if(!teacher)return fail('forbidden',403);
      if(endpoint==='quiz-state'){
        if(typeof data.open!=='boolean'||assignment.archived&&data.open)return fail('invalid');
        await ref('assignments',code).update({quiz_open:Number(data.open)});return json({quiz_open:Number(data.open)});
      }
      if(typeof data.archived!=='boolean'||typeof data.allowLate!=='boolean'||data.dueDate!==null&&!validDueDate(data.dueDate))return fail('invalid');
      await ref('assignments',code).update({archived:Number(data.archived),allow_late:Number(data.allowLate),due_date:data.dueDate,...(data.archived?{quiz_open:0}:{})});return json({saved:true});
    }
    if(endpoint==='results'&&!post){
      if(!teacher)return fail('forbidden',403);const rows=await list('attempts','assignment_code',code,500);
      return json({attempts:rows.map(t=>({student_name:t.student_name,...score(assignment.video_id,t.answers)})),
        missed:quiz.keys.map((v,i)=>rows.filter(t=>t.answers[i]!==v).length),answered:quiz.keys.map(()=>rows.length),quiz_open:assignment.quiz_open,video_id:assignment.video_id});
    }
    if(endpoint==='roster'&&!post){
      if(!teacher)return fail('forbidden',403);
      const [members,attempts,notes]=await Promise.all([list('members','room_code',assignment.room_code,500),list('attempts','assignment_code',code,500),list('notebooks','assignment_code',code,500)]);
      return json({students:members.map(m=>{const t=attempts.find(t=>t.student_id===m.student_id),n=notes.find(n=>n.student_id===m.student_id);return {student_id:m.student_id,student_name:m.student_name,result:t?score(assignment.video_id,t.answers):null,cells:n?.cells||{},feedback:n?.feedback||'',updated_at:n?.updated_at||null};})});
    }
    if(endpoint==='retake'&&post){
      if(!teacher)return fail('forbidden',403);
      if(typeof data.studentId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(data.studentId))return fail('invalid');
      const target=ref('attempts',studentKey(code,data.studentId));
      await db.runTransaction(async tx=>{const a=await tx.get(target);if(a.exists){tx.create(db.collection('history').doc(),{...a.data(),video_id:assignment.video_id});tx.delete(target);}});return json({saved:true});
    }
    if(endpoint==='notebook'){
      const id=teacher?url.searchParams.get('student'):user.id;
      if(!id||!/^[A-Za-z0-9_-]{1,128}$/.test(id))return fail('invalid');
      const target=ref('notebooks',studentKey(code,id));
      if(!post){const n=await get('notebooks',studentKey(code,id));return json({cells:n?.cells||{},feedback:n?.feedback||'',updated_at:n?.updated_at||null});}
      if(teacher){if(typeof data.feedback!=='string'||data.feedback.length>2000)return fail('invalid');const n=await target.get();if(!n.exists)return fail('notfound',404);await target.update({feedback:data.feedback});return json({saved:true});}
      const cells=data.cells;
      if(!cells||typeof cells!=='object'||Array.isArray(cells)||Object.keys(cells).length>100||Object.entries(cells).some(([key,value])=>!quiz.readingKeys.includes(key)||typeof value!=='string'||value.length>160))return fail('invalid');
      await db.runTransaction(async tx=>{const previous=await tx.get(target);tx.set(target,{assignment_code:code,student_id:user.id,owner_id:assignment.owner_id,cells,feedback:previous.data()?.feedback||'',updated_at:now()});
        tx.set(ref('members',studentKey(assignment.room_code,user.id)),member({code:assignment.room_code,owner_id:assignment.owner_id},user),{merge:true});});
      return json({saved:true});
    }
    if(teacher)return fail('forbidden',403);
    if(post&&endpoint.startsWith('watch-')){
      if(assignment.archived)return fail('archived',403);if(!assignment.quiz_open)return fail('closed',403);
      if(endpoint==='watch-start'){await enroll({code:assignment.room_code,owner_id:assignment.owner_id},user);return json({token:await watchToken(user.id,env,code,'start')});}
      if(endpoint==='watch-check')return await watchAge(user.id,env,code,'finished',data.receipt)>=0?json({finished:true,video_id:assignment.video_id}):fail('watch',403);
      if(endpoint==='watch-finish'){
        if(data.videoId!==assignment.video_id||!Number.isFinite(data.duration)||Math.abs(data.duration-quiz.duration)>2||await watchAge(user.id,env,code,'start',data.token)<Math.max(0,quiz.duration*500-1500))return fail('watch',403);
        return json({receipt:await watchToken(user.id,env,code,'finished')});
      }
    }
    if(endpoint==='attempt'){
      if(!post){const t=await get('attempts',ownKey);return json(t?{saved:true,...score(assignment.video_id,t.answers)}:{saved:false});}
      if(await watchAge(user.id,env,code,'finished',data.receipt)<0)return fail('watch',403);
      if(!Array.isArray(data.answers)||data.answers.length!==quiz.keys.length||!data.answers.every(v=>Number.isInteger(v)&&v>=0&&v<=2))return fail('invalid');
      const result=await db.runTransaction(async tx=>{
        const [a,t]=await Promise.all([tx.get(ref('assignments',code)),tx.get(ref('attempts',ownKey))]);const current=a.data();
        if(!current||current.owner_id!==assignment.owner_id||current.video_id!==assignment.video_id)return 'notfound';
        if(current.archived)return 'archived';if(!current.quiz_open)return 'closed';if(t.exists)return 'duplicate';
        if(!current.allow_late&&current.due_date&&Date.now()>Date.parse(current.due_date+'T23:59:59+06:00'))return 'late';
        tx.create(ref('attempts',ownKey),{assignment_code:code,owner_id:current.owner_id,student_id:user.id,student_name:name(user),answers:data.answers,created_at:now()});
        tx.set(ref('members',studentKey(current.room_code,user.id)),member({code:current.room_code,owner_id:current.owner_id},user),{merge:true});return '';
      });return result?fail(result,result==='duplicate'?409:403):json({saved:true},201);
    }
    return fail('notfound',404);
  };
}
