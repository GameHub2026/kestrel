import { json, wer, keinZugang } from '../../../server/konto.js';
import { ladeSerien, speichereSerien, traktAbgleich, pruefeTeil } from '../../../server/serien.js';

// Täglicher Lauf (GitHub-Aktion) oder Knopf "Jetzt prüfen": POST /api/serien/pruefen?ab=0, dann ?ab=<weiter> bis weiter=null.
// Trakt gibt es nur für Kevins Konto (Admin). Neue Serien aus dem Trakt-Verlauf liefert der GitHub-Lauf vorher über /api/serien/trakt.
export async function onRequestPost({ request, env }) {
  const k = await wer(request, env);
  if (!k) return keinZugang(request);
  const ab = Number(new URL(request.url).searchParams.get('ab') || 0);
  const d = await ladeSerien(env, k);
  let trakt = null;
  // Trakt kommt normalerweise vom GitHub-Lauf (POST /api/serien/trakt); nur wenn das länger als 2 Tage her ist, selbst versuchen
  if (k.rolle === 'admin' && ab === 0 && (!d.traktStand || Date.now() - d.traktStand > 2 * 864e5)) { try { trakt = await traktAbgleich(env, d); } catch (e) { trakt = `Fehler: ${e.message}`; } }
  let archiv = [];
  try { const r = await env.ASSETS.fetch(new URL('/news-archiv.json', request.url)); if (r.ok) archiv = await r.json(); } catch {}
  const erg = await pruefeTeil(env, d, archiv, ab);
  if (erg.weiter === null) d.stand = Date.now();
  await speichereSerien(env, d, k);
  return json({ ...erg, trakt });
}
