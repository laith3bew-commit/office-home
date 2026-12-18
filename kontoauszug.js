/* Home Office 2.20 – Kontoauszug importieren (PDF über Gemini, CSV lokal) mit Prüftabelle vor dem Speichern.
   Nutzt die Globalen des Hauptskripts (S, save, render, BK_OUT, BK_IN, BK_UMB, autoCategory, csvImport …).
   Es wird nichts gespeichert, bevor der Nutzer in der Prüftabelle „übernehmen“ klickt. */
(function () {
  'use strict';
  const ibanNorm = s => String(s || '').replace(/\s+/g, '').toUpperCase();
  const ibanZeig = s => ibanNorm(s).replace(/(.{4})/g, '$1 ').trim();
  const konten = () => S.assets.filter(a => a.type === 'Bankkonto');
  const kontoMitIban = iban => { const n = ibanNorm(iban); return n.length >= 15 ? konten().find(a => ibanNorm(a.number) === n) : null; };
  const zahl = v => { if (typeof v === 'number') return v; const n = parseAmount(v); return isNaN(n) ? NaN : n; };
  const rund = n => Math.round(n * 100) / 100;

  // ---------- Stil ----------
  const css = document.createElement('style'); css.id = 'kaCss';
  css.textContent = `
  .kaKopf{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 14px;padding:4px 22px 10px}
  .kaKopf .fld label{display:block;font-size:12px;color:var(--muted);margin-bottom:3px}
  .kaKopf .fld b{font-size:13.5px}
  .kaBox{margin:0 22px 10px;padding:10px 14px;border-radius:14px;font-size:13px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  .kaBox.ok{background:var(--ok-soft);color:var(--ok)} .kaBox.warn{background:var(--warn-soft);color:var(--warn)} .kaBox.rot{background:var(--danger-soft);color:var(--danger)}
  .kaBox input,.kaBox select{font:inherit;font-size:13px;padding:5px 9px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--ink)}
  .kaWrap{max-height:min(46vh,460px);overflow:auto;margin:0 14px;border-top:1px solid var(--line)}
  .kaTab{width:100%;border-collapse:collapse;font-size:12.5px}
  .kaTab th{position:sticky;top:0;background:var(--panel);text-align:start;font-weight:600;color:var(--muted);padding:7px 5px;z-index:1}
  .kaTab td{padding:3px 4px;border-bottom:1px solid var(--line2,var(--line));vertical-align:middle}
  .kaTab input[type=text],.kaTab input[type=date],.kaTab input[type=number],.kaTab select{font:inherit;font-size:12.5px;width:100%;box-sizing:border-box;padding:4px 6px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--ink)}
  .kaTab input:hover,.kaTab select:hover,.kaTab input:focus,.kaTab select:focus{border-color:var(--line);background:var(--panel)}
  .kaTab input[type=number]{text-align:end;font-variant-numeric:tabular-nums}
  .kaTab tr.gelb td{background:var(--warn-soft)} .kaTab tr.grau td{opacity:.48}
  .kaTab tr.aus input[data-k=betrag]{color:var(--danger)} .kaTab tr.ein input[data-k=betrag]{color:var(--ok)}
  .kaTab .kaArt{font-size:11px;color:var(--muted);white-space:nowrap}
  .kaLeg{display:flex;gap:14px;font-size:11.5px;color:var(--muted);padding:8px 22px 0}
  .kaLeg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:5px;vertical-align:-1px}
  .kaWarte{padding:34px 26px;text-align:center;font-size:14px}
  .kaWarte .kaDreh{width:34px;height:34px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--accent);margin:0 auto 14px;animation:kaDreh 1s linear infinite}
  @keyframes kaDreh{to{transform:rotate(360deg)}}`;
  document.head.appendChild(css);

  // ---------- Vorbereitung einer Zeile ----------
  function vorbereiten(r, ctx) {
    const betrag = rund(zahl(r.betrag));
    const z = { date: parseDateDE(r.date) || String(r.date || ''), betrag, party: String(r.party || '').trim(), text: String(r.text || '').trim().replace(/\s+/g, ' '),
      iban: ibanNorm(r.iban), art: String(r.art || ''), unsicher: !!r.unsicher };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(z.date) || !betrag || isNaN(betrag)) z.unsicher = true;
    kategorie(z, ctx);
    z.an = !z.dup;
    return z;
  }
  function kategorie(z, ctx) {
    const type = z.betrag < 0 ? 'aus' : 'ein', amount = Math.abs(z.betrag || 0), hay = (z.party + ' ' + z.text).toLowerCase();
    const eigen = z.iban && konten().some(a => ibanNorm(a.number) === z.iban && a.id !== ctx.accountId);
    const ct = type === 'aus' ? S.contracts.find(c => Math.abs((Number(c.amount) || 0) - amount) < 0.01 && String(c.provider || '').toLowerCase().split(/[^a-zäöüß0-9]+/).some(wd => wd.length >= 4 && hay.includes(wd))) : null;
    z.contractId = ct ? ct.id : '';
    z.contractPerson = ct && ct.personId ? ct.personId : '';
    z.vorschlag = eigen ? BK_UMB : ct ? bkCatOfContract(ct) : autoCategory(z.party, z.text, type);
    if (!z.cat || z.cat === z.alterVorschlag || !(type === 'aus' ? BK_OUT : BK_IN).includes(z.cat)) z.cat = z.vorschlag;
    z.alterVorschlag = z.vorschlag;
    z.hash = [z.date, rund(amount), type, normParty(z.party), z.text.slice(0, 40)].join('|');
    z.dup = S.bookings.some(b => b.hash === z.hash || (b.date === z.date && b.type === type && Math.abs((Number(b.amount) || 0) - amount) < 0.005
      && (normParty(b.counterparty) === normParty(z.party) || (ctx.accountId && b.accountId === ctx.accountId))));
  }

  // ---------- Prüftabelle ----------
  window.auszugPruefen = function (d) {
    const ctx = { quelle: d.quelle || 'csv', datei: d.datei || '', bank: d.bank || '', inhaber: d.inhaber || '', iban: ibanNorm(d.iban), von: d.von || '', bis: d.bis || '',
      saldoAlt: d.saldoAlt == null || d.saldoAlt === '' ? null : zahl(d.saldoAlt), saldoNeu: d.saldoNeu == null || d.saldoNeu === '' ? null : zahl(d.saldoNeu),
      accountId: d.accountId || '', personId: d.personId || '', demo: !!d.demo };
    const erkannt = ctx.iban ? kontoMitIban(ctx.iban) : null;
    if (erkannt) ctx.accountId = erkannt.id;
    const acc0 = S.assets.find(a => a.id === ctx.accountId);
    if (!ctx.personId) ctx.personId = (acc0 && acc0.personId) || prefillPerson();
    const rows = (d.rows || []).map(r => vorbereiten(r, ctx)).filter(z => z.betrag || z.party || z.text);
    if (!rows.length) { ohHinweis('Im Kontoauszug wurden keine Buchungen gefunden.'); return; }
    if (!ctx.von) ctx.von = rows.map(z => z.date).filter(Boolean).sort()[0] || '';
    if (!ctx.bis) ctx.bis = rows.map(z => z.date).filter(Boolean).sort().pop() || '';

    closeModal();
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    const kontoOpts = () => [{ v: '', l: '— kein Konto —' }, ...konten().map(a => ({ v: a.id, l: a.name + (a.number ? ' · ' + ibanZeig(a.number).slice(-9) : '') }))];
    const katOpts = z => optHTML(z.betrag < 0 ? BK_OUT : BK_IN, z.cat);
    const zeile = (z, i) => `<tr data-i="${i}" class="${z.betrag < 0 ? 'aus' : 'ein'} ${z.dup ? 'grau' : z.unsicher ? 'gelb' : ''}">
      <td><input type="checkbox" data-k="an" ${z.an ? 'checked' : ''}></td>
      <td style="width:118px"><input type="date" data-k="date" value="${esc(z.date)}"></td>
      <td style="width:21%"><input type="text" data-k="party" value="${esc(z.party)}"></td>
      <td><input type="text" data-k="text" value="${esc(z.text)}" title="${esc(z.text)}">${z.art ? `<div class="kaArt">${esc(z.art)}</div>` : ''}</td>
      <td style="width:225px"><select data-k="cat">${katOpts(z)}</select></td>
      <td style="width:108px"><input type="number" step="0.01" data-k="betrag" value="${isNaN(z.betrag) ? '' : z.betrag.toFixed(2)}"></td>
      <td style="width:74px;white-space:nowrap">${z.dup ? '<span class="badge">doppelt</span>' : z.unsicher ? '<span class="badge amber">prüfen</span>' : ''}${z.contractId ? ' <span class="badge blue">Vertrag</span>' : ''}</td></tr>`;
    const kontoBox = () => {
      const acc = S.assets.find(a => a.id === ctx.accountId);
      if (erkannt && acc && acc.id === erkannt.id) return `<div class="kaBox ok">${icon('konten')}<span><span>Konto erkannt über IBAN</span>: <b>${esc(acc.name)}</b></span></div>`;
      if (ctx.iban && !acc) return `<div class="kaBox warn">${icon('konten')}<span><span>Dieses Konto ist noch nicht angelegt</span>: <b>${esc(ibanZeig(ctx.iban))}</b>${ctx.bank ? ' · ' + esc(ctx.bank) : ''}</span>
        <input id="kaKName" value="${esc(('Girokonto ' + (ctx.inhaber || ctx.bank)).trim())}" style="min-width:200px">
        <select id="kaKPerson">${optHTML(personOpts(true), ctx.personId)}</select>
        <button class="btn sm pri" data-ka="kontoNeu">${icon('plus')}Konto anlegen</button></div>`;
      if (ctx.iban && acc && !acc.number) return `<div class="kaBox warn">${icon('konten')}<span>Die IBAN ${esc(ibanZeig(ctx.iban))} wird beim Übernehmen bei „${esc(acc.name)}“ gespeichert.</span></div>`;
      return '';
    };
    bg.innerHTML = `<div class="modal" style="width:min(1180px,97vw)"><h3>Kontoauszug prüfen${ctx.datei ? ' – ' + esc(ctx.datei) : ''}${ctx.demo ? ' <span class="badge amber">Demo</span>' : ''}</h3>
      <div class="kaKopf">
        <div class="fld"><label>Bank</label><b>${esc(ctx.bank || '—')}</b></div>
        <div class="fld"><label>IBAN</label><b>${esc(ctx.iban ? ibanZeig(ctx.iban) : '—')}</b></div>
        <div class="fld"><label>Zeitraum</label><b>${ctx.von ? fmtDate(ctx.von) : '—'} – ${ctx.bis ? fmtDate(ctx.bis) : '—'}</b></div>
        <div class="fld"><label>Konto</label><select id="kaKonto" class="btn" style="width:100%">${optHTML(kontoOpts(), ctx.accountId)}</select></div>
        <div class="fld"><label>Person</label><select id="kaPerson" class="btn" style="width:100%">${optHTML(personOpts(true), ctx.personId)}</select></div>
        <div class="fld"><label>Quelle</label><b>${ctx.quelle === 'pdf' ? 'PDF – gelesen von Gemini' : 'CSV – auf diesem Gerät gelesen'}</b></div>
      </div>
      <div id="kaKontoBox">${kontoBox()}</div>
      <div id="kaSaldo"></div>
      <div class="kaWrap"><table class="kaTab"><tr><th></th><th>Datum</th><th>Empfänger / Auftraggeber</th><th>Verwendungszweck</th><th>Kategorie</th><th style="text-align:end">Betrag</th><th></th></tr>
        ${rows.map(zeile).join('')}</table></div>
      <div class="kaLeg"><span><i style="background:var(--warn-soft);border:1px solid var(--warn)"></i>gelb = unsicher, bitte prüfen</span><span><i style="background:var(--line)"></i>grau = schon vorhanden (wird nicht übernommen)</span><span>Geänderte Kategorien merkt sich das Programm.</span></div>
      <div class="acts"><span class="small muted" id="kaInfo"></span><span class="sp"></span><button class="btn" data-ka="cancel">Abbrechen</button><button class="btn pri" data-ka="ok" id="kaOk">Übernehmen</button></div></div>`;
    document.body.appendChild(bg);

    const info = () => {
      const an = rows.filter(z => z.an), dup = rows.filter(z => z.dup).length, uns = rows.filter(z => z.unsicher && !z.dup).length;
      $('#kaInfo', bg).textContent = `${rows.length} Buchungen erkannt · ${rows.length - dup} neu · ${dup} schon vorhanden` + (uns ? ` · ${uns} unsicher` : '');
      $('#kaOk', bg).textContent = `${an.length} Buchungen übernehmen`; $('#kaOk', bg).disabled = !an.length;
      const box = $('#kaSaldo', bg);
      if (ctx.saldoAlt == null || ctx.saldoNeu == null || isNaN(ctx.saldoAlt) || isNaN(ctx.saldoNeu)) { box.innerHTML = ''; return; }
      const summe = rows.reduce((s, z) => s + (isNaN(z.betrag) ? 0 : z.betrag), 0), soll = rund(ctx.saldoAlt + summe), diff = rund(ctx.saldoNeu - soll);
      box.innerHTML = Math.abs(diff) < 0.005
        ? `<div class="kaBox ok">${icon('erledigt')}<span>Saldenprüfung stimmt: alter Kontostand ${eur(ctx.saldoAlt)} + Buchungen ${eur(rund(summe))} = neuer Kontostand ${eur(ctx.saldoNeu)}</span></div>`
        : `<div class="kaBox rot">${icon('achtung')}<span>Saldenprüfung stimmt nicht: Abweichung ${eur(diff)}. Laut Auszug ${eur(ctx.saldoNeu)}, berechnet ${eur(soll)}. Bitte Beträge prüfen.</span></div>`;
    };
    const zeileNeu = i => { const tr = bg.querySelector(`tr[data-i="${i}"]`); const t = document.createElement('tbody'); t.innerHTML = zeile(rows[i], i); tr.replaceWith(t.firstElementChild); };
    info();

    bg.addEventListener('input', e => {
      const tr = e.target.closest('tr[data-i]'); if (!tr) return; const i = Number(tr.dataset.i), z = rows[i], k = e.target.dataset.k;
      if (k === 'date' || k === 'party' || k === 'text') z[k] = e.target.value;
      if (k === 'betrag') { const alt = z.betrag < 0; z.betrag = rund(Number(e.target.value)); if (!isNaN(z.betrag) && (z.betrag < 0) !== alt) { z.cat = ''; kategorie(z, ctx); zeileNeu(i); const n = bg.querySelector(`tr[data-i="${i}"] input[data-k=betrag]`); n.focus(); } else tr.className = (z.betrag < 0 ? 'aus' : 'ein') + ' ' + (z.dup ? 'grau' : z.unsicher ? 'gelb' : ''); }
      info();
    });
    bg.addEventListener('change', e => {
      const id = e.target.id;
      if (id === 'kaKonto') { ctx.accountId = e.target.value; const a = S.assets.find(x => x.id === ctx.accountId); if (a && a.personId) { ctx.personId = a.personId; $('#kaPerson', bg).value = a.personId; }
        rows.forEach((z, i) => { const war = z.dup; kategorie(z, ctx); if (war !== z.dup) z.an = !z.dup; zeileNeu(i); }); $('#kaKontoBox', bg).innerHTML = kontoBox(); info(); return; }
      if (id === 'kaPerson') { ctx.personId = e.target.value; return; }
      const tr = e.target.closest('tr[data-i]'); if (!tr) return; const i = Number(tr.dataset.i), z = rows[i], k = e.target.dataset.k;
      if (k === 'an') z.an = e.target.checked;
      if (k === 'cat') z.cat = e.target.value;
      if (k === 'date' || k === 'party' || k === 'text') { z[k] = e.target.value; const war = z.dup; kategorie(z, ctx); if (war !== z.dup) { z.an = !z.dup; zeileNeu(i); } }
      info();
    });
    bg.addEventListener('click', e => {
      if (e.target === bg) return closeModal();
      const b = e.target.closest('[data-ka]'); if (!b) return;
      if (b.dataset.ka === 'cancel') return closeModal();
      if (b.dataset.ka === 'kontoNeu') {
        const pid = $('#kaKPerson', bg).value;
        const a = { id: uid(), name: $('#kaKName', bg).value.trim() || 'Girokonto', type: 'Bankkonto', personId: pid, institution: ctx.bank, number: ibanZeig(ctx.iban),
          value: ctx.saldoNeu != null && !isNaN(ctx.saldoNeu) ? ctx.saldoNeu : 0, valueDate: ctx.saldoNeu != null && !isNaN(ctx.saldoNeu) && ctx.bis ? ctx.bis : today() };
        S.assets.push(a); save(); ctx.accountId = a.id; ctx.personId = pid; ctx.kontoNeu = a.id;
        $('#kaKonto', bg).innerHTML = optHTML(kontoOpts(), a.id); $('#kaPerson', bg).value = pid;
        $('#kaKontoBox', bg).innerHTML = `<div class="kaBox ok">${icon('konten')}<span><span>Konto angelegt</span>: <b>${esc(a.name)}</b>${a.valueDate === ctx.bis ? ' · Kontostand ' + eur(a.value) + ' am ' + fmtDate(a.valueDate) : ''}</span></div>`;
        rows.forEach((z, i) => { kategorie(z, ctx); zeileNeu(i); }); info(); return;
      }
      if (b.dataset.ka === 'ok') {
        const L = rows.filter(z => z.an && !isNaN(z.betrag) && z.betrag);
        const ohneDatum = L.filter(z => !/^\d{4}-\d{2}-\d{2}$/.test(z.date)).length;
        if (ohneDatum) { ohHinweis(`${ohneDatum} Buchungen haben kein gültiges Datum. Bitte ergänzen oder abwählen.`); return; }
        const acc = S.assets.find(a => a.id === ctx.accountId);
        if (acc && ctx.iban && !acc.number) acc.number = ibanZeig(ctx.iban);
        for (const z of L) {
          const type = z.betrag < 0 ? 'aus' : 'ein', amount = rund(Math.abs(z.betrag));
          S.bookings.push({ id: uid(), date: z.date, type, amount, counterparty: z.party, text: z.text, category: z.cat, personId: z.contractPerson || ctx.personId, accountId: ctx.accountId,
            source: ctx.quelle === 'pdf' ? 'auszug' : 'csv', contractId: z.contractId, hash: [z.date, amount, type, normParty(z.party), z.text.slice(0, 40)].join('|'),
            ...(z.cat !== z.vorschlag ? { catManual: true } : {}) });
        }
        save(); closeModal(); render();
        toast(`${L.length} Buchungen übernommen`);
      }
    });
  };

  // ---------- Warte-Fenster ----------
  function warten(text) {
    closeModal();
    if (window.ohLade && !(window.officeHome && window.officeHome.mobil)) { const h = window.ohLade.start(text); return ok => h.ende(ok !== false); } // Glas-Schleier mit Welle (lade.js)
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = `<div class="modal" style="width:min(420px,92vw)"><div class="kaWarte"><div class="kaDreh"></div><div>${esc(text)}</div></div></div>`;
    document.body.appendChild(bg); return () => { if (bg.isConnected) bg.remove(); };
  }

  // ---------- PDF über Gemini ----------
  async function pdfLesen(file) {
    if (MODE === 'demo') { await ohHinweis('Im Demo-Modus wird nichts an die KI geschickt. Stattdessen wird ein nachgestellter Beispiel-Auszug gezeigt.'); return demoAuszug(); }
    if (!DESKTOP || !window.officeHome || !window.officeHome.kiKontoauszug) { ohHinweis('Die KI gibt es nur im installierten Programm.'); return; }
    if (!kiReady()) { if (await ohFrage('Es ist noch kein Gemini-Schlüssel eingetragen. Jetzt zu den Einstellungen?')) location.hash = '#/settings'; return; }
    if (file.size > 18 * 1024 * 1024) { ohHinweis('Die Datei ist zu groß für die KI (über 18 MB).'); return; }
    if (!(await ohFrage('Den Kontoauszug zum Lesen an Gemini (Google) schicken? Die Buchungen werden danach zuerst zur Prüfung angezeigt – gespeichert wird erst nach deiner Bestätigung.', { titel: 'Kontoauszug lesen', ja: 'An Gemini schicken' }))) return;
    const zu = warten('Gemini liest den Kontoauszug …');
    let r;
    try { r = await window.officeHome.kiKontoauszug({ parts: [{ mime: 'application/pdf', data: new Uint8Array(await file.arrayBuffer()) }] }); }
    catch (er) { r = { ok: false, message: String(er && er.message || er) }; }
    zu(!!(r && r.ok));
    if (!r || !r.ok) { ohHinweis('Kontoauszug konnte nicht gelesen werden: ' + ((r && r.message) || 'unbekannter Fehler')); return; }
    aufbereiten(r.result || {}, { quelle: 'pdf', datei: file.name });
  }
  function aufbereiten(j, extra) {
    window.auszugPruefen(Object.assign({
      bank: j.bank, inhaber: j.inhaber, iban: j.iban, von: j.zeitraum_von, bis: j.zeitraum_bis, saldoAlt: j.saldo_alt, saldoNeu: j.saldo_neu,
      rows: (Array.isArray(j.buchungen) ? j.buchungen : []).map(b => ({ date: b.datum, betrag: b.betrag, party: b.gegenpartei, text: b.zweck, iban: b.iban_gegen, art: b.art, unsicher: b.sicher === false }))
    }, extra));
  }

  // ---------- Demo: nachgestellter Auszug (kein Gemini) ----------
  function demoAuszug() {
    const acc = konten().find(a => /karl/i.test(a.name)) || konten()[0];
    const anderes = konten().find(a => acc && a.id !== acc.id && a.number);
    const ym = mshift(today().slice(0, 7), -1), tag = n => ym + '-' + String(n).padStart(2, '0'), ende = monLast(ym);
    const B = [
      [1, 1420.36, 'Deutsche Rentenversicherung', 'Rente ' + ym.slice(5) + '/' + ym.slice(0, 4) + ' DRV Bund', '', 'Gutschrift'],
      [2, -52.10, 'Stadtwerke Berlin', 'Abschlag Strom Kd-Nr. 4471-203', '', 'Lastschrift'],
      [3, -39.99, 'Telekom Deutschland GmbH', 'Festnetz/Internet Rechnung 0' + ym.slice(5) + '/26', '', 'Lastschrift'],
      [4, -18.40, 'Zahnzusatz Versicherung AG', 'Beitrag Zahnzusatzversicherung Vertrag ZZ-88124', '', 'Lastschrift'],
      [5, -95.00, 'Private Rentenversicherung Leben AG', 'Beitrag private Rentenversicherung PR-551203', '', 'Dauerauftrag'],
      [7, -67.84, 'REWE Markt GmbH', 'Kartenzahlung REWE Berlin-Steglitz', '', 'Kartenzahlung'],
      [9, -29.90, 'AMAZON EU S.A R.L.', 'Amazon.de Bestellung 302-7718842 Geschenk', '', 'Lastschrift'],
      [11, -120.00, 'Finanzamt Berlin-Steglitz', 'Kfz-Steuer B-KB 417', '', 'Lastschrift'],
      [14, -200.00, anderes ? anderes.name : 'Girokonto Ingrid', 'Umbuchung Haushaltsgeld', anderes ? anderes.number : 'DE34100900009876543210', 'Überweisung'],
      [16, -24.15, 'Apotheke am Rathaus', 'Zuzahlung Rezept', '', 'Kartenzahlung'],
      [19, -150.00, 'Geldautomat Sparkasse', 'Bargeldauszahlung GA 2231', '', 'Auszahlung'],
      [22, -44.60, 'ADAC eV', 'Mitgliedsbeitrag ADAC 2026', '', 'Lastschrift', true]
    ];
    // eine Buchung, die es schon gibt → wird grau als „doppelt“ gezeigt
    const vorhanden = acc && S.bookings.filter(b => b.accountId === acc.id && b.date >= monFirst(ym) && b.date <= ende).sort((a, b) => a.date.localeCompare(b.date))[0];
    const rows = B.map(b => ({ date: tag(b[0]), betrag: b[1], party: b[2], text: b[3], iban: b[4], art: b[5], unsicher: !!b[6] }));
    if (vorhanden) rows.push({ date: vorhanden.date, betrag: (vorhanden.type === 'aus' ? -1 : 1) * vorhanden.amount, party: vorhanden.counterparty, text: vorhanden.text, iban: '', art: 'Lastschrift', unsicher: false });
    rows.sort((a, b) => a.date.localeCompare(b.date));
    const alt = 2318.55, summe = rows.reduce((s, r) => s + r.betrag, 0);
    window.auszugPruefen({ quelle: 'pdf', datei: 'Kontoauszug_' + ym + '.pdf', demo: true, bank: (acc && acc.institution) || 'Berliner Sparkasse', inhaber: 'Karl Becker',
      iban: acc && acc.number ? acc.number : 'DE12100500000123456789', von: monFirst(ym), bis: ende, saldoAlt: alt, saldoNeu: rund(alt + summe), rows });
  }

  // ---------- Aktionen ----------
  async function importieren(file) {
    if (!file) file = await pickFile('.pdf,.csv,.txt,application/pdf,text/csv'); if (!file) return;
    const n = file.name.toLowerCase();
    if (n.endsWith('.pdf') || file.type === 'application/pdf') return pdfLesen(file);
    if (/\.(csv|txt)$/.test(n) || /csv|text/.test(file.type)) return csvImport(file);
    ohHinweis('Bitte eine PDF- oder CSV-Datei wählen.');
  }
  ACT.auszugImport = () => importieren();
  ACT.auszugDemo = () => demoAuszug();
  window.ohKontoauszug = { importieren, demoAuszug, aufbereiten };

  // Ablegen per Ziehen auf die Finanzseite
  const istFinanzen = () => /^#\/finance\b/.test(location.hash);
  document.addEventListener('dragover', e => { if (!istFinanzen() || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); document.body.classList.add('kaZiel'); });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('kaZiel'); });
  document.addEventListener('drop', e => {
    document.body.classList.remove('kaZiel');
    if (!istFinanzen() || $('#modal') || !e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault(); importieren(e.dataTransfer.files[0]);
  });
  css.textContent += `body.kaZiel #main{outline:2px dashed var(--accent);outline-offset:-10px;border-radius:24px}`;
})();
