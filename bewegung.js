/* Home Office · Gemeinsame Bewegungs-Helfer
   Federn, Gummiband am Rand, Ziehen mit Maus/Finger und kurze Vibration auf dem Handy.
   Genutzt von dialog.js (Gedrückt halten / Wischen), lade.js (Welle) und farbrad.js.

   Nach den Helfern aus UI Moments:
   MIT License – Copyright (c) 2026 guanmo-ai
   Permission is hereby granted, free of charge, to any person obtaining a copy of this
   software and associated documentation files (the "Software"), to deal in the Software
   without restriction, including without limitation the rights to use, copy, modify, merge,
   publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons
   to whom the Software is furnished to do so, subject to the following conditions:
   The above copyright notice and this permission notice shall be included in all copies or
   substantial portions of the Software.
   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
   INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
   PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE
   FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
   OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
   DEALINGS IN THE SOFTWARE. */
(() => {
  'use strict';
  const klemme = (v, min, max) => Math.min(max, Math.max(min, v));
  // Bewegung aus: Systemeinstellung „Bewegung reduzieren“ oder Einstellungen → Effekte aus
  const aus = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.glasfx === 'aus';
  const handy = () => !!(window.officeHome && window.officeHome.mobil);

  // Über den Rand hinaus gezogen: wird immer zäher
  function gummiband(wert, min, max, grenze = 28) {
    const rand = klemme(wert, min, max);
    const ueber = (wert - rand) * .35;
    return rand + ueber / (1 + Math.abs(ueber) / grenze);
  }

  // Gedämpfte Feder für mehrere Werte zugleich; behält die Lage, wenn sie unterbrochen wird
  function feder(start, malen, an = () => !aus()) {
    let wert = start, bild = 0;
    const halt = () => { cancelAnimationFrame(bild); bild = 0; };
    function setze(neu) { halt(); wert = neu; malen(wert); }
    function zu(ziel, tempo = []) {
      halt();
      if (!an()) return setze(ziel);
      const von = wert, t0 = performance.now();
      function tick(jetzt) {
        const t = Math.max(0, jetzt - t0) / 1000;
        if (!an() || t >= .48) return setze(ziel);
        const abkl = Math.exp(-15 * t), cos = Math.cos(13 * t), sin = Math.sin(13 * t);
        wert = ziel.map((ende, i) => {
          const weg = von[i] - ende, v = klemme(tempo[i] ?? 0, -1100, 1100);
          return ende + abkl * (weg * cos + (v + 15 * weg) / 13 * sin);
        });
        malen(wert);
        bild = requestAnimationFrame(tick);
      }
      bild = requestAnimationFrame(tick);
    }
    return { get wert() { return wert; }, setze, zu, halt };
  }

  // Kurze Vibration – nur auf dem Handy bzw. bei Fingerbedienung (am PC passiert nichts)
  function vibrieren(ms = 10, ev) {
    if (ev && ev.pointerType && ev.pointerType !== 'touch') return;
    if (!ev && !handy()) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* nicht unterstützt */ }
  }

  // Ziehen mit Maus/Finger. Waagrechtes Ziehen am Finger beginnt erst, wenn es gegen
  // senkrechtes Scrollen gewinnt. end() bekommt {losgelassen, vx, vy} (px pro Sekunde).
  // halten: true = langes Drücken (Android meldet dabei „contextmenu“ – das beendet es dann nicht).
  function ziehen(griff, { start, bewegt, ende, waagrecht = false, halten = false }) {
    const fenster = griff.ownerDocument.defaultView, doc = griff.ownerDocument;
    let aktiv;
    griff.addEventListener('pointerdown', ev => {
      if (aktiv || ev.button !== 0 || !ev.isPrimary || ev.ctrlKey) return;
      const hoerer = new AbortController(), opt = { signal: hoerer.signal, capture: true };
      const ursprung = ev, wartetFinger = waagrecht && ev.pointerType === 'touch';
      let begonnen = false, proben = [{ x: ev.clientX, y: ev.clientY, t: ev.timeStamp }];
      aktiv = hoerer;
      function beginnen() {
        if (start && start(ursprung) === false) return false;
        begonnen = true; griff.dataset.zieht = '';
        try { griff.focus({ preventScroll: true }); griff.setPointerCapture(ursprung.pointerId); } catch (e) { /* schon weg */ }
        return true;
      }
      function fertig(e, losgelassen = false) {
        if (aktiv !== hoerer) return;
        aktiv = undefined; hoerer.abort();
        if (!begonnen) return;
        delete griff.dataset.zieht;
        try { if (griff.hasPointerCapture(ursprung.pointerId)) griff.releasePointerCapture(ursprung.pointerId); } catch (x) { /* egal */ }
        const letzte = proben[proben.length - 1], erste = proben[0];
        const alter = losgelassen ? e.timeStamp - letzte.t : Infinity;
        const sek = Math.max(.008, (letzte.t - erste.t) / 1000), gewicht = Math.max(0, 1 - alter / 100);
        if (ende) ende(e, { losgelassen, vx: (letzte.x - erste.x) * gewicht / sek, vy: (letzte.y - erste.y) * gewicht / sek });
      }
      if (!wartetFinger && !beginnen()) return fertig(ev);
      if (ev.pointerType === 'mouse') ev.preventDefault();
      fenster.addEventListener('pointermove', e => {
        if (e.pointerId !== ursprung.pointerId) return;
        if (e.pointerType === 'mouse' && !(e.buttons & 1)) return fertig(e);
        if (!begonnen) {
          const x = Math.abs(e.clientX - ursprung.clientX), y = Math.abs(e.clientY - ursprung.clientY);
          if (y >= 7 && y >= x) return fertig(e);
          if (x < 7 || x <= y) return;
          if (!beginnen()) return fertig(e);
        }
        const p = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        proben.push(p);
        while (proben.length > 2 && p.t - proben[1].t >= 100) proben.shift();
        if (bewegt) bewegt(e);
      }, opt);
      for (const typ of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        fenster.addEventListener(typ, e => {
          if (e.pointerId !== ursprung.pointerId) return;
          if (typ === 'lostpointercapture' && e.composedPath()[0] !== griff) return;
          fertig(e, typ === 'pointerup');
        }, opt);
      }
      for (const typ of ['contextmenu', 'blur', 'pagehide']) fenster.addEventListener(typ, e => { if (typ === 'contextmenu' && halten) { e.preventDefault(); return; } fertig(e); }, { signal: hoerer.signal, capture: typ === 'contextmenu' });
      doc.addEventListener('visibilitychange', e => fertig(e), opt);
    });
  }

  window.ohBewegung = { aus, handy, klemme, gummiband, feder, vibrieren, ziehen };
})();
