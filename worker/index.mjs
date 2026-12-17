export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const currentSession = () => env.AUTH_PROVIDER === 'firebase' ?
      (env.FIREBASE ? env.FIREBASE.session(request) : Promise.resolve({cookies:[],unavailable:true})) : siteSession(request,env);
    if (url.pathname === '/api/firebase-config' && request.method === 'GET') {
      return env.AUTH_PROVIDER === 'firebase' ? json({apiKey:env.FIREBASE_API_KEY,authDomain:env.FIREBASE_AUTH_DOMAIN,projectId:env.FIREBASE_PROJECT_ID,appId:env.FIREBASE_APP_ID}) : json({error:'unavailable'},503);
    }
    if (url.pathname.startsWith('/account/') && env.AUTH_PROVIDER === 'firebase') {
      try { return env.FIREBASE ? await env.FIREBASE.action(request,url) : json({error:'unavailable'},503); }
      catch { return json({error:'unavailable'},503); }
    }
    if (url.pathname.startsWith('/demo/')) return demoAction(request, env, url);
    if (url.pathname === '/account/callback' && request.method === 'GET') return accountCallback(request, env, url);
    if (url.pathname.startsWith('/account/')) return accountAction(request, env, url);
    if (url.pathname.startsWith('/api/')) {
      if (!sameOrigin(request, url)) return json({ error:'forbidden' }, 403);
      const session = await currentSession();
      try {
        if (session.unavailable) return json({ error:'unavailable' }, 503);
        const response = url.pathname === '/api/profile' && request.method === 'GET' ?
          (session.role ? json({ name: accountName(session.user), email: session.user.email, role: session.role, admin:!session.demo&&session.user.app_metadata?.chemistry_atlas_admin===true }) : json({ error:'signin' }, 401)) :
          env.AUTH_PROVIDER === 'firebase' ? await env.FIREBASE_API(request,session,url) : await classroom(request, env, session, url);
        return withCookies(response, session.cookies);
      } catch { return withCookies(json({ error:'unavailable' }, 503), session.cookies); }
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    const asset = Object.hasOwn(assets, url.pathname) && assets[url.pathname];
    if (asset) {
      const body = request.method === 'HEAD' ? null :
        asset.base64 ? Uint8Array.from(atob(asset.base64), char => char.charCodeAt(0)) : asset.body;
      return new Response(body, { headers: { 'Content-Type': asset.type, 'Cache-Control': 'no-cache' } });
    }
    if (!['/', '/index.html'].includes(url.pathname)) return new Response('Not found', { status: 404 });

    const session = await currentSession();
    const role = session.role || '';
    const account = session.demo ? 'demo-' + session.demo.id + '-' + role :
      role && /^[A-Za-z0-9_-]{1,128}$/.test(session.user.id) ? session.user.id : '';
    const body = page.replace('data-role=""', 'data-role="' + role + '" data-account="' + account + '"' +
      (session.demo ? ' data-demo="true"' : '') + (env.AUTH_PROVIDER === 'firebase' ? ' data-auth-provider="firebase"' : ''));
    return withCookies(new Response(request.method === 'HEAD' ? null : body, {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'same-origin' }
    }), session.cookies);
  }
};
