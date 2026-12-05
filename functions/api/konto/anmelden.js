import { json, kontoPerMail, pruefePasswort, neueSitzung, oeffentlichVon, gebremst, fehlversuch, zuViele } from '../../../server/konto.js';

export async function onRequestPost({ request, env }) {
  if (await gebremst(request, env)) return zuViele();
  const { email, passwort } = await request.json().catch(() => ({}));
  const k = await kontoPerMail(env, email);
  if (!k || !(await pruefePasswort(String(passwort || ''), k.pw))) {
    await fehlversuch(request, env);
    return json({ fehler: k && !k.pw ? 'Dieses Konto meldet sich mit Google an.' : 'Mail oder Passwort stimmt nicht.' }, 401);
  }
  if (k.gesperrt) return json({ fehler: 'Dieses Konto ist gesperrt.' }, 403);
  return json({ konto: oeffentlichVon(k) }, 200, { 'set-cookie': await neueSitzung(env, k) });
}
