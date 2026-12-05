// Gemeinsames für Seiten mit Konto. Die Anmeldung selbst steckt im Keks kp_sitzung (HttpOnly, für Skripte unsichtbar);
// kp_da ist nur der Hinweis „hier ist jemand angemeldet“ (Wert admin oder 1), damit die Leiste ohne Anfrage weiß, was sie zeigt.
export const angemeldet = () => /(?:^|;\s*)kp_da=/.test(document.cookie);
export const istAdmin = () => /(?:^|;\s*)kp_da=admin/.test(document.cookie);
export const anmeldenLink = (weiter = location.pathname + location.search) => `/konto/?weiter=${encodeURIComponent(weiter)}`;

export type Konto = { id: string; name: string; email: string; rolle: 'admin' | 'mitglied'; google: boolean; passwort: boolean; kalender: string; erstellt: number; zuletzt: number | null; gesperrt: boolean };

export class KeinZugang extends Error {}

// Anfrage an die eigene Schnittstelle: JSON hin und zurück, Fehlertext aus der Antwort
export async function api<T = any>(pfad: string, opt: RequestInit = {}): Promise<T> {
  const r = await fetch(pfad, { ...opt, headers: { 'content-type': 'application/json', ...(opt.headers || {}) } });
  let d: any = {};
  try { d = await r.json(); } catch {}
  if (r.status === 401) throw new KeinZugang(d.fehler || 'Bitte melde dich an.');
  if (!r.ok) throw new Error(d.fehler || `Fehler ${r.status}`);
  return d as T;
}

// Gespeicherte Zähler der Leiste verwerfen (nach An- und Abmelden)
export const leisteNeu = () => { try { sessionStorage.removeItem('kestrel-neu'); sessionStorage.removeItem('kestrel-meldungen-sitzung'); } catch {} };

export const datumKurz = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'noch nie');

// Das „G“ von Google für den Anmeldeknopf (so verlangen es Googles Vorgaben für „Mit Google anmelden“)
export const GOOGLE_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

// Fehler, mit denen die Google-Anmeldung auf /konto/?fehler=… zurückkommt
export const FEHLER: Record<string, string> = {
  'keine-einladung': 'Zu diesem Google-Konto gibt es noch kein Konto bei Kestrel Press. Dafür brauchst du eine Einladung von Kevin.',
  'falsche-mail': 'Die Einladung gilt für eine andere Mailadresse als dein Google-Konto.',
  'google-mail': 'Google hat deine Mailadresse nicht bestätigt.',
  'google-vergeben': 'Dieses Google-Konto gehört schon zu einem anderen Konto.',
  'google-abgebrochen': 'Die Anmeldung mit Google wurde abgebrochen. Versuch es noch einmal.',
  'google-fehler': 'Google hat nicht geantwortet. Versuch es gleich noch einmal.',
  'google-aus': 'Die Anmeldung mit Google ist noch nicht eingerichtet.',
  gesperrt: 'Dieses Konto ist gesperrt.',
};
