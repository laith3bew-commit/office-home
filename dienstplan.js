/* Home Office – Dienstplan (Schichtkalender) als Ebene im Kalender (Version 2.23, Stufe 1)
   Entscheidungen: schichtkalender/ENTSCHEIDUNGEN_INTEGRATION.md (Leon, 15.12.2026).
   Daten (oberste Ebene von S, damit die Synchronisation je Eintrag zusammenführt):
     S.dpKalender  [{id, personId, name, farbe, gCalId, gTeilen:[E-Mail]}]   – je Person einer (+ freie Zusatzkalender)
     S.dpVorlagen  [{id, kalId, name, kuerzel, farbe, icon, art:schicht|frei|abwesend, beginn, ende, pause, ort, erinnerung, notiz, pos}]
     S.dpSchichten [{id, kalId, datum, vorlageId, titel, beginn, ende, pause, notiz, gId, gUpdated, gDirty}]
     S.dpGDel      [{id, cal, gid}]  – in Home Office gelöschte Schichten, die noch aus Google entfernt werden müssen
     S.settings.dienstplan = {nacht: 'aufteilen'|'start'}
   Automatisch angelegte Kalender und Vorlagen haben feste IDs (dpk_<Person>, dpv_<Kalender>_<Art>), damit PC und Handy
   nie doppelt anlegen. Google: je Kalender ein eigener Google-Kalender „Dienstplan – <Name>“ im Konto des PCs,
   geteilt mit dem Google-Konto des Familienmitglieds (Recht: Änderungen vornehmen); Abgleich in beide Richtungen. */
(() => {
  if (typeof S === 'undefined' || typeof VIEWS === 'undefined') return;
  const T = (de, ar, en) => window.ohTx ? window.ohTx(de, ar, en) : de;
  const OH = window.officeHome || {};
  const L = k => S[k] || (S[k] = []);
  const cfg = () => S.settings.dienstplan || (S.settings.dienstplan = { nacht: 'aufteilen' });
  const jetzt = () => new Date().toISOString();

  /* ---------- Anzeige-Einstellungen dieses Geräts ---------- */
  const LS = 'oh-dp';
  const ui = () => { try { return Object.assign({ an: true, kal: null }, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { return { an: true, kal: null }; } };
  const uiSetzen = o => localStorage.setItem(LS, JSON.stringify(Object.assign(ui(), o)));
  const DP = { mal: null, gBusy: false, gMsg: '', wahl: new Set(), ablage: null }; // wahl/ablage = Vorlagen kopieren/ausschneiden und einfügen; mal = {kalId, vorlageId} während „Schichten eintragen“

  /* ---------- Startvorlagen ---------- */
  const START = [
    ['frueh', 'F', T('Früh', 'صبح', 'Early'), '#E9B949', 'schicht', '06:00', '14:00', 30],
    ['spaet', 'S', T('Spät', 'مسا', 'Late'), '#6E9BF2', 'schicht', '14:00', '22:00', 30],
    ['nacht', 'N', T('Nacht', 'ليل', 'Night'), '#9B7FE0', 'schicht', '22:00', '06:00', 30],
    ['frei', '–', T('Frei', 'عطلة', 'Off'), '#5FB07E', 'frei', '', '', 0],
    ['urlaub', 'U', T('Urlaub', 'إجازة', 'Holiday'), '#3DBFB2', 'abwesend', '', '', 0],
    ['krank', 'K', T('Krank', 'مرض', 'Sick'), '#E07A72', 'abwesend', '', '', 0],
    ['schulung', 'Sch', T('Schulung', 'دورة', 'Training'), '#E58FC0', 'abwesend', '08:00', '16:00', 30]
  ];
  const ART_L = { schicht: T('Schicht', 'شفت', 'Shift'), frei: T('Frei', 'عطلة', 'Day off'), abwesend: T('Abwesenheit', 'غياب', 'Absence') };
  const ICON_WAHL = ['kalender', 'fristen', 'erledigt', 'achtung', 'info', 'personen', 'buchung', 'dokumente', 'brief', 'konten', 'handy', 'alle', 'hell', 'dunkel'];

  /* ---------- Zugriff ---------- */
  const kal = id => L('dpKalender').find(k => k.id === id);
  const vorlage = id => L('dpVorlagen').find(v => v.id === id);
  const vorlagenVon = kalId => L('dpVorlagen').filter(v => v.kalId === kalId).sort((a, b) => (a.pos || 0) - (b.pos || 0));
  const kalName = k => !k ? '' : k.name || (getPerson(k.personId) ? getPerson(k.personId).role : T('Ich', 'أنا', 'Me'));
  const kalFarbe = k => k.farbe || (getPerson(k.personId) || {}).color || '#A9B8CA';
  const schichtName = s => { const v = vorlage(s.vorlageId); return v ? v.name : (s.titel || '?'); };
  const schichtKurz = s => { const v = vorlage(s.vorlageId); return v ? v.kuerzel : (s.titel || '?').slice(0, 2); };
  const schichtFarbe = s => { const v = vorlage(s.vorlageId); return v ? v.farbe : kalFarbe(kal(s.kalId) || {}); };
  const zeiten = s => s.beginn ? s.beginn + '–' + (s.ende || '') : '';
  const textFarbe = hex => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); if (!m) return '#10192a'; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? '#10192a' : '#ffffff'; };

  function vorlagenAnlegen(k) {
    START.forEach(([key, kz, name, farbe, art, b, e, p], i) => {
      const id = 'dpv_' + k.id + '_' + key; if (vorlage(id)) return;
      L('dpVorlagen').push({ id, kalId: k.id, name, kuerzel: kz, farbe, icon: 'kalender', art, beginn: b, ende: e, pause: p, ort: '', erinnerung: '', notiz: '', pos: i });
    });
  }
  // Kalender je Person (+ „Ich“, falls es kein eigenes Profil gibt) – feste IDs, damit PC und Handy dasselbe anlegen
  // Kalender „Ich“ (dpk_ich, angelegt bevor es ein eigenes Profil gab) mit dem Kalender des eigenen Profils zusammenführen.
  // Sonst gibt es zwei Kalender „Ich“ – auch in Google („Dienstplan – Ich“ doppelt). Schichten gehen nicht verloren,
  // doppelte (gleicher Tag, gleiche Vorlage, gleiche Zeit) fallen weg; der überzählige Google-Kalender wird gelöscht.
  function ichZusammen() {
    const ich = S.persons.find(p => p.self), alt = kal('dpk_ich'); if (!ich || !alt) return false;
    const zielId = 'dpk_' + ich.id; let ziel = kal(zielId);
    if (!ziel) { ziel = { id: zielId, personId: ich.id, name: '', farbe: '', gCalId: '', gTeilen: [] }; L('dpKalender').push(ziel); vorlagenAnlegen(ziel); }
    const vMap = {};
    for (const v of L('dpVorlagen').filter(v => v.kalId === 'dpk_ich')) {
      const neuId = v.id.startsWith('dpv_dpk_ich_') ? 'dpv_' + zielId + '_' + v.id.slice(12) : '';
      if (neuId && vorlage(neuId)) vMap[v.id] = neuId; else { v.kalId = zielId; vMap[v.id] = v.id; }
    }
    S.dpVorlagen = L('dpVorlagen').filter(v => v.kalId !== 'dpk_ich');
    const gUebernehmen = !!alt.gCalId && !ziel.gCalId;
    if (gUebernehmen) { ziel.gCalId = alt.gCalId; ziel.gTeilen = alt.gTeilen || []; ziel.gFehler = ''; }
    else if (alt.gCalId && alt.gCalId !== ziel.gCalId) L('dpGKalDel').push(alt.gCalId);
    for (const s of L('dpSchichten')) if (s.kalId === zielId && !s.gId && ziel.gCalId) s.gDirty = true;
    const schl = s => s.datum + '|' + (s.vorlageId || s.titel || '') + '|' + (s.beginn || '');
    const belegt = new Set(L('dpSchichten').filter(s => s.kalId === zielId).map(schl));
    S.dpSchichten = L('dpSchichten').filter(s => {
      if (s.kalId !== 'dpk_ich') return true;
      s.vorlageId = vMap[s.vorlageId] || s.vorlageId;
      if (belegt.has(schl(s))) { if (gUebernehmen && s.gId) L('dpGDel').push({ id: uid(), cal: ziel.gCalId, gid: s.gId }); return false; }
      belegt.add(schl(s)); s.kalId = zielId; s.upd = jetzt();
      if (!gUebernehmen) { s.gId = ''; s.gUpdated = ''; s.gDirty = !!ziel.gCalId; }
      return true;
    });
    if (!ziel.farbe && alt.farbe) ziel.farbe = alt.farbe;
    if (!ziel.name && alt.name) ziel.name = alt.name;
    S.dpKalender = L('dpKalender').filter(k => k.id !== 'dpk_ich');
    const u = ui(); if (u.kal) uiSetzen({ kal: [...new Set(u.kal.map(id => id === 'dpk_ich' ? zielId : id))] });
    return true;
  }
  function sicherstellen() {
    if (window.OH_GERAET) return false; // Handy mit Profil: Kalender und Vorlagen kommen nur vom Computer
    let neu = MODE === 'live' && !(window.officeHome && window.officeHome.mobil) && ichZusammen();
    const ich = S.persons.find(p => p.self);
    const soll = [...(ich ? [] : [{ id: 'dpk_ich', personId: '' }]), ...S.persons.map(p => ({ id: 'dpk_' + p.id, personId: p.id }))];
    const weg = new Set(L('dpKalWeg').map(x => x.id));
    for (const x of soll) if (!kal(x.id) && !weg.has(x.id)) { const k = { id: x.id, personId: x.personId, name: '', farbe: '', gCalId: '', gTeilen: [] }; L('dpKalender').push(k); vorlagenAnlegen(k); neu = true; }
    for (const k of L('dpKalender')) if (!vorlagenVon(k.id).length && !k.leer) { vorlagenAnlegen(k); neu = true; }
    if (MODE === 'demo' && !L('dpSchichten').length) { demoSchichten(); neu = true; }
    if (neu) save();
    return neu;
  }
  const eigenerKal = () => { const ich = S.persons.find(p => p.self); return kal(ich ? 'dpk_' + ich.id : 'dpk_ich') || L('dpKalender')[0]; };
  const sichtbar = () => { const u = ui(); const ids = (u.kal || []).filter(id => kal(id)); if (ids.length) return ids; const k = eigenerKal(); return k ? [k.id] : []; };
  // Für dienstplan-pdf.js (Export): Zugriff auf Kalender, Vorlagen und Anzeige
  window.ohDP = { L, kal, vorlage, vorlagenVon, kalName, kalFarbe, schichtName, schichtKurz, sichtbar, eigenerKal, cfg, sicherstellen };
  const schichtenAm = (datum, ids) => L('dpSchichten').filter(s => s.datum === datum && ids.includes(s.kalId))
    .sort((a, b) => ids.indexOf(a.kalId) - ids.indexOf(b.kalId) || (a.beginn || '99').localeCompare(b.beginn || '99'));

  /* ---------- Ändern ---------- */
  function geaendert() { save(); if (typeof calAfterChange === 'function') calAfterChange(); }
  function schichtNeu(kalId, datum, v, extra) {
    const s = Object.assign({ id: uid(), kalId, datum, vorlageId: v ? v.id : '', titel: '', beginn: v ? v.beginn : '', ende: v ? v.ende : '', pause: v ? v.pause : 0, notiz: '', gId: '', gUpdated: '', gDirty: true, upd: jetzt() }, extra || {});
    L('dpSchichten').push(s); return s;
  }
  function schichtWeg(s) {
    const k = kal(s.kalId);
    if (s.gId && k && k.gCalId) L('dpGDel').push({ id: uid(), cal: k.gCalId, gid: s.gId });
    S.dpSchichten = L('dpSchichten').filter(x => x.id !== s.id);
  }

  /* ---------- Kalender-Ebene: Balken ---------- */
  function balken(datum, klein) {
    if (!ui().an) return '';
    const ids = sichtbar(), mehr = ids.length > 1;
    return schichtenAm(datum, ids).map(s => { const f = schichtFarbe(s), k = kal(s.kalId);
      return `<div class="dpbar${klein ? ' klein' : ''}" style="--c:${esc(f)};--t:${textFarbe(f)}" data-act="dpTag" data-id="${datum}" data-stop="1" title="${esc(kalName(k) + ': ' + schichtName(s) + (zeiten(s) ? ' ' + zeiten(s) : '') + (s.notiz ? '\n' + s.notiz : ''))}">${mehr ? `<span class="dpdot" style="background:${esc(kalFarbe(k))}"></span>` : ''}<b>${esc(schichtKurz(s))}</b><span>${esc(schichtName(s))}${zeiten(s) && !klein ? ' · ' + esc(zeiten(s).replace(/:00/g, '')) : ''}</span></div>`; }).join('');
  }
  const altMonat = window.calMonatHTML, altWoche = window.calWocheHTML, altKopf = window.calHeadHTML;
  window.calMonatHTML = function () {
    const h = altMonat.apply(this, arguments); if (!ui().an) return h;
    return h.replace(/(<div class="day[^"]*") data-act="calNew" data-id="(\d{4}-\d\d-\d\d)"><div class="n">(\d+)<\/div>/g,
      (m, a, d, n) => `${a}${DP.mal ? ' data-act="dpMal"' : ' data-act="calNew"'} data-id="${d}"><div class="n">${n}</div>${balken(d, MOBIL)}`);
  };
  window.calWocheHTML = function () {
    const h = altWoche.apply(this, arguments); if (!ui().an) return h;
    return h.replace(/<div class="wh" data-act="calNew" data-id="(\d{4}-\d\d-\d\d)">([\s\S]*?)<\/div>(\s*)<div class="wall">/g,
      (m, d, inner, ws) => `<div class="wh" data-act="${DP.mal ? 'dpMal' : 'calNew'}" data-id="${d}">${inner}</div>${ws}<div class="wall">${balken(d, true)}`);
  };
  window.calHeadHTML = function () {
    let h = altKopf.apply(this, arguments);
    if (sicherstellen()) {} // legt beim ersten Öffnen Kalender und Vorlagen an
    const u = ui(), ids = sichtbar();
    const chips = u.an ? L('dpKalender').map(k => `<button class="pill ${ids.includes(k.id) ? 'on' : ''}" data-act="dpKal" data-id="${k.id}"><span class="dot" style="background:${esc(kalFarbe(k))}"></span>${esc(kalName(k))}</button>`).join('') : '';
    h += `<div class="dpleiste"><button class="btn sm${u.an ? ' on' : ''}" data-act="dpAn">${icon('kalender')}${u.an ? T('Dienstplan an', 'الدوام ظاهر', 'Shift plan on') : T('Dienstplan aus', 'الدوام مخفي', 'Shift plan off')}</button>
      ${u.an ? `<span class="dpchips">${chips}</span><span style="flex:1"></span>
      <button class="btn sm${DP.mal ? ' on' : ''}" data-act="dpMalStart">${icon('plus')}${T('Schichten eintragen', 'إدخال شفتات', 'Enter shifts')}</button>
      <button class="btn sm" data-act="dpPdf">${icon('pdf')}${T('PDF / Stundennachweis', 'PDF / كشف الساعات', 'PDF / timesheet')}</button>
      <a class="btn sm" href="#/dienstplan">${icon('einstellungen')}${T('Vorlagen & Google', 'القوالب وغوغل', 'Templates & Google')}</a>` : ''}</div>`;
    if (DP.mal && u.an) h += malLeisteHTML();
    return h;
  };
  function malLeisteHTML() {
    const k = kal(DP.mal.kalId) || eigenerKal(); if (!k) return '';
    const vs = vorlagenVon(k.id);
    return `<div class="dpmal"><div class="dpmalkopf"><b>${T('Vorlage wählen, dann Tage antippen', 'اختار قالب، وبعدين كبس عالأيام', 'Pick a template, then tap days')}</b>
      <select data-dpmalkal>${L('dpKalender').map(x => `<option value="${x.id}" ${x.id === k.id ? 'selected' : ''}>${esc(kalName(x))}</option>`).join('')}</select>
      <span style="flex:1"></span><button class="btn sm pri" data-act="dpMalEnde">${icon('erledigt')}${T('Fertig', 'خلصت', 'Done')}</button></div>
      <div class="dpwahl">${vs.map(v => `<button class="dpv${DP.mal.vorlageId === v.id ? ' on' : ''}" style="--c:${esc(v.farbe)};--t:${textFarbe(v.farbe)}" data-act="dpMalVorlage" data-id="${v.id}" title="${esc(v.name + (v.beginn ? ' ' + v.beginn + '–' + v.ende : ''))}"><b>${esc(v.kuerzel)}</b><span>${esc(v.name)}</span></button>`).join('')}
      <button class="dpv radier${DP.mal.vorlageId === '' ? ' on' : ''}" data-act="dpMalVorlage" data-id="" title="${T('Schichten an einem Tag entfernen', 'مسح شفتات اليوم', 'Remove shifts of a day')}">${icon('loeschen')}<span>${T('Entfernen', 'مسح', 'Remove')}</span></button></div></div>`;
  }

  /* ---------- Aktionen im Kalender ---------- */
  ACT.dpAn = () => { uiSetzen({ an: !ui().an }); if (!ui().an) DP.mal = null; render(); };
  ACT.dpKal = d => { let ids = sichtbar(); ids = ids.includes(d.id) ? ids.filter(x => x !== d.id) : [...ids, d.id]; uiSetzen({ kal: ids.length ? ids : null }); render(); };
  ACT.dpMalStart = () => {
    if (DP.mal) { DP.mal = null; return render(); }
    const k = kal(sichtbar()[0]) || eigenerKal(); const v = k && vorlagenVon(k.id)[0];
    DP.mal = { kalId: k ? k.id : '', vorlageId: v ? v.id : '' }; if (UI.calView === 'liste') UI.calView = 'monat'; render();
  };
  ACT.dpMalEnde = () => { DP.mal = null; render(); };
  ACT.dpMalVorlage = d => { if (DP.mal) { DP.mal.vorlageId = d.id; render(); } };
  ACT.dpMal = (d, el, e) => {
    if (e) e.stopPropagation(); if (!DP.mal) return;
    const kId = DP.mal.kalId, vorh = L('dpSchichten').filter(s => s.kalId === kId && s.datum === d.id);
    if (!DP.mal.vorlageId) vorh.forEach(schichtWeg);
    else { const gleich = vorh.find(s => s.vorlageId === DP.mal.vorlageId); if (gleich) schichtWeg(gleich); else schichtNeu(kId, d.id, vorlage(DP.mal.vorlageId)); }
    if (!sichtbar().includes(kId)) uiSetzen({ kal: [...sichtbar(), kId] });
    geaendert(); render();
  };
  ACT.dpTag = (d, el, e) => { if (e) e.stopPropagation(); if (DP.mal) return ACT.dpMal(d, el, e); tagOeffnen(d.id); };
  document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('[data-dpmalkal]'); if (!s || !DP.mal) return;
    DP.mal.kalId = s.value; const v = vorlagenVon(s.value)[0]; DP.mal.vorlageId = v ? v.id : ''; if (!sichtbar().includes(s.value)) uiSetzen({ kal: [...sichtbar(), s.value] }); render(); });

  /* ---------- Tag → Vorlage (Fenster) ---------- */
  function tagOeffnen(datum) {
    closeModal();
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    const zeichnen = () => {
      const ids = sichtbar();
      bg.innerHTML = `<div class="modal dpmodal"><h3>${icon('kalender')}${T('Dienstplan', 'الدوام', 'Shift plan')} · ${esc(WT[wdIdx(datum)])} ${esc(fmtDate(datum))}</h3>
        ${ids.map(id => { const k = kal(id), ss = schichtenAm(datum, [id]);
          return `<div class="dptagk"><div class="dptagkopf"><span class="dot" style="background:${esc(kalFarbe(k))}"></span><b>${esc(kalName(k))}</b></div>
            ${ss.map(s => `<div class="dptagzeile"><span class="dpbar" style="--c:${esc(schichtFarbe(s))};--t:${textFarbe(schichtFarbe(s))}"><b>${esc(schichtKurz(s))}</b><span>${esc(schichtName(s))}</span></span>
              <span class="small muted grow">${esc(zeiten(s))}${s.pause ? ' · ' + T('Pause', 'استراحة', 'Break') + ' ' + s.pause + ' min' : ''}${s.notiz ? ' · ' + esc(s.notiz) : ''}</span>
              <button class="btn sm" data-dp="bearb" data-id="${s.id}" title="${T('Bearbeiten', 'تعديل', 'Edit')}">${icon('bearbeiten')}</button><button class="btn sm dan" data-dp="weg" data-id="${s.id}" title="${T('Entfernen', 'مسح', 'Remove')}">${icon('loeschen')}</button></div>`).join('')
              || `<div class="small muted" style="margin:4px 0 6px">${T('Keine Schicht', 'ما في شفت', 'No shift')}</div>`}
            <div class="dpwahl">${vorlagenVon(id).map(v => `<button class="dpv" style="--c:${esc(v.farbe)};--t:${textFarbe(v.farbe)}" data-dp="neu" data-k="${id}" data-id="${v.id}"><b>${esc(v.kuerzel)}</b><span>${esc(v.name)}</span></button>`).join('')}</div></div>`; }).join('')}
        <div class="acts"><a class="btn" href="#/dienstplan" data-dp="zu">${icon('einstellungen')}${T('Vorlagen', 'القوالب', 'Templates')}</a><span class="sp"></span><button class="btn pri" data-dp="zu">${T('Schließen', 'سكّر', 'Close')}</button></div></div>`;
    };
    zeichnen(); document.body.appendChild(bg);
    bg.addEventListener('click', e => {
      if (e.target === bg) return closeModal();
      const b = e.target.closest('[data-dp]'); if (!b) return;
      if (b.dataset.dp === 'zu') { closeModal(); render(); return; }
      e.preventDefault();
      if (b.dataset.dp === 'neu') { schichtNeu(b.dataset.k, datum, vorlage(b.dataset.id)); geaendert(); zeichnen(); }
      if (b.dataset.dp === 'weg') { const s = L('dpSchichten').find(x => x.id === b.dataset.id); if (s) { schichtWeg(s); geaendert(); zeichnen(); } }
      if (b.dataset.dp === 'bearb') schichtBearbeiten(L('dpSchichten').find(x => x.id === b.dataset.id), () => { render(); tagOeffnen(datum); });
    });
  }
  function schichtBearbeiten(s, danach) {
    if (!s) return;
    const vs = vorlagenVon(s.kalId);
    openForm({ title: T('Schicht bearbeiten', 'تعديل الشفت', 'Edit shift'), data: Object.assign({}, s),
      fields: [{ k: 'vorlageId', l: T('Vorlage', 'القالب', 'Template'), t: 'select', o: [{ v: '', l: '— ' + T('eigene', 'خاص', 'custom') + ' —' }, ...vs.map(v => ({ v: v.id, l: v.kuerzel + ' · ' + v.name }))] },
        { k: 'titel', l: T('Titel (nur ohne Vorlage)', 'العنوان (بس بلا قالب)', 'Title (only without template)') }, { k: 'datum', l: T('Datum', 'التاريخ', 'Date'), t: 'date', req: 1 },
        { k: 'beginn', l: T('Beginn', 'البداية', 'Start'), t: 'time' }, { k: 'ende', l: T('Ende', 'النهاية', 'End'), t: 'time' },
        { k: 'pause', l: T('Pause (Minuten)', 'الاستراحة (دقايق)', 'Break (minutes)'), t: 'number' }, { k: 'notiz', l: T('Notiz', 'ملاحظة', 'Note'), t: 'textarea', full: 1, rows: 2 }],
      onSave: v => { Object.assign(s, v, { pause: Number(v.pause) || 0, gDirty: true, upd: jetzt() }); geaendert(); setTimeout(danach, 0); },
      onDelete: () => { schichtWeg(s); geaendert(); setTimeout(danach, 0); } });
  }

  /* ---------- Seite „Dienstplan“: Kalender, Vorlagen, Google ---------- */
  if (!UI.dpKal) UI.dpKal = '';
  VIEWS.dienstplan = () => {
    sicherstellen();
    const ks = L('dpKalender'), akt = kal(UI.dpKal) || eigenerKal() || ks[0]; if (akt) UI.dpKal = akt.id;
    const gOk = DESKTOP && typeof gConnected === 'function' && gConnected(), gNeu = gOk && GS.status && !GS.status.dienst;
    const zeile = k => { const n = L('dpSchichten').filter(s => s.kalId === k.id).length;
      return `<tr class="${k.id === UI.dpKal ? 'dpakt' : ''}"><td><span class="dot" style="background:${esc(kalFarbe(k))};width:12px;height:12px"></span> <b>${esc(kalName(k))}</b>${!k.zusatz ? '' : `<span class="small muted"> · ${T('Zusatzkalender', 'كاليندر إضافي', 'Extra calendar')}</span>`}</td>
        <td class="small">${n} ${T('Schichten', 'شفتات', 'shifts')}</td>
        ${DESKTOP ? `<td class="small">${k.gCalId ? `<span class="badge green">${T('Google verbunden', 'مربوط بغوغل', 'Linked to Google')}</span>${(k.gTeilen || []).length ? ' · ' + esc(k.gTeilen.join(', ')) : ''}` : `<span class="muted">${T('nur Home Office', 'بس Home Office', 'Home Office only')}</span>`}${k.gFehler ? ` <span class="badge red">${esc(k.gFehler)}</span>` : ''}</td>` : ''}
        <td class="act"><button class="btn sm" data-act="dpKalWahl" data-id="${k.id}">${T('Vorlagen', 'القوالب', 'Templates')}</button>
          <button class="btn sm" data-act="dpKalBearb" data-id="${k.id}" title="${T('Bearbeiten', 'تعديل', 'Edit')}">${icon('bearbeiten')}</button>
          <button class="btn sm" data-act="dpKalWeg" data-id="${k.id}" title="${T('Löschen', 'حذف', 'Delete')}">${icon('loeschen')}</button>
          ${DESKTOP && gOk && !gNeu ? (k.gCalId ? `<button class="btn sm" data-act="dpGTeilen" data-id="${k.id}">${icon('personen')}${T('Teilen', 'مشاركة', 'Share')}</button><button class="btn sm" data-act="dpGQr" data-id="${k.id}">${icon('qr')}QR</button>`
            : `<button class="btn sm" data-act="dpGAnlegen" data-id="${k.id}">${icon('plus')}${T('Google-Kalender anlegen', 'إنشاء كاليندر غوغل', 'Create Google calendar')}</button>`) : ''}</td></tr>`; };
    const darf = !document.documentElement.classList.contains('mob-nurlesen');
    const vz = v => `<tr>${darf ? `<td style="width:28px"><input type="checkbox" data-act="dpVWahl" data-id="${v.id}"${DP.wahl.has(v.id) ? ' checked' : ''} title="${T('Auswählen', 'اختيار', 'Select')}"></td>` : ''}<td><span class="dpv mini" style="--c:${esc(v.farbe)};--t:${textFarbe(v.farbe)}"><b>${esc(v.kuerzel)}</b></span> <b>${esc(v.name)}</b></td><td class="small">${esc(ART_L[v.art] || '')}</td>
      <td class="small">${v.beginn ? esc(v.beginn + '–' + v.ende) : T('ganztags', 'طول النهار', 'all day')}${v.pause ? ' · ' + v.pause + ' min' : ''}</td><td class="small">${v.ort ? esc(v.ort) : ''}</td>
      <td class="act"><button class="btn sm" data-act="dpVBearb" data-id="${v.id}">${icon('bearbeiten')}${T('Bearbeiten', 'تعديل', 'Edit')}</button></td></tr>`;
    return `<div class="head"><div class="grow"><h1>${icon('kalender')}${T('Dienstplan', 'الدوام', 'Shift plan')}</h1><p class="sub" style="margin:0">${T('Schichten liegen als Ebene im Kalender. Hier verwaltest du Kalender, Vorlagen und die Verbindung zu Google.', 'الشفتات طبقة بالكاليندر. هون بتدير الكاليندرات والقوالب والربط مع غوغل.', 'Shifts are a layer in the calendar. Manage calendars, templates and the Google link here.')}</p></div>
      <button class="btn" data-act="dpPdf">${icon('pdf')}${T('PDF / Stundennachweis', 'PDF / كشف الساعات', 'PDF / timesheet')}</button>
      <a class="btn" href="#/calendar">${icon('pfeil-links')}${T('Zum Kalender', 'عالكاليندر', 'To calendar')}</a></div>
      ${DESKTOP && MODE === 'live' ? (!gOk ? `<div class="card dphinweis">${icon('info')}<div>${T('Verbinde Google (Einstellungen → Kalender, Google & KI), dann bekommt jede Person einen eigenen Google-Kalender mit QR-Code für das Handy.', 'اربط غوغل (الإعدادات ← التقويم وغوغل والذكاء)، وبعدها كل شخص بياخد كاليندر غوغل إله مع QR للموبايل.', 'Connect Google (Settings → Calendar, Google & AI); then every person gets their own Google calendar with a QR code for the phone.')}</div><a class="btn sm" href="#/settings?tab=kalender">${T('Einstellungen', 'الإعدادات', 'Settings')}</a></div>`
        : gNeu ? `<div class="card dphinweis warn">${icon('achtung')}<div>${T('Für eigene Dienstplan-Kalender braucht Google eine neue Berechtigung: in den Einstellungen Google einmal trennen und neu verbinden.', 'كرمال كاليندرات الدوام، غوغل بدو صلاحية جديدة: بالإعدادات افصل غوغل ورجاع اربطه مرة وحدة.', 'For your own shift calendars Google needs a new permission: disconnect and reconnect Google once in Settings.')}</div><a class="btn sm" href="#/settings?tab=kalender">${T('Einstellungen', 'الإعدادات', 'Settings')}</a></div>` : '') : ''}
      <div class="card"><h3>${icon('personen')}${T('Kalender', 'الكاليندرات', 'Calendars')}</h3>
        <div style="overflow-x:auto"><table class="t">${ks.map(zeile).join('')}</table></div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-act="dpKalNeu">${icon('plus')}${T('Weiterer Kalender (z. B. Zweitjob)', 'كاليندر تاني (مثلاً شغل تاني)', 'Another calendar (e.g. second job)')}</button>
        ${DESKTOP && gOk && !gNeu ? `<button class="btn sm" data-act="dpGJetzt">${icon('update')}${DP.gBusy ? T('Gleiche ab …', 'عم زامن …', 'Syncing …') : T('Mit Google abgleichen', 'زامن مع غوغل', 'Sync with Google')}</button>${DP.gMsg ? `<span class="small" style="color:var(--c-danger)">${esc(DP.gMsg)}</span>` : ''}` : ''}</div></div>
      ${akt ? `<div class="card"><h3>${icon('vorlage')}${T('Vorlagen', 'القوالب', 'Templates')} · ${esc(kalName(akt))}</h3>
        <div style="overflow-x:auto"><table class="t">${vorlagenVon(akt.id).map(vz).join('') || `<tr><td class="muted">${T('Noch keine Vorlagen', 'لسا ما في قوالب', 'No templates yet')}</td></tr>`}</table></div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-act="dpVNeu">${icon('plus')}${T('Neue Vorlage', 'قالب جديد', 'New template')}</button>
        ${!vorlagenVon(akt.id).length ? `<button class="btn sm" data-act="dpVStart">${T('Startvorlagen anlegen', 'حط القوالب الأساسية', 'Add starter templates')}</button>` : ''}
        ${darf ? ablageLeiste(akt) : ''}</div></div>` : ''}
      <div class="card"><h3>${icon('einstellungen')}${T('Einstellungen', 'الإعدادات', 'Settings')}</h3>
        <div class="small muted" style="margin-bottom:6px">${T('Nachtschicht über Mitternacht zählen', 'حساب الشفت الليلي بعد نص الليل', 'Count night shifts over midnight')}</div>
        <span class="segs"><button class="seg ${cfg().nacht !== 'start' ? 'on' : ''}" data-act="dpNacht" data-id="aufteilen">${T('Stunden aufteilen', 'تقسيم الساعات', 'Split hours')}</button><button class="seg ${cfg().nacht === 'start' ? 'on' : ''}" data-act="dpNacht" data-id="start">${T('Ganz zum Starttag', 'كلها ليوم البداية', 'All to start day')}</button></span></div>`;
  };
  AFTER.dienstplan = () => { if (DESKTOP && typeof gRefreshStatus === 'function' && !(GS.status && 'dienst' in GS.status)) gRefreshStatus().then(() => { if (parseHash().route === 'dienstplan') render(); }); };
  if (typeof ROUTE_NAV !== 'undefined' && !MOBIL) ROUTE_NAV.dienstplan = 'calendar';
  if (MOBIL && typeof NAV !== 'undefined') { const i = NAV.findIndex(n => n.r === 'calendar'); if (i >= 0 && !NAV.some(n => n.r === 'dienstplan')) NAV.splice(i + 1, 0, { r: 'dienstplan', l: 'Dienstplan', i: 'kalender' }); }

  ACT.dpKalWahl = d => { UI.dpKal = d.id; render(); };
  ACT.dpNacht = d => { cfg().nacht = d.id; save(); render(); };
  ACT.dpVStart = () => { const k = kal(UI.dpKal); if (k) { k.leer = false; vorlagenAnlegen(k); save(); render(); } };
  ACT.dpKalNeu = () => openForm({ title: T('Weiterer Kalender', 'كاليندر تاني', 'Another calendar'), data: { farbe: '#E58FC0' },
    fields: [{ k: 'name', l: T('Name (z. B. Zweitjob)', 'الاسم (مثلاً شغل تاني)', 'Name (e.g. second job)'), req: 1 }, { k: 'personId', l: T('Gehört zu', 'لمين', 'Belongs to'), t: 'person' }, { k: 'farbe', l: T('Farbe', 'اللون', 'Colour'), t: 'color' }],
    onSave: v => { const k = { id: uid(), personId: v.personId || '', name: v.name, farbe: v.farbe, gCalId: '', gTeilen: [], zusatz: true }; L('dpKalender').push(k); vorlagenAnlegen(k); UI.dpKal = k.id; save(); render(); } });
  // Kalender löschen (Leon 16.12.2026: mit Schichten, Vorlagen und Google-Kalender; auch vom Handy mit Recht „ändern“).
  // Grabstein S.dpKalWeg {id, personId, gCalId, at} wird synchronisiert: verhindert das automatische Neuanlegen (dpk_<Person>)
  // und sagt dem Computer, welchen Google-Kalender er löschen soll (dpGSync → dpGKalDel).
  function kalEntfernen(k) {
    if (!k) return;
    S.dpSchichten = L('dpSchichten').filter(s => s.kalId !== k.id);
    S.dpVorlagen = L('dpVorlagen').filter(v => v.kalId !== k.id);
    S.dpKalender = L('dpKalender').filter(x => x.id !== k.id);
    S.dpKalWeg = L('dpKalWeg').filter(x => x.id !== k.id).concat({ id: k.id, personId: k.personId || '', gCalId: k.gCalId || '', gName: 'Dienstplan – ' + kalName(k), at: jetzt(), gWeg: false });
    if (UI.dpKal === k.id) UI.dpKal = '';
    const u = ui(); if (u.kal) uiSetzen({ kal: u.kal.filter(id => id !== k.id) });
    if (DP.mal && DP.mal.kalId === k.id) DP.mal = null;
    geaendert(); render();
    if (gBereit()) setTimeout(() => dpGSync(false), 300);
  }
  ACT.dpKalWeg = async d => { const k = kal(d.id); if (!k) return;
    const n = L('dpSchichten').filter(s => s.kalId === k.id).length;
    const txt = T(`Kalender „${kalName(k)}“ löschen?`, `حذف كاليندر «${kalName(k)}»؟`, `Delete calendar “${kalName(k)}”?`) + '\n\n'
      + T(`${n} Schichten und die Vorlagen werden gelöscht`, `رح ينحذف ${n} شفت والقوالب`, `${n} shifts and the templates will be deleted`)
      + (k.gCalId ? T(', dazu der Google-Kalender „Dienstplan – ' + kalName(k) + '“.', '، ومعهم كاليندر غوغل «Dienstplan – ' + kalName(k) + '».', ', as well as the Google calendar “Dienstplan – ' + kalName(k) + '”.') : '.');
    if (await ohFrage(txt, { titel: T('Kalender löschen', 'حذف الكاليندر', 'Delete calendar'), ja: 'Löschen', gefahr: true, bestaetigen: 'halten' })) kalEntfernen(k); };
  ACT.dpKalBearb = d => { const k = kal(d.id); if (!k) return;
    openForm({ title: T('Kalender bearbeiten', 'تعديل الكاليندر', 'Edit calendar'), data: { name: k.name || kalName(k), farbe: kalFarbe(k), erinnerung: kalErinnerung(k) },
      fields: [{ k: 'name', l: T('Name', 'الاسم', 'Name'), req: 1 }, { k: 'farbe', l: T('Farbe', 'اللون', 'Colour'), t: 'color' },
        { k: 'erinnerung', l: T('Erinnerung vor jeder Schicht', 'التذكير قبل كل شفت', 'Reminder before every shift'), t: 'select', o: ERINNERUNG }],
      onSave: v => { k.name = v.name; k.farbe = v.farbe;
        const neuE = v.erinnerung === '' ? '' : Number(v.erinnerung);
        if (String(neuE) !== String(kalErinnerung(k))) { k.erinnerung = neuE;
          // Schichten ab heute neu an Google schicken (Erinnerung geändert)
          for (const s of L('dpSchichten')) if (s.kalId === k.id && s.datum >= today()) s.gDirty = true;
          geaendert(); } else save();
        render(); },
      onDelete: () => kalEntfernen(k) }); };

  const ERINNERUNG = [{ v: '', l: T('keine', 'بلا', 'none') }, { v: 30, l: '30 min' }, { v: 60, l: T('1 Stunde', 'ساعة', '1 hour') }, { v: 120, l: T('2 Stunden', 'ساعتين', '2 hours') }, { v: 180, l: T('3 Stunden', '3 ساعات', '3 hours') }, { v: 720, l: T('12 Stunden', '12 ساعة', '12 hours') }, { v: 1440, l: T('1 Tag', 'يوم', '1 day') }];
  // Erinnerung (Leon 18.12.2026): einmal im Kalender; die Vorlage kann abweichen ('' = wie Kalender, 0 = keine)
  const kalErinnerung = k => k && k.erinnerung !== undefined ? k.erinnerung : 60;
  const ERINNERUNG_V = () => [{ v: '', l: T('wie Kalender', 'متل الكاليندر', 'as calendar') }, { v: 0, l: T('keine', 'بلا', 'none') }, ...ERINNERUNG.slice(1)];
  function erinnerungVon(v, s) { if (v && v.erinnerung !== '' && v.erinnerung != null) return Number(v.erinnerung) || 0;
    return Number(kalErinnerung(kal((v && v.kalId) || (s && s.kalId)))) || 0; }
  function vorlageForm(v, kalId) {
    const neu = !v;
    openForm({ title: neu ? T('Neue Vorlage', 'قالب جديد', 'New template') : T('Vorlage bearbeiten', 'تعديل القالب', 'Edit template'),
      data: v ? Object.assign({}, v) : { farbe: '#A9B8CA', art: 'schicht', icon: 'kalender', beginn: '08:00', ende: '16:00', pause: 30, erinnerung: '' },
      fields: [{ k: 'name', l: T('Name', 'الاسم', 'Name'), req: 1 }, { k: 'kuerzel', l: T('Kürzel', 'الرمز', 'Short code'), req: 1 },
        { k: 'farbe', l: T('Farbe', 'اللون', 'Colour'), t: 'color' }, { k: 'icon', l: T('Icon', 'الأيقونة', 'Icon'), t: 'select', o: ICON_WAHL.map(x => ({ v: x, l: x })) },
        { k: 'art', l: T('Art', 'النوع', 'Type'), t: 'select', o: Object.entries(ART_L).map(([v, l]) => ({ v, l })) }, { k: 'ort', l: T('Ort', 'المكان', 'Place') },
        { k: 'beginn', l: T('Beginn (leer = ganztags)', 'البداية (فاضي = طول النهار)', 'Start (empty = all day)'), t: 'time' }, { k: 'ende', l: T('Ende', 'النهاية', 'End'), t: 'time' },
        { k: 'pause', l: T('Pause (Minuten)', 'الاستراحة (دقايق)', 'Break (minutes)'), t: 'number' },
        { k: 'erinnerung', l: T('Erinnerung vorher', 'التذكير قبل', 'Reminder before'), t: 'select', o: ERINNERUNG_V() }, { k: 'notiz', l: T('Notiz', 'ملاحظة', 'Note'), t: 'textarea', full: 1, rows: 2 }],
      onSave: x => {
        x.pause = Number(x.pause) || 0; x.erinnerung = x.erinnerung === '' ? '' : Number(x.erinnerung);
        if (v) ['lohn', 'zNacht', 'zSonntag', 'zFeiertag', 'zFest'].forEach(f => delete v[f]); // Lohn steht jetzt im Gehalt (gehalt.js)
        if (neu) { L('dpVorlagen').push(Object.assign({ id: uid(), kalId, pos: vorlagenVon(kalId).length }, x)); }
        else {
          const alt = Object.assign({}, v); Object.assign(v, x);
          // Schichten mit den alten Standardzeiten übernehmen die neuen; geänderte Vorlage → Google aktualisieren
          for (const s of L('dpSchichten').filter(s => s.vorlageId === v.id && s.datum >= dshift(today(), -60))) {
            if (s.beginn === alt.beginn && s.ende === alt.ende) { s.beginn = v.beginn; s.ende = v.ende; }
            if (s.pause === alt.pause) s.pause = v.pause;
            s.gDirty = true;
          }
        }
        geaendert(); render();
      },
      onDelete: neu ? null : () => { for (const s of L('dpSchichten').filter(s => s.vorlageId === v.id)) { s.titel = v.name; s.vorlageId = ''; s.gDirty = true; }
        S.dpVorlagen = L('dpVorlagen').filter(x => x.id !== v.id); const k = kal(v.kalId); if (k && !vorlagenVon(k.id).length) k.leer = true; geaendert(); render(); } });
  }
  ACT.dpVNeu = () => vorlageForm(null, UI.dpKal);
  ACT.dpVBearb = d => vorlageForm(vorlage(d.id));

  /* ---------- Vorlagen kopieren / ausschneiden / einfügen (Leon 17.12.2026) ----------
     Auswahl per Kästchen, „Kopieren“ oder „Ausschneiden“, im anderen Kalender „Einfügen“.
     Gleiches Kürzel im Ziel → die Vorlage dort wird ersetzt (ID bleibt, ihre Schichten übernehmen die neuen Zeiten).
     Ausschneiden: nach dem Einfügen verschwindet die Vorlage im Quellkalender, ihre Schichten behalten den Namen. */
  const VFELDER = ['name', 'kuerzel', 'farbe', 'icon', 'art', 'beginn', 'ende', 'pause', 'ort', 'erinnerung', 'notiz'];
  function ablageLeiste(akt) {
    const ids = vorlagenVon(akt.id).map(v => v.id); for (const id of [...DP.wahl]) if (!ids.includes(id)) DP.wahl.delete(id);
    const n = DP.wahl.size, a = DP.ablage, alle = ids.length && n === ids.length;
    const aN = a ? a.ids.filter(vorlage).length : 0;
    return `<span class="sp" style="flex:1"></span>
      ${ids.length ? `<button class="btn sm" data-act="dpVAlle">${alle ? T('Auswahl aufheben', 'إلغاء الاختيار', 'Clear selection') : T('Alle auswählen', 'اختيار الكل', 'Select all')}</button>` : ''}
      ${n ? `<button class="btn sm" data-act="dpVKopie">${icon('kopieren')}${T('Kopieren', 'نسخ', 'Copy')} (${n})</button>
        <button class="btn sm" data-act="dpVSchnitt">${T('Ausschneiden', 'قص', 'Cut')} (${n})</button>
        <button class="btn sm" data-act="dpVWeg">${icon('loeschen')}${T('Löschen', 'حذف', 'Delete')} (${n})</button>` : ''}
      ${aN && a.von !== akt.id ? `<button class="btn sm pri" data-act="dpVEinf">${T('Einfügen', 'لصق', 'Paste')} (${aN}${a.schnitt ? ' · ' + T('verschieben', 'نقل', 'move') : ''})</button>
        <button class="btn sm" data-act="dpVAblageWeg" title="${T('Zwischenablage leeren', 'تفريغ الحافظة', 'Clear clipboard')}">${icon('schliessen')}</button>` : ''}
      ${aN && a.von === akt.id ? `<span class="small muted">${aN} ${a.schnitt ? T('ausgeschnitten – anderen Kalender wählen und einfügen', 'مقصوص – اختار كاليندر تاني والصق', 'cut – choose another calendar and paste') : T('kopiert – anderen Kalender wählen und einfügen', 'منسوخ – اختار كاليندر تاني والصق', 'copied – choose another calendar and paste')}</span>` : ''}`;
  }
  ACT.dpVWahl = d => { DP.wahl.has(d.id) ? DP.wahl.delete(d.id) : DP.wahl.add(d.id); render(); };
  ACT.dpVAlle = () => { const ids = vorlagenVon(UI.dpKal).map(v => v.id); if (DP.wahl.size === ids.length) DP.wahl.clear(); else ids.forEach(id => DP.wahl.add(id)); render(); };
  const ablegen = schnitt => { if (!DP.wahl.size) return; DP.ablage = { ids: [...DP.wahl], von: UI.dpKal, schnitt }; DP.wahl.clear();
    if (typeof toast === 'function') toast(T('In der Zwischenablage – jetzt den anderen Kalender wählen und „Einfügen“.', 'بالحافظة – هلق اختار الكاليندر التاني واكبس «لصق».', 'On the clipboard – now choose the other calendar and “Paste”.')); render(); };
  ACT.dpVKopie = () => ablegen(false);
  ACT.dpVSchnitt = () => ablegen(true);
  ACT.dpVAblageWeg = () => { DP.ablage = null; render(); };
  // Ausgewählte Vorlagen löschen (Leon 17.12.2026); ihre Schichten bleiben mit dem Namen der Vorlage stehen
  ACT.dpVWeg = async () => {
    const vs = [...DP.wahl].map(vorlage).filter(Boolean); if (!vs.length) return;
    const n = L('dpSchichten').filter(s => vs.some(v => v.id === s.vorlageId)).length;
    const txt = T(`${vs.length} Vorlagen löschen?`, `حذف ${vs.length} قوالب؟`, `Delete ${vs.length} templates?`) + '\n\n' + vs.map(v => v.kuerzel + ' · ' + v.name).join(', ')
      + (n ? '\n\n' + T(`${n} eingetragene Schichten bleiben mit ihrem Namen stehen.`, `${n} شفت مسجّل بيضلّو بنفس الاسم.`, `${n} entered shifts stay with their name.`) : '');
    if (!await ohFrage(txt, { titel: T('Vorlagen löschen', 'حذف القوالب', 'Delete templates'), ja: 'Löschen', gefahr: true, bestaetigen: 'halten' })) return;
    const ids = new Set(vs.map(v => v.id));
    for (const s of L('dpSchichten').filter(s => ids.has(s.vorlageId))) { s.titel = vorlage(s.vorlageId).name; s.vorlageId = ''; s.gDirty = true; }
    S.dpVorlagen = L('dpVorlagen').filter(x => !ids.has(x.id));
    for (const kId of new Set(vs.map(v => v.kalId))) { const k = kal(kId); if (k && !vorlagenVon(k.id).length) k.leer = true; }
    DP.wahl.clear(); if (DP.ablage) DP.ablage.ids = DP.ablage.ids.filter(id => !ids.has(id));
    geaendert(); render(); };
  function vorlagenEinfuegen(zielId, a) {
    const ziel = kal(zielId); if (!ziel || !a) return 0;
    const quellen = a.ids.map(vorlage).filter(v => v && v.kalId !== zielId); let n = 0;
    for (const q of quellen) {
      const werte = {}; for (const f of VFELDER) werte[f] = q[f] === undefined ? '' : q[f];
      const gleich = vorlagenVon(zielId).find(v => String(v.kuerzel || '').trim().toLowerCase() === String(q.kuerzel || '').trim().toLowerCase());
      if (gleich) {
        const alt = Object.assign({}, gleich); Object.assign(gleich, werte);
        for (const s of L('dpSchichten').filter(s => s.vorlageId === gleich.id)) {
          if (s.beginn === alt.beginn && s.ende === alt.ende) { s.beginn = gleich.beginn; s.ende = gleich.ende; }
          if (s.pause === alt.pause) s.pause = gleich.pause;
          s.gDirty = true;
        }
      } else {
        // feste Art (Urlaub, Krank …) bleibt erkennbar: gleiche ID-Form dpv_<Kalender>_<Art>, wenn frei
        const art = /_(frueh|spaet|nacht|frei|urlaub|krank|schulung)$/.exec(q.id || ''), fest = art && 'dpv_' + zielId + '_' + art[1];
        L('dpVorlagen').push(Object.assign({ id: fest && !vorlage(fest) ? fest : uid(), kalId: zielId, pos: vorlagenVon(zielId).length }, werte));
      }
      if (a.schnitt) {
        for (const s of L('dpSchichten').filter(s => s.vorlageId === q.id)) { s.titel = q.name; s.vorlageId = ''; s.gDirty = true; }
        S.dpVorlagen = L('dpVorlagen').filter(x => x.id !== q.id);
        const qk = kal(q.kalId); if (qk && !vorlagenVon(qk.id).length) qk.leer = true;
      }
      n++;
    }
    if (n) ziel.leer = false;
    return n;
  }
  ACT.dpVEinf = () => { const a = DP.ablage; const n = vorlagenEinfuegen(UI.dpKal, a);
    if (a && a.schnitt) DP.ablage = null;
    if (n) { geaendert(); if (typeof toast === 'function') toast(T(`${n} Vorlagen eingefügt`, `انلصق ${n} قالب`, `${n} templates pasted`)); }
    render(); };
  window.ohDPVorlagenEinfuegen = vorlagenEinfuegen; // für Tests

  /* ---------- Google ---------- */
  const gDp = (art, a) => OH.gDp ? OH.gDp(art, a) : Promise.resolve({ ok: false, message: 'Nur im Programm am Computer.' });
  const gBereit = () => DESKTOP && MODE === 'live' && OH.gDp && typeof gConnected === 'function' && gConnected();
  ACT.dpGAnlegen = async d => {
    const k = kal(d.id); if (!k || !gBereit()) return;
    const r = await gDp('anlegen', { name: T('Dienstplan', 'الدوام', 'Shift plan') + ' – ' + kalName(k) });
    if (!r.ok) return ohHinweis(r.message, { titel: T('Google-Kalender anlegen', 'إنشاء كاليندر غوغل', 'Create Google calendar') });
    k.gCalId = r.id; k.gFehler = ''; for (const s of L('dpSchichten').filter(s => s.kalId === k.id)) { s.gId = ''; s.gDirty = true; }
    save(); toast(T('Google-Kalender angelegt', 'انعمل كاليندر غوغل', 'Google calendar created')); render(); dpGSync(true);
  };
  ACT.dpGTeilen = async d => {
    const k = kal(d.id); if (!k || !k.gCalId) return;
    const mail = await ohEingabe(T('Google-E-Mail-Adresse der Person, die diesen Kalender am Handy bearbeiten soll:', 'إيميل غوغل تبع الشخص يلي رح يعدّل هالكاليندر من موبايله:', 'Google email address of the person who should edit this calendar on their phone:'), '', { titel: T('Kalender teilen', 'مشاركة الكاليندر', 'Share calendar') + ' · ' + kalName(k), ja: T('Teilen', 'شارك', 'Share') });
    if (!mail) return;
    const r = await gDp('teilen', { cal: k.gCalId, email: mail });
    if (!r.ok) return ohHinweis(r.message, { titel: T('Kalender teilen', 'مشاركة الكاليندر', 'Share calendar') });
    k.gTeilen = [...new Set([...(k.gTeilen || []), mail.trim().toLowerCase()])]; save(); render();
    ohHinweis(T('Geteilt. Google schickt eine Einladung an ', 'تمت المشاركة. غوغل رح يبعت دعوة على ', 'Shared. Google sends an invitation to ') + mail + T('. Danach den QR-Code mit dem Handy scannen.', '. بعدها اعمل سكان للـ QR من الموبايل.', '. Then scan the QR code with the phone.'), { titel: T('Kalender teilen', 'مشاركة الكاليندر', 'Share calendar') });
  };
  const gLink = k => 'https://calendar.google.com/calendar/u/0?cid=' + btoa(unescape(encodeURIComponent(k.gCalId))).replace(/=+$/, '');
  ACT.dpGQr = async d => {
    const k = kal(d.id); if (!k || !k.gCalId) return;
    const link = gLink(k), r = await gDp('qr', { text: link });
    closeModal(); const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = `<div class="modal dpmodal"><h3>${icon('qr')}${esc(kalName(k))} · ${T('Kalender am Handy öffnen', 'افتح الكاليندر عالموبايل', 'Open calendar on the phone')}</h3>
      <div class="dpqr">${r.ok ? `<img src="${r.bild}" alt="QR">` : `<div class="muted">${esc(r.message || '')}</div>`}
      <ol class="small"><li>${T('Kalender vorher mit dem Google-Konto der Person teilen (Knopf „Teilen“).', 'شارك الكاليندر أول شي مع حساب غوغل تبع الشخص (زر «مشاركة»).', 'First share the calendar with the person’s Google account (“Share” button).')}</li>
        <li>${T('Mit der Handy-Kamera den Code scannen und „Kalender hinzufügen“ bestätigen.', 'اعمل سكان بكاميرا الموبايل وأكّد «إضافة التقويم».', 'Scan the code with the phone camera and confirm “Add calendar”.')}</li>
        <li>${T('In der App Google Kalender erscheint er dann unter dem Namen', 'بعدها بيطلع بتطبيق غوغل كاليندر باسم', 'It then appears in the Google Calendar app as')} „${esc(T('Dienstplan', 'الدوام', 'Shift plan') + ' – ' + kalName(k))}“. ${T('Schichten dort eintragen: als Titel den Namen oder das Kürzel der Vorlage (z. B. „Früh“ oder „F“).', 'سجّل الشفتات هناك: بالعنوان اكتب اسم القالب أو رمزه (مثلاً «صبح» أو «F»).', 'Enter shifts there: use the template name or short code as title (e.g. “Early” or “F”).')}</li></ol></div>
      <div class="small muted" style="word-break:break-all">${esc(link)}</div>
      <div class="acts"><button class="btn" data-dp="kopie">${icon('kopieren')}${T('Link kopieren', 'نسخ الرابط', 'Copy link')}</button><span class="sp"></span><button class="btn pri" data-dp="zu">${T('Schließen', 'سكّر', 'Close')}</button></div></div>`;
    document.body.appendChild(bg);
    bg.addEventListener('click', e => { if (e.target === bg) return closeModal(); const b = e.target.closest('[data-dp]'); if (!b) return;
      if (b.dataset.dp === 'zu') closeModal(); if (b.dataset.dp === 'kopie') { navigator.clipboard.writeText(link).then(() => toast(T('Link kopiert', 'انتسخ الرابط', 'Link copied'))); } });
  };
  ACT.dpGJetzt = () => dpGSync(true);

  function evBody(s, k) {
    const v = vorlage(s.vorlageId);
    const body = { summary: v ? v.name : (s.titel || '?'), description: s.notiz || '', location: v ? (v.ort || '') : '',
      extendedProperties: { private: { ohDp: s.id } },
      reminders: { useDefault: false, overrides: erinnerungVon(v, s) && (v ? v.art === 'schicht' : !!s.beginn) ? [{ method: 'popup', minutes: erinnerungVon(v, s) }] : [] } };
    if (s.beginn) {
      const ende = s.ende || s.beginn, endTag = ende <= s.beginn ? dshift(s.datum, 1) : s.datum;
      body.start = { dateTime: s.datum + 'T' + s.beginn + ':00', timeZone: 'Europe/Berlin' }; body.end = { dateTime: endTag + 'T' + ende + ':00', timeZone: 'Europe/Berlin' };
    } else { body.start = { date: s.datum }; body.end = { date: dshift(s.datum, 1) }; }
    return body;
  }
  function zuordnen(titel, kalId) {
    const t = String(titel || '').trim().toLowerCase(); if (!t) return null;
    const vs = vorlagenVon(kalId);
    return vs.find(v => v.name.toLowerCase() === t) || vs.find(v => v.kuerzel.toLowerCase() === t)
      || vs.find(v => t.startsWith(v.kuerzel.toLowerCase() + ' ') && t.slice(v.kuerzel.length + 1) === v.name.toLowerCase())
      || vs.find(v => t.startsWith(v.name.toLowerCase())) || null;
  }
  function gZeiten(g) {
    if (g.start.date) return { datum: g.start.date, beginn: '', ende: '' };
    const a = new Date(g.start.dateTime), b = new Date((g.end && g.end.dateTime) || g.start.dateTime);
    return { datum: isoDate(a), beginn: hhmm(a), ende: hhmm(b) };
  }
  async function dpGSync(manuell) {
    if (!gBereit() || DP.gBusy) return;
    DP.gBusy = true; DP.gMsg = ''; let geaendertG = false; const einzelFehler = [];
    try {
      // Gleichnamige Doppelte bei Google mit löschen (Leon 17.12.2026: Kalender ganz weg – Google und alle Geräte)
      const offenNamen = L('dpKalWeg').filter(w => !w.gWeg && w.gName);
      if (offenNamen.length) { const r = await gDp('kalListe', {});
        if (r.ok) { const benutzt = new Set(L('dpKalender').map(k => k.gCalId).filter(Boolean)), nm = x => String(x || '').trim().toLowerCase();
          for (const w of offenNamen) for (const g of r.items) if (nm(String(g.name).split(' – ').slice(1).join(' – ')) === nm(String(w.gName).split(' – ').slice(1).join(' – ')) && !benutzt.has(g.id) && !L('dpGKalDel').includes(g.id)) L('dpGKalDel').push(g.id); } }
      for (const w of L('dpKalWeg')) if (!w.gWeg) { if (w.gCalId && !L('dpGKalDel').includes(w.gCalId) && !L('dpKalender').some(k => k.gCalId === w.gCalId)) L('dpGKalDel').push(w.gCalId); w.gWeg = true; geaendertG = true; }
      for (const cal of [...L('dpGKalDel')]) { const r = await gDp('kalLoeschen', { cal }); if (r.ok || r.nichtDa) { S.dpGKalDel = L('dpGKalDel').filter(c => c !== cal); geaendertG = true; } }
      for (const x of [...L('dpGDel')]) { const r = await gDp('loeschen', { cal: x.cal, id: x.gid }); if (r.ok || r.nichtDa) { S.dpGDel = L('dpGDel').filter(y => y.id !== x.id); geaendertG = true; } }
      const von = dshift(today(), -60), bis = dshift(today(), 400);
      for (const k of L('dpKalender').filter(k => k.gCalId)) {
        for (const s of L('dpSchichten').filter(s => s.kalId === k.id && s.gDirty)) {
          let r = await gDp('upsert', { cal: k.gCalId, ev: evBody(s, k), id: s.gId || null });
          if (!r.ok && s.gId && r.nichtDa) r = await gDp('upsert', { cal: k.gCalId, ev: evBody(s, k), id: null });
          if (!r.ok) { if (r.nichtDa) { k.gFehler = T('Google-Kalender nicht gefunden', 'كاليندر غوغل مو موجود', 'Google calendar not found'); break; } einzelFehler.push(s.datum + ': ' + r.message); continue; } // eine kaputte Schicht hält die anderen nicht auf
          s.gId = r.id; s.gUpdated = r.updated; s.gDirty = false; geaendertG = true;
        }
        const r = await gDp('liste', { cal: k.gCalId, von: new Date(von + 'T00:00').toISOString(), bis: new Date(bis + 'T23:59').toISOString() });
        if (!r.ok) { if (r.nichtDa) { k.gFehler = T('Google-Kalender nicht gefunden', 'كاليندر غوغل مو موجود', 'Google calendar not found'); continue; } throw new Error(r.message); }
        if (k.gFehler) { k.gFehler = ''; geaendertG = true; }
        const gesehen = new Set();
        for (const g of r.items) {
          if (g.status === 'cancelled' || !g.start) continue; gesehen.add(g.id);
          if (L('dpGDel').some(x => x.gid === g.id)) continue; // gerade in Home Office gelöscht (Löschen in Google steht noch aus) → nicht zurückholen
          const priv = (g.extendedProperties && g.extendedProperties.private) || {};
          let s = L('dpSchichten').find(x => x.kalId === k.id && x.gId === g.id) || (priv.ohDp && L('dpSchichten').find(x => x.id === priv.ohDp));
          if (s && (s.gDirty || g.updated === s.gUpdated)) continue;
          const z = gZeiten(g), v = zuordnen(g.summary, k.id);
          const werte = { kalId: k.id, datum: z.datum, vorlageId: v ? v.id : '', titel: v ? '' : (g.summary || '?'), beginn: z.beginn || (v && v.art === 'schicht' ? v.beginn : ''), ende: z.ende || (v && v.art === 'schicht' ? v.ende : ''),
            notiz: g.description || '', gId: g.id, gUpdated: g.updated, gDirty: false, upd: jetzt() };
          if (!z.beginn && v && v.art === 'schicht') werte.gDirty = true; // ganztägig in Google eingetragen → Zeiten der Vorlage zurückschreiben
          if (s) Object.assign(s, werte); else schichtNeu(k.id, z.datum, v, Object.assign({ pause: v ? v.pause : 0 }, werte));
          geaendertG = true;
        }
        const vor = L('dpSchichten').length;
        S.dpSchichten = L('dpSchichten').filter(s => !(s.kalId === k.id && s.gId && !s.gDirty && s.datum >= von && s.datum <= bis && !gesehen.has(s.gId)));
        if (S.dpSchichten.length !== vor) geaendertG = true;
      }
      if (einzelFehler.length) DP.gMsg = T(einzelFehler.length + ' Schicht(en) nicht zu Google übertragen – ', einzelFehler.length + ' شفت ما انبعت لغوغل – ', einzelFehler.length + ' shift(s) not sent to Google – ') + einzelFehler.slice(0, 3).join(' · ');
      else if (manuell) toast(T('Dienstplan mit Google abgeglichen', 'تزامن الدوام مع غوغل', 'Shift plan synced with Google'));
    } catch (err) { DP.gMsg = String(err.message || err); if (manuell) ohHinweis(T('Abgleich mit Google fehlgeschlagen: ', 'فشل التزامن مع غوغل: ', 'Sync with Google failed: ') + DP.gMsg); }
    finally { DP.gBusy = false; if (geaendertG) save(); const r = parseHash().route; if ((geaendertG || manuell || DP.gMsg) && (r === 'dienstplan' || (r === 'calendar' && !document.getElementById('modal')))) render(); }
  }
  window.dpGSync = dpGSync;
  // Änderungen vom Handy kommen per Synchronisation herein (ohne save) → regelmäßig nachsehen und zu Google schicken
  setInterval(() => { if (gBereit() && (L('dpSchichten').some(s => s.gDirty && kal(s.kalId) && kal(s.kalId).gCalId) || L('dpGDel').length || L('dpGKalDel').length || L('dpKalWeg').some(w => !w.gWeg))) dpGSync(false); }, 60000);

  /* ---------- Demo: zwei Monate Beispielschichten ---------- */
  function demoSchichten() {
    const k = eigenerKal(); if (!k) return;
    const muster = ['frueh', 'frueh', 'spaet', 'spaet', 'nacht', 'nacht', 'frei', 'frei'];
    const start = dshift(today(), -21);
    for (let i = 0; i < 63; i++) { const d = dshift(start, i), v = vorlage('dpv_' + k.id + '_' + muster[i % 8]); if (v) { const s = schichtNeu(k.id, d, v); s.gDirty = false; } }
    const u = dshift(today(), 24); for (let i = 0; i < 4; i++) { const d = dshift(u, i); S.dpSchichten = L('dpSchichten').filter(s => !(s.kalId === k.id && s.datum === d)); const s = schichtNeu(k.id, d, vorlage('dpv_' + k.id + '_urlaub')); s.gDirty = false; }
  }

  /* ---------- Aussehen ---------- */
  const st = document.createElement('style');
  st.textContent = `
.dpleiste{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:-4px 0 12px}
.dpleiste .btn.on{background:var(--panel2);border-color:var(--accent2)}
.dpchips{display:flex;gap:6px;flex-wrap:wrap}.dpchips .pill{font-size:12px;padding:4px 11px}
.dpbar{display:flex;align-items:center;gap:5px;min-width:0;border-radius:6px;background:var(--c);color:var(--t);font-size:11px;line-height:1.35;padding:1px 6px;margin-top:3px;cursor:pointer;white-space:nowrap;overflow:hidden}
.dpbar b{font-weight:700}.dpbar span{overflow:hidden;text-overflow:ellipsis;opacity:.85}.dpbar.klein span{display:none}
.dpbar .dpdot{width:7px;height:7px;border-radius:50%;flex:none;opacity:1;box-shadow:0 0 0 1.5px rgba(255,255,255,.7)}
.wall .dpbar{margin:2px 3px}
.dpmal{border:1px solid var(--accent2);border-radius:16px;padding:10px 12px;margin:0 0 12px;background:var(--panel)}
.dpmalkopf{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.dpmalkopf select{width:auto;min-width:140px}
.dpwahl{display:flex;gap:6px;flex-wrap:wrap}
.dpv{display:inline-flex;align-items:center;gap:6px;border:2px solid transparent;border-radius:10px;background:var(--c);color:var(--t);padding:5px 10px;font:inherit;font-size:12.5px;cursor:pointer}
.dpv b{font-weight:700}.dpv.on{border-color:var(--ink);box-shadow:0 0 0 2px var(--bg) inset}
.dpv.radier{background:var(--panel2);color:var(--ink)}.dpv.mini{padding:2px 8px;cursor:default}
.dpmodal{max-width:560px}.dptagk{border-top:1px solid var(--line2);padding:10px 0}.dptagkopf{display:flex;align-items:center;gap:8px;margin-bottom:6px}
.dptagzeile{display:flex;align-items:center;gap:8px;margin-bottom:6px}.dptagzeile .dpbar{margin:0;font-size:12px;padding:3px 8px;cursor:default}
.dpqr{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:start;margin:6px 0 10px}.dpqr img{width:210px;height:210px;border-radius:12px;background:#fff;padding:6px}
.dpqr ol{margin:0;padding-inline-start:18px;display:flex;flex-direction:column;gap:6px}
.dphinweis{display:flex;gap:12px;align-items:center}.dphinweis>div{flex:1}.dphinweis.warn{border-color:var(--c-warn, #C9A227)}
tr.dpakt td{background:var(--panel2)}
.mgrid .day .dpbar{font-size:10.5px}
@media (max-width:899px),(orientation:portrait){.dpqr{grid-template-columns:1fr}.dpqr img{margin:auto}.mgrid .day .dpbar{justify-content:center;padding:1px 2px}.dpleiste{margin-top:0}}
`;
  document.head.appendChild(st);
})();
