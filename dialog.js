/* Home Office – eigene Fenster statt Windows-Fenster (2.20.0)
   ohFrage(text, opt)   → Promise<boolean>        (statt confirm)
   ohEingabe(text, vorgabe, opt) → Promise<string|null> (statt prompt)
   ohHinweis(text, opt) → Promise<void>           (statt alert; window.alert wird umgeleitet)
   opt: {titel, ja, nein, gefahr, bestaetigen}. Aussehen folgt Glas/Klassisch und Hell/Dunkel über die CSS-Variablen.
   Texte werden über window.ohT übersetzt (Wörterbuch in i18n.js / i18n-en.js).

   2.23 – Gefährliche Bestätigungen haben keinen roten Knopf mehr (Leons Wahl):
   - Löschen (Dokumente, E-Mails, Briefe, alles andere): „Gedrückt halten“ – Maus, Finger oder Enter/Leertaste
     halten, bis der Knopf voll ist (nach „Hold to Confirm“ aus UI Moments).
   - Trennen, Abmelden, Entkoppeln, Aufheben, Ersetzen, Schlüssel, Verbindungen, Konten: „Zum Bestätigen schieben“ –
     Knopf bis zum Ende ziehen oder Enter/Leertaste halten (nach „Swipe to Confirm“ aus UI Moments).
   - opt.bestaetigen = 'halten' | 'wischen' | 'knopf' legt die Art fest, sonst wird sie aus dem Text bestimmt.
   - Auf dem Handy vibriert es kurz, wenn bestätigt ist.

   Bewegung nach „Hold to Confirm“ und „Swipe to Confirm“ aus UI Moments:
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
(function () {
  'use strict';
  const tr = s => (window.ohT ? window.ohT(s) : s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const B = () => window.ohBewegung;
  const DAUER = 1100; // so lange halten (ms)

  const css = `
#ohDlgBg{position:fixed;inset:0;z-index:3000;display:grid;place-items:center;padding:20px;background:rgba(11,18,32,.45);backdrop-filter:blur(3px);animation:ohDlgBgIn .18s ease both}
:root[data-look=glas] #ohDlgBg{background:rgba(5,8,14,.55);backdrop-filter:blur(6px)}
#ohDlg{--ohd-feder:cubic-bezier(.3,1.45,.5,1);--ohd-rot:#D9474D;width:min(460px,100%);background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:24px;padding:24px 24px 18px;box-shadow:0 24px 64px rgba(11,18,32,.35);animation:ohDlgIn .26s cubic-bezier(.34,1.4,.64,1) both;font-family:var(--font,inherit)}
:root[data-look=glas] #ohDlg{background:var(--glas-fest);border-color:var(--glas-rand);box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.16)}
#ohDlg .ohdi{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;margin-bottom:12px;background:var(--accent-soft,rgba(169,184,202,.16));color:var(--accent2,#4F6785)}
#ohDlg.gefahr .ohdi{background:var(--danger-soft);color:var(--danger)}
#ohDlg h3{margin:0 0 6px;font-size:19px;font-weight:600;line-height:1.3;color:var(--ink);font-family:inherit;letter-spacing:0;text-transform:none}
#ohDlg p{margin:0;color:var(--muted);font-size:14.5px;line-height:1.55;white-space:pre-line;overflow-wrap:anywhere}
#ohDlg input{width:100%;box-sizing:border-box;margin-top:14px;padding:11px 15px;border-radius:14px;border:1px solid var(--line);background:var(--panel2,transparent);color:var(--ink);font:inherit;font-size:15px}
#ohDlg input:focus{outline:3px solid var(--accent-soft,rgba(169,184,202,.3));border-color:var(--focus,#A9B8CA)}
#ohDlg .ohdk{display:flex;gap:10px;justify-content:flex-end;align-items:center;margin-top:20px;flex-wrap:wrap}
#ohDlg .ohdk .btn{padding:9px 20px}
#ohDlg .btn.rot{background:var(--ohd-rot);border-color:var(--ohd-rot);color:#fff}
#ohDlg .ohdt{margin-top:12px;font-size:11.5px;color:var(--muted);opacity:.8;min-height:1.4em;transition:color .2s}
#ohDlg .ohdt kbd{font-family:inherit;border:1px solid var(--line);border-radius:6px;padding:0 6px;margin:0 2px}
#ohDlg .ohdt.hinweis{color:var(--danger);opacity:1;font-weight:600}
/* Gedrückt halten (Löschen) */
#ohDlg .ohhalt{position:relative;display:inline-grid;place-items:center;min-width:0;height:40px;padding:0 20px;border:1px solid color-mix(in srgb,var(--danger) 45%,transparent);border-radius:20px;
  background:transparent;color:var(--danger);font:inherit;font-size:14px;font-weight:600;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  touch-action:none;-webkit-tap-highlight-color:transparent;transition:width .55s var(--ohd-feder),padding .55s var(--ohd-feder),scale .25s var(--ohd-feder),background .3s,color .3s,border-color .3s}
#ohDlg .ohhalt:focus-visible{outline:2px solid var(--focus,#A9B8CA);outline-offset:2px}
#ohDlg .ohhalt[data-haelt]{scale:.965}
#ohDlg .ohh-fill{position:absolute;inset:0;background:color-mix(in srgb,var(--danger) 28%,transparent);transform-origin:left center;scale:0 1}
#ohDlg[dir=rtl] .ohh-fill{transform-origin:right center}
#ohDlg .ohh-label{position:relative;display:inline-flex;align-items:center;gap:7px;white-space:nowrap;transition:opacity .2s,filter .2s}
#ohDlg .ohh-label svg{width:16px;height:16px;flex:none}
#ohDlg .ohh-haken{position:absolute;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:24;stroke-dashoffset:24;transition:stroke-dashoffset .4s cubic-bezier(.16,1,.3,1) .2s}
#ohDlg .ohhalt[data-fertig]{padding:0;background:var(--ohd-rot);border-color:var(--ohd-rot);color:#fff;cursor:default}
#ohDlg .ohhalt[data-fertig] .ohh-label{opacity:0;filter:blur(3px)}
#ohDlg .ohhalt[data-fertig] .ohh-fill{opacity:0}
#ohDlg .ohhalt[data-fertig] .ohh-haken{stroke-dashoffset:0}
/* Zum Bestätigen schieben (Trennen, Ersetzen …) */
#ohDlg .ohwisch{--x:0;--p:0;position:relative;flex:0 1 264px;min-width:214px;height:48px;border-radius:24px;background:var(--danger-soft);overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#ohDlg .ohwisch::before{content:'';position:absolute;inset:0;border-radius:24px;background:color-mix(in srgb,var(--danger) 26%,transparent);transform:scaleX(calc(.19 + .81 * var(--p)));transform-origin:left center}
#ohDlg[dir=rtl] .ohwisch::before{transform-origin:right center}
#ohDlg .ohw-text{position:absolute;inset-block:0;inset-inline:52px 12px;display:flex;align-items:center;justify-content:center;gap:3px;color:var(--danger);font-size:13px;font-weight:600;white-space:nowrap;opacity:calc(1 - var(--p) * 1.3);pointer-events:none}
#ohDlg .ohw-text span{margin-inline-end:6px;overflow:hidden;text-overflow:ellipsis}
#ohDlg .ohw-text i{flex:none;width:7px;height:7px;border-right:2px solid currentColor;border-top:2px solid currentColor;rotate:45deg;animation:ohwHinweis 1.6s ease-in-out calc(var(--n) * .16s) infinite}
#ohDlg[dir=rtl] .ohw-text i{rotate:-135deg}
#ohDlg .ohwisch[data-zieht] .ohw-text i,#ohDlg .ohwisch[data-fertig] .ohw-text i{animation:none}
@keyframes ohwHinweis{0%,100%{opacity:.2}40%{opacity:1}}
#ohDlg .ohw-knopf{position:absolute;top:4px;inset-inline-start:4px;display:grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:var(--ohd-rot);color:#fff;cursor:grab;
  touch-action:pan-y;transform:translateX(calc(var(--x) * 1px));transition:scale .13s cubic-bezier(.2,.9,.34,1.16);-webkit-tap-highlight-color:transparent}
#ohDlg .ohw-knopf:focus-visible{outline:2px solid #fff;outline-offset:-5px}
#ohDlg .ohwisch[data-zieht] .ohw-knopf{scale:.96;cursor:grabbing}
#ohDlg .ohw-knopf svg{grid-area:1/1;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:opacity .2s,scale .3s var(--ohd-feder)}
#ohDlg[dir=rtl] .ohw-knopf .los{scale:-1 1}
#ohDlg .ohw-knopf .fertig{opacity:0;scale:.4}
#ohDlg .ohwisch[data-fertig] .ohw-knopf .los{opacity:0;scale:.4}
#ohDlg .ohwisch[data-fertig] .ohw-knopf .fertig{opacity:1;scale:1}
@media (max-width:480px){#ohDlg .ohwisch{flex:1 1 100%}}
@keyframes ohDlgIn{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
@keyframes ohDlgBgIn{from{opacity:0}to{opacity:1}}
:root[data-glasfx=aus] #ohDlg,:root[data-glasfx=aus] #ohDlgBg{animation:none}
:root[data-glasfx=aus] #ohDlg .ohw-text i{animation:none;opacity:.7}
@media (prefers-reduced-motion:reduce){#ohDlg,#ohDlgBg{animation:none}#ohDlg .ohw-text i{animation:none;opacity:.7}#ohDlg .ohhalt,#ohDlg .ohh-haken,#ohDlg .ohw-knopf svg{transition:none}}`;
  function stil() { if (document.getElementById('ohDlgCss')) return; const s = document.createElement('style'); s.id = 'ohDlgCss'; s.textContent = css; document.head.appendChild(s); }

  const IKON = {
    frage: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8v.2"/></svg>',
    info: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/></svg>',
    stift: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l11-11-4-4L4 16z"/></svg>',
    muell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    ersetzen: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/></svg>',
    trennen: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 14.5 7 17a3.5 3.5 0 0 1-5-5l2.5-2.5M14.5 9.5 17 7a3.5 3.5 0 0 1 5 5l-2.5 2.5M8 4v2M4 8h2M16 20v-2M20 16h-2"/></svg>'
  };
  const MUELL_KLEIN = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h12M8 6V4h4v2m-6.5 0 .7 10h7.6l.7-10M8.5 9v4.5m3-4.5v4.5"/></svg>';
  const GEFAHR = /lösch|entfern|aufheben|trennen|ersetz|LÖSCHEN/i;
  // Schieben statt Halten: Verbindungen/Geräte trennen, Konten und Schlüssel, Ersetzen, Aufheben, Widerrufen
  const WISCH = /trenn|abmeld|entkoppel|aufheb|ersetz|widerruf|abbrech|kündig|schlüssel|verbindung|konto entfernen/i;
  const HALTEN = { 'Löschen': 'Halten zum Löschen', 'Entfernen': 'Halten zum Entfernen', 'Aufheben': 'Halten zum Aufheben', 'Trennen': 'Halten zum Trennen', 'Ersetzen': 'Halten zum Ersetzen' };
  const SCHIEBEN = { 'Löschen': 'Zum Löschen schieben', 'Entfernen': 'Zum Entfernen schieben', 'Aufheben': 'Zum Aufheben schieben', 'Trennen': 'Zum Trennen schieben', 'Ersetzen': 'Zum Ersetzen schieben', 'Abmelden': 'Zum Abmelden schieben', 'Entkoppeln': 'Zum Entkoppeln schieben' };
  const haltText = t => HALTEN[t] ? tr(HALTEN[t]) : tr('Halten') + ': ' + tr(t);

  /* „Link aufheben? Die Datei …“ → Titel „Link aufheben?“, Text „Die Datei …“ */
  function teilen(text, titel) {
    const t = String(text == null ? '' : text).trim();
    if (titel) return [titel, t];
    if (/^[^\n]{1,60}:$/.test(t)) return [t.slice(0, -1), ''];   // „Name der Vorlage:“ → nur Titel
    const m = t.match(/^([^?\n]{3,90}\?)\s*([\s\S]*)$/);
    if (m) return [m[1], m[2]];
    return ['', t];
  }

  /* „Gedrückt halten“ – nach Hold to Confirm (UI Moments) */
  function haltenBinden(knopf, sagen, bestaetigt) {
    const b = B(), fuell = knopf.querySelector('.ohh-fill'), label = knopf.querySelector('.ohh-label');
    let lauf = null, zittern = null, seit = 0, uhr = 0, zeiger = null, fertig = false;
    const stand = b.feder([0], ([v]) => { fuell.style.scale = b.klemme(v, 0, 1) + ' 1'; });
    function druck(ev) {
      if (fertig || knopf.hasAttribute('data-haelt')) return false;
      seit = performance.now(); zeiger = ev || null; knopf.dataset.haelt = '';
      stand.halt();
      if (!b.aus()) {
        lauf = fuell.animate([{ scale: fuell.style.scale || '0 1' }, { scale: '1 1' }], { duration: DAUER, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'forwards' });
        zittern = label.animate([{ translate: '0 0' }, { translate: '-.6px 0' }, { translate: '.6px 0' }, { translate: '0 0' }], { duration: 110, iterations: Infinity, delay: DAUER * .55 });
      } else stand.setze([1]);
      clearTimeout(uhr); uhr = setTimeout(geschafft, DAUER);
      return true;
    }
    function los() {
      if (!knopf.hasAttribute('data-haelt')) return;
      delete knopf.dataset.haelt; clearTimeout(uhr);
      const jetzt = parseFloat(getComputedStyle(fuell).scale) || 0;
      if (lauf) lauf.cancel(); if (zittern) zittern.cancel();
      stand.setze([jetzt]); stand.zu([0]);
      if (performance.now() - seit < 240) sagen('Länger gedrückt halten');
    }
    function geschafft() {
      if (!knopf.hasAttribute('data-haelt')) return;
      if (lauf) lauf.cancel(); if (zittern) zittern.cancel();
      stand.setze([1]); delete knopf.dataset.haelt;
      fertig = true; knopf.dataset.fertig = ''; knopf.style.width = '40px';
      knopf.setAttribute('aria-label', tr('Bestätigt'));
      b.vibrieren(14, zeiger);
      bestaetigt();
    }
    knopf.style.width = knopf.offsetWidth + 'px'; // feste Breite, damit das Schrumpfen zum Kreis gleitet
    b.ziehen(knopf, { halten: true, start(ev) { if (!druck(ev)) return false; }, ende() { los(); zeiger = null; } });
    knopf.addEventListener('contextmenu', e => e.preventDefault());
    return { druck: () => druck(null), los, fokus: knopf };
  }

  /* „Zum Bestätigen schieben“ – nach Swipe to Confirm (UI Moments) */
  function wischenBinden(spur, rtl, sagen, bestaetigt) {
    const b = B(), knopf = spur.querySelector('.ohw-knopf'), richt = rtl ? -1 : 1;
    const max = () => Math.max(1, spur.offsetWidth - knopf.offsetWidth - 8);
    let ursprung = 0, start0 = 0, mass = 1, fertig = false, tastLauf = 0, tastSeit = 0;
    const lage = b.feder([0], ([x]) => { spur.style.setProperty('--x', (x * richt).toFixed(2)); spur.style.setProperty('--p', b.klemme(x / max(), 0, 1).toFixed(3)); });
    function geschafft(ev) {
      if (fertig) return; fertig = true;
      cancelAnimationFrame(tastLauf); tastLauf = 0;
      lage.zu([max()]); spur.dataset.fertig = '';
      knopf.setAttribute('aria-label', tr('Bestätigt'));
      if (!b.aus()) knopf.animate([{ scale: '.96' }, { scale: '1.06' }, { scale: '1' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.34,1.16)' });
      b.vibrieren(14, ev);
      bestaetigt();
    }
    b.ziehen(knopf, {
      waagrecht: true,
      start(ev) {
        if (fertig) return false;
        lage.halt(); cancelAnimationFrame(tastLauf); tastLauf = 0;
        mass = spur.getBoundingClientRect().width / spur.offsetWidth || 1;
        ursprung = ev.clientX / mass; start0 = lage.wert[0]; spur.dataset.zieht = '';
      },
      bewegt(ev) {
        const m = max(), x = start0 + (ev.clientX / mass - ursprung) * richt, snap = m - 12;
        lage.setze([b.gummiband(x > snap && x < m ? snap + Math.sqrt((x - snap) / 12) * 12 : x, 0, m, 20)]);
      },
      ende(ev, { losgelassen, vx }) {
        delete spur.dataset.zieht;
        if (fertig) return;
        const x = lage.wert[0], m = max(), v = vx / mass * richt;
        if (losgelassen && (x >= m * .88 || (x > m * .32 && v > 450 && x + v * .12 >= m))) geschafft(ev);
        else { lage.zu([0], [v * .4]); if (losgelassen && x > 6) sagen('Bis zum Ende schieben'); }
      }
    });
    // Tastatur: Enter/Leertaste halten schiebt den Knopf in DAUER ans Ende; Pfeiltasten schieben stückweise
    function druck() {
      if (fertig || tastLauf) return;
      lage.halt();
      const von = lage.wert[0], m = max(); tastSeit = performance.now();
      const schritt = jetzt => {
        const t = Math.min(1, (jetzt - tastSeit) / DAUER), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        lage.setze([von + (m - von) * e]);
        if (t >= 1) { tastLauf = 0; geschafft(null); } else tastLauf = requestAnimationFrame(schritt);
      };
      tastLauf = requestAnimationFrame(schritt);
    }
    function los() {
      if (!tastLauf) return;
      cancelAnimationFrame(tastLauf); tastLauf = 0;
      lage.zu([0]);
      if (performance.now() - tastSeit < 240) sagen('Länger gedrückt halten');
    }
    function pfeil(r) { // r = +1 Richtung Ende, −1 zurück
      if (fertig || tastLauf) return;
      const m = max(), x = b.klemme(lage.wert[0] + r * m * .25, 0, m);
      if (x >= m * .88) return geschafft(null);
      lage.zu([x]);
    }
    return { druck, los, pfeil, fokus: knopf };
  }

  const schlange = []; let offen = false;
  function zeige(art, text, opt) {
    return new Promise(fertig => { schlange.push({ art, text, opt: opt || {}, fertig }); if (!offen) naechstes(); });
  }
  function naechstes() {
    const a = schlange.shift(); if (!a) { offen = false; return; }
    offen = true; stil();
    const { art, opt } = a;
    let [titel, text] = teilen(a.text, opt.titel);
    if (!titel) titel = art === 'hinweis' ? 'Hinweis' : art === 'eingabe' ? 'Eingabe' : 'Bitte bestätigen';
    const gefahr = art === 'frage' && (opt.gefahr != null ? opt.gefahr : GEFAHR.test(a.text));
    const jaText = opt.ja || (art === 'hinweis' ? 'OK' : art === 'eingabe' ? 'Übernehmen' : gefahr ? (/entfern/i.test(titel) ? 'Entfernen' : /aufheben/i.test(titel) ? 'Aufheben' : /trennen/i.test(titel) ? 'Trennen' : /ersetz/i.test(titel + text) ? 'Ersetzen' : 'Löschen') : 'OK');
    const neinText = opt.nein || 'Abbrechen';
    // Art der Bestätigung: Halten (Löschen), Schieben (Trennen, Ersetzen …) oder normaler Knopf
    let weise = 'knopf';
    if (art === 'frage' && gefahr && B()) weise = opt.bestaetigen || (WISCH.test(titel) || (!/lösch|entfern/i.test(titel) && WISCH.test(text)) ? 'wischen' : 'halten');
    else if (art === 'frage' && opt.bestaetigen && B()) weise = opt.bestaetigen;
    const ikon = art === 'eingabe' ? IKON.stift : art === 'hinweis' ? IKON.info : weise === 'wischen' ? (/ersetz/i.test(titel + ' ' + text) ? IKON.ersetzen : IKON.trennen) : gefahr ? IKON.muell : IKON.frage;
    const ar = document.documentElement.dir === 'rtl';
    const jaHTML = weise === 'halten'
      ? `<button type="button" class="ohhalt" aria-describedby="ohDlgTipp"><span class="ohh-fill" aria-hidden="true"></span><span class="ohh-label">${/^(Löschen|Entfernen)$/.test(jaText) ? MUELL_KLEIN : ''}<span>${esc(haltText(jaText))}</span></span><svg class="ohh-haken" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`
      : weise === 'wischen'
        ? `<div class="ohwisch"><span class="ohw-text" aria-hidden="true"><span>${esc(tr(SCHIEBEN[jaText] || jaText))}</span><i style="--n:0"></i><i style="--n:1"></i><i style="--n:2"></i></span><button type="button" class="ohw-knopf" aria-label="${esc(tr(SCHIEBEN[jaText] || jaText))}" aria-describedby="ohDlgTipp"><svg class="los" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-4-4 4 4-4 4"/></svg><svg class="fertig" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg></button></div>`
        : `<button type="button" class="btn ${gefahr ? 'rot' : 'pri'}" data-a="ja">${esc(tr(jaText))}</button>`;
    const tipp = weise === 'knopf' ? `<kbd>Enter</kbd> ${esc(tr(jaText))}` : `<kbd>Enter</kbd> ${esc(tr('gedrückt halten'))}`;
    const bg = document.createElement('div'); bg.id = 'ohDlgBg'; bg.className = 'no-i18n';
    bg.innerHTML = `<div id="ohDlg" role="dialog" aria-modal="true" class="${gefahr ? 'gefahr' : ''}${weise !== 'knopf' ? ' ' + weise : ''}" dir="${ar ? 'rtl' : 'ltr'}">
      <div class="ohdi">${ikon}</div><h3>${esc(tr(titel))}</h3>${text ? `<p>${esc(tr(text))}</p>` : ''}
      ${art === 'eingabe' ? `<input type="text" value="${esc(opt.vorgabe || '')}" ${opt.nurLesen ? 'readonly' : ''}>` : ''}
      <div class="ohdk">${art !== 'hinweis' ? `<button type="button" class="btn" data-a="nein">${esc(tr(neinText))}</button>` : ''}${jaHTML}</div>
      <div class="ohdt" id="ohDlgTipp" aria-live="polite">${tipp}${art !== 'hinweis' ? ` · <kbd>Esc</kbd> ${esc(tr(neinText))}` : ''}</div></div>`;
    const vorher = document.activeElement;
    document.body.appendChild(bg);
    const inp = bg.querySelector('input'), neinKnopf = bg.querySelector('[data-a=nein]');
    let entschieden = false, ctl = null;
    const zu = wert => {
      document.removeEventListener('keydown', taste, true);
      document.removeEventListener('keyup', tasteHoch, true);
      bg.remove();
      try { if (vorher && vorher.focus && document.contains(vorher)) vorher.focus(); } catch (e) {}
      a.fertig(wert);
      setTimeout(naechstes, 0);
    };
    const ergebnis = ja => art === 'eingabe' ? (ja ? inp.value : null) : art === 'hinweis' ? undefined : !!ja;
    // Hinweis unten im Fenster (z. B. „Länger gedrückt halten“), danach wieder die Tastenhilfe
    const tippEl = bg.querySelector('.ohdt'), tippHTML = tippEl.innerHTML; let tippUhr = 0;
    const sagen = t => { clearTimeout(tippUhr); tippEl.textContent = tr(t); tippEl.classList.add('hinweis'); tippUhr = setTimeout(() => { tippEl.innerHTML = tippHTML; tippEl.classList.remove('hinweis'); }, 1600); };
    const bestaetigt = () => { entschieden = true; clearTimeout(tippUhr); tippEl.classList.remove('hinweis'); tippEl.textContent = tr('Bestätigt'); setTimeout(() => zu(true), B().aus() ? 200 : 620); };
    if (weise === 'halten') ctl = haltenBinden(bg.querySelector('.ohhalt'), sagen, bestaetigt);
    else if (weise === 'wischen') ctl = wischenBinden(bg.querySelector('.ohwisch'), ar, sagen, bestaetigt);
    function taste(e) {
      if (entschieden) { e.preventDefault(); e.stopPropagation(); return; }
      const aufNein = neinKnopf && document.activeElement === neinKnopf;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zu(ergebnis(art === 'hinweis')); }
      else if (e.key === 'Enter' && aufNein) { e.preventDefault(); e.stopPropagation(); zu(ergebnis(false)); }
      else if (ctl && (e.key === 'Enter' || (e.key === ' ' && document.activeElement === ctl.fokus))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) ctl.druck(); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); zu(ergebnis(true)); }
      else if (ctl && ctl.pfeil && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && document.activeElement === ctl.fokus) { e.preventDefault(); e.stopPropagation(); ctl.pfeil((e.key === 'ArrowRight') !== ar ? 1 : -1); }
      else if (e.key === 'Tab') { /* Fokus im Fenster halten */
        const f = [...bg.querySelectorAll('input,button')]; const i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
      else e.stopPropagation();
    }
    function tasteHoch(e) {
      if (!ctl || (e.key !== 'Enter' && e.key !== ' ')) return;
      if (e.key === ' ' && document.activeElement !== ctl.fokus) return;
      e.preventDefault(); e.stopPropagation(); ctl.los();
    }
    document.addEventListener('keydown', taste, true);
    document.addEventListener('keyup', tasteHoch, true);
    bg.addEventListener('mousedown', e => { if (e.target === bg) e.preventDefault(); });
    bg.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => { if (!entschieden) zu(ergebnis(b.dataset.a === 'ja')); }));
    setTimeout(() => { if (inp) { inp.focus(); inp.select(); } else (ctl ? ctl.fokus : bg.querySelector('[data-a=ja]')).focus(); }, 30);
  }

  window.ohFrage = (text, opt) => zeige('frage', text, opt);
  window.ohEingabe = (text, vorgabe, opt) => zeige('eingabe', text, Object.assign({ vorgabe }, opt || {}));
  window.ohHinweis = (text, opt) => zeige('hinweis', text, opt);
  /* alle bisherigen alert()-Aufrufe zeigen jetzt das eigene Fenster (blockiert nicht mehr) */
  window.alert = text => { window.ohHinweis(text); };
})();
