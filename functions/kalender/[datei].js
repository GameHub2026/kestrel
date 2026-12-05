import { gleich, ladeKonto } from '../../server/konto.js';
import { ladeListe, speichereListe, erneuere, kalender } from '../../server/merk.js';
import { ladeSerien, serienTermine } from '../../server/serien.js';

// Abo-Adresse für Apple Kalender: /kalender/<geheimer-schlüssel>.ics. Jedes Konto hat einen eigenen Schlüssel;
// Kevins alte Adresse mit dem Zugangsschlüssel (MERK_TOKEN) gilt weiter für das Admin-Konto.
export async function onRequestGet({ env, params }) {
  const token = String(params.datei || '').replace(/\.ics$/, '');
  let k = null;
  if (env.MERK_TOKEN && gleich(token, env.MERK_TOKEN)) k = { rolle: 'admin' };
  else if (/^[0-9a-f]{40}$/.test(token)) k = await ladeKonto(env, await env.MERK.get(`kal:${token}`));
  if (!k || k.gesperrt) return new Response('Nicht gefunden', { status: 404 });
  const liste = await ladeListe(env, k);
  if (await erneuere(env, liste)) await speichereListe(env, liste, k);
  // Dazu die Staffelstarts aus "Meine Serien" (ohne Doppelte, wenn die Serie auch auf der Merkliste steht)
  const serien = serienTermine(await ladeSerien(env, k)).filter((s) => !liste.some((e) => e.id === s.id));
  return new Response(kalender([...liste, ...serien]), {
    headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store' },
  });
}
