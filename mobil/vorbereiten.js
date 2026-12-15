// Kopiert die Oberfläche des Desktop-Programms nach mobil/www und setzt die Handy-Dateien ein.
// Eine Codebasis: OfficeHome.html + Module bleiben unverändert, nur hier kommen Brücke, Handy-CSS und Handy-Oberfläche dazu.
// Aufruf: node vorbereiten.js   (danach: npx cap sync android)
'use strict';
const fs = require('fs'), path = require('path');
const HIER = __dirname, QUELLE = path.join(HIER, '..'), ZIEL = path.join(HIER, 'www');
const pkg = require(path.join(QUELLE, 'package.json'));

// Web-Dateien aus build.files; Hauptprozess-Dateien und das 3D-Büro (nicht auf dem Handy) bleiben weg
const AUSSER = /(^|[\\/])(main|preload|buero-preload|.*-main)\.js$|^buero\.html$|^phone\.html$|^package\.json$/;
function muster(m) { return new RegExp('^' + m.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/\*/g, '.*').replace(/\*/g, '[^/]*') + '$'); }
function alle(dir, rel = '') { const out = []; for (const d of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) { const r = rel ? rel + '/' + d.name : d.name; if (d.isDirectory()) out.push(...alle(dir, r)); else out.push(r); } return out; }

fs.rmSync(ZIEL, { recursive: true, force: true }); fs.mkdirSync(ZIEL, { recursive: true });
const M = pkg.build.files.map(muster), dateien = alle(QUELLE).filter(f => !/^(node_modules|mobil|dist|\.git|scratchpad)\//.test(f) && M.some(m => m.test(f)) && !AUSSER.test(f));
for (const f of dateien) { const z = path.join(ZIEL, f); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.copyFileSync(path.join(QUELLE, f), z); }

// Handy-Dateien
const kopie = (von, nach) => fs.copyFileSync(von, path.join(ZIEL, nach));
kopie(path.join(HIER, 'web', 'mobil-bruecke.js'), 'mobil-bruecke.js');
kopie(path.join(HIER, 'web', 'mobil.js'), 'mobil.js');
kopie(path.join(HIER, 'web', 'mobil.css'), 'mobil.css');
kopie(path.join(HIER, 'node_modules', 'jsqr', 'dist', 'jsQR.js'), 'jsQR.js');

// index.html = OfficeHome.html + Brücke (früh im <head>), CSS nach glas.css, Oberfläche am Ende
let h = fs.readFileSync(path.join(QUELLE, 'OfficeHome.html'), 'utf8');
const setze = (such, neu) => { if (!h.includes(such)) throw new Error('Stelle nicht gefunden: ' + such); h = h.replace(such, neu); };
setze('<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  `<script>window.OH_MOBIL_VERSION = ${JSON.stringify(pkg.version)};</script>\n<script src="jsQR.js"></script>\n<script src="mobil-bruecke.js"></script>`);
setze('<link rel="stylesheet" href="glas.css">', '<link rel="stylesheet" href="glas.css">\n<link rel="stylesheet" href="mobil.css">');
setze('<script src="sync.js"></script>', '<script src="sync.js"></script>\n<script src="mobil.js"></script>');
fs.writeFileSync(path.join(ZIEL, 'index.html'), h);
fs.rmSync(path.join(ZIEL, 'OfficeHome.html'));
// Versionsnummer der App = Programmversion (versionCode z. B. 2.21.0 → 22100)
const gradle = path.join(HIER, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradle)) {
  const [a, b, c] = pkg.version.split('.').map(Number);
  fs.writeFileSync(gradle, fs.readFileSync(gradle, 'utf8').replace(/versionCode \d+/, 'versionCode ' + (a * 10000 + b * 100 + c)).replace(/versionName "[^"]*"/, `versionName "${pkg.version}"`));
}
console.log(`www vorbereitet: ${dateien.length} Dateien, Version ${pkg.version}`);
