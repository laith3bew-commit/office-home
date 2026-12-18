/* Home Office – Dienstplan als PDF und Stundennachweis (Version 2.26, 16.12.2026)
   Leons Wahl: Ansichten Liste, Monat, Jahr + Stundennachweis nach seinem Monatsformular (Datum, Tour FD/SD, von–bis FD,
   von–bis SD, Pause, Std Summe, Teamsitzung, Summen, Ort + Unterschrift) mit Tageszählung (Arbeit/frei/Urlaub/krank,
   Früh/Spät, Pausen). Vorher wählbar: Zeitraum, Kalender (Person), welche Vorlagen, was in jeder Zelle steht,
   Termine & Fristen, eigene Kopfzeile, Legende, Logo. Handy (Android/iPhone): gleiche Auswahl, PDF über „Teilen“.
   Erzeugt wird das PDF überall gleich im Browser mit pdf-lib 1.17.1 (MIT, lib/pdf-lib.min.js, Lizenz lib/pdf-lib-LICENSE.md),
   erst beim Öffnen des Fensters geladen. Schrift Helvetica: Druck bleibt deutsch wie Briefe und Berichte; Zeichen außerhalb
   von Windows-1252 (z. B. arabische Vorlagennamen) werden durch den deutschen Standardnamen bzw. das Kürzel ersetzt.
   Vorschau der ersten Seite mit pdf.js (lib/pdfjs). Einstellungen in S.settings.dienstplan.pdf. */
(() => {
  if (typeof S === 'undefined' || typeof ACT === 'undefined') return;
  const T = (de, ar, en) => window.ohTx ? window.ohTx(de, ar, en) : de;
  const D = () => window.ohDP;
  const OH = window.officeHome || {};
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const STD_DE = { frueh: 'Früh', spaet: 'Spät', nacht: 'Nacht', frei: 'Frei', urlaub: 'Urlaub', krank: 'Krank', schulung: 'Schulung' };

  // Einstellungen am gespeicherten Objekt ergänzen (nie ersetzen, sonst gehen Änderungen verloren)
  const STD = { ansicht: 'nachweis', kopf: '', ort: '', legende: true, logo: false, land: '', aus: [] }, STD_INHALT = { titel: true, zeit: true, symbol: true, stunden: true, termine: false };
  const cfgP = () => { const c = D().cfg(), p = c.pdf || (c.pdf = {});
    for (const k in STD) if (!(k in p)) p[k] = Array.isArray(STD[k]) ? [] : STD[k];
    p.inhalt = p.inhalt || {}; for (const k in STD_INHALT) if (!(k in p.inhalt)) p.inhalt[k] = STD_INHALT[k];
    return p; };

  /* ---------- Bibliotheken bei Bedarf laden ---------- */
  const skript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src + ' fehlt')); document.head.appendChild(s); });
  let libP = null, pdfjsP = null;
  const lib = () => window.PDFLib ? Promise.resolve(window.PDFLib) : (libP || (libP = skript('lib/pdf-lib.min.js').then(() => window.PDFLib, e => { libP = null; throw e; })));
  const pdfjs = () => pdfjsP || (pdfjsP = (async () => { if (!window.pdfjsLib) { await skript('lib/pdfjs/pdf.worker.min.js'); await skript('lib/pdfjs/pdf.min.js'); } const P = window.pdfjsLib; P.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js'; return P; })());

  /* ---------- Hilfen ---------- */
  const WIN = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
  const sauber = s => Array.from(String(s == null ? '' : s).replace(/−/g, '-').replace(/[\r\t]/g, ' ')).filter(c => { const n = c.charCodeAt(0); return (n >= 32 && n < 127) || (n >= 160 && n <= 255) || WIN.has(c); }).join('');
  const lesbar = s => { const a = String(s || '').trim(); return a && sauber(a).trim() === a ? a : ''; };
  const key = v => { const m = v && /_(frueh|spaet|nacht|frei|urlaub|krank|schulung)$/.exec(v.id || ''); return m ? m[1] : ''; };
  const vName = (v, s) => v ? (lesbar(v.name) || STD_DE[key(v)] || lesbar(v.kuerzel) || '?') : (lesbar(s && s.titel) || '?');
  const vKurz = (v, s) => v ? (lesbar(v.kuerzel) || vName(v).slice(0, 3)) : (lesbar(s && s.titel) || '?').slice(0, 3);
  const minuten = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const hm = m => Math.floor(m / 60) + ':' + String(Math.round(m % 60)).padStart(2, '0');
  const dIso = (j, m, t) => j + '-' + String(m).padStart(2, '0') + '-' + String(t).padStart(2, '0');
  const tageIm = (j, m) => new Date(j, m, 0).getDate();
  const wtag = iso => (new Date(iso + 'T12:00').getDay() + 6) % 7; // 0 = Montag
  const datumDe = iso => { const [j, m, t] = iso.split('-'); return t + '.' + m + '.' + j; };
  const schoen = s => String(s || '').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();

  // Gesetzliche Feiertage: bundesweit, mit „Bayern“ zusätzlich Hl. Drei Könige, Fronleichnam, Mariä Himmelfahrt, Allerheiligen
  function feiertage(j, land) {
    const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mon = Math.floor((h + l - 7 * m + 114) / 31), tag = ((h + l - 7 * m + 114) % 31) + 1;
    const ostern = new Date(j, mon - 1, tag, 12), plus = n => { const x = new Date(ostern); x.setDate(x.getDate() + n); return dIso(x.getFullYear(), x.getMonth() + 1, x.getDate()); };
    const r = { [dIso(j, 1, 1)]: 'Neujahr', [plus(-2)]: 'Karfreitag', [plus(1)]: 'Ostermontag', [dIso(j, 5, 1)]: 'Tag der Arbeit', [plus(39)]: 'Christi Himmelfahrt',
      [plus(50)]: 'Pfingstmontag', [dIso(j, 10, 3)]: 'Tag der Deutschen Einheit', [dIso(j, 12, 25)]: '1. Weihnachtsfeiertag', [dIso(j, 12, 26)]: '2. Weihnachtsfeiertag' };
    if (land === 'BY') Object.assign(r, { [dIso(j, 1, 6)]: 'Heilige Drei Könige', [plus(60)]: 'Fronleichnam', [dIso(j, 8, 15)]: 'Mariä Himmelfahrt', [dIso(j, 11, 1)]: 'Allerheiligen' });
    return r;
  }

  /* ---------- Daten ---------- */
  function bereich(o) {
    if (o.ansicht === 'jahr') return { von: o.jahr + '-01-01', bis: o.jahr + '-12-31' };
    const [j, m] = o.monat.split('-').map(Number); return { von: dIso(j, m, 1), bis: dIso(j, m, tageIm(j, m)) };
  }
  function schichten(o, von, bis) {
    const aus = new Set(o.aus || []);
    return D().L('dpSchichten').filter(s => s.kalId === o.kalId && s.datum >= von && s.datum <= bis && !aus.has(s.vorlageId || '-'))
      .sort((a, b) => a.datum.localeCompare(b.datum) || (beginnVon(a) || '99').localeCompare(beginnVon(b) || '99'));
  }
  const beginnVon = s => { const v = D().vorlage(s.vorlageId); return s.beginn || (v && v.beginn) || ''; };
  const endeVon = s => { const v = D().vorlage(s.vorlageId); return s.ende || (v && v.ende) || ''; };
  const pauseVon = s => { const v = D().vorlage(s.vorlageId); const p = s.pause != null && s.pause !== '' ? s.pause : (v ? v.pause : 0); return Math.max(0, Number(p) || 0); };
  function dauer(s) { const b = minuten(beginnVon(s)), e = minuten(endeVon(s)); if (b == null || e == null) return 0; let d = e - b; if (d <= 0) d += 1440; return d; }
  const netto = s => Math.max(0, dauer(s) - (dauer(s) ? pauseVon(s) : 0));
  // Art für den Stundennachweis: fd | sd | team | urlaub | krank | frei | sonst
  function typ(s) {
    const v = D().vorlage(s.vorlageId), k = key(v), n = ((v && v.name) || s.titel || '').toLowerCase() + ' ' + ((v && v.kuerzel) || '').toLowerCase();
    const kz = ((v && v.kuerzel) || '').trim().toLowerCase();
    if (k === 'urlaub' || kz === 'u' || /urlaub|إجازة|holiday|vacation/.test(n)) return 'urlaub';
    if (k === 'krank' || kz === 'k' || /krank|مرض|sick/.test(n)) return 'krank';
    if (k === 'frei' || (v && v.art === 'frei') || /\bfrei\b|wunsch|عطلة/.test(n)) return 'frei';
    if (/team|sitzung|besprechung/.test(n) || k === 'schulung' || (v && v.art === 'abwesend')) return dauer(s) ? 'team' : 'sonst';
    const b = minuten(beginnVon(s)); if (b == null) return 'sonst';
    return b < 12 * 60 ? 'fd' : 'sd';
  }
  const tour = s => { const v = D().vorlage(s.vorlageId); const m = /(\d+)/.exec(((v && v.kuerzel) || '') + ' ' + ((v && v.name) || s.titel || '')); return m ? m[1] : ''; };
  function personVon(k) { const p = k && k.personId && typeof getPerson === 'function' ? getPerson(k.personId) : null;
    return p ? (typeof personName === 'function' ? personName(p) : p.role) : ((S.settings.me || {}).name || ''); }
  function termine(o, von, bis) {
    const k = D().kal(o.kalId), pid = (k && k.personId) || '', r = [];
    for (const e of S.events || []) if (e.date >= von && e.date <= bis && (e.personId || '') === pid && !e.done) r.push({ datum: e.date, zeit: e.time || '', titel: e.title, art: 'termin' });
    for (const t of S.tasks || []) if (t.due && t.due >= von && t.due <= bis && (t.personId || '') === pid && !t.done) r.push({ datum: t.due, zeit: '', titel: t.title, art: 'frist' });
    return r.sort((a, b) => a.datum.localeCompare(b.datum) || a.zeit.localeCompare(b.zeit));
  }

  /* ---------- Zeichnen ---------- */
  async function bauen(o) {
    const P = await lib(), doc = await P.PDFDocument.create();
    const f = await doc.embedFont(P.StandardFonts.Helvetica), fb = await doc.embedFont(P.StandardFonts.HelveticaBold), fi = await doc.embedFont(P.StandardFonts.HelveticaOblique);
    doc.setTitle(sauber(o.titel)); doc.setCreator('Home Office'); doc.setProducer('Home Office (pdf-lib)');
    const mm = x => x * 72 / 25.4;
    const rgb = hex => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); return m ? P.rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255) : P.rgb(.6, .65, .72); };
    let logo = null;
    if (o.logo && S.settings.stamp) { try { const u = S.settings.stamp, b = Uint8Array.from(atob(u.split(',')[1] || ''), c => c.charCodeAt(0)); logo = /^data:image\/png/.test(u) ? await doc.embedPng(b) : /^data:image\/jpe?g/.test(u) ? await doc.embedJpg(b) : null; } catch (e) { logo = null; } }
    const seite = quer => {
      const W = quer ? 297 : 210, H = quer ? 210 : 297, p = doc.addPage(); p.setSize(mm(W), mm(H));
      const g = { W, H,
        breite: (t, size = 9, bold) => (bold ? fb : f).widthOfTextAtSize(sauber(t), size) * 25.4 / 72,
        text(t, x, y, { size = 9, bold = false, kursiv = false, farbe = '#1B2A44', max = 0, align = 'left' } = {}) {
          let s = sauber(t).trim(); if (!s) return; const font = bold ? fb : kursiv ? fi : f;
          if (max) { if (font.widthOfTextAtSize(s, size) > mm(max)) { while (s.length > 1 && font.widthOfTextAtSize(s + '…', size) > mm(max)) s = s.slice(0, -1); s += '…'; } }
          const w = font.widthOfTextAtSize(s, size) * 25.4 / 72; const xx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
          p.drawText(s, { x: mm(xx), y: mm(H - y), size, font, color: rgb(farbe) });
        },
        rect(x, y, w, h, { fill, stroke, lw = .3 } = {}) { if (!fill && !stroke) return; p.drawRectangle({ x: mm(x), y: mm(H - y - h), width: mm(w), height: mm(h), color: fill ? rgb(fill) : undefined, borderColor: stroke ? rgb(stroke) : undefined, borderWidth: stroke ? lw : 0 }); },
        linie(x1, y1, x2, y2, { farbe = '#9AA6B5', lw = .3, punkte = false } = {}) { p.drawLine({ start: { x: mm(x1), y: mm(H - y1) }, end: { x: mm(x2), y: mm(H - y2) }, thickness: lw, color: rgb(farbe), dashArray: punkte ? [1, 1.5] : undefined }); },
        punkt(x, y, r, farbe) { p.drawCircle({ x: mm(x), y: mm(H - y), size: mm(r), color: rgb(farbe) }); },
        logo(x, y, h) { if (!logo) return 0; const w = h * logo.width / logo.height; p.drawImage(logo, { x: mm(x - w), y: mm(H - y - h), width: mm(w), height: mm(h) }); return w; }
      };
      return g;
    };
    // Kopf: Titel links, rechts Logo + eigene Kopfzeile + Legende. Gibt die y-Position unter dem Kopf zurück.
    const kopf = (g, titel, unter, legende) => {
      const rechts = g.W - 12; let rx = rechts;
      const lw = g.logo(rechts, 9, 14); if (lw) rx = rechts - lw - 4;
      g.text(titel, 12, 18, { size: 18, bold: true });
      if (unter) g.text(unter, 12, 24.5, { size: 9.5, farbe: '#4F6785' });
      let y = 11.5; const zeilen = String(o.kopf || '').split('\n').map(z => z.trim()).filter(Boolean).slice(0, 5);
      for (const z of zeilen) { g.text(z, rx, y, { size: 8, align: 'right', max: 90 }); y += 3.6; }
      if (o.legende && legende && legende.length) {
        const txt = legende.map(v => vKurz(v) + ' = ' + vName(v) + (v.beginn ? ' (' + v.beginn + '–' + v.ende + ')' : '')).join('   ·   ');
        const wmax = Math.min(150, g.W - 110); const woerter = txt.split('   ·   '); let zeile = '';
        for (const w of woerter) { const t = zeile ? zeile + '   ·   ' + w : w; if (g.breite(t, 7) > wmax && zeile) { g.text(zeile, rx, y, { size: 7, align: 'right', farbe: '#4F6785' }); y += 3.2; zeile = w; } else zeile = t; }
        if (zeile) { g.text(zeile, rx, y, { size: 7, align: 'right', farbe: '#4F6785' }); y += 3.2; }
      }
      return Math.max(31, y + 3, lw ? 26 : 0);
    };
    const { von, bis } = bereich(o), liste = schichten(o, von, bis), k = D().kal(o.kalId);
    const legende = [...new Map(liste.map(s => D().vorlage(s.vorlageId)).filter(Boolean).map(v => [v.id, v])).values()];
    const name = personVon(k), ft = Object.assign({}, feiertage(+von.slice(0, 4), o.land));
    const inh = o.inhalt, farbeV = s => { const v = D().vorlage(s.vorlageId); return v ? v.farbe : D().kalFarbe(k || {}); };
    const zelleText = s => [inh.titel ? (vName(D().vorlage(s.vorlageId), s)) : vKurz(D().vorlage(s.vorlageId), s), inh.zeit && beginnVon(s) ? beginnVon(s) + '–' + endeVon(s) : ''].filter(Boolean);
    const extra = inh.termine && o.ansicht !== 'jahr' && o.ansicht !== 'nachweis' ? termine(o, von, bis) : [];

    if (o.ansicht === 'liste') {
      const [j, m] = o.monat.split('-').map(Number);
      let g = seite(false), y = kopf(g, MON[m - 1] + ' ' + j, name, legende);
      const sp = { tag: 12, wt: 22, sym: 30, zeit: 36, dauer: 66, titel: 82 };
      const kopfZeile = () => { g.text('Tag', sp.tag, y, { size: 7.5, bold: true }); if (inh.zeit) g.text('Uhrzeit', sp.zeit, y, { size: 7.5, bold: true }); if (inh.stunden) g.text('Dauer', sp.dauer, y, { size: 7.5, bold: true }); g.text('Titel', sp.titel, y, { size: 7.5, bold: true }); y += 1.5; g.linie(12, y, 198, y, { farbe: '#1B2A44', lw: .5 }); y += 4.6; };
      kopfZeile();
      const zeilen = [...liste.map(s => ({ s, datum: s.datum })), ...extra.map(t => ({ t, datum: t.datum }))].sort((a, b) => a.datum.localeCompare(b.datum) || ((a.s ? beginnVon(a.s) : a.t.zeit) || '99').localeCompare((b.s ? beginnVon(b.s) : b.t.zeit) || '99'));
      let summe = 0, letzteWoche = null;
      for (const z of zeilen) {
        if (y > 284) { g = seite(false); y = kopf(g, MON[m - 1] + ' ' + j, name + ' (Fortsetzung)', null); kopfZeile(); }
        const w = wtag(z.datum), woche = Math.floor((new Date(z.datum + 'T12:00') - new Date(von + 'T12:00')) / 864e5 + wtag(von)) / 7 | 0;
        if (letzteWoche !== null && woche !== letzteWoche) g.linie(12, y - 4.2, 198, y - 4.2, { farbe: '#1B2A44', lw: .4 });
        letzteWoche = woche;
        if (w >= 5 || ft[z.datum]) g.rect(sp.tag - 1, y - 3.6, 8, 5, { fill: ft[z.datum] ? '#F2C4C0' : '#E6E6E6' });
        g.text(String(+z.datum.slice(8)), sp.tag + 3, y, { size: 8, align: 'center' }); g.text(WT[w], sp.wt, y, { size: 8 });
        if (z.s) {
          const s = z.s; if (inh.symbol) g.punkt(sp.sym, y - 1.1, 1.3, farbeV(s));
          if (inh.zeit) g.text(beginnVon(s) ? beginnVon(s) + ' – ' + endeVon(s) : 'Ganztägig', sp.zeit, y, { size: 8 });
          const n = netto(s); summe += n; if (inh.stunden && n) g.text(hm(n) + ' h', sp.dauer, y, { size: 8 });
          g.text(inh.titel ? vName(D().vorlage(s.vorlageId), s) : vKurz(D().vorlage(s.vorlageId), s), sp.titel, y, { size: 8, bold: true, max: 112 });
          if (s.notiz) g.text(s.notiz, sp.titel + Math.min(60, g.breite(vName(D().vorlage(s.vorlageId), s), 8, true) + 4), y, { size: 7, farbe: '#4F6785', max: 50 });
        } else {
          if (inh.zeit) g.text(z.t.zeit || '', sp.zeit, y, { size: 8, farbe: '#4F6785' });
          g.text((z.t.art === 'frist' ? 'Frist: ' : 'Termin: ') + z.t.titel, sp.titel, y, { size: 8, kursiv: true, farbe: '#4F6785', max: 112 });
        }
        y += 1.6; g.linie(12, y, 198, y, { punkte: true }); y += 4.4;
      }
      if (!zeilen.length) { g.text('Keine Einträge in diesem Zeitraum.', 12, y + 2, { size: 9, farbe: '#4F6785' }); y += 8; }
      if (inh.stunden) g.text('Gesamt: ' + hm(summe) + ' h', 12, y + 3, { size: 8.5, bold: true });
    }

    if (o.ansicht === 'monat') {
      const [j, m] = o.monat.split('-').map(Number), n = tageIm(j, m), erster = wtag(dIso(j, m, 1)), wochen = Math.ceil((erster + n) / 7);
      const g = seite(true), y0 = kopf(g, MON[m - 1] + ' ' + j, name, legende) + 2, x0 = 12, bw = (297 - 24) / 7;
      ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'].forEach((t, i) => g.text(t, x0 + bw * i + bw / 2, y0, { size: 8, align: 'center' }));
      const gy = y0 + 2, bh = (210 - 8 - gy) / wochen;
      for (let z = 0; z < wochen; z++) for (let sIdx = 0; sIdx < 7; sIdx++) {
        const x = x0 + bw * sIdx, y = gy + bh * z, t = z * 7 + sIdx - erster + 1;
        if (t < 1 || t > n) { g.rect(x, y, bw, bh, { stroke: '#8A96A6' }); continue; }
        const iso = dIso(j, m, t);
        g.rect(x, y, bw, bh, { fill: ft[iso] ? '#F2C4C0' : sIdx >= 5 ? '#E6E6E6' : undefined, stroke: '#8A96A6' });
        g.text(String(t), x + bw - 2, y + 4, { size: 8.5, align: 'right', bold: true });
        if (ft[iso]) g.text(ft[iso], x + bw / 2, y + bh - 1.6, { size: 5.5, align: 'center', farbe: '#7A2A25', max: bw - 3 });
        let ly = y + 7.5; const platz = y + bh - (ft[iso] ? 4.5 : 1.5);
        const eintr = [...liste.filter(s => s.datum === iso).map(s => ({ s })), ...extra.filter(e => e.datum === iso).map(e => ({ e }))];
        let gezeigt = 0;
        for (const x1 of eintr) {
          const zeilen = x1.s ? zelleText(x1.s) : [(x1.e.zeit ? x1.e.zeit + ' ' : '') + x1.e.titel];
          if (ly + (zeilen.length - 1) * 3.1 > platz) break;
          if (x1.s && inh.symbol) g.punkt(x + 2.6, ly - 1, 1.05, farbeV(x1.s));
          zeilen.forEach((zt, i) => g.text(zt, x + (inh.symbol ? 4.6 : 2), ly + i * 3.1, { size: i ? 6.3 : 6.8, bold: !i && !!x1.s, kursiv: !x1.s, farbe: x1.s ? '#1B2A44' : '#4F6785', max: bw - 6 }));
          ly += zeilen.length * 3.1 + .9; gezeigt++;
        }
        if (gezeigt < eintr.length) g.text('+' + (eintr.length - gezeigt), x + 2, platz, { size: 6, farbe: '#4F6785' });
      }
    }

    if (o.ansicht === 'jahr') {
      const j = +o.jahr, g = seite(true), y0 = kopf(g, String(j), name, legende) + 1, x0 = 12, bw = (297 - 24) / 12, bh = (210 - 6 - y0 - 4) / 31;
      MON.forEach((t, i) => g.text(t.slice(0, 3), x0 + bw * i + 1, y0, { size: 8, bold: true }));
      for (let mo = 1; mo <= 12; mo++) for (let t = 1; t <= 31; t++) {
        const x = x0 + bw * (mo - 1), y = y0 + 2 + bh * (t - 1);
        if (t > tageIm(j, mo)) continue;
        const iso = dIso(j, mo, t), w = wtag(iso);
        g.rect(x, y, bw - .8, bh, { fill: ft[iso] ? '#F2C4C0' : w >= 5 ? '#E6E6E6' : undefined });
        g.linie(x, y + bh, x + bw - .8, y + bh, { farbe: '#C9CFD8', lw: .2 });
        g.text(String(t), x + .8, y + bh * .52, { size: 5.6, bold: true }); g.text(WT[w], x + .8, y + bh * .92, { size: 3.6, farbe: '#4F6785' });
        const sch = liste.filter(s => s.datum === iso);
        sch.slice(0, 2).forEach((s, i) => { const xx = x + 6.2 + i * ((bw - 7.5) / 2);
          if (inh.symbol) g.punkt(xx + .7, y + bh * .55, .65, farbeV(s));
          g.text(vKurz(D().vorlage(s.vorlageId), s), xx + (inh.symbol ? 2 : 0), y + bh * .72, { size: 5, max: (bw - 7.5) / 2 - 2 }); });
      }
    }

    if (o.ansicht === 'nachweis') {
      const [j, m] = o.monat.split('-').map(Number), n = tageIm(j, m), g = seite(false);
      const lw = g.logo(198, 8, 12);
      g.text('Stundennachweis', 12, 15, { size: 16, bold: true });
      const zeilenK = String(o.kopf || '').split('\n').map(z => z.trim()).filter(Boolean).slice(0, 3);
      zeilenK.forEach((z, i) => g.text(z, 198 - (lw ? lw + 4 : 0), 11 + i * 3.6, { size: 7.5, align: 'right', max: 80 }));
      g.text('Name/Vorname:', 12, 25, { size: 9 }); g.text(name, 38, 25, { size: 10, bold: true, max: 85 }); g.linie(37, 26.2, 125, 26.2, { farbe: '#1B2A44' });
      g.text('Monat:', 132, 25, { size: 9 }); g.text(MON[m - 1] + ' ' + j, 145, 25, { size: 10, bold: true }); g.linie(144, 26.2, 198, 26.2, { farbe: '#1B2A44' });
      const sp = [[12, 20, 'Datum'], [32, 24, 'Tour'], [56, 40, 'von – bis\nFD'], [96, 40, 'von – bis\nSD'], [136, 24, 'Pause'], [160, 38, 'Std Summe']];
      const yk = 30, hk = 9, rh = 5.75; let y = yk;
      sp.forEach(([x, w, t]) => { g.rect(x, y, w, hk, { fill: '#E9EDF2', stroke: '#1B2A44', lw: .4 }); t.split('\n').forEach((z, i, a) => g.text(z, x + w / 2, y + (a.length > 1 ? 3.9 + i * 3.6 : 5.6), { size: 7.5, bold: true, align: 'center' })); });
      y += hk;
      const S_ = { fd: 0, sd: 0, team: 0, pause: 0, pausen: 0, tageFd: 0, tageSd: 0, arbeit: 0, urlaub: 0, krank: 0, frei: 0, teamN: 0, urlaubStd: 0, krankStd: 0 }, teamTage = [];
      for (let t = 1; t <= n; t++) {
        const iso = dIso(j, m, t), w = wtag(iso), sch = liste.filter(s => s.datum === iso), ty = sch.map(typ);
        const fd = sch.filter((s, i) => ty[i] === 'fd'), sd = sch.filter((s, i) => ty[i] === 'sd'), team = sch.filter((s, i) => ty[i] === 'team');
        const wochenende = w >= 5 || ft[iso];
        const vermerk = ty.includes('urlaub') ? 'Urlaub' : ty.includes('krank') ? 'Krank' : '';
        const zusammen = !fd.length && !sd.length && (vermerk || ft[iso]);
        sp.forEach(([x, wd], i) => { if (zusammen && i === 3) return; g.rect(x, y, zusammen && i === 2 ? wd + sp[3][1] : wd, rh, { fill: i === 0 && wochenende ? (ft[iso] ? '#F2C4C0' : '#E6E6E6') : undefined, stroke: '#1B2A44', lw: .25 }); });
        g.text(t + '.', sp[0][0] + 2, y + 4, { size: 8 }); g.text(WT[w], sp[0][0] + 12, y + 4, { size: 6.5, farbe: '#4F6785' });
        const tourTxt = [...fd.map(s => 'FD' + (tour(s) ? ' ' + tour(s) : '')), ...sd.map(s => 'SD' + (tour(s) ? ' ' + tour(s) : ''))].join(' / ');
        g.text(tourTxt, sp[1][0] + sp[1][1] / 2, y + 4, { size: 7.5, align: 'center', max: sp[1][1] - 2 });
        const vb = l => l.map(s => beginnVon(s) + ' – ' + endeVon(s)).join(', ');
        if (fd.length) g.text(vb(fd), sp[2][0] + sp[2][1] / 2, y + 4, { size: 7.5, align: 'center', max: sp[2][1] - 2 });
        if (sd.length) g.text(vb(sd), sp[3][0] + sp[3][1] / 2, y + 4, { size: 7.5, align: 'center', max: sp[3][1] - 2 });
        if (vermerk && !fd.length && !sd.length) g.text(vermerk, sp[2][0] + 40, y + 4, { size: 8, kursiv: true, align: 'center' });
        else if (!fd.length && !sd.length && ft[iso]) g.text(ft[iso], sp[2][0] + 40, y + 4, { size: 6.5, kursiv: true, farbe: '#7A2A25', align: 'center', max: 78 });
        const arbeit = [...fd, ...sd], p = arbeit.reduce((a, s) => a + (dauer(s) ? pauseVon(s) : 0), 0), su = arbeit.reduce((a, s) => a + netto(s), 0);
        // Urlaub/Krank mit Zeiten (Leon 17.12.2026): nur die Stunden in „Std Summe“, zählen zu Gesamt und eigener Zeile
        const ur = sch.filter((s, i) => ty[i] === 'urlaub').reduce((a, s) => a + netto(s), 0), kr = sch.filter((s, i) => ty[i] === 'krank').reduce((a, s) => a + netto(s), 0);
        S_.urlaubStd += ur; S_.krankStd += kr;
        if (arbeit.length) { g.text(String(p), sp[4][0] + sp[4][1] / 2, y + 4, { size: 7.5, align: 'center' }); g.text(hm(su + ur + kr), sp[5][0] + sp[5][1] / 2, y + 4, { size: 8, bold: true, align: 'center' }); }
        else if (ur + kr) g.text(hm(ur + kr), sp[5][0] + sp[5][1] / 2, y + 4, { size: 8, bold: true, align: 'center' });
        // Zählen
        fd.forEach(s => { S_.fd += netto(s); }); sd.forEach(s => { S_.sd += netto(s); });
        arbeit.forEach(s => { if (dauer(s) && pauseVon(s)) { S_.pause += pauseVon(s); S_.pausen++; } });
        if (fd.length) S_.tageFd++; if (sd.length) S_.tageSd++;
        team.forEach(s => { S_.team += netto(s); S_.teamN++; if (dauer(s) && pauseVon(s)) { S_.pause += pauseVon(s); S_.pausen++; } }); if (team.length) teamTage.push(t + '.');
        if (arbeit.length) S_.arbeit++; else if (ty.includes('urlaub')) S_.urlaub++; else if (ty.includes('krank')) S_.krank++; else if (!team.length) S_.frei++;
        y += rh;
      }
      // Teamsitzung
      g.rect(sp[0][0], y, sp[0][1] + sp[1][1], rh + 1, { fill: '#E9EDF2', stroke: '#1B2A44', lw: .25 }); g.text('Teamsitzung / Schulung', sp[0][0] + 1.5, y + 4.4, { size: 7, bold: true, max: sp[0][1] + sp[1][1] - 3 });
      g.rect(sp[2][0], y, sp[2][1] + sp[3][1], rh + 1, { stroke: '#1B2A44', lw: .25 }); g.text(teamTage.length ? 'am ' + teamTage.join(', ') : '', sp[2][0] + 2, y + 4.4, { size: 7.5, max: 76 });
      g.rect(sp[4][0], y, sp[4][1], rh + 1, { stroke: '#1B2A44', lw: .25 }); g.rect(sp[5][0], y, sp[5][1], rh + 1, { stroke: '#1B2A44', lw: .25 });
      if (S_.team) g.text(hm(S_.team), sp[5][0] + sp[5][1] / 2, y + 4.4, { size: 8, bold: true, align: 'center' });
      y += rh + 1;
      // Summenzeile wie im Formular
      const sum = [[12, 44, 'STD FD:', hm(S_.fd)], [56, 40, 'STD SD:', hm(S_.sd)], [96, 64, 'Pause:', S_.pause + ' min'], [160, 38, 'Gesamt-STD:', hm(S_.fd + S_.sd + S_.team + S_.urlaubStd + S_.krankStd)]];
      sum.forEach(([x, w, l, v]) => { g.rect(x, y, w, 7, { fill: '#E9EDF2', stroke: '#1B2A44', lw: .4 }); g.text(l, x + 1.5, y + 4.7, { size: 7.5 }); g.text(v, x + w - 1.5, y + 4.7, { size: 8.5, bold: true, align: 'right' }); });
      y += 11;
      // Übersicht Tage und Stunden
      const blk = (x, titel, reihen) => { g.text(titel, x, y + 3, { size: 8, bold: true }); reihen.forEach(([l, v], i) => { const yy = y + 7.6 + i * 4.4; g.text(l, x, yy, { size: 7.8 }); g.text(v, x + 84, yy, { size: 7.8, bold: true, align: 'right' }); g.linie(x, yy + 1.2, x + 84, yy + 1.2, { punkte: true }); }); };
      blk(12, 'Tage im Monat', [['Gearbeitet', String(S_.arbeit)], ['davon Frühdienst', String(S_.tageFd)], ['davon Spätdienst', String(S_.tageSd)], ['Frei', String(S_.frei)], ['Urlaub', String(S_.urlaub)], ['Krank', String(S_.krank)]]);
      blk(114, 'Stunden', [['Frühdienst', hm(S_.fd)], ['Spätdienst', hm(S_.sd)], ['Teamsitzung / Schulung' + (S_.teamN ? ' (' + S_.teamN + '×)' : ''), hm(S_.team)], ['Urlaub', hm(S_.urlaubStd)], ['Krank', hm(S_.krankStd)],
        ['Pausen (' + S_.pausen + '×)', hm(S_.pause)], ['Gesamt', hm(S_.fd + S_.sd + S_.team + S_.urlaubStd + S_.krankStd)]]);
      // Gehalt (gehalt.js, Leon 18.12.2026): voraussichtlicher Bruttobetrag je Gehalt, das Schichten dieses Kalenders nutzt
      if (window.ohGehalt) { const gs = window.ohGehalt.fuerKalender(o.kalId, dIso(j, m, 1), dIso(j, m, n)).slice(0, 2);
        gs.forEach((x, i) => { const yy = y + 40 + i * 4.6; g.text('Gehalt brutto (voraussichtlich) – ' + x.titel, 12, yy, { size: 8, bold: true, max: 150 }); g.text(x.text.replace(/\s+/g, ' '), 198, yy, { size: 8.5, bold: true, align: 'right' }); });
        o.gehalt = gs.map(x => ({ titel: x.titel, summe: x.summe })); }
      // Fuß: Ort, Datum, Unterschrift
      const fy = 287; g.text(o.ort ? o.ort + ', ' : '', 12, fy - 1, { size: 9 }); g.linie(12 + (o.ort ? g.breite(o.ort + ', ', 9) : 0), fy, 90, fy, { farbe: '#1B2A44' });
      g.text('Unterschrift:', 105, fy - 1, { size: 9 }); g.linie(125, fy, 198, fy, { farbe: '#1B2A44' });
      o.summen = S_;
    }
    return await doc.save();
  }

  /* ---------- Fenster ---------- */
  const PD = { bytes: null, name: '', url: '', laeuft: 0, fehler: '' };
  const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  function optionen(bg) {
    const c = cfgP(), q = s => bg.querySelector(s), an = s => !!(q(s) && q(s).checked);
    return { ansicht: c.ansicht, kalId: q('#dpfKal').value, monat: q('#dpfMonat').value || heute(), jahr: +(q('#dpfJahr').value || new Date().getFullYear()),
      aus: [...bg.querySelectorAll('[data-dpfv]')].filter(x => !x.checked).map(x => x.dataset.dpfv),
      inhalt: { titel: an('#dpfTitel'), zeit: an('#dpfZeit'), symbol: an('#dpfSymbol'), stunden: an('#dpfStunden'), termine: an('#dpfTermine') },
      kopf: q('#dpfKopf').value, legende: an('#dpfLegende'), logo: an('#dpfLogo'), ort: q('#dpfOrt').value.trim(), land: an('#dpfBY') ? 'BY' : '' };
  }
  function dateiname(o) {
    const k = D().kal(o.kalId), n = schoen(personVon(k) || D().kalName(k));
    if (o.ansicht === 'nachweis') return schoen('Stundennachweis ' + o.monat + ' ' + n) + '.pdf';
    const [j, m] = (o.monat || '').split('-').map(Number);
    return schoen('Dienstplan ' + (o.ansicht === 'jahr' ? o.jahr : MON[m - 1] + ' ' + j) + ' ' + n) + '.pdf';
  }
  function fensterHTML() {
    const c = cfgP(), ks = D().L('dpKalender'), k = D().kal(UI.dpPdfKal) || D().eigenerKal() || ks[0];
    const seg = (id, t) => `<button class="seg ${c.ansicht === id ? 'on' : ''}" data-dpf="ansicht:${id}">${t}</button>`;
    const ch = (id, an, t) => `<label class="dpfch"><input type="checkbox" id="${id}" ${an ? 'checked' : ''}> ${t}</label>`;
    const vs = k ? D().vorlagenVon(k.id) : [];
    const jahrNow = new Date().getFullYear();
    return `<div class="modal dpfmodal"><h3>${icon('pdf')}${T('Dienstplan als PDF', 'الدوام كـ PDF', 'Shift plan as PDF')}</h3>
      <div class="dpfkoerper"><div class="dpfwahl">
        <span class="segs dpfsegs">${seg('nachweis', T('Stundennachweis', 'كشف الساعات', 'Timesheet'))}${seg('liste', T('Liste', 'لائحة', 'List'))}${seg('monat', T('Monat', 'شهر', 'Month'))}${seg('jahr', T('Jahr', 'سنة', 'Year'))}</span>
        <div class="dpfgrid">
          <label>${T('Kalender', 'الكاليندر', 'Calendar')}<select id="dpfKal">${ks.map(x => `<option value="${x.id}" ${k && x.id === k.id ? 'selected' : ''}>${esc(D().kalName(x))}</option>`).join('')}</select></label>
          <label ${c.ansicht === 'jahr' ? 'hidden' : ''}>${T('Monat', 'الشهر', 'Month')}<input type="month" id="dpfMonat" value="${esc(UI.dpPdfMonat || heute())}"></label>
          <label ${c.ansicht === 'jahr' ? '' : 'hidden'}>${T('Jahr', 'السنة', 'Year')}<select id="dpfJahr">${[jahrNow - 2, jahrNow - 1, jahrNow, jahrNow + 1].map(j => `<option ${j === (UI.dpPdfJahr || jahrNow) ? 'selected' : ''}>${j}</option>`).join('')}</select></label>
        </div>
        <div class="dpfabschn">${T('Schichten', 'الشفتات', 'Shifts')}</div>
        <div class="dpfvs">${vs.map(v => `<label class="dpfv" style="--c:${esc(v.farbe)}"><input type="checkbox" data-dpfv="${v.id}" ${(c.aus || []).includes(v.id) ? '' : 'checked'}><i></i>${esc(v.kuerzel)} · ${esc(v.name)}</label>`).join('')}
          <label class="dpfv"><input type="checkbox" data-dpfv="-" ${(c.aus || []).includes('-') ? '' : 'checked'}><i></i>${T('ohne Vorlage', 'بدون قالب', 'without template')}</label></div>
        <div class="dpfabschn">${T('Inhalt', 'المحتوى', 'Content')}</div>
        <div class="dpfchs">${ch('dpfTitel', c.inhalt.titel, T('Titel', 'العنوان', 'Title'))}${ch('dpfZeit', c.inhalt.zeit, T('Uhrzeit', 'الوقت', 'Time'))}${ch('dpfSymbol', c.inhalt.symbol, T('Farbe', 'اللون', 'Colour'))}${ch('dpfStunden', c.inhalt.stunden, T('Stunden', 'الساعات', 'Hours'))}
          <span ${c.ansicht === 'liste' || c.ansicht === 'monat' ? '' : 'hidden'}>${ch('dpfTermine', c.inhalt.termine, T('Termine & Fristen', 'المواعيد والمهل', 'Appointments & deadlines'))}</span>
          ${ch('dpfBY', c.land === 'BY', T('Feiertage Bayern', 'أعياد بافاريا', 'Bavarian holidays'))}</div>
        <div class="dpfabschn">${T('Kopfzeile', 'راس الصفحة', 'Header')}</div>
        <textarea id="dpfKopf" rows="3" placeholder="${esc(T('z. B. U = Urlaub, FX = Wunsch frei', 'مثلاً U = Urlaub, FX = Wunsch frei', 'e.g. U = holiday, FX = requested day off'))}">${esc(c.kopf || '')}</textarea>
        <div class="dpfchs">${ch('dpfLegende', c.legende, T('Kürzel erklären', 'شرح الرموز', 'Explain codes'))}${S.settings.stamp ? ch('dpfLogo', c.logo, T('Logo', 'الشعار', 'Logo')) : '<input type="hidden" id="dpfLogo">'}</div>
        <label class="dpfort" ${c.ansicht === 'nachweis' ? '' : 'hidden'}>${T('Ort für die Unterschrift', 'المكان جنب التوقيع', 'Place next to the signature')}<input id="dpfOrt" value="${esc(c.ort || '')}" placeholder="${esc(T('z. B. Markt Indersdorf', 'مثلاً Markt Indersdorf', 'e.g. Markt Indersdorf'))}"></label>
        <p class="small muted dpfhinweis">${T('Das PDF ist immer auf Deutsch.', 'الـ PDF دايماً بالألماني.', 'The PDF is always in German.')}</p>
      </div><div class="dpfvorschau"><div id="dpfBild" class="dpfbild"><span class="muted small">${T('Vorschau wird erstellt …', 'عم تتجهّز المعاينة …', 'Creating preview …')}</span></div><div id="dpfInfo" class="small muted"></div></div></div>
      <div class="acts"><button class="btn" data-dpf="zu">${T('Schließen', 'سكّر', 'Close')}</button><span class="sp"></span>
        ${DESKTOP ? `<button class="btn" data-dpf="oeffnen" disabled>${icon('drucken')}${T('Öffnen / Drucken', 'افتح / اطبع', 'Open / print')}</button><button class="btn pri" data-dpf="speichern" disabled>${icon('herunterladen')}${T('PDF speichern', 'احفظ PDF', 'Save PDF')}</button>`
          : `<button class="btn pri" data-dpf="teilen" disabled>${icon('hochladen')}${T('Teilen', 'مشاركة', 'Share')}</button>`}</div></div>`;
  }
  async function vorschau(bg, bytes) {
    const box = bg.querySelector('#dpfBild'); if (!box) return;
    try {
      const P = await pdfjs(), d = await P.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise, s = await d.getPage(1);
      const v = s.getViewport({ scale: 1 }), sc = Math.min(2, (box.clientWidth || 320) * 2 / v.width), vp = s.getViewport({ scale: sc });
      const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await s.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      box.innerHTML = ''; box.appendChild(cv);
      const info = bg.querySelector('#dpfInfo'); if (info) info.textContent = d.numPages > 1 ? T(`${d.numPages} Seiten`, `${d.numPages} صفحات`, `${d.numPages} pages`) : '';
    } catch (e) { box.innerHTML = `<span class="muted small">${esc(T('Keine Vorschau möglich', 'ما في معاينة', 'No preview'))}</span>`; }
  }
  let tNeu = null;
  async function neuBauen(bg) {
    const c = cfgP(), o = optionen(bg); Object.assign(c, { kopf: o.kopf, legende: o.legende, logo: o.logo, ort: o.ort, land: o.land, aus: o.aus, inhalt: o.inhalt });
    UI.dpPdfKal = o.kalId; UI.dpPdfMonat = o.monat; UI.dpPdfJahr = o.jahr; save();
    o.titel = dateiname(o).replace(/\.pdf$/, '');
    const nr = ++PD.laeuft; bg.querySelectorAll('[data-dpf=speichern],[data-dpf=oeffnen],[data-dpf=teilen]').forEach(b => b.disabled = true);
    try { const b = await bauen(o); if (nr !== PD.laeuft) return; PD.bytes = b; PD.name = dateiname(o); PD.fehler = ''; window.ohDpPdfLetzte = { o, groesse: b.length };
      bg.querySelectorAll('[data-dpf=speichern],[data-dpf=oeffnen],[data-dpf=teilen]').forEach(x => x.disabled = false); await vorschau(bg, b); }
    catch (e) { if (nr !== PD.laeuft) return; PD.bytes = null; PD.fehler = String(e.message || e); const box = bg.querySelector('#dpfBild'); if (box) box.innerHTML = `<span class="small" style="color:var(--c-danger)">${esc(T('PDF konnte nicht erstellt werden: ', 'ما قدرنا نعمل PDF: ', 'Could not create PDF: ') + PD.fehler)}</span>`; }
  }
  const planen = bg => { clearTimeout(tNeu); tNeu = setTimeout(() => neuBauen(bg), 350); };
  async function teilen() {
    if (!PD.bytes) return;
    const datei = typeof File === 'function' ? new File([PD.bytes], PD.name, { type: 'application/pdf' }) : null;
    // iPhone/iPad (Safari) und Android-Browser: Teilen-Fenster des Systems – direkt im Klick aufrufen (sonst blockt iOS)
    if (datei && navigator.canShare && navigator.canShare({ files: [datei] })) { try { await navigator.share({ files: [datei], title: PD.name }); } catch (e) { if (e && e.name !== 'AbortError') ohHinweis(String(e.message || e)); } return; }
    // Android-App: eigenes Plugin (Datei in den Cache, Android-Teilen)
    const pl = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AppUpdate;
    if (pl && pl.teilen) { let s = ''; const b = PD.bytes; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
      try { await pl.teilen({ name: PD.name, daten: btoa(s), typ: 'application/pdf' }); } catch (e) { ohHinweis(T('Teilen nicht möglich: ', 'ما زبطت المشاركة: ', 'Sharing failed: ') + (e.message || e)); } return; }
    herunterladen();
  }
  function herunterladen() { if (!PD.bytes) return; const u = URL.createObjectURL(new Blob([PD.bytes], { type: 'application/pdf' })); const a = document.createElement('a'); a.href = u; a.download = PD.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }

  ACT.dpPdf = () => {
    const ohDP = D(); if (!ohDP) return; ohDP.sicherstellen();
    if (!ohDP.L('dpKalender').length) return ohHinweis(T('Es gibt noch keinen Dienstplan-Kalender.', 'لسا ما في كاليندر دوام.', 'There is no shift calendar yet.'));
    closeModal(); const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    const zeichnen = () => { bg.innerHTML = fensterHTML(); planen(bg); };
    zeichnen(); document.body.appendChild(bg);
    bg.addEventListener('click', e => {
      if (e.target === bg) return closeModal();
      const b = e.target.closest('[data-dpf]'); if (!b || b.disabled) return; const a = b.dataset.dpf;
      if (a === 'zu') return closeModal();
      if (a.startsWith('ansicht:')) { const o = optionen(bg); const c = cfgP(); Object.assign(c, { kopf: o.kopf, ort: o.ort }); UI.dpPdfKal = o.kalId; UI.dpPdfMonat = o.monat; UI.dpPdfJahr = o.jahr; c.ansicht = a.slice(8); return zeichnen(); }
      if (a === 'speichern') return herunterladen();
      if (a === 'teilen') return teilen();
      if (a === 'oeffnen' && PD.bytes && OH.openFile) OH.openFile(PD.name, PD.bytes).then(r => { if (r && !r.ok) ohHinweis(r.error || T('Konnte nicht geöffnet werden.', 'ما انفتح.', 'Could not be opened.')); });
    });
    bg.addEventListener('change', e => { if (e.target.id === 'dpfKal') { UI.dpPdfKal = e.target.value; const o = optionen(bg); Object.assign(cfgP(), { kopf: o.kopf, ort: o.ort }); UI.dpPdfMonat = o.monat; UI.dpPdfJahr = o.jahr; return zeichnen(); } planen(bg); });
    bg.addEventListener('input', e => { if (e.target.matches('textarea,#dpfOrt')) planen(bg); });
  };
  // Für Tests
  window.ohDpPdf = { bauen, typ, feiertage, netto, sauber };
})();
