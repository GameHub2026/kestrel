// Guides auf Kestrel Press: Karten und Checklisten zum Abhaken. Jeder Guide ist eine eigene Seite mit eigenem
// Kopierschutz und eigenen Sicherheitsregeln (gebaut im Repo Spiele-Bibliothek, Ordner oeffentlich/).
// Kestrel verlinkt sie nur. Zieht ein Guide auf eine eigene Adresse um (z. B. karte.kestrel.press), hier die
// href ändern, sonst nichts.
export interface Guide {
  id: string;          // Dateiname des Bildes in src/assets/guides/ (optional, ohne Bild: Farbfläche)
  spiel: string;
  titel: string;
  text: string;
  fakten: string[];
  href: string;
  farbe: string;       // Akzent der Kachel, passend zum Guide selbst
  art: 'Karte' | 'Checkliste';
}

export const GUIDES: Guide[] = [
  {
    id: 'leonida-karte',
    spiel: 'GTA VI',
    titel: 'Karte von Leonida',
    text: 'Jeder Fundort auf einer Karte. Abhaken, filtern, nichts doppelt suchen.',
    fakten: ['4.061 Fundorte', '81 Kategorien'],
    href: 'https://leonida-karte.pages.dev/',
    farbe: '#ff8a3d',
    art: 'Karte',
  },
  {
    id: 'gwint-liste',
    spiel: 'The Witcher 3',
    titel: 'Gwint-Kartenliste',
    text: 'Alle Gwint-Karten mit Fundort. Dazu die verpassbaren Karten, die Quests und das Turnier.',
    fakten: ['143 Karten', 'Mit Verpassbaren'],
    href: 'https://gwint-liste.pages.dev/',
    farbe: '#c0392b',
    art: 'Checkliste',
  },
];
