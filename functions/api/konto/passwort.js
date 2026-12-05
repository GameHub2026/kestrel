import { json, ladeKonto, speichereKonto, hashPasswort, passwortFehler, neueSitzung, oeffentlichVon, gebremst, fehlversuch, zuViele } from '../../../server/konto.js';

// Passwort neu setzen über einen Link, den der Admin erzeugt hat (/konto/passwort/#code).
const kontoZu = async (env, code) => (/^[0-9a-f]{32}$/.test(code || '') ? ladeKonto(env, await env.MERK.get(`reset:${code}`)) : null);

export async function onRequestGet({ request, env }) {
  const k = await kontoZu(env, new URL(request.url).searchParams.get('code'));
  return json(k ? { gueltig: true, name: k.name, email: k.email } : { gueltig: false });
}
export async function onRequestPost({ request, env }) {
  if (await gebremst(request, env)) return zuViele();
  const b = await request.json().catch(() => ({}));
  const k = await kontoZu(env, b.code);
  if (!k) { await fehlversuch(request, env); return json({ fehler: 'Der Link ist abgelaufen oder schon benutzt.' }, 400); }
  const f = passwortFehler(b.passwort);
  if (f) return json({ fehler: f }, 400);
  k.pw = await hashPasswort(b.passwort);
  await speichereKonto(env, k);
  await env.MERK.delete(`reset:${b.code}`);
  if (k.gesperrt) return json({ fehler: 'Dieses Konto ist gesperrt.' }, 403);
  return json({ konto: oeffentlichVon(k) }, 200, { 'set-cookie': await neueSitzung(env, k) });
}
