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
  // Ebenen (Leon): oben nur Ordner; Hüllen und Hefter liegen in einem Ordner (parentId), Dokumente in Ordner, Hülle oder Hefter
  const kinder = id => M().filter(x => x.parentId === id && x.art !== 'ordner');
  const oben = m => m.art === 'ordner' || !mappe(m.parentId);
  const baum = m => new Set([m.id, ...(m.art === 'ordner' ? kinder(m.id).map(x => x.id) : [])]);
  const pfad = m => { const p = m && m.art !== 'ordner' && mappe(m.parentId); return p ? p.name + ' › ' + m.name : (m ? m.name : ''); };
  const sortiert = l => l.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));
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
  // pdf.js läuft ohne Worker im Hauptthread → Vorschauen strikt nacheinander mit kurzer Pause, sonst friert die Oberfläche
  // ein, wenn viele Dokumente auf einmal kommen (Ordner-Upload, Leon 17.12.2026)
  let vsKette = Promise.resolve();
  const pause = ms => new Promise(r => setTimeout(r, ms));
  function vorschau(fileId) {
    if (!fileId) return Promise.resolve(null);
    if (!VORSCHAU.has(fileId)) { const p = vsKette.then(() => pause(40)).then(() => vorschauBauen(fileId)); vsKette = p.catch(() => null); VORSCHAU.set(fileId, p); }
    return VORSCHAU.get(fileId);
  }
  function vorschauBauen(fileId) {
    return (async () => {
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
    })().catch(() => null);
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
    if (m.art === 'ordner') return `<div class="ablordner"><div class="ablruecken"><div class="ablschild"><span style="--fs:${schildGroesse(m.name)}px">${esc(m.name)}</span><i></i><i></i><i></i></div><div class="ablloch"></div></div></div>`;
    if (m.art === 'huelle') return `<div class="ablhuelle"><s></s><s></s><s></s><div class="ablhblatt"><span>${esc(m.name)}</span><i></i><i></i><i></i></div></div>`;
    return `<div class="ablhefter"><div class="ablhleiste"><span>${esc(m.name)}</span></div>${blatt(erstes, ' imhefter')}</div>`;
  }
  // Name auf dem Ordnerrücken immer ganz (Leon 17.12.2026): Schrift nach dem längsten Wort, lange Namen brechen um
  function schildGroesse(name) { const w = Math.max(...String(name || '').split(/\s+/).map(x => x.length), 1); return w <= 6 ? 15 : w <= 8 ? 13 : w <= 10 ? 11.5 : w <= 13 ? 10 : 9; }
  const faecher = n => n === 1 ? T('1 Fach', 'قسم واحد', '1 section') : T(`${n} Fächer`, `${n} أقسام`, `${n} sections`);
  const anzahl = n => n === 1 ? T('1 Dokument', 'مستند واحد', '1 document') : T(`${n} Dokumente`, `${n} مستندات`, `${n} documents`);
  function karteMappe(m, docs) {
    const zuletzt = docs.reduce((a, d) => (d.date || '') > a ? d.date : a, '') || m.geaendert || m.erstellt;
    return `<div class="ablk${m.art === 'ordner' ? ' istordner' : ''}" data-abl-mappe="${m.id}"${m.art === 'ordner' && !MOBIL ? ' draggable="true"' : ''} tabindex="0"><div class="ablbild">${bildMappe(m, docs)}<span class="ablart">${esc(ART[m.art] || '')}</span>
      <button class="ablmehr" data-abl-menu="m:${m.id}" title="${T('Mehr', 'المزيد', 'More')}">⋯</button></div>
      <div class="ablname">${esc(m.name)}</div><div class="ablinfo">${m.art === 'ordner' && kinder(m.id).length ? faecher(kinder(m.id).length) + ' · ' : ''}${anzahl(docs.length)} / ${datum(zuletzt)}</div></div>`;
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
  const leerHTML = txt => `<div class="empty" style="grid-column:1/-1">${txt}</div>`;
  const karteM = (x, list) => { const b = baum(x); return karteMappe(x, list.filter(d => b.has(d.mappeId))); };
  function bereichHTML() {
    const list = gefiltert(), filter = !!(UI.docQ || UI.docCat), m = mappe(UI.mappe);
    if (m) {
      const eltern = m.art !== 'ordner' && mappe(m.parentId);
      const subs = m.art === 'ordner' ? sortiert(kinder(m.id)) : [];
      const subKarten = subs.map(x => [x, karteM(x, list)]).filter(([x]) => !filter || list.some(d => d.mappeId === x.id)).map(([, h]) => h).join('');
      const docs = list.filter(d => d.mappeId === m.id);
      const pfadHTML = `<span class="ablpfad"><a href="#" data-act="ablGehe" data-id="">${T('Ablage', 'الأرشيف', 'Filing')}</a>${eltern ? ` › <a href="#" data-act="ablGehe" data-id="${eltern.id}">${esc(eltern.name)}</a>` : ''} › <b>${esc(m.name)}</b></span>`;
      return `<div class="ablkopf"><button class="btn sm" data-act="ablGehe" data-id="${eltern ? eltern.id : ''}">${icon('pfeil-links')}${T('Zurück', 'رجوع', 'Back')}</button>${pfadHTML}<span class="sp"></span>
        ${m.art === 'ordner' ? `<button class="btn sm" data-act="ablNeuFach">${icon('plus')}${T('Neue Hülle / Hefter', 'غلاف / دبّاسة جديدة', 'New sleeve / folder')}</button>` : ''}
        <button class="btn sm" data-abl-menu="m:${m.id}">${icon('bearbeiten')}${T('Bearbeiten', 'تعديل', 'Edit')}</button></div>
        ${m.art === 'ordner' ? `<div class="ablunter">${T('Hüllen und Hefter in diesem Ordner', 'الأغلفة والدبّاسات بهالملف', 'Sleeves and folders in this binder')}</div>
          <div class="ablgrid">${subKarten || leerHTML(T('Noch keine Hülle und kein Hefter. Mit „Neue Hülle / Hefter“ unterteilst du den Ordner.', 'لسا ما في غلاف ولا دبّاسة. بـ «غلاف / دبّاسة جديدة» بتقسّم الملف.', 'No sleeve or folder yet. Use “New sleeve / folder” to divide the binder.'))}</div>
          <div class="ablunter">${T('Lose im Ordner', 'محطوط بالملف لحاله', 'Loose in the binder')}</div>` : ''}
        <div class="ablgrid">${docs.map(karteDok).join('') || leerHTML(T('Keine Dokumente. Dokumente hierher ziehen oder über „⋯ → Verschieben nach“ ablegen.', 'ما في مستندات. اسحب مستندات لهون أو استعمل «⋯ ← نقل إلى».', 'No documents. Drag documents here or use “⋯ → Move to”.'))}</div>`;
    }
    const obenListe = sortiert(byPerson(M()).filter(oben));
    const karten = obenListe.map(x => [x, karteM(x, list)]).filter(([x]) => { const b = baum(x); return !filter || list.some(d => b.has(d.mappeId)); }).map(([, h]) => h).join('');
    const lose = list.filter(d => !d.mappeId || !mappe(d.mappeId));
    return `<div class="ablkopf"><h3 class="ablh">${icon('ordner-auge')}${T('Ablage', 'الأرشيف', 'Filing')}</h3><span class="sp"></span>
      <button class="btn sm" data-act="ablNeu">${icon('plus')}${T('Neuer Ordner', 'ملف جديد', 'New binder')}</button></div>
      <div class="ablgrid">${karten || leerHTML(filter ? T('Kein Ordner mit passenden Dokumenten.', 'ما في ملف فيه مستندات متل البحث.', 'No binder with matching documents.') : T('Noch keine Ordner. Lege mit „Neuer Ordner“ den ersten an, z. B. Steuer oder Verträge.', 'لسا ما في ملفات. اعمل أول واحد بـ «ملف جديد»، مثلاً ضرايب أو عقود.', 'No binders yet. Create the first with “New binder”, e.g. Tax or Contracts.'))}</div>
      ${lose.length ? `<div class="ablunter">${T('Nicht abgelegt', 'مش محطوط بملف', 'Not filed')} · ${lose.length}</div><div class="ablgrid">${lose.map(karteDok).join('')}</div>` : ''}`;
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
      const b = baum(m), ids = new Set((S.documents || []).filter(d => b.has(d.mappeId)).map(d => d.id));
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
    b.addEventListener('dragstart', e => { const o = e.target.closest('.ablk.istordner[data-abl-mappe]'); if (o) { e.dataTransfer.setData('text/oh-ordner', o.dataset.ablMappe); e.dataTransfer.effectAllowed = 'move'; o.classList.add('zieht'); b.dataset.ziehtOrdner = o.dataset.ablMappe; return; } const k = e.target.closest('[data-abl-dok]'); if (!k) return; e.dataTransfer.setData('text/oh-dok', k.dataset.ablDok); e.dataTransfer.effectAllowed = 'move'; k.classList.add('zieht'); });
    b.addEventListener('dragend', e => { const k = e.target.closest('[data-abl-dok], .ablk.istordner'); if (k) k.classList.remove('zieht'); delete b.dataset.ziehtOrdner; });
    const ordnerZiel = z => { const q = b.dataset.ziehtOrdner, m = mappe(z.dataset.ablMappe); return q && m && m.art === 'ordner' && q !== m.id; };
    b.querySelectorAll('[data-abl-mappe]').forEach(z => {
      z.addEventListener('dragover', e => { const t = [...e.dataTransfer.types]; if (t.includes('text/oh-dok') || (t.includes('text/oh-ordner') && ordnerZiel(z))) { e.preventDefault(); z.classList.add('ziel'); } });
      z.addEventListener('dragleave', () => z.classList.remove('ziel'));
      z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('ziel'); const q = e.dataTransfer.getData('text/oh-ordner'); if (q) { if (q !== z.dataset.ablMappe) einordnen(q, z.dataset.ablMappe); return; } const id = e.dataTransfer.getData('text/oh-dok'); if (id) verschieben(id, z.dataset.ablMappe); });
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
    toast(m ? T(`In „${pfad(m)}“ abgelegt`, `انحط بـ «${pfad(m)}»`, `Filed in “${pfad(m)}”`) : T('Aus der Ablage genommen', 'انطلع من الملف', 'Removed from file'));
  }
  // Ordner in einen anderen Ordner legen (Leon 17.12.2026): der Ordner wird dort sofort ein Hefter, jede Hülle/jeder Hefter
  // darin ein eigener Hefter „Ordner › Fach“. IDs bleiben → die Dokumente bleiben, wo sie sind.
  function einordnen(quelleId, zielId) {
    const q = mappe(quelleId), z = mappe(zielId);
    if (!q || !z || q.art !== 'ordner' || z.art !== 'ordner' || q.id === z.id) return false;
    const t = jetzt(), fae = kinder(q.id);
    for (const k of fae) Object.assign(k, { art: 'hefter', name: q.name + ' › ' + k.name, parentId: z.id, personId: z.personId || '', geaendert: t });
    Object.assign(q, { art: 'hefter', parentId: z.id, personId: z.personId || '', geaendert: t });
    z.geaendert = t;
    for (const d of S.documents || []) if ((d.mappeId === q.id || fae.some(k => k.id === d.mappeId)) && z.personId && !d.personId) d.personId = z.personId;
    if (UI.mappe === q.id) UI.mappe = z.id;
    save(); render();
    toast(T(`„${q.name}“ liegt jetzt als Hefter in „${z.name}“`, `«${q.name}» صار دبّاسة جوّا «${z.name}»`, `“${q.name}” is now a folder in “${z.name}”`));
    return true;
  }
  function einordnenNach(q) {
    const opts = sortiert(byPerson(M()).filter(x => x.art === 'ordner' && x.id !== q.id)).map(x => ({ v: x.id, l: x.name }));
    if (!opts.length) return toast(T('Es gibt keinen anderen Ordner', 'ما في ملف تاني', 'There is no other binder'));
    openForm({ title: T(`„${q.name}“ in anderen Ordner legen`, `حط «${q.name}» بملف تاني`, `Put “${q.name}” into another binder`), data: { ziel: opts[0].v }, saveLabel: T('Hineinlegen', 'حطّه جوّا', 'Put in'),
      fields: [{ k: 'ziel', l: T('Ordner (wird dort ein Hefter)', 'الملف (بيصير جوّاه دبّاسة)', 'Binder (becomes a folder there)'), t: 'select', o: opts }], onSave: v => setTimeout(() => einordnen(q.id, v.ziel), 0) });
  }
  function mappeForm(m, vorgabe) {
    const ordner = m ? m.art === 'ordner' : !(vorgabe && vorgabe.parentId);
    const ordnerOpts = sortiert(M().filter(x => x.art === 'ordner')).map(x => ({ v: x.id, l: x.name }));
    const fields = [{ k: 'name', l: ordner ? T('Name des Ordners (z. B. Steuer, Verträge)', 'اسم الملف (مثلاً ضرايب، عقود)', 'Binder name (e.g. Tax, Contracts)') : T('Name (z. B. Belege 2026, Rechnungen)', 'الاسم (مثلاً إيصالات 2026، فواتير)', 'Name (e.g. Receipts 2026, Invoices)'), req: 1 }];
    if (!ordner) fields.push({ k: 'art', l: T('Aussehen', 'الشكل', 'Look'), t: 'select', o: [{ v: 'huelle', l: ART.huelle }, { v: 'hefter', l: ART.hefter }] }, { k: 'parentId', l: T('Im Ordner', 'بالملف', 'In binder'), t: 'select', o: ordnerOpts });
    else fields.push({ k: 'personId', l: T('Gehört zu (leer = alle)', 'لمين (فاضي = للكل)', 'Belongs to (empty = everyone)'), t: 'person' });
    openForm({ title: m ? (ordner ? T('Ordner bearbeiten', 'تعديل الملف', 'Edit binder') : T('Hülle / Hefter bearbeiten', 'تعديل الغلاف / الدبّاسة', 'Edit sleeve / folder')) : (ordner ? T('Neuer Ordner', 'ملف جديد', 'New binder') : T('Neue Hülle / Hefter', 'غلاف / دبّاسة جديدة', 'New sleeve / folder')),
      data: m ? Object.assign({}, m) : Object.assign(ordner ? { art: 'ordner', personId: UI.person !== 'all' ? UI.person : '' } : { art: 'huelle' }, vorgabe || {}),
      fields,
      onSave: v => {
        if (!ordner) { const p = mappe(v.parentId); v.personId = p ? p.personId || '' : ''; } else v.art = 'ordner';
        if (m) Object.assign(m, v, { geaendert: jetzt() });
        else { const n = Object.assign({ id: uid(), erstellt: jetzt(), geaendert: jetzt() }, v); M().push(n); }
        save(); render();
      },
      onDelete: m ? () => loeschen(m) : null });
  }
  function loeschen(m) {
        const b = baum(m);
        for (const d of S.documents || []) if (b.has(d.mappeId)) d.mappeId = '';
        S.mappen = M().filter(x => !b.has(x.id)); if (b.has(UI.mappe)) UI.mappe = ''; save(); render();
        toast(T('Ablage gelöscht – die Dokumente sind noch da', 'انمسح الملف – المستندات بعدها موجودة', 'File deleted – the documents are still there'));
  }
  async function loeschenFragen(m) {
        const b = baum(m), n = (S.documents || []).filter(d => b.has(d.mappeId)).length, f = b.size - 1;
        const zusatz = f ? T(` Die ${f} Hülle(n)/Hefter darin werden mit gelöscht.`, ` و${f} غلاف/دبّاسة جوّاته بينمسحوا معه.`, ` Its ${f} sleeve(s)/folder(s) are deleted too.`) : '';
        if (await ohFrage(T(`„${m.name}“ löschen?${zusatz} Die ${n} Dokument(e) bleiben erhalten und stehen danach unter „Nicht abgelegt“.`, `بدك تمسح «${m.name}»؟${zusatz} المستندات (${n}) ما بتنمسح، بتطلع تحت «مش محطوط بملف».`, `Delete “${m.name}”?${zusatz} The ${n} document(s) are kept and appear under “Not filed”.`), { gefahr: true, bestaetigen: 'halten', ja: 'Löschen' })) loeschen(m);
  }
  function verschiebenNach(d) {
    const opts = [{ v: '', l: '— ' + T('nicht abgelegt', 'مش محطوط بملف', 'not filed') + ' —' }];
    for (const o of sortiert(byPerson(M()).filter(oben))) { opts.push({ v: o.id, l: o.name + ' (' + ART[o.art] + ')' }); if (o.art === 'ordner') for (const k of sortiert(kinder(o.id))) opts.push({ v: k.id, l: o.name + ' › ' + k.name + ' (' + ART[k.art] + ')' }); }
    openForm({ title: T('Verschieben nach', 'نقل إلى', 'Move to') + ' …', data: { mappeId: d.mappeId || '' }, saveLabel: T('Verschieben', 'انقل', 'Move'),
      fields: [{ k: 'mappeId', l: T('Ablage', 'الملف', 'File'), t: 'select', o: opts }], onSave: v => setTimeout(() => verschieben(d.id, v.mappeId), 0) });
  }
  function menue(was, anker) {
    document.getElementById('ablMenue')?.remove();
    const [art, id] = [was.slice(0, 1), was.slice(2)];
    const istOrd = art === 'm' && (mappe(id) || {}).art === 'ordner';
    const punkte = art === 'm' ? [['oeffnen', T('Öffnen', 'افتح', 'Open')], ...(istOrd ? [['rein', T('In anderen Ordner legen …', 'حطّه بملف تاني …', 'Put into another binder …')]] : []), ['bearb', T('Umbenennen / Aussehen', 'تغيير الاسم / الشكل', 'Rename / look')], ['weg', T('Löschen', 'امسح', 'Delete')]]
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
      if (art === 'm') { const m = mappe(id); if (!m) return; if (k.dataset.k === 'oeffnen') { UI.mappe = id; render(); } else if (k.dataset.k === 'bearb') mappeForm(m); else if (k.dataset.k === 'rein') einordnenNach(m); else if (k.dataset.k === 'weg') loeschenFragen(m); }
      else { const d = (S.documents || []).find(x => x.id === id); if (!d) return;
        if (k.dataset.k === 'oeffnen') ACT.openDoc({ id }); else if (k.dataset.k === 'nach') verschiebenNach(d); else if (k.dataset.k === 'raus') verschieben(id, ''); else if (k.dataset.k === 'bearb') ACT.editDoc({ id }); }
    });
  }
  Object.assign(ACT, {
    ablNeu: () => mappeForm(null),
    ablZurueck: () => { const m = mappe(UI.mappe); UI.mappe = m && m.art !== 'ordner' && mappe(m.parentId) ? m.parentId : ''; render(); },
    ablGehe: d => { UI.mappe = d.id || ''; render(); },
    ablNeuFach: () => { const m = mappe(UI.mappe); if (m && m.art === 'ordner') mappeForm(null, { parentId: m.id, art: 'huelle' }); },
    ablAnsicht: d => { localStorage.setItem('oh-ablage', d.id); render(); }
  });
  window.ohAblage = { verschieben, menue, vorschau, einordnen }; // für Tests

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

  /* ---------- Ganzen Ordner hochladen (Leon 17.12.2026) ----------
     Computer: Ordner wählen (Knopf) oder auf die Ablegefläche ziehen → Person einmal wählen → Ablage-Ordner mit dem Namen
     des Ordners, Unterordner werden Hüllen darin (tiefere als „B › C“). Jede Datei wird Dokument; PDFs/Bilder gehen in die
     Eingangskette (Gemini liest eine nach der anderen, nichts ohne Bestätigung, Person bleibt die gewählte).
     Handy: mehrere Dateien auf einmal; der Computer liest sie nach dem Sync in derselben Reihenfolge (d.kiWarte). */
  const KI_TYP = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;
  const typVon = f => f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : /\.png$/i.test(f.name) ? 'image/png' : 'application/octet-stream');
  const MUELL = /^(\.|~\$|thumbs\.db$|desktop\.ini$)/i;
  const dateiWahl = ordner => new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (ordner) i.webkitdirectory = true; else i.accept = 'application/pdf,image/*';
    i.style.display = 'none'; document.body.appendChild(i);
    i.addEventListener('change', () => { const l = [...i.files].map(f => ({ file: f, rel: f.webkitRelativePath || f.name })); i.remove(); res(l); });
    i.click();
  });
  // Ordner aus Ziehen & Ablegen lesen (webkitGetAsEntry), mit Unterordnern
  async function eintragLesen(e, pfad, out) {
    if (e.isFile) { const f = await new Promise((r, x) => e.file(r, x)).catch(() => null); if (f) out.push({ file: f, rel: pfad + f.name }); return; }
    if (!e.isDirectory) return;
    const r = e.createReader(); let teil;
    do { teil = await new Promise(res => r.readEntries(res, () => res([]))); for (const k of teil) await eintragLesen(k, pfad + e.name + '/', out); } while (teil.length);
  }
  async function ordnerHochladen(liste, quelle) {
    liste = liste.filter(x => x.file && x.file.size > 0 && !x.rel.split('/').some(t => MUELL.test(t)))
      .sort((a, b) => a.rel.localeCompare(b.rel, 'de', { numeric: true }));
    if (!liste.length) return toast(T('Keine Dateien gefunden.', 'ما لقيت ملفات.', 'No files found.'));
    const wurzel = quelle === 'ordner' && liste[0].rel.includes('/') ? liste[0].rel.split('/')[0] : '';
    const kiMoeglich = MODE !== 'demo' && (MOBIL || (DESKTOP && (typeof kiReady !== 'function' || kiReady()))) && calCfg().ki !== false;
    const nKi = liste.filter(x => KI_TYP.test(typVon(x.file))).length;
    const g = window.OH_GERAET, profil = g && g.profil && g.profil !== 'alle' ? g.profil : '';
    openForm({ title: wurzel ? T(`Ordner „${wurzel}“ hochladen`, `رفع المجلد «${wurzel}»`, `Upload folder “${wurzel}”`) : T(`${liste.length} Dateien hochladen`, `رفع ${liste.length} ملفات`, `Upload ${liste.length} files`),
      saveLabel: T('Hochladen', 'رفع', 'Upload'),
      data: { personId: profil || prefillPerson(), name: wurzel || T('Hochgeladen ', 'مرفوع ', 'Uploaded ') + fmtDate(today()), ki: kiMoeglich && nKi > 0 },
      fields: [{ k: 'personId', l: T('Gehört zu', 'لمين', 'Belongs to'), t: 'person' },
        { k: 'name', l: T('Name des Ablage-Ordners', 'اسم الملف بالأرشيف', 'Binder name'), req: 1 },
        ...(kiMoeglich && nKi ? [{ k: 'ki', t: 'checkbox', l: MOBIL ? T(`Der Computer liest ${nKi} Dateien nacheinander mit Gemini`, `الكمبيوتر بيقرا ${nKi} ملفات بـ Gemini واحد ورا التاني`, `The computer reads ${nKi} files one after another with Gemini`)
          : T(`${nKi} Dateien nacheinander mit Gemini lesen (Vorschläge erst nach Bestätigung)`, `اقرا ${nKi} ملفات بـ Gemini واحد ورا التاني (الاقتراحات بس بعد الموافقة)`, `Read ${nKi} files one after another with Gemini (suggestions only after confirmation)`) }] : [])],
      onSave: v => { setTimeout(() => importieren(liste, wurzel, v), 50); } });
  }
  async function importieren(liste, wurzel, v) {
    const pid = v.personId || '', zeit = jetzt();
    const ordner = { id: uid(), art: 'ordner', name: String(v.name || wurzel || '').trim() || 'Upload', personId: pid, erstellt: zeit, geaendert: zeit }; M().push(ordner);
    const huellen = {};
    const fachVon = rel => { const teile = rel.split('/').slice(wurzel ? 1 : 0, -1); if (!teile.length) return ordner.id;
      const n = teile.join(' › '); if (!huellen[n]) { const h = { id: uid(), art: 'huelle', name: n, personId: pid, parentId: ordner.id, erstellt: zeit, geaendert: zeit }; M().push(h); huellen[n] = h.id; } return huellen[n]; };
    const h = window.ohLade ? window.ohLade.start(T('Dateien werden hochgeladen …', 'عم ينرفعو الملفات …', 'Uploading files …')) : null;
    let n = 0, i = 0; const reihe = Date.now(), neueDocs = [];
    for (const x of liste) {
      if (h) { h.prozent(i / liste.length); h.text(T(`Datei ${i + 1} von ${liste.length}`, `ملف ${i + 1} من ${liste.length}`, `File ${i + 1} of ${liste.length}`)); } i++;
      const f = x.file, type = typVon(f), fileId = uid();
      try { await filePut(fileId, { blob: f, name: f.name, type }); } catch (e) { continue; }
      const d = { id: uid(), added: today(), title: f.name.replace(/\.[^.]+$/, ''), date: f.lastModified ? new Date(f.lastModified).toISOString().slice(0, 10) : today(), category: 'Sonstiges', personId: pid,
        sender: '', caseId: '', notes: '', tags: '', fileId, fileName: f.name, fileType: type, fileSize: f.size, mappeId: fachVon(x.rel), ordnerUpload: true };
      if (v.ki && KI_TYP.test(type)) { d.personFest = true; if (MOBIL) d.kiWarte = reihe + i; }
      S.documents.push(d); neueDocs.push(d); n++;
    }
    save(); if (h) { h.ende(true); await pause(1300); } // Haken zu Ende zeigen, erst dann Karten mit Vorschauen zeichnen
    // Eingangskette: in Reihenfolge einreihen – sie liest immer nur eine Datei gleichzeitig
    if (v.ki && !MOBIL && typeof kiAutoDoc === 'function') for (const d of neueDocs) if (d.personFest) { try { kiAutoDoc(d); } catch (e) {} }
    UI.mappe = ordner.id; render();
    toast(T(`${n} Dokumente in „${ordner.name}“ abgelegt`, `انحط ${n} مستند بـ «${ordner.name}»`, `${n} documents filed in “${ordner.name}”`) + (v.ki ? T(' – Gemini liest sie nacheinander.', ' – Gemini رح يقراهم واحد ورا التاني.', ' – Gemini reads them one after another.') : ''));
  }
  ACT.upOrdner = () => dateiWahl(!MOBIL).then(l => l.length && ordnerHochladen(l, MOBIL ? 'dateien' : 'ordner'));
  window.ohOrdnerHochladen = ordnerHochladen; // für Tests
  // Knopf neben „Dokument hinzufügen“
  const altView2 = VIEWS.documents;
  VIEWS.documents = function () {
    const h = altView2.apply(this, arguments);
    const k = `<button class="btn" data-act="upOrdner">${icon('vorgaenge')}${MOBIL ? T('Mehrere Dateien', 'كذا ملف', 'Several files') : T('Ganzen Ordner hochladen', 'رفع مجلد كامل', 'Upload whole folder')}</button>`;
    return h.replace(/(<button class="btn pri" data-act="newDoc">)/, k + '$1');
  };
  // Ordner auf die Ablegefläche ziehen (Computer): vor dem alten Handler abfangen
  const altAfter2 = AFTER.documents;
  AFTER.documents = function () {
    const dz = document.getElementById('drop');
    if (dz && !MOBIL) dz.addEventListener('drop', async e => {
      const items = [...(e.dataTransfer.items || [])].map(it => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
      if (!items.some(x => x.isDirectory)) return;
      e.preventDefault(); e.stopImmediatePropagation(); dz.classList.remove('over');
      const out = []; for (const x of items) await eintragLesen(x, '', out);
      const dirs = items.filter(x => x.isDirectory);
      ordnerHochladen(dirs.length === 1 ? out : out.map(o => ({ file: o.file, rel: 'Upload/' + o.rel })), 'ordner');
    }, true);
    if (altAfter2) altAfter2.apply(this, arguments);
  };
  // Computer: Dateien, die das Handy mit „lesen“ hochgeladen hat, der Reihe nach in die Eingangskette geben
  if (DESKTOP && !MOBIL) {
    let laeuft = false;
    const handyKette = async () => {
      if (laeuft || !window.OH_READY || MODE === 'demo' || typeof kiAutoDoc !== 'function') return; laeuft = true;
      try {
        const warte = (S.documents || []).filter(d => d.kiWarte).sort((a, b) => a.kiWarte - b.kiWarte); let geaendert = false;
        for (const d of warte) {
          const f = d.fileId && await fileGet(d.fileId).catch(() => null);
          if (!f) break; // Datei noch nicht vom Handy angekommen → später, Reihenfolge bleibt
          delete d.kiWarte; geaendert = true; try { kiAutoDoc(d); } catch (e) {}
        }
        if (geaendert) save();
      } finally { laeuft = false; }
    };
    setInterval(handyKette, 30000); setTimeout(handyKette, 8000);
    window.ohHandyKette = handyKette;
  }

  /* ---------- Aussehen ---------- */
  const st = document.createElement('style');
  st.textContent = `
.ablcard{padding:14px 16px 16px}
.ablkopf{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}.ablkopf .sp{flex:1}.ablh{margin:0;display:flex;align-items:center;gap:8px}
.ablpfad{font-size:14px;color:var(--muted)}.ablpfad a{color:inherit}.ablpfad b{color:var(--ink)}
.ablunter{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:18px 2px 10px}.ablkopf+.ablunter{margin-top:4px}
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
.ablname{font-weight:700;margin:9px 2px 2px;overflow-wrap:anywhere;hyphens:auto;line-height:1.3}
.ablinfo{font-size:12px;color:var(--muted);margin:0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
/* Blatt (Dokument, erste Seite) */
.ablblatt{width:78%;height:88%;background:#fff center top/cover no-repeat;box-shadow:0 2px 8px rgba(0,0,0,.25);position:relative}
.ablblatt-leer{position:absolute;inset:12% 10%;display:flex;flex-direction:column;gap:7px}.ablblatt-leer b{font:600 11px Manrope,sans-serif;color:#1B2A44;margin-bottom:8px;overflow:hidden;max-height:3.6em}
.ablblatt-leer i{display:block;height:4px;border-radius:2px;background:#dfe3ea}.ablblatt.hatbild .ablblatt-leer{display:none}
/* Ordner */
.ablordner{height:100%;width:100%;display:flex;justify-content:center;align-items:center}
.ablruecken{width:46%;height:94%;background:linear-gradient(90deg,#2b2f36,#3a3f47 45%,#2b2f36);border-radius:3px;display:flex;flex-direction:column;align-items:center;padding-top:7%;box-shadow:0 3px 10px rgba(0,0,0,.35)}
.ablschild{width:72%;height:52%;background:#f7f7f4;border-radius:2px;display:flex;flex-direction:column;align-items:stretch;padding:12% 0 0}
.ablschild span{font:400 var(--fs,15px) / 1.15 Kalam,cursive;color:#222;text-align:center;padding:0 3px 6px;border-bottom:1px solid #ddd;overflow-wrap:anywhere;hyphens:auto;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
.ablk.istordner[draggable=true]{cursor:grab}.ablk.istordner.zieht{opacity:.45}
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
:root[data-look=glas] .ablmenue{background:var(--glas-fest);border-color:var(--glas-rand);backdrop-filter:var(--glas-blur);box-shadow:0 24px 60px rgba(0,0,0,.45)}
.ablmenue button{all:unset;cursor:pointer;padding:9px 12px;border-radius:8px;font-size:13.5px;color:var(--ink)}.ablmenue button:hover{background:var(--panel2,rgba(127,127,127,.15))}.ablmenue button.dan{color:var(--danger)}
@media (max-width:899px),(orientation:portrait),(max-height:540px){.ablgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ablmehr{opacity:1}.ablschild span{font-size:calc(var(--fs,15px) * .82)}.ablhblatt span{font-size:13px}.ablcard{padding:12px}}
`;
  document.head.appendChild(st);
})();
