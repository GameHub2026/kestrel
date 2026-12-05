import { wer, keinZugang } from '../../../server/konto.js';
import { json, ladeListe, speichereListe, erneuere, holeTermine } from '../../../server/merk.js';

export async function onRequest({ request, env }) {
  const k = await wer(request, env);
  if (!k) return keinZugang(request);
  const liste = await ladeListe(env, k);

  if (request.method === 'GET') {
    const alle = new URL(request.url).searchParams.get('erneuern') === 'alle';
    if (await erneuere(env, liste, alle)) await speichereListe(env, liste, k);
    return json(liste);
  }

  const body = request.method === 'DELETE' ? {} : await request.json().catch(() => ({}));
  const id = body.id || new URL(request.url).searchParams.get('id');
  if (!id || !/^(igdb|tmdb-movie|tmdb-tv):\d+$/.test(id)) return json({ fehler: 'Ungültige ID' }, 400);

  if (request.method === 'POST') {
    if (!['spiel', 'film', 'serie'].includes(body.medium)) return json({ fehler: 'Ungültiges Medium' }, 400);
    if (!liste.some((e) => e.id === id)) {
      const daten = await holeTermine(env, id);
      liste.push({ id, medium: body.medium, kalender: true, hinzugefuegt: Date.now(), aktualisiert: Date.now(), ...daten,
        ...(body.beobachten ? { beobachten: true, gesehen: Date.now() } : {}) });
      await speichereListe(env, liste, k);
    }
    return json(liste);
  }
  if (request.method === 'PATCH') {
    const e = liste.find((x) => x.id === id);
    if (e) {
      if ('kalender' in body) e.kalender = !!body.kalender;
      if ('oeffentlich' in body && k.rolle === 'admin') e.oeffentlich = !!body.oeffentlich;
      // Beobachten einschalten: ab jetzt zählt alles Neue (vorher Erschienenes bleibt sichtbar, aber nicht als neu)
      if ('beobachten' in body) { e.beobachten = !!body.beobachten; if (e.beobachten) e.gesehen = Date.now(); }
      await speichereListe(env, liste, k);
    }
    return json(liste);
  }
  if (request.method === 'DELETE') {
    await speichereListe(env, liste.filter((x) => x.id !== id), k);
    return json(await ladeListe(env, k));
  }
  return json({ fehler: 'Methode nicht erlaubt' }, 405);
}
