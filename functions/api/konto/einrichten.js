import { json, gleich, adminDa, neuesKonto, neueSitzung, oeffentlichVon, normMail, mailOk, passwortFehler, gebremst, fehlversuch, zuViele } from '../../../server/konto.js';

// Einmalig: das Admin-Konto anlegen. Beweis ist der bisherige Zugangsschlüssel der Merkliste (MERK_TOKEN).
// Das Konto übernimmt Kevins bisherige Merkliste und "Ich folge".
export async function onRequestPost({ request, env }) {
  if (await adminDa(env)) return json({ fehler: 'Das Admin-Konto gibt es schon.' }, 409);
  if (await gebremst(request, env)) return zuViele();
  const b = await request.json().catch(() => ({}));
  if (!env.MERK_TOKEN || !gleich(String(b.schluessel || '').trim(), env.MERK_TOKEN)) { await fehlversuch(request, env); return json({ fehler: 'Der Zugangsschlüssel stimmt nicht.' }, 401); }
  const email = normMail(b.email);
  if (!mailOk(email)) return json({ fehler: 'Das ist keine gültige Mailadresse.' }, 400);
  const f = passwortFehler(b.passwort);
  if (f) return json({ fehler: f }, 400);
  const k = await neuesKonto(env, { name: b.name, email, rolle: 'admin', pw: b.passwort });
  return json({ konto: oeffentlichVon(k) }, 200, { 'set-cookie': await neueSitzung(env, k) });
}
