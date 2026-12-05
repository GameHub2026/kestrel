import { passt, KONTEXT } from './news-match.js';
// Merkliste: Suche und Termine aus IGDB (Spiele) und TMDB (Filme, Serien), gespeichert im KV-Speicher MERK.
// Termine werden beim Abruf erneuert, wenn sie älter als 12 Stunden sind. So wandern Verschiebungen
// automatisch in die Liste und in den Kalender, ohne Zeitplan-Job.

const FRISCH_MS = 12 * 3600 * 1000;
const MAX_ERNEUERN = 6; // pro Abruf, damit eine lange Liste nicht in Zeitlimits läuft

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export function erlaubt(request, env, token = request.headers.get('x-merk-token')) {
  const soll = env.MERK_TOKEN || '';
  if (!soll || !token || token.length !== soll.length) return false;
  let diff = 0;
  for (let i = 0; i < soll.length; i++) diff |= soll.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0;
}

// Ohne Konto (oder Admin): Kevins Liste unter "liste"; jedes andere Konto hat "liste:<id>" (siehe server/konto.js).
const listenKey = (k) => `liste${!k || k.rolle === 'admin' ? '' : `:${k.id}`}`;
export const ladeListe = async (env, k) => (await env.MERK.get(listenKey(k), 'json')) || [];
export const speichereListe = (env, liste, k) => env.MERK.put(listenKey(k), JSON.stringify(liste));

// ---------- IGDB (Spiele) ----------
async function igdbToken(env) {
  const gecacht = await env.MERK.get('igdb-token');
  if (gecacht) return gecacht;
  const r = await fetch(`https://id.twitch.tv/oauth2/token?client_id=${env.IGDB_CLIENT_ID}&client_secret=${env.IGDB_CLIENT_SECRET}&grant_type=client_credentials`, { method: 'POST' });
  if (!r.ok) throw new Error('IGDB-Anmeldung fehlgeschlagen');
  const { access_token, expires_in } = await r.json();
  await env.MERK.put('igdb-token', access_token, { expirationTtl: Math.max(60, expires_in - 3600) });
  return access_token;
}
export async function igdb(env, body) {
  const r = await fetch('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: { 'Client-ID': env.IGDB_CLIENT_ID, Authorization: `Bearer ${await igdbToken(env)}` },
    body,
  });
  if (!r.ok) throw new Error(`IGDB ${r.status}`);
  return r.json();
}
export const igdbBild = (g) => (g.cover?.image_id ? `https://images.igdb.com/igdb/image/upload/t_cover_small/${g.cover.image_id}.jpg` : null);
const tag = (sek) => new Date(sek * 1000).toISOString().slice(0, 10);

async function sucheSpiel(env, q) {
  const s = q.replace(/["\\]/g, '');
  const rows = await igdb(env, `search "${s}"; fields name,first_release_date,cover.image_id,platforms.abbreviation; limit 8;`);
  return rows.map((g) => ({
    id: `igdb:${g.id}`, medium: 'spiel', titel: g.name,
    jahr: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
    info: (g.platforms || []).map((p) => p.abbreviation).filter(Boolean).slice(0, 5).join(', '),
    bild: igdbBild(g),
  }));
}
async function termineSpiel(env, id) {
  const [g] = await igdb(env, `fields name,cover.image_id,first_release_date,release_dates.date,release_dates.platform.abbreviation,release_dates.region; where id = ${Number(id)};`);
  if (!g) return null;
  // IGDB-Regionen: 1 = Europa, 8 = weltweit. Pro Datum die Plattformen sammeln.
  const proTag = new Map();
  for (const rd of g.release_dates || []) {
    if (!rd.date || ![1, 8].includes(rd.region)) continue;
    const d = tag(rd.date);
    if (!proTag.has(d)) proTag.set(d, new Set());
    if (rd.platform?.abbreviation) proTag.get(d).add(rd.platform.abbreviation);
  }
  let termine = [...proTag].map(([datum, p]) => ({ datum, text: `Release${p.size ? ` (${[...p].join(', ')})` : ''}` }));
  if (!termine.length && g.first_release_date) termine = [{ datum: tag(g.first_release_date), text: 'Release' }];
  return { titel: g.name, bild: igdbBild(g), termine, status: termine.length ? null : 'Kein Termin bekannt' };
}

// ---------- TMDB (Filme, Serien) ----------
export async function tmdb(env, pfad, params = {}) {
  const key = env.TMDB_KEY || '';
  const u = new URL(`https://api.themoviedb.org/3${pfad}`);
  u.searchParams.set('language', 'de-DE');
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const headers = {};
  if (key.length > 60) headers.Authorization = `Bearer ${key}`; // Lese-Token (v4)
  else u.searchParams.set('api_key', key); // API-Schlüssel (v3)
  const r = await fetch(u, { headers });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}
export const tmdbBild = (p) => (p ? `https://image.tmdb.org/t/p/w154${p}` : null);

async function sucheFilmSerie(env, medium, q) {
  const film = medium === 'film';
  const { results = [] } = await tmdb(env, film ? '/search/movie' : '/search/tv', { query: q, include_adult: 'false' });
  return results.slice(0, 8).map((r) => {
    const d = film ? r.release_date : r.first_air_date;
    return {
      id: `tmdb-${film ? 'movie' : 'tv'}:${r.id}`, medium, titel: film ? r.title : r.name,
      jahr: d ? Number(d.slice(0, 4)) : null,
      info: (film ? r.original_title : r.original_name) !== (film ? r.title : r.name) ? (film ? r.original_title : r.original_name) : '',
      bild: tmdbBild(r.poster_path),
    };
  });
}
async function termineFilm(env, id) {
  const m = await tmdb(env, `/movie/${Number(id)}`, { append_to_response: 'release_dates' });
  const de = m.release_dates?.results?.find((x) => x.iso_3166_1 === 'DE')?.release_dates || [];
  const art = { 3: 'Kinostart (DE)', 4: 'Digital (DE)', 5: 'Blu-ray/DVD (DE)' };
  let termine = de.filter((x) => art[x.type]).map((x) => ({ datum: x.release_date.slice(0, 10), text: art[x.type] }));
  if (!termine.length && m.release_date) termine = [{ datum: m.release_date, text: 'Release' }];
  return { titel: m.title, bild: tmdbBild(m.poster_path), termine, status: termine.length ? null : 'Kein Termin bekannt' };
}
async function termineSerie(env, id) {
  const s = await tmdb(env, `/tv/${Number(id)}`);
  const heute = new Date().toISOString().slice(0, 10);
  const staffel = s.next_episode_to_air?.season_number ?? s.last_episode_to_air?.season_number;
  const termine = [];
  if (staffel != null) {
    const st = await tmdb(env, `/tv/${Number(id)}/season/${staffel}`);
    for (const e of st.episodes || []) {
      if (e.air_date) termine.push({ datum: e.air_date, text: `S${staffel}E${e.episode_number}${e.name ? ` · ${e.name}` : ''}` });
    }
  }
  // Angekündigte spätere Staffeln mit Startdatum
  for (const st of s.seasons || []) {
    if (st.season_number > (staffel ?? 0) && st.air_date && st.air_date >= heute) termine.push({ datum: st.air_date, text: `Staffel ${st.season_number} startet` });
  }
  const status = { 'Ended': 'Beendet', 'Canceled': 'Abgesetzt', 'Returning Series': 'Läuft weiter', 'In Production': 'In Produktion', 'Planned': 'Geplant' }[s.status] || s.status;
  return { titel: s.name, bild: tmdbBild(s.poster_path), termine, status };
}

// ---------- gemeinsam ----------
export async function suche(env, medium, q) {
  if (medium === 'spiel') return sucheSpiel(env, q);
  return sucheFilmSerie(env, medium, q);
}

export async function holeTermine(env, id) {
  const [quelle, nr] = id.split(':');
  if (quelle === 'igdb') return termineSpiel(env, nr);
  if (quelle === 'tmdb-movie') return termineFilm(env, nr);
  if (quelle === 'tmdb-tv') return termineSerie(env, nr);
  throw new Error('Unbekannte Quelle');
}

// Veraltete Einträge erneuern (höchstens MAX_ERNEUERN pro Aufruf). Gibt true zurück, wenn etwas geändert wurde.
export async function erneuere(env, liste, alle = false) {
  const jetzt = Date.now();
  const alt = liste.filter((e) => alle || !e.aktualisiert || jetzt - e.aktualisiert > FRISCH_MS)
    .sort((a, b) => (a.aktualisiert || 0) - (b.aktualisiert || 0)).slice(0, MAX_ERNEUERN);
  let geaendert = false;
  for (const e of alt) {
    try {
      const neu = await holeTermine(env, e.id);
      if (neu) Object.assign(e, neu, { aktualisiert: jetzt, fehler: null });
    } catch (err) {
      e.fehler = String(err.message || err);
      e.aktualisiert = jetzt - FRISCH_MS + 3600 * 1000; // in einer Stunde nochmal versuchen
    }
    geaendert = true;
  }
  return geaendert;
}

// ---------- Kalender (iCalendar) ----------
const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function falte(zeile) {
  const out = [];
  const bytes = new TextEncoder();
  let rest = zeile;
  while (bytes.encode(rest).length > 74) {
    let n = 74;
    while (bytes.encode(rest.slice(0, n)).length > 74) n--;
    out.push(rest.slice(0, n));
    rest = ' ' + rest.slice(n);
  }
  out.push(rest);
  return out.join('\r\n');
}
const plusTag = (d) => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10).replace(/-/g, '');
const zeichen = { spiel: '🎮', film: '🎬', serie: '📺' };

export function kalender(liste) {
  const stempel = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const z = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kestrel//Merkliste//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Kestrel Merkliste', 'X-PUBLISHED-TTL:PT6H', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H'];
  for (const e of liste.filter((x) => x.kalender)) {
    for (const t of e.termine || []) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t.datum)) continue;
      z.push('BEGIN:VEVENT',
        falte(`UID:${e.id.replace(/[^a-z0-9]/gi, '-')}-${t.text.replace(/[^a-z0-9]/gi, '').slice(0, 40)}@kestrel`),
        `DTSTAMP:${stempel}`,
        `DTSTART;VALUE=DATE:${t.datum.replace(/-/g, '')}`,
        `DTEND;VALUE=DATE:${plusTag(t.datum)}`,
        falte(`SUMMARY:${icsText(`${zeichen[e.medium] || ''} ${e.titel}: ${t.text}`.trim())}`),
        'TRANSP:TRANSPARENT',
        'END:VEVENT');
    }
  }
  z.push('END:VCALENDAR');
  return z.join('\r\n') + '\r\n';
}

// ---------- Details zum Aufklappen (Handlung, Genre, Anbieter, Trailer) ----------
const TAGE3 = 3 * 86400;
const yt = (videos) => {
  const v = (videos?.results || []).filter((x) => x.site === 'YouTube' && /Trailer|Teaser/.test(x.type));
  const best = v.find((x) => x.iso_639_1 === 'de' && x.type === 'Trailer') || v.find((x) => x.type === 'Trailer') || v[0];
  return best ? `https://www.youtube.com/watch?v=${best.key}` : null;
};
const anbieterDE = (wp) => {
  const de = wp?.results?.DE || {};
  const namen = (l) => (l || []).map((p) => p.provider_name).filter((n) => !/with Ads|Channel/i.test(n));
  return { abo: [...new Set(namen(de.flatrate))], leihen: [...new Set([...namen(de.rent), ...namen(de.buy)])].slice(0, 6) };
};
async function detailsTmdb(env, art, id) {
  const d = await tmdb(env, `/${art}/${Number(id)}`, { append_to_response: 'videos,watch/providers,credits', include_video_language: 'de,en,null' });
  const film = art === 'movie';
  const fakten = [];
  if (film && d.runtime) fakten.push(['Laufzeit', `${Math.floor(d.runtime / 60)} Std ${d.runtime % 60} Min`]);
  if (!film && d.number_of_seasons) fakten.push(['Umfang', `${d.number_of_seasons} Staffel${d.number_of_seasons > 1 ? 'n' : ''}, ${d.number_of_episodes} Folgen`]);
  if (!film && d.episode_run_time?.length) fakten.push(['Folgenlänge', `ca. ${d.episode_run_time[0]} Min`]);
  const regie = film ? (d.credits?.crew || []).filter((c) => c.job === 'Director').map((c) => c.name) : (d.created_by || []).map((c) => c.name);
  if (regie.length) fakten.push([film ? 'Regie' : 'Von', regie.slice(0, 2).join(', ')]);
  const cast = (d.credits?.cast || []).slice(0, 4).map((c) => c.name);
  if (cast.length) fakten.push(['Mit', cast.join(', ')]);
  if (!film && d.networks?.length) fakten.push(['Sender/Dienst', d.networks.map((n) => n.name).join(', ')]);
  if (d.vote_count > 20) fakten.push(['TMDB-Wertung', `${d.vote_average.toFixed(1)} / 10`]);
  return {
    untertitel: d.tagline || null, handlung: d.overview || null, genres: (d.genres || []).map((g) => g.name),
    fakten, anbieter: anbieterDE(d['watch/providers']), trailer: yt(d.videos),
    link: `https://www.themoviedb.org/${art}/${d.id}`, linkName: 'TMDB',
  };
}
async function detailsIgdb(env, id) {
  const [g] = await igdb(env, `fields summary,genres.name,themes.name,platforms.abbreviation,involved_companies.company.name,involved_companies.developer,videos.video_id,total_rating,total_rating_count,url; where id = ${Number(id)};`);
  if (!g) return null;
  const fakten = [];
  const dev = (g.involved_companies || []).filter((c) => c.developer).map((c) => c.company?.name).filter(Boolean);
  if (dev.length) fakten.push(['Entwickler', dev.slice(0, 2).join(', ')]);
  if (g.platforms?.length) fakten.push(['Plattformen', g.platforms.map((p) => p.abbreviation).filter(Boolean).join(', ')]);
  if (g.total_rating_count > 5) fakten.push(['Wertung (IGDB)', `${Math.round(g.total_rating)} / 100`]);
  return {
    untertitel: null, handlung: g.summary || null, genres: [...(g.genres || []), ...(g.themes || [])].map((x) => x.name).slice(0, 5),
    fakten, anbieter: { abo: [], leihen: [] }, trailer: g.videos?.[0]?.video_id ? `https://www.youtube.com/watch?v=${g.videos[0].video_id}` : null,
    link: g.url || null, linkName: 'IGDB', handlungSprache: 'en',
  };
}
export async function details(env, id) {
  const key = `details:${id}`;
  const hit = await env.MERK.get(key, 'json');
  if (hit) return hit;
  const [quelle, nr] = id.split(':');
  const d = quelle === 'igdb' ? await detailsIgdb(env, nr) : await detailsTmdb(env, quelle === 'tmdb-movie' ? 'movie' : 'tv', nr);
  if (d) await env.MERK.put(key, JSON.stringify(d), { expirationTtl: TAGE3 });
  return d;
}

// ---------- Beobachten: Neues (Trailer, News) seit dem letzten Blick ----------
// Pro beobachtetem Eintrag liegt im KV ein Zwischenstand (Namen + Trailer), alle 6 Stunden erneuert.
// News kommen aus dem News-Archiv der Seite (/news-archiv.json, zweimal täglich von der GitHub-Aktion gefüllt).
const BEOB_MS = 6 * 3600 * 1000;
const MAX_BEOB = 8;

async function frischBeob(env, e, alt) {
  const [quelle, nr] = e.id.split(':');
  const jetzt = new Date().toISOString();
  if (quelle === 'igdb') {
    const [g] = await igdb(env, `fields name,alternative_names.name,videos.video_id,videos.name; where id = ${Number(nr)};`);
    const bekannt = alt?.bekannt || {};
    const trailer = (g?.videos || []).map((v) => {
      // IGDB nennt kein Datum: Zeitpunkt, an dem das Video zum ersten Mal auftaucht (beim ersten Abruf: alt, also nicht neu)
      if (!bekannt[v.video_id]) bekannt[v.video_id] = alt ? jetzt : '2000-01-01T00:00:00.000Z';
      return { art: 'trailer', titel: v.name || 'Video', link: `https://www.youtube.com/watch?v=${v.video_id}`, quelle: 'YouTube', datum: bekannt[v.video_id] };
    });
    const namen = [g?.name, ...(g?.alternative_names || []).map((a) => a.name)].filter((n) => n && /^[\p{Script=Latin}\p{N}\p{P}\s]+$/u.test(n));
    return { stand: Date.now(), namen: [...new Set(namen)].slice(0, 4), trailer, bekannt };
  }
  const art = quelle === 'tmdb-movie' ? 'movie' : 'tv';
  const d = await tmdb(env, `/${art}/${Number(nr)}`, { append_to_response: 'videos', include_video_language: 'de,en,null' });
  const trailer = (d.videos?.results || []).filter((v) => v.site === 'YouTube' && /Trailer|Teaser/.test(v.type)).map((v) => ({
    art: 'trailer', titel: v.name || v.type, link: `https://www.youtube.com/watch?v=${v.key}`, quelle: v.iso_639_1 === 'de' ? 'YouTube (deutsch)' : 'YouTube', datum: v.published_at,
  }));
  const namen = [d.title || d.name, d.original_title || d.original_name].filter(Boolean);
  return { stand: Date.now(), namen: [...new Set(namen)], trailer };
}

export async function neues(env, liste, archiv) {
  const beob = liste.filter((e) => e.beobachten);
  let n = 0;
  const raus = [];
  for (const e of beob) {
    const key = `beob:${e.id}`;
    let c = await env.MERK.get(key, 'json');
    if ((!c || Date.now() - c.stand > BEOB_MS) && n < MAX_BEOB) {
      n++;
      try { c = await frischBeob(env, e, c); await env.MERK.put(key, JSON.stringify(c)); } catch { /* nächstes Mal */ }
    }
    const kontext = e.medium === 'spiel' ? KONTEXT.spiel : KONTEXT.film;
    const namen = c?.namen?.length ? c.namen : [e.titel];
    const news = archiv.filter((x) => (x.art || 'film') === (e.medium === 'spiel' ? 'spiel' : 'film') && passt(namen, x.titel, kontext))
      .slice(0, 12).map((x) => ({ art: 'news', titel: x.titel, link: x.link, quelle: x.quelle, datum: x.datum }));
    const gesehen = e.gesehen || 0;
    const punkte = [...news, ...(c?.trailer || [])].sort((a, b) => String(b.datum).localeCompare(String(a.datum))).slice(0, 15)
      .map((p) => ({ ...p, neu: Date.parse(p.datum) > gesehen }));
    raus.push({ id: e.id, titel: e.titel, medium: e.medium, bild: e.bild, punkte });
  }
  return raus;
}
