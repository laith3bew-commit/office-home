/* Home Office – eigene Fenster statt Windows-Fenster (2.20.0)
   ohFrage(text, opt)   → Promise<boolean>        (statt confirm)
   ohEingabe(text, vorgabe, opt) → Promise<string|null> (statt prompt)
   ohHinweis(text, opt) → Promise<void>           (statt alert; window.alert wird umgeleitet)
   opt: {titel, ja, nein, gefahr}. Aussehen folgt Glas/Klassisch und Hell/Dunkel über die CSS-Variablen.
   Texte werden über window.ohT übersetzt (Wörterbuch in i18n.js / i18n-en.js). */
(function () {
  'use strict';
  const tr = s => (window.ohT ? window.ohT(s) : s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const css = `
#ohDlgBg{position:fixed;inset:0;z-index:3000;display:grid;place-items:center;padding:20px;background:rgba(11,18,32,.45);backdrop-filter:blur(3px);animation:ohDlgBgIn .18s ease both}
:root[data-look=glas] #ohDlgBg{background:rgba(5,8,14,.55);backdrop-filter:blur(6px)}
#ohDlg{width:min(460px,100%);background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:24px;padding:24px 24px 18px;box-shadow:0 24px 64px rgba(11,18,32,.35);animation:ohDlgIn .26s cubic-bezier(.34,1.4,.64,1) both;font-family:var(--font,inherit)}
:root[data-look=glas] #ohDlg{background:var(--glas-fest);border-color:var(--glas-rand);box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.16)}
#ohDlg .ohdi{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;margin-bottom:12px;background:var(--accent-soft,rgba(169,184,202,.16));color:var(--accent2,#4F6785)}
#ohDlg.gefahr .ohdi{background:var(--danger-soft);color:var(--danger)}
#ohDlg h3{margin:0 0 6px;font-size:19px;font-weight:600;line-height:1.3;color:var(--ink);font-family:inherit;letter-spacing:0;text-transform:none}
#ohDlg p{margin:0;color:var(--muted);font-size:14.5px;line-height:1.55;white-space:pre-line;overflow-wrap:anywhere}
#ohDlg input{width:100%;box-sizing:border-box;margin-top:14px;padding:11px 15px;border-radius:14px;border:1px solid var(--line);background:var(--panel2,transparent);color:var(--ink);font:inherit;font-size:15px}
#ohDlg input:focus{outline:3px solid var(--accent-soft,rgba(169,184,202,.3));border-color:var(--focus,#A9B8CA)}
#ohDlg .ohdk{display:flex;gap:10px;justify-content:flex-end;margin-top:20px;flex-wrap:wrap}
#ohDlg .ohdk .btn{padding:9px 20px}
#ohDlg .btn.rot{background:#D9474D;border-color:#D9474D;color:#fff}
#ohDlg .ohdt{margin-top:12px;font-size:11.5px;color:var(--muted);opacity:.8}
#ohDlg .ohdt kbd{font-family:inherit;border:1px solid var(--line);border-radius:6px;padding:0 6px;margin:0 2px}
@keyframes ohDlgIn{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
@keyframes ohDlgBgIn{from{opacity:0}to{opacity:1}}
:root[data-glasfx=aus] #ohDlg,:root[data-glasfx=aus] #ohDlgBg{animation:none}
@media (prefers-reduced-motion:reduce){#ohDlg,#ohDlgBg{animation:none}}`;
  function stil() { if (document.getElementById('ohDlgCss')) return; const s = document.createElement('style'); s.id = 'ohDlgCss'; s.textContent = css; document.head.appendChild(s); }

  const IKON = {
    frage: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.8v.2"/></svg>',
    info: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/></svg>',
    stift: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l11-11-4-4L4 16z"/></svg>',
    muell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>'
  };
  const GEFAHR = /lösch|entfern|aufheben|trennen|ersetz|LÖSCHEN/i;

  /* „Link aufheben? Die Datei …“ → Titel „Link aufheben?“, Text „Die Datei …“ */
  function teilen(text, titel) {
    const t = String(text == null ? '' : text).trim();
    if (titel) return [titel, t];
    if (/^[^\n]{1,60}:$/.test(t)) return [t.slice(0, -1), ''];   // „Name der Vorlage:“ → nur Titel
    const m = t.match(/^([^?\n]{3,90}\?)\s*([\s\S]*)$/);
    if (m) return [m[1], m[2]];
    return ['', t];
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
    const ikon = art === 'eingabe' ? IKON.stift : art === 'hinweis' ? IKON.info : gefahr ? IKON.muell : IKON.frage;
    const ar = document.documentElement.dir === 'rtl';
    const bg = document.createElement('div'); bg.id = 'ohDlgBg'; bg.className = 'no-i18n';
    bg.innerHTML = `<div id="ohDlg" role="dialog" aria-modal="true" class="${gefahr ? 'gefahr' : ''}" dir="${ar ? 'rtl' : 'ltr'}">
      <div class="ohdi">${ikon}</div><h3>${esc(tr(titel))}</h3>${text ? `<p>${esc(tr(text))}</p>` : ''}
      ${art === 'eingabe' ? `<input type="text" value="${esc(opt.vorgabe || '')}" ${opt.nurLesen ? 'readonly' : ''}>` : ''}
      <div class="ohdk">${art !== 'hinweis' ? `<button type="button" class="btn" data-a="nein">${esc(tr(neinText))}</button>` : ''}<button type="button" class="btn ${gefahr ? 'rot' : 'pri'}" data-a="ja">${esc(tr(jaText))}</button></div>
      <div class="ohdt"><kbd>Enter</kbd> ${esc(tr(jaText))}${art !== 'hinweis' ? ` · <kbd>Esc</kbd> ${esc(tr(neinText))}` : ''}</div></div>`;
    const vorher = document.activeElement;
    document.body.appendChild(bg);
    const inp = bg.querySelector('input');
    const zu = wert => {
      document.removeEventListener('keydown', taste, true);
      bg.remove();
      try { if (vorher && vorher.focus && document.contains(vorher)) vorher.focus(); } catch (e) {}
      a.fertig(wert);
      setTimeout(naechstes, 0);
    };
    const ergebnis = ja => art === 'eingabe' ? (ja ? inp.value : null) : art === 'hinweis' ? undefined : !!ja;
    function taste(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); zu(ergebnis(art === 'hinweis')); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); zu(ergebnis(true)); }
      else if (e.key === 'Tab') { /* Fokus im Fenster halten */
        const f = [...bg.querySelectorAll('input,button')]; const i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      }
      else e.stopPropagation();
    }
    document.addEventListener('keydown', taste, true);
    bg.addEventListener('mousedown', e => { if (e.target === bg) e.preventDefault(); });
    bg.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => zu(ergebnis(b.dataset.a === 'ja'))));
    setTimeout(() => { if (inp) { inp.focus(); inp.select(); } else bg.querySelector('[data-a=ja]').focus(); }, 30);
  }

  window.ohFrage = (text, opt) => zeige('frage', text, opt);
  window.ohEingabe = (text, vorgabe, opt) => zeige('eingabe', text, Object.assign({ vorgabe }, opt || {}));
  window.ohHinweis = (text, opt) => zeige('hinweis', text, opt);
  /* alle bisherigen alert()-Aufrufe zeigen jetzt das eigene Fenster (blockiert nicht mehr) */
  window.alert = text => { window.ohHinweis(text); };
})();
