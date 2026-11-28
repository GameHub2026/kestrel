/* Kopierschutz für alle öffentlichen Seiten (Kevin 27.11.2026: „nichts darf kopiert oder genommen werden“).
   Gemeinsamer Baustein, wird von jedem build-oeffentlich.py als kopierschutz.js neben index.html gelegt.
   Grenzen: Was ein Browser anzeigt, liegt beim Besucher. Der Schutz hält alle normalen Wege auf
   (Markieren, Kopieren, Rechtsklick-Menü, Bilder ziehen/speichern, Speichern unter, Quelltext, Drucken,
   Entwicklerwerkzeuge per Tastenkürzel); wer JavaScript abschaltet oder die Dateien direkt abruft, kommt
   trotzdem an Inhalte. Dagegen stehen die Header (_headers) und der Rechtshinweis auf der Seite.
   Eingabefelder (Suche, Notizen) bleiben voll benutzbar, die eigenen Rechtsklick-Funktionen der Seite auch. */
(function () {
  'use strict';
  var HINWEIS = document.documentElement.getAttribute('data-schutz-hinweis') ||
    'Inhalte dieser Seite sind urheberrechtlich geschützt. Kopieren und Weiterverwenden ist nicht gestattet.';

  function inFeld(t) {
    if (!t || t.nodeType !== 1) t = t && t.parentElement;
    if (!t || !t.closest) return false;
    return !!t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  }

  var toastEl = null, toastT = 0;
  function melde() {
    if (!document.body) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'ks-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = HINWEIS;
    toastEl.classList.add('ks-an');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('ks-an'); }, 2600);
  }

  // Kopieren/Ausschneiden: außerhalb von Eingabefeldern landet nur der Hinweis in der Zwischenablage
  function sperreKopie(e) {
    if (inFeld(e.target)) return;
    e.preventDefault();
    try { if (e.clipboardData) e.clipboardData.setData('text/plain', HINWEIS); } catch (_) {}
    melde();
  }
  document.addEventListener('copy', sperreKopie, true);
  document.addEventListener('cut', sperreKopie, true);

  // Markieren außerhalb von Eingabefeldern
  document.addEventListener('selectstart', function (e) { if (!inFeld(e.target)) e.preventDefault(); }, true);

  // Browser-Kontextmenü weg, eigene Rechtsklick-Funktionen der Seite laufen weiter (kein stopPropagation)
  document.addEventListener('contextmenu', function (e) { if (!inFeld(e.target)) e.preventDefault(); }, true);

  // Bilder und Text ziehen (in einen anderen Tab, auf den Schreibtisch)
  document.addEventListener('dragstart', function (e) { if (!inFeld(e.target)) e.preventDefault(); }, true);

  // Tastenkürzel: Speichern, Quelltext, Drucken, Entwicklerwerkzeuge, Alles markieren/Kopieren außerhalb von Feldern
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey, feld = inFeld(e.target);
    var sperren =
      k === 'f12' ||
      (mod && (k === 's' || k === 'u' || k === 'p')) ||
      (mod && (e.shiftKey || e.altKey) && (k === 'i' || k === 'j' || k === 'c' || k === 'k' || k === 'u')) ||
      (!feld && mod && (k === 'a' || k === 'c' || k === 'x'));
    if (!sperren) return;
    e.preventDefault();
    e.stopPropagation();
    melde();
  }, true);

  // Drucken über das Browser-Menü: Druckbild zeigt nur den Hinweis (CSS @media print), hier nur die Meldung
  window.addEventListener('beforeprint', melde);

  // Bilder: nicht ziehbar, kein „Bild sichern“ per Langdruck (iOS über CSS -webkit-touch-callout)
  function bilder(root) {
    var l = (root || document).querySelectorAll ? (root || document).querySelectorAll('img') : [];
    for (var i = 0; i < l.length; i++) l[i].setAttribute('draggable', 'false');
  }
  function start() {
    bilder(document);
    if ('MutationObserver' in window) {
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) {
          var n = ms[i].addedNodes[j];
          if (n.nodeType !== 1) continue;
          if (n.tagName === 'IMG') n.setAttribute('draggable', 'false'); else bilder(n);
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // Seite darf nicht in fremden Rahmen laufen (zusätzlich zu frame-ancestors/X-Frame-Options)
  if (window.top !== window.self) {
    try { window.top.location = window.self.location; } catch (_) { document.documentElement.style.display = 'none'; }
  }
})();
