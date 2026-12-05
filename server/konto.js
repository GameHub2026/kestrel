// Konten für Kestrel Press: Anmeldung mit Mail und Passwort oder mit Google, nur mit Einladung.
// Alles liegt im KV-Speicher MERK:
//   konto:<id>        { id, name, email, rolle: 'admin'|'mitglied', pw?: {salt, iter, hash}, google?, kalender, erstellt, zuletzt?, gesperrt? }
//   email:<mail>      → id        google:<sub> → id        kal:<token> → id        admin-id → id des Admin-Kontos
//   sitzung:<sha256>  { uid, erstellt }  (60 Tage)        einladung:<code> { email?, notiz?, erstellt } (30 Tage)
//   reset:<code>      → id (2 Tage)                       bremse:<ip> Fehlversuche (15 Minuten)
// Kevins bisherige Daten bleiben unter "liste" und "serien" und gehören dem Admin-Konto. Andere Konten: "liste:<id>", "serien:<id>".
// Der alte Zugangsschlüssel (MERK_TOKEN) gilt weiter als Admin, aber nur im Kopf x-merk-token (für den GitHub-Lauf).

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const zufall = (n = 24) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export function gleich(a = '', b = '') {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export const json = (data, status = 200, kopf = {}) => {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const [k, v] of Object.entries(kopf)) [].concat(v).forEach((x) => h.append(k, x));
  return new Response(JSON.stringify(data), { status, headers: h });
};

// ---------- Passwörter (PBKDF2, 100 000 Runden: mehr erlaubt Cloudflare nicht) ----------
async function pbkdf2(pw, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: iter }, key, 256));
}
export async function hashPasswort(pw) {
  const salt = zufall(16), iter = 100000;
  return { salt, iter, hash: await pbkdf2(pw, salt, iter) };
}
export const pruefePasswort = async (pw, p) => !!p && gleich(await pbkdf2(pw, p.salt, p.iter), p.hash);
export function passwortFehler(pw) {
  if (typeof pw !== 'string' || pw.length < 10) return 'Das Passwort braucht mindestens 10 Zeichen.';
  if (pw.length > 200) return 'Das Passwort ist zu lang.';
  return null;
}

// ---------- Konten ----------
export const normMail = (m) => String(m || '').trim().toLowerCase();
export const mailOk = (m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m) && m.length <= 200;
export const ladeKonto = async (env, id) => (id ? await env.MERK.get(`konto:${id}`, 'json') : null);
export const speichereKonto = (env, k) => env.MERK.put(`konto:${k.id}`, JSON.stringify(k));
export const kontoPerMail = async (env, mail) => ladeKonto(env, await env.MERK.get(`email:${normMail(mail)}`));
export const adminDa = async (env) => !!(await env.MERK.get('admin-id'));

export async function neuesKonto(env, { name, email, rolle = 'mitglied', pw, google }) {
  const k = { id: zufall(8), name: String(name || '').trim().slice(0, 60) || email.split('@')[0], email: normMail(email), rolle, kalender: zufall(20), erstellt: Date.now() };
  if (pw) k.pw = await hashPasswort(pw);
  if (google) k.google = google;
  await speichereKonto(env, k);
  await env.MERK.put(`email:${k.email}`, k.id);
  await env.MERK.put(`kal:${k.kalender}`, k.id);
  if (google) await env.MERK.put(`google:${google}`, k.id);
  if (rolle === 'admin') await env.MERK.put('admin-id', k.id);
  return k;
}

// Was der Browser über ein Konto erfährt (nie Passwort-Hash)
export const oeffentlichVon = (k) => ({
  id: k.id, name: k.name, email: k.email, rolle: k.rolle, google: !!k.google, passwort: !!k.pw,
  kalender: `/kalender/${k.kalender}.ics`, erstellt: k.erstellt, zuletzt: k.zuletzt || null, gesperrt: !!k.gesperrt,
});

// Ablage der Listen: Admin behält die alten Schlüssel, alle anderen bekommen eigene
export const ablage = (k) => (!k || k.rolle === 'admin' ? '' : `:${k.id}`);

// ---------- Sitzungen ----------
const DAUER = 60 * 24 * 3600;
const keks = (request, name) => {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : '';
};
const setze = (name, wert, alter, httpOnly = true) =>
  `${name}=${wert}; Path=/; Secure; SameSite=Lax; Max-Age=${alter}${httpOnly ? '; HttpOnly' : ''}`;
// kp_da ist nur ein Hinweis für die Seite (Leiste zeigt private Felder), kein Zugang: der steckt in kp_sitzung.
export const abmeldeKekse = () => [setze('kp_sitzung', '', 0), setze('kp_da', '', 0, false)];

export async function neueSitzung(env, k) {
  const token = zufall(32);
  await env.MERK.put(`sitzung:${await sha(token)}`, JSON.stringify({ uid: k.id, erstellt: Date.now() }), { expirationTtl: DAUER });
  k.zuletzt = Date.now();
  await speichereKonto(env, k);
  return [setze('kp_sitzung', token, DAUER), setze('kp_da', k.rolle === 'admin' ? 'admin' : '1', DAUER, false)];
}
export async function beendeSitzung(request, env) {
  const t = keks(request, 'kp_sitzung');
  if (t) await env.MERK.delete(`sitzung:${await sha(t)}`);
}

// Fremde Seiten dürfen nichts ändern: bei ändernden Anfragen mit Keks muss Origin zur eigenen Adresse passen.
function gleicheHerkunft(request) {
  if (['GET', 'HEAD'].includes(request.method)) return true;
  const o = request.headers.get('origin');
  return !o || new URL(o).host === new URL(request.url).host;
}

// Wer fragt? Konto aus dem Keks, oder Admin über den alten Zugangsschlüssel (GitHub-Lauf). Sonst null.
export async function wer(request, env) {
  const t = request.headers.get('x-merk-token');
  if (t && gleich(t, env.MERK_TOKEN || '')) {
    return (await ladeKonto(env, await env.MERK.get('admin-id'))) || { id: 'admin', rolle: 'admin', name: 'Kevin', virtuell: true };
  }
  const token = keks(request, 'kp_sitzung');
  if (!token || !gleicheHerkunft(request)) return null;
  const s = await env.MERK.get(`sitzung:${await sha(token)}`, 'json');
  if (!s) return null;
  const k = await ladeKonto(env, s.uid);
  return k && !k.gesperrt ? k : null;
}
export const keinZugang = (request) => json({ fehler: 'Bitte melde dich an.' }, 401, keks(request, 'kp_da') ? { 'set-cookie': abmeldeKekse() } : {});
export const nurAdmin = () => json({ fehler: 'Nur für den Admin.' }, 403);

// ---------- Bremse gegen Durchprobieren ----------
const ip = (request) => request.headers.get('cf-connecting-ip') || 'lokal';
export async function gebremst(request, env) {
  return Number((await env.MERK.get(`bremse:${ip(request)}`)) || 0) >= 10;
}
export async function fehlversuch(request, env) {
  const k = `bremse:${ip(request)}`;
  await env.MERK.put(k, String(Number((await env.MERK.get(k)) || 0) + 1), { expirationTtl: 900 });
}
export const zuViele = () => json({ fehler: 'Zu viele Versuche. Warte eine Viertelstunde.' }, 429);

// ---------- Einladungen ----------
export async function ladeEinladung(env, code) {
  if (!/^[0-9a-f]{32}$/.test(code || '')) return null;
  return env.MERK.get(`einladung:${code}`, 'json');
}
export async function neueEinladung(env, { email, notiz }, von) {
  const code = zufall(16);
  const e = { email: email ? normMail(email) : null, notiz: String(notiz || '').slice(0, 80) || null, erstellt: Date.now(), von };
  await env.MERK.put(`einladung:${code}`, JSON.stringify(e), { expirationTtl: 30 * 24 * 3600, metadata: e });
  return { code, ...e };
}

// Nur relative Ziele innerhalb der Seite (kein //fremd.de)
export const sicheresZiel = (w) => (typeof w === 'string' && /^\/(?!\/)[^\s\\]*$/.test(w) ? w : '/konto/');

// ---------- Konto ganz löschen (mit Listen und Wünschen) ----------
export async function loescheKonto(env, k) {
  await Promise.all([
    env.MERK.delete(`konto:${k.id}`), env.MERK.delete(`email:${k.email}`), env.MERK.delete(`kal:${k.kalender}`),
    k.google ? env.MERK.delete(`google:${k.google}`) : null,
    env.MERK.delete(`liste:${k.id}`), env.MERK.delete(`serien:${k.id}`),
  ]);
  const w = (await env.MERK.get('wuensche', 'json')) || [];
  const rest = w.filter((x) => x.uid !== k.id);
  if (rest.length !== w.length) await env.MERK.put('wuensche', JSON.stringify(rest));
}
