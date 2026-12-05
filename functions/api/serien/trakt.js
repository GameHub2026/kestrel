import { json, wer, keinZugang, nurAdmin } from '../../../server/konto.js';
import { ladeSerien, speichereSerien, traktEinpflegen } from '../../../server/serien.js';

// Der tägliche GitHub-Lauf schickt hier die rohe Trakt-Liste (users/<name>/watched/shows) her.
export async function onRequestPost({ request, env }) {
  const k = await wer(request, env);
  if (!k) return keinZugang(request);
  if (k.rolle !== 'admin') return nurAdmin();
  const roh = await request.json().catch(() => null);
  if (!Array.isArray(roh)) return json({ fehler: 'Erwartet eine Liste' }, 400);
  const d = await ladeSerien(env);
  const dazu = traktEinpflegen(d, roh);
  await speichereSerien(env, d);
  return json({ dazu, gesamt: d.serien.length });
}
