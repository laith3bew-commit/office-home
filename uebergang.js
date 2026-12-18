/* Home Office · Seitenübergänge und Bewegung beim Navigieren (Version 2.23.1)
   Leons Wahl (16.12.2026):
   - Computer: Seite gleitet von der Menü-Seite herein, danach erscheinen die Karten nacheinander.
   - Handy/Tablet: wie eine App – Seite schiebt sich von der Seite herein (Richtung nach der Reihenfolge in der unteren Leiste),
     die Markierung in der unteren Leiste gleitet zum neuen Knopf.
   - Dazu: gleitende Markierung in der Seitenleiste, Zeilen/Listen nacheinander, Zahlen zählen hoch,
     auch im Aussehen „Klassisch“.
   - Stärke: html[data-bew="mittel"|"stark"], localStorage „oh-bewegung“ (Einstellungen → Darstellung).
   Nur bei einem echten Seitenwechsel (Route oder ID ändert sich) – nie beim Speichern auf derselben Seite.
   Aus bei „Bewegung reduzieren“ (System) oder Einstellungen → Effekte aus. */
(() => {
  'use strict';
  const H = document.documentElement;
  const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  H.dataset.bew = lies('oh-bewegung') === 'mittel' ? 'mittel' : 'stark'; // Standard „stark“ (Leons Wahl nach dem Muster-Video)
  window.ohSetBewegung = v => { v = v === 'mittel' ? 'mittel' : 'stark'; schreib('oh-bewegung', v); H.dataset.bew = v; };

  const aus = () => matchMedia('(prefers-reduced-motion: reduce)').matches || H.dataset.glasfx === 'aus';
  const handy = () => !!(window.officeHome && window.officeHome.mobil);
  const rtl = () => H.dir === 'rtl';

  // Stärken: Dauer (ms), Weg (px), Kurve, Abstand zwischen Karten/Zeilen, Zähldauer
  const STUFE = {
    mittel: { dauer: 420, weg: 28, kurve: 'cubic-bezier(.22,1,.36,1)', skala: .99, karte: 45, zeile: 22, zaehl: 700, leiste: 'cubic-bezier(.22,1,.36,1)', leisteMs: 380 },
    stark:  { dauer: 650, weg: 64, kurve: 'cubic-bezier(.34,1.45,.64,1)', skala: .955, karte: 80, zeile: 38, zaehl: 1100, leiste: 'cubic-bezier(.34,1.5,.64,1)', leisteMs: 560 }
  };
  const stufe = () => STUFE[H.dataset.bew] || STUFE.stark;

  const css = `
html.ue-laeuft #main{overflow-x:hidden}
#nav{position:relative}
#nav > a{position:relative;z-index:1}
#nav .ue-pille{position:absolute;z-index:0;left:0;top:0;border-radius:999px;background:var(--brand-on);pointer-events:none;will-change:transform}
html.ue-pille-an #nav > a.on{background:transparent}
#mobLeiste{isolation:isolate}
#mobLeiste .ue-pille{position:absolute;z-index:-1;left:0;top:0;border-radius:14px;background:var(--accent-soft);pointer-events:none;will-change:transform}
html.ue-pille-an #mobLeiste .on{background:transparent}`;
  const st = document.createElement('style'); st.id = 'ohUebergangCss'; st.textContent = css; document.head.appendChild(st);

  // ---------- Seite herein ----------
  const schluessel = () => { const h = (location.hash || '#/').split('?')[0]; return h; };
  let zuletzt = null, letzteRoute = null;
  const MOB_REIHE = ['dashboard', 'calendar', 'scan', 'finance'];
  const routeVon = h => (h.replace(/^#\/?/, '').split('/')[0]) || 'dashboard';

  function richtung(alt, neu) {
    // Computer: immer von der Menü-Seite (links bzw. rechts bei Arabisch)
    if (!handy()) return rtl() ? 1 : -1;
    // Handy: vorwärts in der Leiste → von der Endseite, rückwärts → von der Startseite
    const a = MOB_REIHE.indexOf(alt), n = MOB_REIHE.indexOf(neu);
    const vor = a < 0 || n < 0 ? true : n > a;
    return (vor ? 1 : -1) * (rtl() ? -1 : 1);
  }

  function karten(main) {
    // oberste Ebene von #main, dazu Kacheln/Karten in Rastern (erste Ebene darunter)
    const liste = [];
    for (const el of main.children) {
      if (el.id === 'ohHilfe' || el.tagName === 'STYLE' || el.tagName === 'SCRIPT') { liste.push(el); continue; }
      const kinder = el.matches('.grid, .kpis, .grid2, .grid3, .dsgrid, [class*="grid"]') ? [...el.children] : [];
      if (kinder.length > 1 && kinder.length <= 16) liste.push(...kinder); else liste.push(el);
    }
    return liste.slice(0, 18);
  }

  function zeilen(main) {
    return [...main.querySelectorAll('table.t tbody tr, .list > .row, .list > a.row, .kev, .note')].filter(z => z.offsetParent).slice(0, 16);
  }

  // Zahlen in KPI-Kacheln hochzählen (deutsches Format, z. B. „1.234,56 €“)
  function zaehlen(main, s) {
    main.querySelectorAll('.kpi .v, .ue-zahl').forEach(el => {
      if (el.children.length) return;
      const text = el.textContent, m = text.match(/-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?/);
      if (!m) return;
      const roh = m[0], nachk = (roh.split(',')[1] || '').length;
      const ziel = Number(roh.replace(/\./g, '').replace(',', '.'));
      if (!isFinite(ziel) || Math.abs(ziel) < 2) return;
      const vor = text.slice(0, m.index), nach = text.slice(m.index + roh.length);
      const fmt = v => v.toLocaleString('de-DE', { minimumFractionDigits: nachk, maximumFractionDigits: nachk });
      const t0 = performance.now(), dauer = s.zaehl;
      el.style.fontVariantNumeric = 'tabular-nums';
      const schritt = t => {
        if (!el.isConnected) return;
        const p = Math.min(1, (t - t0) / dauer), e = 1 - Math.pow(1 - p, 3);
        el.textContent = vor + fmt(ziel * e) + nach;
        if (p < 1) requestAnimationFrame(schritt); else el.textContent = text;
      };
      el.textContent = vor + fmt(0) + nach;
      requestAnimationFrame(schritt);
    });
  }

  let ende = 0;
  function herein(alt, neu) {
    const main = document.getElementById('main'); if (!main) return;
    const s = stufe(), r = richtung(alt, neu), mob = handy();
    H.classList.add('ue-laeuft'); clearTimeout(ende);
    const els = karten(main);
    const weg = mob ? Math.min(innerWidth * .32, s.weg * 2.2) : s.weg;
    els.forEach((el, i) => {
      el.getAnimations().forEach(a => a.cancel());
      const verz = mob ? Math.min(i, 3) * (s.karte * .5) : Math.min(i, 8) * s.karte; // weiter unten alles zugleich, sonst wirkt es langsam
      el.animate([
        { opacity: 0, transform: `translate3d(${r * weg}px, ${mob ? 0 : 10}px, 0) scale(${s.skala})` },
        { opacity: 1, transform: 'none' }
      ], { duration: s.dauer, delay: verz, easing: s.kurve, fill: 'backwards' });
    });
    const basis = Math.min(els.length, 6) * s.karte;
    const zl = zeilen(main);
    zl.forEach((z, i) => {
      z.animate([{ opacity: 0, transform: `translate3d(${r * 14}px, 0, 0)` }, { opacity: 1, transform: 'none' }],
        { duration: Math.round(s.dauer * .8), delay: basis + Math.min(i, 9) * s.zeile, easing: s.kurve, fill: 'backwards' });
    });
    zaehlen(main, s);
    const letzteKarte = Math.min(Math.max(0, els.length - 1), 8) * (mob ? 0 : s.karte), letzteZeile = basis + Math.min(Math.max(0, zl.length - 1), 9) * s.zeile;
    ende = setTimeout(() => H.classList.remove('ue-laeuft'), Math.max(letzteKarte, letzteZeile) + s.dauer + 100);
  }

  // ---------- Gleitende Markierung (Seitenleiste und untere Leiste am Handy) ----------
  const pillen = new Map(); // Behälter → {el, lage}
  function pilleSetzen(box, aktiv, mitBewegung) {
    if (!box) return;
    let p = pillen.get(box);
    if (!p || !p.el.isConnected || p.el.parentNode !== box) {
      const el = document.createElement('span'); el.className = 'ue-pille'; el.setAttribute('aria-hidden', 'true');
      box.insertBefore(el, box.firstChild);
      p = { el, lage: p ? p.lage : null }; pillen.set(box, p);
    }
    if (!aktiv || !aktiv.offsetParent) { p.el.style.opacity = '0'; return; }
    const lage = { x: aktiv.offsetLeft, y: aktiv.offsetTop, w: aktiv.offsetWidth, h: aktiv.offsetHeight };
    const ziel = `translate(${lage.x}px, ${lage.y}px)`;
    p.el.style.opacity = '1'; p.el.style.width = lage.w + 'px'; p.el.style.height = lage.h + 'px';
    const s = stufe();
    if (mitBewegung && p.lage && !aus() && (p.lage.x !== lage.x || p.lage.y !== lage.y)) {
      p.el.getAnimations().forEach(a => a.cancel());
      p.el.animate([
        { transform: `translate(${p.lage.x}px, ${p.lage.y}px)`, width: p.lage.w + 'px', height: p.lage.h + 'px' },
        { transform: ziel, width: lage.w + 'px', height: lage.h + 'px' }
      ], { duration: s.leisteMs, easing: s.leiste });
    }
    p.el.style.transform = ziel;
    p.lage = lage;
  }
  function seitenleiste(mitBewegung) {
    const nav = document.getElementById('nav'); if (!nav) return;
    pilleSetzen(nav, nav.querySelector(':scope > a.on'), mitBewegung);
  }
  function untereLeiste(mitBewegung) {
    const l = document.getElementById('mobLeiste'); if (!l) return;
    pilleSetzen(l, l.querySelector('.on'), mitBewegung);
  }

  function start() {
    H.classList.add('ue-pille-an');
    zuletzt = schluessel(); letzteRoute = routeVon(zuletzt);
    // Die Seitenleiste wird bei jedem render neu gebaut → Markierung danach wieder einsetzen (gleitet nur bei Seitenwechsel)
    // Später (setTimeout), damit beim Seitenwechsel zuerst der hashchange-Listener unten die Markierung gleiten lässt
    // Auch nach dem Übersetzen (i18n tauscht Texte später, Breiten/Höhen ändern sich) und nach Markierungswechsel neu messen – ohne Gleiten
    let messen = 0;
    const nachmessen = () => { cancelAnimationFrame(messen); messen = requestAnimationFrame(() => { seitenleiste(false); untereLeiste(false); }); };
    const fremd = liste => liste.some(m => !(m.target.classList && m.target.classList.contains('ue-pille')) && ![...m.addedNodes].every(n => n.classList && n.classList.contains('ue-pille')));
    const beob = new MutationObserver(liste => { if (fremd(liste)) setTimeout(nachmessen, 0); });
    const nav = document.getElementById('nav');
    if (nav) beob.observe(nav, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    seitenleiste(false);
    // Hinweis: dieser Listener wird nach DOMContentLoaded angemeldet und läuft daher nach render (Seite ist schon neu gezeichnet)
    window.addEventListener('hashchange', () => {
      const k = schluessel(), route = routeVon(k);
      const neueSeite = k !== zuletzt;
      seitenleiste(neueSeite);
      // mobil.js markiert den Knopf in einem eigenen hashchange-Listener (später angemeldet) → erst danach messen
      setTimeout(() => untereLeiste(neueSeite), 0);
      if (neueSeite && !aus()) herein(letzteRoute, route);
      zuletzt = k; letzteRoute = route;
    });
    // untere Leiste am Handy entsteht später (mobil.js)
    // mobil.js hängt sie direkt an <body> (auch erst nach der Kopplung) → auf ihr Erscheinen warten
    let leiste = null;
    const leisteSuchen = () => { const l = document.getElementById('mobLeiste'); if (!l || l === leiste) return; leiste = l; untereLeiste(false); beob.observe(l, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden'] }); };
    new MutationObserver(leisteSuchen).observe(document.body, { childList: true });
    leisteSuchen();
    // Drehen (iPhone hoch/quer): Layout wechselt erst nach dem resize-Ereignis fertig → mehrmals nachmessen (Leon 17.12.2026)
    let drehZeit = [];
    const nachDrehen = () => { seitenleiste(false); untereLeiste(false); drehZeit.forEach(clearTimeout); drehZeit = [120, 400, 900].map(ms => setTimeout(() => { seitenleiste(false); untereLeiste(false); }, ms)); };
    addEventListener('resize', nachDrehen); addEventListener('orientationchange', nachDrehen);
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => nachmessen()); const lb = () => { const l = document.getElementById('mobLeiste'); if (l && !l._ueRo) { l._ueRo = 1; ro.observe(l); l.querySelectorAll('a,button').forEach(x => ro.observe(x)); } }; lb(); new MutationObserver(lb).observe(document.body, { childList: true }); }
    // Seitenleiste ein-/ausgeklappt oder Overlay → Lage neu messen
    const side = document.querySelector('.side');
    if (side && window.ResizeObserver) new ResizeObserver(() => seitenleiste(false)).observe(side);
    // erster Start: Seite einmal hereinholen
    if (!aus()) setTimeout(() => herein(null, letzteRoute), 60);
    // altes „glas-rein“ (nur Glas, nur Karten) wird durch diese Übergänge ersetzt
    window.ohGlasRein = () => {};
  }
  window.ohUebergang = { herein: () => herein(null, routeVon(schluessel())), stufe, STUFE };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
