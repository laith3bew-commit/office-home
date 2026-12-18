/* Home Office – Knopf „Vorschauen“ in Bearbeiten-Fenstern (Leon 17.12.2026)
   Aufgaben/Fristen, Termine, Verträge und Buchungen mit verknüpftem Dokument (docId, sonst Dokument aus dem Eingang)
   bekommen unten den Knopf „Vorschauen“. Er öffnet das Original (PDF/Bild) in einem Fenster im Programm über dem Formular;
   Schließen führt zurück ins Formular. Ohne verknüpfte Datei erscheint kein Knopf. Handy: Datei wird bei Bedarf vom Computer geholt. */
(function () {
  if (typeof openForm !== 'function') return;
  const T = (de, ar, en) => (typeof window.ohTx === 'function' ? window.ohTx(de, ar, en) : de);
  const skript = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  let pdfP = null;
  const pdfjs = () => pdfP || (pdfP = (async () => { if (!window.pdfjsLib) { await skript('lib/pdfjs/pdf.worker.min.js'); await skript('lib/pdfjs/pdf.min.js'); } const L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js'; return L; })());

  // Dokument zu einem Eintrag finden: eigenes docId, sonst erstes Dokument des Eingangs, aus dem der Eintrag stammt
  function dokVon(daten) {
    if (!daten) return null;
    const docs = S.documents || [], hat = d => d && d.fileId;
    let d = daten.docId && docs.find(x => x.id === daten.docId);
    if (hat(d)) return d;
    const eg = daten.neu && daten.neu.eg && (S.eingang || []).find(x => x.id === daten.neu.eg);
    if (eg) for (const id of eg.docIds || []) { d = docs.find(x => x.id === id); if (hat(d)) return d; }
    return null;
  }
  async function dateiHolen(d) {
    let f = await fileGet(d.fileId);
    if (f && f.blob) return f;
    const OH = window.officeHome;
    if (OH && OH.mobil && OH.syncDateiRunter) { // Handy: erst beim Öffnen vom Computer holen
      const r = await OH.syncDateiRunter(d.fileId);
      if (r && r.ok) { const typ = (r.meta && (r.meta.type || r.meta.typ)) || d.fileType || ''; return { blob: new Blob([r.buf], { type: typ }), type: typ, name: (r.meta && r.meta.name) || d.fileName || '' }; }
    }
    return null;
  }

  function zu() { const v = document.getElementById('ohVorschau'); if (v) { if (v._urls) v._urls.forEach(u => URL.revokeObjectURL(u)); v.remove(); } }
  async function zeigen(d) {
    zu();
    const bg = document.createElement('div'); bg.id = 'ohVorschau'; bg._urls = [];
    bg.innerHTML = `<div class="vsbox" role="dialog" aria-modal="true"><div class="vskopf"><b>${esc(d.title || d.fileName || '')}</b>
      <span class="sp"></span>${window.officeHome && window.officeHome.openFile ? `<button class="btn sm" data-vs="extern">${icon('dokumente')}${T('Mit Standardprogramm öffnen', 'افتح ببرنامج الجهاز', 'Open with default app')}</button>` : ''}
      <button class="btn sm pri" data-vs="zu">${icon('schliessen')}${T('Schließen', 'سكّر', 'Close')}</button></div>
      <div class="vsinhalt"><div class="vslade small muted">${T('Wird geladen …', 'عم يحمّل …', 'Loading …')}</div></div></div>`;
    document.body.appendChild(bg);
    bg.addEventListener('click', e => { if (e.target === bg) return zu(); const b = e.target.closest('[data-vs]'); if (!b) return; if (b.dataset.vs === 'zu') zu(); if (b.dataset.vs === 'extern') openDoc(d); });
    const inhalt = bg.querySelector('.vsinhalt');
    try {
      const f = await dateiHolen(d);
      if (!document.body.contains(bg)) return;
      if (!f) { inhalt.innerHTML = `<div class="empty">${T('Die Datei ist auf diesem Gerät nicht vorhanden.', 'الملف مش موجود على هالجهاز.', 'The file is not available on this device.')}</div>`; return; }
      const typ = f.type || f.blob.type || d.fileType || '';
      if (/^image\//.test(typ)) { const u = URL.createObjectURL(f.blob); bg._urls.push(u); inhalt.innerHTML = `<img class="vsseite" src="${u}" alt="">`; return; }
      if (!/pdf/i.test(typ) && !/\.pdf$/i.test(f.name || d.fileName || '')) { inhalt.innerHTML = `<div class="empty">${T('Für diese Datei gibt es keine Vorschau.', 'ما في معاينة لهالملف.', 'No preview for this file.')}</div>`; return; }
      const L = await pdfjs(), pdf = await L.getDocument({ data: new Uint8Array(await f.blob.arrayBuffer()) }).promise;
      inhalt.innerHTML = '';
      const breite = Math.min(900, inhalt.clientWidth - 24) || 600, dpr = Math.min(2, window.devicePixelRatio || 1);
      for (let i = 1; i <= Math.min(pdf.numPages, 60); i++) {
        if (!document.body.contains(bg)) return;
        const seite = await pdf.getPage(i), v1 = seite.getViewport({ scale: 1 }), sc = breite / v1.width, vp = seite.getViewport({ scale: sc * dpr });
        const c = document.createElement('canvas'); c.className = 'vsseite'; c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.style.width = Math.round(vp.width / dpr) + 'px';
        inhalt.appendChild(c);
        await seite.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        await new Promise(r => setTimeout(r, 15)); // Oberfläche zwischen den Seiten atmen lassen (pdf.js ohne Worker)
      }
    } catch (e) { inhalt.innerHTML = `<div class="empty">${T('Vorschau nicht möglich: ', 'المعاينة ما زبطت: ', 'Preview failed: ')}${esc(e.message || String(e))}</div>`; }
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('ohVorschau')) { e.stopImmediatePropagation(); zu(); } }, true);

  const alt = openForm;
  window.openForm = function (o) {
    const form = alt.apply(this, arguments);
    try {
      const bg = document.getElementById('modal'), acts = bg && bg.querySelector('.modal > .acts');
      const daten = o && o.data, mitWahl = form && form.elements && form.elements.docId; // Termin: Dokument im Formular wählbar
      const aktuell = () => { const id = mitWahl && mitWahl.value; return id ? dokVon({ docId: id }) : dokVon(daten); };
      if (acts && (aktuell() || mitWahl)) {
        const b = document.createElement('button'); b.className = 'btn'; b.dataset.vsKnopf = '1'; b.type = 'button';
        b.innerHTML = icon('dokumente') + T('Vorschauen', 'معاينة', 'Preview');
        const sp = acts.querySelector('.sp'); acts.insertBefore(b, sp || acts.firstChild);
        const pruefen = () => { b.hidden = !aktuell(); };
        pruefen(); if (mitWahl) mitWahl.addEventListener('change', pruefen);
        b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const d = aktuell(); if (d) zeigen(d); });
      }
    } catch (e) { console.warn('Vorschauen', e); }
    return form;
  };
  window.ohVorschau = { zeigen, dokVon, zu };

  const css = document.createElement('style'); css.id = 'vsCss';
  css.textContent = `#ohVorschau{position:fixed;inset:0;z-index:2000;background:rgba(8,13,24,.62);backdrop-filter:blur(3px);display:grid;place-items:center;padding:24px}
#ohVorschau .vsbox{width:min(980px,100%);height:min(92vh,1200px);display:flex;flex-direction:column;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius,20px);box-shadow:0 30px 80px rgba(0,0,0,.45);overflow:hidden}
:root[data-look=glas] #ohVorschau .vsbox{background:var(--glas-fest);border-color:var(--glas-rand);backdrop-filter:var(--glas-blur)}
#ohVorschau .vskopf{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line)}
#ohVorschau .vskopf b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#ohVorschau .vskopf .sp{flex:1}
#ohVorschau .vsinhalt{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;align-items:center;gap:12px;background:rgba(0,0,0,.18)}
#ohVorschau .vsseite{max-width:100%;height:auto;background:#fff;border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.3)}
#ohVorschau .vslade{margin:auto}
@media (max-width:760px){#ohVorschau{padding:0}#ohVorschau .vsbox{width:100%;height:100%;border-radius:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}#ohVorschau .vskopf .btn[data-vs=extern]{display:none}}`;
  document.head.appendChild(css);
})();
