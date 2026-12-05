import { wer, zufall, sicheresZiel } from '../../../../server/konto.js';

// Mit Google anmelden: ?einladung=<code> (neues Konto), ?verbinden=1 (Google mit dem angemeldeten Konto verknüpfen), ?weiter=/pfad
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return Response.redirect(`${u.origin}/konto/?fehler=google-aus`, 302);
  const verbinden = u.searchParams.get('verbinden') ? (await wer(request, env))?.id || null : null;
  const state = zufall(16);
  await env.MERK.put(`oauth:${state}`, JSON.stringify({
    einladung: u.searchParams.get('einladung') || null, verbinden, weiter: sicheresZiel(u.searchParams.get('weiter') || '/konto/'),
  }), { expirationTtl: 600 });
  const ziel = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  ziel.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${u.origin}/api/konto/google/zurueck`, response_type: 'code',
    scope: 'openid email profile', state, prompt: 'select_account',
  });
  return new Response(null, { status: 302, headers: {
    location: ziel.toString(),
    'set-cookie': `kp_oauth=${state}; Path=/api/konto/google; Secure; HttpOnly; SameSite=Lax; Max-Age=600`,
  } });
}
