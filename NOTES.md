# Notizen: kestrel

Regeln: Nur diese Datei ändern, maximal 40 Zeilen, Veraltetes streichen. Dateien anderer Bereiche nicht anfassen.

## Erledigt
- 01.11.2026: Komplett-Redesign im Stil von apple.com, gepusht (Commit a951d97). Neu: `Ring.astro` (Wertungsring), Apple-Footer, Textseite im Newsroom-Stil mit Steckbrief als „Technische Daten“.
- `Reel.astro`: Bildstrecke auf der Startseite nach motionin.design „Cinema Reel“ (Spiele, Filme, Serien, Demnächst, Archiv). Bilder in `src/assets/reel/` (1672 × 941 px), Prompts in `src/assets/reel/_Bildprompts.md`, Bildausschnitt fürs Handy per `fokus` in `src/pages/index.astro`.
- 01.11.2026: Logo „Ring“ (mit Skill logo-design): Wertungsring läuft in Hakenschnabel aus, Punkt = Auge. Auf der Startseite statt der drei Ringe (`Falke.astro`, currentColor), Favicon/ICO/Touch-Icon/Manifest in `public/`. Master, Kleinfassung, Varianten und Regeln in `marke/`. Auch im Glasschild der Navigation (Kleinfassung, 20 px). Gepusht (Commit 9f5acb0 und Folgecommit), online geprüft. Skill liegt in `~/.claude/skills/logo-design`.
- `DESIGN.md` neu für das Apple-Design. Ungenutzte Pakete entfernt. 05.11.2026: „Ich folge“ lädt Spiele-Cover groß (`gross()` in `src/pages/serien/index.astro`, IGDB `t_cover_small` → `t_cover_big_2x`), gepusht.
- `.claude/launch.json`: `kestrel` (`npm run dev`, Port 4321). Blockiert ein Text lokal den Build: Projekt ohne `node_modules` in den Scratchpad kopieren, Text dort auf `entwurf: true`, `node_modules.nosync` verlinken, dort bauen. Im versteckten Browser-Fenster laufen requestAnimationFrame und CSS-Übergänge nicht; Bewegung dann per Timer-Ersatz für requestAnimationFrame messen.
- 05.11.2026: Kritik Dune: Awakening (Claude, locker, Steckbrief ohne ✎, Bilder verkleinert) mit Commit 44351d1 veröffentlicht und gepusht (`entwurf: false`), am 26.11.2026 geprüft. Gemini raus: `Veröffentlichen.command` prüft nur noch per `tools/text-pruefen.mjs`, ob jeder Text mit Interview-Antworten auch Text hat; Texte schreibt Claude mit Skill `vermenschlichen` (Regel in CLAUDE.md).
- 28.11.2026: Name „Kestrel Press“, Claim „On point.“ (Wortmarke in Nav, Startseite, Titel, Manifest, Footer). Neuer Bereich Guides (`/guides/`, Daten `src/data/guides.ts`, Links auf die öffentlichen Seiten), in der Leiste nach Sammlung, Archiv rutscht nach unten (Handy: unter „Mehr“). Reel-Karte Guides, Texte gekürzt. Impressum, Datenschutz, Kopierschutz (`public/kopierschutz.js` = Baustein aus Spiele-Bibliothek `oeffentlich/_bausteine/`), Sicherheits-/KI-Header, robots.txt. Leeres Glasschild oben links auf der Startseite blendet erst beim Scrollen ein. Guides-Bilder (guides.webp, guides-hell.webp) eingelegt, eigener kräftiger Schleier, Akzent Bernstein (--reel-guides).
- 28.11.2026: Ruckeln beim Scrollen behoben: Bildstrecke setzt transform/opacity/filter direkt je Element statt vererbter Variablen --d/--a (Abdunkeln als eigene Fläche, Text-Unschärfe max. 6 px, unsichtbare Karten übersprungen, Layout nur bei Größenänderung gemessen), Manifest misst erst alle Wörter und schreibt dann, Footer setzt --kante-ton nur bei Wechsel, Randschleier 3 statt 6 backdrop-filter-Ebenen.
- 30.11.2026: Projekt-Skill `kritik` (`.claude/skills/kritik/`, Fragenkatalog in `fragen.md`): Kevin sagt „Test zu X“, Claude legt den Text an, recherchiert, interviewt im Chat, schreibt, zeigt Vorschau, veröffentlicht nach Freigabe. Noch nicht an einem echten Titel erprobt.
- 05.12.2026: Konten (nur Einladung, Mail+Passwort oder Google, Apple später): `/konto/`, `/admin/`, Plex-Wünsche `/wuensche/`, eigene Merkliste/„Ich folge“/Kalender je Konto, Server `server/konto.js`. Online; Admin-Konto eingerichtet und Google-Anmeldung von Kevin bestätigt (05.12.2026, Cloud-Projekt „Kestrel Press“, Secrets im Cloudflare-Dashboard). Lokal bauen geht nur in Scratchpad-Kopie mit frischem `npm ci` (iCloud-node_modules hängt), Wrangler lokal braucht compatibility_date ≤ 2026-09-25.
- 05.12.2026: Manifest, Kopfzeile, Fußzeile und Seitenbeschreibung ohne „bewertet“ (Link „Texte lesen“); Kevins Wunsch: öffentliche Texte klug und ansprechend, Werten nicht in den Vordergrund. Gepusht (05.12.2026).

## Offen
- Domain kestrelpress.org seit 04.12.2026 (pages.dev leitet weiter). `tools/secrets-setzen.sh` liest jetzt `~/Developer/Spiele-Bibliothek/api-keys.txt`.
- [bald] GitHub-Repo kestrel auf privat stellen (Kevin, Settings → Change visibility); sonst bleibt alles per Git kopierbar.
- `archiv-hell.jpeg` zeigt ein echtes Super-Mario-Modul (Nintendo-Logo) und eine Fujifilm-Dose; auf Kevins Wunsch trotzdem veröffentlicht. Bei Bedarf gleichnamig ersetzen.
- Logo ohne Schriftzug-Pfad und ohne Markenrecherche; Bildstrecke kein 4K (schärfere Bilder gleichnamig in `src/assets/reel/`).
- Kevins Texte (Gears of War E Day, Cover Our Flag Means Death) bearbeitet er noch selbst und veröffentlicht sie dann. Nicht anfassen, nicht mitcommitten.

## Entscheidungen
- Name Kestrel Press mit Claim „On point.“ – Kestrel bleibt Marke, „Press“ fasst Kritiken und Guides als Veröffentlichungen; „On point“ als Spruch, weil als Name zu beliebig und on-point.de vergeben.
- Guides als Links auf eigene Seiten statt in Kestrel eingebaut – jede Seite behält eigenen Bau, Kopierschutz und Header.
- Hell/Dunkel-Schalter doch wieder eingebaut – Kevins Wunsch; ohne Wahl gilt die Systemeinstellung.
- Medienfarben wie Apple-Watch-Ringe: Film rot, Spiel grün, Serie türkis – Blau bleibt für Links und Knöpfe.
- Wertung als Ring, gefüllt bis zur Zahl – zeigt die eine Skala auf einen Blick.
- Logo „Ring“ statt Falkensilhouette – verbindet den Wertungsring mit dem Turmfalken; einfarbig für Hell/Dunkel; Bartstreif weggelassen, las sich als „i“.
- Design kommt aus dem Apple-Skill (`apple-design`), nicht aus impeccable – `.impeccable/` ist veraltet und bleibt unbeachtet.
- Systemschrift (SF Pro), Inter als Ersatz außerhalb von Apple-Geräten.
- Bildstrecke über natürliches Scrollen mit sanftem Einrasten statt abgefangenem Mausrad; Kürzel ⌥-Ziffern statt ⌘ (gehören den Browser-Tabs).
- „Sammlung“ statt „Texte“ für Spiele, Filme, Serien – passt zu „Kestrel ist meine Sammlung“.
- Reiter selbst gezeichnet statt Vorlagenbild eingebunden – das Bild gehört dem Designer; Haltung und Stil nachgebaut.
- Footer in Hell und Dunkel gleich blau – feste Druckfarbe der Illustration.
- Bilder über `src/assets` statt `public` – Astro verkleinert sie automatisch zu WebP.
- Helle Bildkarten blenden per `--hell-an` über das dunkle Bild – weicher Wechsel beim Umschalten, ohne helles Bild bleibt die Karte dunkel.
- Helles Archivbild trotz Nintendo-/Fujifilm-Marken veröffentlicht – Kevins ausdrückliche Entscheidung.
