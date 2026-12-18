/* Mitteilungszentrale (Glocke oben) und Fenster „Neu in dieser Version“.
   Mitteilungen liegen in S.mitteilungen (getrennt für Live/Demo), höchstens 200, neueste zuerst.
   Quellen: KI-Hinweise (noticeCard), Erinnerungen von Windows, Programm-Updates, Rückfragen des Büros, tägliche Fristen-Übersicht, neue Version.
   Läuft nach dem Hauptskript und nutzt dessen Globale (S, save, $, esc, icon, toast, render, BU, UPD …). */
(function () {
  /* ---------- Neuigkeiten je Version (neueste zuerst) ---------- */
  const NEU = [
    { v: '2.26.9', datum: '2026-12-18', de: ['Gehalt im Dienstplan: Stundenlohn und Zulagen trägst du nur noch einmal ein – im neuen Gehalt wählst du die Schichten aus allen Kalendern, Bezahlung stündlich, monatlich oder pro Schicht und Zulagen für Feiertag, Wochentag, Uhrzeit, Datum, Schicht oder Überstunden (der höchste Satz gilt). Mehrere Gehälter je Person möglich, z. B. Hauptjob und Minijob.', 'Das Gehalt erscheint auf der Dienstplan-Seite, im Stundennachweis, in den Finanzen als erwartete Einnahme und in der Statistik.', 'Die Lohnfelder in den Vorlagen sind entfallen; die Erinnerung vor Schichten stellst du jetzt im Kalender ein (die Vorlage kann abweichen).'],
      ar: ['الراتب بالدوام: الأجر بالساعة والزيادات بتعبيهم مرة وحدة بس – بالراتب الجديد بتختار الشفتات من كل الكاليندرات، والدفع بالساعة أو شهري أو لكل شفت، وزيادات للعيد ويوم الأسبوع والساعة والتاريخ والشفت والساعات الإضافية (بتنحسب الأعلى). فيك تعمل أكتر من راتب للشخص، مثلاً الشغل الأساسي والميني جوب.', 'الراتب بيطلع بصفحة الدوام وبكشف الساعات وبالمالية كدخل متوقع وبالإحصائيات.', 'انشالت حقول الأجر من القوالب، والتذكير قبل الشفتات صار بإعدادات الكاليندر (والقالب فيه يختلف إذا بدك).'],
      en: ['Salary in the shift plan: enter the hourly wage and bonuses only once – in the new salary you choose shifts from all calendars, pay hourly, monthly or per shift, and bonuses for public holiday, weekday, time of day, date, shift or overtime (the highest rate applies). Several salaries per person, e.g. main job and mini job.', 'The salary appears on the shift plan page, in the timesheet, in finances as expected income and in statistics.', 'The wage fields in templates are gone; set the reminder before shifts in the calendar now (a template can differ).'] },
    { v: '2.26.8', datum: '2026-12-17', de: ['Vorschauen: In Aufgaben, Terminen, Verträgen und Buchungen öffnet der Knopf „Vorschauen“ das Original-Dokument (PDF oder Bild) direkt über dem Formular.', 'iPhone: Ränder an Notch, Dynamic Island und Home-Leiste angepasst; im Querformat bleibt die Handy-Ansicht mit Abstand zu den Seiten. Kennzahlen auf dem Handy in zwei Spalten.'],
      ar: ['معاينة: بالمهام والمواعيد والعقود والدفعات، زر «Vorschauen» بيفتح المستند الأصلي (PDF أو صورة) فوق نافذة التعديل.', 'آيفون: الحواف صارت مظبوطة عند الكاميرا والساعة وخط الشاشة تحت؛ وبالعرض بتضل واجهة الموبايل مع مسافة عالجنبين. الأرقام على الموبايل بعمودين.'],
      en: ['Preview: in tasks, appointments, contracts and bookings the “Preview” button opens the original document (PDF or image) right above the form.', 'iPhone: edges adjusted for the notch, Dynamic Island and home bar; in landscape the phone layout stays with side margins. Key figures on the phone in two columns.'] },
    { v: '2.26.7', datum: '2026-12-17', de: ['Raten: Gemini erkennt in neuen Dokumenten regelmäßige Raten (monatlich, vierteljährlich, halbjährlich, jährlich) und schlägt einen Vertrag vor, der nach der letzten Rate endet. Ist unklar, ob ein Betrag einmalig oder eine Rate ist, fragt die Karte nach.', 'Fristen & Aufgaben: Beim Bearbeiten lassen sich Zahlungsrhythmus, bezahlte und offene Raten einstellen. Abhaken zählt weiter, nach der letzten Rate ist die Aufgabe erledigt.', 'Neu-Punkte in Listen stehen jetzt vor dem Titel im Rand – die Titel bleiben bündig.'],
      ar: ['الأقساط: Gemini بيعرف بالمستندات الجديدة الأقساط المنتظمة (شهري، كل ٣ أشهر، كل ٦ أشهر، سنوي) وبيقترح عقد بيخلص بعد آخر قسط. وإذا مش واضح إذا المبلغ مرة وحدة ولا قسط، البطاقة بتسألك.', 'المهل والمهام: بالتعديل فيك تحدد دورية الدفع وكم قسط مدفوع وكم باقي. كل ما تعلّم عالقسط بيعدّ، وبعد آخر قسط بتخلص المهمة.', 'نقاط الجديد بالقوائم صارت جنب العنوان بالفراغ – والعناوين بتضل على خط واحد.'],
      en: ['Instalments: Gemini detects regular instalments in new documents (monthly, quarterly, half-yearly, yearly) and suggests a contract that ends after the last instalment. If it is unclear whether an amount is one-off or an instalment, the card asks.', 'Deadlines & tasks: when editing you can set the payment rhythm and the paid and open instalments. Ticking counts on; after the last instalment the task is done.', 'New-dots in lists now sit in the margin before the title – titles stay aligned.'] },
    { v: '2.26.6', datum: '2026-12-17', de: ['Büro im eigenen Fenster: Dort ist nur noch das Büro zu sehen – „Rückfragen an dich“ und „Letzte Ereignisse“ stehen im Hauptfenster und lassen sich dort beantworten.', 'Scanner auf dem Handy (Android und iPhone): neuer Knopf „PDF-Dateien“ – jede PDF geht unverändert als eigenes Dokument an den Computer.', 'Dienstplan: Ein gelöschter Kalender verschwindet ganz – mit Schichten und Vorlagen auf allen Geräten und bei Google samt gleichnamigen doppelten Kalendern.', 'Dokumente: Das Menü „⋯“ einer Karte ist im Glas-Design wieder gut lesbar.'],
      ar: ['المكتب بنافذة لحالها: فيها المكتب بس – «الأسئلة» و«آخر الأحداث» صاروا بالشاشة الرئيسية وبتجاوب من هونيك.', 'السكانر عالموبايل (أندرويد وآيفون): زر جديد «ملفات PDF» – كل ملف بيوصل عالكمبيوتر متل ما هو كمستند لحالو.', 'الدوام: الكاليندر المحذوف بيروح كلياً – مع الشفتات والقوالب على كل الأجهزة، ومن غوغل مع الكاليندرات المكررة بنفس الاسم.', 'المستندات: قائمة «⋯» على البطاقة صارت واضحة بتصميم الزجاج.'],
      en: ['Office in its own window: only the office is shown there – “Questions for you” and “Recent events” stay in the main window and can be answered there.', 'Phone scanner (Android and iPhone): new “PDF files” button – each PDF goes unchanged to the computer as its own document.', 'Shift plan: a deleted calendar disappears completely – with shifts and templates on all devices and at Google, including duplicate calendars of the same name.', 'Documents: the “⋯” menu of a card is readable again in the glass look.'] },
    { v: '2.26.5', datum: '2026-12-17', de: ['Dashboard: eine Karte je Bereich – ein Klick dreht sie um und zeigt, was offen, erledigt und jetzt zu tun ist (mit kleinem Verlauf), Doppelklick öffnet den Bereich.', 'Dokumente: einen Ordner auf einen anderen ziehen – er liegt dort sofort als Hefter, seine Fächer als eigene Hefter. Am Handy: lange drücken → „In anderen Ordner legen“.', 'Ordnername auf dem Rücken immer ganz sichtbar; lange Wörter in Notizen und Karten brechen um.', 'Hochladen eines Ordners friert nicht mehr ein; Knopf „Ganzen Ordner hochladen“ mit Symbol.', 'Command-Fenster größer, Liste scrollt darin, Punkt sitzt neben dem Titel.'],
      ar: ['الداش بورد: بطاقة لكل قسم – كبسة بتقلبها وبتورجيك شو باقي وشو خلص وشو لازم هلق (مع رسم صغير)، وكبستين بيفتحوا القسم.', 'المستندات: اسحب مجلد وحطّه فوق مجلد تاني – بيصير جوّاه دبّاسة فوراً، وأقسامه كل واحد دبّاسة. عالجوال: ضغطة طويلة ← «حطّه بملف تاني».', 'اسم المجلد على الضهر بيبيّن كامل؛ الكلمات الطويلة بالملاحظات والبطاقات بتنزل سطر.', 'رفع مجلد ما عاد يعلّق؛ زر «رفع مجلد كامل» صار إله أيقونة.', 'نافذة Command أكبر، القائمة بتتمرّر جوّاها، والنقطة جنب العنوان.'],
      en: ['Dashboard: one card per section – a click flips it to show what is open, done and due now (with a small chart), double-click opens the section.', 'Documents: drag a binder onto another – it becomes a folder there at once, its sections become folders of their own. On the phone: long press → “Put into another binder”.', 'Binder name on the spine always fully visible; long words in notes and cards wrap.', 'Uploading a folder no longer freezes; “Upload whole folder” button with icon.', 'Command window larger, list scrolls inside, dot sits next to the title.'] },
    { v: '2.26.4', datum: '2026-12-17', de: ['Dokumente: ganzen Ordner hochladen (Knopf oder Ziehen) – Ablage-Ordner mit Unterordnern, eine Person für alle, Gemini liest die Dateien eine nach der anderen. Am Handy mehrere Dateien auf einmal.', 'Dienstplan: ausgewählte Vorlagen auf einmal löschen (Schichten behalten ihren Namen).'],
      ar: ['المستندات: رفع مجلد كامل (زر أو سحب) – ملف بالأرشيف مع المجلدات اللي جواه، شخص واحد للكل، و Gemini بيقرا الملفات واحد ورا التاني. عالجوال كذا ملف دفعة وحدة.', 'الدوام: حذف القوالب المختارة دفعة وحدة (الشفتات بتضل بنفس الاسم).'],
      en: ['Documents: upload a whole folder (button or drag) – binder with subfolders, one person for all, Gemini reads the files one after another. On the phone several files at once.', 'Shift plan: delete selected templates at once (shifts keep their name).'] },
    { v: '2.26.3', datum: '2026-12-17', de: ['Dienstplan: Vorlagen per Häkchen auswählen, kopieren oder ausschneiden und in einem anderen Kalender einfügen (gleiches Kürzel wird ersetzt).', 'Stundennachweis: Urlaub und Krank mit Uhrzeit zählen jetzt als Stunden – in der Tageszeile, in Gesamt-STD und als eigene Zeilen.'],
      ar: ['الدوام: اختار القوالب بالمربعات، انسخها أو قصّها والصقها بكاليندر تاني (القالب اللي إلو نفس الاختصار بيتبدّل).', 'كشف الساعات: الإجازة والمرض اللي إلهم وقت صاروا ينحسبو ساعات – بسطر اليوم، بالمجموع، وبسطور لحالهم.'],
      en: ['Shift plan: select templates with checkboxes, copy or cut them and paste them into another calendar (same short code is replaced).', 'Timesheet: holiday and sick days with times now count as hours – in the day row, in the total and as separate rows.'] },
    { v: '2.26.2', datum: '2026-12-17', de: ['Synchronisation: Gelöschte Einträge und der Stand des letzten Abgleichs werden wieder zuverlässig gespeichert (Fehler aus 2.26.1 behoben).'],
      ar: ['التزامن: الأشياء المحذوفة وحالة آخر تزامن صاروا ينحفظو منيح متل قبل (انحلّت غلطة من 2.26.1).'],
      en: ['Sync: deleted entries and the state of the last sync are saved reliably again (fixes a bug from 2.26.1).'] },
    { v: '2.26.1', datum: '2026-12-17', de: ['Behoben: Schichten und Termine, die man während eines Abgleichs eingetragen oder gelöscht hat, verschwanden plötzlich bzw. kamen zurück – am Computer, auf dem Handy und im Google-Kalender.', 'Eine einzelne fehlerhafte Schicht stoppt die Übertragung zu Google nicht mehr; die übrigen kommen an. Was nicht übertragen werden konnte, steht auf der Seite Dienstplan unter „Mit Google abgleichen“.', 'Gelöschte Termine werden nicht mehr aus Google zurückgeholt.'],
      ar: ['انحلّت: الشفتات والمواعيد يلي كنت تضيفها أو تحذفها وقت التزامن كانت تختفي فجأة أو ترجع – عالكمبيوتر وعالموبايل وبتقويم غوغل.', 'شفت واحد فيه غلط ما عاد يوقّف الإرسال لغوغل؛ الباقي بيوصل. ويلي ما انبعت بيطلع بصفحة الدوام تحت «Mit Google abgleichen».', 'المواعيد المحذوفة ما عادت ترجع من غوغل.'],
      en: ['Fixed: shifts and appointments added or deleted during a sync suddenly disappeared or came back – on the computer, the phone and in Google Calendar.', 'A single faulty shift no longer stops the transfer to Google; the others arrive. Anything that could not be sent is listed on the Shift plan page under “Sync with Google”.', 'Deleted appointments are no longer pulled back from Google.'] },
    { v: '2.26.0', datum: '2026-12-16', de: ['Dienstplan als PDF: Stundennachweis für den Monat, Liste, Monat oder Jahr – mit Zeitraum, Person, Kopfzeile, Legende, Logo und Feiertagen. Am Computer speichern oder drucken, auf dem Handy teilen.', 'Dienstplan-Kalender lassen sich löschen (auch vom Handy) – samt Schichten, Vorlagen und Google-Kalender.', 'Abgleich mit Google und mit den Handys jede Minute. Google trennen meldet die gekoppelten Handys nicht mehr ab. iPhone: Kopfleiste unter der Statusleiste.'],
      ar: ['الدوام كـ PDF: كشف ساعات للشهر، لائحة، شهر أو سنة – مع الفترة والشخص والعنوان وشرح الرموز واللوغو والعطل. عالكمبيوتر حفظ أو طباعة، وعالموبايل مشاركة.', 'فيك تحذف كاليندرات الدوام (كمان من الموبايل) – مع الشفتات والقوالب وكاليندر غوغل.', 'التزامن مع غوغل ومع الموبايلات كل دقيقة. فصل غوغل ما عاد يفصل الموبايلات المربوطة. الآيفون: الشريط الفوقاني صار تحت شريط الحالة.'],
      en: ['Shift plan as PDF: monthly timesheet, list, month or year – with period, person, header, legend, logo and holidays. Save or print on the computer, share on the phone.', 'Shift-plan calendars can be deleted (also from the phone) – including shifts, templates and the Google calendar.', 'Sync with Google and with phones every minute. Disconnecting Google no longer signs out paired phones. iPhone: top bar below the status bar.'] },
    { v: '2.25.0', datum: '2026-12-16', de: ['Neu: Home Office für iPhone und iPad. Unter Einstellungen → Synchronisation & Geräte → „iPhone / iPad koppeln“ wählst du Profil und Rechte; danach erscheint ein QR-Code. Mit der iPhone-Kamera scannen, in Safari „Zum Home-Bildschirm“ – fertig. Ein gemeinsames WLAN ist nicht nötig.', 'Das iPhone kann alles wie die Android-App: Übersicht, Kalender, Fristen, Scannen mit Ecken und Upload-Welle, Synchronisation über dein Google Drive. Die Web-App aktualisiert sich von selbst.', 'Handy-Scanner: Fehler behoben, durch den nach einem fehlgeschlagenen Senden der Knopf gesperrt bleiben konnte.'],
      ar: ['جديد: Home Office للآيفون والآيباد. من الإعدادات ← التزامن والأجهزة ← «ربط آيفون / آيباد» بتختار البروفايل والصلاحيات، وبعدين بيطلع كود QR. صوّرو بكاميرا الآيفون، وبـ Safari «إضافة إلى الشاشة الرئيسية» – وخلصنا. ما بدها نفس الواي فاي.', 'الآيفون بيعمل كل شي متل تطبيق الأندرويد: الملخص، الكاليندر، المواعيد، المسح مع الزوايا وموجة الرفع، والتزامن عن طريق Google Drive. تطبيق الويب بيتحدّث لحالو.', 'ماسح الموبايل: انحلّت مشكلة كان فيها الزر يضل مقفول بعد ما يفشل الإرسال.'],
      en: ['New: Home Office for iPhone and iPad. Under Settings → Sync & devices → “Pair iPhone / iPad” choose profile and rights; a QR code appears. Scan it with the iPhone camera, then in Safari “Add to Home Screen” – done. No shared Wi-Fi needed.', 'The iPhone does everything the Android app does: overview, calendar, deadlines, scanning with corners and upload wave, sync via your Google Drive. The web app updates itself.', 'Phone scanner: fixed a bug where the button could stay locked after a failed send.'] },
    { v: '2.24.2', datum: '2026-12-16', de: ['Scannen mit dem Handy: Nach dem Foto erkennt die App die Ecken des Blattes selbst und zeigt einen Rahmen – die Punkte lassen sich mit dem Finger verschieben (auch später über den Knopf an jeder Seite). Standard ist jetzt „Dokument“: Papier wird weiß, Schrift kräftig, Farben wie Stempel und Unterschrift bleiben; außerdem S/W und Original. Höhere Auflösung im PDF.', 'Beim Senden zeigt die App die Welle „Upload“, bis der Scan vollständig hochgeladen ist. Am Computer erscheint beim Eintreffen zusätzlich eine Windows-Meldung.', 'Scanner-Einstellungen am Computer übersichtlicher gegliedert.'],
      ar: ['المسح بالموبايل: بعد التصوير التطبيق بيلاقي زوايا الورقة لحالو وبيبيّن إطار – فيك تحرّك النقاط بإصبعك (وكمان بعدين من الزر جنب كل صفحة). الافتراضي هلق «مستند»: الورقة بيضا والكتابة واضحة والألوان متل الختم والتوقيع بتضل؛ وفي كمان أبيض/أسود وأصلي. دقة أعلى بالـ PDF.', 'وقت الإرسال بتطلع الموجة «Upload» لحتى يخلص رفع المسح كامل. وعالكمبيوتر بتطلع كمان رسالة ويندوز لما يوصل.', 'إعدادات الماسح عالكمبيوتر صارت مرتّبة أكتر.'],
      en: ['Scanning with the phone: after taking a photo the app finds the corners of the sheet itself and shows a frame – drag the dots with your finger (also later via the button on each page). The default is now “Document”: paper turns white, text is crisp, colours such as stamps and signatures stay; B/W and Original are also available. Higher resolution in the PDF.', 'While sending, the app shows the “Upload” wave until the scan is fully uploaded. On the computer a Windows notification also appears when it arrives.', 'Scanner settings on the computer are laid out more clearly.'] },
    { v: '2.24.1', datum: '2026-12-16', de: ['Deine Daten sind beim Update geschützt: Vor jedem Update legt Home Office eine vollständige Kopie deiner Daten an und speichert alles sauber, bevor das Programm neu startet. Fehlt danach etwas, wird die Kopie automatisch zurückgespielt.', 'Die Einrichtung erscheint nur einmal: Ist sie abgeschlossen, fragt Home Office nie wieder danach – auch nicht nach einem Update. Neu starten lässt sie sich nur bewusst unter Einstellungen → Allgemein.'],
      ar: ['بياناتك محمية بالتحديث: قبل كل تحديث البرنامج بيعمل نسخة كاملة من بياناتك وبيحفظ كلشي منيح قبل ما يرجع يشتغل. وإذا نقص شي بعدها، بترجع النسخة لحالها.', 'التجهيز بيطلع مرة وحدة بس: بس يخلص، البرنامج ما بيرجع يسألك عنه أبداً – ولا بعد التحديث. إذا بدك تعيده، بس من الإعدادات ← عام.'],
      en: ['Your data is protected during updates: before every update Home Office makes a complete copy of your data and saves everything cleanly before restarting. If anything is missing afterwards, the copy is restored automatically.', 'Setup appears only once: once it is finished, Home Office never asks again – not even after an update. You can restart it deliberately under Settings → General.'] },
    { v: '2.24.0', datum: '2026-12-16', de: ['Scannen mit dem Handy: In der App unter „Scannen“ Seiten fotografieren (oder aus der Galerie wählen), Titel und Person angeben und „An den Computer senden“. Daraus wird ein PDF, das über dein Google Drive am Computer ankommt – auch wenn du nicht zu Hause bist. Es landet im gewählten Ordner (Scanner → Einstellungen) als „Datum_Person_Titel.pdf“ und zusätzlich im Scanner.', 'Sprache je Gerät: Beim Annehmen eines Handys oder Tablets (und unter „Rechte ändern“) wählst du die Sprache des Geräts. Auf dem Gerät lässt sie sich unter Einstellungen ändern.', 'Android-App: „Nach Update suchen“ steht jetzt auch auf dem Startbildschirm unter „Code scannen“ – auch wenn das Gerät noch nicht gekoppelt ist.', 'Synchronisation: Antwortet Google Drive kurz nicht (z. B. Fehler 503), versucht Home Office es automatisch noch dreimal. Liegen auf Google Drive noch Daten einer früheren Installation, erscheint direkt daneben „Alte Daten löschen und neu beginnen“; bis dahin lässt sich kein neues Gerät koppeln.', 'Einrichtung: Im Schritt „Personen“ wählst du die Farbe jeder Person mit dem Farbrad (Punkt antippen). Neue ausführliche Anleitung für Client-ID und Clientschlüssel direkt in der Karte „Google Kalender“. Logo im Kopf und der Knopf „Zurück zur Einrichtung“ sind wieder gut sichtbar, „Anschrift übernehmen“ steht mit Abstand unter dem Ort.'],
      ar: ['المسح بالموبايل: بالتطبيق من «المسح» صوّر الصفحات (أو اختارها من المعرض)، اكتب العنوان والشخص وكبوس «ابعت عالكمبيوتر». بيطلع منها PDF بيوصل عالكمبيوتر عن طريق Google Drive – حتى لو مانك بالبيت. بينحفظ بالمجلد يلي اخترته (السكانر ← الإعدادات) باسم «التاريخ_الشخص_العنوان.pdf» وكمان بيطلع بالسكانر.', 'لغة لكل جهاز: لما تقبل موبايل أو تابلت (ومن «تعديل الصلاحيات») بتختار لغة الجهاز. وعالجهاز فيك تغيّرها من الإعدادات.', 'تطبيق الأندرويد: «دوّر على تحديث» صار كمان بالشاشة الأولى تحت «امسح الكود» – حتى لو الجهاز لسا مش مربوط.', 'التزامن: إذا Google Drive ما ردّ شوي (مثلاً خطأ 503)، البرنامج بيرجع يجرّب لحالو تلات مرات. وإذا في على Google Drive بيانات من تثبيت قديم، بيطلع جنبها «امحي البيانات القديمة وبلّش من جديد»؛ ولحد ما تعملها ما بينربط جهاز جديد.', 'الإعداد: بخطوة «الأشخاص» بتختار لون كل شخص من عجلة الألوان (كبوس عالنقطة). ودليل مفصّل جديد لـ Client-ID و Clientschlüssel جوّا كرت «تقويم Google». واللوغو فوق وزر «رجوع للإعداد» صاروا واضحين، و«خد العنوان» صار تحت المدينة بمسافة.'],
      en: ['Scan with the phone: in the app under “Scan”, photograph pages (or pick them from the gallery), add a title and person and tap “Send to computer”. They become one PDF that reaches your computer via your Google Drive – even when you are not at home. It is saved in the chosen folder (Scanner → Settings) as “Date_Person_Title.pdf” and also appears in the scanner.', 'Language per device: when accepting a phone or tablet (and under “Change rights”) you choose the device language. It can be changed on the device under Settings.', 'Android app: “Check for updates” is now also on the start screen below “Scan code” – even before the device is paired.', 'Sync: if Google Drive briefly does not respond (e.g. error 503), Home Office automatically tries three more times. If Google Drive still holds data from an earlier installation, “Delete old data and start over” appears right next to it; until then no new device can be paired.', 'Setup: in the “People” step you choose each person’s colour with the colour wheel (tap the dot). New detailed guide for the Client ID and Client secret right in the “Google Calendar” card. The logo in the header and the “Back to setup” button are clearly visible again, and “Copy address” sits below the city with spacing.'] },
    { v: '2.23.1', datum: '2026-12-16', de: ['Mehr Bewegung: Seiten gleiten beim Wechsel herein, Karten und Zeilen erscheinen nacheinander, Zahlen zählen hoch, und die Markierung im Menü gleitet mit. Stärke unter Einstellungen → Darstellung (Mittel oder Stark).', 'Auf dem Handy schiebt sich die Seite wie in einer App von der Seite herein, die Markierung in der unteren Leiste gleitet mit.', 'Schalter: Beim Umschalten springt die Seite nicht mehr, und Schalter untereinander haben Abstand.'], ar: ['حركة أكثر: الصفحات بتنزلق لجوّا عند التنقل، والبطاقات والأسطر بتطلع ورا بعض، والأرقام بتعدّ، وعلامة القائمة بتنزلق معك. القوة من الإعدادات ← المظهر (متوسطة أو قوية).', 'عالموبايل الصفحة بتدخل من الجنب متل التطبيقات، وعلامة الشريط السفلي بتنزلق معها.', 'أزرار التبديل: الشاشة ما عادت تنط لما تبدّل، وصار في مسافة بين الأزرار.'], en: ['More motion: pages slide in when you switch, cards and rows appear one after another, numbers count up, and the menu highlight slides along. Strength under Settings → Appearance (Medium or Strong).', 'On the phone the page slides in from the side like an app, and the highlight in the bottom bar slides along.', 'Switches: the page no longer jumps when you toggle, and stacked switches have spacing.'] },
    { v: '2.23.0', datum: '2026-12-15', de: ['Neu: Dienstplan im Kalender. Schichten (Früh, Spät, Nacht, Frei, Urlaub, Krank …) liegen als farbige Balken im Monat und in der Woche – je Person ein eigener Dienstplan. „Schichten eintragen“: Vorlage wählen, dann Tage antippen.', 'Eigene Vorlagen mit Farbe, Zeiten, Pause, Ort, Stundenlohn, Zulagen und Erinnerung (Kalender → „Vorlagen & Google“).', 'Google: Für jede Person legt Home Office einen eigenen Google-Kalender „Dienstplan – Name“ an, teilt ihn mit ihrem Google-Konto und zeigt einen QR-Code fürs Handy. Schichten, die dort eingetragen werden, kommen zurück ins Programm. Dafür Google einmal trennen und neu verbinden.', 'Dokumente: neue Ablage. Oben nur Ordner; in jedem Ordner lassen sich Hüllen und Hefter als eigene Fächer anlegen. Dokumente darauf ziehen oder über „⋯ → Verschieben nach“ ablegen; jede Karte zeigt die erste Seite, die Anzahl und das Datum. Oben zwischen Karten und Tabelle umschalten.', 'Handy und Tablet koppeln mit Bestätigung: Nach dem Scannen erscheint am Computer sofort ein Fenster (auch in der Glocke). Dort wählst du das Profil (eine Person oder alle) und für jeden Bereich Ausgeblendet, Ansehen oder Bearbeiten. Das Gerät bekommt nur diese Daten, verschlüsselt mit eigenem Schlüssel; Änderungen ohne Recht lehnt der Computer ab. Ohne Haken „Mit Schlüsseln“ bekommt es weder Gemini noch E-Mail-Passwörter. Keine Grenze mehr bei der Anzahl. Rechte ändern oder abmelden unter Einstellungen → Synchronisation & Geräte. Bereits gekoppelte Geräte bitte einmal neu koppeln (App aktualisieren).', 'Neue Schalter: Jeder Ein/Aus-Schalter füllt sich beim Einschalten wie mit Tinte – mit kleinen Spritzern und einem weich federnden Knopf.', 'Längere Arbeiten (Synchronisation von Hand, Sicherung, Wiederherstellen, Importe, E-Mails abrufen) zeigen ein Milchglas mit einer Welle, die sich bis zum Haken füllt. „Im Hintergrund weiter“ lässt dich weiterarbeiten – oben bleibt eine kleine Welle. Auf dem Handy erscheint sie beim Herunterziehen.', 'Programm-Update: Ein Ring zeigt beim Herunterladen den Fortschritt (Einstellungen und Seitenleiste). Klick auf den Ring bricht ab; ist er fertig, installiert ein Klick auf ✓ das Update. Auf dem Handy genauso: ✓ antippen, dann fragt Android nach der Installation.', 'Sicher bestätigen: Löschen (Dokumente, E-Mails, Briefe und alles andere) geht jetzt durch Gedrückthalten des Knopfs, bis er voll ist. Trennen, Abmelden, Entkoppeln, Ersetzen und Aufheben bestätigst du durch Schieben bis zum Ende. Mit der Tastatur: Enter gedrückt halten. Auf dem Handy vibriert es kurz.', 'E-Mail: neuer Knopf „Löschen“ im Lesebereich. Die E-Mail verschwindet nur aus Home Office – im Postfach bleibt sie erhalten und kommt beim nächsten Abruf nicht zurück. Anhänge, die schon als Dokument abgelegt sind, bleiben.', 'Farben wählen mit dem Farbrad: 12 Farbtöne im Kreis, je hell, mittel oder dunkel, dazu ein Feld für den Farbcode – für Personen, Dienstplan-Kalender und Schicht-Vorlagen. Auf dem Handy vibriert es bei jeder Farbe leicht.'],
      ar: ['جديد: الدوام بالكاليندر. الشفتات (صبح، مسا، ليل، عطلة، إجازة، مرض …) بتطلع كخطوط ملوّنة بالشهر والأسبوع – لكل شخص دوامه. «إدخال شفتات»: اختار قالب وبعدين كبس عالأيام.', 'قوالب خاصة فيك باللون والأوقات والاستراحة والمكان والأجر بالساعة والزيادات والتذكير (الكاليندر ← «القوالب وغوغل»).', 'غوغل: لكل شخص بيعمل Home Office كاليندر غوغل «الدوام – الاسم»، بيشاركه مع حساب غوغل تبعه وبيعطيك QR للموبايل. الشفتات يلي بتنضاف هناك بترجع عالبرنامج. لهيك لازم تفصل غوغل وترجع تربطه مرة وحدة.', 'المستندات: أرشيف جديد. فوق بس الملفات (Ordner)، وجوّا كل ملف فيك تعمل أغلفة ودبّاسات كأقسام منفصلة. اسحب المستندات عليهن أو استعمل «⋯ ← نقل إلى». كل كرت بيورجي أول صفحة وعدد المستندات والتاريخ. فوق فيك تبدّل بين الكروت والجدول.', 'ربط الموبايل والتابلت مع موافقة: بعد مسح الكود بيطلع عالكمبيوتر شبّاك فوراً (وبالجرس كمان). منه بتختار البروفايل (شخص واحد أو الكل) ولكل قسم: مخفي، مشاهدة أو تعديل. الجهاز بياخد بس هالبيانات، مشفّرة بمفتاح خاص فيه؛ والتعديلات بلا صلاحية بيرفضها الكمبيوتر. بلا صح «مع المفاتيح» ما بياخد لا Gemini ولا كلمات سر الإيميل. ما في حد لعدد الأجهزة. تغيير الصلاحيات أو الفصل من الإعدادات ← التزامن والأجهزة. الأجهزة المربوطة من قبل لازم تنربط من جديد مرة (حدّث التطبيق).', 'مفاتيح جديدة: كل مفتاح تشغيل وإطفاء بيتعبّى بالحبر لما تشغّله – مع رشّات صغيرة وزر بيتمطّط بنعومة.', 'الشغلات الطويلة (التزامن بإيدك، النسخ الاحتياطي، الاسترجاع، الاستيراد، جلب الإيميلات) بتبيّن شاشة زجاج ضبابي مع موجة بتتعبّى لحتى تطلع علامة الصح. «كمّل بالخلفية» بيخليك تكمّل شغلك – وبتضل موجة صغيرة فوق. عالموبايل بتطلع لما تسحب لتحت.', 'تحديث البرنامج: حلقة بتبيّن التقدّم وقت التنزيل (بالإعدادات وبالشريط الجانبي). كبسة عالحلقة بتلغي التنزيل؛ ولما يخلص، كبسة على ✓ بتثبّت التحديث. عالموبايل نفس الشي: اكبس ✓ وبعدين أندرويد بيسألك عن التثبيت.', 'تأكيد أأمن: الحذف (المستندات، الإيميلات، الرسائل وكل شي تاني) صار بالمسك عالزر لحتى يتعبّى. الفصل وفصل الأجهزة والاستبدال وإلغاء الروابط بتأكدها بالسحب للآخر. بالكيبورد: ضلّ ماسك Enter. عالموبايل بيهز هزة قصيرة.', 'الإيميل: زر «حذف» جديد بمكان القراءة. الإيميل بينحذف من Home Office بس – بيضل بصندوق البريد وما بيرجع بالجلب الجاي. المرفقات يلي صارت مستندات بتضل.', 'اختيار الألوان بعجلة الألوان: 12 لون بالدائرة، كل واحد فاتح أو وسط أو غامق، ومعها خانة لكود اللون – للأشخاص وكاليندرات الدوام وقوالب الشفتات. عالموبايل بيهز شوي مع كل لون.'],
      en: ['New: shift plan in the calendar. Shifts (early, late, night, off, holiday, sick …) appear as coloured bars in month and week view – one shift plan per person. “Enter shifts”: pick a template, then tap days.', 'Your own templates with colour, times, break, place, hourly wage, bonuses and reminder (Calendar → “Templates & Google”).', 'Google: Home Office creates a Google calendar “Shift plan – name” for each person, shares it with their Google account and shows a QR code for the phone. Shifts entered there come back into the program. Disconnect and reconnect Google once for this.', 'Documents: new filing view. At the top only binders; inside each binder you can add sleeves and folders as separate sections. Drag documents onto them or use “⋯ → Move to”; each card shows a preview of the first page, the number of documents and the date. Switch between cards and table at the top.', 'Pair phones and tablets with confirmation: after scanning, a window appears on the computer right away (also in the bell). Choose the profile (one person or everyone) and, for each area, Hidden, View or Edit. The device receives only that data, encrypted with its own key; the computer rejects changes it has no right to make. Without the tick “With keys” it gets neither Gemini nor e-mail passwords. No more limit on the number of devices. Change rights or remove a device under Settings → Sync & devices. Devices paired before need to be paired once more (update the app).', 'New switches: every on/off switch fills with ink when you turn it on – with small splashes and a softly bouncing knob.', 'Longer tasks (manual sync, backup, restore, imports, fetching e-mail) show frosted glass with a wave that fills up to a tick. “Continue in background” lets you keep working – a small wave stays at the top. On the phone it appears when you pull down.', 'Program update: a ring shows the download progress (settings and sidebar). Click the ring to cancel; once it is done, click ✓ to install the update. Same on the phone: tap ✓ and Android asks to install.', 'Safer confirming: deleting (documents, e-mails, letters and everything else) now works by holding the button until it is full. Disconnecting, removing devices, unpairing, replacing and revoking are confirmed by sliding to the end. With the keyboard: hold Enter. The phone vibrates briefly.', 'E-mail: new “Delete” button in the reading pane. The e-mail is only removed from Home Office – it stays in your mailbox and does not come back with the next fetch. Attachments already filed as documents stay.', 'Pick colours with the colour wheel: 12 hues in a circle, each light, medium or dark, plus a field for the colour code – for people, shift-plan calendars and shift templates. The phone vibrates lightly with each colour.'] },
    { v: '2.22.1', datum: '2026-12-15', de: ['Android-App: Erinnerungen an Termine und Fristen kommen jetzt auch als Benachrichtigung aufs Handy – zu denselben Zeiten wie am Computer, auch wenn die App geschlossen ist. Dazu jeden Morgen um 8 Uhr ein kurzer Überblick über den Tag.', 'Android-App: Tabellen (Dokumente, Verträge, Buchungen, Konten, Adressbuch, Briefe, Vorgänge) erscheinen auf dem Handy als Karten; die Fristen-Zeilen sind nicht mehr abgeschnitten.'],
      ar: ['تطبيق الأندرويد: تذكيرات المواعيد والمهل صارت توصل كإشعار عالموبايل – بنفس أوقات الكمبيوتر، حتى لو التطبيق مسكّر. وكل يوم الساعة 8 الصبح ملخص قصير عن اليوم.', 'تطبيق الأندرويد: الجداول (المستندات، العقود، الحركات المالية، الحسابات، جهات الاتصال، الرسائل، الملفات) صارت بطاقات عالموبايل، وسطور المهل ما عادت مقصوصة.'],
      en: ['Android app: reminders for appointments and deadlines now also arrive as notifications on the phone – at the same times as on the computer, even when the app is closed. Plus a short overview of the day every morning at 8.', 'Android app: tables (documents, contracts, transactions, accounts, address book, letters, cases) appear as cards on the phone; deadline rows are no longer cut off.'] },
    { v: '2.22.0', datum: '2026-12-15', de: ['Neu: Home Office für Android (Handy und Tablet). Den Link zur App findest du unter Einstellungen → Synchronisation & Geräte. Nach dem Koppeln per QR-Code kommen alle Daten, Personen, Kontakte und Einstellungen vom Computer; Dokumente laden beim Öffnen.', 'Änderungen vom Handy oder Tablet erscheinen am Computer in der Glocke – mit Gerät und was sich geändert hat. Sprache und Aussehen übernimmt die App immer vom Computer.', 'Der Kopplungs-Code ist größer und leichter zu scannen. Korrigiert: Nach dem Neu-Verbinden mit Google ließ sich die Synchronisation erst nach einem Neustart einschalten.'],
      ar: ['جديد: Home Office للأندرويد (موبايل وتابلت). رابط التطبيق موجود بالإعدادات ← التزامن والأجهزة. بعد الربط بكود QR بتوصل كل البيانات والأشخاص وجهات الاتصال والإعدادات من الكمبيوتر، والمستندات بتنزل لما تفتحها.', 'التعديلات من الموبايل أو التابلت بتطلع عالكمبيوتر بالجرس – مع اسم الجهاز وشو تغيّر. واللغة والمظهر بياخدهم التطبيق دايماً من الكمبيوتر.', 'كود الربط صار أكبر وأسهل بالتصوير. تصليح: بعد إعادة ربط غوغل ما كان ينفع تشغيل التزامن إلا بعد إعادة تشغيل البرنامج.'],
      en: ['New: Home Office for Android (phone and tablet). Find the link to the app under Settings → Sync & devices. After pairing by QR code, all data, people, contacts and settings come from the computer; documents load when opened.', 'Changes from the phone or tablet appear on the computer in the bell – with the device and what changed. The app always takes language and appearance from the computer.', 'The pairing code is larger and easier to scan. Fixed: after reconnecting Google, sync could only be switched on after a restart.'] },
    { v: '2.21.0', datum: '2026-12-15', de: ['Neu: Synchronisation mit Handy und Tablet (Einstellungen → Synchronisation & Geräte). Deine Daten liegen verschlüsselt im versteckten App-Ordner deines Google Drive – Google kann sie nicht lesen, der Tresor wird nie übertragen.', 'Bis zu zwei Android-Geräte werden per QR-Code gekoppelt und nutzen denselben Aktivierungsschlüssel. Wurde etwas auf zwei Geräten gleichzeitig geändert, gilt die spätere Änderung; die andere Fassung lässt sich wiederherstellen.', 'Wichtig: Google einmal trennen und neu verbinden – Home Office braucht die neue Berechtigung für seinen App-Ordner.'],
      ar: ['جديد: التزامن مع الموبايل والتابلت (الإعدادات ← التزامن والأجهزة). بياناتك بتنحفظ مشفّرة بالمجلد المخفي بغوغل درايف تبعك – غوغل ما بيقدر يقراها، والخزنة ما بتنبعت أبداً.', 'لحد جهازين أندرويد بينربطوا بكود QR وبيستعملوا نفس مفتاح التفعيل. إذا شي تغيّر على جهازين بنفس الوقت، بيضل آخر تعديل، وفيك ترجّع النسخة التانية.', 'مهم: افصل غوغل مرة وحدة ورجاع اربطه – Home Office بحاجة لإذن جديد لمجلده.'],
      en: ['New: sync with phone and tablet (Settings → Sync & devices). Your data is stored encrypted in the hidden app folder of your Google Drive – Google cannot read it, and the vault is never transferred.', 'Up to two Android devices are paired by QR code and use the same activation key. If something was changed on two devices at once, the later change applies; the other version can be restored.', 'Important: disconnect Google once and reconnect – Home Office needs the new permission for its app folder.'] },
    { v: '2.20.1', datum: '2026-12-15', de: ['Darstellung korrigiert: Das Formular „Postfach verbinden“ und mehrere Einstellungen hatten im Glas-Design einen doppelten Rahmen – jetzt sauber ausgerichtet.', 'Kopfleiste: Die Personen-Knöpfe stehen wieder in einer Reihe; bei schmalem Fenster bricht die Leiste ordentlich um. Breite Tabellen scrollen in ihrer Karte, Suchfelder im Adressbuch und bei den Vorlagen haben das einheitliche Aussehen.'],
      ar: ['تصليح بالشكل: نموذج «ربط صندوق البريد» وكم إعداد كان إلهم إطار مزدوج بتصميم الزجاج – هلق صاروا مرتبين.', 'الشريط العلوي: أزرار الأشخاص رجعت بسطر واحد، وإذا الشاشة صغيرة الشريط بينزل لسطر تاني بشكل مرتب. الجداول العريضة بتتمرر جوّا الكرت، وحقول البحث بدفتر العناوين والقوالب صار شكلها متل الباقي.'],
      en: ['Layout fixed: the “Connect mailbox” form and several settings had a double frame in the Glass design – now properly aligned.', 'Top bar: the person buttons are back in one row; in a narrow window the bar wraps neatly. Wide tables scroll inside their card, and the search fields in the address book and templates now look like the others.'] },
    { v: '2.20.0', datum: '2026-12-15', de: ['Eigene Bestätigungsfenster im Stil des Programms statt der Windows-Fenster – passend zu Glas/Klassisch, Hell/Dunkel und allen drei Sprachen. Enter bestätigt, Esc bricht ab, Löschen ist immer rot.', 'Finanzen → „Kontoauszug importieren“: PDF-Auszüge liest Gemini, CSV-Dateien liest das Programm selbst. Vor dem Speichern zeigt eine Prüftabelle alle Buchungen (gelb = unsicher, grau = schon vorhanden), prüft den Kontostand und erkennt das Konto an der IBAN – ein unbekanntes Konto lässt sich gleich anlegen.', 'Neue Kategorien: Energie & Telekommunikation, Steuern & Kredite, Online-Einkauf & Geschenke sowie „Umbuchung (eigene Konten)“, die weder als Einnahme noch als Ausgabe zählt. Versicherungen wie Zahnzusatz oder private Rentenversicherung werden jetzt besser erkannt.'],
      ar: ['نوافذ التأكيد صارت بشكل البرنامج بدل نوافذ الويندوز – بتمشي مع الزجاج/الكلاسيكي والفاتح/الغامق وكل اللغات. Enter للتأكيد، Esc للإلغاء، والحذف دايماً أحمر.', 'المالية ← «استيراد كشف حساب»: ملفات PDF بيقرأها Gemini، وملفات CSV بيقرأها البرنامج لحالو. قبل الحفظ بيبيّن جدول مراجعة لكل الحركات (أصفر = مش أكيد، رمادي = موجود من قبل)، وبيفحص الرصيد وبيعرف الحساب من الـ IBAN – والحساب الجديد فيك تضيفو فوراً.', 'تصنيفات جديدة: طاقة واتصالات، ضرايب وقروض، تسوّق أونلاين وهدايا، و«تحويل بين حساباتي» اللي ما بينحسب لا دخل ولا مصروف. والتأمينات متل تأمين الأسنان والتأمين التقاعدي الخاص صارت تنعرف أحسن.'],
      en: ['Confirmation windows now match the program instead of the Windows style – for Glass/Classic, light/dark and all three languages. Enter confirms, Esc cancels, delete is always red.', 'Finances → “Import bank statement”: PDF statements are read by Gemini, CSV files by the program itself. Before saving, a review table shows all transactions (yellow = uncertain, grey = already exists), checks the balance and recognises the account by its IBAN – an unknown account can be created right away.', 'New categories: Energy & telecoms, Taxes & loans, Online shopping & gifts and “Transfer (own accounts)”, which counts neither as income nor as expense. Insurance such as dental or private pension insurance is now recognised better.'] },
    { v: '2.19.1', datum: '2026-12-09', de: ['Büro: Startet die Morgenbesprechung, während jemand gerade eine Akte übergibt, wird die Aufgabe nur noch einmal vergeben, und niemand verlässt die Besprechung vorzeitig.', 'Büro: Seltene Fehlermeldung nach der Morgenbesprechung behoben (die Sekretärin holte manchmal „leere“ Post ab).'],
      ar: ['المكتب: إذا بلّش اجتماع الصبح وموظف عم يسلّم ملف، المهمة بتنعطى مرة وحدة بس، وما حدا بيترك الاجتماع قبل ما يخلص.', 'المكتب: تصلّحت رسالة خطأ نادرة بعد اجتماع الصبح (السكرتيرة كانت أحياناً تروح تجيب بريد فاضي).'],
      en: ['Office: If the morning meeting starts while someone is handing over a file, the task is now assigned only once and nobody leaves the meeting early.', 'Office: Fixed a rare error after the morning meeting (the secretary sometimes went to collect “empty” mail).'] },
    { v: '2.19.0', datum: '2026-12-08', de: ['Neues Erscheinungsbild „Glas“: Milchglas-Flächen über einem ruhig wandernden Farbverlauf, weiche Übergänge beim Seitenwechsel. Unter Einstellungen → Darstellung umschaltbar auf „Klassisch“; Unschärfe und Bewegung lassen sich dort auch ausschalten.', 'Englisch als dritte Sprache: Unter Einstellungen → Darstellung → Sprache „English“ wählen. Briefe, Vorlagen und Berichte bleiben deutsch.', 'Neue Schrift Readex Pro im Glas-Design.'],
      ar: ['شكل جديد «زجاج»: مساحات زجاجية فوق خلفية ألوان بتتحرك بهدوء، وانتقالات ناعمة بين الصفحات. من الإعدادات ← المظهر فيك ترجع لـ«كلاسيكي»، وكمان تطفي التمويه والحركة.', 'الإنجليزي صار لغة ثالثة: من الإعدادات ← المظهر ← اللغة اختار «English». الرسائل والقوالب والتقارير بتضل بالألماني.', 'خط جديد Readex Pro بالتصميم الزجاجي.'],
      en: ['New “Glass” look: frosted-glass panels over a slowly drifting colour gradient, with soft transitions between pages. Switch back to “Classic” under Settings → Appearance; blur and motion can be turned off there too.', 'English is now available as a third language: choose “English” under Settings → Appearance → Language. Letters, templates and reports stay in German.', 'New typeface Readex Pro in the glass design.'] },
    { v: '2.18.1', datum: '2026-12-07', de: ['Kopfleiste: Hilfe-Knopf „?“ und Glocke sind gleich groß, das Fragezeichen steht mittig.', 'Büro: Das Einstellungsmenü öffnet sich direkt unter seinem Knopf (auf Arabisch links), ist breiter und gut lesbar – Beschriftung oben, Auswahl darunter.'],
      ar: ['الشريط العلوي: زر المساعدة «؟» والجرس صاروا بنفس الحجم، وعلامة الاستفهام بالنص.', 'المكتب: قائمة الإعدادات بتفتح تحت زرها مباشرة (عالشمال بالعربي)، صارت أعرض وأوضح – العنوان فوق والاختيار تحته.'] },
    { v: '2.18.0', datum: '2026-12-06', de: ['Beta-Schlüssel (beginnen mit „HO2-“): Das Programm läuft damit bis zu einem festen Datum im Live-Modus. Unter Einstellungen → Allgemein → Aktivierung steht „Beta bis …“.', '7 Tage vor dem Ende erinnert dich die Glocke. Danach läuft wieder der Demo-Modus – deine Daten bleiben gespeichert und sind mit einem neuen Schlüssel sofort wieder da.'], ar: ['مفاتيح البيتا (بتبلّش بـ «HO2-»): البرنامج بيشتغل فيها بالوضع الحقيقي (Live) لحد تاريخ معيّن. بالإعدادات ← عام ← التفعيل مكتوب «بيتا لحد …».', 'قبل النهاية بـ 7 أيام الجرس بيذكّرك. بعدها بيرجع الوضع التجريبي (Demo)، وبياناتك بتضل محفوظة وبترجع فوراً مع مفتاح جديد.'] },
    { v: '2.17.3', datum: '2026-12-06', de: ['Einrichtung: Neue Frage „Für wen nutzt du Home Office?“ – nur für dich, für dich und andere oder nur für andere.', 'Eigenes Profil „Ich“: Deine eigenen Unterlagen, Finanzen, E-Mails und Fristen – Briefe dafür gehen in deinem Namen, ohne Vollmacht. Nachträglich unter „Personen“ → „Mich selbst hinzufügen“.', 'E-Mail: Die Kopie gesendeter Mails landet im richtigen Ordner (z. B. „Gesendete Elemente“ von Outlook). Den Ordner kannst du unter E-Mail → Konten → Bearbeiten wählen.'], ar: ['الإعداد: سؤال جديد «لمين رح تستعمل Home Office؟» – إلك بس، إلك ولغيرك، أو لغيرك بس.', 'بروفايل «أنا»: أوراقك ومصاريفك وإيميلاتك ومواعيدك أنت – والرسائل منها بتطلع باسمك بدون وكالة. وبعدين من «الأشخاص» ← «ضيف حالك».', 'الإيميل: نسخة الإيميل المرسول بتنحط بالمجلد الصح (مثلاً «Gesendete Elemente» تبع Outlook). وفيك تختار المجلد من الإيميل ← الحسابات ← تعديل.'] },
    { v: '2.17.2', datum: '2026-12-03', de: ['Erster Start: Zuerst wählst du die Sprache, danach zeigt das Programm deine Version und was neu ist.', 'Einrichtung: Wenn du Gemini, Google oder dein E-Mail-Postfach verbunden hast, geht es von selbst an derselben Stelle der Einrichtung weiter.'], ar: ['أول تشغيل: أول شي بتختار اللغة، وبعدها البرنامج بيورجيك نسختك وشو الجديد فيها.', 'الإعداد: لما تربط Gemini أو Google أو الإيميل، البرنامج بيرجعك لحالو لنفس المكان بالإعداد.'] },
    { v: '2.17.1', datum: '2026-11-25', de: [
        'Übersicht: Der Willkommens-Hinweis erscheint nur noch beim allerersten Start – nach der Einrichtung ist er weg.'
      ], ar: [
        'الصفحة الرئيسية: رسالة الترحيب بتطلع بس أول مرة بتشغّل البرنامج – بعد الإعداد بتختفي.'
      ] },
    { v: '2.17.0', datum: '2026-11-25', de: [
        'Neue Installation: Ein Assistent richtet Home Office Schritt für Schritt ein – Sprache, eigene Daten, Personen (Vater, Mutter, Ehefrau, Schwester …), je Person ein Ordner auf dem Computer, Gemini, Google Kalender und E-Mail.',
        'Ordner je Person: Home Office zeigt die vorhandenen Dateien, du wählst aus, was übernommen wird; neue Dokumente werden als Kopie dort abgelegt; die Frage-Leiste sucht auch im Ordner.',
        'E-Mail: beim Einrichten wählen, ab wann E-Mails geholt werden (Woche, Monat, Jahr, alle), und jede einzeln „Hinzufügen“ oder „Überspringen“ – auch später über „Einzeln durchgehen“.',
        'Hilfe: „?“ oben erklärt jede Seite; Rundgang durch alle Bereiche unter Einstellungen → Allgemein.',
        'Updates: Home Office sucht jetzt alle 10 Minuten nach einer neuen Version.',
        'Briefe: Langer Text geht sauber auf Seite 2 (und weiter) – Fußzeile und Unterschrift überlappen nicht mehr, Grußformel bleibt bei der Unterschrift, „Seite 1 von 2“; gilt für Vorschau, Drucken, PDF und E-Mail.',
        'Menü: Neben jedem Bereich steht, wie viele neue Einträge die Mitarbeiter eingetragen haben (z. B. „Kalender +2“). Beim Ansehen verschwindet die Zahl; bleibt etwas länger liegen, erinnert dich der zuständige Mitarbeiter im Büro.',
        'Dashboard: Statt „Fristen-Ausblick“ zeigt die Karte „Büro-Team“ alle Mitarbeiter in 3D mit ihrem Status.'
      ], ar: [
        'تثبيت جديد: معالج بيجهّز البرنامج خطوة خطوة – اللغة، بياناتك، الأشخاص (أب، أم، زوجة، أخت …)، مجلد لكل شخص على الكمبيوتر، Gemini، تقويم Google والإيميل.',
        'مجلد لكل شخص: البرنامج بيورجيك الملفات الموجودة وإنت بتختار شو ينضاف؛ المستندات الجديدة بتنحفظ نسخة منها هونيك؛ والـ Command بيدوّر كمان بالمجلد.',
        'الإيميل: وقت الإعداد بتختار من إيمتى تنجاب الإيميلات (أسبوع، شهر، سنة، الكل) وبتمرق عليهن وحدة وحدة «إضافة» أو «تخطي» – وكمان بعدين من «Einzeln durchgehen».',
        'الشرح: زر «؟» فوق بيشرح كل صفحة؛ والجولة بكل الأقسام من الإعدادات ← Allgemein.',
        'التحديثات: البرنامج صار يدوّر على نسخة جديدة كل 10 دقايق.',
        'الرسائل: النص الطويل بينتقل مرتب للصفحة 2 (وأكتر) – الفوتر والتوقيع ما عادو يتداخلو، والتحية بتضل مع التوقيع، و«Seite 1 von 2»؛ بالمعاينة والطباعة والـ PDF والإيميل.',
        'القائمة: جنب كل قسم بيطلع عدد المعلومات الجديدة اللي ضافها الموظفين (مثلاً «Kalender +2»). لما تشوفها بيختفي الرقم؛ وإذا ضلت مدة بدون ما تشوفها، الموظف المسؤول بيذكرك بالمكتب.',
        'لوحة المتابعة: بدل «Fristen-Ausblick» صار في بطاقة «Büro-Team» بتورجي كل الموظفين ثلاثي الأبعاد مع حالتهم.'
      ] },
    { v: '2.16.5', datum: '2026-11-25', de: [
        'Farbige Punkte „Neu aus dem Eingang“ stehen jetzt direkt vor dem Titel des Eintrags – im Kalender, bei Aufgaben, Dokumenten, Kontakten, Notizen und Finanzen.',
        'Google Kalender: Du kannst wählen, mit welchem Kalender Home Office abgleicht (Einstellungen → Kalender, Google & KI). Gibt es einen Kalender „Home Office“, wird er automatisch genommen und die bisherigen Termine werden dorthin verschoben – auf dem Handy erscheinen sie dann in diesem Kalender, Termine vom Handy kommen ins Programm.',
        'Einmal nötig: In den Einstellungen Google „Trennen“ und neu verbinden (für die Kalender-Auswahl).',
        'Eingang: Unter jeder Karte „Aufgabe hinzufügen“ – schreib, was zu tun ist (z. B. „Antwort schreiben, Unterlagen kommen bis Freitag“). Gemini entwirft den Brief, du liest ihn im Command und öffnest ihn als Brief.',
        'Brief-Editor: Neuer Knopf „Als E-Mail senden“ – der Brief kommt als PDF in den Anhang und sein Text in die E-Mail; den Empfänger trägst du selbst ein.'
      ], ar: [
        'النقاط الملونة «جديد من الوارد» صارت قبل عنوان البند مباشرة – بالتقويم والمهام والمستندات والعناوين والملاحظات والمالية.',
        'تقويم Google: صار فيك تختار مع أي تقويم بيتزامن البرنامج (الإعدادات ← Kalender, Google & KI). إذا في تقويم اسمو «Home Office» بينختار تلقائياً والمواعيد القديمة بتنتقل عليه – بتطلع على الجوال بهالتقويم، واللي بتكتبو من الجوال بيوصل للبرنامج.',
        'مرة وحدة لازم: بالإعدادات افصل Google («Trennen») وارجع اربطو (مشان اختيار التقويم).',
        'الوارد: تحت كل كرت «إضافة مهمة» – اكتب شو لازم ينعمل (مثلاً «اكتب رد، الأوراق بتوصل الجمعة»). Gemini بيكتب مسودة الرسالة، بتقراها بالـ Command وبتفتحها كرسالة.',
        'محرر الرسائل: زر جديد «إرسال كإيميل» – الرسالة بتنرفق PDF ونصها بينحط بالإيميل، والمستلم بتكتبو إنت.'
      ] },
    { v: '2.16.4', datum: '2026-11-25', de: [
        'E-Mail → Gesendet: Bilder und Dateien (z. B. PDF) in gesendeten E-Mails öffnen – mit Vorschaubildern, Bildbetrachter, „Als Dokument“ und eingebetteten Bildern wie im Posteingang.',
        'Die gesendete E-Mail wird beim Anklicken aus dem Postfach geladen und belegt keinen Platz im Programm.'
      ], ar: [
        'البريد ← المرسل: فتح الصور والملفات (متل PDF) بالإيميلات المرسلة – مع صور مصغرة وعارض صور و«كمستند» والصور المضمنة متل الوارد.',
        'الإيميل المرسل بينحمّل من البريد لما تضغط عليه وما بياخد مساحة بالبرنامج.'
      ] },
    { v: '2.16.3', datum: '2026-11-24', de: [
        'Punkte „Neu aus dem Eingang“ sitzen jetzt überall an derselben Stelle: am Anfang der Zeile (bei Notizen oben in der Ecke). Im Kalender bekommen auch Termine und Fristen ihren Punkt.',
        'Büro: Die Leuchtringe der Mitarbeiter verschwinden nicht mehr unter Teppichen und Bodenflächen.',
        'Büro: Das Namensschild steht über dem Status-Kristall statt davor.'
      ], ar: [
        'نقاط «جديد من الوارد» صارت بنفس المكان بكل الصفحات: ببداية السطر (وبالملاحظات بالزاوية فوق). وبالتقويم صار للمواعيد والمهل نقطتها كمان.',
        'المكتب: حلقات الضو تحت الموظفين ما عادت تختفي تحت السجاد والأرضيات.',
        'المكتب: يافطة الاسم صارت فوق كريستالة الحالة مش قدامها.'
      ] },
    { v: '2.16.2', datum: '2026-11-24', de: [
        'E-Mail: Bilder und Dateien in E-Mails öffnen – Anhänge als Kacheln mit Vorschaubild, Klick auf ein Foto öffnet den Bildbetrachter (mit Vor/Zurück), andere Dateien öffnen im Standardprogramm.',
        'Jeden Anhang mit einem Klick „Als Dokument“ ablegen.',
        'E-Mails werden mit ihrer Gestaltung und den eingebetteten Bildern angezeigt („Mit Bildern“ / „Nur Text“). Bilder aus dem Internet bleiben zum Schutz vor Zählpixeln blockiert, bis du „Bilder laden“ drückst.',
        'Behoben: Der Wechsel weg von „gemini-2.5-flash“ hat nicht geklappt, weil Google das alte Modell weiter in der Liste führt – jetzt wird es übersprungen und ein neueres Flash-Modell genommen. Die roten Einträge im Command werden automatisch neu gelesen.',
        'Behoben: Dieselbe E-Mail stand mehrfach in der Liste, wenn „Ans Büro“ öfter gedrückt wurde. Doppelte werden entfernt.'
      ], ar: [
        'البريد: فتح الصور والملفات داخل الإيميلات – المرفقات كبطاقات مع صورة مصغرة، الضغط على صورة يفتح عارض الصور (مع التالي/السابق)، والملفات الأخرى تفتح بالبرنامج الافتراضي.',
        'حفظ أي مرفق «كمستند» بضغطة واحدة.',
        'الإيميلات تظهر بتنسيقها وصورها المضمنة («مع الصور» / «نص فقط»). صور الإنترنت محجوبة للحماية من بكسلات التتبع حتى تضغط «تحميل الصور».',
        'إصلاح: التبديل من «gemini-2.5-flash» ما كان يشتغل لأن Google لسا بتعرض الموديل القديم بالقائمة – هلأ بيتخطاه وبياخد موديل Flash أحدث. البنود الحمرا بالـ Command بتنقرا من جديد تلقائياً.',
        'إصلاح: نفس الإيميل كان يطلع أكتر من مرة بالقائمة إذا انضغط «للمكتب» أكتر من مرة. المكرر بينحذف.'
      ] },
    { v: '2.16.1', datum: '2026-11-24', de: [
        'Gemini: Google hat das Modell „gemini-2.5-flash“ für neue Nutzer abgeschaltet. Home Office wählt jetzt automatisch das neueste Flash-Modell und wechselt selbst, wenn Google eins abschaltet.',
        'Dokumente, die daran gescheitert sind, werden automatisch noch einmal gelesen.',
        'E-Mail-Auswahl: „Alle auswählen“, markierte ans Büro geben oder „Nicht mehr fragen“ – gelöscht wird nichts, die E-Mails bleiben im Posteingang.',
        'E-Mail: neuer Ordner „Gesendet“ – zeigt deine verschickten E-Mails direkt aus dem Postfach (auch vom Handy oder Browser gesendete).'],
      ar: ['Gemini: جوجل وقّفت موديل «gemini-2.5-flash» للمستخدمين الجداد. البرنامج صار يختار لحالو أحدث موديل Flash، وبيغيّر لحالو إذا جوجل وقّفت موديل.', 'الملفات اللي فشلت بسبب هالشي بتنقرا مرة تانية لحالها.', 'اختيار الإيميلات: «تحديد الكل»، والمحدد بيروح للمكتب أو «ما عاد تسألني» – ما بينحذف شي، الإيميلات بتضل بالوارد.', 'الإيميل: مجلد جديد «Gesendet» بيعرض الإيميلات اللي بعتتها من الصندوق مباشرة (حتى اللي من الجوال أو المتصفح).'] },
    { v: '2.16.0', datum: '2026-11-24', de: [
        'E-Mail (mail.de): Postfach verbinden, Posteingang lesen, antworten und senden – Anhänge auch aus dem Programm.',
        'Eingangskette: E-Mail, Upload, Scan, Handy und Ordner gehen der Reihe nach durchs Büro – Briefkasten leuchtet, Sekretärin holt, Gemini liest.',
        'Nichts ohne dich: Zu jedem Eingang kommt eine Karte im Command mit allen vorgeschlagenen Schritten zum Abhaken (Termin, Frist, Zahlung, Unterlagen, Adressbuch, Notiz, Gedächtnis, Ablage).',
        'Die Sekretärin prüft das Postfach jede Stunde und fragt dich, welche E-Mails bearbeitet werden sollen.',
        'Farbpunkte: rot = wichtig, orange = Termin/Frist oder Ergänzung, grün = Bestätigung – am Command-Knopf und an jedem neuen Eintrag, bis du ihn öffnest.',
        'Knopf „Aktualisieren“ im Command: sucht neue E-Mails, Scans, Handy-Fotos und ungelesene Dateien.',
        'Demo-Modus: „Aufgabe probieren“ – ein Testbrief läuft sichtbar durchs Büro, mit Rückfragen, Karte zum Bestätigen und Demo-Gedächtnis; jederzeit neu startbar. Live bleibt unberührt.'],
      ar: ['الإيميل (mail.de): ربط الصندوق، قراءة الوارد، الرد والإرسال – والمرفقات كمان من البرنامج.',
        'سلسلة الوارد: الإيميل والرفع والسكان والجوال والمجلد بيمروا بالمكتب واحد ورا التاني – الصندوق بيضوي، السكرتيرة بتستلم، Gemini بيقرا.',
        'ما في شي بدونك: لكل وارد بطاقة بالـ Command فيها كل الخطوات المقترحة مع ✓ (موعد، مهلة، دفع، أوراق، دفتر العناوين، ملاحظة، ذاكرة، حفظ).',
        'السكرتيرة بتفحص البريد كل ساعة وبتسألك أي إيميلات تنعالج.',
        'نقاط ملونة: أحمر = مهم، برتقالي = موعد/مهلة أو إضافة، أخضر = تأكيد – على زر Command وجنب كل شي جديد لحد ما تفتحو.',
        'زر «تحديث» بالـ Command: بيدوّر على إيميلات وسكانات وصور جوال وملفات ما انقرت.',
        'وضع الديمو: «Aufgabe probieren» – رسالة تجريبية بتمرق قدامك بالمكتب، مع أسئلة وبطاقة تأكيد وذاكرة تجريبية، وفيك تعيد تشغيلها. الوضع الحقيقي ما بيتأثر.'] },
    { v: '2.15.2', datum: '2026-11-24', de: [
        'Briefkopf ohne doppelten Namen und doppelte Anschrift oben (in Einstellungen → Briefe wieder einschaltbar).',
        'Mit Internetmarke steht die Rücksendezeile jetzt in einer Zeile unter der Marke.'],
      ar: ['رأس الرسالة بدون تكرار الاسم والعنوان فوق (فيك ترجّعو من الإعدادات ← الرسائل).', 'مع طابع البريد، سطر عنوان المرسل صار بسطر واحد تحت الطابع.'] },
    { v: '2.15.1', datum: '2026-11-24', de: [
        'Fenster „Vorlage wählen“, Internetmarken und „Neu in Version“ mit sauberen Abständen; Suchfeld gestaltet.',
        'Gedächtnis-Kasten im Brief: Ordner der Person übersichtlich, Suchfeld über die ganze Breite.',
        'Dialoge liegen jetzt immer über dem Command-Knopf.'],
      ar: ['نوافذ «اختيار قالب» والطوابع و«الجديد بالنسخة» صارت مرتبة مع مسافات، وخانة البحث صار إلها شكل.', 'مربع الذاكرة بالرسالة: مجلد الشخص واضح وخانة البحث بعرض كامل.', 'النوافذ صارت دايماً فوق زر Command.'] },
    { v: '2.15.0', datum: '2026-11-24', de: [
        'Büro: leuchtende Zustände wie bei Swipii – Ring am Boden, Kristall und Bildschirme grün (arbeitet), orange (Pause), rot (außer Dienst, keine Aufgaben). Briefkasten leuchtet weiß, bis die Sekretärin die Post geholt hat.',
        'Seitenleiste einklappbar (Knopf oben neben dem Logo): nur Symbole – Maus drüber klappt sie auf, Maus weg wieder zu.',
        'Internetmarken-Vorrat: Marken-PDF einmal laden – die Marken werden erkannt und ausgeschnitten. Jeder Brief nimmt die nächste freie Marke, nach dem Drucken wird sie als „benutzt“ markiert. Druck in Originalgröße.',
        'Glocke oben: Mitteilungszentrale sammelt alle Hinweise – Erinnerungen, KI-Ergebnisse, Updates und Rückfragen des Büros.',
        'Nach jedem Update erscheint dieses Fenster mit den Neuerungen.',
        'Command (Strg+K): schwebender Knopf – Fragen ans Gedächtnis und an deine Dokumente, z. B. „Versichertennummer Mutter“, auch auf Arabisch. Nummern verdeckt, mit Kopieren.',
        'Command-Befehle mit Bestätigung: Frist anlegen, Brief mit Vorlage öffnen, Bereich öffnen. Datei hochladen landet beim richtigen Menschen und im Gedächtnis.',
        'Gemini merkt sich jetzt die wichtigen Nummern aus jedem Dokument (Versichertennummer, Aktenzeichen, IBAN …).',
        'Brief schreiben: 181 Vorlagen in 29 Kategorien mit Suche und Auswahlfenster.',
        'Gelbe Stellen in der Vorschau anklicken springt direkt zum passenden Feld.',
        'Gedächtnis: Jede Person hat ihren eigenen Ordner – gelesen und geschrieben wird nur dort.',
        'Personen: neues Feld „Andere Schreibweisen“ (z. B. arabisch مها) für die Suche.'],
      ar: [
        'المكتب: حالات متوهجة متل Swipii – حلقة عالأرض وكريستالة وشاشات خضرا (عم يشتغل)، برتقالي (استراحة)، أحمر (خارج الخدمة، ما في مهام). صندوق البريد بيضوي أبيض لحد ما السكرتيرة تفضّيه.',
        'القائمة الجانبية بتنطوي (زر فوق جنب اللوغو): بتضل الأيقونات بس – بتقرّب الماوس بتفتح، بتبعد بتسكر.',
        'مخزون طوابع البريد: بترفع PDF الطوابع مرة وحدة – البرنامج بيلاقي الطوابع وبيقصها. كل رسالة بتاخد الطابع الفاضي الجاي، وبعد الطباعة بيتعلّم «benutzt». بينطبع بحجمه الأصلي.',
        'جرس فوق: مركز الإشعارات بيجمع كل التنبيهات – التذكيرات، نتائج الذكاء الاصطناعي، التحديثات وأسئلة المكتب.',
        'بعد كل تحديث بتطلع هالنافذة وفيها الميزات الجديدة.',
        'Command (Strg+K): زر عايم – بتسأل الذاكرة ومستنداتك، مثلاً «شو رقم تأمين ماما». الأرقام مخفية ومعها زر نسخ.',
        'أوامر Command مع تأكيد: مهلة جديدة، رسالة بقالب، فتح قسم. رفع ملف بيروح للشخص الصح وللذاكرة.',
        'Gemini صار يحفظ الأرقام المهمة من كل مستند (رقم التأمين، Aktenzeichen، IBAN …).',
        'كتابة الرسائل: 181 قالب بـ 29 تصنيف مع بحث ونافذة اختيار.',
        'الكبس على الأماكن الصفرا بالمعاينة بياخدك عالخانة الصح.',
        'الذاكرة: لكل شخص مجلده الخاص – القراءة والكتابة فيه بس.',
        'الأشخاص: خانة جديدة «Andere Schreibweisen» (مثلاً مها بالعربي) للبحث.'] },
    { v: '2.14.0', datum: '2026-11-24', de: [
        'Logo immer oben rechts, Größe von Logo und Unterschrift einstellbar.',
        'Fußzeile für Briefe in den Einstellungen (Text und Farbe).',
        'Einstellungen in Abschnitten mit Seitenleiste.',
        'Vollmacht als PDF hochladen und als Google-Drive-Link automatisch unter jeden Brief setzen.'],
      ar: ['اللوغو دايماً فوق عاليمين، وحجمو وحجم التوقيع بينضبطوا من الإعدادات.', 'تذييل للرسائل بالإعدادات (النص واللون).', 'الإعدادات صارت أقسام مع قائمة عالجنب.', 'رفع الوكالة PDF ورابط Google Drive بينحط لحالو تحت كل رسالة.'] }
  ];
  window.OH_NEU = NEU;
  const vcmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
  const AR = () => (window.OH_LANG || 'de') === 'ar';

  /* ---------- Speicher ---------- */
  const TYP = { ki: ['ki', 'KI'], erinnerung: ['kalender', 'Erinnerung'], update: ['update', 'Update'], buero: ['alle', 'Büro'], frist: ['fristen', 'Fristen'], neu: ['info', 'Neu'], system: ['info', 'Hinweis'] };
  const liste = () => { if (!Array.isArray(S.mitteilungen)) S.mitteilungen = []; return S.mitteilungen; };
  const WARTE = [];
  function melden(m) {
    // Erst nach dem Laden der Daten speichern (sonst könnte der leere Anfangszustand gespeichert werden)
    if (!window.OH_READY) { WARTE.push(m); return; }
    const L = liste();
    if (m.key && L.some(x => x.key === m.key)) return;
    L.unshift({ id: uid(), at: new Date().toISOString(), typ: m.typ || 'system', title: String(m.title || '').slice(0, 160), lines: (m.lines || []).slice(0, 8).map(l => String(l).slice(0, 300)), link: m.link || '', key: m.key || '', read: false });
    if (L.length > 200) L.length = 200;
    save(); badge(); if (MZ.open) zeichnen();
  }
  window.ohMelden = melden;
  const ungelesen = () => liste().filter(m => !m.read).length;

  /* ---------- Glocke + Panel ---------- */
  const MZ = { open: false };
  const BELL = '<svg class="i" viewBox="0 0 24 24"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.8H5z"/><path d="M10 20.3a2.1 2.1 0 0 0 4 0"/><circle cx="17.6" cy="5.6" r="2" fill="var(--icon-dot, #4F6785)" stroke="none"/></svg>';
  function aufbauen() {
    const top = document.querySelector('.top'), search = top && top.querySelector('.search'); if (!top) return;
    const b = document.createElement('button'); b.id = 'bell'; b.className = 'bell'; b.setAttribute('aria-label', 'Mitteilungen'); b.title = 'Mitteilungen';
    b.innerHTML = BELL + '<span class="bellcnt" id="bellcnt"></span>';
    if (search) search.after(b); else top.appendChild(b);
    const p = document.createElement('div'); p.id = 'mzPanel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Mitteilungen'); document.body.appendChild(p);
    b.addEventListener('click', e => { e.stopPropagation(); MZ.open ? zu() : auf(); });
    document.addEventListener('click', e => { if (MZ.open && !e.target.closest('#mzPanel') && !e.target.closest('#bell')) zu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && MZ.open) zu(); });
    p.addEventListener('click', klick);
    window.addEventListener('resize', () => { if (MZ.open) lage(); });
    badge();
  }
  function badge() { const c = document.getElementById('bellcnt'); if (!c) return; const n = ungelesen(); c.textContent = n > 99 ? '99+' : n || ''; c.style.display = n ? '' : 'none'; document.getElementById('bell').classList.toggle('has', !!n); }
  function lage() { const b = document.getElementById('bell').getBoundingClientRect(), p = document.getElementById('mzPanel'), w = Math.min(400, window.innerWidth - 24);
    p.style.width = w + 'px'; p.style.top = (b.bottom + 8) + 'px';
    const rtl = document.documentElement.dir === 'rtl'; p.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, rtl ? b.left : b.right - w)) + 'px'; }
  function auf() { MZ.open = true; lage(); zeichnen(); document.getElementById('mzPanel').classList.add('on'); }
  function zu() { MZ.open = false; const p = document.getElementById('mzPanel'); if (p) p.classList.remove('on'); }
  const zeit = iso => { const d = new Date(iso), min = Math.round((Date.now() - d) / 60000);
    if (min < 1) return 'gerade eben'; if (min < 60) return 'vor ' + min + ' Min.'; if (min < 24 * 60 && d.toDateString() === new Date().toDateString()) return 'heute ' + d.toTimeString().slice(0, 5);
    return fmtDate(iso.slice(0, 10)) + ' ' + d.toTimeString().slice(0, 5); };
  function zeichnen() {
    const p = document.getElementById('mzPanel'); if (!p) return;
    const L = liste(), heute = new Date().toDateString();
    const g = [['Heute', L.filter(m => new Date(m.at).toDateString() === heute)], ['Früher', L.filter(m => new Date(m.at).toDateString() !== heute)]].filter(x => x[1].length);
    p.innerHTML = `<div class="mzhead"><b>${icon('info')}Mitteilungen</b><span class="grow"></span>${ungelesen() ? '<button class="btn sm" data-mz="alle">Alle gelesen</button>' : ''}${L.length ? '<button class="btn sm" data-mz="leeren" title="Alle löschen">' + icon('loeschen') + '</button>' : ''}</div>
      <div class="mzlist">${g.length ? g.map(([t, arr]) => `<div class="mzgrp">${t}</div>${arr.map(m => { const [ic, lab] = TYP[m.typ] || TYP.system;
        return `<div class="mzitem ${m.read ? '' : 'neu'} ${m.link ? 'link' : ''}" data-mz="item" data-id="${m.id}"><span class="mzic t-${esc(m.typ)}">${icon(ic)}</span><div class="grow"><div class="mzt">${esc(m.title)}</div>${m.lines.length ? `<ul>${m.lines.slice(0, 4).map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}<div class="small muted">${esc(lab)} · ${esc(zeit(m.at))}</div></div><button class="mzx" data-mz="weg" data-id="${m.id}" title="Entfernen">${icon('schliessen')}</button></div>`; }).join('')}`).join('')
        : `<div class="empty">${icon('info')}<div>Keine Mitteilungen.</div></div>`}</div>
      <div class="mzfoot"><button class="btn sm" data-mz="neu">${icon('info')}Was ist neu?</button><span class="grow"></span><a class="small" href="#/settings?tab=google" data-mz="zu">Erinnerungen einstellen</a></div>`;
  }
  async function klick(e) {
    const b = e.target.closest('[data-mz]'); if (!b) return; const a = b.dataset.mz, L = liste();
    if (a === 'weg') { e.stopPropagation(); S.mitteilungen = L.filter(m => m.id !== b.dataset.id); save(); badge(); return zeichnen(); }
    if (a === 'alle') { L.forEach(m => m.read = true); save(); badge(); return zeichnen(); }
    if (a === 'leeren') { if (!(await ohFrage('Alle Mitteilungen löschen?'))) return; S.mitteilungen = []; save(); badge(); return zeichnen(); }
    if (a === 'neu') { zu(); return neuFenster(null, true); }
    if (a === 'zu') return zu();
    if (a === 'item') { const m = L.find(x => x.id === b.dataset.id); if (!m) return; m.read = true; save(); badge();
      if (m.typ === 'neu') { zu(); return neuFenster(m.key ? m.key.replace(/^neu:/, '') : null, true); }
      if (m.link && m.link.startsWith('cmd:')) { zu(); if (window.ohCommand) window.ohCommand.karte(m.link.slice(4)); return; }
      if (m.link) { zu(); location.hash = m.link; } else zeichnen(); }
  }

  /* ---------- Fenster „Neu in dieser Version“ ---------- */
  function neuFenster(seit, alle, erst) {
    const cur = NEU[0].v;
    // seit = zuletzt gesehene Version; ohne (erster Start mit dieser Funktion) nur die aktuelle Version
    const eintr = alle ? NEU.slice(0, 3) : seit ? NEU.filter(n => vcmp(n.v, seit) > 0) : NEU.slice(0, 1);
    if (!eintr.length) return;
    if (typeof closeModal === 'function') closeModal();
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    const ar = AR(), en = !ar && window.OH_LANG === 'en';
    bg.innerHTML = `<div class="modal neuwin no-i18n"><div class="neuhero"><span class="neulogo">${icon('update')}</span><div><div class="small muted">${erst ? (ar ? 'أهلاً فيك – هاي النسخة المثبتة' : en ? 'Welcome – installed version' : 'Willkommen – installierte Version') : (ar ? 'تم التحديث' : en ? 'Update installed' : 'Update installiert')}</div><h3>${ar ? 'الجديد بالنسخة ' : en ? 'New in version ' : 'Neu in Version '}${esc(cur)}</h3></div></div>
      <div class="neulist">${eintr.map(n => `<div class="neuv"><div class="neuvh"><b>${esc(n.v)}</b><span class="small muted">${fmtDate(n.datum)}</span></div><ul>${(ar ? n.ar : en ? (n.en || n.de) : n.de).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}</div>
      <div class="acts"><span class="sp"></span><button class="btn pri" data-neu="ok">${ar ? 'تمام' : en ? 'Got it' : 'Alles klar'}</button></div></div>`;
    document.body.appendChild(bg);
    // Einrichtungs-Assistent so lange ausblenden – er erscheint wieder, sobald dieses Fenster zu ist (einrichtung.js pruefen)
    const asst = document.getElementById('ohSetup'); if (asst && asst.style.display !== 'none') { asst.style.display = 'none'; document.body.classList.remove('ohsetup-an'); }
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-neu]')) bg.remove(); });
  }
  window.ohNeuFenster = neuFenster;
  /* ---------- Allererster Start: zuerst die Sprache wählen (vor „Neu in dieser Version“, auch vor der Aktivierung) ---------- */
  function sprachFenster() {
    if (typeof closeModal === 'function') closeModal();
    const bg = document.createElement('div'); bg.className = 'modal-bg no-i18n'; bg.id = 'modal';
    bg.innerHTML = `<div class="modal neuwin no-i18n" style="width:min(460px,94vw);text-align:center"><h3>Willkommen · Welcome · أهلاً وسهلاً</h3>
      <p>Bitte wähle die Sprache der Bedienung.<br>Please choose the interface language.<br>اختار لغة البرنامج.</p>
      <div style="display:flex;gap:12px;justify-content:center;margin:16px 0"><button class="btn pri" data-sprache="de">Deutsch</button><button class="btn pri" data-sprache="en">English</button><button class="btn pri" data-sprache="ar">العربية</button></div>
      <p class="small muted">Briefe, Vorlagen und Berichte bleiben immer Deutsch (DIN 5008). · Letters, templates and reports always stay in German. · الرسائل والقوالب والتقارير بتضل دايماً بالألماني.</p></div>`;
    document.body.appendChild(bg);
    bg.addEventListener('click', e => { const b = e.target.closest('[data-sprache]'); if (!b) return;
      try { localStorage.setItem('oh-lang-gewaehlt', '1'); } catch (e2) {}
      bg.querySelectorAll('button').forEach(x => { x.disabled = true; });
      // immer neu laden: Oberfläche, Hinweise und Systemprüfung starten dann in der gewählten Sprache
      if (window.ohSetLang) window.ohSetLang(b.dataset.sprache); else location.reload(); });
  }
  async function neuPruefen() {
    let ver = NEU[0].v;
    try { if (window.officeHome && window.officeHome.version) ver = (await window.officeHome.version()) || ver; } catch (e) {}
    let seen = null, lang = null, gewaehlt = null;
    try { seen = localStorage.getItem('oh-neu-gesehen'); lang = localStorage.getItem('oh-lang'); gewaehlt = localStorage.getItem('oh-lang-gewaehlt'); } catch (e) {}
    // Neue Installation (noch nie eine Version gesehen, keine Sprache gespeichert) → erst Sprache, dann neu laden
    if (!seen && !lang && !gewaehlt) return sprachFenster();
    if (seen === ver) return;
    const erst = !seen;
    try { localStorage.setItem('oh-neu-gesehen', ver); } catch (e) {}
    if (!NEU.some(n => n.v === ver) && !(seen && NEU.some(n => vcmp(n.v, seen) > 0))) return;
    melden({ typ: 'neu', key: 'neu:' + (seen || ''), title: 'Neu in Version ' + ver, lines: (NEU.find(n => n.v === ver) || NEU[0]).de.slice(0, 3) });
    setTimeout(() => neuFenster(seen, false, erst), 900);
  }

  /* ---------- Quellen ---------- */
  function quellen() {
    // KI-Hinweise und andere Karten unten rechts
    const orig = window.noticeCard;
    if (typeof orig === 'function') window.noticeCard = function (title, lines, acts) { try { melden({ typ: /KI|Gemini|gelesen|lesen/i.test(title) ? 'ki' : 'system', title, lines: lines || [], link: /Kalender|Termin|Frist/i.test((lines || []).join(' ')) ? '#/calendar' : '#/documents' }); } catch (e) {} return orig.apply(this, arguments); };
    if (window.officeHome) {
      // Erinnerungen, die Windows gezeigt hat
      if (window.officeHome.onReminder) window.officeHome.onReminder(r => melden({ typ: 'erinnerung', key: 'rem:' + (r.id || ''), title: r.title || 'Erinnerung', lines: r.body ? [r.body] : [], link: '#/calendar' }));
      // Updates
      if (window.officeHome.onUpdate) window.officeHome.onUpdate(d => {
        if (d.type === 'available') melden({ typ: 'update', key: 'upd:a:' + d.version, title: 'Neue Version ' + d.version + ' verfügbar', lines: ['Unter Einstellungen → Sicherung & Update installieren.'], link: '#/settings?tab=system' });
        if (d.type === 'downloaded') melden({ typ: 'update', key: 'upd:d:' + d.version, title: 'Update ' + d.version + ' ist bereit', lines: ['Zum Installieren Home Office neu starten.'], link: '#/settings?tab=system' });
      });
    }
    // Rückfragen des Büros (Zähler steigt)
    let letzte = 0;
    setInterval(() => {
      const n = (typeof BU !== 'undefined' && BU.fragen) || 0;
      if (n > letzte) melden({ typ: 'buero', title: n === 1 ? 'Das Büro hat eine Rückfrage' : 'Das Büro hat ' + n + ' Rückfragen', lines: ['Im Büro beantworten.'], link: '#/office', key: 'buero:' + today() + ':' + n });
      letzte = n;
    }, 6000);
    // Einmal am Tag: überfällige und heute fällige Fristen
    const taeglich = () => {
      if (!window.OH_READY) return setTimeout(taeglich, 1000);
      const T = today(); if (liste().some(m => m.key === 'tag:' + T + ':' + MODE)) return;
      const ueber = S.tasks.filter(t => !t.done && t.due && t.due < T), heute = S.tasks.filter(t => !t.done && t.due === T), term = (S.events || []).filter(e => !e.done && e.date === T);
      if (!ueber.length && !heute.length && !term.length) return;
      melden({ typ: 'frist', key: 'tag:' + T + ':' + MODE, title: 'Heute: ' + [ueber.length ? ueber.length + ' überfällig' : '', heute.length ? heute.length + ' Frist(en) fällig' : '', term.length ? term.length + ' Termin(e)' : ''].filter(Boolean).join(', '),
        lines: [...ueber, ...heute].slice(0, 4).map(t => (t.due < T ? 'überfällig: ' : '') + t.title).concat(term.slice(0, 3).map(e => (e.time ? e.time + ' ' : '') + e.title)), link: '#/tasks' });
    };
    setTimeout(taeglich, 4000); setInterval(taeglich, 30 * 60 * 1000);
  }

  function start() {
    aufbauen(); quellen();
    const bereit = () => { if (!window.OH_READY) return setTimeout(bereit, 300); WARTE.splice(0).forEach(melden); badge(); neuPruefen(); };
    setTimeout(bereit, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // Nach dem Laden des Zustands (Live/Demo-Wechsel) Zähler neu
  setInterval(badge, 3000);
})();
