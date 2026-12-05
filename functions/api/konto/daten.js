import { wer, keinZugang, oeffentlichVon, ablage } from '../../../server/konto.js';

// Alles, was Kestrel Press über dich gespeichert hat, als Datei (Recht auf Auskunft und Datenübertragbarkeit).
export async function onRequestGet({ request, env }) {
  const k = await wer(request, env);
  if (!k || k.virtuell) return keinZugang(request);
  const a = ablage(k);
  const daten = {
    exportiert: new Date().toISOString(),
    konto: oeffentlichVon(k),
    merkliste: (await env.MERK.get(`liste${a}`, 'json')) || [],
    ichFolge: ((await env.MERK.get(`serien${a}`, 'json')) || { serien: [] }).serien,
    plexWuensche: ((await env.MERK.get('wuensche', 'json')) || []).filter((w) => w.uid === k.id),
  };
  return new Response(JSON.stringify(daten, null, 2), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="kestrel-press-meine-daten.json"', 'cache-control': 'no-store' },
  });
}
