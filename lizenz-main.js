// Home Office – Aktivierung (Hauptprozess)
// Ohne gültigen Aktivierungsschlüssel läuft nur der Demo-Modus. Ein Schlüssel gilt für genau ein Gerät:
// Er enthält die Geräte-ID (aus der Windows-MachineGuid abgeleitet) und ist mit Leons privatem Ed25519-Schlüssel
// signiert (werkzeuge/lizenz.js). Hier steht nur der öffentliche Schlüssel – damit lässt sich nur prüfen, nicht erzeugen.
// Gespeichert wird der Schlüssel in oh-prefs.json („lizenz“). Beta-Schlüssel (HO2-) laufen nach einem Datum ab;
// danach gilt wieder der Demo-Modus, die Live-Daten bleiben unberührt.
'use strict';
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAwRF6jpiWDILNuYIq+WU4GVW1tcU2/F6KKq5txZ07eHA=
-----END PUBLIC KEY-----`;

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(buf, n) { let bits = '', out = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); for (let i = 0; out.length < n; i += 5) out += B32[parseInt(bits.substr(i, 5), 2)]; return out; }
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

let geraetCache = null;
function maschinenKennung() {
  try {
    const out = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
    const m = /MachineGuid\s+REG_SZ\s+([0-9a-f-]+)/i.exec(out); if (m) return m[1].toLowerCase();
  } catch (e) {}
  return null;
}
// Geräte-ID: XXXXX-XXXXX-XXXXX-XXXXX (100 Bit aus SHA-256 der MachineGuid)
function geraeteId() {
  if (geraetCache) return geraetCache;
  const g = maschinenKennung(); if (!g) return null;
  const s = base32(crypto.createHash('sha256').update('home-office|' + g).digest(), 20);
  return (geraetCache = s.match(/.{5}/g).join('-'));
}

// Lokales Datum JJJJ-MM-TT
function lokalHeute(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const tageZwischen = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const DATUM_RX = /^\d{4}-\d{2}-\d{2}$/;

// Vollversion: HO1-<payload>.<sig>, Signatur über die Nutzdaten.
// Beta (seit 2.18.0): HO2-<payload>.<sig>, Signatur über „HO2|“ + Nutzdaten, Nutzdaten mit „b“ = letzter gültiger Tag.
// Durch das Präfix in der Signatur lässt sich ein Beta-Schlüssel nicht zu „HO1-“ umbenennen – ältere Versionen lehnen ihn ab.
// stichtag: das Datum, gegen das der Ablauf geprüft wird (heute, aber nie früher als das zuletzt gesehene Datum).
function pruefe(key, stichtag) {
  const id = geraeteId();
  if (!id) return { aktiv: false, geraet: null, fehler: 'Die Geräte-ID konnte nicht gelesen werden.' };
  if (!key) return { aktiv: false, geraet: id };
  const m = /^HO([12])-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(key).replace(/\s+/g, ''));
  if (!m) return { aktiv: false, geraet: id, fehler: 'Das ist kein gültiger Aktivierungsschlüssel (er beginnt mit „HO1-“ oder „HO2-“).' };
  const beta = m[1] === '2';
  let p; try {
    const payload = unb64u(m[2]);
    const signiert = beta ? Buffer.concat([Buffer.from('HO2|', 'utf8'), payload]) : payload;
    if (!crypto.verify(null, signiert, crypto.createPublicKey(PUBLIC_KEY), unb64u(m[3]))) return { aktiv: false, geraet: id, fehler: 'Der Aktivierungsschlüssel ist ungültig.' };
    p = JSON.parse(payload.toString('utf8'));
  } catch (e) { return { aktiv: false, geraet: id, fehler: 'Der Aktivierungsschlüssel ist ungültig.' }; }
  if (p.g !== id) return { aktiv: false, geraet: id, fehler: 'Dieser Schlüssel gehört zu einem anderen Gerät. Ein Schlüssel gilt nur für ein Gerät.' };
  if (!beta) return { aktiv: true, geraet: id, kunde: p.k || '', datum: p.d || '' };
  if (p.v !== 2 || !DATUM_RX.test(p.b || '')) return { aktiv: false, geraet: id, fehler: 'Der Aktivierungsschlüssel ist ungültig.' };
  const tag = stichtag || lokalHeute(), rest = tageZwischen(tag, p.b);
  const r = { geraet: id, kunde: p.k || '', datum: p.d || '', beta: true, bis: p.b, rest: Math.max(0, rest) };
  if (rest < 0) return Object.assign(r, { aktiv: false, abgelaufen: true, fehler: 'Die Beta-Zeit ist abgelaufen.' });
  return Object.assign(r, { aktiv: true });
}

module.exports = ({ ipcMain, prefsRead, prefsWrite }) => {
  // Schutz gegen zurückgestellte Uhr: das späteste je gesehene Datum merken und nie davor prüfen
  const stichtag = () => {
    const p = prefsRead(), heute = lokalHeute(), z = DATUM_RX.test(p.lizenzZuletzt || '') ? p.lizenzZuletzt : '';
    if (heute > z) { p.lizenzZuletzt = heute; prefsWrite(p); return heute; }
    return z;
  };
  ipcMain.handle('oh:lizenzStatus', () => pruefe(prefsRead().lizenz, stichtag()));
  ipcMain.handle('oh:lizenzSetzen', (e, key) => {
    const k = String(key || '').replace(/\s+/g, '');
    const r = pruefe(k, stichtag());
    if (!r.aktiv) return r;
    // Eine Vollversion wird nicht durch einen Beta-Schlüssel ersetzt
    const alt = pruefe(prefsRead().lizenz, stichtag());
    if (r.beta && alt.aktiv && !alt.beta) return Object.assign({}, alt, { fehler: 'Das Programm ist schon dauerhaft aktiviert – ein Beta-Schlüssel ist nicht nötig.' });
    const p = prefsRead(); p.lizenz = k; prefsWrite(p);
    return r;
  });
  ipcMain.handle('oh:lizenzEntfernen', () => { const p = prefsRead(); delete p.lizenz; prefsWrite(p); return pruefe(null); });
};
module.exports.pruefe = pruefe;
module.exports.geraeteId = geraeteId;
module.exports.lokalHeute = lokalHeute;
