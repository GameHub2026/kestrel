import { json, wer, keinZugang, nurAdmin, neueEinladung, normMail, mailOk } from '../../../server/konto.js';

// POST {email?, notiz?}: neue Einladung (30 Tage gültig, einmal benutzbar). DELETE ?code=…: zurückziehen.
export async function onRequest({ request, env }) {
  const k = await wer(request, env);
  if (!k) return keinZugang(request);
  if (k.rolle !== 'admin') return nurAdmin();
  if (request.method === 'POST') {
    const b = await request.json().catch(() => ({}));
    const email = b.email ? normMail(b.email) : '';
    if (email && !mailOk(email)) return json({ fehler: 'Das ist keine gültige Mailadresse.' }, 400);
    if (email && (await env.MERK.get(`email:${email}`))) return json({ fehler: 'Diese Mailadresse hat schon ein Konto.' }, 409);
    return json(await neueEinladung(env, { email, notiz: b.notiz }, k.id));
  }
  if (request.method === 'DELETE') {
    const code = new URL(request.url).searchParams.get('code') || '';
    if (!/^[0-9a-f]{32}$/.test(code)) return json({ fehler: 'Ungültiger Code' }, 400);
    await env.MERK.delete(`einladung:${code}`);
    return json({ ok: true });
  }
  return json({ fehler: 'Methode nicht erlaubt' }, 405);
}
