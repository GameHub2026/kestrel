import { json, ladeEinladung, neuesKonto, neueSitzung, oeffentlichVon, normMail, mailOk, passwortFehler, gebremst, fehlversuch, zuViele } from '../../../server/konto.js';

// GET ?code=…: ist die Einladung noch gültig? POST {code, name, email, passwort}: Konto anlegen.
export async function onRequestGet({ request, env }) {
  const e = await ladeEinladung(env, new URL(request.url).searchParams.get('code'));
  return json(e ? { gueltig: true, email: e.email } : { gueltig: false });
}
export async function onRequestPost({ request, env }) {
  if (await gebremst(request, env)) return zuViele();
  const b = await request.json().catch(() => ({}));
  const e = await ladeEinladung(env, b.code);
  if (!e) { await fehlversuch(request, env); return json({ fehler: 'Die Einladung ist abgelaufen oder schon benutzt.' }, 400); }
  const email = normMail(b.email);
  if (!mailOk(email)) return json({ fehler: 'Das ist keine gültige Mailadresse.' }, 400);
  if (e.email && e.email !== email) return json({ fehler: `Diese Einladung gilt für ${e.email}.` }, 400);
  if (await env.MERK.get(`email:${email}`)) return json({ fehler: 'Diese Mailadresse hat schon ein Konto. Melde dich an.' }, 409);
  const f = passwortFehler(b.passwort);
  if (f) return json({ fehler: f }, 400);
  if (!String(b.name || '').trim()) return json({ fehler: 'Wie heißt du?' }, 400);
  await env.MERK.delete(`einladung:${b.code}`);
  const k = await neuesKonto(env, { name: b.name, email, pw: b.passwort });
  return json({ konto: oeffentlichVon(k) }, 200, { 'set-cookie': await neueSitzung(env, k) });
}
