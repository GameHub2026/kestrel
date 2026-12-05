import { json, wer, keinZugang, adminDa, oeffentlichVon, speichereKonto, pruefePasswort, hashPasswort, passwortFehler,
  normMail, mailOk, gebremst, fehlversuch, zuViele, loescheKonto, beendeSitzung, abmeldeKekse } from '../../../server/konto.js';

// GET: wer bin ich (konto ist null, wenn niemand angemeldet ist). PATCH: Name, Mail, Passwort ändern. DELETE: Konto löschen.
export async function onRequest({ request, env }) {
  const k = await wer(request, env);
  if (request.method === 'GET') {
    return json({ konto: k && !k.virtuell ? oeffentlichVon(k) : null, google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), eingerichtet: await adminDa(env) });
  }
  if (!k || k.virtuell) return keinZugang(request);
  const body = await request.json().catch(() => ({}));

  if (request.method === 'PATCH') {
    // Mail und Passwort nur mit dem bisherigen Passwort (wer nur Google hat, setzt hier sein erstes Passwort)
    const braucht = ('email' in body && normMail(body.email) !== k.email) || ('passwortNeu' in body && k.pw);
    if (braucht) {
      if (await gebremst(request, env)) return zuViele();
      if (!k.pw) return json({ fehler: 'Deine Mail kommt von Google. Leg zuerst ein Passwort an.' }, 400);
      if (!(await pruefePasswort(String(body.passwortAlt || ''), k.pw))) { await fehlversuch(request, env); return json({ fehler: 'Das bisherige Passwort stimmt nicht.' }, 400); }
    }
    if ('name' in body) {
      const n = String(body.name || '').trim().slice(0, 60);
      if (!n) return json({ fehler: 'Der Name darf nicht leer sein.' }, 400);
      k.name = n;
    }
    if ('email' in body && normMail(body.email) !== k.email) {
      const m = normMail(body.email);
      if (!mailOk(m)) return json({ fehler: 'Das ist keine gültige Mailadresse.' }, 400);
      if (await env.MERK.get(`email:${m}`)) return json({ fehler: 'Diese Mailadresse hat schon ein Konto.' }, 409);
      await env.MERK.delete(`email:${k.email}`); await env.MERK.put(`email:${m}`, k.id); k.email = m;
    }
    if ('passwortNeu' in body) {
      const f = passwortFehler(body.passwortNeu);
      if (f) return json({ fehler: f }, 400);
      k.pw = await hashPasswort(body.passwortNeu);
    }
    await speichereKonto(env, k);
    return json({ konto: oeffentlichVon(k) });
  }

  if (request.method === 'DELETE') {
    if (k.rolle === 'admin') return json({ fehler: 'Das Admin-Konto lässt sich hier nicht löschen.' }, 400);
    if (body.bestaetigung !== 'LÖSCHEN') return json({ fehler: 'Tippe LÖSCHEN zur Bestätigung.' }, 400);
    if (k.pw && !(await pruefePasswort(String(body.passwort || ''), k.pw))) { await fehlversuch(request, env); return json({ fehler: 'Das Passwort stimmt nicht.' }, 400); }
    await beendeSitzung(request, env);
    await loescheKonto(env, k);
    return json({ ok: true }, 200, { 'set-cookie': abmeldeKekse() });
  }
  return json({ fehler: 'Methode nicht erlaubt' }, 405);
}
