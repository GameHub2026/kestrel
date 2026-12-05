import { ladeKonto, speichereKonto, kontoPerMail, ladeEinladung, neuesKonto, neueSitzung, normMail } from '../../../../server/konto.js';

// Google schickt den Browser hierher zurück. Konto finden (Google-ID, sonst Mail), verknüpfen oder mit Einladung neu anlegen.
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const fehler = (f) => Response.redirect(`${u.origin}/konto/?fehler=${f}`, 302);
  const state = u.searchParams.get('state') || '';
  const keks = (request.headers.get('cookie') || '').match(/(?:^|;\s*)kp_oauth=([0-9a-f]+)/)?.[1];
  if (!state || state !== keks) return fehler('google-abgebrochen');
  const s = await env.MERK.get(`oauth:${state}`, 'json');
  await env.MERK.delete(`oauth:${state}`);
  if (!s || !u.searchParams.get('code')) return fehler('google-abgebrochen');

  // Code gegen Token tauschen. Das id_token kommt direkt von Google über TLS, daher reicht es, die Angaben zu prüfen.
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: u.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${u.origin}/api/konto/google/zurueck`, grant_type: 'authorization_code' }),
  });
  if (!r.ok) return fehler('google-fehler');
  const { id_token } = await r.json();
  let p;
  try { p = JSON.parse(atob(id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return fehler('google-fehler'); }
  if (p.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(p.iss) || p.exp * 1000 < Date.now()) return fehler('google-fehler');
  if (!p.email_verified) return fehler('google-mail');
  const sub = String(p.sub), email = normMail(p.email);

  let k = await ladeKonto(env, await env.MERK.get(`google:${sub}`));
  if (s.verbinden) {
    if (k && k.id !== s.verbinden) return fehler('google-vergeben');
    k = await ladeKonto(env, s.verbinden);
    if (!k) return fehler('google-abgebrochen');
    k.google = sub; await speichereKonto(env, k); await env.MERK.put(`google:${sub}`, k.id);
  }
  if (!k) {
    k = await kontoPerMail(env, email);
    if (k) { k.google = sub; await speichereKonto(env, k); await env.MERK.put(`google:${sub}`, k.id); }
  }
  if (!k) {
    const e = await ladeEinladung(env, s.einladung);
    if (!e) return fehler('keine-einladung');
    if (e.email && e.email !== email) return fehler('falsche-mail');
    await env.MERK.delete(`einladung:${s.einladung}`);
    k = await neuesKonto(env, { name: p.given_name || p.name, email, google: sub });
  }
  if (k.gesperrt) return fehler('gesperrt');
  const h = new Headers({ location: `${u.origin}${s.weiter}` });
  for (const c of await neueSitzung(env, k)) h.append('set-cookie', c);
  h.append('set-cookie', 'kp_oauth=; Path=/api/konto/google; Secure; HttpOnly; SameSite=Lax; Max-Age=0');
  return new Response(null, { status: 302, headers: h });
}
