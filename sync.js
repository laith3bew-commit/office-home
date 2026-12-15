/* Home Office – Synchronisation mit Handy und Tablet (2.21)
   Nur Live-Modus und nur im Desktop-Programm. Daten liegen verschlüsselt im versteckten App-Ordner von Google Drive (sync-main.js).
   Zusammenführen je Eintrag (Listen mit id) bzw. je Wert, als Dreiwege-Vergleich gegen den Stand der letzten Synchronisation:
   nur hier geändert → hier gewinnt, nur dort geändert → dort gewinnt, beide geändert → die spätere Änderung gewinnt,
   die andere Fassung landet unter „Gleichzeitige Änderungen“ (Einstellungen → Synchronisation) und in der Glocke.
   Änderungszeiten erkennt `verfolgen()` nach jedem Speichern (Vergleich der Prüfsummen) – der übrige Code muss nichts davon wissen.
   Lokale Hilfsdaten: IndexedDB kv „syncLokal“ = {basis, version, zeiten, geloescht, letzte, konflikte}. */
(() => {
  const OH = window.officeHome;
  if (!OH || !OH.syncStatus) return;
  const T = (de, ar, en) => window.ohTx ? window.ohTx(de, ar, en) : de;
  const NUR_HIER = new Set(['mitteilungen', 'demoGedaechtnis', 'eingangStand', 'neuErinnert']);          // bleiben auf diesem Gerät
  const NUR_HIER_SET = new Set(['memory', 'mcp', 'scan', 'setup', 'cal', 'lastBackup']);                 // Einstellungen, die vom Gerät abhängen
  const SY = { st: null, lok: null, laeuft: false, nochmal: false, fehler: '', schritt: '', geraete: null, tTrack: null, tSync: null, zuletzt: 0 };

  /* ---------- Prüfsummen ---------- */
  function h(v) {
    const s = JSON.stringify(v === undefined ? null : v); let a = 0x811c9dc5, b = 0x9747b28c ^ s.length;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
    return (a >>> 0).toString(36) + '.' + (b >>> 0).toString(36);
  }
  const istListe = v => Array.isArray(v) && v.every(x => x && typeof x === 'object' && !Array.isArray(x) && x.id);
  const schluessel = st => Object.keys(st || {}).filter(k => !NUR_HIER.has(k) && k !== 'settings');
  const setSchluessel = set => Object.keys(set || {}).filter(k => !NUR_HIER_SET.has(k));
  function abbild(st) {
    const A = { L: {}, W: {}, E: {} };
    for (const k of schluessel(st)) { const v = st[k]; if (istListe(v) && v.length) { const m = A.L[k] = {}; for (const x of v) m[x.id] = h(x); } else if (Array.isArray(v) && !v.length) A.L[k] = {}; else A.W[k] = h(v); }
    for (const k of setSchluessel(st.settings)) A.E[k] = h(st.settings[k]);
    return A;
  }
  const leer = () => ({ basis: null, version: '', zeiten: { L: {}, W: {} }, geloescht: {}, letzte: null, konflikte: [] });
  const live = () => typeof MODE !== 'undefined' && MODE === 'live' && DB.db;
  let tSpeichern = null;
  const lokSpeichern = () => { clearTimeout(tSpeichern); tSpeichern = setTimeout(() => { if (live() && SY.lok) DB.put('kv', 'syncLokal', SY.lok).catch(() => {}); }, 300); };
  async function lokLaden() { SY.lok = Object.assign(leer(), (live() && await DB.get('kv', 'syncLokal')) || {}); if (!SY.lok.letzte) { SY.lok.letzte = abbild(S); lokSpeichern(); } }

  /* ---------- Änderungen erkennen (nach jedem Speichern) ---------- */
  function verfolgen() {
    if (!live() || !SY.lok) return false;
    const neu = abbild(S), alt = SY.lok.letzte || { L: {}, W: {}, E: {} }, Z = SY.lok.zeiten, G = SY.lok.geloescht, jetzt = Date.now(); let anders = false;
    for (const k of new Set([...Object.keys(neu.L), ...Object.keys(alt.L)])) {
      const n = neu.L[k] || {}, a = alt.L[k] || {}, z = Z.L[k] = Z.L[k] || {};
      for (const id in n) if (n[id] !== a[id]) { z[id] = jetzt; anders = true; if (G[k]) delete G[k][id]; }
      for (const id in a) if (!(id in n)) { (G[k] = G[k] || {})[id] = jetzt; delete z[id]; anders = true; }
    }
    for (const k of new Set([...Object.keys(neu.W), ...Object.keys(alt.W)])) if (neu.W[k] !== alt.W[k]) { Z.W[k] = jetzt; anders = true; }
    for (const k of new Set([...Object.keys(neu.E), ...Object.keys(alt.E)])) if (neu.E[k] !== alt.E[k]) { Z.W['settings.' + k] = jetzt; anders = true; }
    SY.lok.letzte = neu; if (anders) lokSpeichern();
    return anders;
  }
  const orgSave = window.save;
  window.save = function () { const r = orgSave.apply(this, arguments); clearTimeout(SY.tTrack); SY.tTrack = setTimeout(() => { if (verfolgen()) planen(5000); }, 1200); return r; };

  /* ---------- Zusammenführen ---------- */
  const titelVon = (k, x) => x ? String(x.title || x.subject || x.betreff || x.name || x.text || x.counterparty || ((x.firstName || '') + ' ' + (x.lastName || '')).trim() || x.role || k).slice(0, 80) : k;
  function waehle(lv, rv, b, tl, tr) { // → 'l' | 'r' | 'k' (Konflikt, Gewinner in .w)
    const lh = lv === undefined ? undefined : h(lv), rh = rv === undefined ? undefined : h(rv);
    const lc = lh !== b, rc = rh !== b;
    if (!rc || lh === rh) return { w: 'l', lc };
    if (!lc) return { w: 'r', lc };
    return { w: tr > tl ? 'r' : 'l', k: true, lc };
  }
  function zusammen(R) {
    const lok = SY.lok, B = lok.basis || { L: {}, W: {}, E: {} }, RD = (R && R.daten) || {}, RZ = (R && R.zeiten) || { L: {}, W: {} }, RG = (R && R.geloescht) || {};
    const out = { daten: {}, zeiten: { L: {}, W: {} }, geloescht: {} }, konf = [], aend = []; let hier = false, dort = false;
    const gTag = 120 * 864e5, jetzt = Date.now();
    for (const k of new Set([...schluessel(S), ...schluessel(RD)])) {
      const lv = S[k], rv = RD[k];
      if ((lv === undefined || istListe(lv) || (Array.isArray(lv) && !lv.length)) && (rv === undefined || istListe(rv) || (Array.isArray(rv) && !rv.length)) && (Array.isArray(lv) || Array.isArray(rv))) {
        const lm = new Map((lv || []).map(x => [x.id, x])), rm = new Map((rv || []).map(x => [x.id, x]));
        const bh = B.L[k] || {}, lz = lok.zeiten.L[k] || {}, rz = (RZ.L || {})[k] || {}, lg = lok.geloescht[k] || {}, rg = RG[k] || {};
        const erg = new Map(), zt = {}, gl = {};
        for (const id of new Set([...lm.keys(), ...rm.keys(), ...Object.keys(bh)])) {
          const l = lm.get(id), r = rm.get(id), tl = l ? (lz[id] || 0) : (lg[id] || 0), tr = r ? (rz[id] || 0) : (rg[id] || 0);
          const c = waehle(l, r, bh[id], tl, tr), x = c.w === 'l' ? l : r;
          if (c.w === 'l' && c.lc) dort = true; if (c.w === 'r' && h(l) !== h(r)) { hier = true; aend.push({ key: k, id, titel: titelVon(k, r || l), art: !l ? 'neu' : !r ? 'weg' : 'geaendert' }); }
          if (c.k && l && r && tl && tr) konf.push({ id: uid(), key: k, itemId: id, titel: titelVon(k, c.w === 'r' ? l : r), at: new Date().toISOString(), verloren: c.w === 'r' ? l : r, von: c.w === 'r' ? 'hier' : 'dort' });
          if (x) { erg.set(id, x); zt[id] = c.w === 'l' ? tl : tr; } else gl[id] = (c.w === 'l' ? tl : tr) || jetzt;
        }
        for (const [id, t] of Object.entries(Object.assign({}, rg, lg))) if (!erg.has(id) && !(id in gl) && jetzt - t < gTag) gl[id] = Math.max(t, lg[id] || 0, rg[id] || 0);
        const res = (lv || []).filter(x => erg.has(x.id)).map(x => erg.get(x.id)), drin = new Set(res.map(x => x.id));
        (rv || []).forEach((x, i) => { if (erg.has(x.id) && !drin.has(x.id)) { res.splice(Math.min(i, res.length), 0, erg.get(x.id)); drin.add(x.id); } });
        out.daten[k] = res; out.zeiten.L[k] = zt; if (Object.keys(gl).length) out.geloescht[k] = gl;
      } else {
        const b = B.W[k], tl = lok.zeiten.W[k] || 0, tr = (RZ.W || {})[k] || 0;
        const c = (b === undefined && rv === undefined) ? { w: 'l', lc: lv !== undefined } : (b === undefined && lv === undefined) ? { w: 'r' } : waehle(lv, rv, b, tl, tr);
        if (c.w === 'l' && c.lc) dort = true; if (c.w === 'r' && h(lv) !== h(rv)) hier = true;
        out.daten[k] = c.w === 'l' ? lv : rv; out.zeiten.W[k] = c.w === 'l' ? tl : tr;
      }
    }
    const ls = S.settings || {}, rs = RD.settings || {}, set = {};
    for (const k of new Set([...setSchluessel(ls), ...setSchluessel(rs)])) {
      const b = (B.E || {})[k], tk = 'settings.' + k, tl = lok.zeiten.W[tk] || 0, tr = (RZ.W || {})[tk] || 0, lv = ls[k], rv = rs[k];
      const c = (b === undefined && rv === undefined) ? { w: 'l', lc: lv !== undefined } : (b === undefined && lv === undefined) ? { w: 'r' } : waehle(lv, rv, b, tl, tr);
      if (c.w === 'l' && c.lc) dort = true; if (c.w === 'r' && h(lv) !== h(rv)) hier = true;
      set[k] = c.w === 'l' ? lv : rv; out.zeiten.W[tk] = c.w === 'l' ? tl : tr;
    }
    out.daten.settings = set;
    return { out, konf, hier, dort, aend };
  }
  function anwenden(d) {
    for (const k of schluessel(d)) if (d[k] !== undefined) S[k] = d[k];
    for (const k of Object.keys(d.settings || {})) if (d.settings[k] !== undefined) S.settings[k] = d.settings[k];
  }
  const fernAbbild = () => { const o = {}; for (const k of schluessel(S)) o[k] = S[k]; o.settings = {}; for (const k of setSchluessel(S.settings)) o.settings[k] = S.settings[k]; return o; };
  const beschaeftigt = () => { const a = document.activeElement; return !!(document.getElementById('modal') || (a && (a.matches('input,textarea,select') || a.isContentEditable))); };
  function neuZeichnen(n = 0) { if (beschaeftigt() && n < 40) return setTimeout(() => neuZeichnen(n + 1), 3000); try { render(); } catch (e) {} }

  /* ---------- Anzeige vom Computer (Leon: Sprache und Aussehen kommen auf dem Handy immer vom Computer) ---------- */
  const ANZ = ['oh-lang', 'oh-theme', 'oh-look', 'oh-glasfx', 'oh-eigen'];
  const anzeigeHier = () => { const o = {}; for (const k of ANZ) o[k] = localStorage.getItem(k); return o; };
  function anzeigeUebernehmen(a) {
    if (!a || !SY.st || !SY.st.mobil) return false; let neu = false;
    for (const k of ANZ) { if (!(k in a)) continue; const v = a[k]; if (localStorage.getItem(k) === v) continue; neu = true; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }
    if (neu) { localStorage.setItem('oh-lang-gewaehlt', '1'); const neuLaden = (n = 0) => beschaeftigt() && n < 40 ? setTimeout(() => neuLaden(n + 1), 3000) : location.reload(); setTimeout(neuLaden, 600); }
    return neu;
  }
  // Leon: Änderungen vom Handy/Tablet am Computer in der Glocke melden
  const BEREICH = { persons: ['Person', 'شخص', 'Person', '#/persons'], contacts: ['Kontakt', 'جهة اتصال', 'Contact', '#/contacts'], tasks: ['Frist', 'مهلة', 'Deadline', '#/tasks'], events: ['Termin', 'موعد', 'Appointment', '#/calendar'], cases: ['Vorgang', 'ملف', 'Case', '#/cases'], contracts: ['Vertrag', 'عقد', 'Contract', '#/contracts'], documents: ['Dokument', 'مستند', 'Document', '#/documents'], notes: ['Notiz', 'ملاحظة', 'Note', '#/notes'], letters: ['Brief', 'رسالة', 'Letter', '#/letters'], assets: ['Konto', 'حساب', 'Account', '#/assets'], bookings: ['Buchung', 'حركة مالية', 'Transaction', '#/finance'] };
  function aenderungenMelden(aend, von) {
    if (!window.ohMelden || !SY.st || SY.st.mobil || !von || von === SY.st.geraet.id) return;
    const liste = aend.filter(a => BEREICH[a.key]); if (!liste.length) return;
    const g = (SY.geraete || []).find(x => x.id === von), name = g ? g.name : T('Handy/Tablet', 'الموبايل/التابلت', 'phone/tablet');
    const ART = { neu: T('Neu', 'جديد', 'New'), geaendert: T('Geändert', 'تعديل', 'Changed'), weg: T('Gelöscht', 'محذوف', 'Deleted') };
    const lines = liste.slice(0, 6).map(a => { const b = BEREICH[a.key]; return `${ART[a.art]} · ${T(b[0], b[1], b[2])}: ${a.titel}`; });
    if (liste.length > 6) lines.push(T(`… und ${liste.length - 6} weitere`, `… و${liste.length - 6} غيرهن`, `… and ${liste.length - 6} more`));
    const link = liste.every(a => a.key === liste[0].key) ? BEREICH[liste[0].key][3] : '#/dashboard';
    window.ohMelden({ typ: 'system', title: liste.length === 1 ? T('Änderung von ', 'تعديل من ', 'Change from ') + name : T(`${liste.length} Änderungen von `, `${liste.length} تعديلات من `, `${liste.length} changes from `) + name, lines, link, key: 'sync-von-' + von + '-' + Date.now() });
  }

  /* ---------- Dateien ---------- */
  async function dateienAbgleichen(fern) {
    const lokal = new Set((await DB.tx('files', 'readonly', st => st.getAllKeys())) || []), dort = new Set(fern || []);
    // Handy: Dokumente erst beim Öffnen laden (Leons Wahl) – hier nur eigene neue Dateien hochladen
    const hoch = [...lokal].filter(id => !dort.has(id)), runter = SY.st && SY.st.mobil ? [] : [...dort].filter(id => !lokal.has(id)); let n = 0;
    for (const id of hoch) {
      SY.schritt = T('Dateien hochladen', 'رفع الملفات', 'Uploading files') + ` ${++n}/${hoch.length}`; zeigen();
      const v = await fileGet(id); if (!v) continue;
      let meta, buf;
      if (v.blob instanceof Blob) { meta = { art: 'blob', name: v.name || '', type: v.type || v.blob.type || '' }; buf = await v.blob.arrayBuffer(); }
      else if (v instanceof Blob) { meta = { art: 'nurblob', type: v.type || '' }; buf = await v.arrayBuffer(); }
      else { meta = { art: 'json' }; buf = new TextEncoder().encode(JSON.stringify(v)).buffer; }
      const r = await OH.syncDateiHoch(id, meta, new Uint8Array(buf)); if (!r.ok) throw new Error(r.message);
    }
    n = 0;
    for (const id of runter) {
      SY.schritt = T('Dateien laden', 'تنزيل الملفات', 'Downloading files') + ` ${++n}/${runter.length}`; zeigen();
      const r = await OH.syncDateiRunter(id); if (!r.ok) continue;
      const m = r.meta || {};
      if (m.art === 'json') await filePut(id, JSON.parse(new TextDecoder().decode(r.buf)));
      else if (m.art === 'nurblob') await filePut(id, new Blob([r.buf], { type: m.type || '' }));
      else await filePut(id, { blob: new Blob([r.buf], { type: m.type || '' }), name: m.name || '', type: m.type || '' });
    }
  }

  /* ---------- Ablauf ---------- */
  function planen(ms) { clearTimeout(SY.tSync); SY.tSync = setTimeout(() => synchronisieren(), ms); }
  async function synchronisieren(manuell) {
    if (!live() || !SY.st || !SY.st.an) return;
    if (SY.laeuft) { SY.nochmal = true; return; }
    SY.laeuft = true; SY.fehler = ''; SY.schritt = T('Synchronisiere …', 'جاري التزامن …', 'Syncing …'); zeigen();
    try {
      verfolgen();
      for (let versuch = 0; versuch < 4; versuch++) {
        const R = await OH.syncHolen(); if (!R.ok) throw Object.assign(new Error(R.message), { fremd: R.fremd });
        const fern = R.vorhanden ? JSON.parse(R.daten) : null;
        const { out, konf, hier, dort, aend } = zusammen(fern);
        if (hier) { anwenden(out.daten); SY.lok.letzte = abbild(S); await DB.put('kv', stateKey(), S); neuZeichnen(); aenderungenMelden(aend, fern && fern.geraet); }
        if (fern) anzeigeUebernehmen(fern.anzeige);
        const anz = SY.st.mobil ? (fern && fern.anzeige) || null : anzeigeHier(), anzNeu = !SY.st.mobil && (!fern || h(fern.anzeige || null) !== h(anz));
        if (konf.length) konflikteMelden(konf);
        if (dort || !fern || anzNeu) {
          const doc = { v: 1, geraet: SY.st.geraet.id, zeit: new Date().toISOString(), daten: fernAbbild(), zeiten: out.zeiten, geloescht: out.geloescht, anzeige: anz };
          const w = await OH.syncSenden(JSON.stringify(doc), R.vorhanden ? R.version : '');
          if (w.veraltet) continue;
          if (!w.ok) throw new Error(w.message);
          SY.lok.version = w.version;
        } else SY.lok.version = R.version;
        SY.lok.basis = abbild(S); SY.lok.zeiten = out.zeiten; SY.lok.geloescht = out.geloescht; lokSpeichern();
        await dateienAbgleichen(R.dateien);
        SY.zuletzt = Date.now(); SY.st.zuletzt = new Date().toISOString();
        break;
      }
      if (manuell) toast(T('Synchronisiert', 'تمّ التزامن', 'Synced'));
    } catch (e) {
      SY.fehler = e.fremd ? T('Die Daten auf Google Drive gehören zu einem anderen Sync-Schlüssel.', 'البيانات على Google Drive تابعة لمفتاح تزامن مختلف.', 'The data on Google Drive belongs to a different sync key.') : String(e.message || e);
      if (window.ohMelden) window.ohMelden({ typ: 'system', title: T('Synchronisation fehlgeschlagen', 'فشل التزامن', 'Sync failed'), lines: [SY.fehler], link: '#/settings?tab=sync', key: 'sync-fehler-' + new Date().toISOString().slice(0, 13) });
    }
    SY.laeuft = false; SY.schritt = ''; zeigen();
    if (SY.nochmal) { SY.nochmal = false; planen(1500); }
  }
  function konflikteMelden(konf) {
    SY.lok.konflikte = konf.concat(SY.lok.konflikte || []).slice(0, 30); lokSpeichern();
    if (!window.ohMelden) return;
    const zeile = T('Die spätere Änderung wurde behalten. Die andere Fassung kannst du unter Einstellungen → Synchronisation wiederherstellen.', 'تمّ الاحتفاظ بالتعديل الأحدث. فيك ترجّع النسخة التانية من الإعدادات ← التزامن.', 'The later change was kept. You can restore the other version under Settings → Sync.');
    if (konf.length > 3) window.ohMelden({ typ: 'system', title: T(`${konf.length} Einträge auf zwei Geräten geändert`, `${konf.length} عناصر تغيّرت على جهازين`, `${konf.length} entries changed on two devices`), lines: [zeile], link: '#/settings?tab=sync', key: 'sync-k-' + konf[0].id });
    else for (const k of konf) window.ohMelden({ typ: 'system', title: T('Auf zwei Geräten geändert: ', 'تغيّر على جهازين: ', 'Changed on two devices: ') + k.titel, lines: [zeile], link: '#/settings?tab=sync', key: 'sync-k-' + k.id });
  }

  /* ---------- Wolke in der Kopfleiste ---------- */
  const WOLKE = '<svg class="i" viewBox="0 0 24 24"><path d="M7.2 18.5h9.9a4.1 4.1 0 0 0 .5-8.17A5.6 5.6 0 0 0 6.8 9.4a4.6 4.6 0 0 0 .4 9.1z"/><path class="sy-pf" d="M9.6 13.6l1.8 1.8 3.4-3.6"/></svg>';
  function knopf() {
    let b = document.getElementById('syncBtn'); if (b) return b;
    const bell = document.getElementById('bell'); if (!bell) return null;
    b = document.createElement('button'); b.id = 'syncBtn'; b.className = 'bell syncbtn'; b.innerHTML = WOLKE + '<span class="sydot"></span>';
    b.addEventListener('click', () => { location.hash = '#/settings?tab=sync'; });
    bell.before(b); return b;
  }
  function zeigen() {
    const b = knopf(); if (b) {
      const an = live() && SY.st && SY.st.an; b.style.display = an ? '' : 'none';
      b.classList.toggle('laeuft', SY.laeuft); b.classList.toggle('fehler', !!SY.fehler && !SY.laeuft);
      b.title = SY.laeuft ? SY.schritt : SY.fehler ? T('Synchronisation: ', 'التزامن: ', 'Sync: ') + SY.fehler : T('Synchronisiert', 'متزامن', 'Synced') + (SY.zuletzt ? ' · ' + zeit(SY.zuletzt) : '');
    }
    const s = document.getElementById('syncSek'); if (s) s.innerHTML = innen();
  }
  const zeit = t => new Date(t).toLocaleString(window.OH_LANG === 'en' ? 'en-GB' : 'de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const st = document.createElement('style');
  st.textContent = `.syncbtn{margin-right:-4px}.syncbtn .sy-pf{stroke:var(--ok,#3f8f5f)}.syncbtn .sydot{display:none;position:absolute;top:6px;right:6px;width:8px;height:8px;border-radius:50%;background:var(--danger,#c0392b)}
  .syncbtn.fehler .sydot{display:block}.syncbtn.fehler .sy-pf,.syncbtn.laeuft .sy-pf{display:none}.syncbtn.laeuft svg{animation:syDreh 1.6s linear infinite}
  @keyframes syDreh{0%{opacity:1}50%{opacity:.35}100%{opacity:1}}
  .sygeraet{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line)}.sygeraet>.grow{flex:1;min-width:0}.sygeraet:first-child{border-top:0}
  .syqr{display:block;width:320px;height:320px;max-width:100%;margin:10px auto;border-radius:14px;background:#fff;padding:8px}`;
  document.head.appendChild(st);

  /* ---------- Einstellungen → Synchronisation & Geräte ---------- */
  function innen() {
    if (typeof MODE !== 'undefined' && MODE !== 'live') return `<div class="card"><p class="small muted" style="margin:0">${T('Im Demo-Modus ist die Synchronisation aus. Sie gilt nur für deine echten Daten (Live).', 'بوضع التجربة التزامن مطفي. بيشتغل بس على بياناتك الحقيقية (Live).', 'Sync is off in demo mode. It only applies to your real data (Live).')}</p></div>`;
    const s = SY.st; if (!s) return `<div class="card"><p class="small muted">…</p></div>`;
    if (s.mobil) return mobilInnen(s);
    let hinweis = '';
    if (!s.google) hinweis = `<div class="banner" style="margin:0 0 12px">${T('Für die Synchronisation zuerst Google verbinden (Kalender, Google & KI).', 'للتزامن لازم تربط غوغل أول (الكاليندر وغوغل والذكاء).', 'Connect Google first (Calendar, Google & AI).')} <button class="btn sm" data-act="setTab" data-id="google">${T('Zu Google', 'لإعدادات غوغل', 'Go to Google')}</button></div>`;
    else if (!s.appdata) hinweis = `<div class="banner" style="margin:0 0 12px">${T('Neue Berechtigung nötig: Google einmal „Trennen“ und neu verbinden – dann darf Home Office seinen versteckten App-Ordner nutzen.', 'لازم إذن جديد: افصل غوغل مرة وحدة ورجاع اربطه – هيك Home Office بيقدر يستعمل مجلده المخفي.', 'New permission needed: disconnect Google once and reconnect – then Home Office may use its hidden app folder.')} <button class="btn sm" data-act="setTab" data-id="google">${T('Zu Google', 'لإعدادات غوغل', 'Go to Google')}</button></div>`;
    const bereit = s.google && s.appdata;
    const zust = SY.laeuft ? SY.schritt : SY.fehler ? `<span style="color:var(--danger)">${esc(SY.fehler)}</span>` : s.an ? T('Eingeschaltet', 'شغّال', 'On') + (s.zuletzt ? ' · ' + T('zuletzt ', 'آخر مرة ', 'last ') + zeit(s.zuletzt) : '') : T('Ausgeschaltet', 'مطفي', 'Off');
    const g = SY.geraete;
    const liste = !s.an ? '' : g === null ? `<p class="small muted">${T('Geräte werden geladen …', 'عم يحمّل الأجهزة …', 'Loading devices …')}</p>` :
      `<div class="sygeraet"><span class="bell" style="pointer-events:none">${icon('einstellungen')}</span><div class="grow"><b>${esc(s.geraet.name)}</b><div class="small muted">${T('Dieser Computer', 'هالكمبيوتر', 'This computer')}</div></div></div>` +
      g.map(x => `<div class="sygeraet"><span class="bell" style="pointer-events:none">${icon('handy')}</span><div class="grow"><b>${esc(x.name)}</b><div class="small muted">${x.art === 'tablet' ? T('Tablet', 'تابلت', 'Tablet') : T('Handy', 'موبايل', 'Phone')} · ${T('gekoppelt am ', 'مربوط من ', 'paired on ')}${zeit(x.seit)}</div></div><button class="btn sm dan" data-act="syncAbmelden" data-id="${esc(x.id)}">${T('Abmelden', 'فصل', 'Remove')}</button></div>`).join('') +
      (g.length ? '' : `<p class="small muted" style="margin:8px 0 0">${T('Noch kein Handy oder Tablet gekoppelt.', 'لسا ما في موبايل أو تابلت مربوط.', 'No phone or tablet paired yet.')}</p>`);
    const konf = (SY.lok && SY.lok.konflikte) || [];
    return `<div class="card"><h3>${icon('handy')}${T('Synchronisation mit Handy & Tablet', 'التزامن مع الموبايل والتابلت', 'Sync with phone & tablet')}</h3>${hinweis}
      <p class="small muted" style="margin-top:0">${T('Deine Daten liegen verschlüsselt im versteckten App-Ordner deines Google Drive. Google kann sie nicht lesen; der Schlüssel liegt nur auf deinen Geräten. Der Tresor wird nie übertragen.', 'بياناتك محفوظة مشفّرة بالمجلد المخفي بغوغل درايف تبعك. غوغل ما بيقدر يقراها، والمفتاح موجود بس على أجهزتك. الخزنة ما بتنبعت أبداً.', 'Your data is stored encrypted in the hidden app folder of your Google Drive. Google cannot read it; the key exists only on your devices. The vault is never transferred.')}</p>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="themesw">${[[1, T('Ein', 'شغّال', 'On')], [0, T('Aus', 'مطفي', 'Off')]].map(([v, l]) => `<button class="${!!s.an === !!v ? 'on' : ''}" data-act="syncSchalter" data-id="${v}" ${bereit || !v ? '' : 'disabled'}>${l}</button>`).join('')}</span>
      ${s.an ? `<button class="btn sm" data-act="syncJetzt" ${SY.laeuft ? 'disabled' : ''}>${icon('update')}${T('Jetzt synchronisieren', 'زامن هلق', 'Sync now')}</button>` : ''}<span class="small muted">${zust}</span></div></div>
      ${s.an ? `<div class="card"><h3>${icon('handy')}${T('Geräte', 'الأجهزة', 'Devices')}</h3><p class="small muted" style="margin-top:0">${T('Bis zu zwei Android-Geräte (Handy und Tablet) nutzen denselben Aktivierungsschlüssel wie dieser Computer.', 'لحد جهازين أندرويد (موبايل وتابلت) بيستعملوا نفس مفتاح التفعيل تبع هالكمبيوتر.', 'Up to two Android devices (phone and tablet) use the same activation key as this computer.')}</p>
        ${liste}<div style="margin-top:12px"><button class="btn pri" data-act="syncKoppeln">${icon('qr')}${T('Handy / Tablet koppeln', 'ربط موبايل / تابلت', 'Pair phone / tablet')}</button></div>
        <p class="small muted" style="margin:12px 0 0">${T('Die Android-App gibt es auf der ', 'تطبيق الأندرويد موجود على ', 'Get the Android app from the ')}<a href="https://github.com/laith3bew-commit/office-home/releases/latest" target="_blank">${T('Download-Seite', 'صفحة التنزيل', 'download page')}</a>.</p></div>` : ''}
      ${konf.length ? `<div class="card"><h3>${icon('achtung')}${T('Gleichzeitige Änderungen', 'تعديلات بنفس الوقت', 'Simultaneous changes')}</h3><p class="small muted" style="margin-top:0">${T('Diese Einträge wurden auf zwei Geräten geändert. Behalten wurde die spätere Änderung – hier kannst du die andere Fassung zurückholen.', 'هالعناصر تغيّرت على جهازين. انحفظ التعديل الأحدث – من هون فيك ترجّع النسخة التانية.', 'These entries were changed on two devices. The later change was kept – here you can bring back the other version.')}</p>
        ${konf.map(k => `<div class="sygeraet"><div class="grow"><b>${esc(k.titel)}</b><div class="small muted">${zeit(k.at)} · ${k.von === 'hier' ? T('Fassung von diesem Computer', 'النسخة من هالكمبيوتر', 'Version from this computer') : T('Fassung vom anderen Gerät', 'النسخة من الجهاز التاني', 'Version from the other device')}</div></div><button class="btn sm" data-act="syncKonfliktZurueck" data-id="${k.id}">${T('Diese Fassung wiederherstellen', 'رجّع هالنسخة', 'Restore this version')}</button><button class="btn sm" data-act="syncKonfliktWeg" data-id="${k.id}">${icon('schliessen')}</button></div>`).join('')}</div>` : ''}`;
  }
  // Handy/Tablet: immer an, gekoppelt mit einem Computer; Entkoppeln löscht die Kopie auf diesem Gerät
  function mobilInnen(s) {
    const zust = SY.laeuft ? SY.schritt : SY.fehler ? `<span style="color:var(--danger)">${esc(SY.fehler)}</span>` : T('Synchronisiert', 'متزامن', 'Synced') + (s.zuletzt ? ' · ' + zeit(s.zuletzt) : '');
    const konf = (SY.lok && SY.lok.konflikte) || [];
    return `<div class="card"><h3>${icon('handy')}${T('Verbunden mit deinem Computer', 'مربوط مع الكمبيوتر تبعك', 'Connected to your computer')}</h3>
      <div class="sygeraet"><span class="bell" style="pointer-events:none">${icon('einstellungen')}</span><div class="grow"><b>${esc(s.pcName || '')}</b><div class="small muted">${T('Computer', 'الكمبيوتر', 'Computer')}</div></div></div>
      <div class="sygeraet"><span class="bell" style="pointer-events:none">${icon('handy')}</span><div class="grow"><b>${esc(s.geraet.name)}</b><div class="small muted">${T('Dieses Gerät', 'هالجهاز', 'This device')}</div></div></div>
      <p class="small muted">${T('Deine Daten kommen verschlüsselt über dein Google Drive. Der Tresor bleibt am Computer.', 'بياناتك بتوصل مشفّرة عن طريق Google Drive تبعك. الخزنة بتضل عالكمبيوتر.', 'Your data arrives encrypted via your Google Drive. The vault stays on the computer.')}</p>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn sm" data-act="syncJetzt" ${SY.laeuft ? 'disabled' : ''}>${icon('update')}${T('Jetzt synchronisieren', 'زامن هلق', 'Sync now')}</button><span class="small muted">${zust}</span></div>
      <div style="margin-top:14px"><button class="btn sm dan" data-act="syncEntkoppeln">${T('Gerät entkoppeln', 'فصل هالجهاز', 'Unpair this device')}</button></div></div>
      ${konf.length ? `<div class="card"><h3>${icon('achtung')}${T('Gleichzeitige Änderungen', 'تعديلات بنفس الوقت', 'Simultaneous changes')}</h3>${konf.map(k => `<div class="sygeraet"><div class="grow"><b>${esc(k.titel)}</b><div class="small muted">${zeit(k.at)}</div></div><button class="btn sm" data-act="syncKonfliktZurueck" data-id="${k.id}">${T('Diese Fassung wiederherstellen', 'رجّع هالنسخة', 'Restore this version')}</button><button class="btn sm" data-act="syncKonfliktWeg" data-id="${k.id}">${icon('schliessen')}</button></div>`).join('')}</div>` : ''}`;
  }
  window.ohSync = { html: () => `<div id="syncSek">${innen()}</div>`, jetzt: () => synchronisieren(true), _intern: { zusammen, abbild, verfolgen, SY } };

  async function statusLaden() { try { SY.st = await OH.syncStatus(); } catch (e) {} zeigen(); }
  async function geraeteLaden() { if (!SY.st || !SY.st.an) return; const r = await OH.syncGeraete(); SY.geraete = r.ok ? r.liste : []; if (!r.ok) SY.fehler = r.message; zeigen(); }

  Object.assign(ACT, {
    async syncSchalter(d) {
      const an = d.id === '1'; let r = await OH.syncEin(an);
      if (!r.ok && r.fremd) {
        if (!(await ohFrage(T('Auf Google Drive liegen schon Home-Office-Daten mit einem anderen Schlüssel (z. B. von einer früheren Installation). Diese alten Daten löschen und neu beginnen?', 'على Google Drive في بيانات Home Office بمفتاح تاني (مثلاً من تثبيت قديم). بدك تمسح هالبيانات القديمة وتبلّش من جديد؟', 'Google Drive already holds Home Office data with a different key (e.g. from an earlier installation). Delete this old data and start over?'), { gefahr: true, ja: T('Löschen und neu beginnen', 'امسح وبلّش من جديد', 'Delete and start over') }))) return;
        r = await OH.syncNeuBeginnen(); if (r.ok) { SY.lok.basis = null; SY.lok.version = ''; lokSpeichern(); }
      }
      if (!r.ok) return ohHinweis(r.message);
      await statusLaden(); if (an) { await geraeteLaden(); synchronisieren(true); }
    },
    syncJetzt: () => synchronisieren(true),
    async syncAbmelden(d) {
      const x = (SY.geraete || []).find(g => g.id === d.id); if (!x) return;
      if (!(await ohFrage(T(`„${x.name}“ abmelden? Das Gerät wechselt beim nächsten Abgleich in den Demo-Modus.`, `بدك تفصل „${x.name}“؟ الجهاز رح يرجع لوضع التجربة بالتزامن الجاي.`, `Remove “${x.name}”? The device switches to demo mode at its next sync.`), { gefahr: true, ja: T('Abmelden', 'فصل', 'Remove') }))) return;
      const r = await OH.syncGeraetAbmelden(d.id); if (!r.ok) return ohHinweis(r.message); geraeteLaden();
    },
    syncKoppeln: () => koppeln(''),
    async syncEntkoppeln() {
      if (!window.ohMobil) return;
      if (!(await ohFrage(T('Dieses Gerät entkoppeln? Die Kopie deiner Daten auf diesem Gerät wird gelöscht – am Computer bleibt alles erhalten.', 'بدك تفصل هالجهاز؟ نسخة بياناتك على هالجهاز رح تنمسح – عالكمبيوتر كل شي بيضل.', 'Unpair this device? The copy of your data on this device will be deleted – everything stays on the computer.'), { gefahr: true, ja: T('Entkoppeln', 'فصل', 'Unpair') }))) return;
      window.ohMobil.entkoppeln(false);
    },
    syncKonfliktZurueck(d) {
      const k = (SY.lok.konflikte || []).find(x => x.id === d.id); if (!k) return;
      const L = S[k.key] = S[k.key] || [], i = L.findIndex(x => x.id === k.itemId);
      if (i >= 0) L[i] = k.verloren; else L.push(k.verloren);
      SY.lok.konflikte = SY.lok.konflikte.filter(x => x.id !== d.id); lokSpeichern(); save(); render(); toast(T('Fassung wiederhergestellt', 'رجعت النسخة', 'Version restored'));
    },
    syncKonfliktWeg(d) { SY.lok.konflikte = (SY.lok.konflikte || []).filter(x => x.id !== d.id); lokSpeichern(); zeigen(); }
  });

  /* ---------- Koppeln ---------- */
  let koppelFenster = null;
  function fenster(inhalt) {
    closeModal(); const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = `<div class="modal" style="width:min(480px,94vw)"><h3>${T('Handy / Tablet koppeln', 'ربط موبايل / تابلت', 'Pair phone / tablet')}</h3><div style="padding:0 22px 6px" id="syKoppel">${inhalt}</div><div class="acts"><span class="sp"></span><button class="btn" data-sy="zu">${T('Schließen', 'سكّر', 'Close')}</button></div></div>`;
    document.body.appendChild(bg); koppelFenster = bg;
    bg.addEventListener('click', e => { const b = e.target.closest('[data-sy]'); if (!b) return; if (b.dataset.sy === 'zu') { OH.syncKoppelnStop(); closeModal(); koppelFenster = null; } else if (b.dataset.sy === 'ersetze') koppeln(b.dataset.id); });
  }
  async function koppeln(ersetze) {
    const r = await OH.syncKoppeln(ersetze);
    if (!r.ok && r.voll) return fenster(`<p>${T('Es sind schon zwei Geräte gekoppelt. Welches soll abgemeldet werden?', 'في جهازين مربوطين. أي واحد بدك تفصل؟', 'Two devices are already paired. Which one should be removed?')}</p>` +
      r.liste.map(x => `<button class="btn" style="width:100%;justify-content:flex-start;margin:6px 0" data-sy="ersetze" data-id="${esc(x.id)}">${icon('handy')}${esc(x.name)} ${T('abmelden', 'افصل', 'remove')}</button>`).join(''));
    if (!r.ok) return ohHinweis(r.message);
    fenster(`<p class="small" style="margin-top:0">${T('Öffne Home Office auf dem Handy oder Tablet und scanne diesen Code. Beide Geräte müssen im selben WLAN sein.', 'افتح Home Office عالموبايل أو التابلت وصوّر هالكود. لازم الجهازين يكونوا على نفس الواي فاي.', 'Open Home Office on the phone or tablet and scan this code. Both devices must be on the same Wi-Fi.')}</p>
      <img class="syqr" src="${r.qr}" alt="QR"><p class="small muted" style="text-align:center">${T('Gültig 10 Minuten, nur einmal.', 'صالح 10 دقايق، ولمرة وحدة.', 'Valid for 10 minutes, once.')}</p>`);
  }
  if (OH.onSyncGekoppelt) OH.onSyncGekoppelt(g => {
    const box = document.getElementById('syKoppel');
    if (box) box.innerHTML = `<p style="text-align:center;font-size:16px">${icon('erledigt')} <b>${esc(g.name)}</b> ${T('ist gekoppelt.', 'انربط.', 'is paired.')}</p><p class="small muted" style="text-align:center">${T('Die Daten werden jetzt auf das Gerät übertragen.', 'البيانات عم تنتقل عالجهاز هلق.', 'The data is now being transferred to the device.')}</p>`;
    geraeteLaden(); synchronisieren();
  });

  /* ---------- Start ---------- */
  let gestartet = false;
  async function start() {
    if (gestartet) return; if (!window.OH_READY || !document.getElementById('bell')) return setTimeout(start, 500); gestartet = true;
    await lokLaden(); await statusLaden();
    if (SY.st && SY.st.an) { geraeteLaden(); planen(3000); }
    setInterval(() => synchronisieren(), 5 * 60000);
    window.addEventListener('focus', () => { if (Date.now() - SY.zuletzt > 60000) planen(800); });
    // Stand neu lesen, wenn die Einstellungen geöffnet werden (z. B. nach dem Neu-Verbinden mit Google – sonst bleibt „Ein“ gesperrt)
    window.addEventListener('hashchange', () => { if (/^#\/settings/.test(location.hash)) statusLaden(); });
    window.addEventListener('focus', () => { if (/^#\/settings/.test(location.hash)) statusLaden(); });
    // Wechsel Live/Demo: Hilfsdaten neu laden
    let zuletztModus = MODE;
    setInterval(async () => { if (MODE !== zuletztModus) { zuletztModus = MODE; if (MODE === 'live') { await lokLaden(); planen(2000); } zeigen(); } }, 1000);
  }
  start();
})();
