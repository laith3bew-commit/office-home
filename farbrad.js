/* Home Office – Farbrad (2.23)
   Ersetzt in Formularen (openForm) das Windows-Farbfeld durch ein Farbrad:
   12 Farbtöne im Kreis, je Ton Hell / Mittel / Dunkel, dazu ein Feld für den Farbcode.
   Gilt für: Farbe einer Person, Farbe eines Dienstplan-Kalenders, Farbe einer Schicht-Vorlage.
   Ziehen im Kreis oder Antippen wählt den Ton, Pfeiltasten wechseln ihn; auf dem Handy vibriert es bei jeder Farbe leicht.
   Das ursprüngliche <input type="color"> bleibt unsichtbar im Formular und trägt den Wert (#rrggbb) – Speichern ändert sich nicht.

   Bewegung nach „Hue Orbit“ aus UI Moments:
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
  const T = (de, ar, en) => (window.ohTx ? window.ohTx(de, ar, en) : de);
  const B = () => window.ohBewegung;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Farben: OKLCH (gleich helle Töne rundum), gedämpft passend zum Brand Kit, umgerechnet in #rrggbb */
  function oklchHex(L, C, grad) {
    const h = grad * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
    return '#' + rgb.map(x => { x = Math.min(1, Math.max(0, x)); x = x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - .055; return Math.round(x * 255).toString(16).padStart(2, '0'); }).join('');
  }
  const STUFEN = [{ L: .86, C: .07 }, { L: .7, C: .11 }, { L: .52, C: .1 }]; // hell, mittel, dunkel
  const FARBEN = STUFEN.map(st => Array.from({ length: 12 }, (_, i) => oklchHex(st.L, st.C, i * 30)));
  const TON = () => [T('Rosé', 'وردي', 'Rose'), T('Rot', 'أحمر', 'Red'), T('Orange', 'برتقالي', 'Orange'), T('Ocker', 'أصفر ترابي', 'Ochre'), T('Oliv', 'زيتي', 'Olive'), T('Grün', 'أخضر', 'Green'),
    T('Mint', 'نعناعي', 'Mint'), T('Petrol', 'بترولي', 'Teal'), T('Himmelblau', 'سماوي', 'Sky blue'), T('Blau', 'أزرق', 'Blue'), T('Violett', 'بنفسجي', 'Violet'), T('Pink', 'زهري', 'Pink')];
  const STUFE = () => [T('hell', 'فاتح', 'light'), T('mittel', 'وسط', 'medium'), T('dunkel', 'غامق', 'dark')];
  const STUFE_KNOPF = () => [T('Hell', 'فاتح', 'Light'), T('Mittel', 'وسط', 'Medium'), T('Dunkel', 'غامق', 'Dark')];
  const hexOk = v => /^#?[0-9a-f]{6}$/i.test(String(v || '').trim());
  const norm = v => '#' + String(v).trim().replace(/^#/, '').toLowerCase();
  function finde(hex) { // exakter Treffer im Rad?
    const h = norm(hex);
    for (let s = 0; s < 3; s++) { const i = FARBEN[s].indexOf(h); if (i >= 0) return { ton: i, stufe: s }; }
    return null;
  }

  const css = `
.fld.ohrad-fld{grid-column:1/-1}
.ohrad{display:flex;align-items:center;gap:20px;flex-wrap:wrap;padding:4px 0 2px}
.ohr-nativ{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}
.ohr-rad{--feder:cubic-bezier(.3,1.45,.5,1);position:relative;flex:none;width:136px;height:136px;border-radius:50%;cursor:grab;touch-action:pan-y;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;outline:none}
.ohr-rad:focus-visible{box-shadow:0 0 0 3px var(--focus,#A9B8CA)}
.ohr-rad i{position:absolute;top:50%;left:50%;width:15px;height:15px;margin:-7.5px;border-radius:50%;background:var(--c);transform:rotate(var(--h)) translateY(-56px) scale(var(--s,1));transition:transform .35s var(--feder),box-shadow .3s,background .25s}
.ohr-rad i[data-an]{--s:1.45;box-shadow:0 0 0 3px var(--panel,#fff),0 0 0 4.5px var(--c)}
.ohr-kern{position:absolute;inset:39px;border-radius:50%;background:var(--farbe);box-shadow:0 10px 26px -8px color-mix(in srgb,var(--farbe) 75%,transparent),inset 0 0 0 1px rgba(0,0,0,.08);transition:background .25s,box-shadow .25s,scale .2s}
.ohr-rad[data-zieht] .ohr-kern{scale:.96}
.ohr-rad[data-zieht]{cursor:grabbing}
.ohr-seite{display:flex;flex-direction:column;gap:10px;min-width:0}
.ohr-name{font-weight:600;color:var(--ink)}
.ohr-code{display:inline-flex;align-items:center;gap:2px;width:max-content;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel2,transparent);color:var(--muted)}
.ohr-code:focus-within{border-color:var(--focus,#A9B8CA);box-shadow:0 0 0 3px var(--accent-soft,rgba(169,184,202,.3))}
.ohr-code input{width:7.5ch;border:0!important;outline:0!important;box-shadow:none!important;background:transparent!important;padding:9px 0!important;font:inherit;color:var(--ink);text-transform:uppercase;letter-spacing:.06em;font-variant-numeric:tabular-nums}
.ohr-code[data-falsch]{border-color:var(--danger)}
.ohr-stufen button{padding:6px 14px}
@media (prefers-reduced-motion:reduce){.ohr-rad i,.ohr-kern{transition:none}}
:root[data-glasfx=aus] .ohr-rad i,:root[data-glasfx=aus] .ohr-kern{transition:none}`;
  function stil() { if (document.getElementById('ohRadCss')) return; const s = document.createElement('style'); s.id = 'ohRadCss'; s.textContent = css; document.head.appendChild(s); }

  function verbessern(inp) {
    if (inp.dataset.ohrad || inp.hasAttribute('data-ohf-c')) return;
    inp.dataset.ohrad = '1'; stil();
    const fld = inp.closest('.fld'); if (fld) fld.classList.add('ohrad-fld');
    const titel = ((fld && fld.querySelector('label')) || {}).textContent || T('Farbe', 'اللون', 'Colour');
    const box = document.createElement('div'); box.className = 'ohrad no-i18n';
    box.innerHTML = `<div class="ohr-rad" role="slider" tabindex="0" dir="ltr" aria-label="${esc(titel.replace(/\s*\*$/, ''))}" aria-valuemin="0" aria-valuemax="11"><span class="ohr-kern"></span></div>
      <div class="ohr-seite"><div class="ohr-name"></div>
        <div class="themesw ohr-stufen" role="radiogroup" aria-label="${esc(T('Helligkeit', 'الدرجة', 'Shade'))}">${STUFE_KNOPF().map((l, i) => `<button type="button" role="radio" data-st="${i}">${esc(l)}</button>`).join('')}</div>
        <label class="ohr-code" dir="ltr" title="${esc(T('Farbcode', 'كود اللون', 'Colour code'))}"><span aria-hidden="true">#</span><input type="text" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${esc(T('Farbcode', 'كود اللون', 'Colour code'))}"></label></div>`;
    inp.classList.add('ohr-nativ'); inp.tabIndex = -1; inp.setAttribute('aria-hidden', 'true');
    inp.insertAdjacentElement('afterend', box);
    const rad = box.querySelector('.ohr-rad'), kern = rad.querySelector('.ohr-kern'), name = box.querySelector('.ohr-name'), code = box.querySelector('.ohr-code'), feld = code.querySelector('input');
    const knoepfe = [...box.querySelectorAll('[data-st]')];
    const punkte = Array.from({ length: 12 }, (_, i) => { const p = document.createElement('i'); p.style.setProperty('--h', i * 30 + 'deg'); return rad.appendChild(p); });
    const start = finde(inp.value); // gespeicherte Farbe aus dem Rad? sonst „Eigene Farbe“
    let ton = start ? start.ton : 9, stufe = start ? start.stufe : 1, eigen = start ? '' : (hexOk(inp.value) ? norm(inp.value) : '');

    function zeigen(feldAuch) {
      const wert = eigen || FARBEN[stufe][ton];
      rad.style.setProperty('--farbe', wert); punkte.forEach((p, i) => { p.style.setProperty('--c', FARBEN[stufe][i]); p.toggleAttribute('data-an', !eigen && i === ton); });
      knoepfe.forEach((k, i) => { const an = !eigen && i === stufe; k.classList.toggle('on', an); k.setAttribute('aria-checked', String(an)); });
      const txt = eigen ? T('Eigene Farbe', 'لون خاص', 'Custom colour') : TON()[ton] + ' · ' + STUFE()[stufe];
      name.textContent = txt;
      rad.setAttribute('aria-valuenow', String(ton)); rad.setAttribute('aria-valuetext', eigen ? txt + ' ' + wert.toUpperCase() : txt);
      if (feldAuch !== false) feld.value = wert.slice(1).toUpperCase();
      code.removeAttribute('data-falsch');
      if (inp.value !== wert) { inp.value = wert; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    function waehlen(neuTon, neuStufe, ev) { // Wechsel auf eine Radfarbe
      neuTon = ((neuTon % 12) + 12) % 12;
      const anders = eigen || neuTon !== ton || neuStufe !== stufe;
      ton = neuTon; stufe = neuStufe; eigen = '';
      zeigen();
      if (!anders) return;
      const b = B();
      if (b && !b.aus()) kern.animate([{ scale: '1' }, { scale: '1.12' }, { scale: '1' }], { duration: 320, easing: 'cubic-bezier(.3,1.5,.5,1)' });
      if (b) b.vibrieren(6, ev);
    }
    function ausZeiger(ev) {
      const r = rad.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
      if (Math.hypot(dx, dy) < 6) return; // genau in der Mitte: nichts ändern
      waehlen(Math.round(Math.atan2(dx, -dy) * 180 / Math.PI / 30), stufe, ev);
    }
    if (B()) B().ziehen(rad, { waagrecht: true, start: ausZeiger, bewegt: ausZeiger });
    rad.addEventListener('click', ausZeiger); // Antippen am Handy (dort beginnt Ziehen erst nach einer Bewegung)
    rad.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d !== undefined) { e.preventDefault(); waehlen(ton + d, stufe, null); return; }
      if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); waehlen(ton, Math.min(2, Math.max(0, stufe + (e.key === 'PageDown' ? 1 : -1))), null); }
    });
    knoepfe.forEach((k, i) => k.addEventListener('click', ev => waehlen(ton, i, ev)));
    feld.addEventListener('input', () => {
      const v = feld.value.trim();
      if (!hexOk(v)) { code.toggleAttribute('data-falsch', v.replace(/^#/, '').length >= 6); return; }
      const t = finde(v);
      if (t) { const anders = eigen || t.ton !== ton || t.stufe !== stufe; ton = t.ton; stufe = t.stufe; eigen = ''; zeigen(false); if (anders && B()) B().vibrieren(6); }
      else { eigen = norm(v); zeigen(false); }
    });
    feld.addEventListener('blur', () => { if (!hexOk(feld.value)) feld.value = (eigen || FARBEN[stufe][ton]).slice(1).toUpperCase(); code.removeAttribute('data-falsch'); });
    zeigen();
  }

  // openForm hängt das Formular als #modal direkt an <body>
  const absuchen = w => w.querySelectorAll('#mform input[type=color]').forEach(verbessern);
  const beobachten = () => {
    new MutationObserver(liste => { for (const m of liste) for (const n of m.addedNodes) if (n.id === 'modal') absuchen(n); }).observe(document.body, { childList: true });
    absuchen(document);
  };
  if (document.body) beobachten(); else document.addEventListener('DOMContentLoaded', beobachten);
  window.ohFarbrad = { verbessern, farben: FARBEN, oklchHex };
})();
