# Kestrel

Kevins öffentliche Seite für Tests und Kritiken zu Spielen, Filmen und Serien.
Technik: Astro (statische Seite aus Markdown), Hosting: Cloudflare Pages (`kestrel-2tf.pages.dev`).

## Schreiben (in Obsidian)

1. Doppelklick auf **`Neuer Text.command`**: Medium wählen, Titel eingeben. Es entsteht ein eigener Ordner `Texte/<Spiele|Filme|Serien>/<Titel>/` mit der Notiz, die sich in Obsidian öffnet.
2. Steckbrief oben ausfüllen (✎-Hinweise ersetzen). Wertung immer selbst eintragen.
3. Das **Interview** beantworten: Stichworte direkt unter den Kästen reichen. Mindestens 3 Antworten.
4. Bilder in den Kasten **„Bilder“** ziehen und darunter kurz schreiben, was sie zeigen. Sie landen automatisch im Ordner des Textes. Titelbild: Dateiname ins Feld `bild` (z. B. `cover.jpg`).
5. Claude Bescheid sagen: Claude schreibt aus dem Interview den Text (oberhalb der INTERVIEW-Zeile), Regeln in `CLAUDE.md` unter „Kritiken schreiben“. Du liest ihn gegen.
6. Doppelklick auf **`Veröffentlichen.command`**: Bilder werden verkleinert, dann wird geprüft, ob jeder Text mit Interview-Antworten auch einen Text hat. Mit `entwurf: false` geht er online, sonst nur lokal sichtbar.

Alles unterhalb der Zeile `<!-- INTERVIEW … -->` bleibt privat.

**Alte Wertung nie ändern.** Wenn du etwas später anders siehst, unter `nachtraege:` einen Eintrag mit Datum anhängen.

Dateien, die mit `_` beginnen, werden nie veröffentlicht.

## Lokal ansehen

```bash
npm run dev
```

Dann <http://localhost:4321> öffnen. (`node_modules` liegt als `node_modules.nosync` außerhalb der iCloud-Synchronisierung.)

## Veröffentlichen

Repo: <https://github.com/GameHub2026/kestrel> (öffentlich: auch Entwürfe in `Texte/` sind dort lesbar).
Jeder `git push` auf `main` baut die Seite bei Cloudflare Pages neu. Öffentlich, **ohne** Cloudflare Access.

### Einmalig: Cloudflare Pages verbinden

1. <https://dash.cloudflare.com> → **Workers & Pages** → **Erstellen** → Reiter **Pages** → **Vorhandenes Git-Repository importieren**.
2. GitHub wählen. Falls `kestrel` nicht in der Liste steht: **GitHub-Berechtigungen konfigurieren** und dem Cloudflare-App-Zugriff das Repo `GameHub2026/kestrel` hinzufügen.
3. Repo `kestrel` auswählen → **Einrichtung beginnen**.
4. Projektname: `kestrel` (ergibt `kestrel-2tf.pages.dev`, weil `kestrel` vergeben ist). Produktionszweig: `main`.
5. Framework-Voreinstellung: **Astro**. Build-Befehl: `npm run build`. Ausgabeverzeichnis: `dist`. (Die Node-Version kommt aus `.node-version`.)
6. **Speichern und bereitstellen.** Kein Access/Zero-Trust einrichten.

Bekommt das Projekt eine andere Adresse als `kestrel-2tf.pages.dev` (Name vergeben), in `astro.config.mjs` den Wert `site` anpassen.

## Konten (nur mit Einladung)

Anmelden mit Mail und Passwort oder mit Google unter `/konto/`. Jedes Konto hat eigene Merkliste, „Ich folge“ (ohne Trakt), Kalender-Abo und Plex-Wünsche (`/wuensche/`). Der Admin (Kevin) lädt unter `/admin/` ein, sperrt, löscht und erzeugt Links zum Passwort-Setzen; er sieht alle Plex-Wünsche und setzt ihren Stand.

- Einmalig nach dem ersten Deploy: `/konto/einrichten/` mit dem alten Merkliste-Schlüssel (`MERK_TOKEN`) öffnen. Das Admin-Konto übernimmt Kevins bisherige Daten (`liste`, `serien` im KV); andere Konten liegen unter `liste:<id>`, `serien:<id>`.
- Server-Code: `server/konto.js`, `functions/api/konto/`, `functions/api/admin/`, `functions/api/wuensche/`. Sitzung im Keks `kp_sitzung` (HttpOnly), `kp_da` ist nur der Hinweis für die Leiste.
- Google: `GOOGLE_CLIENT_ID` und `GOOGLE_CLIENT_SECRET` als Pages-Secrets (`tools/secrets-setzen.sh`). Ohne sie bleibt der Google-Knopf aus.
- `MERK_TOKEN` im Kopf `x-merk-token` gilt weiter als Admin (GitHub-Lauf), die alte Kalender-Adresse damit auch.

## Merkliste (privat)

`kestrelpress.org/merkliste/` ist privat (nicht in Suchmaschinen, nur mit Konto). Suchen, merken, Termine verfolgen; Termine kommen von IGDB (Spiele) und TMDB (Filme, Serien) und werden alle 12 Stunden beim Abruf erneuert. Der Kalender lässt sich in Apple Kalender abonnieren.

- Daten: Cloudflare-KV `MERK` (siehe `wrangler.toml`), Server-Code in `server/merk.js` und `functions/`.
- Schlüssel: stehen in `api-keys.txt` der Spiele-Bibliothek und werden mit `tools/secrets-setzen.sh` ins Pages-Projekt übertragen (danach einmal neu deployen).
- Kalender-Selbsttest: `node tools/test-kalender.mjs`.

## Obsidian-Listen

In jedem Ordner liegen `_Ideen.md`, `_Topliste 2026.md` und eine Schreibhilfe `_So schreibe ich über …`. Ideen und Toplisten sind per `.gitignore` aus dem öffentlichen Repo herausgehalten und liegen nur in iCloud.
