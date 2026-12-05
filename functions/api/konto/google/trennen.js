import { json, wer, keinZugang, speichereKonto, oeffentlichVon } from '../../../../server/konto.js';

// Google vom Konto lösen (nur, wenn ein Passwort da ist, sonst käme man nicht mehr hinein)
export async function onRequestPost({ request, env }) {
  const k = await wer(request, env);
  if (!k || k.virtuell) return keinZugang(request);
  if (!k.pw) return json({ fehler: 'Leg zuerst ein Passwort an, sonst kommst du nicht mehr in dein Konto.' }, 400);
  if (k.google) await env.MERK.delete(`google:${k.google}`);
  delete k.google;
  await speichereKonto(env, k);
  return json({ konto: oeffentlichVon(k) });
}
