import { json, wer, keinZugang } from '../../../server/konto.js';
import { ladeSerien, neuAnzahl, mitNeu, pruefbar } from '../../../server/serien.js';

// Zahl der neuen Hinweise für die Leiste (Punkt + Zahl bei "Ich folge"). Auge und Glocke sind zusammengelegt,
// alles Neue kommt jetzt aus "Ich folge". Mit ?liste=1 zusätzlich die neuesten Meldungen für die Toasts beim Seitenstart.
export async function onRequest({ request, env }) {
  const k = await wer(request, env);
  if (!k) return keinZugang(request);
  const d = await ladeSerien(env, k);
  const n = neuAnzahl(d);
  // Für den Admin: offene Plex-Wünsche zählen mit (Punkt an „Wünsche“ in der Leiste)
  const w = k.rolle === 'admin' ? ((await env.MERK.get('wuensche', 'json')) || []).filter((x) => x.status === 'offen').length : 0;
  const antwort = { anzahl: n + w, merk: 0, serien: n, wuensche: w };
  if (new URL(request.url).searchParams.get('liste')) {
    const doppelt = new Set();
    const termin = (p) => (['staffel', 'ableger'].includes(p.art) ? 0 : 1);
    antwort.liste = mitNeu(d).filter(pruefbar)
      .flatMap((s) => s.punkte.filter((p) => p.neu).map((p) => ({ art: p.art, titel: p.titel, link: p.link || '', quelle: p.quelle || '', datum: p.datum, serie: s.titel, medium: s.medium || 'serie' })))
      .filter((x) => { const k = x.link || x.titel; if (doppelt.has(k)) return false; doppelt.add(k); return true; })
      .sort((a, b) => termin(a) - termin(b) || String(b.datum).localeCompare(String(a.datum)))
      .slice(0, 8);
  }
  return json(antwort);
}
