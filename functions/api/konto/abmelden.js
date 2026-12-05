import { json, beendeSitzung, abmeldeKekse } from '../../../server/konto.js';

export async function onRequestPost({ request, env }) {
  await beendeSitzung(request, env);
  return json({ ok: true }, 200, { 'set-cookie': abmeldeKekse() });
}
