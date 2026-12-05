import { json, wer, keinZugang, zufall } from '../../../server/konto.js';
import { holeTermine } from '../../../server/merk.js';

// Plex-Wünsche: Mitglieder wünschen sich Filme und Serien, Kevin sieht alle und setzt den Stand.
// KV "wuensche": [{ id, uid, von, titelId, medium, titel, jahr, bild, notiz, status, antwort, erstellt, geaendert }]
// GET: eigene Wünsche (Admin: alle). POST {titelId, medium, titel?, jahr?, notiz?}: wünschen.
// PATCH {id, status?, antwort?}: nur Admin. DELETE ?id=…: eigenen offenen Wunsch zurückziehen (Admin: jeden).
const STATUS = ['offen', 'kommt', 'da', 'abgelehnt'];
const ID = /^tmdb-(movie|tv):\d+$/;

export async function onRequest({ request, env }) {
  const k = await wer(request, env);
  if (!k) return keinZugang(request);
  const admin = k.rolle === 'admin';
  const alle = (await env.MERK.get('wuensche', 'json')) || [];
  const sicht = () => json({ admin, wuensche: (admin ? alle : alle.filter((w) => w.uid === k.id)).sort((a, b) => b.erstellt - a.erstellt) });
  const speichere = () => env.MERK.put('wuensche', JSON.stringify(alle));

  if (request.method === 'GET') return sicht();
  const body = request.method === 'DELETE' ? {} : await request.json().catch(() => ({}));

  if (request.method === 'POST') {
    if (!ID.test(body.titelId || '') || !['film', 'serie'].includes(body.medium)) return json({ fehler: 'Bitte einen Film oder eine Serie aus der Suche wählen.' }, 400);
    if (alle.some((w) => w.uid === k.id && w.titelId === body.titelId && ['offen', 'kommt'].includes(w.status))) return json({ fehler: 'Das hast du dir schon gewünscht.' }, 409);
    if (alle.filter((w) => w.uid === k.id && w.status === 'offen').length >= 30) return json({ fehler: 'Du hast schon 30 offene Wünsche.' }, 429);
    let info = {};
    try { info = (await holeTermine(env, body.titelId)) || {}; } catch {}
    alle.push({
      id: zufall(6), uid: k.id, von: k.name, titelId: body.titelId, medium: body.medium,
      titel: info.titel || String(body.titel || '').slice(0, 120), jahr: body.jahr || null, bild: info.bild || null,
      notiz: String(body.notiz || '').trim().slice(0, 300) || null, status: 'offen', antwort: null, erstellt: Date.now(), geaendert: Date.now(),
    });
    await speichere();
    return sicht();
  }
  const w = alle.find((x) => x.id === (body.id || new URL(request.url).searchParams.get('id')));
  if (!w) return json({ fehler: 'Wunsch nicht gefunden' }, 404);
  if (request.method === 'PATCH') {
    if (!admin) return json({ fehler: 'Nur Kevin setzt den Stand.' }, 403);
    if ('status' in body) { if (!STATUS.includes(body.status)) return json({ fehler: 'Unbekannter Stand' }, 400); w.status = body.status; }
    if ('antwort' in body) w.antwort = String(body.antwort || '').trim().slice(0, 300) || null;
    w.geaendert = Date.now();
    await speichere();
    return sicht();
  }
  if (request.method === 'DELETE') {
    if (!admin && (w.uid !== k.id || w.status !== 'offen')) return json({ fehler: 'Nur offene eigene Wünsche lassen sich zurückziehen.' }, 403);
    alle.splice(alle.indexOf(w), 1);
    await speichere();
    return sicht();
  }
  return json({ fehler: 'Methode nicht erlaubt' }, 405);
}
