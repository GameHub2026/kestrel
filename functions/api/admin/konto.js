import { json, wer, keinZugang, nurAdmin, ladeKonto, speichereKonto, oeffentlichVon, zufall, loescheKonto } from '../../../server/konto.js';

// PATCH {id, gesperrt}: sperren/entsperren. POST {id}: Link zum Passwort-Setzen (2 Tage gültig). DELETE ?id=…: Konto löschen.
export async function onRequest({ request, env }) {
  const ich = await wer(request, env);
  if (!ich) return keinZugang(request);
  if (ich.rolle !== 'admin') return nurAdmin();
  const body = request.method === 'DELETE' ? {} : await request.json().catch(() => ({}));
  const id = body.id || new URL(request.url).searchParams.get('id');
  const k = await ladeKonto(env, id);
  if (!k) return json({ fehler: 'Konto nicht gefunden' }, 404);
  if (k.rolle === 'admin' && request.method !== 'POST') return json({ fehler: 'Das Admin-Konto bleibt, wie es ist.' }, 400);

  if (request.method === 'PATCH') { k.gesperrt = !!body.gesperrt; await speichereKonto(env, k); return json({ konto: oeffentlichVon(k) }); }
  if (request.method === 'POST') {
    const code = zufall(16);
    await env.MERK.put(`reset:${code}`, k.id, { expirationTtl: 2 * 24 * 3600 });
    return json({ code });
  }
  if (request.method === 'DELETE') { await loescheKonto(env, k); return json({ ok: true }); }
  return json({ fehler: 'Methode nicht erlaubt' }, 405);
}
