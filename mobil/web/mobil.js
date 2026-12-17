/* Home Office für Android und iPhone (Web-App) – Oberfläche (Phase 2): Kopplungsbildschirm, untere Leiste mit „Mehr“, Zeile „Synchronisiert vor …“,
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
      : M.web ? iphoneSchirm()
      : `<p class="mob-t">${T('Mit deinem Computer koppeln', 'اربط مع الكمبيوتر تبعك', 'Pair with your computer')}</p>
        <ol class="mob-s"><li>${T('Am Computer: Einstellungen → Synchronisation & Geräte → „Handy / Tablet koppeln“.', 'عالكمبيوتر: الإعدادات ← التزامن والأجهزة ← «ربط موبايل / تابلت».', 'On the computer: Settings → Sync & devices → “Pair phone / tablet”.')}</li>
          <li>${T('Beide Geräte im selben WLAN.', 'الجهازين على نفس الواي فاي.', 'Both devices on the same Wi-Fi.')}</li>
          <li>${T('Hier auf „Code scannen“ tippen und den QR-Code fotografieren.', 'كبوس هون «امسح الكود» وصوّر كود QR.', 'Tap “Scan code” here and point at the QR code.')}</li></ol>
        <label class="mob-l">${T('Name dieses Geräts', 'اسم هالجهاز', 'Name of this device')}<input id="mkName" maxlength="60" value="${e(nameStd)}"></label>
        <div class="mob-cam" id="mkCam" hidden><video id="mkVid" playsinline muted></video><span class="mob-rahmen"></span></div>
        <p class="mob-msg" id="mkMsg" role="status"></p>
        <button class="mob-btn" data-mk="scan" id="mkScan">${T('Code scannen', 'امسح الكود', 'Scan code')}</button>`}
      ${M.web ? '' : `<div class="mob-koppupd" id="mobUpd" data-s="">${updHTML()}</div>`}
      <p class="mob-fuss">${T('Deine Daten kommen verschlüsselt über dein eigenes Google Drive. Der Tresor bleibt am Computer.', 'بياناتك بتوصل مشفّرة عن طريق Google Drive تبعك. الخزنة بتضل عالكمبيوتر.', 'Your data arrives encrypted via your own Google Drive. The vault stays on the computer.')}</p></div>`;
    document.documentElement.classList.add('mobsperre');
    if (!UPD.geprueft) setTimeout(() => updPruefen(true), 600);
  }
  // 2.25: iPhone/iPad (Web-App). Mit Link aus dem QR-Code: in Safari erst zum Home-Bildschirm hinzufügen (eigener, dauerhafter Speicher), dort koppeln.
  function iphoneSchirm() {
    const link = M.linkCode();
    if (link && !M.standalone()) return `<p class="mob-t">${T('Fast geschafft!', 'قربنا نخلص!', 'Almost done!')}</p>
        <ol class="mob-s"><li>${T('Tippe unten auf „Teilen“', 'اكبس تحت على «مشاركة»', 'Tap “Share” below')} <span class="mob-teilen" aria-hidden="true">⬆</span></li>
          <li>${T('Wähle „Zum Home-Bildschirm“ und tippe auf „Hinzufügen“.', 'اختار «إضافة إلى الشاشة الرئيسية» وكبوس «إضافة».', 'Choose “Add to Home Screen” and tap “Add”.')}</li>
          <li>${T('Öffne Home Office über das neue Symbol. Die Kopplung passiert dort automatisch.', 'افتح Home Office من الأيقونة الجديدة. الربط بيصير هناك لحالو.', 'Open Home Office from the new icon. Pairing happens there automatically.')}</li></ol>
        <p class="mob-msg" id="mkMsg" role="status"></p>
        <button class="mob-btn mob-btn2" data-mk="hier">${T('Lieber hier in Safari benutzen', 'بفضّل استعملو هون بـ Safari', 'Use it here in Safari instead')}</button>
        <p class="mob-fuss">${T('Tipp: Über das Symbol auf dem Home-Bildschirm bleiben deine Daten dauerhaft gespeichert. Safari löscht Daten von Webseiten, die man länger nicht öffnet.', 'نصيحة: من الأيقونة عالشاشة الرئيسية بياناتك بتضل محفوظة. Safari بيمحي بيانات المواقع اللي ما بتنفتح لفترة.', 'Tip: via the Home Screen icon your data stays stored. Safari deletes data of websites that are not opened for a while.')}</p>`;
    if (link) { setTimeout(() => koppelnLinkJetzt(), 50); return `<p class="mob-t">${T('Koppeln …', 'عم يربط …', 'Pairing …')}</p><p class="mob-msg" id="mkMsg" role="status"></p>`; }
    return `<p class="mob-t">${T('Mit deinem Computer koppeln', 'اربط مع الكمبيوتر تبعك', 'Pair with your computer')}</p>
        <ol class="mob-s"><li>${T('Am Computer: Einstellungen → Synchronisation & Geräte → „iPhone / iPad koppeln“.', 'عالكمبيوتر: الإعدادات ← التزامن والأجهزة ← «ربط آيفون / آيباد».', 'On the computer: Settings → Sync & devices → “Pair iPhone / iPad”.')}</li>
          <li>${T('Den QR-Code mit der Kamera des iPhones scannen und den Link öffnen.', 'صوّر كود QR بكاميرا الآيفون وافتح الرابط.', 'Scan the QR code with the iPhone camera and open the link.')}</li></ol>
        ${M.standalone() ? `<p class="mob-fuss">${T('Dieses Symbol wurde ohne Kopplung angelegt. Entferne es vom Home-Bildschirm, scanne den QR-Code neu und tippe in Safari gleich auf „Teilen“ → „Zum Home-Bildschirm“. Oder: QR-Code mit der Kamera scannen, auf den gelben Link lange drücken → „Link kopieren“ und hier unten einfügen.', 'هالأيقونة انعملت بدون ربط. شيلها من الشاشة الرئيسية، صوّر كود QR من جديد وبـ Safari اكبس دغري «مشاركة» ← «إضافة إلى الشاشة الرئيسية». أو: صوّر الكود بالكاميرا، اضغط مطوّل عالرابط الأصفر ← «نسخ الرابط» والصقو هون تحت.', 'This icon was added without pairing. Remove it from the Home Screen, scan the QR code again and in Safari tap “Share” → “Add to Home Screen” right away. Or: scan the QR code with the camera, long-press the yellow link → “Copy Link” and paste it below.')}</p>` : ''}
        <details class="mob-s"${M.standalone() ? ' open' : ''}><summary>${T('Link von Hand einfügen', 'لصق الرابط يدوياً', 'Paste the link by hand')}</summary>
          <textarea id="mkLink" rows="3" style="width:100%;margin-top:8px" placeholder="https://…#k=…"></textarea>
          <button class="mob-btn" data-mk="link" style="margin-top:8px">${T('Koppeln', 'اربط', 'Pair')}</button></details>
        <p class="mob-msg" id="mkMsg" role="status"></p>`;
  }
  async function koppelnLinkJetzt(text) {
    meldung(T('Koppeln …', 'عم يربط …', 'Pairing …'));
    const r = await M.koppelnLink(text || M.linkCode());
    if (!r.ok) return meldung(T(r.message, 'ما زبط الربط. اعمل كود QR جديد عالكمبيوتر.', r.message), true);
    meldung(T(`Gekoppelt mit „${r.pcName}“. Daten werden geladen …`, `انربط مع «${r.pcName}». عم يحمّل البيانات …`, `Paired with “${r.pcName}”. Loading data …`));
    try { if (window.DB && DB.db) await DB.put('kv', 'mode', 'live'); } catch (x) {}
    setTimeout(() => { location.hash = '#/dashboard'; location.reload(); }, 900);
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
    catch (x) { return meldung(T(M.web ? 'Kein Zugriff auf die Kamera. Bitte in den iPhone-Einstellungen erlauben.' : 'Kein Zugriff auf die Kamera. Bitte in den Android-Einstellungen erlauben.', 'ما في إذن للكاميرا. اسمح فيه من إعدادات أندرويد.', 'No camera access. Please allow it in the Android settings.'), true); }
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
    if (b.dataset.mk === 'hier') koppelnLinkJetzt();
    if (b.dataset.mk === 'link') koppelnLinkJetzt((document.getElementById('mkLink') || {}).value || '');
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
    if (r === 'scan') return (g.rechte || {}).scanner === 'aus' ? 'aus' : 'aendern'; // 2.24: Scans gehen als PDF an den Computer, nicht in die Dokumente des Geräts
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
      <div class="card mob-sprache"><h3>${ic('sprache') || ic('einstellungen')}${T('Sprache', 'اللغة', 'Language')}</h3>
        <p class="small muted" style="margin-top:0">${T('Die Sprache kommt vom Computer. Hier kannst du sie nur für dieses Gerät ändern.', 'اللغة بتجي من الكمبيوتر. من هون فيك تغيّرها لهالجهاز بس.', 'The language comes from the computer. Here you can change it for this device only.')}</p>
        <select id="mobSprache">${[['', T('Wie am Computer', 'متل الكمبيوتر', 'Same as computer')], ['de', 'Deutsch'], ['en', 'English'], ['ar', 'العربية']].map(([v, l]) => `<option value="${v}" ${(localStorage.getItem('oh-lang-lokal') || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      ${window.ohSync ? window.ohSync.html() : ''}
      <div class="card" id="mobUpd" data-s="${updSchluessel()}">${updHTML()}</div></section>`;
    AFTER.settings = () => {
      if (!UPD.geprueft) updPruefen();
      const sel = document.getElementById('mobSprache'); if (sel) sel.addEventListener('change', () => {
        if (sel.value) { localStorage.setItem('oh-lang-lokal', sel.value); localStorage.setItem('oh-lang', sel.value); }
        else { localStorage.removeItem('oh-lang-lokal'); const pc = localStorage.getItem('oh-lang-pc'); if (pc) localStorage.setItem('oh-lang', pc); }
        localStorage.setItem('oh-lang-gewaehlt', '1'); location.reload();
      });
    };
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
    if (M.web) return `<h3>${ic('update')}${T('Updates', 'التحديثات', 'Updates')}</h3><p class="small">${T('Die Web-App aktualisiert sich von selbst, sobald eine neue Version erscheint. Version', 'تطبيق الويب بيتحدّث لحالو لما تطلع نسخة جديدة. النسخة', 'The web app updates itself when a new version is released. Version')} ${e(window.OH_MOBIL_VERSION || '')}</p>`;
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
    if (M.web) { UPD.geprueft = true; return; }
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

  /* ---------- Scannen (2.24, Leon): Seiten fotografieren → ein PDF → über Google Drive an den Computer (Zielordner + Scanner-Stapel) ---------- */
  const SC = { seiten: [], pdfs: [], titel: '', person: '', sendet: false }; // pdfs (Leon 17.12.2026): fertige PDF-Dateien, gehen unverändert je als eigenes Dokument an den Computer
  const pdfSeiten = u8 => { try { const t = new TextDecoder('latin1').decode(u8); return (t.match(/\/Type\s*\/Page(?!s)/g) || []).length; } catch (x) { return 0; } }; // 0 = unbekannt (komprimierte PDF)
  const ohneEndung = n => String(n || '').replace(/\.pdf$/i, '');
  const scId = () => Math.random().toString(36).slice(2, 10);
  async function seiteVerarbeiten(datei) {
    let bmp = await createImageBitmap(datei);
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    let c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    let q = null; try { q = typeof detectQuad === 'function' ? detectQuad(c) : null; } catch (e) {}
    const s = { id: scId(), orig: c, quad: q, roh: c, rot: 0, mode: 'farbdok', url: '' }; zuschneiden(s); await seiteZeichnen(s); return s;
  }
  function zuschneiden(s) { s.roh = s.orig; try { if (s.quad && typeof warp === 'function') s.roh = warp(s.orig, s.quad); } catch (e) { s.roh = s.orig; } }
  const ganz = c => [[0, 0], [c.width, 0], [c.width, c.height], [0, c.height]];
  // Ecken-Editor (2.24.2): automatisch erkannte Ecken als Rahmen, mit dem Finger verschiebbar
  function ecken(s) {
    return new Promise(fertig => {
      const c = s.orig; let q = (s.quad || ganz(c)).map(p => p.slice());
      const bg = document.createElement('div'); bg.id = 'mobEcken'; bg.className = 'mob-ecken no-i18n';
      bg.innerHTML = `<div class="mob-eckenkopf"><b>${T('Ecken prüfen', 'تأكد من الزوايا', 'Check corners')}</b><span class="small">${T('Ziehe die Punkte auf die Ecken des Blattes.', 'اسحب النقاط على زوايا الورقة.', 'Drag the dots onto the corners of the sheet.')}</span></div>
        <div class="mob-eckenbild"><canvas></canvas><svg></svg></div>
        <div class="mob-eckenknoepfe"><button class="btn sm" data-e="auto">${T('Automatisch', 'تلقائي', 'Automatic')}</button><button class="btn sm" data-e="ganz">${T('Ganzes Bild', 'الصورة كاملة', 'Whole image')}</button>
          <button class="btn sm" data-e="nein">${T('Abbrechen', 'إلغاء', 'Cancel')}</button><button class="btn pri sm" data-e="ok">${T('Übernehmen', 'تمام', 'Apply')}</button></div>`;
      document.body.appendChild(bg);
      const box = bg.querySelector('.mob-eckenbild'), cv = bg.querySelector('canvas'), svg = bg.querySelector('svg');
      const maxW = Math.min(window.innerWidth - 24, 900), maxH = window.innerHeight - 190, k0 = Math.min(maxW / c.width, maxH / c.height);
      cv.width = Math.round(c.width * k0); cv.height = Math.round(c.height * k0); cv.getContext('2d').drawImage(c, 0, 0, cv.width, cv.height);
      box.style.width = cv.width + 'px'; box.style.height = cv.height + 'px'; svg.setAttribute('viewBox', `0 0 ${cv.width} ${cv.height}`);
      const zeichnen = () => { const P = q.map(p => [p[0] * k0, p[1] * k0]);
        svg.innerHTML = `<polygon points="${P.map(p => p.join(',')).join(' ')}" class="mob-eckenrahmen"/>` + P.map((p, i) => `<circle data-i="${i}" cx="${p[0]}" cy="${p[1]}" r="16" class="mob-eckenpunkt"/>`).join(''); };
      zeichnen(); let zug = -1;
      svg.addEventListener('pointerdown', ev => { const t = ev.target.closest('circle'); if (!t) return; zug = Number(t.dataset.i); svg.setPointerCapture(ev.pointerId); try { if (window.ohBewegung) window.ohBewegung.vibrieren(8, ev); } catch (x) {} });
      svg.addEventListener('pointermove', ev => { if (zug < 0) return; const r = svg.getBoundingClientRect();
        q[zug] = [Math.max(0, Math.min(c.width, (ev.clientX - r.left) / k0)), Math.max(0, Math.min(c.height, (ev.clientY - r.top) / k0))]; zeichnen(); });
      const los = () => { zug = -1; }; svg.addEventListener('pointerup', los); svg.addEventListener('pointercancel', los);
      bg.addEventListener('click', ev => { const b = ev.target.closest('[data-e]'); if (!b) return; const a = b.dataset.e;
        if (a === 'auto') { let n = null; try { n = detectQuad(c); } catch (x) {} if (n) { q = n; zeichnen(); } else if (typeof toast === 'function') toast(T('Keine Blattkanten erkannt – bitte von Hand ziehen.', 'ما لقينا حواف الورقة – اسحبها بإيدك.', 'No sheet edges found – please drag by hand.')); return; }
        if (a === 'ganz') { q = ganz(c); zeichnen(); return; }
        if (a === 'ok') { const g = ganz(c), voll = q.every((p, i) => Math.abs(p[0] - g[i][0]) < 3 && Math.abs(p[1] - g[i][1]) < 3); s.quad = voll ? null : q; zuschneiden(s); }
        bg.remove(); fertig(a === 'ok'); });
    });
  }
  const MODI = ['farbdok', 'dok', 'farbe'];
  const modusName = m => m === 'farbdok' ? T('Dokument', 'مستند', 'Document') : m === 'dok' ? T('S/W', 'أبيض/أسود', 'B/W') : T('Original', 'أصلي', 'Original');
  function seiteFertig(s, max) {
    let c = document.createElement('canvas'); c.width = s.roh.width; c.height = s.roh.height; c.getContext('2d').drawImage(s.roh, 0, 0);
    if (typeof enhance === 'function') c = enhance(c, s.mode); if (typeof rotate === 'function') c = rotate(c, s.rot);
    if (max && Math.max(c.width, c.height) > max) { const k = max / Math.max(c.width, c.height), t = document.createElement('canvas'); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); c = t; }
    return c;
  }
  async function seiteZeichnen(s) { s.url = seiteFertig(s, 360).toDataURL('image/jpeg', 0.75); }
  // Minimaler PDF-Bau ohne Bibliothek: jede Seite A4, JPEG eingebettet (DCTDecode), mittig eingepasst
  function pdfAusJpegs(bilder, titel) {
    const teile = [], ofs = []; let n = 0; const A = s => { const u = new TextEncoder().encode(s); teile.push(u); n += u.length; }, B = u => { teile.push(u); n += u.length; };
    const obj = (i, f) => { ofs[i] = n; A(i + ' 0 obj\n'); f(); A('\nendobj\n'); };
    const kids = bilder.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
    A('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => A('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => A(`<< /Type /Pages /Kids [${kids}] /Count ${bilder.length} >>`));
    bilder.forEach((b, i) => {
      const p = 3 + i * 3, W = 595.28, H = 841.89, k = Math.min(W / b.w, H / b.h), w = b.w * k, h = b.h * k, x = (W - w) / 2, y = (H - h) / 2;
      obj(p, () => A(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${p + 1} 0 R >> >> /Contents ${p + 2} 0 R >>`));
      obj(p + 1, () => { A(`<< /Type /XObject /Subtype /Image /Width ${b.w} /Height ${b.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.u8.length} >>\nstream\n`); B(b.u8); A('\nendstream'); });
      const inhalt = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${i} Do Q`;
      obj(p + 2, () => A(`<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`));
    });
    const info = 3 + bilder.length * 3, tt = String(titel || 'Scan').replace(/[()\\]/g, ' ').replace(/[^\x20-\x7e]/g, '_');
    obj(info, () => A(`<< /Title (${tt}) /Producer (Home Office) >>`));
    const xref = n; A(`xref\n0 ${info + 1}\n0000000000 65535 f \n`); for (let i = 1; i <= info; i++) A(String(ofs[i]).padStart(10, '0') + ' 00000 n \n');
    A(`trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(n); let o = 0; for (const t of teile) { out.set(t, o); o += t.length; } return out;
  }
  window.ohMobilPdf = pdfAusJpegs; // für Tests
  const pName = p => p ? ([p.firstName, p.lastName].filter(Boolean).join(' ') || p.role || '') : '';
  function scanHTML() {
    const pers = (S.persons || []), g = window.OH_GERAET, profil = g && g.profil && g.profil !== 'alle' ? g.profil : '';
    if (!SC.person && profil) SC.person = profil;
    return `<div class="head"><div class="grow"><h1>${ic('scanner')}${T('Scannen', 'المسح', 'Scan')}</h1><p class="sub" style="margin:0">${T('Fotografiere die Seiten eines Briefs. Daraus wird ein PDF, das über dein Google Drive auf deinem Computer landet – auch wenn du unterwegs bist.', 'صوّر صفحات الرسالة. بيطلع منها PDF وبيوصل عالكمبيوتر تبعك عن طريق Google Drive – حتى لو كنت برّا البيت.', 'Photograph the pages of a letter. They become one PDF that reaches your computer via your Google Drive – even when you are away.')}</p></div></div>
      <div class="mob-scanknoepfe"><label class="btn pri">${ic('scanner')}${T('Seite fotografieren', 'صوّر صفحة', 'Take photo')}<input type="file" accept="image/*" capture="environment" data-ms="foto" hidden></label>
        <label class="btn">${ic('upload')}${T('Aus der Galerie', 'من المعرض', 'From gallery')}<input type="file" accept="image/*" multiple data-ms="galerie" hidden></label>
        <label class="btn">${ic('dokumente')}${T('PDF-Dateien', 'ملفات PDF', 'PDF files')}<input type="file" accept="application/pdf,.pdf" multiple data-ms="pdf" hidden></label></div>
      ${SC.pdfs.length ? `<div class="mob-pdfs">${SC.pdfs.map((x, i) => `<div class="mob-pdf">${ic('dokumente')}<div class="grow"><b>${e(x.name)}</b><span class="small muted">${x.seiten ? `${x.seiten} ${T(x.seiten === 1 ? 'Seite' : 'Seiten', 'صفحة', x.seiten === 1 ? 'page' : 'pages')} · ` : ''}${Math.max(1, Math.round(x.u8.length / 1024))} KB</span></div>
        <button class="btn ghost sm" data-ms="pdfweg" data-i="${i}" title="${T('Entfernen', 'شيل', 'Remove')}">${ic('loeschen')}</button></div>`).join('')}</div>` : ''}
      ${SC.seiten.length || SC.pdfs.length ? `${SC.seiten.length ? `<div class="mob-seiten">${SC.seiten.map((x, i) => `<div class="mob-seite"><img src="${x.url}" alt=""><div class="mob-seitebar"><span class="small">${i + 1}</span>
        <button class="btn ghost sm" data-ms="drehen" data-i="${i}" title="${T('Drehen', 'دوّر', 'Rotate')}">${ic('drehen')}</button>
        <button class="btn ghost sm" data-ms="ecken" data-i="${i}" title="${T('Ecken', 'الزوايا', 'Corners')}">${ic('scanner')}</button>
        <button class="btn ghost sm" data-ms="modus" data-i="${i}" title="${T('Dokument / S/W / Original', 'مستند / أبيض وأسود / أصلي', 'Document / B/W / Original')}">${modusName(x.mode)}</button>
        <button class="btn ghost sm" data-ms="weg" data-i="${i}" title="${T('Seite entfernen', 'شيل الصفحة', 'Remove page')}">${ic('loeschen')}</button></div></div>`).join('')}</div>` : ''}
      <div class="card"><div class="fld"><label>${T('Titel (freiwillig)', 'العنوان (اختياري)', 'Title (optional)')}</label><input id="msTitel" maxlength="60" value="${e(SC.titel)}" placeholder="${T('z. B. Brief Krankenkasse', 'مثلاً رسالة التأمين الصحي', 'e.g. health insurance letter')}"></div>
        <div class="fld"><label>${T('Person', 'الشخص', 'Person')}</label><select id="msPerson"><option value="">—</option>${pers.map(p => `<option value="${e(p.id)}" ${SC.person === p.id ? 'selected' : ''}>${e(pName(p))}</option>`).join('')}</select></div>
        <button class="btn pri" data-ms="senden" ${SC.sendet ? 'disabled' : ''} style="width:100%;justify-content:center;margin-top:6px">${ic('update')}${T('An den Computer senden', 'ابعت عالكمبيوتر', 'Send to computer')} (${SC.pdfs.length ? `${SC.pdfs.length} PDF${SC.seiten.length ? ' + ' : ''}` : ''}${SC.seiten.length ? `${SC.seiten.length} ${T(SC.seiten.length === 1 ? 'Foto' : 'Fotos', 'صورة', SC.seiten.length === 1 ? 'photo' : 'photos')}` : ''})</button></div>`
      : `<div class="empty">${T('Noch keine Seite. Tippe auf „Seite fotografieren“ oder wähle PDF-Dateien.', 'لسا ما في صفحات. كبوس «صوّر صفحة» أو اختار ملفات PDF.', 'No pages yet. Tap “Take photo” or choose PDF files.')}</div>`}`;
  }
  function scannerSeite() {
    VIEWS.scan = scanHTML;
    AFTER.scan = () => {
      const t = document.getElementById('msTitel'), p = document.getElementById('msPerson');
      if (t) t.addEventListener('input', () => { SC.titel = t.value; });
      if (p) p.addEventListener('change', () => { SC.person = p.value; });
    };
    document.addEventListener('change', async ev => {
      const inp = ev.target.closest('input[data-ms]'); if (!inp || !inp.files || !inp.files.length) return;
      if (inp.dataset.ms === 'pdf') {
        for (const f of inp.files) { if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) continue; const u8 = new Uint8Array(await f.arrayBuffer()); SC.pdfs.push({ name: f.name, u8, seiten: pdfSeiten(u8) }); }
        inp.value = ''; try { render(); } catch (x) {} return;
      }
      const h = typeof ladeStart === 'function' ? ladeStart('Seite wird verarbeitet …', 'عم نجهّز الصفحة …', 'Processing page …') : null;
      const neu = [];
      try { for (const f of inp.files) { const s = await seiteVerarbeiten(f); SC.seiten.push(s); neu.push(s); } } catch (x) { if (typeof toast === 'function') toast(T('Foto konnte nicht gelesen werden.', 'ما قدرنا نقرا الصورة.', 'The photo could not be read.')); }
      if (h) h.ende(true); inp.value = '';
      if (inp.dataset.ms === 'foto' && neu.length === 1) { if (await ecken(neu[0])) await seiteZeichnen(neu[0]); }
      try { render(); } catch (x) {}
    });
    document.addEventListener('click', async ev => {
      const b = ev.target.closest('button[data-ms]'); if (!b) return;
      const a = b.dataset.ms, s = SC.seiten[Number(b.dataset.i)];
      if (a === 'drehen' && s) { s.rot = (s.rot + 90) % 360; await seiteZeichnen(s); return render(); }
      if (a === 'modus' && s) { s.mode = MODI[(MODI.indexOf(s.mode) + 1) % MODI.length]; await seiteZeichnen(s); return render(); }
      if (a === 'ecken' && s) { if (await ecken(s)) { await seiteZeichnen(s); render(); } return; }
      if (a === 'weg' && s) { SC.seiten.splice(Number(b.dataset.i), 1); return render(); }
      if (a === 'pdfweg') { SC.pdfs.splice(Number(b.dataset.i), 1); return render(); }
      if (a === 'senden' && (SC.seiten.length || SC.pdfs.length) && !SC.sendet) {
        SC.sendet = true; render();
        const h = window.ohLade ? window.ohLade.start('Upload …') : null; let tick = null; // auf dem Handy bewusst die große Welle (ladeStart ruht dort)
        try {
          const pers = (S.persons || []).find(q => q.id === SC.person), heute = typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10);
          const von = (window.ohSync && window.ohSync._intern.SY.st || {}).geraet ? window.ohSync._intern.SY.st.geraet.name : '';
          // PDF-Dateien: unverändert, jede als eigenes Dokument (Titel = eigener Titel bei nur einer Datei ohne Fotos, sonst Dateiname)
          const nurEins = SC.pdfs.length === 1 && !SC.seiten.length && SC.titel.trim();
          while (SC.pdfs.length) {
            const x = SC.pdfs[0], n = SC.pdfs.length + (SC.seiten.length ? 1 : 0);
            if (h) h.prozent(0.9 * (1 - n / (n + 1)));
            const r = await window.officeHome.scanSenden({ titel: nurEins ? SC.titel.trim() : ohneEndung(x.name), person: pName(pers), personId: pers ? pers.id : '', datum: heute, seiten: x.seiten || 1, von, datei: x.name }, x.u8);
            if (!r.ok) throw new Error(r.message);
            SC.pdfs.shift(); await new Promise(r2 => setTimeout(r2, 5)); // eigener Dateiname auf Drive (Zeitstempel)
          }
          if (!SC.seiten.length) { if (h) { h.prozent(1); await new Promise(r2 => setTimeout(r2, 350)); h.ende(true); } SC.titel = '';
            if (typeof toast === 'function') toast(T('Gesendet – der Computer holt die PDFs beim nächsten Abgleich ab.', 'انبعتوا – الكمبيوتر بياخد ملفات الـ PDF بالتزامن الجاي.', 'Sent – the computer picks up the PDFs at the next sync.'));
            try { if (window.ohBewegung) window.ohBewegung.vibrieren(30); } catch (x) {} SC.sendet = false; return render(); }
          const bilder = [];
          for (const [i, x] of SC.seiten.entries()) { if (h) h.prozent(0.45 * i / SC.seiten.length); await new Promise(r => setTimeout(r, 30)); const c = seiteFertig(x, 2480); const bl = await new Promise(rs => c.toBlob(rs, 'image/jpeg', x.mode === 'dok' ? 0.82 : 0.9)); bilder.push({ u8: new Uint8Array(await bl.arrayBuffer()), w: c.width, h: c.height }); }
          if (h) { h.prozent(0.5); let p = 0.5; tick = setInterval(() => { p = Math.min(0.95, p + (0.95 - p) * 0.08); h.prozent(p); }, 250); }
          const pdf = pdfAusJpegs(bilder, SC.titel);
          const r = await window.officeHome.scanSenden({ titel: SC.titel.trim(), person: pName(pers), personId: pers ? pers.id : '', datum: heute, seiten: bilder.length, von }, pdf);
          clearInterval(tick);
          if (!r.ok) throw new Error(r.message);
          if (h) { h.prozent(1); await new Promise(r2 => setTimeout(r2, 350)); h.ende(true); }
          SC.seiten = []; SC.titel = ''; if (typeof toast === 'function') toast(T('Gesendet – der Computer holt den Scan beim nächsten Abgleich ab.', 'انبعت – الكمبيوتر بياخد المسح بالتزامن الجاي.', 'Sent – the computer picks up the scan at the next sync.'));
          try { if (window.ohBewegung) window.ohBewegung.vibrieren(30); } catch (x) {}
        } catch (x) { clearInterval(tick); if (h) h.ende(false); if (typeof ohHinweis === 'function') ohHinweis(T('Senden fehlgeschlagen: ', 'ما زبط الإرسال: ', 'Sending failed: ') + (x.message || x)); }
        SC.sendet = false; render();
      }
    });
    if (route() === 'scan') try { render(); } catch (x) {}
  }

  /* ---------- Start ---------- */
  async function start() {
    if (!(await M.gekoppelt())) return schirmZeigen('koppeln');
    const L = await window.officeHome.lizenzStatus();
    if (!L.aktiv) return schirmZeigen('inaktiv', L.fehler);
    const warten = () => { if (!window.OH_READY || !document.getElementById('main')) return setTimeout(warten, 300); einstellungenNurSync(); scannerSeite(); leisteBauen(); rechteAnwenden(); setTimeout(() => updPruefen(true), 8000); tabellenBeobachten(); erinnerungenStarten(); ziehen(); syncZeile(); setInterval(syncZeile, 1500); };
    warten();
  }
  start();
})();
