/* Home Office für Android – Oberfläche (Phase 2): Kopplungsbildschirm, untere Leiste mit „Mehr“, Zeile „Synchronisiert vor …“,
   Herunterziehen zum Synchronisieren. Läuft nur mit der Brücke (mobil-bruecke.js), am Ende von <body> eingesetzt. */
(() => {
  if (!window.ohMobil) return;
  const M = window.ohMobil;
  const spr = () => { const l = localStorage.getItem('oh-lang') || (navigator.language || 'de').slice(0, 2); return ['de', 'ar', 'en'].includes(l) ? l : 'de'; };
  const T = (de, ar, en) => ({ de, ar, en })[spr()] || de;
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ic = n => (typeof icon === 'function' ? icon(n) : '');

  /* ---------- Kopplungsbildschirm ---------- */
  let schirm = null, strom = null, laeuft = false;
  function kameraAus() { laeuft = false; if (strom) { strom.getTracks().forEach(t => t.stop()); strom = null; } }
  function schirmZeigen(art, info) {
    if (!schirm) { schirm = document.createElement('div'); schirm.id = 'mobKopp'; document.body.appendChild(schirm); }
    document.documentElement.setAttribute('dir', spr() === 'ar' ? 'rtl' : 'ltr');
    const logo = '<svg width="64" height="64" viewBox="0 0 200 200" aria-hidden="true"><rect x="6" y="6" width="188" height="188" rx="48" fill="#F4F0E8"/><path d="M84 64 V132 H124" fill="none" stroke="#1B2A44" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><circle cx="132" cy="70" r="10" fill="#4F6785"/></svg>';
    const nameStd = M.istTablet() ? T('Mein Tablet', 'التابلت تبعي', 'My tablet') : T('Mein Handy', 'موبايلي', 'My phone');
    const inaktiv = art === 'inaktiv';
    schirm.innerHTML = `<div class="mob-box">${logo}<h1>Home Office</h1>
      ${inaktiv ? `<p class="mob-t">${e(info || T('Der Computer ist nicht aktiviert.', 'الكمبيوتر مش مفعّل.', 'The computer is not activated.'))}</p>
        <p class="mob-s">${T('Aktiviere Home Office am Computer und kopple dieses Gerät danach neu.', 'فعّل Home Office عالكمبيوتر وبعدين اربط هالجهاز من جديد.', 'Activate Home Office on the computer, then pair this device again.')}</p>
        <button class="mob-btn" data-mk="neu">${T('Neu koppeln', 'ربط من جديد', 'Pair again')}</button>`
      : `<p class="mob-t">${T('Mit deinem Computer koppeln', 'اربط مع الكمبيوتر تبعك', 'Pair with your computer')}</p>
        <ol class="mob-s"><li>${T('Am Computer: Einstellungen → Synchronisation & Geräte → „Handy / Tablet koppeln“.', 'عالكمبيوتر: الإعدادات ← التزامن والأجهزة ← «ربط موبايل / تابلت».', 'On the computer: Settings → Sync & devices → “Pair phone / tablet”.')}</li>
          <li>${T('Beide Geräte im selben WLAN.', 'الجهازين على نفس الواي فاي.', 'Both devices on the same Wi-Fi.')}</li>
          <li>${T('Hier auf „Code scannen“ tippen und den QR-Code fotografieren.', 'كبوس هون «امسح الكود» وصوّر كود QR.', 'Tap “Scan code” here and point at the QR code.')}</li></ol>
        <label class="mob-l">${T('Name dieses Geräts', 'اسم هالجهاز', 'Name of this device')}<input id="mkName" maxlength="60" value="${e(nameStd)}"></label>
        <div class="mob-cam" id="mkCam" hidden><video id="mkVid" playsinline muted></video><span class="mob-rahmen"></span></div>
        <p class="mob-msg" id="mkMsg" role="status"></p>
        <button class="mob-btn" data-mk="scan" id="mkScan">${T('Code scannen', 'امسح الكود', 'Scan code')}</button>`}
      <p class="mob-fuss">${T('Deine Daten kommen verschlüsselt über dein eigenes Google Drive. Der Tresor bleibt am Computer.', 'بياناتك بتوصل مشفّرة عن طريق Google Drive تبعك. الخزنة بتضل عالكمبيوتر.', 'Your data arrives encrypted via your own Google Drive. The vault stays on the computer.')}</p></div>`;
    document.documentElement.classList.add('mobsperre');
  }
  const meldung = (t, fehler) => { const m = document.getElementById('mkMsg'); if (m) { m.textContent = t; m.classList.toggle('err', !!fehler); } };
  async function koppelnMit(text) {
    kameraAus(); document.getElementById('mkCam')?.setAttribute('hidden', '');
    meldung(T('Verbinde mit dem Computer …', 'عم يتصل بالكمبيوتر …', 'Connecting to the computer …'));
    const r = await M.koppeln(text, (document.getElementById('mkName') || {}).value,
      () => meldung(T('Warte auf Bestätigung am Computer …', 'ناطر الموافقة عالكمبيوتر …', 'Waiting for confirmation on the computer …')));
    if (!r.ok && r.abgelehnt) { meldung(T('Die Kopplung wurde am Computer abgelehnt.', 'انرفض الربط عالكمبيوتر.', 'The pairing was declined on the computer.'), true); const b = document.getElementById('mkScan'); if (b) b.disabled = false; return; }
    if (!r.ok) { meldung(T(r.message, r.message, r.message), true); const b = document.getElementById('mkScan'); if (b) b.disabled = false; return; }
    meldung(T(`Gekoppelt mit „${r.pcName}“. Daten werden geladen …`, `انربط مع «${r.pcName}». عم يحمّل البيانات …`, `Paired with “${r.pcName}”. Loading data …`));
    try { if (window.DB && DB.db) await DB.put('kv', 'mode', 'live'); } catch (x) {}
    setTimeout(() => { location.hash = '#/dashboard'; location.reload(); }, 900);
  }
  async function scannen() {
    const box = document.getElementById('mkCam'), v = document.getElementById('mkVid'), b = document.getElementById('mkScan');
    try { strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }); }
    catch (x) { return meldung(T('Kein Zugriff auf die Kamera. Bitte in den Android-Einstellungen erlauben.', 'ما في إذن للكاميرا. اسمح فيه من إعدادات أندرويد.', 'No camera access. Please allow it in the Android settings.'), true); }
    box.hidden = false; b.disabled = true; v.srcObject = strom; await v.play().catch(() => {}); laeuft = true;
    meldung(T('Halte die Kamera auf den QR-Code am Computer.', 'وجّه الكاميرا على كود QR عالكمبيوتر.', 'Point the camera at the QR code on the computer.'));
    // BarcodeDetector nur, wenn er QR wirklich kann (Fire-Tablets ohne Google-Dienste melden ihn, werfen aber bei detect()) – sonst jsQR
    let det = null; try { if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (x) {}
    const c = document.createElement('canvas'), cx = c.getContext('2d', { willReadFrequently: true });
    const runde = async () => {
      if (!laeuft) return;
      let text = '';
      try {
        if (det) { try { const f = await det.detect(v); text = f[0] ? f[0].rawValue : ''; } catch (x) { det = null; } }
        // jsQR liest unscharfe Kamerabilder verkleinert deutlich besser (Fire-Tablet: 1280 px nein, 400–480 px ja) → mehrere Größen probieren
        if (!text && v.videoWidth && window.jsQR) for (const g of [400, 480, 600, 800]) {
          const s = Math.min(1, g / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
          cx.drawImage(v, 0, 0, c.width, c.height); const q = window.jsQR(cx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
          if (q && q.data) { text = q.data; break; }
        }
      } catch (x) {}
      if (text && /^homeoffice:/.test(text)) return koppelnMit(text);
      setTimeout(runde, 120);
    };
    runde();
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-mk]'); if (!b) return;
    if (b.dataset.mk === 'scan') scannen();
    if (b.dataset.mk === 'neu') M.entkoppeln(false);
  });

  /* ---------- untere Leiste + „Mehr“ ---------- */
  const LEISTE = [['dashboard', 'dashboard', 'Übersicht', 'الرئيسية', 'Overview'], ['calendar', 'kalender', 'Kalender', 'الكاليندر', 'Calendar'], ['scan', 'scanner', 'Scannen', 'المسح', 'Scan'], ['finance', 'finanzen', 'Finanzen', 'المالية', 'Finances']];
  const route = () => (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'dashboard');
  const NAV_ZU = { case: 'cases', brief: 'letters' };
  /* ---------- Rechte (2.24): Gerät mit Profil sieht nur freigegebene Bereiche, „Ansehen“ = ohne Ändern ---------- */
  const ROUTE_BEREICH = { calendar: 'kalender', dienstplan: 'dienstplan', tasks: 'fristen', cases: 'vorgaenge', case: 'vorgaenge', documents: 'dokumente', letters: 'briefe', brief: 'briefe', finance: 'finanzen', assets: 'konten', contracts: 'vertraege', notes: 'notizen', contacts: 'adressbuch' };
  function recht(r) {
    const g = window.OH_GERAET; if (!g) return 'aendern';
    if (r === 'dashboard' || r === 'settings') return 'aendern';
    if (r === 'persons') return 'sehen';
    if (r === 'scan') return (g.rechte || {}).dokumente === 'aendern' ? 'aendern' : 'aus';
    const b = ROUTE_BEREICH[r]; return b ? ((g.rechte || {})[b] || 'aus') : 'aus';
  }
  window.ohMobilRecht = recht;
  const nurLesen = () => recht(route()) === 'sehen';
  function rechteAnwenden() {
    const r = route();
    if (recht(r) === 'aus') { location.hash = '#/dashboard'; return; }
    document.documentElement.classList.toggle('mob-nurlesen', nurLesen());
    document.querySelectorAll('#mobLeiste a[data-r]').forEach(a => { a.hidden = recht(a.dataset.r) === 'aus'; });
  }
  if (typeof window.openForm === 'function') {
    const altForm = window.openForm;
    window.openForm = function (o) {
      if (nurLesen()) o = Object.assign({}, o, { onDelete: null, saveLabel: T('Schließen', 'سكّر', 'Close'), onSave: () => {} });
      return altForm.call(this, o);
    };
  }
  window.addEventListener('hashchange', rechteAnwenden);
  window.addEventListener('oh-geraet-rechte', () => { rechteAnwenden(); document.getElementById('mobMehr')?.remove(); try { render(); } catch (x) {} });
  // Ansehen: alles, was ändert, ausblenden und zusätzlich Klicks abfangen (falls ein Knopf ohne passende Klasse durchrutscht)
  const AENDERN = /^(new|add|del|edit|toggle|dup|save|scan|auszug|ki|up|dpMal|calDone|calNew|ichHinzu|markeUpload)/;
  document.addEventListener('click', ev => {
    if (!nurLesen()) return;
    const b = ev.target.closest('#main [data-act], #main input[type=checkbox]'); if (!b) return;
    if (b.matches('input[type=checkbox]') || AENDERN.test(b.dataset.act || '')) { ev.preventDefault(); ev.stopImmediatePropagation(); if (typeof toast === 'function') toast(T('Nur ansehen – Ändern ist für dieses Gerät nicht freigegeben.', 'بس مشاهدة – التعديل مش مسموح لهالجهاز.', 'View only – changes are not allowed on this device.')); }
  }, true);
  const rst = document.createElement('style');
  rst.textContent = `#mobLeiste a[hidden]{display:none!important}
.mob-nurlesen #main .head .btn.pri,.mob-nurlesen #main a.btn[href="#/dienstplan"],${['new', 'add', 'del', 'edit', 'toggle', 'dup', 'save', 'scan', 'auszug', 'dpMal', 'calDone', 'calNew', 'markeUpload'].map(x => `.mob-nurlesen #main [data-act^="${x}"]`).join(',')}{display:none!important}
.mob-nurlesen #main input[type=checkbox]{pointer-events:none;opacity:.55}`;
  document.head.appendChild(rst);
  // Leon: Auf dem Handy gibt es keine eigenen Einstellungen – alles kommt vom Computer. Sichtbar bleibt nur Kopplung & Synchronisation.
  function einstellungenNurSync() {
    VIEWS.settings = () => `<div class="head"><div class="grow"><h1>Einstellungen</h1></div></div>
      <section class="setsec on mob-set" data-sec="sync"><h2>Synchronisation & Geräte</h2>
      <p class="sub small muted">${T('Alle Einstellungen, Daten und Dokumente kommen von deinem Computer. Ändern kannst du sie dort.', 'كل الإعدادات والبيانات والمستندات بتجي من الكمبيوتر تبعك، وبتعدّلها من هناك.', 'All settings, data and documents come from your computer. Change them there.')}</p>
      ${window.ohSync ? window.ohSync.html() : ''}
      <div class="card" id="mobUpd" data-s="${updSchluessel()}">${updHTML()}</div></section>`;
    AFTER.settings = () => { if (!UPD.geprueft) updPruefen(); };
    if (/^#\/settings/.test(location.hash)) try { render(); } catch (e) {}
  }

  /* ---------- App-Update (Leon: App erkennt neue Version und bietet Herunterladen + Installieren an) ----------
     2.23: Download-Ring (window.ohRing aus lade.js, nach „Download Ring“ aus UI Moments): Ring füllt sich → ✓ →
     Antippen öffnet die Android-Installation; Antippen während des Ladens bricht ab (Plugin: laden/abbrechen/oeffnen). */
  const REPO = 'laith3bew-commit/office-home';
  const UPD = { geprueft: false, laeuft: false, neu: null, fehler: '', prozent: 0, laden: false, fertig: false, erlaubnis: true, lauf: null };
  let updGen = 0;
  const vz = v => String(v || '').replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const neuer = (a, b) => { const x = vz(a), y = vz(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  const plugin = () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AppUpdate;
  function updHTML() {
    const ich = window.OH_MOBIL_VERSION || '';
    let z = `<h3>${ic('update')}${T('App-Update', 'تحديث التطبيق', 'App update')}</h3><p class="small muted">${T('Installierte Version', 'النسخة المثبّتة', 'Installed version')}: <b>${ich}</b></p>`;
    if (UPD.laeuft) z += `<p class="small">${T('Suche nach Updates …', 'عم دوّر على تحديث …', 'Checking for updates …')}</p>`;
    else if (UPD.fehler) z += `<p class="small" style="color:var(--c-out)">${UPD.fehler}</p>`;
    else if (UPD.neu) {
      z += `<p><b>${T('Neue Version verfügbar', 'في نسخة جديدة', 'New version available')}: ${UPD.neu.version}</b> <span class="small muted">(${Math.round(UPD.neu.groesse / 1048576 * 10) / 10} MB)</span></p>`;
      if (!UPD.erlaubnis) z += `<p class="small">${T('Android muss einmal erlauben, dass Home Office Updates installiert.', 'لازم تسمح لـ Home Office مرة وحدة إنو يثبّت تحديثات.', 'Android must allow Home Office to install updates once.')}</p><button class="btn" data-mu="erlaubnis">${T('Erlaubnis geben', 'اعطي الإذن', 'Grant permission')}</button> `;
      z += window.ohRing ? `<div class="updzeile">${window.ohRing.html(updRing())}<div class="updst small">${updStatus()}</div></div>`
        : UPD.laden ? `<p class="small">${T('Lade herunter', 'عم ينزّل', 'Downloading')} ${UPD.prozent >= 0 ? UPD.prozent + ' %' : '…'}</p><div class="mob-balken"><i style="width:${Math.max(0, UPD.prozent)}%"></i></div>`
        : `<button class="btn pri" data-mu="ring">${ic('update')}${T('Herunterladen und installieren', 'نزّل وثبّت', 'Download and install')}</button>`;
    } else if (UPD.geprueft) z += `<p class="small">${T('Die App ist auf dem neuesten Stand.', 'التطبيق محدّث لآخر نسخة.', 'The app is up to date.')}</p>`;
    if (!UPD.laeuft) z += ` <button class="btn" data-mu="pruefen"${UPD.laden ? ' hidden' : ''}>${T('Nach Updates suchen', 'دوّر على تحديث', 'Check for updates')}</button>`;
    return z;
  }
  function updRing() {
    const z = UPD.fertig ? 'done' : UPD.laden ? 'loading' : 'idle';
    return { zustand: z, prozent: Math.max(0, UPD.prozent), data: ' data-mu="ring"', label: T('Herunterladen', 'نزّل', 'Download'),
      titel: z === 'idle' ? T('Update herunterladen', 'نزّل التحديث', 'Download update') : z === 'loading' ? T('Lädt … Antippen bricht ab', 'عم ينزل … كبسة بتلغي', 'Downloading … tap to cancel')
        : T('Fertig – Antippen installiert', 'جاهز – كبسة بتثبّت', 'Ready – tap to install') };
  }
  function updStatus() {
    if (UPD.fertig) return T('Fertig – tippe auf ✓, dann fragt Android nach der Installation.', 'خلص – اكبس على ✓ وبعدين أندرويد بيسألك عن التثبيت.', 'Done – tap ✓ and Android will ask to install.');
    if (UPD.laden) return `${T('Lädt …', 'عم ينزل …', 'Downloading …')} ${Math.max(0, UPD.prozent)} %<br><span class="muted">${T('Antippen bricht ab', 'كبسة عالحلقة بتلغي', 'Tap the ring to cancel')}</span>`;
    return '';
  }
  // Ring und Text an Ort und Stelle ändern (sonst springt der Ring bei jedem Prozent neu herein)
  function updSchluessel() { return [UPD.laeuft, UPD.fehler, UPD.neu ? UPD.neu.version : '', UPD.erlaubnis, UPD.geprueft, !!window.ohRing].join('|'); }
  function updZeigen() {
    const k = document.getElementById('mobUpd'); if (!k) return;
    const sl = updSchluessel(), r = k.querySelector('.ohring'), st = k.querySelector('.updst');
    if (r && st && window.ohRing && k.dataset.s === sl) {
      window.ohRing.setzen(r, updRing()); st.innerHTML = updStatus();
      const pr = k.querySelector('[data-mu=pruefen]'); if (pr) pr.hidden = UPD.laden;
      return;
    }
    k.dataset.s = sl; k.innerHTML = updHTML();
  }
  async function updPruefen(still) {
    if (UPD.laeuft || UPD.laden) return; UPD.laeuft = true; UPD.fehler = ''; updZeigen();
    const vorher = UPD.neu && UPD.neu.version;
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=15`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      let best = null;
      for (const rel of await r.json()) {
        if (rel.draft || rel.prerelease) continue;
        const a = (rel.assets || []).find(x => /^HomeOffice-Android-.*\.apk$/i.test(x.name)); if (!a) continue;
        const v = rel.tag_name.replace(/^v/, '');
        if (!best || neuer(v, best.version)) best = { version: v, url: a.browser_download_url, groesse: a.size };
      }
      UPD.neu = best && neuer(best.version, window.OH_MOBIL_VERSION) ? best : null;
      if (!UPD.neu || UPD.neu.version !== vorher) { UPD.fertig = false; UPD.prozent = 0; } // ✓ gilt nur für die geladene Version
      const p = plugin(); if (UPD.neu && p) UPD.erlaubnis = (await p.darfInstallieren()).erlaubt;
      if (UPD.neu && window.ohMelden) window.ohMelden({ typ: 'system', title: T('App-Update verfügbar: ', 'في تحديث للتطبيق: ', 'App update available: ') + UPD.neu.version, lines: [T('Einstellungen → Herunterladen und installieren', 'الإعدادات ← نزّل وثبّت', 'Settings → Download and install')], link: '#/settings', key: 'app-upd-' + UPD.neu.version });
    } catch (e) { if (!still) UPD.fehler = T('Update-Suche fehlgeschlagen', 'ما زبط البحث عن تحديث', 'Update check failed') + ' (' + e.message + ')'; }
    UPD.laeuft = false; UPD.geprueft = true; updZeigen();
  }
  async function updLaden() {
    const p = plugin(); if (!p || !UPD.neu || UPD.laden) return;
    if (!(await p.darfInstallieren()).erlaubt) { UPD.erlaubnis = false; updZeigen(); return p.erlaubnisOeffnen(); }
    const gen = ++updGen;
    UPD.erlaubnis = true; UPD.laden = true; UPD.fertig = false; UPD.prozent = 0; UPD.fehler = ''; updZeigen();
    if (UPD.lauf) { try { await UPD.lauf; } catch (e) {} } // ein gerade abgebrochener Lauf muss erst enden
    if (gen !== updGen) return;
    if (typeof p.laden !== 'function') { // ältere native Seite: laden und sofort installieren
      try { await p.installieren({ url: UPD.neu.url }); } catch (e) { UPD.fehler = T('Download fehlgeschlagen', 'ما زبط التنزيل', 'Download failed') + ' (' + (e.message || e) + ')'; }
      UPD.laden = false; updZeigen(); return;
    }
    const h = await p.addListener('fortschritt', e => { if (gen === updGen && UPD.laden) { UPD.prozent = e.prozent; updZeigen(); } });
    let ok = false, fehler = null;
    UPD.lauf = p.laden({ url: UPD.neu.url });
    try { await UPD.lauf; ok = true; } catch (e) { fehler = e; }
    h.remove();
    if (gen !== updGen) return; // abgebrochen – updAbbrechen hat schon aufgeräumt
    UPD.lauf = null; UPD.laden = false;
    if (ok) { UPD.fertig = true; UPD.prozent = 100; }
    else if (!fehler || fehler.code !== 'ABGEBROCHEN') { UPD.prozent = 0; UPD.fehler = T('Download fehlgeschlagen', 'ما زبط التنزيل', 'Download failed') + ' (' + ((fehler && fehler.message) || fehler) + ')'; }
    updZeigen();
  }
  async function updAbbrechen() {
    const p = plugin(); if (!p || !UPD.laden) return;
    updGen++; UPD.laden = false; UPD.prozent = 0; updZeigen();
    try { await p.abbrechen(); } catch (e) {}
  }
  async function updOeffnen() {
    const p = plugin(); if (!p || !UPD.fertig) return;
    if (!(await p.darfInstallieren()).erlaubt) { UPD.erlaubnis = false; updZeigen(); return p.erlaubnisOeffnen(); }
    try { await p.oeffnen(); }
    catch (e) { UPD.fertig = false; UPD.prozent = 0; UPD.fehler = T('Installation nicht möglich', 'ما زبط التثبيت', 'Installation not possible') + ' (' + (e.message || e) + ')'; updZeigen(); }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mu]'); if (!b) return;
    const a = b.dataset.mu;
    if (a === 'pruefen') updPruefen();
    else if (a === 'ring') { if (UPD.fertig) updOeffnen(); else if (UPD.laden) updAbbrechen(); else updLaden(); }
    else if (a === 'erlaubnis') { const p = plugin(); if (p) p.erlaubnisOeffnen(); }
  });
  // Nach der Rückkehr aus den Android-Einstellungen Erlaubnis neu lesen
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && UPD.neu && plugin()) { UPD.erlaubnis = (await plugin().darfInstallieren()).erlaubt; updZeigen(); } });

  /* ---------- Tabellen als Karten (Leon) ---------- */
  // Jede Zelle bekommt die Spaltenüberschrift als data-l; das CSS zeigt hochkant jede Zeile als Karte.
  function tabellenKarten(root) {
    for (const t of root.querySelectorAll('table.t:not([data-mob])')) {
      t.dataset.mob = '1';
      const rows = [...t.rows]; if (!rows.length) continue;
      const kopf = rows.find(r => r.querySelector('th')); if (!kopf) continue;
      kopf.classList.add('mob-kopf');
      const titel = [...kopf.cells].map(c => c.textContent.trim());
      // Titelspalte = oben in der Karte (sonst die erste Spalte)
      let ti = titel.findIndex(x => /^(Titel|Name|Bezeichnung|Anbieter|Vorgang|Betreff|Empfänger|العنوان|الاسم|Title|Name|Provider|Case|Subject)/i.test(x)); if (ti < 0) ti = 0;
      for (const r of rows) { if (r === kopf) continue; [...r.cells].forEach((c, i) => { if (i === ti) c.classList.add('mob-titel'); else if (titel[i] && !c.hasAttribute('data-l')) c.setAttribute('data-l', titel[i]); }); }
    }
  }
  function tabellenBeobachten() {
    const main = document.getElementById('main'); if (!main) return;
    tabellenKarten(main);
    new MutationObserver(() => tabellenKarten(main)).observe(main, { childList: true, subtree: true });
    const modal = () => { const m = document.getElementById('modal'); if (m) tabellenKarten(m); };
    new MutationObserver(modal).observe(document.body, { childList: true });
  }

  /* ---------- Erinnerungen (Leon: wie am Computer, plus Überblick am Morgen) ---------- */
  window.ohMobilMorgen = () => {
    if (typeof calItems !== 'function' || typeof MODE === 'undefined' || MODE !== 'live') return [];
    const out = [], heute = today();
    for (let i = 0; i < 7; i++) {
      const tag = dshift(heute, i), at = new Date(tag + 'T08:00').getTime();
      const items = calItems(tag, tag, true).filter(x => !x.done && x.kind !== 'zahlung');
      const ueber = (S.tasks || []).filter(t => !t.done && t.due && t.due < tag).length;
      if (!items.length && !ueber) continue;
      const nT = items.filter(x => x.kind === 'termin').length, nF = items.length - nT;
      const teile = [];
      if (nT) teile.push(T(`${nT} Termin${nT > 1 ? 'e' : ''}`, `${nT} موعد`, `${nT} appointment${nT > 1 ? 's' : ''}`));
      if (nF) teile.push(T(`${nF} Frist${nF > 1 ? 'en' : ''}`, `${nF} مهلة`, `${nF} deadline${nF > 1 ? 's' : ''}`));
      if (ueber) teile.push(T(`${ueber} überfällig`, `${ueber} متأخرة`, `${ueber} overdue`));
      out.push({ id: 'morgen|' + tag, at, title: T('Heute: ', 'اليوم: ', 'Today: ') + teile.join(', '), body: items.slice(0, 3).map(x => x.title).join(' · '), link: nF || ueber ? '#/tasks' : '#/calendar' });
    }
    return out;
  };
  function erinnerungenStarten() {
    if (typeof schedReminders !== 'function') return;
    let stand = 0;
    const planen = () => { try { schedReminders(); } catch (e) {} };
    setTimeout(planen, 4000); setInterval(planen, 30 * 60 * 1000);
    // nach jedem Sync neu planen (übernommene Daten laufen nicht über save())
    setInterval(() => { const SY = window.ohSync && window.ohSync._intern.SY; if (SY && SY.zuletzt && SY.zuletzt !== stand) { stand = SY.zuletzt; planen(); } }, 2000);
  }

  function leisteBauen() {
    if (document.getElementById('mobLeiste')) return;
    const n = document.createElement('nav'); n.id = 'mobLeiste'; n.className = 'no-i18n';
    n.innerHTML = LEISTE.map(([r, i, de, ar, en]) => `<a href="#/${r}" data-r="${r}">${ic(i)}<span>${T(de, ar, en)}</span></a>`).join('') +
      `<button type="button" data-r="mehr" id="mobMehrBtn"><svg class="i" viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/></svg><span>${T('Mehr', 'المزيد', 'More')}</span></button>`;
    document.body.appendChild(n);
    n.querySelector('#mobMehrBtn').addEventListener('click', mehr);
    markieren();
  }
  function markieren() {
    const r = NAV_ZU[route()] || route(), inLeiste = LEISTE.some(x => x[0] === r);
    document.querySelectorAll('#mobLeiste [data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === r || (a.dataset.r === 'mehr' && !inLeiste)));
  }
  function mehr() {
    const alt = document.getElementById('mobMehr'); if (alt) return alt.remove();
    const nav = (window.NAV || (typeof NAV !== 'undefined' ? NAV : [])), drin = new Set(LEISTE.map(x => x[0]));
    let h = ''; for (const x of nav) { if (x.grp) h += `<div class="mmgrp">${e(x.grp)}</div>`; else if (!drin.has(x.r) && recht(x.r) !== 'aus') h += `<a href="#/${x.r}">${ic(x.i)}<span>${e(x.l)}</span></a>`; }
    const s = document.createElement('div'); s.id = 'mobMehr';
    s.innerHTML = `<div class="mmbox"><span class="mmgriff"></span>${h.replace(/(<div class="mmgrp">[^<]*<\/div>)(?=<div class="mmgrp">|$)/g, '')}</div>`;
    s.addEventListener('click', ev => { if (ev.target === s || ev.target.closest('a')) s.remove(); });
    document.body.appendChild(s);
  }
  window.addEventListener('hashchange', () => { markieren(); document.getElementById('mobMehr')?.remove(); });

  /* ---------- Übersicht: „Synchronisiert vor …“ und Herunterziehen ---------- */
  function vorWann(t) {
    if (!t) return T('noch nie', 'ولا مرة', 'never');
    const m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
    if (m < 1) return T('gerade eben', 'هلق', 'just now');
    if (m < 60) return T(`vor ${m} Min.`, `من ${m} دقيقة`, `${m} min ago`);
    const h = Math.round(m / 60); if (h < 24) return T(`vor ${h} Std.`, `من ${h} ساعة`, `${h} h ago`);
    return new Date(t).toLocaleDateString(spr() === 'en' ? 'en-GB' : 'de-DE');
  }
  function syncZeile() {
    if (route() !== 'dashboard') return;
    const main = document.getElementById('main'); if (!main) return;
    const SY = window.ohSync && window.ohSync._intern && window.ohSync._intern.SY; if (!SY) return;
    let z = document.getElementById('mobSync');
    if (!z || z.parentNode !== main) { z = document.createElement('div'); z.id = 'mobSync'; z.className = 'no-i18n'; main.prepend(z); }
    const t = SY.zuletzt ? new Date(SY.zuletzt).toISOString() : (SY.st && SY.st.zuletzt);
    const txt = SY.laeuft ? T('Synchronisiere …', 'جاري التزامن …', 'Syncing …') : SY.fehler ? SY.fehler : T('Synchronisiert ', 'آخر تزامن ', 'Synced ') + vorWann(t);
    const neu = `${ic('update')}<span>${e(txt)}</span>`; if (z.innerHTML !== neu) z.innerHTML = neu; z.classList.toggle('err', !!SY.fehler && !SY.laeuft);
  }
  function ziehen() {
    const main = document.getElementById('main'); if (!main || main.dataset.zieh) return; main.dataset.zieh = '1';
    let y0 = null, dy = 0; const ind = document.createElement('div'); ind.id = 'mobZieh'; ind.innerHTML = ic('update'); document.body.appendChild(ind);
    main.addEventListener('touchstart', ev => { y0 = main.scrollTop <= 0 && !document.getElementById('modal') ? ev.touches[0].clientY : null; dy = 0; }, { passive: true });
    main.addEventListener('touchmove', ev => { if (y0 === null) return; dy = Math.max(0, ev.touches[0].clientY - y0); ind.style.transform = `translate(-50%, ${Math.min(dy, 110) - 50}px) rotate(${dy * 3}deg)`; ind.style.opacity = Math.min(1, dy / 80); }, { passive: true });
    main.addEventListener('touchend', () => { if (y0 !== null && dy > 80 && window.ohSync) window.ohSync.jetzt(); y0 = null; ind.style.transform = ''; ind.style.opacity = 0; });
  }

  /* ---------- Start ---------- */
  async function start() {
    if (!(await M.gekoppelt())) return schirmZeigen('koppeln');
    const L = await window.officeHome.lizenzStatus();
    if (!L.aktiv) return schirmZeigen('inaktiv', L.fehler);
    const warten = () => { if (!window.OH_READY || !document.getElementById('main')) return setTimeout(warten, 300); einstellungenNurSync(); leisteBauen(); rechteAnwenden(); setTimeout(() => updPruefen(true), 8000); tabellenBeobachten(); erinnerungenStarten(); ziehen(); syncZeile(); setInterval(syncZeile, 1500); };
    warten();
  }
  start();
})();
