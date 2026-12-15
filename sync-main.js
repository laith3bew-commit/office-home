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
  const MAX_GERAETE = 2;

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
  async function df(pfad, opt = {}) {
    const token = TEST ? 'test' : await kal.gAccess();
    const r = await fetch(API + pfad, Object.assign({}, opt, { headers: Object.assign({ authorization: 'Bearer ' + token }, opt.headers || {}) }));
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
    try { const g = await geraeteLesen(); await geraeteSchreiben(g.f, g.liste.filter(x => x.id !== id)); return { ok: true }; }
    catch (err) { return fehler(err); }
  });

  // ---------- Kopplung im Heimnetz ----------
  // QR-Code = http://<IP>:<Port>/k?t=<Token>#<Einmal-Schlüssel>. Das Handy holt einmal /k (POST mit Name und Art), erhält das
  // Paket mit dem Einmal-Schlüssel verschlüsselt (AES-256-GCM) und wird in geraete.enc eingetragen. Gültig 10 Minuten, nur einmal.
  let kopp = null; // {srv, token, key, ersetze, bis, ergebnis, timer}
  function koppStop() { if (kopp) { clearTimeout(kopp.timer); try { kopp.srv.close(); } catch (e) {} kopp.srv = null; } }
  function lanIps() {
    const all = [];
    for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) all.push(a.address);
    const rank = ip => /^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3;
    return all.sort((a, b) => rank(a) - rank(b));
  }
  function paket() {
    const p = prefsRead(), s = kal.secrets(), c = kal.gClient();
    const mail = (p.mail || []).map(a => Object.assign({}, a, { passwort: s['mail:' + a.id] || '' }));
    return { v: 1, lizenz: p.lizenz || '', pc: lizenz.geraeteId(), pcName: os.hostname(), syncKey: s.syncKey || '',
      google: { id: c.id, secret: c.secret, refresh: c.refresh, email: p.gEmail || '' }, gemini: s.gemini || '', geminiModell: p.kiModel || '', mail, sprache: p.lang || 'de' };
  }
  ipcMain.handle('oh:syncKoppeln', async (e, ersetze) => {
    try {
      const p = prefsRead();
      if (!p.syncAn || !schluessel()) return { ok: false, message: 'Bitte zuerst die Synchronisation einschalten.' };
      if (!p.lizenz) return { ok: false, message: 'Das Programm ist noch nicht aktiviert.' };
      const g = await geraeteLesen();
      if (g.liste.length >= MAX_GERAETE && !g.liste.some(x => x.id === ersetze)) return { ok: false, voll: true, liste: g.liste };
      koppStop();
      const token = crypto.randomBytes(16).toString('hex'), key = crypto.randomBytes(32);
      const srv = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://x');
        const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(o)); };
        if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' }); return res.end(); }
        if (!kopp || u.searchParams.get('t') !== kopp.token || Date.now() > kopp.bis || kopp.ergebnis) return json(403, { ok: false, message: 'Der QR-Code ist abgelaufen. Bitte am Computer neu erzeugen.' });
        if (req.method !== 'POST' || u.pathname !== '/k') return json(404, { ok: false });
        let body = ''; req.on('data', c => { body += c; if (body.length > 10000) req.destroy(); });
        req.on('end', async () => {
          try {
            const d = JSON.parse(body || '{}'), neu = { id: String(d.id || '').slice(0, 40) || ('m_' + crypto.randomBytes(6).toString('hex')), name: String(d.name || 'Android').slice(0, 60), art: d.art === 'tablet' ? 'tablet' : 'handy', seit: new Date().toISOString() };
            const g2 = await geraeteLesen();
            let l = g2.liste.filter(x => x.id !== neu.id && x.id !== kopp.ersetze);
            if (l.length >= MAX_GERAETE) return json(409, { ok: false, message: 'Es sind schon zwei Geräte gekoppelt.' });
            l.push(neu); await geraeteSchreiben(g2.f, l);
            const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', kopp.key, iv);
            const ct = Buffer.concat([c.update(Buffer.from(JSON.stringify(Object.assign(paket(), { geraet: neu })), 'utf8')), c.final()]);
            kopp.ergebnis = neu; json(200, { ok: true, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), daten: ct.toString('base64') });
            const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send('oh:syncGekoppelt', neu);
            setTimeout(koppStop, 1000);
          } catch (err) { json(500, { ok: false, message: String(err.message || err) }); }
        });
      });
      await new Promise((resolve, reject) => { srv.once('error', reject); srv.listen(0, '0.0.0.0', resolve); });
      kopp = { srv, token, key, ersetze: ersetze || '', bis: Date.now() + 10 * 60000, ergebnis: null, timer: setTimeout(koppStop, 10 * 60000) };
      const ips = lanIps(); if (!ips.length) { koppStop(); return { ok: false, message: 'Kein Heimnetz (WLAN/LAN) gefunden.' }; }
      const url = `http://${ips[0]}:${srv.address().port}/k?t=${token}#${key.toString('base64url')}`;
      const qr = await require('qrcode').toDataURL('homeoffice:' + url, { margin: 2, width: 480, errorCorrectionLevel: 'L' });
      return { ok: true, qr, url, bis: kopp.bis };
    } catch (err) { koppStop(); return fehler(err); }
  });
  ipcMain.handle('oh:syncKoppelnStop', () => { koppStop(); kopp = null; return { ok: true }; });
};
