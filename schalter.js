/* Home Office · Ein/Aus-Schalter mit Tinten-Effekt
   Macht aus jedem Ein/Aus-Kästchen (input type=checkbox) einen Schalter. Auswahllisten
   (Aufgaben erledigt, Schritte, E-Mail-/Datei-Auswahl, Tabellenzeilen) bleiben Kästchen.
   Das echte <input> bleibt erhalten (unsichtbar über dem Schalter): Klicks, data-act,
   name/id, change-Ereignisse und Formulare funktionieren unverändert.

   Bewegung nach „Ink Switch“ aus UI Moments:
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
  // Maße: Schiene 42 × 24, Knopf 18, Rand 3 → Mitte links 12 px, Mitte rechts 30 px
  const css = `
.ohsw{--sw-fill:var(--accent,var(--ink,#1B2A44));--sw-rail:var(--line,rgba(27,42,68,.16));--sw-knob:#fff;--sw-knob-an:#fff;
  position:relative;display:inline-block;flex:none;width:42px;height:24px;border-radius:12px;background:var(--sw-rail);
  overflow:hidden;isolation:isolate;vertical-align:middle;box-shadow:inset 0 0 0 1px rgba(0,0,0,.04)}
:root[data-theme=dunkel] .ohsw,:root[data-look=glas] .ohsw{--sw-fill:#C3D0E0;--sw-rail:rgba(169,184,202,.22);--sw-knob:#F4F0E8;--sw-knob-an:#1B2A44;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
@media (prefers-color-scheme:dark){:root[data-theme=system] .ohsw{--sw-fill:#C3D0E0;--sw-rail:rgba(169,184,202,.22);--sw-knob:#F4F0E8;--sw-knob-an:#1B2A44}}
.ohsw>input[type=checkbox]{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;margin:0!important;padding:0!important;opacity:0!important;z-index:3;cursor:pointer;appearance:none;-webkit-appearance:none}
.ohsw>input:disabled{cursor:not-allowed}
.ohsw-fill{position:absolute;inset:0;background:var(--sw-fill);clip-path:circle(0 at 12px 50%);pointer-events:none}
.ohsw>input:checked~.ohsw-fill{clip-path:circle(46px at 30px 50%)}
.ohsw-knob{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:9px;background:var(--sw-knob);pointer-events:none;
  box-shadow:0 1px 2px rgba(11,18,32,.18),0 3px 8px rgba(11,18,32,.12);transition:translate .52s cubic-bezier(.3,1.45,.5,1),box-shadow .2s,background-color .3s .12s}
.ohsw-knob::after{content:'';position:absolute;inset:6px;border-radius:50% 50% 50% 50%/58% 58% 42% 42%;background:var(--sw-fill);transition:scale .42s cubic-bezier(.3,1.45,.5,1) .26s}
.ohsw>input:checked~.ohsw-knob{translate:18px 0;background:var(--sw-knob-an)}
.ohsw>input:checked~.ohsw-knob::after{scale:0;transition-delay:0s;transition-duration:.22s}
.ohsw-splash i{position:absolute;top:50%;left:12px;width:3px;height:3px;margin:-1.5px;border-radius:50%;background:var(--sw-fill);opacity:0;pointer-events:none}
.ohsw:hover>.ohsw-knob{box-shadow:0 1px 2px rgba(11,18,32,.18),0 3px 8px rgba(11,18,32,.12),0 0 0 4px var(--accent-soft,rgba(27,42,68,.08))}
.ohsw:has(>input:focus-visible){outline:2px solid var(--focus,var(--sw-fill));outline-offset:3px}
.ohsw:has(>input:disabled){opacity:.45}
[dir=rtl] .ohsw{transform:scaleX(-1)}
.fld.cb .ohsw{margin:0}
/* Schalter sind höher als die alten Kästchen → Zeilen mit Schalter untereinander brauchen Luft (Leon: „kleben aneinander“) */
/* nicht in Formular-Rastern (form > …), dort stehen Felder nebeneinander und der Abstand kommt vom Raster */
:is(.fld.cb,label,div,p):has(>.ohsw):not(form>*)+:is(.fld.cb,label,div,p):has(>.ohsw):not(form>*){margin-top:10px}
:is(.fld.cb,label):has(>.ohsw){min-height:28px}
:root[data-glasfx=aus] .ohsw *,:root[data-glasfx=aus] .ohsw *::after{transition-duration:0s!important;transition-delay:0s!important}
@media (prefers-reduced-motion:reduce){.ohsw *,.ohsw *::after{transition-duration:0s!important;transition-delay:0s!important}}`;
  const st = document.createElement('style'); st.id = 'ohSchalterCss'; st.textContent = css; document.head.appendChild(st);

  const AUSWAHL = '.chk-row,.egstep,table,[data-no-schalter]';
  const istAuswahl = el => !!el.closest(AUSWAHL) || ['toggleTask', 'toggleStep'].includes(el.dataset.act) || el.hasAttribute('data-oi') || el.hasAttribute('data-egs') || el.hasAttribute('data-egalle');
  const bewegungAus = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.glasfx === 'aus';
  // Schlüssel je Schalter: neu gezeichnete Schalter (render) erben so den letzten Zustand und spielen den Wechsel ab
  const zuletzt = new Map();
  const schluessel = el => el.id ? '#' + el.id : el.dataset.set ? 'set:' + el.dataset.set : el.dataset.lf ? 'lf:' + el.dataset.lf
    : el.dataset.act ? 'act:' + el.dataset.act + ':' + (el.dataset.id || '') : el.name ? 'n:' + el.name : '';

  function abspielen(sw, an) {
    if (bewegungAus()) return;
    const fill = sw.querySelector('.ohsw-fill'), knob = sw.querySelector('.ohsw-knob'), tropfen = sw.querySelectorAll('.ohsw-splash i');
    (sw._bew || []).forEach(a => a.cancel()); const b = sw._bew = [];
    b.push(knob.animate([{ scale: '1 1' }, { scale: '1.3 .84', offset: .32 }, { scale: '.94 1.06', offset: .68 }, { scale: '1 1' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.4,1)' }));
    if (an) {
      b.push(fill.animate([{ clipPath: 'circle(0px at 12px 50%)' }, { clipPath: 'circle(8px at 12px 50%)', offset: .18 }, { clipPath: 'circle(46px at 12px 50%)' }], { duration: 640, easing: 'cubic-bezier(.2,.75,.25,1)' }));
      tropfen.forEach((t, i) => {
        const w = (-60 + i * 60) * Math.PI / 180, x = Math.cos(w) * (12 + i * 2), y = Math.sin(w) * 8;
        b.push(t.animate([{ opacity: 1, transform: 'translate(0,0) scale(1)' }, { opacity: 1, transform: `translate(${x}px,${y}px) scale(.9)`, offset: .55 }, { opacity: 0, transform: `translate(${x * 1.25}px,${y * 1.25}px) scale(0)` }], { duration: 460, delay: 40 + i * 30, easing: 'cubic-bezier(.2,.8,.3,1)' }));
      });
    } else {
      b.push(fill.animate([{ clipPath: 'circle(46px at 30px 50%)' }, { clipPath: 'circle(10px at 30px 50%)', offset: .7 }, { clipPath: 'circle(0px at 30px 50%)' }], { duration: 460, easing: 'cubic-bezier(.5,0,.3,1)' }));
    }
  }

  function umbauen(el) {
    if (el._ohsw || el.type !== 'checkbox' || el.parentNode?.classList?.contains('ohsw')) return;
    el._ohsw = true;
    if (istAuswahl(el)) return;
    const sw = document.createElement('span'); sw.className = 'ohsw';
    el.parentNode.insertBefore(sw, el); sw.appendChild(el);
    sw.insertAdjacentHTML('beforeend', '<span class="ohsw-fill" aria-hidden="true"></span><span class="ohsw-splash" aria-hidden="true"><i></i><i></i><i></i></span><span class="ohsw-knob" aria-hidden="true"></span>');
    el.setAttribute('role', 'switch');
    const k = schluessel(el);
    if (k && zuletzt.has(k) && zuletzt.get(k) !== el.checked) abspielen(sw, el.checked); // nach Neuzeichnen
    if (k) zuletzt.set(k, el.checked);
    let vorher = el.checked;
    const pruef = () => { if (el.checked !== vorher) { vorher = el.checked; if (k) zuletzt.set(k, el.checked); abspielen(sw, el.checked); } };
    el.addEventListener('change', pruef);
    el.addEventListener('click', () => setTimeout(pruef, 0)); // auch wenn der Klick abgefangen wird
  }
  // Kästchen, deren Zustand per Code gesetzt wird (z. B. „Alle auswählen“), zeigen den Endzustand ohne Bewegung – reicht.
  const alle = root => { if (root.nodeType !== 1) return; if (root.matches('input[type=checkbox]')) umbauen(root); root.querySelectorAll('input[type=checkbox]').forEach(umbauen); };
  const start = () => { alle(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(alle))).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.ohSchalter = { umbauen, abspielen };
})();
