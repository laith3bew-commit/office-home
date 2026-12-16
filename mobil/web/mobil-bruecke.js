/* Home Office für Android und iPhone (Web-App) – Brücke (Phase 2, iPhone ab 2.25)
   Bildet auf dem Handy/Tablet `window.officeHome` nach (wie preload.js am Computer), damit dieselbe Oberfläche läuft.
   Wird von mobil/vorbereiten.js früh im <head> eingesetzt – nur in der App, nie im Desktop-Programm.
   - Kopplung: QR-Code vom Computer (homeoffice:http://IP:Port/k?t=…#<Einmal-Schlüssel>) → Paket (Lizenz, Sync-Schlüssel, Google …),
     verschlüsselt mit dem Einmal-Schlüssel. Gespeichert in der IndexedDB „oh-mobil“ (privater App-Speicher von Android).
   - Synchronisation: gleiches Format wie sync-main.js („OHS1“ + Schlüssel-ID + IV + Tag + AES-256-GCM(gzip)), Google Drive appDataFolder.
   - Ohne Kopplung ist die Lizenz nicht aktiv → mobil.js zeigt nur den Kopplungsbildschirm.
   Tests ohne Handy: localStorage „oh-mobil-test“ = URL einer Drive-Attrappe (Token „test“). */
(() => {
  const nativ = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const web = !nativ && !!window.OH_WEBAPP; // 2.25: iPhone/iPad – Web-App in Safari (mobil/iphone, GitHub Pages)
  const TEST = nativ ? '' : (localStorage.getItem('oh-mobil-test') || ''); // nur außerhalb der App (Tests im Browser/Electron)
  if (!nativ && !TEST && !web) return;
  // Kopplungs-Link vom Computer: …/#k=<iv|tag|daten>.<schlüssel>. Sofort aus der Adresse nehmen (die Oberfläche nutzt den Anker für Seiten).
  let linkCode = null;
  const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  // Anker bleibt in Safari stehen: „Zum Home-Bildschirm“ übernimmt die aktuelle Adresse, und die Home-Bildschirm-App
  // hat eigenen Speicher (eine Kopplung in Safari gilt dort nicht). Entfernt wird er nur in der Home-Bildschirm-App.
  const ankerWeg = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} };
  { const m = /^#k=([A-Za-z0-9_-]{40,})\.([A-Za-z0-9_-]{40,})$/.exec(location.hash || ''); if (m) { linkCode = { daten: m[1], key: m[2] }; if (standalone()) ankerWeg(); } }
  document.documentElement.classList.add('mobil'); if (web) document.documentElement.classList.add('ios');
  const VERSION = window.OH_MOBIL_VERSION || '0.0.0';
  const API = TEST || 'https://www.googleapis.com';
  const PUBLIC_KEY_B64 = (TEST && localStorage.getItem('oh-mobil-test-pk')) || 'MCowBQYDK2VwAyEAwRF6jpiWDILNuYIq+WU4GVW1tcU2/F6KKq5txZ07eHA=';
  const enc = new TextEncoder(), dec = new TextDecoder();

  /* ---------- eigener Speicher (getrennt von den Programmdaten) ---------- */
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((res, rej) => { const r = indexedDB.open('oh-mobil', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const kv = {
    get: async k => { const d = await db(); return new Promise((res, rej) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
    set: async (k, v) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
    del: async k => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
  };
  let P = null; // Kopplungspaket
  // 2.24: Geräte mit eigenem Schlüssel, Profil und Rechten (modus 'geraet'); ältere Kopplungen ohne modus = Vollzugriff über zustand.enc
  const geraetModus = () => !!(P && P.modus === 'geraet');
  const RL = 'oh-geraet-rechte';
  function rechteMerken(r) { const alt = localStorage.getItem(RL) || ''; if (r) localStorage.setItem(RL, JSON.stringify(r)); else localStorage.removeItem(RL); window.OH_GERAET = r || null; if ((localStorage.getItem(RL) || '') !== alt) window.dispatchEvent(new Event('oh-geraet-rechte')); }
  try { window.OH_GERAET = JSON.parse(localStorage.getItem(RL) || 'null'); } catch (e) { window.OH_GERAET = null; }
  const bereit = kv.get('kopplung').then(p => { P = p || null; if (!geraetModus()) rechteMerken(null); return P; }).catch(() => null);

  /* ---------- Hilfen ---------- */
  const b64 = { zu: u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
    von: s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; } };
  const verbinde = (...t) => { const n = t.reduce((a, x) => a + x.length, 0), u = new Uint8Array(n); let o = 0; for (const x of t) { u.set(x, o); o += x.length; } return u; };
  const gleich = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const strom = async (u8, s) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(s)).arrayBuffer());
  const fehler = e => ({ ok: false, message: String((e && e.message) || e), fremd: !!(e && e.fremd) });
  const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------- Verschlüsselung (kompatibel zu sync-main.js) ---------- */
  const MAGIC = enc.encode('OHS1');
  let schl = null; // {raw, id, key}
  async function schluessel() {
    const k64 = P && (P.modus === 'geraet' ? P.geraetKey : P.syncKey);
    if (!k64) throw new Error('Nicht gekoppelt.');
    if (schl && schl.b64 === k64) return schl;
    const raw = b64.von(k64);
    const id = new Uint8Array(await crypto.subtle.digest('SHA-256', verbinde(enc.encode('oh-sync|'), raw))).subarray(0, 8);
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    return (schl = { b64: k64, id, key });
  }
  async function verpacken(u8) {
    const k = await schluessel(), iv = crypto.getRandomValues(new Uint8Array(12));
    const ctTag = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, await strom(u8, new CompressionStream('gzip'))));
    return verbinde(MAGIC, k.id, iv, ctTag.subarray(ctTag.length - 16), ctTag.subarray(0, ctTag.length - 16));
  }
  async function auspacken(u8) {
    const k = await schluessel();
    if (u8.length < 40 || !gleich(u8.subarray(0, 4), MAGIC)) throw new Error('Unbekanntes Format.');
    if (!gleich(u8.subarray(4, 12), k.id)) throw Object.assign(new Error('Die Daten auf Google Drive gehören zu einem anderen Sync-Schlüssel.'), { fremd: true });
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.subarray(12, 24) }, k.key, verbinde(u8.subarray(40), u8.subarray(24, 40)));
    return strom(new Uint8Array(klar), new DecompressionStream('gzip'));
  }

  /* ---------- Google: Zugangsschlüssel über das Refresh-Token vom Computer ---------- */
  let tok = { wert: '', bis: 0 };
  async function token() {
    if (TEST) return 'test';
    if (tok.wert && Date.now() < tok.bis - 60000) return tok.wert;
    const g = (P && P.google) || {}; if (!g.refresh) throw new Error('Google ist am Computer nicht verbunden.');
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: g.id, client_secret: g.secret || '', refresh_token: g.refresh, grant_type: 'refresh_token' }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(j.error === 'invalid_grant' ? 'Die Google-Verbindung ist abgelaufen. Bitte am Computer Google neu verbinden und das Gerät neu koppeln.' : 'Google-Anmeldung fehlgeschlagen.');
    tok = { wert: j.access_token, bis: Date.now() + (j.expires_in || 3600) * 1000 };
    return tok.wert;
  }
  // Vorübergehende Fehler (429, 5xx, kein Netz) mit wachsender Wartezeit wiederholen
  const WARTEN = TEST ? [20, 40, 80] : [1000, 3000, 8000];
  const vorlaeufig = s => s === 429 || s === 500 || s === 502 || s === 503 || s === 504;
  async function df(pfad, opt = {}) {
    let r;
    for (let versuch = 0; ; versuch++) {
      try { r = await fetch(API + pfad, Object.assign({}, opt, { headers: Object.assign({ authorization: 'Bearer ' + await token() }, opt.headers || {}) })); }
      catch (e) { if (versuch < WARTEN.length && !/Google-(Verbindung|Anmeldung)/.test(String(e && e.message))) { await new Promise(x => setTimeout(x, WARTEN[versuch])); continue; } throw /Google-(Verbindung|Anmeldung)/.test(String(e && e.message)) ? e : new Error('Google Drive ist gerade nicht erreichbar (Internet?).'); }
      if (!vorlaeufig(r.status) || versuch >= WARTEN.length) break;
      await new Promise(x => setTimeout(x, WARTEN[versuch]));
    }
    if (opt.roh && r.ok) return new Uint8Array(await r.arrayBuffer());
    if (r.status === 204) return {};
    const j = await r.json().catch(() => ({}));
    if (vorlaeufig(r.status)) throw new Error('Google Drive antwortet gerade nicht (Fehler ' + r.status + '). Es wird später erneut versucht.');
    if (!r.ok) throw new Error((j.error && j.error.message) || ('Google-Drive-Fehler ' + r.status));
    return j;
  }
  const FELDER = 'files(id,name,modifiedTime,version,size)';
  async function liste() {
    const out = []; let t = '';
    for (let i = 0; i < 50; i++) {
      const q = new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,' + FELDER, pageSize: '1000' }); if (t) q.set('pageToken', t);
      const j = await df('/drive/v3/files?' + q); out.push(...(j.files || [])); t = j.nextPageToken || ''; if (!t) break;
    }
    return out;
  }
  const finde = async name => ((await df('/drive/v3/files?' + new URLSearchParams({ spaces: 'appDataFolder', q: `name='${name}' and trashed=false`, fields: FELDER }))).files || [])[0] || null;
  const laden = id => df('/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', { roh: true });
  async function schreiben(name, u8, id) {
    if (id) return df('/upload/drive/v3/files/' + encodeURIComponent(id) + '?uploadType=media&fields=id,version,modifiedTime', { method: 'PATCH', headers: { 'content-type': 'application/octet-stream' }, body: u8 });
    const g = 'oh' + Math.random().toString(16).slice(2) + Date.now().toString(16);
    const body = new Blob([`--${g}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${g}\r\ncontent-type: application/octet-stream\r\n\r\n`, u8, `\r\n--${g}--`]);
    return df('/upload/drive/v3/files?uploadType=multipart&fields=id,version,modifiedTime', { method: 'POST', headers: { 'content-type': 'multipart/related; boundary=' + g }, body });
  }
  async function geraeteLesen() { const f = await finde('geraete.enc'); if (!f) return { f: null, liste: [] }; return { f, liste: JSON.parse(dec.decode(await auspacken(await laden(f.id)))).liste || [] }; }

  /* ---------- Lizenz: Schlüssel des gekoppelten Computers ---------- */
  async function signaturOk(beta, payload, sig) {
    try {
      const pk = await crypto.subtle.importKey('spki', b64.von(PUBLIC_KEY_B64), { name: 'Ed25519' }, false, ['verify']);
      return await crypto.subtle.verify({ name: 'Ed25519' }, pk, sig, beta ? verbinde(enc.encode('HO2|'), payload) : payload);
    } catch (e) { return null; } // ältere WebView ohne Ed25519 → nicht prüfbar (die Kopplung selbst war verschlüsselt)
  }
  async function lizenzStatus() {
    await bereit;
    if (!P) return { aktiv: false, geraet: null, fehler: 'Dieses Gerät ist noch nicht mit dem Computer gekoppelt.' };
    const m = /^HO([12])-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(P.lizenz || '').replace(/\s+/g, ''));
    if (!m) return { aktiv: false, geraet: P.pc, fehler: 'Der Computer ist nicht aktiviert.' };
    const beta = m[1] === '2', payload = b64.von(m[2]);
    if ((await signaturOk(beta, payload, b64.von(m[3]))) === false) return { aktiv: false, geraet: P.pc, fehler: 'Der Aktivierungsschlüssel ist ungültig.' };
    let p; try { p = JSON.parse(dec.decode(payload)); } catch (e) { return { aktiv: false, geraet: P.pc, fehler: 'Der Aktivierungsschlüssel ist ungültig.' }; }
    if (p.g !== P.pc) return { aktiv: false, geraet: P.pc, fehler: 'Der Aktivierungsschlüssel gehört zu einem anderen Computer.' };
    if (!beta) return { aktiv: true, geraet: P.pc, kunde: p.k || '', datum: p.d || '', mobil: true };
    // Uhrschutz wie am Computer: nie vor dem spätesten gesehenen Tag prüfen
    const z = (await kv.get('lizenzZuletzt')) || '', t = heute() > z ? heute() : z; if (t !== z) kv.set('lizenzZuletzt', t);
    const rest = Math.round((Date.parse(p.b) - Date.parse(t)) / 864e5);
    const r = { geraet: P.pc, kunde: p.k || '', datum: p.d || '', beta: true, bis: p.b, rest: Math.max(0, rest), mobil: true };
    return rest < 0 ? Object.assign(r, { aktiv: false, abgelaufen: true, fehler: 'Die Beta-Zeit ist abgelaufen.' }) : Object.assign(r, { aktiv: true });
  }

  /* ---------- Kopplung ---------- */
  async function geraetId() { let id = await kv.get('geraetId'); if (!id) { id = 'm_' + b64.zu(crypto.getRandomValues(new Uint8Array(9))).replace(/[^A-Za-z0-9]/g, '').slice(0, 12); await kv.set('geraetId', id); } return id; }
  const istTablet = () => Math.min(screen.width, screen.height) >= 600 || /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  async function hole(url) {
    const H = nativ && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
    if (H) { const r = await H.request({ url, method: 'GET', connectTimeout: 8000, readTimeout: 15000 }); return { status: r.status, json: typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data || {} }; }
    const r = await fetch(url, { cache: 'no-store' }); return { status: r.status, json: await r.json().catch(() => ({})) };
  }
  async function post(url, daten) {
    const H = nativ && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp;
    if (H) { const r = await H.request({ url, method: 'POST', headers: { 'content-type': 'application/json' }, data: daten, connectTimeout: 8000, readTimeout: 20000 }); return { status: r.status, json: typeof r.data === 'string' ? JSON.parse(r.data || '{}') : r.data || {} }; }
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(daten) });
    return { status: r.status, json: await r.json().catch(() => ({})) };
  }
  async function koppeln(text, name, wartet) {
    const m = /^homeoffice:(https?:\/\/[^#\s]+)#([A-Za-z0-9_-]{40,})$/.exec(String(text || '').trim());
    if (!m) return { ok: false, message: 'Das ist kein Kopplungs-Code von Home Office.' };
    let r;
    try { r = await post(m[1], { v: 2, id: await geraetId(), name: String(name || (istTablet() ? 'Android-Tablet' : 'Android-Handy')).slice(0, 60), art: istTablet() ? 'tablet' : 'handy' }); }
    catch (e) { return { ok: false, message: 'Der Computer ist nicht erreichbar. Sind beide Geräte im selben WLAN?' }; }
    if (!r.json.ok) return { ok: false, message: r.json.message || ('Kopplung fehlgeschlagen (' + r.status + ').') };
    // Warten, bis am Computer angenommen oder abgelehnt wurde (höchstens 10 Minuten)
    if (r.json.warten) {
      const u = new URL(m[1]); u.pathname = '/s'; u.searchParams.set('a', r.json.anfrage);
      if (typeof wartet === 'function') wartet();
      const ende = Date.now() + 10 * 60000; let fehlschlaege = 0;
      for (;;) {
        await new Promise(res => setTimeout(res, 2000));
        if (Date.now() > ende) return { ok: false, message: 'Am Computer wurde nicht rechtzeitig entschieden. Bitte neu koppeln.' };
        try { r = await hole(u.toString()); fehlschlaege = 0; } catch (e) { if (++fehlschlaege > 5) return { ok: false, message: 'Die Verbindung zum Computer ist abgebrochen.' }; continue; }
        if (!r.json.ok) return { ok: false, abgelehnt: !!r.json.abgelehnt, message: r.json.message || 'Kopplung fehlgeschlagen.' };
        if (!r.json.warten) break;
      }
    }
    try {
      const key = await crypto.subtle.importKey('raw', b64.von(m[2]), 'AES-GCM', false, ['decrypt']);
      const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.von(r.json.iv) }, key, verbinde(b64.von(r.json.daten), b64.von(r.json.tag)));
      return await paketSpeichern(JSON.parse(dec.decode(klar)));
    } catch (e) { return { ok: false, message: 'Die Antwort des Computers konnte nicht gelesen werden. Bitte neu koppeln.' }; }
  }
  async function paketSpeichern(paket) {
    if (!(paket.syncKey || paket.geraetKey) || !paket.geraet) throw new Error('unvollständig');
    await kv.set('kopplung', paket); P = paket; schl = null;
    if (paket.modus === 'geraet') rechteMerken({ profil: paket.profil, rechte: paket.rechte || {}, schluessel: !!paket.schluessel }); else rechteMerken(null);
    const spr = ['de', 'ar', 'en'].includes(paket.sprache) ? paket.sprache : 'de';
    localStorage.setItem('oh-lang', spr); localStorage.setItem('oh-lang-gewaehlt', '1'); localStorage.setItem('oh-neu-gesehen', VERSION);
    return { ok: true, pcName: paket.pcName };
  }
  // iPhone: Kopplung über den Link (Paket steckt verschlüsselt im Anker; text = ganzer Link oder nur „daten.schlüssel“)
  async function koppelnLink(code) {
    if (typeof code === 'string') { const m = /(?:#k=)?([A-Za-z0-9_-]{40,})\.([A-Za-z0-9_-]{40,})\s*$/.exec(code.trim()); code = m ? { daten: m[1], key: m[2] } : null; }
    if (!code) return { ok: false, message: 'Das ist kein Kopplungs-Link von Home Office.' };
    try {
      const roh = b64.von(code.daten); if (roh.length < 40) throw new Error('kurz');
      const key = await crypto.subtle.importKey('raw', b64.von(code.key), 'AES-GCM', false, ['decrypt']);
      const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: roh.subarray(0, 12) }, key, verbinde(roh.subarray(28), roh.subarray(12, 28)));
      const r = await paketSpeichern(JSON.parse(dec.decode(await strom(new Uint8Array(klar), new DecompressionStream('gzip')))));
      linkCode = null; return r;
    } catch (e) { return { ok: false, message: 'Der Link ist unvollständig oder beschädigt. Bitte am Computer einen neuen QR-Code erzeugen.' }; }
  }
  // Entkoppeln: Gerät aus der Liste nehmen (wenn möglich) und die Kopie der Daten auf diesem Gerät löschen
  async function entkoppeln(amPcSchonWeg) {
    if (!amPcSchonWeg && !geraetModus()) { try { const g = await geraeteLesen(); if (g.f) await schreiben('geraete.enc', await verpacken(enc.encode(JSON.stringify({ liste: g.liste.filter(x => x.id !== P.geraet.id) }))), g.f.id); } catch (e) {} }
    await kv.del('kopplung'); P = null; schl = null; rechteMerken(null);
    await new Promise(res => { const r = indexedDB.deleteDatabase('officehome'); r.onsuccess = r.onerror = r.onblocked = () => res(); });
    location.hash = ''; location.reload();
  }

  /* ---------- window.officeHome (Teilmenge, gleiche Namen wie preload.js) ---------- */
  const ok = async () => ({ ok: true });
  /* ---------- Erinnerungen als Android-Benachrichtigungen (Leon: wie am Computer, auch bei geschlossener App) ---------- */
  const LN = () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
  const nid = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2000000000 + 1; };
  let lnErlaubt = null, lnPlan = Promise.resolve();
  function erinnerungenPlanen(liste) {
    lnPlan = lnPlan.then(async () => {
      const ln = LN(); if (!ln || !nativ) return { ok: false };
      if (lnErlaubt === null) { try { let p = await ln.checkPermissions(); if (p.display !== 'granted') p = await ln.requestPermissions(); lnErlaubt = p.display === 'granted'; } catch (e) { lnErlaubt = false; } }
      if (!lnErlaubt) return { ok: false, erlaubt: false };
      const jetzt = Date.now(), alle = (liste || []).concat(window.ohMobilMorgen ? window.ohMobilMorgen() : [])
        .filter(r => r.at > jetzt + 5000).sort((a, b) => a.at - b.at).slice(0, 60);
      try { const p = await ln.getPending(); if (p.notifications.length) await ln.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) }); } catch (e) {}
      if (alle.length) await ln.schedule({ notifications: alle.map(r => ({ id: nid(r.id), title: r.title, body: r.body || '', schedule: { at: new Date(r.at), allowWhileIdle: true }, extra: { link: r.link || '#/calendar' } })) });
      return { ok: true, anzahl: alle.length };
    }).catch(e => ({ ok: false, message: e.message }));
    window.ohMobilLetztePlanung = liste; // für Tests
    return lnPlan;
  }
  if (LN() && nativ) try { LN().addListener('localNotificationActionPerformed', a => { const l = a && a.notification && a.notification.extra && a.notification.extra.link; if (l) location.hash = l; }); } catch (e) {}

  window.officeHome = {
    mobil: true, plattform: web ? 'ios' : 'android',
    version: async () => VERSION,
    lizenzStatus,
    setLang: ok, setTheme: ok, setAppName: ok,
    remindSet: liste => erinnerungenPlanen(liste),
    syncStatus: async () => { await bereit; return { an: !!P, hatSchluessel: !!(P && (P.syncKey || P.geraetKey)), google: true, appdata: true, mobil: true, modus: geraetModus() ? 'geraet' : 'voll', pcName: P ? P.pcName : '', geraet: P ? P.geraet : { id: '', name: '' }, zuletzt: (await kv.get('syncZuletzt')) || '' }; },
    syncRechteMerken: async r => { rechteMerken(r); return { ok: true }; },
    syncEin: ok,
    syncHolen: async () => {
      try {
        await bereit; if (!P) return { ok: false, message: 'Nicht gekoppelt.' };
        if (geraetModus()) {
          const alle = await liste(), vor = 'g-' + P.geraet.id + '-', f = alle.find(x => x.name === 'fuer-' + P.geraet.id + '.enc');
          if (!f) { setTimeout(() => entkoppeln(true), 2500); return { ok: false, message: 'Dieses Gerät wurde am Computer abgemeldet.' }; }
          const dateien = alle.filter(x => x.name.startsWith(vor) && x.name.endsWith('.enc')).map(x => x.name.slice(vor.length, -4));
          return { ok: true, vorhanden: true, version: String(f.version || f.modifiedTime), daten: dec.decode(await auspacken(await laden(f.id))), dateien };
        }
        const alle = await liste(), z = alle.find(f => f.name === 'zustand.enc'), gf = alle.find(f => f.name === 'geraete.enc');
        if (gf) { const l = JSON.parse(dec.decode(await auspacken(await laden(gf.id)))).liste || []; if (!l.some(x => x.id === P.geraet.id)) { setTimeout(() => entkoppeln(true), 2500); return { ok: false, message: 'Dieses Gerät wurde am Computer abgemeldet.' }; } }
        const dateien = alle.filter(f => /^datei-/.test(f.name)).map(f => f.name.slice(6, -4));
        if (!z) return { ok: true, vorhanden: false, version: '', dateien };
        return { ok: true, vorhanden: true, version: String(z.version || z.modifiedTime), daten: dec.decode(await auspacken(await laden(z.id))), dateien };
      } catch (e) { return fehler(e); }
    },
    syncSenden: async (json, basis) => {
      try {
        if (geraetModus()) { // Änderungen des Geräts → von-<id>.enc (der Computer prüft die Rechte)
          const n = 'von-' + P.geraet.id + '.enc', f = await finde(n);
          await schreiben(n, await verpacken(enc.encode(String(json))), f && f.id); await kv.set('syncZuletzt', new Date().toISOString());
          return { ok: true };
        }
        const z = await finde('zustand.enc'), jetzt = z ? String(z.version || z.modifiedTime) : '';
        if (jetzt !== String(basis || '')) return { ok: false, veraltet: true };
        const r = await schreiben('zustand.enc', await verpacken(enc.encode(String(json))), z && z.id);
        await kv.set('syncZuletzt', new Date().toISOString());
        return { ok: true, version: String(r.version || r.modifiedTime || '') };
      } catch (e) { return fehler(e); }
    },
    // 2.24: Scan als PDF an den Computer (der holt ihn beim nächsten Abgleich ab und löscht ihn auf Drive)
    scanSenden: async (meta, pdf) => {
      try {
        if (!P) throw new Error('Nicht gekoppelt.');
        const kopf = enc.encode(JSON.stringify(meta || {})), l = new Uint8Array(4); new DataView(l.buffer).setUint32(0, kopf.length);
        await schreiben('scan-' + P.geraet.id + '-' + Date.now() + '.enc', await verpacken(verbinde(l, kopf, new Uint8Array(pdf))));
        return { ok: true };
      } catch (e) { return fehler(e); }
    },
    syncDateiHoch: async (id, meta, buf) => {
      try {
        const kopf = enc.encode(JSON.stringify(meta || {})), l = new Uint8Array(4); new DataView(l.buffer).setUint32(0, kopf.length);
        const name = (geraetModus() ? 'g-' + P.geraet.id + '-' : 'datei-') + id + '.enc', f = await finde(name);
        await schreiben(name, await verpacken(verbinde(l, kopf, new Uint8Array(buf))), f && f.id); return { ok: true };
      } catch (e) { return fehler(e); }
    },
    syncDateiRunter: async id => {
      try {
        const f = await finde((geraetModus() ? 'g-' + P.geraet.id + '-' : 'datei-') + id + '.enc'); if (!f) return { ok: false, message: 'Datei nicht gefunden.' };
        const b = await auspacken(await laden(f.id)), n = new DataView(b.buffer, b.byteOffset).getUint32(0);
        return { ok: true, meta: JSON.parse(dec.decode(b.subarray(4, 4 + n))), buf: b.subarray(4 + n) };
      } catch (e) { return fehler(e); }
    },
    syncGeraete: async () => { if (geraetModus()) return { ok: true, liste: [] }; try { return { ok: true, liste: (await geraeteLesen()).liste }; } catch (e) { return fehler(e); } }
  };
  window.ohMobil = { bereit, geraetModus, gekoppelt: () => bereit.then(() => !!P), paket: () => P, koppeln, koppelnLink, linkCode: () => linkCode, standalone, entkoppeln, istTablet, nativ, web, test: !!TEST };
})();
