/* Home Office – Bereichs-Karten im Dashboard (17.12.2026)
   Leons Wahl: eine kleine Karte je Bereich. Vorderseite = Hauptzahl; ein Klick dreht die Karte um und zeigt die
   Mini-Übersicht des Bereichs (was offen ist, was erledigt ist, was jetzt zu tun ist + Fortschritt + kleines Diagramm);
   Doppelklick öffnet den Bereich. Handy: gleich, zwei Karten je Zeile (Tippen / zweimal Tippen).
   Es werden nur Bereiche gezeigt, die im Menü stehen (Handy: nur mit Recht). Personenfilter oben gilt. */
(() => {
  if (typeof VIEWS === 'undefined' || !VIEWS.dashboard) return;
  const T = (de, ar, en) => window.ohTx ? window.ohTx(de, ar, en) : de;
  const P = l => typeof byPerson === 'function' ? byPerson(l || []) : (l || []);
  const tag = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const kurz = iso => iso ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' : '';
  const zahl = n => String(n);
  const geld = v => typeof eur === 'function' ? eur(v) : (Math.round(v * 100) / 100).toFixed(2) + ' €';

  // Werte je Tag (14 Tage rückwärts oder vorwärts)
  function reihe(liste, datumVon, vorwaerts) {
    const t = today(), m = {};
    for (const x of liste) { const d = String(datumVon(x) || '').slice(0, 10); if (d) m[d] = (m[d] || 0) + 1; }
    return Array.from({ length: 14 }, (_, i) => m[tag(t, vorwaerts ? i : i - 13)] || 0);
  }
  function spark(werte) {
    if (!werte || !werte.some(v => v)) return `<div class="bk-spark leer">${T('Keine Bewegung in 14 Tagen', 'ما في حركة بآخر 14 يوم', 'No activity in 14 days')}</div>`;
    const max = Math.max(...werte, 1), w = 140, h = 30, sx = w / (werte.length - 1);
    const pts = werte.map((v, i) => (i * sx).toFixed(1) + ',' + (h - 2 - (v / max) * (h - 6)).toFixed(1)).join(' ');
    return `<svg class="bk-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${pts} ${w},${h}" class="fl"/><polyline points="${pts}"/></svg>`;
  }

  /* ---------- Bereiche ---------- */
  function bereiche() {
    const t = today(), ym = t.slice(0, 7), imMonat = d => String(d || '').slice(0, 7) === ym, letzte7 = d => d && d >= tag(t, -6) && d <= t;
    const B = [];
    // E-Mail
    if (S.mails) {
      const mm = S.mails.filter(m => !m.gesendet), un = mm.filter(m => !m.gelesen).length, heute = mm.filter(m => String(m.date || '').slice(0, 10) === t).length;
      B.push({ r: 'mail', l: T('E-Mail', 'الإيميل', 'E-mail'), i: 'mail', v: zahl(un), sub: T('ungelesen', 'مش مقروء', 'unread'), ton: un ? 'amber' : '',
        werte: [[T('Ungelesen', 'مش مقروء', 'Unread'), un, un ? 'amber' : ''], [T('Heute neu', 'جديد اليوم', 'New today'), heute], [T('Gelesen', 'مقروء', 'Read'), mm.length - un, 'ok'], [T('Gesamt', 'الكل', 'Total'), mm.length]],
        fort: [mm.length - un, mm.length, T('gelesen', 'مقروء', 'read')], reihe: reihe(mm, m => m.date), rl: T('Eingang 14 Tage', 'الوارد 14 يوم', 'Inbox 14 days') });
    }
    // Kalender
    { const ev = P(S.events), heute = ev.filter(e => e.date === t).length, woche = ev.filter(e => e.date >= t && e.date <= tag(t, 7)).length, mon = ev.filter(e => imMonat(e.date)), vorbei = mon.filter(e => e.date < t || e.done).length;
      B.push({ r: 'calendar', l: T('Kalender', 'التقويم', 'Calendar'), i: 'kalender', v: zahl(heute), sub: T('Termine heute', 'مواعيد اليوم', 'appointments today'),
        werte: [[T('Heute', 'اليوم', 'Today'), heute, heute ? 'amber' : ''], [T('Nächste 7 Tage', 'الـ 7 أيام الجاية', 'Next 7 days'), woche], [T('Vorbei (Monat)', 'خلص (الشهر)', 'Past (month)'), vorbei, 'ok'], [T('Im Monat', 'بالشهر', 'This month'), mon.length]],
        fort: [vorbei, mon.length, T('des Monats vorbei', 'من الشهر خلص', 'of the month done')], reihe: reihe(ev, e => e.date, true), rl: T('Nächste 14 Tage', 'الـ 14 يوم الجاية', 'Next 14 days') }); }
    // Dienstplan
    if (S.dpSchichten && NAV.some(n => n.r === 'dienstplan' || n.r === 'calendar')) {
      const kal = id => (S.dpKalender || []).find(k => k.id === id) || {};
      const sch = (S.dpSchichten || []).filter(s => UI.person === 'all' || kal(s.kalId).personId === UI.person);
      const mon = sch.filter(s => imMonat(s.datum)), gemacht = mon.filter(s => s.datum < t).length, naechste = sch.filter(s => s.datum >= t).sort((a, b) => a.datum.localeCompare(b.datum))[0];
      B.push({ r: 'dienstplan', l: T('Dienstplan', 'جدول الدوام', 'Shift plan'), i: 'kalender', v: naechste ? kurz(naechste.datum) : '—', sub: T('nächste Schicht', 'الدوام الجاي', 'next shift'),
        werte: [[T('Schichten (Monat)', 'دوامات (الشهر)', 'Shifts (month)'), mon.length], [T('Schon gearbeitet', 'اشتغلتها', 'Already worked'), gemacht, 'ok'], [T('Noch offen', 'باقي', 'Still to come'), mon.length - gemacht], [T('Nächste', 'الجاي', 'Next'), naechste ? kurz(naechste.datum) : '—']],
        fort: [gemacht, mon.length, T('des Monats gearbeitet', 'من الشهر اشتغلت', 'of the month worked')], reihe: reihe(sch, s => s.datum, true), rl: T('Nächste 14 Tage', 'الـ 14 يوم الجاية', 'Next 14 days') });
    }
    // Fristen & Aufgaben
    { const tk = P(S.tasks), offen = tk.filter(x => !x.done), erl = tk.filter(x => x.done && imMonat(x.doneAt)).length, ueber = offen.filter(x => x.due && daysUntil(x.due) < 0).length, heute = offen.filter(x => x.due && daysUntil(x.due) === 0).length;
      B.push({ r: 'tasks', l: T('Fristen & Aufgaben', 'المواعيد النهائية والمهام', 'Deadlines & tasks'), i: 'fristen', v: zahl(offen.length), sub: T('offen', 'مفتوحة', 'open'), ton: ueber ? 'rot' : heute ? 'amber' : '',
        werte: [[T('Offen', 'مفتوحة', 'Open'), offen.length], [T('Erledigt (Monat)', 'خلصت (الشهر)', 'Done (month)'), erl, 'ok'], [T('Überfällig', 'متأخرة', 'Overdue'), ueber, ueber ? 'rot' : ''], [T('Heute fällig', 'لازم اليوم', 'Due today'), heute, heute ? 'amber' : '']],
        fort: [erl, erl + offen.length, T('erledigt', 'خلصت', 'done')], reihe: reihe(tk.filter(x => x.done), x => x.doneAt), rl: T('Erledigt 14 Tage', 'خلصت بآخر 14 يوم', 'Done 14 days') }); }
    // Vorgänge
    { const cs = P(S.cases), offen = cs.filter(c => c.status !== 'erledigt'), wartet = offen.filter(c => c.status === 'wartet auf Antwort').length, erl = cs.filter(c => c.status === 'erledigt' && imMonat(c.closedAt)).length;
      B.push({ r: 'cases', l: T('Vorgänge', 'المعاملات', 'Cases'), i: 'vorgaenge', v: zahl(offen.length), sub: T('offen', 'مفتوحة', 'open'),
        werte: [[T('Offen', 'مفتوحة', 'Open'), offen.length], [T('Warten auf Antwort', 'بستنّوا رد', 'Awaiting reply'), wartet, wartet ? 'amber' : ''], [T('Erledigt (Monat)', 'خلصت (الشهر)', 'Done (month)'), erl, 'ok'], [T('Gesamt', 'الكل', 'Total'), cs.length]],
        fort: [cs.length - offen.length, cs.length, T('abgeschlossen', 'مسكّرة', 'closed')], reihe: reihe(cs, c => c.closedAt), rl: T('Abgeschlossen 14 Tage', 'تسكّرت بآخر 14 يوم', 'Closed 14 days') }); }
    // Briefe
    { const ls = P(S.letters), mon = ls.filter(l => imMonat(l.updated || l.date)).length, woche = ls.filter(l => letzte7(String(l.updated || l.date || '').slice(0, 10))).length;
      B.push({ r: 'letters', l: T('Briefe', 'الرسائل', 'Letters'), i: 'brief', v: zahl(mon), sub: T('diesen Monat', 'هالشهر', 'this month'),
        werte: [[T('Diesen Monat', 'هالشهر', 'This month'), mon], [T('Letzte 7 Tage', 'آخر 7 أيام', 'Last 7 days'), woche], [T('Gesamt', 'الكل', 'Total'), ls.length]],
        reihe: reihe(ls, l => l.updated || l.date), rl: T('Geschrieben 14 Tage', 'انكتبت بآخر 14 يوم', 'Written 14 days') }); }
    // Dokumente
    { const ds = P(S.documents), neu = ds.filter(d => letzte7(String(d.added || d.date || '').slice(0, 10))).length, lose = ds.filter(d => !d.mappeId).length, best = (S.eingang || []).filter(x => x.status === 'vorschlag').length;
      B.push({ r: 'documents', l: T('Dokumente', 'المستندات', 'Documents'), i: 'dokumente', v: zahl(ds.length), sub: T('gesamt', 'الكل', 'total'), ton: best ? 'amber' : '',
        werte: [[T('Neu (7 Tage)', 'جديد (7 أيام)', 'New (7 days)'), neu], [T('Nicht abgelegt', 'مش محطوط بملف', 'Not filed'), lose, lose ? 'amber' : ''], [T('Warten auf Bestätigung', 'بستنّوا تأكيدك', 'Awaiting confirmation'), best, best ? 'amber' : ''], [T('Abgelegt', 'محطوط بملف', 'Filed'), ds.length - lose, 'ok']],
        fort: [ds.length - lose, ds.length, T('abgelegt', 'محطوط بملف', 'filed')], reihe: reihe(ds, d => d.added || d.date), rl: T('Hinzugefügt 14 Tage', 'انضافت بآخر 14 يوم', 'Added 14 days') }); }
    // Scanner
    if (NAV.some(n => n.r === 'scan')) { const sc = S.scans || [], seiten = sc.reduce((s, x) => s + ((x.pages || []).length), 0);
      B.push({ r: 'scan', l: T('Scanner', 'الماسح', 'Scanner'), i: 'scanner', v: zahl(sc.length), sub: T('Stapel warten', 'دفعات بتستنّى', 'batches waiting'), ton: sc.length ? 'amber' : '',
        werte: [[T('Stapel offen', 'دفعات مفتوحة', 'Open batches'), sc.length, sc.length ? 'amber' : ''], [T('Seiten', 'صفحات', 'Pages'), seiten]], reihe: reihe(sc, x => x.created), rl: T('Gescannt 14 Tage', 'انمسحت بآخر 14 يوم', 'Scanned 14 days') }); }
    // Finanzen
    if (typeof bookingsIn === 'function') { const L = bookingsIn(ym + '-01', ym + '-31'), ein = sumBk(L, 'ein'), aus = sumBk(L, 'aus');
      const bk = P(S.bookings).filter(b => b.type === 'aus');
      B.push({ r: 'finance', l: T('Finanzen', 'المالية', 'Finances'), i: 'finanzen', v: geld(ein - aus), sub: T('Saldo diesen Monat', 'الرصيد هالشهر', 'balance this month'), ton: ein - aus < 0 ? 'rot' : 'ok', klein: true,
        werte: [[T('Einnahmen', 'المدخول', 'Income'), geld(ein), 'ok'], [T('Ausgaben', 'المصاريف', 'Expenses'), geld(aus), aus > ein ? 'rot' : ''], [T('Buchungen', 'الحركات', 'Bookings'), L.length]],
        fort: ein > 0 ? [Math.min(aus, ein), ein, T('der Einnahmen ausgegeben', 'من المدخول انصرف', 'of income spent')] : null, reihe: reihe(bk, b => b.date), rl: T('Ausgaben 14 Tage', 'مصاريف 14 يوم', 'Expenses 14 days') }); }
    // Verträge
    { const cs = P(S.contracts).filter(c => !c.ended), mon = cs.reduce((s, c) => s + monthly(c), 0), bald = cs.filter(c => { const i = contractInfo(c); return i.cancelBy && daysUntil(i.cancelBy) >= 0 && daysUntil(i.cancelBy) <= S.settings.contractDays; }).length;
      B.push({ r: 'contracts', l: T('Verträge & Fixkosten', 'العقود والمصاريف الثابتة', 'Contracts & fixed costs'), i: 'vertraege', v: geld(mon), sub: T('pro Monat', 'بالشهر', 'per month'), klein: true, ton: bald ? 'amber' : '',
        werte: [[T('Aktive Verträge', 'عقود شغّالة', 'Active contracts'), cs.length], [T('Pro Jahr', 'بالسنة', 'Per year'), geld(mon * 12)], [T('Kündigung bald', 'إلغاء قريب', 'Cancel soon'), bald, bald ? 'amber' : '']] }); }
    // Konten
    { const as = P(S.assets), summe = as.reduce((s, a) => s + (Number(a.value) || 0), 0);
      B.push({ r: 'assets', l: T('Konten & Vermögen', 'الحسابات والأملاك', 'Accounts & assets'), i: 'konten', v: geld(summe), sub: T('Saldo gesamt', 'الرصيد الكلي', 'total balance'), klein: true,
        werte: [[T('Konten / Werte', 'حسابات / أملاك', 'Accounts / assets'), as.length], [T('Saldo gesamt', 'الرصيد الكلي', 'Total balance'), geld(summe), summe < 0 ? 'rot' : 'ok']] }); }
    // Notizen
    { const ns = P(S.notes), neu = ns.filter(n => letzte7(n.created || n.updated)).length;
      B.push({ r: 'notes', l: T('Notizen', 'الملاحظات', 'Notes'), i: 'notizen', v: zahl(ns.length), sub: T('gesamt', 'الكل', 'total'),
        werte: [[T('Neu (7 Tage)', 'جديد (7 أيام)', 'New (7 days)'), neu], [T('Angeheftet', 'مثبّتة', 'Pinned'), ns.filter(n => n.pinned).length], [T('Gesamt', 'الكل', 'Total'), ns.length]],
        reihe: reihe(ns, n => n.updated || n.created), rl: T('Geändert 14 Tage', 'تعدّلت بآخر 14 يوم', 'Changed 14 days') }); }
    // Adressbuch
    { const ks = S.contacts || [], priv = ks.filter(c => typeof isPrivate === 'function' ? isPrivate(c) : c.kind === 'Privatperson').length;
      B.push({ r: 'contacts', l: T('Adressbuch', 'دفتر العناوين', 'Address book'), i: 'adressbuch', v: zahl(ks.length), sub: T('Kontakte', 'جهات اتصال', 'contacts'),
        werte: [[T('Behörden / Firmen', 'دوائر / شركات', 'Authorities / companies'), ks.length - priv], [T('Privatpersonen', 'أشخاص', 'Private persons'), priv]] }); }
    // nur Bereiche aus dem Menü, Handy nur mit Recht
    return B.filter(b => NAV.some(n => n.r === b.r) || (b.r === 'dienstplan' && NAV.some(n => n.r === 'calendar')))
      .filter(b => !window.ohMobilRecht || window.ohMobilRecht(b.r) !== 'aus');
  }

  function karte(b) {
    const ton = c => c ? ' ' + c : '';
    const f = b.fort && b.fort[1] > 0 ? Math.round(b.fort[0] / b.fort[1] * 100) : null;
    return `<div class="bkarte" data-bk="${b.r}" tabindex="0" role="button" aria-label="${esc(b.l)}"><div class="bk-in">
      <div class="bk-seite bk-vorn"><div class="bk-kopf">${icon(b.i)}<span>${esc(b.l)}</span></div>
        <div class="bk-zahl${ton(b.ton)}${b.klein ? ' klein' : ''}">${esc(b.v)}</div><div class="bk-unter">${esc(b.sub)}</div>
        <div class="bk-dreh">${icon('update')}${MOBIL ? T('Tippen = Details', 'كبسة = تفاصيل', 'Tap = details') : T('Klick = Details', 'كبسة = تفاصيل', 'Click = details')}</div></div>
      <div class="bk-seite bk-hinten"><div class="bk-kopf">${icon(b.i)}<span>${esc(b.l)}</span><span class="bk-oeffnen">${T('2× = öffnen', 'كبستين = فتح', '2× = open')}</span></div>
        <div class="bk-werte">${b.werte.map(w => `<div><b class="${w[2] || ''}">${esc(w[1])}</b><span>${esc(w[0])}</span></div>`).join('')}</div>
        ${f !== null ? `<div class="bk-fort"><i style="width:${f}%"></i></div><div class="bk-fl">${f} % ${esc(b.fort[2])}</div>` : ''}
        ${b.reihe ? `${spark(b.reihe)}<div class="bk-fl">${esc(b.rl || '')}</div>` : ''}</div>
    </div></div>`;
  }
  function bereicheHTML() {
    const B = bereiche(); if (!B.length) return '';
    return `<div class="bkbox"><div class="bk-titel"><span>${T('Alle Bereiche', 'كل الأقسام', 'All sections')}</span><span class="muted small">${MOBIL ? T('Tippen = umdrehen · zweimal tippen = öffnen', 'كبسة = اقلب · كبستين = افتح', 'Tap = flip · double-tap = open') : T('Klick = umdrehen · Doppelklick = öffnen', 'كبسة = اقلب · كبستين = افتح', 'Click = flip · double-click = open')}</span></div>
      <div class="bkgrid" id="bkGrid">${B.map(karte).join('')}</div></div>`;
  }

  /* ---------- Einbau ins Dashboard ---------- */
  const altView = VIEWS.dashboard;
  VIEWS.dashboard = function () {
    const h = altView.apply(this, arguments), b = bereicheHTML();
    for (const m of ['<div class="grid g3 stats">', '<div class="grid g2">']) if (h.includes(m)) return h.replace(m, b + m);
    return h + b;
  };
  const altAfter = AFTER.dashboard;
  AFTER.dashboard = function () {
    if (altAfter) altAfter.apply(this, arguments);
    const g = document.getElementById('bkGrid'); if (!g) return;
    let warte = null, letzte = null;
    const oeffnen = k => { clearTimeout(warte); warte = null; location.hash = '#/' + k.dataset.bk; };
    const drehen = k => { k.classList.toggle('um'); if (window.ohBewegung && window.ohBewegung.vibrieren) window.ohBewegung.vibrieren(8); };
    // ein Klick dreht (kurz verzögert, damit ein Doppelklick nicht erst dreht), zweiter Klick innerhalb 280 ms öffnet
    g.addEventListener('click', e => {
      const k = e.target.closest('.bkarte'); if (!k) return;
      if (warte && letzte === k) return oeffnen(k);
      clearTimeout(warte); letzte = k; warte = setTimeout(() => { warte = null; drehen(k); }, 280);
    });
    g.addEventListener('dblclick', e => { const k = e.target.closest('.bkarte'); if (k) { e.preventDefault(); oeffnen(k); } });
    g.addEventListener('keydown', e => { const k = e.target.closest('.bkarte'); if (!k) return;
      if (e.key === 'Enter') { e.preventDefault(); oeffnen(k); } else if (e.key === ' ') { e.preventDefault(); drehen(k); } });
  };
  window.ohBereiche = { bereiche }; // für Tests

  const css = document.createElement('style'); css.id = 'bkCss';
  css.textContent = `
.bkbox{margin:0 0 18px}
.bk-titel{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 2px 10px}
.bk-titel>span:first-child{font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.bkgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}
.bkarte{perspective:1000px;height:196px;cursor:pointer;outline:none;-webkit-tap-highlight-color:transparent;user-select:none}
.bk-in{position:relative;height:100%;transform-style:preserve-3d;transition:transform .6s cubic-bezier(.2,.85,.25,1.12)}
.bkarte.um .bk-in{transform:rotateY(180deg)}
html[dir=rtl] .bkarte.um .bk-in{transform:rotateY(-180deg)}
.bk-seite{position:absolute;inset:0;-webkit-backface-visibility:hidden;backface-visibility:hidden;display:flex;flex-direction:column;gap:4px;padding:14px 16px;border-radius:var(--radius);
  background:var(--panel);border:1px solid var(--line);box-shadow:var(--shadow);overflow:hidden;min-width:0}
.bk-hinten{transform:rotateY(180deg);gap:6px}
:root[data-look=glas] .bk-seite{background:var(--glas-fest,var(--panel));border-color:var(--glas-rand,var(--line))}
.bkarte:hover .bk-seite{border-color:var(--accent2)}
.bkarte:focus-visible .bk-seite{outline:2px solid var(--focus);outline-offset:2px}
.bk-kopf{display:flex;align-items:center;gap:8px;font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);min-width:0}
.bk-kopf>span:not(.bk-oeffnen){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-kopf svg{width:16px;height:16px;flex:none}
.bk-oeffnen{margin-inline-start:auto;flex:none;font-weight:700;letter-spacing:0;text-transform:none;font-size:10.5px;opacity:.75}
.bk-zahl{font-size:40px;font-weight:300;line-height:1.1;margin-top:auto;color:var(--ink);overflow-wrap:anywhere}
.bk-zahl.klein{font-size:28px}
.bk-zahl.rot,.bk-werte b.rot{color:var(--danger)}.bk-zahl.amber,.bk-werte b.amber{color:var(--warn)}.bk-zahl.ok,.bk-werte b.ok{color:var(--ok)}
:root[data-theme=dunkel] .bk-zahl.amber,:root[data-theme=dunkel] .bk-werte b.amber,:root[data-look=glas] .bk-zahl.amber,:root[data-look=glas] .bk-werte b.amber{color:#E8B65A}
:root[data-theme=dunkel] .bk-zahl.ok,:root[data-theme=dunkel] .bk-werte b.ok,:root[data-look=glas] .bk-zahl.ok,:root[data-look=glas] .bk-werte b.ok{color:#5FCB94}
.bk-unter{font-size:12.5px;color:var(--muted);font-weight:600}
.bk-dreh{display:flex;align-items:center;gap:5px;font-size:10.5px;color:var(--muted);opacity:0;transition:opacity .2s;margin-top:4px}
.bk-dreh svg{width:12px;height:12px}
.bkarte:hover .bk-dreh,.bkarte:focus-visible .bk-dreh{opacity:.8}
.bk-werte{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}
.bk-werte>div{display:flex;flex-direction:column;min-width:0}
.bk-werte b{font-size:16px;font-weight:700;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-werte span{font-size:10.5px;color:var(--muted);line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-fort{height:5px;border-radius:5px;background:var(--hover);overflow:hidden;margin-top:auto}
.bk-fort i{display:block;height:100%;border-radius:5px;background:var(--accent2)}
.bk-fl{font-size:10px;color:var(--muted);line-height:1.2}
.bk-spark{width:100%;height:28px;display:block;margin-top:auto}
.bk-fort+.bk-fl+.bk-spark{margin-top:2px}
.bk-spark polyline{fill:none;stroke:var(--accent2);stroke-width:1.6;vector-effect:non-scaling-stroke}
.bk-spark .fl{fill:var(--accent2);opacity:.15}
.bk-spark.leer{height:auto;font-size:10px;color:var(--muted);opacity:.7}
html[data-glasfx=aus] .bk-in{transition:none}
@media (prefers-reduced-motion:reduce){.bk-in{transition:none}}
@media (max-width:899px),(orientation:portrait),(max-height:540px){
  .bkgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .bkarte{height:178px}.bk-seite{padding:11px 12px}
  .bk-zahl{font-size:32px}.bk-zahl.klein{font-size:19px}
  .bk-werte{gap:3px 8px}.bk-werte b{font-size:14px}.bk-oeffnen{display:none}.bk-dreh{opacity:.7}
}`;
  document.head.appendChild(css);
})();
