// Home Office – Synchronisation (Hauptprozess, 2.21): verschlüsselte Ablage im versteckten App-Ordner von Google Drive
// (Scope drive.appdata) und Kopplung von Handy/Tablet per QR-Code im Heimnetz.
// Google sieht nur verschlüsselte Blöcke: AES-256-GCM mit einem zufälligen Sync-Schlüssel, der nur auf den Geräten liegt
// (Computer: safeStorage in oh-secrets.json „syncKey“; Handy: Android-Keystore, kommt über die Kopplung).
// Format jeder Datei: „OHS1“ + Schlüssel-ID (8 Byte) + IV (12) + Tag (16) + Geheimtext (gzip).
'use strict';
const http = require('http');
const os = require('os');
const zlib = require('zlib');
const crypto = require('crypto');
const lizenz = require('./lizenz-main.js');

module.exports = function setupSync({ app, ipcMain, kal, prefsRead, prefsWrite, getWin }) {
  const TEST = process.env.OH_DRIVE_TEST || ''; // Tests: Drive-Attrappe statt Google
  const API = TEST || 'https://www.googleapis.com';
  const MAGIC = Buffer.from('OHS1');
  // 2.24: Geräte ohne Grenze; jedes neu gekoppelte Gerät hat einen eigenen Schlüssel, ein Profil und Rechte je Bereich
  // (Dateien fuer-<id>.enc = gefilterte Fassung vom PC, von-<id>.enc = Änderungen des Geräts, g-<id>-<fileId>.enc = Dateien).
  const geraetSchluessel = id => { const k = kal.secrets()['geraet:' + id]; return k ? Buffer.from(k, 'base64') : null; };
  const idOk = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(id);

  // ---------- Schlüssel ----------
  const schluessel = () => { const k = kal.secrets().syncKey; return k ? Buffer.from(k, 'base64') : null; };
  const schluesselId = k => crypto.createHash('sha256').update(Buffer.concat([Buffer.from('oh-sync|'), k])).digest().subarray(0, 8);
  function verpacken(buf, k = schluessel()) {
    if (!k) throw new Error('Kein Sync-Schlüssel.');
    const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv);
    const ct = Buffer.concat([c.update(zlib.gzipSync(buf)), c.final()]);
    return Buffer.concat([MAGIC, schluesselId(k), iv, c.getAuthTag(), ct]);
  }
  function auspacken(buf, k = schluessel()) {
    if (!k) throw new Error('Kein Sync-Schlüssel.');
    if (buf.length < 40 || !buf.subarray(0, 4).equals(MAGIC)) throw new Error('Unbekanntes Format.');
    if (!buf.subarray(4, 12).equals(schluesselId(k))) { const e = new Error('Die Daten auf Google Drive gehören zu einem anderen Sync-Schlüssel.'); e.fremd = true; throw e; }
    const d = crypto.createDecipheriv('aes-256-gcm', k, buf.subarray(12, 24)); d.setAuthTag(buf.subarray(24, 40));
    return zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(40)), d.final()]));
  }
  const geraet = () => { const p = prefsRead(); if (!p.syncGeraet) { p.syncGeraet = 'pc_' + crypto.randomBytes(6).toString('hex'); prefsWrite(p); } return { id: p.syncGeraet, name: os.hostname(), art: 'computer' }; };

  // ---------- Drive (appDataFolder) ----------
  // Vorübergehende Fehler von Google (429, 5xx, Netzwerk) werden mit wachsender Wartezeit wiederholt, statt den ganzen Abgleich abzubrechen.
  const WARTEN = TEST ? [20, 40, 80] : [1000, 3000, 8000];
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const vorlaeufig = s => s === 429 || s === 500 || s === 502 || s === 503 || s === 504;
  async function df(pfad, opt = {}) {
    let r;
    for (let versuch = 0; ; versuch++) {
      const token = TEST ? 'test' : await kal.gAccess();
      try { r = await fetch(API + pfad, Object.assign({}, opt, { headers: Object.assign({ authorization: 'Bearer ' + token }, opt.headers || {}) })); }
      catch (err) { if (versuch < WARTEN.length) { await pause(WARTEN[versuch]); continue; } throw new Error('Google Drive ist gerade nicht erreichbar (Internet?). Es wird später erneut versucht.'); }
      if (!vorlaeufig(r.status) || versuch >= WARTEN.length) break;
      await pause(WARTEN[versuch]);
    }
    if (vorlaeufig(r.status)) throw new Error('Google Drive antwortet gerade nicht (Fehler ' + r.status + '). Es wird in einigen Minuten automatisch erneut versucht.');
    if (opt.roh && r.ok) return Buffer.from(await r.arrayBuffer());
    if (r.status === 204) return {};
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const txt = JSON.stringify(j);
      if (r.status === 403 && /insufficient|scope/i.test(txt)) throw new Error('Für die Synchronisation bitte Google einmal trennen und neu verbinden (neue Berechtigung „App-Ordner“).');
      if (r.status === 403 && /accessNotConfigured|SERVICE_DISABLED/i.test(txt)) throw new Error('Bitte in der Google Cloud Console die „Google Drive API“ aktivieren.');
      throw new Error((j.error && j.error.message) || ('Google-Drive-Fehler ' + r.status));
    }
    return j;
  }
  async function liste() {
    const out = []; let tok = '';
    for (let i = 0; i < 50; i++) {
      const q = new URLSearchParams({ spaces: 'appDataFolder', fields: 'nextPageToken,files(id,name,modifiedTime,version,size)', pageSize: '1000' }); if (tok) q.set('pageToken', tok);
      const j = await df('/drive/v3/files?' + q); out.push(...(j.files || [])); tok = j.nextPageToken || ''; if (!tok) break;
    }
    return out;
  }
  const finde = async name => (await df('/drive/v3/files?' + new URLSearchParams({ spaces: 'appDataFolder', q: `name='${name}' and trashed=false`, fields: 'files(id,name,modifiedTime,version,size)' }))).files?.[0] || null;
  const laden = id => df('/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', { roh: true });
  async function schreiben(name, buf, id) {
    if (id) return df('/upload/drive/v3/files/' + encodeURIComponent(id) + '?uploadType=media&fields=id,version,modifiedTime', { method: 'PATCH', headers: { 'content-type': 'application/octet-stream' }, body: buf });
    const grenze = 'oh' + crypto.randomBytes(8).toString('hex');
    const body = Buffer.concat([Buffer.from(`--${grenze}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${grenze}\r\ncontent-type: application/octet-stream\r\n\r\n`), buf, Buffer.from(`\r\n--${grenze}--`)]);
    return df('/upload/drive/v3/files?uploadType=multipart&fields=id,version,modifiedTime', { method: 'POST', headers: { 'content-type': 'multipart/related; boundary=' + grenze }, body });
  }
  const fehler = e => ({ ok: false, message: String((e && e.message) || e), fremd: !!(e && e.fremd) });

  // ---------- Geräteliste (verschlüsselt: geraete.enc) ----------
  async function geraeteLesen() { const f = await finde('geraete.enc'); if (!f) return { f: null, liste: [] }; return { f, liste: JSON.parse(auspacken(await laden(f.id)).toString('utf8')).liste || [] }; }
  const geraeteSchreiben = async (f, l) => schreiben('geraete.enc', verpacken(Buffer.from(JSON.stringify({ liste: l }))), f && f.id);

  // ---------- IPC ----------
  ipcMain.handle('oh:syncStatus', () => {
    const p = prefsRead(), c = kal.gClient(), scope = p.gScope || '';
    return { an: !!p.syncAn, hatSchluessel: !!schluessel(), google: TEST ? true : !!c.refresh, appdata: TEST ? true : /drive\.appdata/.test(scope), geraet: geraet(), zuletzt: p.syncZuletzt || '' };
  });
  // Einschalten: vorhandene Daten auf Drive mit eigenem Schlüssel lesbar? Sonst Rückfrage (fremd) – nichts wird ungefragt gelöscht.
  ipcMain.handle('oh:syncEin', async (e, an) => {
    try {
      const p = prefsRead();
      if (!an) { p.syncAn = false; prefsWrite(p); return { ok: true }; }
      const f = await finde('zustand.enc');
      if (!schluessel()) {
        if (f) return { ok: false, fremd: true, message: 'Auf Google Drive liegen schon Home-Office-Daten mit einem anderen Schlüssel (z. B. von einer früheren Installation).' };
        kal.setSecret('syncKey', crypto.randomBytes(32).toString('base64'));
      } else if (f) { try { auspacken(await laden(f.id)); } catch (err) { if (err.fremd) return { ok: false, fremd: true, message: err.message }; throw err; } }
      p.syncAn = true; prefsWrite(p); return { ok: true };
    } catch (err) { return fehler(err); }
  });
  // Alles im App-Ordner löschen und mit neuem Schlüssel neu beginnen (nur nach Bestätigung in der Oberfläche)
  ipcMain.handle('oh:syncNeuBeginnen', async () => {
    try { for (const f of await liste()) await df('/drive/v3/files/' + encodeURIComponent(f.id), { method: 'DELETE' });
      kal.setSecret('syncKey', crypto.randomBytes(32).toString('base64')); const p = prefsRead(); p.syncAn = true; prefsWrite(p); return { ok: true }; }
    catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncHolen', async () => {
    try {
      const alle = await liste(), z = alle.find(f => f.name === 'zustand.enc');
      const dateien = alle.filter(f => /^datei-/.test(f.name)).map(f => f.name.slice(6, -4));
      if (!z) return { ok: true, vorhanden: false, version: '', dateien };
      return { ok: true, vorhanden: true, version: String(z.version || z.modifiedTime), daten: auspacken(await laden(z.id)).toString('utf8'), dateien };
    } catch (err) { return fehler(err); }
  });
  // Nur schreiben, wenn sich der Stand auf Drive seit dem Holen nicht geändert hat (sonst neu zusammenführen)
  ipcMain.handle('oh:syncSenden', async (e, json, basis) => {
    try {
      const z = await finde('zustand.enc'), jetzt = z ? String(z.version || z.modifiedTime) : '';
      if (jetzt !== String(basis || '')) return { ok: false, veraltet: true };
      const r = await schreiben('zustand.enc', verpacken(Buffer.from(String(json), 'utf8')), z && z.id);
      const p = prefsRead(); p.syncZuletzt = new Date().toISOString(); prefsWrite(p);
      return { ok: true, version: String(r.version || r.modifiedTime || '') };
    } catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncDateiHoch', async (e, id, meta, buf) => {
    try {
      const kopf = Buffer.from(JSON.stringify(meta || {}), 'utf8'), l = Buffer.alloc(4); l.writeUInt32BE(kopf.length);
      const f = await finde('datei-' + id + '.enc');
      await schreiben('datei-' + id + '.enc', verpacken(Buffer.concat([l, kopf, Buffer.from(buf)])), f && f.id); return { ok: true };
    } catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncDateiRunter', async (e, id) => {
    try {
      const f = await finde('datei-' + id + '.enc'); if (!f) return { ok: false, message: 'Datei nicht gefunden.' };
      const b = auspacken(await laden(f.id)), n = b.readUInt32BE(0);
      return { ok: true, meta: JSON.parse(b.subarray(4, 4 + n).toString('utf8')), buf: b.subarray(4 + n) };
    } catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncGeraete', async () => { try { return { ok: true, liste: (await geraeteLesen()).liste }; } catch (err) { return fehler(err); } });
  ipcMain.handle('oh:syncGeraetAbmelden', async (e, id) => {
    try { const g = await geraeteLesen(); await geraeteSchreiben(g.f, g.liste.filter(x => x.id !== id));
      if (idOk(id)) { for (const f of await liste()) if (f.name === 'fuer-' + id + '.enc' || f.name === 'von-' + id + '.enc' || f.name.startsWith('g-' + id + '-')) await loeschen(f.id); kal.setSecret('geraet:' + id, ''); }
      return { ok: true }; }
    catch (err) { return fehler(err); }
  });

  // ---------- Geräte mit eigenem Schlüssel (2.24) ----------
  const loeschen = id => df('/drive/v3/files/' + encodeURIComponent(id), { method: 'DELETE' }).catch(() => {});
  function gk(id) { if (!idOk(id)) throw new Error('Ungültiges Gerät.'); const k = geraetSchluessel(id); if (!k) throw new Error('Für dieses Gerät gibt es keinen Schlüssel.'); return k; }
  ipcMain.handle('oh:syncGeraetHolen', async (e, id) => {
    try { const k = gk(id), f = await finde('von-' + id + '.enc'); if (!f) return { ok: true, vorhanden: false };
      return { ok: true, vorhanden: true, daten: auspacken(await laden(f.id), k).toString('utf8') }; }
    catch (err) { return fehler(err); }
  });
  // ---------- Scans vom Handy (2.24): scan-<Gerät>-<Zeit>.enc = Länge + Kopf (JSON) + PDF → Zielordner am PC, danach auf Drive löschen ----------
  const path = require('path'), fs = require('fs');
  const scanZielStd = () => path.join(app.getPath('documents'), 'Home Office Scans');
  const scanZiel = () => prefsRead().scanZiel || scanZielStd();
  const sauber = s => String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  ipcMain.handle('oh:scanZiel', () => ({ ok: true, pfad: scanZiel(), standard: !prefsRead().scanZiel }));
  ipcMain.handle('oh:scanZielWaehlen', async () => {
    const { dialog } = require('electron');
    const r = await dialog.showOpenDialog(getWin(), { title: 'Ordner für Handy-Scans', defaultPath: scanZiel(), properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return { ok: false };
    const p = prefsRead(); p.scanZiel = r.filePaths[0]; prefsWrite(p); return { ok: true, pfad: p.scanZiel };
  });
  ipcMain.handle('oh:syncScansHolen', async () => {
    try {
      const out = [], ziel = scanZiel();
      for (const f of await liste()) {
        const m = /^scan-([A-Za-z0-9_-]{1,60})-(\d+)\.enc$/.exec(f.name); if (!m) continue;
        let b; try { b = auspacken(await laden(f.id), geraetSchluessel(m[1]) || schluessel()); } catch (err) { continue; } // fremder Schlüssel: liegen lassen
        const n = b.readUInt32BE(0), meta = JSON.parse(b.subarray(4, 4 + n).toString('utf8')), pdf = b.subarray(4 + n);
        if (pdf.subarray(0, 4).toString() !== '%PDF') { await loeschen(f.id); continue; }
        const datum = /^\d{4}-\d{2}-\d{2}$/.test(meta.datum || '') ? meta.datum : new Date(Number(m[2])).toISOString().slice(0, 10);
        const basis = [datum, sauber(meta.person), sauber(meta.titel) || 'Scan'].filter(Boolean).join('_');
        fs.mkdirSync(ziel, { recursive: true });
        let name = basis + '.pdf'; for (let i = 2; fs.existsSync(path.join(ziel, name)); i++) name = basis + ' (' + i + ').pdf';
        const tmp = path.join(ziel, name + '.teil'); fs.writeFileSync(tmp, pdf); fs.renameSync(tmp, path.join(ziel, name));
        await loeschen(f.id);
        out.push({ name, pfad: path.join(ziel, name), meta: Object.assign({}, meta, { datum }), geraet: m[1], pdf });
      }
      return { ok: true, scans: out, ziel };
    } catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncGeraetSenden', async (e, id, json) => {
    try { const k = gk(id), f = await finde('fuer-' + id + '.enc'); await schreiben('fuer-' + id + '.enc', verpacken(Buffer.from(String(json), 'utf8'), k), f && f.id); return { ok: true }; }
    catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncGeraetAendern', async (e, id, a) => {
    try { const g = await geraeteLesen(), x = g.liste.find(y => y.id === id); if (!x) return { ok: false, message: 'Gerät nicht gefunden.' };
      if (a && a.profil !== undefined) x.profil = String(a.profil); if (a && a.rechte) x.rechte = a.rechte; if (a && /^(de|en|ar)$/.test(a.sprache || '')) x.sprache = a.sprache; x.geaendert = new Date().toISOString();
      await geraeteSchreiben(g.f, g.liste); return { ok: true, geraet: x }; }
    catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncGeraetDateien', async (e, id) => {
    try { if (!idOk(id)) throw new Error('Ungültiges Gerät.'); const vor = 'g-' + id + '-';
      return { ok: true, ids: (await liste()).filter(f => f.name.startsWith(vor) && f.name.endsWith('.enc')).map(f => f.name.slice(vor.length, -4)) }; }
    catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncGeraetDateiHoch', async (e, id, fileId, meta, buf) => {
    try { const k = gk(id); if (!idOk(fileId)) throw new Error('Ungültige Datei.');
      const kopf = Buffer.from(JSON.stringify(meta || {}), 'utf8'), l = Buffer.alloc(4); l.writeUInt32BE(kopf.length);
      const name = 'g-' + id + '-' + fileId + '.enc', f = await finde(name);
      await schreiben(name, verpacken(Buffer.concat([l, kopf, Buffer.from(buf)]), k), f && f.id); return { ok: true }; }
    catch (err) { return fehler(err); }
  });
  ipcMain.handle('oh:syncGeraetDateiRunter', async (e, id, fileId) => {
    try { const k = gk(id); if (!idOk(fileId)) throw new Error('Ungültige Datei.');
      const f = await finde('g-' + id + '-' + fileId + '.enc'); if (!f) return { ok: false, message: 'Datei nicht gefunden.' };
      const b = auspacken(await laden(f.id), k), n = b.readUInt32BE(0);
      return { ok: true, meta: JSON.parse(b.subarray(4, 4 + n).toString('utf8')), buf: b.subarray(4 + n) }; }
    catch (err) { return fehler(err); }
  });

  // Google-Anmeldung nur für den versteckten Sync-Ordner (Scope drive.appdata) – das Gerät kommt damit nicht an Mail, Kalender oder Dateien.
  // Das Ergebnis wird nicht am PC gespeichert, sondern nur an das Gerät gegeben.
  function appdataAnmeldung() {
    if (TEST) return Promise.resolve({ ok: true, refresh: 'test' });
    const { shell } = require('electron');
    const c = kal.gClient(); if (!c.id || !c.secret) return Promise.resolve({ ok: false, message: 'Google ist am Computer nicht eingerichtet.' });
    const verifier = crypto.randomBytes(48).toString('base64url'), challenge = crypto.createHash('sha256').update(verifier).digest('base64url'), state = crypto.randomBytes(16).toString('hex');
    return new Promise(resolve => {
      let fertig = false;
      const srv = http.createServer(async (req, res) => {
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname !== '/') { res.writeHead(404); return res.end(); }
        const seite = msg => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><meta charset="utf-8"><body style="font-family:Segoe UI,sans-serif;background:#F4F0E8;color:#1B2A44;display:grid;place-items:center;height:100vh"><div><h2>Home Office</h2><p>${msg}</p><p>Du kannst dieses Fenster schließen.</p></div>`); };
        if (u.searchParams.get('state') !== state) return seite('Ungültige Anfrage.');
        const code = u.searchParams.get('code'); if (!code) { seite('Anmeldung abgebrochen.'); return ende({ ok: false, message: 'Google-Anmeldung abgebrochen.' }); }
        try {
          const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ code, client_id: c.id, client_secret: c.secret, redirect_uri: `http://127.0.0.1:${srv.address().port}`, grant_type: 'authorization_code', code_verifier: verifier }) });
          const j = await r.json();
          if (!r.ok || !j.refresh_token) throw new Error(j.error_description || j.error || 'Keine Anmeldung erhalten.');
          let mail = ''; try { mail = JSON.parse(Buffer.from(String(j.id_token || '').split('.')[1] || '', 'base64url').toString('utf8')).email || ''; } catch (e) {}
          const soll = String(prefsRead().gEmail || '').toLowerCase();
          if (soll && mail && mail.toLowerCase() !== soll) {
            fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(j.refresh_token), { method: 'POST' }).catch(() => {});
            seite('Falsches Google-Konto. Bitte mit ' + soll + ' anmelden.'); return ende({ ok: false, message: 'Bitte mit demselben Google-Konto anmelden wie am Computer (' + soll + ').' });
          }
          seite('Das Gerät darf jetzt synchronisieren.'); ende({ ok: true, refresh: j.refresh_token });
        } catch (err) { seite('Fehler: ' + String(err.message || err)); ende({ ok: false, message: String(err.message || err) }); }
      });
      const ende = r => { if (fertig) return; fertig = true; setTimeout(() => srv.close(), 500); const w = getWin(); if (w && !w.isDestroyed()) { w.show(); w.focus(); } resolve(r); };
      srv.listen(0, '127.0.0.1', () => {
        shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: c.id, redirect_uri: `http://127.0.0.1:${srv.address().port}`, response_type: 'code',
          scope: 'openid email https://www.googleapis.com/auth/drive.appdata', access_type: 'offline', prompt: 'consent', state, code_challenge: challenge, code_challenge_method: 'S256', login_hint: prefsRead().gEmail || '' }));
      });
      setTimeout(() => ende({ ok: false, message: 'Zeit abgelaufen – bitte erneut koppeln.' }), 5 * 60000);
    });
  }

  // ---------- Kopplung im Heimnetz ----------
  // QR-Code = http://<IP>:<Port>/k?t=<Token>#<Einmal-Schlüssel>. Ablauf (2.24): Handy POST /k {v:2, id, name, art} → Anfrage wartet,
  // am PC erscheint „Annehmen / Ablehnen“ mit Profil und Rechten → Handy fragt GET /s?t=…&a=<Anfrage> bis zur Entscheidung und erhält dann
  // das Paket, mit dem Einmal-Schlüssel verschlüsselt (AES-256-GCM). Gültig 10 Minuten.
  let kopp = null; // {srv, token, key, bis, anfrage, timer}
  function koppStop() { if (kopp) { clearTimeout(kopp.timer); try { kopp.srv && kopp.srv.close(); } catch (e) {} kopp.srv = null; } }
  function lanIps() {
    const all = [];
    for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) all.push(a.address);
    const rank = ip => /^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;
    return all.sort((a, b) => rank(a) - rank(b));
  }
  const senden = (kanal, x) => { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send(kanal, x); };
  ipcMain.handle('oh:syncKoppeln', async () => {
    try {
      const p = prefsRead();
      if (!p.syncAn || !schluessel()) return { ok: false, message: 'Bitte zuerst die Synchronisation einschalten.' };
      if (!p.lizenz) return { ok: false, message: 'Das Programm ist noch nicht aktiviert.' };
      koppStop();
      const token = crypto.randomBytes(16).toString('hex'), key = crypto.randomBytes(32);
      const srv = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://x');
        const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(o)); };
        if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, GET' }); return res.end(); }
        if (!kopp || u.searchParams.get('t') !== kopp.token || Date.now() > kopp.bis) return json(403, { ok: false, message: 'Der QR-Code ist abgelaufen. Bitte am Computer neu erzeugen.' });
        const a = kopp.anfrage;
        if (req.method === 'GET' && u.pathname === '/s') {
          if (!a || u.searchParams.get('a') !== a.id) return json(404, { ok: false, message: 'Unbekannte Anfrage.' });
          if (a.status === 'abgelehnt') return json(200, { ok: false, abgelehnt: true, message: 'Die Kopplung wurde am Computer abgelehnt.' });
          if (a.status === 'fehler') return json(200, { ok: false, message: a.message || 'Kopplung fehlgeschlagen.' });
          if (a.status !== 'fertig') return json(200, { ok: true, warten: true });
          json(200, Object.assign({ ok: true }, a.antwort)); a.status = 'abgeholt'; setTimeout(koppStop, 1000); return;
        }
        if (req.method !== 'POST' || u.pathname !== '/k') return json(404, { ok: false });
        let body = ''; req.on('data', c => { body += c; if (body.length > 10000) req.destroy(); });
        req.on('end', () => {
          try {
            const d = JSON.parse(body || '{}');
            if (d.v !== 2) return json(426, { ok: false, message: 'Bitte die Home-Office-App auf dem Handy aktualisieren und dann neu koppeln.' });
            const neu = { id: idOk(d.id) ? d.id : ('m_' + crypto.randomBytes(6).toString('hex')), name: String(d.name || 'Android').slice(0, 60), art: d.art === 'tablet' ? 'tablet' : 'handy' };
            if (a && ['warten', 'fertig'].includes(a.status) && a.geraet.id !== neu.id) return json(409, { ok: false, message: 'Am Computer wartet schon eine andere Anfrage.' });
            if (a && a.geraet.id === neu.id && a.status === 'warten') return json(200, { ok: true, warten: true, anfrage: a.id });
            kopp.anfrage = { id: crypto.randomBytes(9).toString('hex'), geraet: neu, status: 'warten' };
            senden('oh:syncAnfrage', { anfrage: kopp.anfrage.id, geraet: neu });
            json(200, { ok: true, warten: true, anfrage: kopp.anfrage.id });
          } catch (err) { json(500, { ok: false, message: String(err.message || err) }); }
        });
      });
      await new Promise((resolve, reject) => { srv.once('error', reject); srv.listen(0, '0.0.0.0', resolve); });
      kopp = { srv, token, key, bis: Date.now() + 10 * 60000, anfrage: null, timer: setTimeout(koppStop, 10 * 60000) };
      const ips = lanIps(); if (!ips.length) { koppStop(); return { ok: false, message: 'Kein Heimnetz (WLAN/LAN) gefunden.' }; }
      const url = `http://${ips[0]}:${srv.address().port}/k?t=${token}#${key.toString('base64url')}`;
      const qr = await require('qrcode').toDataURL('homeoffice:' + url, { margin: 2, width: 480, errorCorrectionLevel: 'L' });
      return { ok: true, qr, url, bis: kopp.bis };
    } catch (err) { koppStop(); return fehler(err); }
  });
  // Gerät anlegen (gemeinsam für Android-Anfrage und iPhone-Link): Geräteschlüssel, Eintrag in geraete.enc, erste Fassung fuer-<id>.enc, Paket
  async function geraetAnlegen(g, a, nochGueltig) {
    const p = prefsRead(), s = kal.secrets(), c = kal.gClient();
    let refresh = c.refresh;
    if (!a.schluessel) { const r = await appdataAnmeldung(); if (!r.ok) return { ok: false, message: r.message }; refresh = r.refresh; }
    if (nochGueltig && !nochGueltig()) return { ok: false, message: 'Die Anfrage ist abgelaufen.' };
    const key = crypto.randomBytes(32);
    kal.setSecret('geraet:' + g.id, key.toString('base64'));
    const eintrag = Object.assign({}, g, { seit: new Date().toISOString(), modus: 'geraet', profil: String(a.profil || 'alle'), rechte: a.rechte || {}, schluessel: !!a.schluessel, sprache: /^(de|en|ar)$/.test(a.sprache || '') ? a.sprache : (p.lang || 'de') });
    const gl = await geraeteLesen(); await geraeteSchreiben(gl.f, gl.liste.filter(x => x.id !== g.id).concat(eintrag));
    for (const n of ['fuer-', 'von-']) { const alt = await finde(n + g.id + '.enc'); if (alt) await loeschen(alt.id); }
    await schreiben('fuer-' + g.id + '.enc', verpacken(Buffer.from(String(a.fuer || '{}'), 'utf8'), key));
    const paket = { v: 2, modus: 'geraet', lizenz: p.lizenz || '', pc: lizenz.geraeteId(), pcName: os.hostname(), geraetKey: key.toString('base64'),
      google: { id: c.id, secret: c.secret, refresh, email: p.gEmail || '' }, sprache: eintrag.sprache, geraet: eintrag, profil: eintrag.profil, rechte: eintrag.rechte, schluessel: !!a.schluessel };
    if (a.schluessel) Object.assign(paket, { gemini: s.gemini || '', geminiModell: p.kiModel || '', mail: (p.mail || []).map(m => Object.assign({}, m, { passwort: s['mail:' + m.id] || '' })) });
    return { ok: true, paket, eintrag };
  }
  // 2.25: iPhone (Web-App). Safari darf aus der https-Seite das Heimnetz nicht erreichen → kein Kopplungsserver.
  // Stattdessen: am PC Profil/Rechte wählen → Gerät sofort anlegen → Paket (gzip, AES-256-GCM, neuer Schlüssel) steht im Link-Anker
  // https://…/office-home/#k=<iv|tag|daten>.<schlüssel>. Der Anker geht nie an einen Server; der QR-Code wird nur am PC angezeigt.
  const WEBAPP_URL = 'https://laith3bew-commit.github.io/office-home/';
  ipcMain.handle('oh:syncIphoneKoppeln', async (e, a) => {
    try {
      a = a || {}; const p = prefsRead();
      if (!p.syncAn || !schluessel()) return { ok: false, message: 'Bitte zuerst die Synchronisation einschalten.' };
      if (!p.lizenz) return { ok: false, message: 'Das Programm ist noch nicht aktiviert.' };
      if (!idOk(a.id)) return { ok: false, message: 'Ungültiges Gerät.' };
      const g = { id: a.id, name: String(a.name || 'iPhone').slice(0, 60), art: 'handy', plattform: 'ios' };
      const r0 = await geraetAnlegen(g, a); if (!r0.ok) return r0;
      const key = crypto.randomBytes(32), iv = crypto.randomBytes(12), ci = crypto.createCipheriv('aes-256-gcm', key, iv);
      const ct = Buffer.concat([ci.update(zlib.gzipSync(Buffer.from(JSON.stringify(r0.paket), 'utf8'), { level: 9 })), ci.final()]);
      const url = WEBAPP_URL + '#k=' + Buffer.concat([iv, ci.getAuthTag(), ct]).toString('base64url') + '.' + key.toString('base64url');
      const qr = await require('qrcode').toDataURL(url, { margin: 2, width: 560, errorCorrectionLevel: 'L' });
      senden('oh:syncGekoppelt', r0.eintrag);
      return { ok: true, qr, url, geraet: r0.eintrag };
    } catch (err) { return fehler(err); }
  });
  // Entscheidung am PC. a = {ok, profil, rechte, schluessel, fuer (JSON der ersten Fassung)}
  ipcMain.handle('oh:syncAnfrageAntwort', async (e, anfrageId, a) => {
    const an = kopp && kopp.anfrage;
    if (!an || an.id !== anfrageId || an.status !== 'warten') return { ok: false, message: 'Die Anfrage ist abgelaufen.' };
    a = a || {};
    if (!a.ok) { an.status = 'abgelehnt'; clearTimeout(kopp.timer); kopp.timer = setTimeout(koppStop, 30000); return { ok: true }; }
    try {
      an.status = 'pruefe';
      const r0 = await geraetAnlegen(an.geraet, a, () => !!kopp && kopp.anfrage === an);
      if (!r0.ok) { an.status = 'warten'; return r0; }
      const { paket, eintrag } = r0;
      const iv = crypto.randomBytes(12), ci = crypto.createCipheriv('aes-256-gcm', kopp.key, iv);
      const ct = Buffer.concat([ci.update(Buffer.from(JSON.stringify(paket), 'utf8')), ci.final()]);
      an.antwort = { iv: iv.toString('base64'), tag: ci.getAuthTag().toString('base64'), daten: ct.toString('base64') }; an.status = 'fertig';
      senden('oh:syncGekoppelt', eintrag);
      return { ok: true, geraet: eintrag };
    } catch (err) { an.status = 'warten'; return fehler(err); }
  });
  ipcMain.handle('oh:syncKoppelnStop', () => { koppStop(); kopp = null; return { ok: true }; });
};
