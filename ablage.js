/* Home Office – Ablage in Dokumenten: Ordner, Hülle, Hefter (Version 2.24)
   Leons Wahl (15.12.2026): Ablagen legt man selbst an und schiebt Dokumente hinein; Ordner/Hülle/Hefter unterscheiden
   sich nur im Aussehen; Karten (Vorschau, Name, Anzahl, Datum) stehen über der Tabelle, umschaltbar auf „nur Tabelle“;
   Handy: zwei Karten je Zeile, Verschieben über das Menü „…“ (lange drücken) statt Ziehen.
   Daten: S.mappen = [{id, art:'ordner'|'huelle'|'hefter', name, personId, erstellt, geaendert}] (oberste Ebene → Sync je Eintrag),
   Dokument: d.mappeId. Anzeige je Gerät: localStorage „oh-ablage“ = 'karten'|'tabelle'. */
(() => {
  if (typeof VIEWS === 'undefined' || !VIEWS.documents) return;
  const T = (de, ar, en) => window.ohTx ? window.ohTx(de, ar, en) : de;
  const M = () => S.mappen || (S.mappen = []);
  const mappe = id => M().find(m => m.id === id);
  const ART = { ordner: T('Ordner', 'ملف', 'Binder'), huelle: T('Hülle', 'غلاف', 'Sleeve'), hefter: T('Hefter', 'دبّاسة', 'Folder') };
  const ansicht = () => localStorage.getItem('oh-ablage') || 'karten';
  const datum = iso => iso ? fmtDate(String(iso).slice(0, 10)) : '';
  const jetzt = () => new Date().toISOString();
  if (UI.mappe === undefined) UI.mappe = '';

  /* ---------- Vorschaubilder (erste Seite) ---------- */
  const VORSCHAU = new Map(); // fileId → Promise<{url, seiten}|null>
  let pdfP = null;
  const skript = src => new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const pdfjs = () => pdfP || (pdfP = (async () => { if (!window.pdfjsLib) { await skript('lib/pdfjs/pdf.worker.min.js'); await skript('lib/pdfjs/pdf.min.js'); } const L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js'; return L; })());
  function vorschau(fileId) {
    if (!fileId) return Promise.resolve(null);
    if (!VORSCHAU.has(fileId)) VORSCHAU.set(fileId, (async () => {
      const v = await fileGet(fileId); if (!v) return null;
      const blob = v.blob instanceof Blob ? v.blob : v instanceof Blob ? v : null; if (!blob) return null;
      const typ = blob.type || v.type || '';
      if (/^image\//.test(typ)) return { url: URL.createObjectURL(blob), seiten: 1 };
      if (/pdf/.test(typ) || /\.pdf$/i.test(v.name || '')) {
        const L = await pdfjs(), doc = await L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
        const seite = await doc.getPage(1), vp0 = seite.getViewport({ scale: 1 }), vp = seite.getViewport({ scale: 420 / vp0.width });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        await seite.render({ canvasContext: g, viewport: vp }).promise;
        const url = URL.createObjectURL(await new Promise(r => c.toBlob(r, 'image/jpeg', .82))); const n = doc.numPages; doc.destroy(); return { url, seiten: n };
      }
      return null;
    })().catch(() => null));
    return VORSCHAU.get(fileId);
  }
  function vorschauenLaden(root) {
    const io = new IntersectionObserver(eintraege => eintraege.forEach(e => {
      if (!e.isIntersecting) return; io.unobserve(e.target); const el = e.target;
      vorschau(el.dataset.ablVs).then(r => {
        if (!r || !el.isConnected) return;
        el.style.backgroundImage = `url("${r.url}")`; el.classList.add('hatbild');
        const z = el.closest('.ablk') && el.closest('.ablk').querySelector('[data-abl-seiten]');
        if (z) z.textContent = r.seiten === 1 ? T('1 Seite', 'صفحة وحدة', '1 page') : T(`${r.seiten} Seiten`, `${r.seiten} صفحات`, `${r.seiten} pages`);
      });
    }), { rootMargin: '200px' });
    root.querySelectorAll('[data-abl-vs]').forEach(el => io.observe(el));
  }

  /* ---------- Karten ---------- */
  const blatt = (d, extra = '') => `<div class="ablblatt${extra}" ${d && d.fileId ? `data-abl-vs="${esc(d.fileId)}"` : ''}>${d ? `<div class="ablblatt-leer"><b>${esc(d.title || '')}</b><i></i><i></i><i></i><i style="width:60%"></i></div>` : ''}</div>`;
  function bildMappe(m, docs) {
    const erstes = docs.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
    if (m.art === 'ordner') return `<div class="ablordner"><div class="ablruecken"><div class="ablschild"><span>${esc(m.name)}</span><i></i><i></i><i></i></div><div class="ablloch"></div></div></div>`;
    if (m.art === 'huelle') return `<div class="ablhuelle"><s></s><s></s><s></s><div class="ablhblatt"><span>${esc(m.name)}</span><i></i><i></i><i></i></div></div>`;
    return `<div class="ablhefter"><div class="ablhleiste"><span>${esc(m.name)}</span></div>${blatt(erstes, ' imhefter')}</div>`;
  }
  const anzahl = n => n === 1 ? T('1 Dokument', 'مستند واحد', '1 document') : T(`${n} Dokumente`, `${n} مستندات`, `${n} documents`);
  function karteMappe(m, docs) {
    const zuletzt = docs.reduce((a, d) => (d.date || '') > a ? d.date : a, '') || m.geaendert || m.erstellt;
    return `<div class="ablk" data-abl-mappe="${m.id}" tabindex="0"><div class="ablbild">${bildMappe(m, docs)}<span class="ablart">${esc(ART[m.art] || '')}</span>
      <button class="ablmehr" data-abl-menu="m:${m.id}" title="${T('Mehr', 'المزيد', 'More')}">⋯</button></div>
      <div class="ablname">${esc(m.name)}</div><div class="ablinfo">${anzahl(docs.length)} / ${datum(zuletzt)}</div></div>`;
  }
  function karteDok(d) {
    return `<div class="ablk dok" data-abl-dok="${d.id}" draggable="true" tabindex="0"><div class="ablbild">${blatt(d)}
      <button class="ablmehr" data-abl-menu="d:${d.id}" title="${T('Mehr', 'المزيد', 'More')}">⋯</button></div>
      <div class="ablname">${esc(d.title || T('Dokument', 'مستند', 'Document'))}</div><div class="ablinfo"><span data-abl-seiten>${esc(d.category || T('Dokument', 'مستند', 'Document'))}</span> / ${datum(d.date)}</div></div>`;
  }
  function gefiltert() {
    let list = byPerson(S.documents || []);
    if (UI.docCat) list = list.filter(d => d.category === UI.docCat);
    if (UI.docQ) { const q = UI.docQ.toLowerCase(); list = list.filter(d => [d.title, d.sender, d.tags, d.notes, d.fileName].join(' ').toLowerCase().includes(q)); }
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }
  function bereichHTML() {
    const list = gefiltert(), filter = !!(UI.docQ || UI.docCat), m = mappe(UI.mappe);
    if (m) {
      const docs = list.filter(d => d.mappeId === m.id);
      return `<div class="ablkopf"><button class="btn sm" data-act="ablZurueck">${icon('pfeil-links')}${T('Alle Ablagen', 'كل الملفات', 'All files')}</button>
        <h3 class="ablh">${esc(ART[m.art])} · ${esc(m.name)}</h3><span class="sp"></span><button class="btn sm" data-abl-menu="m:${m.id}">${icon('bearbeiten')}${T('Ablage bearbeiten', 'تعديل الملف', 'Edit file')}</button></div>
        <div class="ablgrid" data-abl-ziel="">${docs.map(karteDok).join('') || `<div class="empty" style="grid-column:1/-1">${T('Noch leer. Dokumente aus „Alle Ablagen“ hierher ziehen oder über „⋯ → Verschieben nach“ ablegen.', 'لسا فاضي. اسحب مستندات من «كل الملفات» لهون أو استعمل «⋯ ← نقل إلى».', 'Still empty. Drag documents here from “All files” or use “⋯ → Move to”.')}</div>`}</div>`;
    }
    const pm = byPerson(M()).slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
    const karten = pm.map(x => [x, list.filter(d => d.mappeId === x.id)]).filter(([x, ds]) => !filter || ds.length).map(([x, ds]) => karteMappe(x, ds)).join('');
    const lose = list.filter(d => !d.mappeId || !mappe(d.mappeId));
    return `<div class="ablkopf"><h3 class="ablh">${icon('ordner-auge')}${T('Ablage', 'الأرشيف', 'Filing')}</h3><span class="sp"></span>
      <button class="btn sm" data-act="ablNeu">${icon('plus')}${T('Neue Ablage', 'ملف جديد', 'New file')}</button></div>
      <div class="ablgrid">${karten}${lose.map(karteDok).join('')}${!karten && !lose.length ? `<div class="empty" style="grid-column:1/-1">${T('Keine Dokumente gefunden.', 'ما في مستندات.', 'No documents found.')}</div>` : ''}</div>`;
  }

  /* ---------- Ansicht: Karten über der Tabelle ---------- */
  const altView = VIEWS.documents, altAfter = AFTER.documents;
  VIEWS.documents = function () {
    let h = altView.apply(this, arguments);
    const umschalter = `<span class="segs ablseg"><button class="seg ${ansicht() === 'karten' ? 'on' : ''}" data-act="ablAnsicht" data-id="karten">${T('Karten', 'كروت', 'Cards')}</button><button class="seg ${ansicht() === 'tabelle' ? 'on' : ''}" data-act="ablAnsicht" data-id="tabelle">${T('Tabelle', 'جدول', 'Table')}</button></span>`;
    h = h.replace(/(<div class="filters"[^>]*>)/, '$1' + umschalter);
    if (ansicht() !== 'karten') return h;
    const m = mappe(UI.mappe);
    if (m) { // in einer Ablage: Tabelle nur mit ihren Dokumenten
      const ids = new Set((S.documents || []).filter(d => d.mappeId === m.id).map(d => d.id));
      h = h.replace(/<tr><td class="small">[\s\S]*?<\/tr>/g, tr => { const id = (/data-act="openDoc" data-id="([^"]+)"/.exec(tr) || [])[1]; return !id || ids.has(id) ? tr : ''; });
      h = h.replace(/(<span class="muted small">)\d+ Dokument\(e\)/, `$1${ids.size} Dokument(e)`);
    }
    return h.replace(/(<div class="card" style="padding:6px 8px">)/, `<div class="card ablcard" id="ablBereich">${bereichHTML()}</div>$1`);
  };
  AFTER.documents = function () {
    if (altAfter) altAfter.apply(this, arguments);
    const b = document.getElementById('ablBereich'); if (!b) return;
    vorschauenLaden(b);
    // Ziehen (Computer): Dokument-Karte oder Tabellenzeile auf eine Ablage
    b.addEventListener('dragstart', e => { const k = e.target.closest('[data-abl-dok]'); if (!k) return; e.dataTransfer.setData('text/oh-dok', k.dataset.ablDok); e.dataTransfer.effectAllowed = 'move'; k.classList.add('zieht'); });
    b.addEventListener('dragend', e => { const k = e.target.closest('[data-abl-dok]'); if (k) k.classList.remove('zieht'); });
    b.querySelectorAll('[data-abl-mappe]').forEach(z => {
      z.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('text/oh-dok')) { e.preventDefault(); z.classList.add('ziel'); } });
      z.addEventListener('dragleave', () => z.classList.remove('ziel'));
      z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('ziel'); const id = e.dataTransfer.getData('text/oh-dok'); if (id) verschieben(id, z.dataset.ablMappe); });
    });
    // lange drücken (Handy) = Menü
    let tLang = null;
    b.addEventListener('touchstart', e => { const k = e.target.closest('.ablk'); if (!k) return; tLang = setTimeout(() => { tLang = 'los'; menue(k.dataset.ablMappe ? 'm:' + k.dataset.ablMappe : 'd:' + k.dataset.ablDok, k); }, 550); }, { passive: true });
    ['touchend', 'touchmove', 'touchcancel'].forEach(ev => b.addEventListener(ev, e => { if (tLang === 'los' && ev === 'touchend') e.preventDefault(); clearTimeout(tLang); tLang = null; }));
    b.addEventListener('click', e => {
      const mb = e.target.closest('[data-abl-menu]'); if (mb) { e.preventDefault(); e.stopPropagation(); return menue(mb.dataset.ablMenu, mb); }
      if (e.target.closest('[data-act]')) return;
      const km = e.target.closest('[data-abl-mappe]'); if (km) { UI.mappe = km.dataset.ablMappe; render(); document.getElementById('ablBereich')?.scrollIntoView({ block: 'nearest' }); return; }
      const kd = e.target.closest('[data-abl-dok]'); if (kd) ACT.openDoc({ id: kd.dataset.ablDok });
    });
    b.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.ablk')) e.target.click(); });
  };

  /* ---------- Aktionen ---------- */
  function verschieben(dokId, mappeId) {
    const d = (S.documents || []).find(x => x.id === dokId); if (!d) return;
    if ((d.mappeId || '') === (mappeId || '')) return;
    d.mappeId = mappeId || ''; const m = mappe(mappeId); if (m) m.geaendert = jetzt();
    save(); render();
    toast(m ? T(`In „${m.name}“ abgelegt`, `انحط بـ «${m.name}»`, `Filed in “${m.name}”`) : T('Aus der Ablage genommen', 'انطلع من الملف', 'Removed from file'));
  }
  const artFeld = { k: 'art', l: T('Aussehen', 'الشكل', 'Look'), t: 'select', o: Object.entries(ART).map(([v, l]) => ({ v, l })) };
  function mappeForm(m) {
    openForm({ title: m ? T('Ablage bearbeiten', 'تعديل الملف', 'Edit file') : T('Neue Ablage', 'ملف جديد', 'New file'),
      data: m ? Object.assign({}, m) : { art: 'ordner', personId: UI.person !== 'all' ? UI.person : '' },
      fields: [{ k: 'name', l: T('Name (z. B. Steuer, Verträge, Rechnungen)', 'الاسم (مثلاً ضرايب، عقود، فواتير)', 'Name (e.g. Tax, Contracts, Invoices)'), req: 1 }, artFeld,
        { k: 'personId', l: T('Gehört zu (leer = alle)', 'لمين (فاضي = للكل)', 'Belongs to (empty = everyone)'), t: 'person' }],
      onSave: v => {
        if (m) Object.assign(m, v, { geaendert: jetzt() });
        else { const n = Object.assign({ id: uid(), erstellt: jetzt(), geaendert: jetzt() }, v); M().push(n); }
        save(); render();
      },
      onDelete: m ? () => loeschen(m) : null });
  }
  function loeschen(m) {
        for (const d of S.documents || []) if (d.mappeId === m.id) d.mappeId = '';
        S.mappen = M().filter(x => x.id !== m.id); if (UI.mappe === m.id) UI.mappe = ''; save(); render();
        toast(T('Ablage gelöscht – die Dokumente sind noch da', 'انمسح الملف – المستندات بعدها موجودة', 'File deleted – the documents are still there'));
  }
  async function loeschenFragen(m) {
        const n = (S.documents || []).filter(d => d.mappeId === m.id).length;
        if (await ohFrage(T(`Ablage „${m.name}“ löschen? Die ${n} Dokument(e) darin bleiben erhalten und stehen danach einzeln in der Ablage.`, `بدك تمسح الملف «${m.name}»؟ المستندات (${n}) يلي فيه ما بتنمسح، بتطلع لحالها.`, `Delete file “${m.name}”? Its ${n} document(s) are kept and appear on their own.`), { gefahr: true, ja: T('Löschen', 'امسح', 'Delete') })) loeschen(m);
  }
  function verschiebenNach(d) {
    const opts = [{ v: '', l: '— ' + T('keine Ablage', 'بلا ملف', 'no file') + ' —' }, ...byPerson(M()).slice().sort((a, b) => a.name.localeCompare(b.name, 'de')).map(m => ({ v: m.id, l: ART[m.art] + ' · ' + m.name }))];
    openForm({ title: T('Verschieben nach', 'نقل إلى', 'Move to') + ' …', data: { mappeId: d.mappeId || '' }, saveLabel: T('Verschieben', 'انقل', 'Move'),
      fields: [{ k: 'mappeId', l: T('Ablage', 'الملف', 'File'), t: 'select', o: opts }], onSave: v => setTimeout(() => verschieben(d.id, v.mappeId), 0) });
  }
  function menue(was, anker) {
    document.getElementById('ablMenue')?.remove();
    const [art, id] = [was.slice(0, 1), was.slice(2)];
    const punkte = art === 'm' ? [['oeffnen', T('Öffnen', 'افتح', 'Open')], ['bearb', T('Umbenennen / Aussehen', 'تغيير الاسم / الشكل', 'Rename / look')], ['weg', T('Löschen', 'امسح', 'Delete')]]
      : [['oeffnen', T('Öffnen', 'افتح', 'Open')], ['nach', T('Verschieben nach …', 'نقل إلى …', 'Move to …')], ...((S.documents || []).find(d => d.id === id && d.mappeId) ? [['raus', T('Aus der Ablage nehmen', 'طلّعه من الملف', 'Remove from file')]] : []), ['bearb', T('Bearbeiten', 'تعديل', 'Edit')]];
    const box = document.createElement('div'); box.id = 'ablMenue'; box.className = 'ablmenue';
    box.innerHTML = punkte.map(([k, l]) => `<button data-k="${k}" class="${k === 'weg' ? 'dan' : ''}">${esc(l)}</button>`).join('');
    document.body.appendChild(box);
    const r = anker.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight;
    box.style.left = Math.max(8, Math.min(innerWidth - bw - 8, r.right - bw)) + 'px'; box.style.top = (r.bottom + bh + 8 > innerHeight ? r.top - bh - 4 : r.bottom + 4) + 'px';
    const zu = e => { if (e && box.contains(e.target)) return; box.remove(); document.removeEventListener('pointerdown', zu, true); };
    setTimeout(() => document.addEventListener('pointerdown', zu, true), 0);
    box.addEventListener('click', e => {
      const k = e.target.closest('[data-k]'); if (!k) return; zu();
      if (art === 'm') { const m = mappe(id); if (!m) return; if (k.dataset.k === 'oeffnen') { UI.mappe = id; render(); } else if (k.dataset.k === 'bearb') mappeForm(m); else if (k.dataset.k === 'weg') loeschenFragen(m); }
      else { const d = (S.documents || []).find(x => x.id === id); if (!d) return;
        if (k.dataset.k === 'oeffnen') ACT.openDoc({ id }); else if (k.dataset.k === 'nach') verschiebenNach(d); else if (k.dataset.k === 'raus') verschieben(id, ''); else if (k.dataset.k === 'bearb') ACT.editDoc({ id }); }
    });
  }
  Object.assign(ACT, {
    ablNeu: () => mappeForm(null),
    ablZurueck: () => { UI.mappe = ''; render(); },
    ablAnsicht: d => { localStorage.setItem('oh-ablage', d.id); render(); }
  });
  window.ohAblage = { verschieben, menue, vorschau }; // für Tests

  // Neues Dokument, während eine Ablage offen ist → landet in dieser Ablage
  if (typeof editDoc === 'function') {
    const altEdit = editDoc;
    window.editDoc = function (d) {
      const r = altEdit.apply(this, arguments);
      const ziel = !d && parseHash().route === 'documents' && mappe(UI.mappe) ? UI.mappe : '';
      if (ziel) { const vorher = new Set((S.documents || []).map(x => x.id)); const iv = setInterval(() => { if (document.getElementById('modal')) return; clearInterval(iv);
        let neu = false; for (const x of S.documents || []) if (!vorher.has(x.id) && !x.mappeId) { x.mappeId = ziel; neu = true; } if (neu) { save(); render(); } }, 400); }
      return r;
    };
  }

  /* ---------- Aussehen ---------- */
  const st = document.createElement('style');
  st.textContent = `
.ablcard{padding:14px 16px 16px}
.ablkopf{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}.ablkopf .sp{flex:1}.ablh{margin:0;display:flex;align-items:center;gap:8px}
.ablseg{margin-inline-end:6px}
.ablgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:16px}
.ablk{cursor:pointer;border-radius:14px;outline:none;min-width:0}
.ablk:focus-visible .ablbild{box-shadow:0 0 0 2px var(--focus)}
.ablk.zieht{opacity:.45}.ablk.ziel .ablbild{box-shadow:0 0 0 3px var(--accent2);transform:scale(1.02)}
.ablbild{position:relative;aspect-ratio:4/5;border-radius:12px;background:var(--panel2,rgba(0,0,0,.18));overflow:hidden;display:flex;align-items:center;justify-content:center;transition:transform .15s,box-shadow .15s}
.ablk:hover .ablbild{transform:translateY(-2px)}
.ablart{position:absolute;top:8px;inset-inline-start:8px;background:rgba(20,24,32,.86);color:#fff;font-size:12px;font-weight:700;padding:3px 9px;border-radius:7px}
.ablmehr{position:absolute;top:8px;inset-inline-end:8px;width:30px;height:28px;border-radius:8px;border:1px solid rgba(255,255,255,.25);background:rgba(20,24,32,.7);color:#fff;font-size:16px;line-height:1;cursor:pointer;opacity:0;transition:opacity .15s}
.ablk:hover .ablmehr,.ablk:focus-within .ablmehr{opacity:1}
.ablname{font-weight:700;margin:9px 2px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ablinfo{font-size:12px;color:var(--muted);margin:0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Blatt (Dokument, erste Seite) */
.ablblatt{width:78%;height:88%;background:#fff center top/cover no-repeat;box-shadow:0 2px 8px rgba(0,0,0,.25);position:relative}
.ablblatt-leer{position:absolute;inset:12% 10%;display:flex;flex-direction:column;gap:7px}.ablblatt-leer b{font:600 11px Manrope,sans-serif;color:#1B2A44;margin-bottom:8px;overflow:hidden;max-height:3.6em}
.ablblatt-leer i{display:block;height:4px;border-radius:2px;background:#dfe3ea}.ablblatt.hatbild .ablblatt-leer{display:none}
/* Ordner */
.ablordner{height:100%;width:100%;display:flex;justify-content:center;align-items:center}
.ablruecken{width:46%;height:94%;background:linear-gradient(90deg,#2b2f36,#3a3f47 45%,#2b2f36);border-radius:3px;display:flex;flex-direction:column;align-items:center;padding-top:7%;box-shadow:0 3px 10px rgba(0,0,0,.35)}
.ablschild{width:72%;height:52%;background:#f7f7f4;border-radius:2px;display:flex;flex-direction:column;align-items:stretch;padding:12% 0 0}
.ablschild span{font:400 15px Kalam,cursive;color:#222;text-align:center;padding:0 4px 8px;border-bottom:1px solid #ddd;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.ablschild i{display:block;height:20%;border-bottom:1px solid #e3e3e0}
.ablloch{width:30%;aspect-ratio:1;border-radius:50%;background:#0d0d0f;border:3px solid #e9e9e9;margin-top:auto;margin-bottom:12%}
/* Hülle */
.ablhuelle{position:relative;width:80%;height:90%}
.ablhuelle s{position:absolute;top:0;bottom:0;width:100%;background:#fff;border:1px solid #d9dce2;text-decoration:none}
.ablhuelle s:nth-child(1){left:0}.ablhuelle s:nth-child(2){left:2.5%}.ablhuelle s:nth-child(3){left:5%}
.ablhblatt{position:absolute;inset:0 0 0 7.5%;background:#fff;border:1px solid #d9dce2;padding:16% 12% 0;display:flex;flex-direction:column;gap:14px}
.ablhblatt span{font:400 17px Kalam,cursive;color:#222;border-bottom:1px solid #ddd;padding-bottom:6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.ablhblatt i{display:block;border-bottom:1px solid #e6e6e6;height:12px}
/* Hefter */
.ablhefter{position:relative;width:84%;height:90%;display:flex}
.ablhleiste{width:13%;background:#fff;border:1px solid #d9dce2;border-inline-end:3px solid #222;display:flex;align-items:center;justify-content:center;overflow:hidden}
.ablhleiste span{writing-mode:vertical-rl;transform:rotate(180deg);font:400 14px Kalam,cursive;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-height:90%}
.ablblatt.imhefter{width:auto;flex:1;height:100%;box-shadow:none;border:1px solid #d9dce2;border-inline-start:0}
.ablk.dok .ablbild{background:var(--panel2,rgba(0,0,0,.18))}
/* Menü */
.ablmenue{position:fixed;z-index:1200;min-width:200px;background:var(--panel,#1f2633);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:5px;display:flex;flex-direction:column}
.ablmenue button{all:unset;cursor:pointer;padding:9px 12px;border-radius:8px;font-size:13.5px;color:var(--ink)}.ablmenue button:hover{background:var(--panel2,rgba(127,127,127,.15))}.ablmenue button.dan{color:var(--danger)}
@media (max-width:899px),(orientation:portrait){.ablgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ablmehr{opacity:1}.ablschild span{font-size:12px}.ablhblatt span{font-size:13px}.ablcard{padding:12px}}
`;
  document.head.appendChild(st);
})();
