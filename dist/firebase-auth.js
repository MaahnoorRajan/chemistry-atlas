// Loaded only when Google sign-in is requested; demos have no Firebase dependency.
(() => {
  let sdk;
  const load=()=>sdk ||= Promise.all([
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js'),
    fetch('/api/firebase-config').then(async response=>{if(!response.ok)throw Error('setup');return response.json();})
  ]);
  if(document.body.dataset.authProvider==='firebase'&&new URLSearchParams(location.search).has('auth'))load().catch(()=>{sdk=null;});
  document.addEventListener('submit',async event=>{
    const form=event.target;
    if(!(form instanceof HTMLFormElement))return;
    const url=new URL(form.action,location.href);
    if(url.origin!==location.origin||url.pathname!=='/account/google'||document.body.dataset.authProvider!=='firebase')return;
    event.preventDefault();
    const button=form.querySelector('button');button.disabled=true;
    const lang=new URLSearchParams(location.search).get('lang')||'en';
    let message=form.querySelector('[role=status]');
    if(!message){message=document.createElement('p');message.setAttribute('role','status');form.append(message);}
    try {
      const [appSDK,authSDK,config]=await load();
      const app=appSDK.getApps()[0]||appSDK.initializeApp(config);
      const auth=authSDK.getAuth(app);
      await authSDK.setPersistence(auth,authSDK.inMemoryPersistence);
      const provider=new authSDK.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
      const result=await authSDK.signInWithPopup(auth,provider);
      const response=await fetch('/account/firebase?lang='+lang,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:await result.user.getIdToken(),preferredRole:url.searchParams.get('as')})});
      await authSDK.signOut(auth);
      if(!response.ok)throw Error('session');
      const account=await response.json();
      try {const demo=JSON.parse(sessionStorage.getItem('atlas-local-demo-v1'));if(demo){demo.role='';sessionStorage.setItem('atlas-local-demo-v1',JSON.stringify(demo));}}catch{}
      const destination={lang};
      for(const key of ['quiz','class','video'])if(url.searchParams.has(key))destination[key]=url.searchParams.get(key);
      if(account.teacherPending)Object.assign(destination,{auth:'profile',status:'teacherPending'});
      else if(!destination.quiz&&!destination.video)destination[account.role==='teacher'?'dashboard':'student']='1';
      location.assign('/?'+new URLSearchParams(destination));
    } catch(error) {
      const cancelled=['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(error.code);
      const messages={en:cancelled?'Sign-in was cancelled. You can try again.':'Google sign-in could not be completed. Please try again, or explore a demo.',
        ru:cancelled?'Вход отменён. Попробуйте снова.':'Не удалось войти через Google. Попробуйте снова или откройте демо.',
        ky:cancelled?'Кирүү токтотулду. Кайра аракет кылыңыз.':'Google аркылуу кирүү ишке ашкан жок. Кайра аракет кылыңыз же демону ачыңыз.'};
      message.textContent=messages[lang]||messages.en;
    } finally {button.disabled=false;}
  });
})();
