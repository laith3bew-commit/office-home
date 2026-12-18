/* Home Office – Gehalt aus dem Dienstplan (Leon 18.12.2026)
   Statt Lohnfeldern in jeder Vorlage: ein oder mehrere „Gehälter“ je Person (z. B. Hauptjob und Minijob).
   Jedes Gehalt wählt die Vorlagen (Schichten) aus allen Kalendern, für die es gilt, und hat
     Bezahlung stündlich | monatlich | pro Schicht, Zuschläge mit Voraussetzung
     (Feiertag, Wochentag, Uhrzeit, Datum, Schicht, Überstunden je Woche) – treffen mehrere zu, gilt der höchste Satz –,
     Stundenansicht (10h 30min | 10,50h), Dauer ganztägiger Schichten, Feiertage (bundesweit | Bayern), Währungssymbol.
   S.dpGehalt [{id, titel, personId, kalId, modus, lohn, monat, proSchicht, vorlagen:[], zulagen:[{id, art, wert, einheit '%'|'eur_h'|'eur_s',
     tage:[0=Mo..6=So], von, bis, datum, vorlagen:[], grenze}], anzeige 'hm'|'dez', ganztag, land 'BY'|'', waehrung, upd}]
   Anzeige: Karte auf der Dienstplan-Seite, Bearbeiten im Kalender, Zeile im Stundennachweis (dienstplan-pdf.js),
   erwartete Einnahme in Finanzen (virtuelle Buchung, wie Verträge), Karte in der Statistik. */
(() => {
  if (typeof S === 'undefined' || typeof VIEWS === 'undefined' || !window.ohDP) return;
  const T = (de, ar, en) => window.ohTx ? window.ohTx(de, ar, en) : de;
  const D = window.ohDP, L = k => S[k] || (S[k] = []);
  const liste = () => L('dpGehalt');
  const gehalt = id => liste().find(g => g.id === id);
  const jetzt = () => new Date().toISOString();
  const WT = [T('Mo', 'اثنين', 'Mon'), T('Di', 'ثلاثاء', 'Tue'), T('Mi', 'أربعاء', 'Wed'), T('Do', 'خميس', 'Thu'), T('Fr', 'جمعة', 'Fri'), T('Sa', 'سبت', 'Sat'), T('So', 'أحد', 'Sun')];
  const WT_LANG = [T('Montag', 'الاثنين', 'Monday'), T('Dienstag', 'الثلاثاء', 'Tuesday'), T('Mittwoch', 'الأربعاء', 'Wednesday'), T('Donnerstag', 'الخميس', 'Thursday'), T('Freitag', 'الجمعة', 'Friday'), T('Samstag', 'السبت', 'Saturday'), T('Sonntag', 'الأحد', 'Sunday')];
  const ARTEN = {
    feiertag: [T('Feiertag', 'عيد رسمي', 'Public holiday'), T('z. B. Neujahr', 'مثلاً رأس السنة', 'e.g. New Year')],
    wochentag: [T('Wochentag', 'يوم بالأسبوع', 'Weekday'), T('z. B. Sonntag', 'مثلاً الأحد', 'e.g. Sunday')],
    uhrzeit: [T('Uhrzeit', 'الساعة', 'Time of day'), T('z. B. 22:00 – 06:00', 'مثلاً 22:00 – 06:00', 'e.g. 22:00 – 06:00')],
    datum: [T('Datum', 'تاريخ', 'Date'), T('z. B. 31.12.2026', 'مثلاً 31.12.2026', 'e.g. 31.12.2026')],
    schicht: [T('Schicht', 'شفت', 'Shift'), T('z. B. Nacht', 'مثلاً ليل', 'e.g. night')],
    ueberstunden: [T('Überstunden', 'ساعات إضافية', 'Overtime'), T('z. B. über 40 Stunden pro Woche', 'مثلاً فوق 40 ساعة بالأسبوع', 'e.g. over 40 hours per week')]
  };
  const EINHEIT = { '%': '%', eur_h: T('je Stunde', 'بالساعة', 'per hour'), eur_s: T('je Schicht', 'لكل شفت', 'per shift') };
  const zahl = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
  const minuten = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const dIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const plusTage = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return dIso(d); };
  const wtag = iso => (new Date(iso + 'T12:00').getDay() + 6) % 7;
  const wochenStart = iso => plusTage(iso, -wtag(iso));
  const geld = (n, g) => { const s = (Math.round(n * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return s + ' ' + ((g && g.waehrung) || '€'); };
  const stunden = (min, g) => { min = Math.round(min); if (g && g.anzeige === 'hm') { const h = Math.floor(min / 60), m = min % 60; return h + 'h' + (m ? ' ' + m + 'min' : ''); }
    return (min / 60).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'h'; };
  const ftCache = {};
  const feiertag = (iso, land) => { const j = +iso.slice(0, 4), k = j + (land || ''); if (!ftCache[k]) ftCache[k] = window.ohDpPdf ? window.ohDpPdf.feiertage(j, land) : {}; return ftCache[k][iso] || ''; };

  function zulageName(z) {
    if (z.art === 'feiertag') return ARTEN.feiertag[0];
    if (z.art === 'wochentag') return (z.tage || []).length ? (z.tage || []).slice().sort().map(t => (z.tage.length > 2 ? WT : WT_LANG)[t]).join(', ') : ARTEN.wochentag[0];
    if (z.art === 'uhrzeit') return ARTEN.uhrzeit[0] + ' ' + (z.von || '?') + '–' + (z.bis || '?');
    if (z.art === 'datum') return ARTEN.datum[0] + ' ' + (z.datum ? fmtDate(z.datum) : '?');
    if (z.art === 'schicht') return (z.vorlagen || []).map(id => (D.vorlage(id) || {}).kuerzel).filter(Boolean).join(', ') || ARTEN.schicht[0];
    if (z.art === 'ueberstunden') return ARTEN.ueberstunden[0] + ' > ' + (z.grenze || 0) + ' h/' + T('Woche', 'أسبوع', 'week');
    return '?';
  }
  function passt(z, s, iso, tod, wocheMin, land) {
    if (z.art === 'feiertag') return !!feiertag(iso, land);
    if (z.art === 'wochentag') return (z.tage || []).map(Number).includes(wtag(iso));
    if (z.art === 'uhrzeit') { const a = minuten(z.von), b = minuten(z.bis); if (a == null || b == null || a === b) return false; return a < b ? tod >= a && tod < b : tod >= a || tod < b; }
    if (z.art === 'datum') return !!z.datum && z.datum === iso;
    if (z.art === 'schicht') return (z.vorlagen || []).includes(s.vorlageId);
    if (z.art === 'ueberstunden') return zahl(z.grenze) > 0 && wocheMin >= zahl(z.grenze) * 60;
    return false;
  }

  /* ---------- Berechnung ---------- */
  function zeitVon(s, g) {
    const v = D.vorlage(s.vorlageId) || {};
    const b = minuten(s.beginn || v.beginn), e = minuten(s.ende || v.ende);
    if (b == null || e == null) { const d = Math.round(zahl(g.ganztag) * 60); return { b: 0, brutto: d, netto: d }; }
    let d = e - b; if (d <= 0) d += 1440;
    const p = s.pause != null && s.pause !== '' ? s.pause : v.pause;
    return { b, brutto: d, netto: Math.max(0, d - Math.max(0, zahl(p))) };
  }
  function schichtenVon(g, von, bis) {
    const ids = new Set(g.vorlagen || []);
    return L('dpSchichten').filter(s => ids.has(s.vorlageId) && s.datum >= von && s.datum <= bis)
      .sort((a, b) => a.datum.localeCompare(b.datum) || String(a.beginn || '').localeCompare(String(b.beginn || '')));
  }
  function berechnen(g, von, bis) {
    const r = { schichten: 0, min: 0, grund: 0, zul: {}, gesamt: 0 };
    if (!g) return r;
    const lohn = zahl(g.lohn), proS = zahl(g.proSchicht), land = g.land || '';
    const zs = (g.zulagen || []).filter(z => zahl(z.wert) > 0);
    zs.forEach(z => { r.zul[z.id] = { name: zulageName(z), betrag: 0, min: 0, n: 0 }; });
    const woche = {};
    // Überstunden zählen ab Wochenbeginn → Schichten der angeschnittenen ersten Woche mitzählen, aber nicht bezahlen
    for (const s of schichtenVon(g, wochenStart(von), bis)) {
      const zt = zeitVon(s, g), zaehlt = s.datum >= von; if (!zt.brutto) continue;
      const wk = wochenStart(s.datum); woche[wk] = woche[wk] || 0;
      const anteil = zt.netto / zt.brutto, std = zt.netto / 60;
      const basisH = g.modus === 'schicht' ? (std ? proS / std : 0) : lohn;
      if (zaehlt) { r.schichten++; r.min += zt.netto; if (g.modus === 'stunde') r.grund += std * lohn; if (g.modus === 'schicht') r.grund += proS; }
      // Zuschläge je Schicht (fester Betrag): Voraussetzung zu Schichtbeginn
      if (zaehlt) for (const z of zs.filter(z => z.einheit === 'eur_s')) {
        const tag0 = zt.b >= 1440 ? plusTage(s.datum, 1) : s.datum;
        if (passt(z, s, tag0, zt.b % 1440, woche[wk], land)) { r.zul[z.id].betrag += zahl(z.wert); r.zul[z.id].n++; }
      }
      // Zuschläge je Stunde: in 5-Minuten-Schritten, der höchste Satz gewinnt
      const proStd = zs.filter(z => z.einheit !== 'eur_s');
      for (let t = 0; t < zt.brutto; t += 5) {
        const schritt = Math.min(5, zt.brutto - t), abs = zt.b + t, iso = plusTage(s.datum, Math.floor(abs / 1440)), tod = abs % 1440;
        const nettoMin = schritt * anteil;
        let best = null, bestWert = 0;
        for (const z of proStd) {
          if (!passt(z, s, iso, tod, woche[wk], land)) continue;
          const w = z.einheit === 'eur_h' ? zahl(z.wert) : basisH * zahl(z.wert) / 100;
          if (w > bestWert) { bestWert = w; best = z; }
        }
        if (best && zaehlt) { r.zul[best.id].betrag += bestWert * nettoMin / 60; r.zul[best.id].min += nettoMin; }
        woche[wk] += nettoMin;
      }
    }
    if (g.modus === 'monat') { let m = von.slice(0, 7); const end = bis.slice(0, 7); let n = 0; while (m <= end && n < 600) { n++; m = mshift(m, 1); } r.grund = zahl(g.monat) * n; }
    r.gesamt = r.grund + Object.values(r.zul).reduce((a, z) => a + z.betrag, 0);
    return r;
  }
  const monatsGrenzen = ym => { const [j, m] = ym.split('-').map(Number); return [ym + '-01', ym + '-' + String(new Date(j, m, 0).getDate()).padStart(2, '0')]; };
  const gehaelterFuerKalender = kalId => liste().filter(g => (g.vorlagen || []).some(id => (D.vorlage(id) || {}).kalId === kalId));
  // für den Stundennachweis: Gehälter, deren Schichten im Kalender liegen
  function fuerKalender(kalId, von, bis) {
    return gehaelterFuerKalender(kalId).map(g => { const r = berechnen(g, von, bis); return { titel: g.titel || T('Gehalt', 'الراتب', 'Salary'), summe: r.gesamt, text: geld(r.gesamt, g), r }; }).filter(x => x.r.schichten || x.summe);
  }

  /* ---------- Bearbeiten ---------- */
  const neuesGehalt = (kalId) => { const k = D.kal(kalId) || D.eigenerKal() || {}; const p = k.personId ? getPerson(k.personId) : S.persons.find(x => x.self);
    return { id: uid(), titel: T('Gehalt', 'الراتب', 'Salary') + ' ' + (p ? (p.firstName || p.role) : D.kalName(k)), personId: k.personId || (p ? p.id : ''), kalId: k.id || '', modus: 'stunde', lohn: '', monat: '', proSchicht: '',
      vorlagen: D.vorlagenVon(k.id || '').filter(v => v.art === 'schicht').map(v => v.id),
      zulagen: [{ id: uid(), art: 'feiertag', wert: '', einheit: '%' }, { id: uid(), art: 'wochentag', tage: [6], wert: '', einheit: '%' }],
      anzeige: 'dez', ganztag: 0, land: 'BY', waehrung: '€' }; };
  let E = null; // Entwurf im Fenster
  const esc2 = v => esc(v == null ? '' : String(v));
  function zulageHTML(z) {
    const art = `<select data-gz="art" data-zid="${z.id}">${Object.entries(ARTEN).map(([k, [l]]) => `<option value="${k}" ${z.art === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    let bed = '';
    if (z.art === 'feiertag') bed = `<span class="small muted">${E.land === 'BY' ? T('Gesetzliche Feiertage Bayern', 'الأعياد الرسمية ببافاريا', 'Public holidays Bavaria') : T('Gesetzliche Feiertage bundesweit', 'الأعياد الرسمية بكل ألمانيا', 'Nationwide public holidays')}</span>`;
    if (z.art === 'wochentag') bed = `<span class="gtage" data-no-schalter>${WT.map((t, i) => `<label class="gtag"><input type="checkbox" data-gz="tag" data-zid="${z.id}" value="${i}" ${(z.tage || []).map(Number).includes(i) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</span>`;
    if (z.art === 'uhrzeit') bed = `<span class="gzeit"><input type="time" data-gz="von" data-zid="${z.id}" value="${esc2(z.von)}"> – <input type="time" data-gz="bis" data-zid="${z.id}" value="${esc2(z.bis)}"></span>`;
    if (z.art === 'datum') bed = `<input type="date" data-gz="datum" data-zid="${z.id}" value="${esc2(z.datum)}">`;
    if (z.art === 'schicht') bed = `<span class="gtage" data-no-schalter>${(E.vorlagen || []).map(id => D.vorlage(id)).filter(Boolean).map(v => `<label class="gtag"><input type="checkbox" data-gz="vl" data-zid="${z.id}" value="${v.id}" ${(z.vorlagen || []).includes(v.id) ? 'checked' : ''}><span>${esc(v.kuerzel)}</span></label>`).join('') || `<span class="small muted">${T('Zuerst oben Schichten wählen', 'اختار الشفتات فوق أول', 'Choose shifts above first')}</span>`}</span>`;
    if (z.art === 'ueberstunden') bed = `<span class="gzeit">${T('über', 'فوق', 'over')} <input type="number" step="0.5" min="0" data-gz="grenze" data-zid="${z.id}" value="${esc2(z.grenze)}" style="width:80px"> ${T('Stunden pro Woche', 'ساعة بالأسبوع', 'hours per week')}</span>`;
    return `<div class="gzul"><div class="gzkopf">${art}<span class="gwert">+ <input type="number" step="0.01" min="0" data-gz="wert" data-zid="${z.id}" value="${esc2(z.wert)}" placeholder="0">
      <select data-gz="einheit" data-zid="${z.id}">${Object.entries(EINHEIT).map(([k, l]) => `<option value="${k}" ${(z.einheit || '%') === k ? 'selected' : ''}>${k === '%' ? '%' : esc((E.waehrung || '€') + ' ' + l)}</option>`).join('')}</select></span>
      <button type="button" class="btn sm" data-gweg="${z.id}" title="${T('Entfernen', 'إزالة', 'Remove')}">${icon('loeschen')}</button></div><div class="gzbed">${bed}</div></div>`;
  }
  function schichtenHTML() {
    const ks = D.L('dpKalender'), gew = new Set(E.vorlagen || []);
    const alle = ks.reduce((a, k) => a + D.vorlagenVon(k.id).length, 0);
    return `<details class="gschichten" ${UI.gOffen ? 'open' : ''}><summary><b>${T('Schichten', 'الشفتات', 'Shifts')}</b><span class="muted"> (${gew.size}/${alle})</span></summary>
      ${ks.map(k => { const vs = D.vorlagenVon(k.id); if (!vs.length) return ''; const an = vs.filter(v => gew.has(v.id)).length;
        return `<div class="gkal"><label class="gkalkopf" data-no-schalter><input type="checkbox" data-gkal="${k.id}" ${an === vs.length ? 'checked' : ''}><b>${esc(D.kalName(k))}</b></label>
          <div class="gvl" data-no-schalter>${vs.map(v => `<label class="gvz ${gew.has(v.id) ? '' : 'aus'}"><span class="dpv mini" style="--c:${esc(v.farbe)}"><b>${esc(v.kuerzel)}</b></span><span class="grow">${esc(v.name)}</span><input type="checkbox" data-gvl="${v.id}" ${gew.has(v.id) ? 'checked' : ''}></label>`).join('')}</div></div>`; }).join('')}</details>`;
  }
  function fensterHTML(neu) {
    const seg = (k, v, l) => `<button type="button" class="seg ${E[k] === v ? 'on' : ''}" data-gseg="${k}" data-v="${v}">${esc(l)}</button>`;
    const w = E.waehrung || '€', feld = (k, l, ph, extra) => `<label class="gfeld"><span>${esc(l)}</span><input type="number" step="0.01" min="0" data-gf="${k}" value="${esc2(E[k])}" placeholder="${esc(ph || '')}" ${extra || ''}></label>`;
    return `<div class="modal gmodal"><h3>${icon('buchung')}${neu ? T('Neues Gehalt', 'راتب جديد', 'New salary') : T('Gehalt bearbeiten', 'تعديل الراتب', 'Edit salary')}</h3><div class="gform">
      <div class="gblock"><label class="gfeld"><span>${T('Titel', 'العنوان', 'Title')}</span><input data-gf="titel" value="${esc2(E.titel)}"></label>
        <label class="gfeld"><span>${T('Gehört zu', 'لمين', 'Belongs to')}</span><select data-gf="personId"><option value="">—</option>${S.persons.map(p => `<option value="${p.id}" ${E.personId === p.id ? 'selected' : ''}>${esc(p.role + (p.firstName ? ' – ' + p.firstName : ''))}</option>`).join('')}</select></label>
        ${schichtenHTML()}</div>
      <div class="glbl">${T('Bezahlung', 'الدفع', 'Pay')}</div>
      <div class="gblock"><div class="segs gsegs">${seg('modus', 'stunde', T('Stündlich', 'بالساعة', 'Hourly'))}${seg('modus', 'monat', T('Monatlich', 'شهري', 'Monthly'))}${seg('modus', 'schicht', T('Pro Schicht', 'لكل شفت', 'Per shift'))}</div>
        ${E.modus === 'monat' ? feld('monat', T('Monatsgehalt', 'الراتب الشهري', 'Monthly salary') + ' (' + w + ')', '0,00') : ''}
        ${E.modus === 'schicht' ? feld('proSchicht', T('Betrag pro Schicht', 'المبلغ لكل شفت', 'Amount per shift') + ' (' + w + ')', '0,00') : ''}
        ${feld('lohn', (E.modus === 'stunde' ? T('Stundenlohn', 'الأجر بالساعة', 'Hourly wage') : T('Stundensatz für Zuschläge', 'سعر الساعة للزيادات', 'Hourly rate for bonuses')) + ' (' + w + '/h)', '0,00')}
        <div class="gzulagen">${(E.zulagen || []).map(zulageHTML).join('')}</div>
        <p class="small muted" style="margin:6px 2px">${T('Treffen mehrere Zulagen zu, wird automatisch der höchste Satz verwendet. Beispiel: Ein Feiertag fällt auf einen Sonntag.', 'إذا انطبقت أكتر من زيادة، بتنحسب الأعلى لحالها. مثلاً: عيد بيجي يوم أحد.', 'If several bonuses apply, the highest rate is used automatically. Example: a public holiday falls on a Sunday.')}</p>
        <div style="text-align:center"><button type="button" class="btn" data-gneu>${icon('plus')}${T('Zulage hinzufügen', 'زيادة جديدة', 'Add bonus')}</button></div></div>
      <div class="glbl">${T('Stundenansicht', 'شكل الساعات', 'Hours display')}</div>
      <div class="gblock"><label class="gradio"><input type="radio" name="ganz" data-gr="hm" ${E.anzeige === 'hm' ? 'checked' : ''}><span>${T('Stunden und Minuten', 'ساعات ودقايق', 'Hours and minutes')} <small class="muted">10h 30min</small></span></label>
        <label class="gradio"><input type="radio" name="ganz" data-gr="dez" ${E.anzeige !== 'hm' ? 'checked' : ''}><span>${T('Kommazahl', 'رقم عشري', 'Decimal')} <small class="muted">10,50h</small></span></label></div>
      <div class="glbl">${T('Dauer für „ganztägige“ Schichten', 'مدة الشفتات «طول النهار»', 'Duration of “all-day” shifts')}</div>
      <div class="gblock">${feld('ganztag', T('Ganztägig (Stunden)', 'طول النهار (ساعات)', 'All day (hours)'), '0', 'step="0.25"')}</div>
      <div class="glbl">${T('Feiertage und Währung', 'الأعياد والعملة', 'Holidays and currency')}</div>
      <div class="gblock"><div class="segs gsegs">${seg('land', 'BY', T('Bayern', 'بافاريا', 'Bavaria'))}${seg('land', '', T('Bundesweit', 'كل ألمانيا', 'Nationwide'))}</div>
        <label class="gfeld"><span>${T('Symbol', 'الرمز', 'Symbol')}</span><input data-gf="waehrung" value="${esc2(E.waehrung || '€')}" maxlength="4" style="width:90px"></label></div>
      </div><div class="acts">${neu ? '' : `<button class="btn dan" data-g="del">${icon('loeschen')}${T('Löschen', 'حذف', 'Delete')}</button>`}<span class="sp"></span>
      <button class="btn" data-g="cancel">${T('Abbrechen', 'إلغاء', 'Cancel')}</button><button class="btn pri" data-g="ok">${T('Speichern', 'حفظ', 'Save')}</button></div></div>`;
  }
  function oeffnen(id, kalId) {
    const alt = id && gehalt(id), neu = !alt;
    E = JSON.parse(JSON.stringify(alt || neuesGehalt(kalId || UI.dpKal)));
    if (typeof closeModal === 'function') closeModal();
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    const zeichnen = () => { const sc = bg.querySelector('.gform') ? bg.querySelector('.gform').scrollTop : 0; bg.innerHTML = fensterHTML(neu); const f = bg.querySelector('.gform'); if (f) f.scrollTop = sc; };
    zeichnen(); document.body.appendChild(bg);
    const zul = zid => (E.zulagen || []).find(z => z.id === zid);
    bg.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('gschichten')) UI.gOffen = e.target.open; }, true);
    bg.addEventListener('input', e => { const t = e.target;
      if (t.dataset.gf) { E[t.dataset.gf] = t.value; return; }
      if (t.dataset.gz && ['wert', 'von', 'bis', 'datum', 'grenze'].includes(t.dataset.gz)) { const z = zul(t.dataset.zid); if (z) z[t.dataset.gz] = t.value; } });
    bg.addEventListener('change', e => { const t = e.target;
      if (t.dataset.gf === 'personId') { E.personId = t.value; return; }
      if (t.dataset.gz === 'art') { const z = zul(t.dataset.zid); if (z) { z.art = t.value; if (z.art === 'wochentag' && !z.tage) z.tage = []; } zeichnen(); return; }
      if (t.dataset.gz === 'einheit') { const z = zul(t.dataset.zid); if (z) z.einheit = t.value; return; }
      if (t.dataset.gz === 'tag') { const z = zul(t.dataset.zid); if (!z) return; const s = new Set((z.tage || []).map(Number)); t.checked ? s.add(+t.value) : s.delete(+t.value); z.tage = [...s].sort(); return; }
      if (t.dataset.gz === 'vl') { const z = zul(t.dataset.zid); if (!z) return; const s = new Set(z.vorlagen || []); t.checked ? s.add(t.value) : s.delete(t.value); z.vorlagen = [...s]; return; }
      if (t.dataset.gvl) { const s = new Set(E.vorlagen || []); t.checked ? s.add(t.dataset.gvl) : s.delete(t.dataset.gvl); E.vorlagen = [...s]; UI.gOffen = true; zeichnen(); return; }
      if (t.dataset.gkal) { const s = new Set(E.vorlagen || []); D.vorlagenVon(t.dataset.gkal).forEach(v => t.checked ? s.add(v.id) : s.delete(v.id)); E.vorlagen = [...s]; UI.gOffen = true; zeichnen(); return; }
      if (t.dataset.gr) { E.anzeige = t.dataset.gr; } });
    bg.addEventListener('click', async e => {
      if (e.target === bg) return closeModal();
      const t = e.target.closest('[data-gseg],[data-gneu],[data-gweg],[data-g]'); if (!t) return; e.preventDefault();
      if (t.dataset.gseg) { E[t.dataset.gseg] = t.dataset.v; zeichnen(); return; }
      if (t.hasAttribute('data-gneu')) { (E.zulagen = E.zulagen || []).push({ id: uid(), art: 'uhrzeit', von: '22:00', bis: '06:00', wert: '', einheit: '%' }); zeichnen(); const z = bg.querySelectorAll('.gzul'); if (z.length) z[z.length - 1].scrollIntoView({ block: 'nearest' }); return; }
      if (t.dataset.gweg) { E.zulagen = (E.zulagen || []).filter(z => z.id !== t.dataset.gweg); zeichnen(); return; }
      if (t.dataset.g === 'cancel') return closeModal();
      if (t.dataset.g === 'del') { if (await ohFrage(T('Gehalt „' + (alt.titel || '') + '“ löschen?', 'حذف الراتب «' + (alt.titel || '') + '»؟', 'Delete salary “' + (alt.titel || '') + '”?'), { gefahr: true })) { S.dpGehalt = liste().filter(g => g.id !== alt.id); closeModal(); save(); render(); } return; }
      if (t.dataset.g === 'ok') {
        if (!String(E.titel || '').trim()) { const i = bg.querySelector('[data-gf=titel]'); if (i) { i.focus(); i.style.borderColor = 'var(--c-danger)'; } return; }
        ['lohn', 'monat', 'proSchicht', 'ganztag'].forEach(k => { E[k] = E[k] === '' || E[k] == null ? '' : zahl(E[k]); });
        (E.zulagen || []).forEach(z => { z.wert = z.wert === '' ? '' : zahl(z.wert); if (z.grenze !== undefined && z.grenze !== '') z.grenze = zahl(z.grenze); });
        E.titel = String(E.titel).trim(); E.upd = jetzt();
        if (alt) Object.assign(alt, E); else liste().push(E);
        closeModal(); save(); render();
      }
    });
  }
  ACT.addGehalt = d => oeffnen(null, d && d.id);
  ACT.editGehalt = d => oeffnen(d.id);

  /* ---------- Karte auf der Dienstplan-Seite ---------- */
  const heuteYM = () => today().slice(0, 7);
  function karteHTML() {
    const ym = UI.dpGMonat || heuteYM(), [von, bis] = monatsGrenzen(ym), [j, m] = ym.split('-').map(Number);
    const monatName = new Date(j, m - 1, 15).toLocaleDateString(window.OH_LANG === 'ar' ? 'ar' : window.OH_LANG === 'en' ? 'en-GB' : 'de-DE', { month: 'long', year: 'numeric' });
    const gs = liste().filter(g => !UI.person || UI.person === 'all' || !g.personId || g.personId === UI.person);
    const zeile = g => { const r = berechnen(g, von, bis), zul = Object.values(r.zul).filter(z => z.betrag > 0);
      return `<div class="gzeile"><div class="gzk"><b>${esc(g.titel || '')}</b><span class="small muted">${r.schichten} ${T('Schichten', 'شفتات', 'shifts')} · ${stunden(r.min, g)}</span>
          <button class="btn sm" data-act="editGehalt" data-id="${g.id}">${icon('bearbeiten')}${T('Bearbeiten', 'تعديل', 'Edit')}</button></div>
        <div class="gzw"><span>${g.modus === 'monat' ? T('Monatsgehalt', 'الراتب الشهري', 'Monthly salary') : g.modus === 'schicht' ? T('Pro Schicht', 'لكل شفت', 'Per shift') : T('Grundlohn', 'الأجر الأساسي', 'Base pay')}</span><b>${geld(r.grund, g)}</b></div>
        ${zul.map(z => `<div class="gzw"><span>+ ${esc(z.name)}${z.min ? ' · ' + stunden(z.min, g) : z.n ? ' · ' + z.n + '×' : ''}</span><b>${geld(z.betrag, g)}</b></div>`).join('')}
        <div class="gzw gsum"><span>${T('Gesamt (brutto)', 'المجموع (قبل الخصم)', 'Total (gross)')}</span><b>${geld(r.gesamt, g)}</b></div></div>`; };
    return `<div class="card gkarte"><div class="gkopf"><h3 style="margin:0">${icon('buchung')}${T('Gehalt', 'الراتب', 'Salary')}</h3><span class="sp"></span>
      <button class="btn sm" data-act="dpGMon" data-id="-1" title="${T('Voriger Monat', 'الشهر اللي قبل', 'Previous month')}">‹</button><b class="gmon">${esc(monatName)}</b><button class="btn sm" data-act="dpGMon" data-id="1" title="${T('Nächster Monat', 'الشهر الجاي', 'Next month')}">›</button></div>
      ${gs.map(zeile).join('') || `<div class="small muted" style="margin:6px 0">${T('Noch kein Gehalt. Lege eins an und wähle die Schichten, für die es gilt – Stundenlohn und Zuschläge trägst du nur einmal ein.', 'لسا ما في راتب. اعمل واحد واختار الشفتات اللي بيمشي عليها – الأجر والزيادات بتعبيهم مرة وحدة بس.', 'No salary yet. Add one and choose the shifts it applies to – you enter the wage and bonuses only once.')}</div>`}
      <div style="margin-top:10px"><button class="btn sm" data-act="addGehalt" data-id="${esc(UI.dpKal || '')}">${icon('plus')}${T('Gehalt hinzufügen', 'راتب جديد', 'Add salary')}</button></div></div>`;
  }
  ACT.dpGMon = d => { UI.dpGMonat = mshift(UI.dpGMonat || heuteYM(), +d.id); render(); };
  const altView = VIEWS.dienstplan;
  VIEWS.dienstplan = () => { try { if (darfAufraeumen()) aufraeumen(); } catch (e) {} const h = altView(); const i = h.indexOf('<div class="card">'); return i < 0 ? h + karteHTML() : h.slice(0, i) + karteHTML() + h.slice(i); };

  /* ---------- Kalender bearbeiten: Gehälter dieses Kalenders ---------- */
  const altKalBearb = ACT.dpKalBearb;
  ACT.dpKalBearb = d => { altKalBearb(d); const k = D.kal(d.id), m = document.querySelector('#modal #mform'); if (!k || !m) return;
    const gs = liste().filter(g => g.kalId === k.id || gehaelterFuerKalender(k.id).includes(g));
    const box = document.createElement('div'); box.className = 'full gkalbox';
    box.innerHTML = `<label>${T('Gehalt', 'الراتب', 'Salary')}</label>${gs.map(g => `<div class="gkalzeile"><span class="grow"><b>${esc(g.titel)}</b> <span class="small muted">${g.modus === 'monat' ? geld(zahl(g.monat), g) + '/' + T('Monat', 'شهر', 'month') : g.modus === 'schicht' ? geld(zahl(g.proSchicht), g) + '/' + T('Schicht', 'شفت', 'shift') : geld(zahl(g.lohn), g) + '/h'} · ${(g.vorlagen || []).length} ${T('Schichten', 'شفتات', 'shifts')}</span></span>
      <button type="button" class="btn sm" data-act="editGehalt" data-id="${g.id}">${icon('bearbeiten')}</button></div>`).join('')}
      <button type="button" class="btn sm" data-act="addGehalt" data-id="${k.id}">${icon('plus')}${T('Gehalt hinzufügen', 'راتب جديد', 'Add salary')}</button>`;
    m.appendChild(box); };

  /* ---------- Finanzen: erwartete Einnahme ---------- */
  if (typeof contractVirtual === 'function') {
    const altCV = contractVirtual;
    window.contractVirtual = function (from, to) {
      const out = altCV.apply(this, arguments);
      try {
        if (!from || !to || from > to || !liste().length) return out;
        let ym = from.slice(0, 7), n = 0;
        for (; ym <= to.slice(0, 7) && n++ < 60; ym = mshift(ym, 1)) {
          const [v, b] = monatsGrenzen(ym); if (b < from || b > to) continue;
          for (const g of liste()) {
            if (S.bookings.some(x => x.gehaltId === g.id && (x.date || '').slice(0, 7) === ym)) continue;
            const r = berechnen(g, v, b); if (!(r.gesamt > 0)) continue;
            out.push({ id: 'g_' + g.id + '_' + ym, date: b, type: 'ein', amount: Math.round(r.gesamt * 100) / 100, category: 'Gehalt', personId: g.personId || '', counterparty: g.titel, text: g.titel + ' (' + T('Dienstplan', 'الدوام', 'Shift plan') + ')', source: 'gehalt', gehaltId: g.id, virtual: true });
          }
        }
      } catch (e) { console.warn('Gehalt', e); }
      return out;
    };
  }

  /* ---------- Statistik ---------- */
  if (VIEWS.stats) {
    const altStats = VIEWS.stats;
    VIEWS.stats = function () { const h = altStats.apply(this, arguments); if (!liste().length) return h;
      const monate = []; for (let i = 5; i >= 0; i--) monate.push(mshift(heuteYM(), -i));
      const karten = liste().filter(g => !UI.person || UI.person === 'all' || !g.personId || g.personId === UI.person).map(g => {
        const bars = monate.map(ym => { const [v, b] = monatsGrenzen(ym); return { l: ym.slice(5) + '/' + ym.slice(2, 4), v: Math.round(berechnen(g, v, b).gesamt), c: 'var(--c-in)' }; });
        const summe = bars.reduce((a, b) => a + b.v, 0);
        return `<div class="card"><h3>${icon('buchung')}${esc(g.titel)} · ${T('letzte 6 Monate', 'آخر 6 شهور', 'last 6 months')}</h3>${svgBars(bars)}<div class="small muted">${T('Summe', 'المجموع', 'Total')}: <b>${geld(summe, g)}</b> · ${T('Durchschnitt', 'المعدل', 'Average')}: <b>${geld(summe / 6, g)}</b></div></div>`; });
      return h + `<div class="grid g2" style="margin-top:16px">${karten.join('')}</div>`; };
  }

  // Einmalig (Leon 18.12.2026): Lohnfelder der Vorlagen verwerfen, Standard-Erinnerung (60) folgt jetzt dem Kalender
  function aufraeumen() { const c = S.settings.dienstplan || (S.settings.dienstplan = {}); if (c.gehaltV1) return;
    for (const v of L('dpVorlagen')) { ['lohn', 'zNacht', 'zSonntag', 'zFeiertag', 'zFest'].forEach(f => delete v[f]); if (Number(v.erinnerung) === 60 || (v.art !== 'schicht' && v.erinnerung === '')) v.erinnerung = v.art === 'schicht' ? '' : 0; }
    c.gehaltV1 = true; }
  const darfAufraeumen = () => window.OH_READY && !(typeof MOBIL !== 'undefined' && MOBIL) && typeof MODE !== 'undefined';
  const warte = setInterval(() => { if (!window.OH_READY) return; clearInterval(warte); try { if (darfAufraeumen()) { aufraeumen(); save(); } } catch (e) { console.warn('Gehalt', e); } }, 800);

  window.ohGehalt = { berechnen, fuerKalender, oeffnen, stunden, geld, zulageName };

  const css = document.createElement('style'); css.id = 'gehaltCss';
  css.textContent = `.gmodal{width:min(640px,96vw)}.gform{max-height:calc(100dvh - 190px);overflow-y:auto;padding:2px 4px 6px}
.gblock{border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:6px 0 4px;display:flex;flex-direction:column;gap:10px}
.glbl{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:14px 4px 2px}
.gfeld{display:flex;align-items:center;justify-content:space-between;gap:12px}.gfeld>span{flex:1}.gfeld input,.gfeld select{width:auto;min-width:140px;max-width:60%;text-align:end}
.gsegs{align-self:center}.gzul{border-top:1px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:6px}
.gzkopf{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.gzkopf>select{flex:1;min-width:130px}.gwert{display:flex;gap:6px;align-items:center}.gwert input{width:90px;text-align:end}
.gzbed{padding-inline-start:4px}.gtage{display:flex;flex-wrap:wrap;gap:6px}.gtag{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border:1px solid var(--line);border-radius:999px;font-size:12.5px;cursor:pointer}
.gtag{position:relative;user-select:none}.gtag input{position:absolute;opacity:0;pointer-events:none;margin:0}.gtag:has(input:checked){background:color-mix(in srgb,var(--accent) 24%,transparent);border-color:var(--accent);font-weight:700}.gtag:has(input:focus-visible){outline:2px solid var(--focus)}.gzeit{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
.gschichten summary{cursor:pointer;padding:4px 0}.gkal{margin:8px 0 4px}.gkalkopf{display:flex;gap:8px;align-items:center;margin:6px 0}
.gvl{border:1px solid var(--line);border-radius:14px;overflow:hidden}.gvz{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--line);cursor:pointer}.gvz:last-child{border-bottom:0}.gvz .grow{flex:1}.gvz.aus{opacity:.5}
.gradio{display:flex;align-items:center;gap:10px;cursor:pointer}
.gkarte .gkopf{display:flex;align-items:center;gap:8px;margin-bottom:8px}.gkarte .gkopf .sp{flex:1}.gmon{min-width:130px;text-align:center}
.gzeile{border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:8px 0}.gzk{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:4px}.gzk .small{flex:1}
.gzw{display:flex;justify-content:space-between;gap:12px;padding:3px 0;font-size:13.5px}.gzw.gsum{border-top:1px solid var(--line);margin-top:4px;padding-top:6px;font-size:14.5px}
.gkalbox{display:flex;flex-direction:column;gap:6px}.gkalzeile{display:flex;align-items:center;gap:8px;padding:6px 10px;border:1px solid var(--line);border-radius:12px}.gkalbox>.btn{align-self:flex-start}`;
  document.head.appendChild(css);
})();
