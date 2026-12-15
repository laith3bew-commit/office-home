/* Home Office · Lade-Anzeige „Welle“
   Während einer Arbeit, auf die man warten muss (Synchronisation von Hand, Datensicherung,
   Wiederherstellen, Importe, E-Mail-Abruf), wird der Bildschirm zu Milchglas und eine Welle
   füllt sich, bis die Arbeit fertig ist – dann ein Haken und der Schleier verschwindet.
   Nach 2 s erscheint „Im Hintergrund weiter“: der Schleier geht weg, oben bleibt eine kleine Welle.
   Automatische Synchronisation: nur eine kleine Welle in der Wolke (#syncBtn), ohne Schleier.
   Handy: Schleier nur beim Herunterziehen (Sync).

   Schnittstelle: const h = window.ohLade.start(text); h.text(t); h.prozent(0…1); h.ende(ok = true)
   Ohne h.prozent füllt sich die Welle langsam bis etwa 90 % (ohne Zahl), mit h.prozent zeigt sie die Zahl.
   Arbeiten unter 250 ms zeigen gar nichts.
   Außerdem: window.ohRing – Download-Ring für das Programm-Update (PC: Einstellungen + Seitenleiste, Handy: App-Update).

   Bewegung nach „Tide Progress“ und „Download Ring“ aus UI Moments:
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
  const T = (de, ar, en) => window.ohTx ? window.ohTx(de, ar, en) : de;
  const tr = s => (window.ohT ? window.ohT(String(s)) : String(s));
  const root = document.documentElement;
  const aus = () => window.ohBewegung ? window.ohBewegung.aus() : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const handy = () => !!(window.officeHome && window.officeHome.mobil);
  const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
  const VERZOEGERUNG = 250, KNOPF_NACH = 2000;

  const css = `
#ohLade{position:fixed;inset:0;z-index:2400;display:grid;place-items:center;padding:20px;background:var(--ohl-schleier);
  -webkit-backdrop-filter:blur(12px) saturate(1.12);backdrop-filter:blur(12px) saturate(1.12);opacity:0;transition:opacity .28s ease;cursor:progress}
#ohLade[hidden],#ohLadeMini[hidden]{display:none}
#ohLade.an{opacity:1}
:root{--ohl-schleier:rgba(244,240,232,.46)}
:root[data-theme=dunkel],:root[data-look=glas]{--ohl-schleier:rgba(9,14,26,.44)}
@media (prefers-color-scheme:dark){:root[data-theme=system]{--ohl-schleier:rgba(9,14,26,.44)}}
:root[data-glasfx=aus] #ohLade{-webkit-backdrop-filter:none;backdrop-filter:none}
:root[data-glasfx=aus] #ohLade::before{content:'';position:absolute;inset:0;background:var(--ohl-schleier)}
.ohl-karte{position:relative;display:flex;flex-direction:column;align-items:center;gap:14px;padding:26px 30px 20px;min-width:min(260px,86vw);max-width:min(380px,90vw);
  border-radius:24px;background:var(--panel);border:1px solid var(--line);box-shadow:0 24px 60px rgba(15,23,38,.22);cursor:default;
  transform:translateY(8px) scale(.97);transition:transform .45s cubic-bezier(.2,1.25,.4,1)}
#ohLade.an .ohl-karte{transform:none}
:root[data-look=glas] .ohl-karte,:root[data-look=glas] #ohLadeMini{background:var(--glas-fest);border-color:var(--glas-rand,rgba(255,255,255,.2))}
.ohl-kreis{width:116px;height:116px;border-radius:50%;overflow:hidden;flex:none;border:1px solid var(--line);background:var(--panel2);box-shadow:inset 0 1px 3px rgba(0,0,0,.06)}
.ohl-kreis canvas,.ohl-mk canvas{display:block;width:100%;height:100%}
.ohl-text{font-weight:600;font-size:14.5px;color:var(--ink);text-align:center;line-height:1.4;max-width:300px;overflow-wrap:anywhere}
.ohl-hinten{opacity:0;transform:translateY(4px);transition:opacity .3s ease,transform .3s ease;pointer-events:none}
#ohLade.knopf .ohl-hinten{opacity:1;transform:none;pointer-events:auto}
body.ohl-an .toast{z-index:2450}
#ohLadeMini{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:50%;z-index:2400;display:flex;align-items:center;gap:9px;padding:4px 14px 4px 4px;
  border-radius:999px;background:var(--panel);border:1px solid var(--line);box-shadow:0 8px 24px rgba(15,23,38,.16);font-size:12.5px;font-weight:600;color:var(--ink);
  pointer-events:none;max-width:min(420px,80vw);opacity:0;transform:translate(-50%,-8px);transition:opacity .25s ease,transform .35s cubic-bezier(.2,1.25,.4,1)}
#ohLadeMini.an{opacity:1;transform:translate(-50%,0)}
#ohLadeMini.ohl-kopf{position:relative;top:auto;left:auto;z-index:auto;height:40px;box-sizing:border-box;padding:0 12px 0 5px;box-shadow:none;max-width:220px;flex:0 1 auto;transform:translateY(-4px)}
#ohLadeMini.ohl-kopf.an{transform:none}
:root[data-look=glas] #ohLadeMini.ohl-kopf{background:var(--glas);border:1px solid var(--glas-rand);box-shadow:inset 0 1px 0 rgba(255,255,255,.16)}
.ohl-mk{width:28px;height:28px;border-radius:50%;overflow:hidden;flex:none;border:1px solid var(--line);background:var(--panel2)}
.ohl-mt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.syncbtn .ohl-w{opacity:0;transition:opacity .35s ease}
.syncbtn.ohl-wl .ohl-w{opacity:1}
.syncbtn.ohl-wl svg{animation:none!important}
.syncbtn svg .ohl-w path{fill:currentColor;stroke:none}
.syncbtn svg .ohl-w2{opacity:.3}
.syncbtn svg .ohl-w1{opacity:.72}
@media (prefers-reduced-motion:reduce){#ohLade,#ohLadeMini,.ohl-karte,.ohl-hinten,.syncbtn .ohl-w{transition:none}}
.ohring{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:none;height:44px;width:var(--ohr-w,170px);padding:0;border-radius:22px;
  border:1px solid var(--accent);background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600;font-size:13.5px;cursor:pointer;overflow:hidden;
  -webkit-tap-highlight-color:transparent;transition:width .45s cubic-bezier(.3,1.45,.5,1),scale .3s cubic-bezier(.3,1.45,.5,1),color .3s,background .3s,border-color .3s}
.ohring:active{scale:.95;transition-duration:.1s}
.ohring:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
.ohring[data-state=loading],.ohring[data-state=done]{width:44px}
.ohring[data-state=loading]{background:var(--panel);color:var(--ink);border-color:var(--line)}
.ohr-label{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;transition:opacity .2s}
.ohr-label svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.ohring:not([data-state=idle]) .ohr-label{opacity:0}
.ohr-ring,.ohr-haken{position:absolute;inset:0;margin:auto;opacity:0;pointer-events:none;transition:opacity .25s .15s}
.ohr-ring{width:32px;height:32px;rotate:-90deg}
.ohr-ring circle{fill:none;stroke-width:3}
.ohr-ring .track{stroke:var(--line)}
.ohr-ring .bar{stroke:var(--accent);stroke-linecap:round;stroke-dasharray:81.7;stroke-dashoffset:81.7;transition:stroke-dashoffset .35s ease}
.ohring[data-state=loading] .ohr-ring{opacity:1}
.ohr-haken{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:18;stroke-dashoffset:18;
  transition:opacity .2s,stroke-dashoffset .35s cubic-bezier(.16,1,.3,1) .1s}
.ohring[data-state=done]{background:var(--ok);border-color:var(--ok);color:#fff}
:root[data-theme=dunkel] .ohring[data-state=done],:root[data-look=glas] .ohring[data-state=done]{color:#0F1726}
@media (prefers-color-scheme:dark){:root[data-theme=system] .ohring[data-state=done]{color:#0F1726}}
.ohring[data-state=done] .ohr-haken{opacity:1;stroke-dashoffset:0}
.ohring.klein{width:32px;height:32px;border-radius:16px}
.ohring.klein .ohr-ring{width:27px;height:27px}
.ohring.klein .ohr-haken{width:16px;height:16px}
.ohring.klein .ohr-label svg{width:16px;height:16px}
@media (prefers-reduced-motion:reduce){.ohring,.ohr-label,.ohr-ring,.ohr-haken,.ohr-ring .bar{transition:none}}`;
  const st = document.createElement('style'); st.id = 'ohLadeCss'; st.textContent = css; document.head.appendChild(st);

  /* ---------- Welle: Federmodell (wie in Tide Progress) ---------- */
  class Welle {
    constructor(malen) { this.malen = malen; this.ziel = 0; this.level = 0; this.v = 0; this.slosh = .02; this.phase = 0; this.haken = 0; this.hakenZiel = 0; this.zahlAn = false; }
    schritt(dt) {
      const a = 46 * (this.ziel - this.level) - 10.5 * this.v;
      this.v += a * dt;
      this.level = klemme(this.level + this.v * dt, 0, 1);
      this.slosh += (.016 + Math.min(.09, Math.abs(this.v) * .22) - this.slosh) * Math.min(1, dt * 3.2);
      this.phase += dt * (2.2 + Math.abs(this.v) * 6);
      if (this.haken < this.hakenZiel) this.haken = Math.min(this.hakenZiel, this.haken + dt / .28);
    }
    still() { this.level = this.ziel; this.v = 0; this.slosh = .016; this.haken = this.hakenZiel; }
    zurueck() { this.ziel = 0; this.level = 0; this.v = 0; this.slosh = .02; this.haken = 0; this.hakenZiel = 0; this.zahlAn = false; }
    get amp() { return aus() || this.level <= .002 || this.level >= .998 ? 0 : this.slosh; }
    get kipp() { return aus() ? 0 : klemme(this.v * .5, -.25, .25); }
  }
  // Ein gemeinsamer Takt für alle Wellen; ruht bei verstecktem Fenster
  const LAUF = new Set(); let bild = 0, zuletzt = 0;
  function takt(jetzt) {
    const dt = Math.min(.034, (jetzt - zuletzt) / 1000 || .016); zuletzt = jetzt;
    for (const w of LAUF) { if (w.vorTakt) w.vorTakt(jetzt); if (aus()) w.still(); else w.schritt(dt); w.malen(w); }
    bild = LAUF.size && !document.hidden ? requestAnimationFrame(takt) : 0;
  }
  function anwerfen() { if (!bild && LAUF.size && !document.hidden) { zuletzt = performance.now(); bild = requestAnimationFrame(takt); } }
  document.addEventListener('visibilitychange', anwerfen);
  function laufen(w, an) { if (an) { LAUF.add(w); anwerfen(); } else LAUF.delete(w); }

  /* ---------- Zeichnen im Kreis (Canvas) ---------- */
  function farbenLesen() {
    const s = getComputedStyle(root), g = n => s.getPropertyValue('--' + n).trim();
    return { wasser: g('accent') || '#1B2A44', auf: g('on-accent') || '#F4F0E8', tinte: g('ink') || '#1B2A44', hinten: g('accent-soft') || 'rgba(169,184,202,.3)',
      schrift: getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif' };
  }
  let FARBEN = null;
  new MutationObserver(() => { FARBEN = null; }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-look', 'data-eigen', 'style', 'dir'] });
  function kreisMaler(canvas) {
    const ctx = canvas.getContext('2d'); let g = 0, ratio = 1;
    function masse() { ratio = Math.min(window.devicePixelRatio || 1, 2); g = canvas.clientWidth; canvas.width = Math.round(g * ratio); canvas.height = Math.round(g * ratio); }
    function flaeche(w, versatz, amp, kipp) {
      const basis = g * (1 - w.level);
      ctx.beginPath(); ctx.moveTo(0, g);
      for (let x = 0; x <= g; x += 2) { const t = x / g; ctx.lineTo(x, basis + Math.sin(t * Math.PI * 2.2 + w.phase + versatz) * amp * g + (t - .5) * kipp * g); }
      ctx.lineTo(g, g); ctx.closePath();
    }
    function zahl(w, farbe, F) {
      if (!w.zahlAn) return;
      ctx.fillStyle = farbe; ctx.font = `650 ${Math.round(g * .2)}px ${F.schrift}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(Math.round(w.level * 100) + '%', g / 2, g / 2 + 1);
    }
    function haken(w, farbe) {
      if (w.haken <= 0) return;
      const P = [[.3, .53], [.44, .67], [.72, .38]], l1 = Math.hypot(.14, .14), l2 = Math.hypot(.28, .29), s = w.haken * (l1 + l2);
      ctx.save(); ctx.strokeStyle = farbe; ctx.lineWidth = Math.max(2, g * .075); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(P[0][0] * g, P[0][1] * g);
      const bis = (a, b, f) => ctx.lineTo((a[0] + (b[0] - a[0]) * f) * g, (a[1] + (b[1] - a[1]) * f) * g);
      if (s <= l1) bis(P[0], P[1], s / l1); else { ctx.lineTo(P[1][0] * g, P[1][1] * g); bis(P[1], P[2], (s - l1) / l2); }
      ctx.stroke(); ctx.restore();
    }
    return function malen(w) {
      if (!canvas.isConnected || canvas.clientWidth === 0) return;
      if (canvas.clientWidth !== g) masse();
      const F = FARBEN || (FARBEN = farbenLesen());
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, g, g);
      const amp = w.amp, kipp = w.kipp;
      flaeche(w, 1.6, amp * .8, -kipp * .6); ctx.fillStyle = F.hinten; ctx.fill();
      zahl(w, F.tinte, F);
      ctx.save(); flaeche(w, 0, amp, kipp); ctx.fillStyle = F.wasser; ctx.fill(); ctx.clip(); zahl(w, F.auf, F); haken(w, F.auf); ctx.restore();
    };
  }

  /* ---------- Schleier mit großer Welle und kleine Welle oben ---------- */
  const A = { griffe: [], zustand: '', hinten: false, endet: false, t0: 0, tEnde: 0, tZeigen: 0, tKnopf: 0, tWeg: 0, el: null, mini: null, W: null };
  function bauen() {
    if (A.el) return;
    A.el = document.createElement('div'); A.el.id = 'ohLade'; A.el.className = 'no-i18n'; A.el.hidden = true;
    A.el.setAttribute('role', 'status'); A.el.setAttribute('aria-live', 'polite'); A.el.setAttribute('aria-busy', 'true');
    A.el.innerHTML = `<div class="ohl-karte"><div class="ohl-kreis"><canvas aria-hidden="true"></canvas></div><div class="ohl-text"></div>
      <button type="button" class="btn sm ohl-hinten">${T('Im Hintergrund weiter', 'كمّل بالخلفية', 'Continue in background')}</button></div>`;
    A.mini = document.createElement('div'); A.mini.id = 'ohLadeMini'; A.mini.className = 'no-i18n'; A.mini.hidden = true; A.mini.setAttribute('role', 'status');
    A.mini.innerHTML = '<span class="ohl-mk"><canvas aria-hidden="true"></canvas></span><span class="ohl-mt"></span>';
    document.body.append(A.el, A.mini);
    const gross = kreisMaler(A.el.querySelector('canvas')), klein = kreisMaler(A.mini.querySelector('canvas'));
    A.W = new Welle(w => { if (A.zustand === 'vorn') gross(w); else if (A.zustand === 'hinten') klein(w); });
    A.W.vorTakt = vorTakt;
    A.el.querySelector('.ohl-hinten').addEventListener('click', nachHinten);
    A.el.addEventListener('click', e => e.stopPropagation());
  }
  function vorTakt(jetzt) {
    const W = A.W;
    if (A.endet) {
      if (!W.hakenZiel && (W.level >= .97 || jetzt - A.tEnde > 1100)) { W.hakenZiel = 1; W.zahlAn = false; clearTimeout(A.tWeg); A.tWeg = setTimeout(verstecken, aus() ? 520 : 640); }
      return;
    }
    const g = [...A.griffe].reverse().find(x => x.p != null);
    if (g) { W.ziel = Math.min(.98, g.p); W.zahlAn = true; }
    else { W.ziel = .9 * (1 - Math.exp(-(jetzt - A.t0) / 3200)); W.zahlAn = false; }
  }
  function textSetzen() {
    if (!A.el) return;
    const g = A.griffe[A.griffe.length - 1]; if (!g) return;
    const t = g.text + (A.griffe.length > 1 ? ` (+${A.griffe.length - 1})` : '');
    A.el.querySelector('.ohl-text').textContent = t; A.mini.querySelector('.ohl-mt').textContent = t; A.mini.title = t;
  }
  function zeigen() {
    if (!A.griffe.length || A.zustand) return;
    bauen(); A.W.zurueck(); textSetzen();
    if (A.hinten) miniZeigen(); else schleierZeigen();
    laufen(A.W, true);
  }
  function schleierZeigen() {
    A.zustand = 'vorn'; clearTimeout(A.tWeg);
    A.el.hidden = false; A.el.classList.remove('knopf'); document.body.classList.add('ohl-an');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (A.zustand === 'vorn') A.el.classList.add('an'); }));
    clearTimeout(A.tKnopf); A.tKnopf = setTimeout(() => { if (A.zustand === 'vorn' && !A.endet) A.el.classList.add('knopf'); }, KNOPF_NACH);
  }
  function miniZeigen() {
    A.zustand = 'hinten';
    // In der Kopfleiste vor Wolke/Glocke (verdeckt nichts); ohne sichtbare Glocke (Handy) als Pille oben
    const nach = document.getElementById('syncBtn') && document.getElementById('syncBtn').offsetParent ? document.getElementById('syncBtn') : document.getElementById('bell');
    if (nach && nach.offsetParent) { A.mini.classList.add('ohl-kopf'); if (A.mini.nextElementSibling !== nach) nach.before(A.mini); }
    else { A.mini.classList.remove('ohl-kopf'); if (A.mini.parentNode !== document.body) document.body.appendChild(A.mini); }
    A.mini.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (A.zustand === 'hinten') A.mini.classList.add('an'); }));
  }
  function ausblenden(el) {
    el.classList.remove('an', 'knopf');
    setTimeout(() => { if (!el.classList.contains('an')) el.hidden = true; }, 320);
  }
  function nachHinten() {
    if (A.zustand !== 'vorn') return;
    A.hinten = true; clearTimeout(A.tKnopf); ausblenden(A.el); document.body.classList.remove('ohl-an');
    miniZeigen();
  }
  function verstecken() {
    A.endet = false; A.hinten = false; clearTimeout(A.tKnopf);
    if (A.el) { ausblenden(A.el); ausblenden(A.mini); }
    document.body.classList.remove('ohl-an'); A.zustand = '';
    setTimeout(() => { if (!A.zustand && A.W) { laufen(A.W, false); A.W.zurueck(); } }, 340);
  }
  function start(text) {
    const g = { text: tr(text || T('Bitte warten …', 'لحظة …', 'Please wait …')), p: null, fertig: false };
    A.griffe.push(g);
    if (A.endet) { // neue Arbeit, während die alte noch abschließt: weiterlaufen lassen
      A.endet = false; clearTimeout(A.tWeg); const W = A.W; W.hakenZiel = 0; W.haken = 0;
      const l = Math.min(.85, W.level); A.t0 = performance.now() + 3200 * Math.log(1 - l / .9);
      if (A.zustand === 'vorn') { clearTimeout(A.tKnopf); A.tKnopf = setTimeout(() => { if (A.zustand === 'vorn' && !A.endet) A.el.classList.add('knopf'); }, KNOPF_NACH); }
    } else if (A.griffe.length === 1 && !A.zustand) {
      A.t0 = performance.now(); clearTimeout(A.tZeigen); A.tZeigen = setTimeout(zeigen, VERZOEGERUNG);
    }
    textSetzen();
    return {
      text: t => { g.text = tr(t); textSetzen(); },
      prozent: p => { g.p = klemme(Number(p) || 0, 0, 1); },
      ende: (ok = true) => beenden(g, ok)
    };
  }
  function beenden(g, ok) {
    if (g.fertig) return; g.fertig = true;
    A.griffe = A.griffe.filter(x => x !== g);
    if (A.griffe.length) return textSetzen();
    clearTimeout(A.tZeigen);
    if (!A.zustand) { A.hinten = false; return; } // nie sichtbar geworden
    if (!ok) return verstecken();
    A.endet = true; A.tEnde = performance.now(); A.W.ziel = 1; A.el.classList.remove('knopf');
  }
  // Esc schickt die Arbeit in den Hintergrund (sobald der Knopf da ist)
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && A.zustand === 'vorn' && A.el.classList.contains('knopf') && !document.getElementById('ohDlgBg')) { e.preventDefault(); nachHinten(); }
  });

  /* ---------- Wolke in der Kopfleiste: kleine Welle bei der Synchronisation ---------- */
  const NS = 'http://www.w3.org/2000/svg', WOLKE_D = 'M7.2 18.5h9.9a4.1 4.1 0 0 0 .5-8.17A5.6 5.6 0 0 0 6.8 9.4a4.6 4.6 0 0 0 .4 9.1z';
  function wolkeEinrichten(b) {
    const svg = b.querySelector('svg'); if (!svg) return;
    b._ohl = true;
    const el = (n, a) => { const x = document.createElementNS(NS, n); for (const k in a) x.setAttribute(k, a[k]); return x; };
    const defs = el('defs', {}), cp = el('clipPath', { id: 'ohlWolke' }); cp.appendChild(el('path', { d: WOLKE_D })); defs.appendChild(cp);
    const gr = el('g', { class: 'ohl-w', 'clip-path': 'url(#ohlWolke)' }), p2 = el('path', { class: 'ohl-w2' }), p1 = el('path', { class: 'ohl-w1' });
    gr.append(p2, p1); svg.insertBefore(gr, svg.firstChild); svg.insertBefore(defs, svg.firstChild);
    const Y0 = 4.2, Y1 = 18.6, X0 = 2.4, X1 = 21.8, H = Y1 - Y0;
    const flaeche = (w, versatz, amp, kipp) => {
      const basis = Y1 - w.level * H; let d = `M${X0} ${Y1 + 1}`;
      for (let x = X0; x <= X1 + .01; x += .7) { const t = (x - X0) / (X1 - X0); d += `L${x.toFixed(2)} ${(basis + Math.sin(t * Math.PI * 2 + w.phase + versatz) * amp * H + (t - .5) * kipp * H).toFixed(2)}`; }
      return d + `L${X1} ${Y1 + 1}Z`;
    };
    const W = new Welle(w => { p2.setAttribute('d', flaeche(w, 1.6, w.amp * .8, -w.kipp * .6)); p1.setAttribute('d', flaeche(w, 0, w.amp, w.kipp)); });
    let an = false, t0 = 0, tEnde = 0;
    W.vorTakt = jetzt => {
      if (an) { W.ziel = .88 * (1 - Math.exp(-(jetzt - t0) / 2600)); return; }
      if (tEnde && (W.level >= .97 || jetzt - tEnde > 1200)) {
        tEnde = 0;
        setTimeout(() => { if (an) return; b.classList.remove('ohl-wl'); setTimeout(() => { if (!an) { laufen(W, false); W.zurueck(); } }, 420); }, 240);
      }
    };
    const pruef = () => {
      const l = b.classList.contains('laeuft');
      if (l && !an) { an = true; t0 = performance.now(); tEnde = 0; if (!b.classList.contains('ohl-wl')) W.zurueck(); b.classList.add('ohl-wl'); laufen(W, true); }
      else if (!l && an) {
        an = false;
        if (b.classList.contains('fehler')) { b.classList.remove('ohl-wl'); setTimeout(() => { if (!an) { laufen(W, false); W.zurueck(); } }, 420); }
        else { W.ziel = 1; tEnde = performance.now(); }
      }
    };
    new MutationObserver(pruef).observe(b, { attributes: true, attributeFilter: ['class'] });
    pruef();
  }
  function wolkeSuchen() { const b = document.getElementById('syncBtn'); if (b && !b._ohl) wolkeEinrichten(b); }

  /* ---------- Anschließen ---------- */
  const SYi = () => window.ohSync && window.ohSync._intern && window.ohSync._intern.SY;
  const bis = (f, max) => new Promise(r => { const t0 = Date.now(); (function p() { if (f() || Date.now() - t0 > max) return r(); setTimeout(p, 200); })(); });
  function syncHuelle(alt) {
    const neu = async function (...a) {
      const SY = SYi();
      if (!SY || !SY.st || !SY.st.an) return alt.apply(this, a);
      const h = start(T('Synchronisiere …', 'جاري التزامن …', 'Syncing …'));
      try { await alt.apply(this, a); await bis(() => !SY.laeuft, 300000); } finally { h.ende(!SY.fehler); }
    };
    neu._ohl = true; return neu;
  }
  function huelle(obj, name, text) {
    const alt = obj && obj[name]; if (typeof alt !== 'function' || alt._ohl) return;
    const neu = async function (...a) {
      const h = start(text()); let ok = true;
      try { return await alt.apply(this, a); } catch (e) { ok = false; throw e; } finally { h.ende(ok); }
    };
    neu._ohl = true; obj[name] = neu;
  }
  function anschliessen() {
    const act = typeof ACT !== 'undefined' ? ACT : null;
    if (handy()) { // Handy: nur Herunterziehen
      if (window.ohSync && typeof window.ohSync.jetzt === 'function' && !window.ohSync.jetzt._ohl) window.ohSync.jetzt = syncHuelle(window.ohSync.jetzt);
    } else {
      if (act && typeof act.syncJetzt === 'function' && !act.syncJetzt._ohl) act.syncJetzt = syncHuelle(act.syncJetzt);
      huelle(act, 'mAbrufen', () => T('E-Mails werden abgerufen …', 'عم تنجاب الإيميلات …', 'Fetching e-mails …'));
      huelle(window.EG, 'aktualisieren', () => T('Suche nach Neuem …', 'عم دوّر على الجديد …', 'Looking for new items …'));
    }
    wolkeSuchen(); setInterval(wolkeSuchen, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', anschliessen); else anschliessen();

  window.ohLade = { start, laeuft: () => A.griffe.length > 0, _intern: A };

  /* ---------- Download-Ring (nach „Download Ring“ aus UI Moments, gleiche MIT-Lizenz) ----------
     Zustände: idle = Pille „Herunterladen“ → loading = Kreis mit Fortschrittsring (Klick bricht ab)
     → done = grüner Kreis mit Haken (Klick installiert). „klein“ = immer Kreis (Seitenleiste).
     ohRing.html(o) baut den Knopf, ohRing.setzen(knopf, o) ändert ihn an Ort und Stelle (damit die Übergänge laufen).
     o = {zustand, prozent 0–100, act (data-act), label, titel, klein} */
  const RING_L = 81.7, PFEIL = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10m0 0-4-4m4 4 4-4M4 16.5h12"/></svg>';
  const escR = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const versatz = p => (RING_L * (1 - klemme(Number(p) || 0, 0, 100) / 100)).toFixed(1);
  function ringHTML(o) {
    return `<button type="button" class="ohring no-i18n${o.klein ? ' klein' : ''}" data-state="${o.zustand}"${o.act ? ` data-act="${o.act}"` : ''}${o.data || ''} aria-label="${escR(o.titel || o.label)}" title="${escR(o.titel || '')}">`
      + `<span class="ohr-label">${PFEIL}${o.klein ? '' : `<span>${escR(o.label)}</span>`}</span>`
      + `<svg class="ohr-ring" viewBox="0 0 32 32" aria-hidden="true"><circle class="track" cx="16" cy="16" r="13"/><circle class="bar" cx="16" cy="16" r="13" style="stroke-dashoffset:${versatz(o.prozent)}"/></svg>`
      + '<svg class="ohr-haken" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg></button>';
  }
  function ringSetzen(b, o) {
    if (b.dataset.state !== o.zustand) b.dataset.state = o.zustand;
    if (o.act) b.dataset.act = o.act; else delete b.dataset.act;
    b.querySelector('.bar').style.strokeDashoffset = versatz(o.prozent);
    const l = b.querySelector('.ohr-label > span'); if (l && o.label && l.textContent !== o.label) l.textContent = o.label;
    b.setAttribute('aria-label', o.titel || o.label || ''); b.title = o.titel || '';
  }
  window.ohRing = { html: ringHTML, setzen: ringSetzen };
})();
