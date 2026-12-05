import { json, wer, keinZugang, nurAdmin, oeffentlichVon } from '../../../server/konto.js';

// Übersicht für den Admin: alle Konten und offenen Einladungen.
export async function onRequestGet({ request, env }) {
  const k = await wer(request, env);
  if (!k) return keinZugang(request);
  if (k.rolle !== 'admin') return nurAdmin();
  const alle = async (prefix) => {
    const keys = []; let cursor;
    do { const r = await env.MERK.list({ prefix, cursor }); keys.push(...r.keys); cursor = r.list_complete ? null : r.cursor; } while (cursor);
    return keys;
  };
  const konten = (await Promise.all((await alle('konto:')).map((x) => env.MERK.get(x.name, 'json')))).filter(Boolean)
    .map(oeffentlichVon).sort((a, b) => (a.rolle === 'admin' ? -1 : b.rolle === 'admin' ? 1 : a.name.localeCompare(b.name, 'de')));
  const einladungen = (await alle('einladung:')).map((x) => ({ code: x.name.slice(10), ...(x.metadata || {}), ablauf: x.expiration ? x.expiration * 1000 : null }))
    .sort((a, b) => (b.erstellt || 0) - (a.erstellt || 0));
  return json({ konten, einladungen });
}
