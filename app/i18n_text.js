"use strict";
// Interface translation dictionary: Russian string → [English, German] (mechanism in i18n.js).
// A key is written as on the page or in the code; whitespace and line breaks are collapsed to one space when comparing.
// {name} is a variable part of the string. Numbers, m/z and symbols (⌖, ✎, ＋, →, ×, ±, …) are the same in the translation as in the key:
// tests/test_i18n.js checks this, as well as that every key has both translations without Cyrillic and that the key exists on
// the page or in the code. Button and field names in the translations of tooltips match the translations of the buttons themselves.
// Glossary (keep consistent across all strings):
//   окно (интегрирования) — window / Fenster; границы — limits / Grenzen; база — baseline / Basislinie;
//   уровень фона — background level / Untergrundniveau; прямая через границы — straight line through limits /
//   Gerade durch die Grenzen; срез по хвосту соседа — skim along neighbor's tail / Abtrennung am Tailing des Nachbarn;
//   серия инъекций — injection series / Injektionsserie; шаг серии — interval / Abstand; проба — sample / Probe;
//   разметка (JSON) — annotation / Annotation; черновик — draft / Entwurf; проверено — checked / geprüft;
//   «Требуют внимания» — Need attention / Zu prüfen; градуировка — calibration / Kalibrierung; вещество — substance /
//   Substanz; второй максимум — second maximum / zweites Maximum; «База спорная» — disputed baseline / strittige Basislinie.
// English uses American spelling; quotation marks: English “…”, German „…“.
I18n.add({
  // Header and opening files
  "ChromatoLab · Интеграция пиков": ["ChromatoLab · Peak integration", "ChromatoLab · Peakintegration"],
  "LC–MS / SIM · v{version} · сборка {build}": ["LC–MS / SIM · v{version} · build {build}", "LC–MS / SIM · v{version} · Build {build}"],
  "Версия, дата сборки страницы и её отпечаток: по ним видно, одинаковые ли версии у разных людей": [
    "Version, build date and fingerprint of the page: they show whether different people have the same version",
    "Version, Build-Datum und Fingerabdruck der Seite: daran sieht man, ob verschiedene Personen dieselbe Version haben"],
  "Перевод неполный": ["Partial translation", "Teilweise übersetzt"],
  "В сложных сообщениях могут остаться русские фрагменты. Метки из старых файлов сохраняются как есть.": [
    "Complex messages may contain Russian fragments. Legacy labels are kept as entered.",
    "Komplexe Meldungen können russische Textteile enthalten. Alte Beschriftungen bleiben erhalten."],
  "Интеграция пиков": ["Peak integration", "Peakintegration"],
  "Открыть CDF": ["Open CDF", "CDF öffnen"],
  "Скачать разметку": ["Download annotation", "Annotation herunterladen"],
  "Открыть разметку": ["Open annotation", "Annotation öffnen"],
  "Экспорт CSV": ["Export CSV", "CSV exportieren"],
  "Восстановить черновик": ["Restore draft", "Entwurf wiederherstellen"],
  "Удалить черновик": ["Delete draft", "Entwurf löschen"],
  "Откройте хроматограмму": ["Open a chromatogram", "Öffnen Sie ein Chromatogramm"],
  "Перетащите один или несколько файлов CDF с вашего прибора в это окно.": [
    "Drag one or more CDF files from your instrument into this window.",
    "Ziehen Sie eine oder mehrere CDF-Dateien Ihres Geräts in dieses Fenster."],
  "Выбрать файлы CDF": ["Choose CDF files", "CDF-Dateien auswählen"],
  "Shimadzu SIM · NetCDF classic · обработка на этом компьютере": [
    "Shimadzu SIM · NetCDF classic · processed on this computer",
    "Shimadzu SIM · NetCDF classic · Verarbeitung auf diesem Computer"],
  "Как работать": ["How to use", "Anleitung"],

  // Series row and plot tools
  "Серия": ["Series", "Serie"],
  "Кинетика проб…": ["Sample kinetics…", "Kinetik der Proben…"],
  "Дополнительный инструмент: пробы серии, площадь по времени, k и t½. Открывается в отдельном окне.": [
    "Additional tool: samples of the series, area versus time, k and t½. Opens in a separate window.",
    "Zusatzwerkzeug: Proben der Serie, Fläche über der Zeit, k und t½. Öffnet sich in einem eigenen Fenster."],
  "Сводка по файлам…": ["File summary…", "Dateiübersicht…"],
  "Площади пиков всех открытых файлов без серии инъекций: файл × вещество (пик канала по времени выхода). Открывается в отдельном окне.": [
    "Peak areas of all open files without an injection series: file × substance (channel peak by retention time). Opens in a separate window.",
    "Peakflächen aller geöffneten Dateien ohne Injektionsserie: Datei × Substanz (Kanalpeak nach Retentionszeit). Öffnet sich in einem eigenen Fenster."],
  "Градуировка…": ["Calibration…", "Kalibrierung…"],
  "Перевод площадей в концентрации: вставить таблицу, открыть Excel или подобрать по CDF стандартов. Открывается в отдельном окне.": [
    "Converts areas to concentrations: paste a table, open Excel or fit from standards CDF. Opens in a separate window.",
    "Umrechnung von Flächen in Konzentrationen: Tabelle einfügen, Excel öffnen oder aus Standard-CDF anpassen. Öffnet sich in einem eigenen Fenster."],
  "в концентрациях": ["in concentrations", "in Konzentrationen"],
  "Инструменты графика": ["Chart tools", "Diagrammwerkzeuge"],
  "⬚ Масштаб рамкой": ["⬚ Box zoom", "⬚ Rahmenzoom"],
  "Выделите рамкой интервал времени, чтобы приблизить его": [
    "Draw a box around a time interval to zoom in on it", "Ziehen Sie einen Rahmen um ein Zeitintervall, um es zu vergrößern"],
  "✎ Разметить пик": ["✎ Mark peak", "✎ Peak markieren"],
  "Проведите по основанию пика от начала до конца": [
    "Drag along the base of the peak from start to end", "Ziehen Sie entlang der Peakbasis vom Anfang bis zum Ende"],
  "Приблизить в 2 раза. Также колесо мыши или щипок на тачпаде": [
    "Zoom in by a factor of 2. Also the mouse wheel or a trackpad pinch",
    "Um das 2-Fache vergrößern. Auch mit dem Mausrad oder durch Zusammenziehen auf dem Trackpad"],
  "Приблизить": ["Zoom in", "Vergrößern"],
  "Отдалить в 2 раза": ["Zoom out by a factor of 2", "Um das 2-Fache verkleinern"],
  "Отдалить": ["Zoom out", "Verkleinern"],
  "Показать всю серию": ["Show the whole series", "Ganze Serie anzeigen"],
  "Вся серия": ["Whole series", "Ganze Serie"],
  "Наложить на график другие каналы этого файла или каналы другого открытого файла": [
    "Overlay other channels of this file or channels of another open file on the chart",
    "Andere Kanäle dieser Datei oder Kanäle einer anderen geöffneten Datei im Diagramm überlagern"],
  "Наложение ▾": ["Overlay ▾", "Überlagerung ▾"],
  "Каналы этого файла": ["Channels of this file", "Kanäle dieser Datei"],
  "Наложить канал этого файла": ["Overlay a channel of this file", "Einen Kanal dieser Datei überlagern"],
  "Убрать все": ["Remove all", "Alle entfernen"],
  "Другой файл": ["Another file", "Andere Datei"],
  "Файл для наложения": ["File to overlay", "Datei zum Überlagern"],
  "Канал файла для наложения": ["Channel of the file to overlay", "Kanal der Datei zum Überlagern"],
  "＋ Наложить": ["＋ Overlay", "＋ Überlagern"],
  "Совместить нижний уровень линий": ["Align the lower level of the traces", "Untere Niveaus der Linien angleichen"],
  "Хроматограмма и границы выбранного пика": ["Chromatogram and limits of the selected peak", "Chromatogramm und Grenzen des ausgewählten Peaks"],
  "Закрасить у каждого окна этого канала площадь, которая идёт в расчёт": [
    "Shade, for every window of this channel, the area that is counted",
    "Bei jedem Fenster dieses Kanals die berechnete Fläche einfärben"],
  "Показывать площади окон": ["Show window areas", "Fensterflächen anzeigen"],
  "входит в площадь": ["counted in the area", "zählt zur Fläche"],
  "вычитается (сигнал ниже базы)": ["subtracted (signal below baseline)", "wird abgezogen (Signal unter der Basislinie)"],
  "окно «Ожидаемый фон»": ["“Expected background” window", "Fenster „Erwarteter Untergrund“"],
  "база": ["baseline", "Basislinie"],
  "число над окном — площадь, ед. × с (при увеличении)": [
    "number above the window — area, units × s (when zoomed in)", "Zahl über dem Fenster — Fläche, Einheiten × s (bei Vergrößerung)"],
  "Колесо мыши или щипок на тачпаде — масштаб у курсора, горизонтальный свайп — сдвиг.": [
    "Mouse wheel or trackpad pinch zooms at the cursor, a horizontal swipe pans.",
    "Mausrad oder Zusammenziehen auf dem Trackpad zoomt am Cursor, waagerechtes Wischen verschiebt."],
  "Положение": ["Position", "Position"],

  // Card of the selected peak
  "Выбранный пик": ["Selected peak", "Ausgewählter Peak"],
  "Нажмите «Разметить пик» и проведите по его основанию. Границы можно также задать по времени.": [
    "Press “Mark peak” and drag along its base. The limits can also be set by time.",
    "Drücken Sie „Peak markieren“ und ziehen Sie entlang seiner Basis. Die Grenzen lassen sich auch über die Zeit festlegen."],
  "Площадь со знаком": ["Signed area", "Fläche mit Vorzeichen"],
  "RT, мин": ["RT, min", "RT, min"],
  "Концентрация": ["Concentration", "Konzentration"],
  "Перенести границу в долину перед вторым максимумом (отменяется кнопкой «Отменить»)": [
    "Move the limit into the valley before the second maximum (can be undone with “Undo”)",
    "Grenze ins Tal vor dem zweiten Maximum verschieben (mit „Rückgängig“ aufhebbar)"],
  "Граница в долине": ["Limit in the valley", "Grenze ins Tal"],
  "Перенести границу за второй максимум, чтобы считать перекрытые пики вместе (отменяется кнопкой «Отменить»)": [
    "Move the limit past the second maximum to integrate the overlapping peaks together (can be undone with “Undo”)",
    "Grenze hinter das zweite Maximum verschieben, um die überlappenden Peaks zusammen zu integrieren (mit „Rückgängig“ aufhebbar)"],
  "Включить второй максимум": ["Include the second maximum", "Zweites Maximum einbeziehen"],
  "База площади только этого окна (отменяется кнопкой «Отменить»)": [
    "Area baseline for this window only (can be undone with “Undo”)", "Basislinie der Fläche nur für dieses Fenster (mit „Rückgängig“ aufhebbar)"],
  "База окна": ["Window baseline", "Basislinie des Fensters"],
  "уровень фона": ["background level", "Untergrundniveau"],
  "прямая через границы": ["straight line through limits", "Gerade durch die Grenzen"],
  "срез по хвосту соседа": ["skim along neighbor’s tail", "Abtrennung am Tailing des Nachbarn"],
  "Уровень базы": ["Baseline level", "Niveau der Basislinie"],
  "Вернуть средний фон около окна": ["Restore the mean background around the window", "Mittleren Untergrund um das Fenster wiederherstellen"],
  "Авто": ["Auto", "Auto"],
  "Метка пробы": ["Sample label", "Probenbezeichnung"],
  "Например, проба 1": ["For example, sample 1", "Zum Beispiel Probe 1"],
  "Начало, с": ["Start, s", "Beginn, s"],
  "Конец, с": ["End, s", "Ende, s"],
  "Начало на скан раньше": ["Start one scan earlier", "Beginn einen Scan früher"],
  "Начало на скан позже": ["Start one scan later", "Beginn einen Scan später"],
  "Конец на скан раньше": ["End one scan earlier", "Ende einen Scan früher"],
  "Конец на скан позже": ["End one scan later", "Ende einen Scan später"],
  "Предложить границы": ["Suggest limits", "Grenzen vorschlagen"],
  "Применить границы": ["Apply limits", "Grenzen übernehmen"],
  "Отмена": ["Cancel", "Abbrechen"],
  "Статус окна": ["Window status", "Fensterstatus"],
  "Предыдущее окно": ["Previous window", "Vorheriges Fenster"],
  "Следующее окно": ["Next window", "Nächstes Fenster"],
  "Проверено, далее →": ["Checked, next →", "Geprüft, weiter →"],
  "Клавиши:": ["Keys:", "Tasten:"],
  "соседнее окно ·": ["adjacent window ·", "Nachbarfenster ·"],
  "проверено и далее ·": ["checked and next ·", "geprüft und weiter ·"],
  "фон и далее ·": ["background and next ·", "Untergrund und weiter ·"],
  "предложить ·": ["suggest ·", "vorschlagen ·"],
  "принять ·": ["accept ·", "übernehmen ·"],
  "отклонить": ["reject", "verwerfen"],
  "Показать крупно": ["Show enlarged", "Vergrößert anzeigen"],
  "Удалить пик": ["Delete peak", "Peak löschen"],
  "Скопировать окно интеграции": ["Copy integration window", "Integrationsfenster kopieren"],
  "Канал назначения, m/z": ["Target channel, m/z", "Zielkanal, m/z"],
  "Сдвиг по времени, с": ["Time shift, s", "Zeitversatz, s"],
  "Для следующей минутной инъекции оставьте 60 с. Для сравнения каналов выберите другой m/z и 0 с. После копирования проверьте границы и метку пробы.": [
    "For the next injection one minute later, keep 60 s. To compare channels, choose another m/z and 0 s. After copying, check the limits and the sample label.",
    "Für die nächste Injektion eine Minute später 60 s belassen. Zum Vergleich von Kanälen einen anderen m/z und 0 s wählen. Nach dem Kopieren Grenzen und Probenbezeichnung prüfen."],
  "Создать копию окна": ["Create window copy", "Fensterkopie erstellen"],
  "Задать интервал по времени": ["Set time interval", "Zeitintervall festlegen"],
  "Начало, мин": ["Start, min", "Beginn, min"],
  "Конец, мин": ["End, min", "Ende, min"],
  "Добавить пик": ["Add peak", "Peak hinzufügen"],
  "Как считается площадь": ["How the area is calculated", "Wie die Fläche berechnet wird"],

  // Series annotation and peak search
  "Разметить серию инъекций": ["Set up injection series", "Injektionsserie festlegen"],
  "Первый центр, мин": ["First center, min", "Erstes Zentrum, min"],
  "Щёлкните затем по первому пику серии на графике": [
    "Then click the first peak of the series on the chart", "Klicken Sie dann im Diagramm auf den ersten Peak der Serie"],
  "⌖ Указать на графике": ["⌖ Point on chart", "⌖ Im Diagramm zeigen"],
  "Шаг, с": ["Interval, s", "Abstand, s"],
  "Введите примерный шаг, нажмите и щёлкните по первому, затем по последнему пику серии: число позиций и точный шаг посчитаются сами": [
    "Enter the approximate interval, press this button and click the first, then the last peak of the series: the number of positions and the exact interval are calculated automatically",
    "Ungefähren Abstand eingeben, diese Schaltfläche drücken und auf den ersten, dann auf den letzten Peak der Serie klicken: Anzahl der Positionen und genauer Abstand werden automatisch berechnet"],
  "⌖ Первый и последний пик": ["⌖ First and last peak", "⌖ Erster und letzter Peak"],
  "Число позиций": ["Number of positions", "Anzahl der Positionen"],
  "Ширина окна, с": ["Window width, s", "Fensterbreite, s"],
  "Пропустить позиции": ["Skip positions", "Positionen auslassen"],
  "Например, 2, 5–7": ["For example, 2, 5–7", "Zum Beispiel 2, 5–7"],
  "Если вещество канала выходит в другом месте шага серии, чем пик, по которому стоят окна: m/z и сдвиг его окон в секундах, через «;»": [
    "If the substance of a channel elutes at a different point of the series interval than the peak the windows are placed on: m/z and the shift of its windows in seconds, separated by “;”",
    "Wenn die Substanz eines Kanals an einer anderen Stelle des Serienabstands eluiert als der Peak, nach dem die Fenster stehen: m/z und Versatz seiner Fenster in Sekunden, getrennt durch „;“"],
  "Сдвиг окон каналов, с": ["Channel window shifts, s", "Fensterversatz der Kanäle, s"],
  "Например, 150: 35": ["For example, 150: 35", "Zum Beispiel 150: 35"],
  "Щёлкните затем по пику первой позиции серии на текущем канале": [
    "Then click the peak of the first position of the series on the current channel",
    "Klicken Sie dann auf den Peak der ersten Position der Serie im aktuellen Kanal"],
  "⌖ Сдвиг канала": ["⌖ Channel shift", "⌖ Kanalversatz"],
  "Каналы m/z": ["m/z channels", "m/z-Kanäle"],
  "Предпросмотр": ["Preview", "Vorschau"],
  "Заново определить серию по записи": ["Detect the series in the record again", "Serie in der Aufzeichnung neu erkennen"],
  "Определить автоматически": ["Detect automatically", "Automatisch erkennen"],
  "Только окна по расписанию, границы не уточняются": [
    "Scheduled windows only, limits are not refined", "Nur Fenster nach Zeitplan, Grenzen werden nicht verfeinert"],
  "Добавить черновики": ["Add drafts", "Entwürfe hinzufügen"],
  "Окна на выбранных каналах, предложения границ и принятие уверенных; затем поиск пика у ожидаемого времени по серии. Статус остаётся «Черновик», отмена одним действием": [
    "Windows on the selected channels, suggested limits and acceptance of the confident ones; then a search for the peak near the time expected from the series. The status stays “Draft”; undo in one step",
    "Fenster auf den ausgewählten Kanälen, Grenzvorschläge und Übernahme der sicheren; danach Peaksuche um die nach der Serie erwartete Zeit. Der Status bleibt „Entwurf“, Rückgängig in einem Schritt"],
  "Обработать автоматически": ["Process automatically", "Automatisch auswerten"],
  "Обрабатывать файл автоматически при открытии: серию инъекций или, если серии нет, отдельные пики": [
    "Process the file automatically on opening: the injection series or, if there is none, single peaks",
    "Datei beim Öffnen automatisch auswerten: die Injektionsserie oder, falls keine vorhanden ist, einzelne Peaks"],
  "Найти пики в записи (отдельные инъекции)": ["Find peaks in the record (single injections)", "Peaks in der Aufzeichnung suchen (Einzelinjektionen)"],
  "Каналы": ["Channels", "Kanäle"],
  "все": ["all", "alle"],
  "текущий": ["current", "aktueller"],
  "Высота пика над фоном, делённая на шум записи. 10 — обычный порог количественного определения": [
    "Peak height above background divided by the noise of the record. 10 is the usual limit of quantification",
    "Peakhöhe über dem Untergrund geteilt durch das Rauschen der Aufzeichnung. 10 ist die übliche Bestimmungsgrenze"],
  "Сигнал/шум не меньше": ["Signal/noise at least", "Signal/Rauschen mindestens"],
  "Пики ниже этой доли от самого высокого пика канала не размечаются": [
    "Peaks below this fraction of the tallest peak of the channel are not marked",
    "Peaks unter diesem Anteil des höchsten Peaks des Kanals werden nicht markiert"],
  "Доля от самого высокого, %": ["Fraction of the tallest, %", "Anteil am höchsten Peak, %"],
  "Пиков на канал, не больше": ["Peaks per channel, at most", "Peaks pro Kanal, höchstens"],
  "Найти пики": ["Find peaks", "Peaks suchen"],

  // List of channel windows
  "Окна канала": ["Channel windows", "Fenster des Kanals"],
  "Способ проводить базу для площади всех окон": ["How the area baseline is drawn for all windows", "Art der Basislinie für die Fläche aller Fenster"],
  "База площади": ["Area baseline", "Basislinie der Fläche"],
  "Фильтр окон": ["Window filter", "Fensterfilter"],
  "Отменить": ["Undo", "Rückgängig"],
  "Повторить": ["Redo", "Wiederholen"],
  "Взять базу, на которую указывает подсказка в карточке: где за границей сигнал опускается к фону или граница в долине — уровень фона, где не опускается — прямая, где пик на хвосте соседа — срез по хвосту. Окна без подсказки, проверенные и фон не трогаются": [
    "Use the baseline the card hint points to: background level where the signal beyond the limit returns to background or the limit is in a valley, straight line where it does not return, skim along the tail where the peak sits on a neighbor’s tail. Windows without a hint, checked windows and background are left unchanged",
    "Die Basislinie nehmen, auf die der Hinweis in der Karte zeigt: Untergrundniveau, wo das Signal hinter der Grenze zum Untergrund zurückgeht oder die Grenze im Tal liegt, Gerade, wo es nicht zurückgeht, Abtrennung am Tailing, wo der Peak auf dem Tailing eines Nachbarn sitzt. Fenster ohne Hinweis, geprüfte Fenster und Untergrund bleiben unverändert"],
  "По подсказке": ["As hinted", "Nach Hinweis"],
  "Горизонтальная база на уровне фона у всех показанных окон со спорной базой. Проверенные окна и фон не трогаются": [
    "Horizontal baseline at the background level for all shown windows with a disputed baseline. Checked windows and background are left unchanged",
    "Waagerechte Basislinie auf Untergrundniveau für alle angezeigten Fenster mit strittiger Basislinie. Geprüfte Fenster und Untergrund bleiben unverändert"],
  "Всем: уровень фона": ["All: background level", "Alle: Untergrundniveau"],
  "База — прямая через сигнал на границах у всех показанных окон со спорной базой. Проверенные окна и фон не трогаются": [
    "Baseline as a straight line through the signal at the limits for all shown windows with a disputed baseline. Checked windows and background are left unchanged",
    "Basislinie als Gerade durch das Signal an den Grenzen für alle angezeigten Fenster mit strittiger Basislinie. Geprüfte Fenster und Untergrund bleiben unverändert"],
  "Всем: прямая через границы": ["All: straight line through limits", "Alle: Gerade durch die Grenzen"],
  "Включить второй максимум в окна, где он за границей; окна, где он уже внутри, оставить. Окна с другими замечаниями не трогаются": [
    "Include the second maximum in windows where it lies beyond the limit; leave windows where it is already inside. Windows with other notes are left unchanged",
    "Das zweite Maximum in Fenster einbeziehen, in denen es hinter der Grenze liegt; Fenster, in denen es schon innen liegt, belassen. Fenster mit anderen Hinweisen bleiben unverändert"],
  "Считать вместе": ["Integrate together", "Zusammen integrieren"],
  "Перенести границу в долину там, где второй максимум внутри окна; окна, где он снаружи, оставить. Окна с другими замечаниями не трогаются": [
    "Move the limit into the valley where the second maximum is inside the window; leave windows where it is outside. Windows with other notes are left unchanged",
    "Grenze ins Tal verschieben, wo das zweite Maximum im Fenster liegt; Fenster, in denen es außen liegt, belassen. Fenster mit anderen Hinweisen bleiben unverändert"],
  "Считать раздельно": ["Integrate separately", "Getrennt integrieren"],
  "Предложить границы черновикам": ["Suggest limits for drafts", "Grenzen für Entwürfe vorschlagen"],
  "Принять уверенные": ["Accept confident ones", "Sichere übernehmen"],
  "Отметить показанные проверенными": ["Mark shown windows as checked", "Angezeigte Fenster als geprüft markieren"],
  "Требуют внимания по каналам": ["Need attention, by channel", "Zu prüfen, nach Kanal"],
  "Профиль окон канала по времени серии": ["Profile of the channel windows over the series time", "Profil der Kanalfenster über die Serienzeit"],
  "Вид списка": ["List view", "Listenansicht"],
  "Карточки": ["Cards", "Karten"],
  "Таблица": ["Table", "Tabelle"],
  "RT окна сравнивается с вершиной опорного канала в тех же сканах. Окна, где разность выбивается из ряда, попадают в «Требуют внимания». «Авто» — канал, по которому определена серия.": [
    "The window RT is compared with the apex of the reference channel in the same scans. Windows where the difference stands out go to “Need attention”. “Auto” is the channel the series was detected on.",
    "Die RT des Fensters wird mit dem Scheitel des Referenzkanals in denselben Scans verglichen. Fenster, deren Differenz aus der Reihe fällt, kommen zu „Zu prüfen“. „Auto“ ist der Kanal, nach dem die Serie erkannt wurde."],
  "Опора RT": ["RT reference", "RT-Referenz"],
  "Шкала карточек": ["Card scale", "Kartenskala"],
  "своя у каждой": ["own for each card", "eigene je Karte"],
  "общая для всех": ["shared by all", "gemeinsam für alle"],
  "Пик": ["Peak", "Peak"],
  "Метка": ["Label", "Bezeichnung"],
  "Статус": ["Status", "Status"],
  "Площадь": ["Area", "Fläche"],
  "Изменение площади при расширении границ на 2 скана наружу": [
    "Change in area when the limits are widened outward by 2 scans", "Flächenänderung, wenn die Grenzen um 2 Scans nach außen erweitert werden"],
  "±2 скана, %": ["±2 scans, %", "±2 Scans, %"],
  "Замечания": ["Notes", "Hinweise"],
  "В этом канале пока нет окон.": ["This channel has no windows yet.", "In diesem Kanal gibt es noch keine Fenster."],

  // "Samples and kinetics" window
  "Пробы и кинетика": ["Samples and kinetics", "Proben und Kinetik"],
  "Канал для кинетики": ["Channel for kinetics", "Kanal für die Kinetik"],
  "Отменить последнее действие": ["Undo the last action", "Letzte Aktion rückgängig machen"],
  "↶ Отменить": ["↶ Undo", "↶ Rückgängig"],
  "Повторить отменённое": ["Redo the undone action", "Rückgängig Gemachtes wiederholen"],
  "↷ Повторить": ["↷ Redo", "↷ Wiederholen"],
  "Закрыть окно кинетики": ["Close the kinetics window", "Kinetikfenster schließen"],
  "Закрыть (Esc)": ["Close (Esc)", "Schließen (Esc)"],
  "Пробы серии: код и позиции": ["Samples of the series: code and positions", "Proben der Serie: Code und Positionen"],
  "＋ Проба": ["＋ Sample", "＋ Probe"],
  "Коды проб из имени файла; деление серии по пропущенным позициям или поровну": [
    "Sample codes from the file name; the series is split at skipped positions or evenly",
    "Probencodes aus dem Dateinamen; die Serie wird an ausgelassenen Positionen oder gleichmäßig geteilt"],
  "Пробы по имени файла": ["Samples from file name", "Proben aus Dateinamen"],
  "Модель": ["Model", "Modell"],
  "экспонента к плато": ["exponential to plateau", "Exponentialfunktion mit Plateau"],
  "прямая (начальная скорость)": ["straight line (initial rate)", "Gerade (Anfangsgeschwindigkeit)"],
  "без модели": ["no model", "ohne Modell"],
  "Экспорт кинетики CSV": ["Export kinetics CSV", "Kinetik als CSV exportieren"],
  "Площадь текущего канала по времени от начала каждой пробы": [
    "Area of the current channel versus time from the start of each sample", "Fläche des aktuellen Kanals über der Zeit ab Beginn jeder Probe"],
  "Время реакции и разбавление по позициям": ["Reaction time and dilution by position", "Reaktionszeit und Verdünnung je Position"],
  "Проба": ["Sample", "Probe"],
  "Позиция": ["Position", "Position"],
  "По расписанию": ["Scheduled", "Nach Zeitplan"],
  "Время реакции": ["Reaction time", "Reaktionszeit"],
  "Разбавление ×": ["Dilution ×", "Verdünnung ×"],

  // "File summary" window
  "Сводка по файлам": ["File summary", "Dateiübersicht"],
  "Закрыть сводку": ["Close the summary", "Übersicht schließen"],
  "Допуск по времени выхода, мин": ["Retention time tolerance, min", "Toleranz der Retentionszeit, min"],
  "Скачать сводку CSV": ["Download summary CSV", "Übersicht als CSV herunterladen"],

  // "Calibration" window
  "Градуировка": ["Calibration", "Kalibrierung"],
  "Закрыть окно градуировки": ["Close the calibration window", "Kalibrierfenster schließen"],
  "1. Откуда взять градуировку": ["1. Calibration source", "1. Quelle der Kalibrierung"],
  "Способ ввода градуировки": ["Calibration input method", "Eingabeart der Kalibrierung"],
  "Вставить таблицу": ["Paste table", "Tabelle einfügen"],
  "Скопируйте ячейки в Excel или другом месте и вставьте в поле": [
    "Copy cells in Excel or elsewhere and paste them into the field", "Zellen in Excel oder anderswo kopieren und in das Feld einfügen"],
  "Открыть файл": ["Open file", "Datei öffnen"],
  "Excel .xlsx, .csv или .txt — найдём таблицу сами": [
    "Excel .xlsx, .csv or .txt — the table is found automatically", "Excel .xlsx, .csv oder .txt — die Tabelle wird automatisch gefunden"],
  "По CDF стандартов": ["From standards CDF", "Aus Standard-CDF"],
  "Серия инъекций стандартов: площади из окон, концентрации вписываете вы": [
    "Injection series of standards: areas from the windows, you enter the concentrations",
    "Injektionsserie von Standards: Flächen aus den Fenstern, die Konzentrationen tragen Sie ein"],
  "Какую таблицу понимает приложение": ["Which tables the app understands", "Welche Tabellen die App versteht"],
  "Точки стандартов.": ["Standard points.", "Standardpunkte."],
  "Готовые коэффициенты.": ["Ready-made coefficients.", "Fertige Koeffizienten."],
  "Лист книги": ["Workbook sheet", "Arbeitsblatt"],
  "Применить": ["Apply", "Übernehmen"],
  "заменить прежнюю градуировку (иначе — добавить вещества)": [
    "replace the previous calibration (otherwise add substances)", "bisherige Kalibrierung ersetzen (sonst Substanzen hinzufügen)"],
  "Файл стандартов": ["Standards file", "Standarddatei"],
  "Единица": ["Unit", "Einheit"],
  "Уровни": ["Levels", "Stufen"],
  "повторов подряд": ["replicates in a row", "Wiederholungen hintereinander"],
  "с позиции": ["from position", "ab Position"],
  "Заполнить": ["Fill in", "Ausfüllen"],
  "Подобрать градуировку": ["Fit calibration", "Kalibrierung anpassen"],
  "2. Вещества и модели": ["2. Substances and models", "2. Substanzen und Modelle"],
  "Единица концентрации": ["Concentration unit", "Konzentrationseinheit"],
  "Скопировать таблицу коэффициентов: её можно вставить в Excel или в «Вставить таблицу» другого проекта": [
    "Copy the coefficient table: it can be pasted into Excel or into “Paste table” of another project",
    "Koeffiziententabelle kopieren: sie lässt sich in Excel oder in „Tabelle einfügen“ eines anderen Projekts einfügen"],
  "Скопировать коэффициенты": ["Copy coefficients", "Koeffizienten kopieren"],
  "Удалить градуировку": ["Delete calibration", "Kalibrierung löschen"],
  "Вещество": ["Substance", "Substanz"],
  "Параметры": ["Parameters", "Parameter"],
  "Обратный пересчёт стандартов: найденная по модели концентрация против заданной (RE, %)": [
    "Back-calculation of the standards: concentration found from the model versus the nominal one (RE, %)",
    "Rückrechnung der Standards: aus dem Modell gefundene gegenüber der nominalen Konzentration (RE, %)"],
  "Стандарты": ["Standards", "Standards"],
  "Градуировка выбранного вещества: стандарты и модель": [
    "Calibration of the selected substance: standards and model", "Kalibrierung der ausgewählten Substanz: Standards und Modell"],
  "3. Пересчёт по пробам: бланк, нормировка на субстрат, баланс масс, поправка каналов": [
    "3. Per-sample recalculation: blank, normalization to substrate, mass balance, channel correction",
    "3. Umrechnung je Probe: Blindwert, Normierung auf das Substrat, Massenbilanz, Kanalkorrektur"],


  // Help and long explanations on the page. A key with tags is a whole paragraph (innerHTML).
  // "How to use" help and explanations below the plot
  "При открытии файла серия инъекций определяется сама и сразу обрабатывается: окна на всех каналах, границы там, где алгоритм уверен. Если серии нет (одна инъекция на файл: стандарт, отдельная проба), приложение само находит заметные пики на каждом канале — раздел «Найти пики в записи» под графиком. Всё остаётся черновиком до вашей проверки.": [
    "When a file is opened, the injection series is detected and processed right away: windows on all channels, limits where the algorithm is confident. If there is no series (one injection per file: a standard, a single sample), the app finds the prominent peaks on each channel by itself — the “Find peaks in the record” section below the chart. Everything stays a draft until you check it.",
    "Beim Öffnen einer Datei wird die Injektionsserie selbst erkannt und sofort ausgewertet: Fenster auf allen Kanälen, Grenzen dort, wo der Algorithmus sicher ist. Gibt es keine Serie (eine Injektion pro Datei: ein Standard, eine einzelne Probe), findet die App die deutlichen Peaks auf jedem Kanal selbst — Abschnitt „Peaks in der Aufzeichnung suchen“ unter dem Diagramm. Alles bleibt ein Entwurf, bis Sie es prüfen."],
  "Посмотрите на окна. Если они стоят не там, поправьте значения в «Разметить серию инъекций» под графиком или нажмите «⌖ Указать на графике» и щёлкните по первому пику. Если серия не определилась (например, мало инъекций или большой разброс времени между ними) или шаг найден неверно, введите в «Шаг» примерный шаг между инъекциями в секундах (120 для 2 мин, 150 для 2,5 мин), нажмите «⌖ Первый и последний пик» и щёлкните по первому, затем по последнему пику серии: число позиций и точный шаг посчитаются сами. Если вещество какого-то канала выходит в другом месте шага серии (окна стоят рядом с его пиком, а не на нём), сдвиньте окна этого канала: «⌖ Сдвиг канала» и щелчок по его пику в первой позиции. Затем «Обработать автоматически» — непроверенные окна заменятся.": [
    "Look at the windows. If they are in the wrong place, correct the values in “Set up injection series” below the chart, or press “⌖ Point on chart” and click the first peak. If no series was detected (for example, too few injections or a large scatter of the time between them) or the interval was found wrongly, enter the approximate interval between injections in seconds in “Interval” (120 for 2 min, 150 for 2.5 min), press “⌖ First and last peak” and click the first, then the last peak of the series: the number of positions and the exact interval are calculated automatically. If the substance of some channel elutes at a different point of the series interval (the windows sit next to its peak, not on it), shift the windows of that channel: “⌖ Channel shift” and a click on its peak in the first position. Then “Process automatically” — unchecked windows will be replaced.",
    "Sehen Sie sich die Fenster an. Stehen sie falsch, korrigieren Sie die Werte unter „Injektionsserie festlegen“ unter dem Diagramm oder drücken Sie „⌖ Im Diagramm zeigen“ und klicken auf den ersten Peak. Wurde keine Serie erkannt (zum Beispiel zu wenige Injektionen oder große Streuung der Zeit zwischen ihnen) oder der Abstand falsch bestimmt, geben Sie unter „Abstand“ den ungefähren Abstand zwischen den Injektionen in Sekunden ein (120 für 2 min, 150 für 2,5 min), drücken Sie „⌖ Erster und letzter Peak“ und klicken Sie auf den ersten, dann auf den letzten Peak der Serie: Anzahl der Positionen und genauer Abstand werden automatisch berechnet. Eluiert die Substanz eines Kanals an einer anderen Stelle des Serienabstands (die Fenster stehen neben ihrem Peak statt darauf), verschieben Sie die Fenster dieses Kanals: „⌖ Kanalversatz“ und ein Klick auf ihren Peak in der ersten Position. Danach „Automatisch auswerten“ — ungeprüfte Fenster werden ersetzt."],
  "Под графиком в строке «Требуют внимания по каналам» нажмите канал: откроются его окна, где граница или время выхода сомнительны. Поправьте границу мышью (режим «✎ Разметить пик») и отметьте «Проверено» (клавиша <kbd>C</kbd>). Если рядом с пиком второй максимум (горб на склоне или сразу за границей), фильтр «Второй максимум» соберёт такие окна канала, а кнопки «Считать вместе» и «Считать раздельно» применят одно решение ко всем сразу.": [
    "Below the chart, in the row “Need attention, by channel”, press a channel: its windows with a doubtful limit or retention time open. Correct the limit with the mouse (“✎ Mark peak” mode) and mark it “Checked” (key <kbd>C</kbd>). If there is a second maximum next to the peak (a shoulder on the slope or right beyond the limit), the “Second maximum” filter collects such windows of the channel, and the “Integrate together” and “Integrate separately” buttons apply one decision to all of them at once.",
    "Unter dem Diagramm in der Zeile „Zu prüfen, nach Kanal“ einen Kanal anklicken: es öffnen sich seine Fenster mit zweifelhafter Grenze oder Retentionszeit. Die Grenze mit der Maus korrigieren (Modus „✎ Peak markieren“) und als „Geprüft“ markieren (Taste <kbd>C</kbd>). Liegt neben dem Peak ein zweites Maximum (eine Schulter an der Flanke oder direkt hinter der Grenze), sammelt der Filter „Zweites Maximum“ solche Fenster des Kanals, und die Schaltflächen „Zusammen integrieren“ und „Getrennt integrieren“ wenden eine Entscheidung auf alle zugleich an."],
  "Дополнительно: «Кинетика проб…» справа от каналов открывает отдельное окно. Пробы предложены по имени файла, если в нём есть коды проб вида «S-1» (иначе вся серия — одна проба); их можно поправить. График показывает площадь выбранного канала по времени от начала пробы, таблица — k, t½, R² и среднее по репликам; щелчок по точке исключает её из подгонки. Если известно точное время реакции или разбавление, задайте их в «Время реакции и разбавление по позициям» — можно вставить столбец из Excel.": [
    "Optional: “Sample kinetics…” to the right of the channels opens a separate window. Samples are suggested from the file name if it contains sample codes like “S-1” (otherwise the whole series is one sample); they can be corrected. The chart shows the area of the selected channel versus time from the start of the sample, the table shows k, t½, R² and the mean over replicates; clicking a point excludes it from the fit. If the exact reaction time or dilution is known, enter them in “Reaction time and dilution by position” — a column can be pasted from Excel.",
    "Zusätzlich: „Kinetik der Proben…“ rechts neben den Kanälen öffnet ein eigenes Fenster. Proben werden aus dem Dateinamen vorgeschlagen, wenn er Probencodes wie „S-1“ enthält (sonst ist die ganze Serie eine Probe); sie lassen sich korrigieren. Das Diagramm zeigt die Fläche des ausgewählten Kanals über der Zeit ab Probenbeginn, die Tabelle k, t½, R² und den Mittelwert über die Replikate; ein Klick auf einen Punkt schließt ihn aus der Anpassung aus. Sind die genaue Reaktionszeit oder Verdünnung bekannt, tragen Sie sie unter „Reaktionszeit und Verdünnung je Position“ ein — eine Spalte aus Excel lässt sich einfügen."],
  "Дополнительно: «Градуировка…» переводит площади в концентрации. Вставьте таблицу из Excel (стандарты «концентрация — площади» или готовые коэффициенты), откройте файл .xlsx или подберите по CDF серии стандартов. Флажок «в концентрациях» рядом переключает подписи, обзор окон и кинетику; в CSV появляются столбцы концентрации. Для проб с нулевой точкой есть пересчёт по схеме: бланк, нормировка на субстрат, баланс масс, поправка на вклад другого канала.": [
    "Optional: “Calibration…” converts areas to concentrations. Paste a table from Excel (standards “concentration — areas” or ready-made coefficients), open an .xlsx file or fit from a CDF series of standards. The “in concentrations” checkbox next to it switches the labels, the window review and the kinetics; concentration columns appear in the CSV. For samples with a zero point there is a recalculation scheme: blank, normalization to substrate, mass balance, correction for the contribution of another channel.",
    "Zusätzlich: „Kalibrierung…“ rechnet Flächen in Konzentrationen um. Fügen Sie eine Tabelle aus Excel ein (Standards „Konzentration — Flächen“ oder fertige Koeffizienten), öffnen Sie eine .xlsx-Datei oder passen Sie die Kalibrierung an eine CDF-Serie von Standards an. Das Kästchen „in Konzentrationen“ daneben schaltet Beschriftungen, Fensterübersicht und Kinetik um; im CSV erscheinen Konzentrationsspalten. Für Proben mit Nullpunkt gibt es eine Umrechnung nach Schema: Blindwert, Normierung auf das Substrat, Massenbilanz, Korrektur des Beitrags eines anderen Kanals."],
  "Разметка сама сохраняется черновиком в этом браузере на этом компьютере: при следующем открытии того же CDF приложение предложит её восстановить. «Скачать разметку» — файл JSON для переноса на другой компьютер и архива. «Экспорт CSV» — таблица площадей для Excel, «Экспорт кинетики CSV» — параметры по пробам.": [
    "The annotation is saved automatically as a draft in this browser on this computer: the next time the same CDF is opened, the app offers to restore it. “Download annotation” gives a JSON file for moving to another computer and for archiving. “Export CSV” is a table of areas for Excel, “Export kinetics CSV” gives the parameters per sample.",
    "Die Annotation wird automatisch als Entwurf in diesem Browser auf diesem Computer gespeichert: beim nächsten Öffnen derselben CDF bietet die App an, sie wiederherzustellen. „Annotation herunterladen“ liefert eine JSON-Datei zum Übertragen auf einen anderen Computer und zum Archivieren. „CSV exportieren“ ist eine Flächentabelle für Excel, „Kinetik als CSV exportieren“ liefert die Parameter je Probe."],
  "Площадь по умолчанию считается от горизонтальной базы на уровне фона, как в LabSolutions; способ меняется списком «База площади» над карточками окон (подробнее — «Как считается площадь»). Где край окна не на фоне и базы дают заметно разные площади, фильтр «База спорная» соберёт такие окна с подсказкой, какая база вероятнее; базу можно сменить у одного окна (список «База окна» в карточке; там же третья база — «срез по хвосту соседа» для маленького пика на хвосте большого) или у всех таких окон канала. На графике у каждого окна закрашено то, что идёт в площадь: зелёным — прибавляется, синим — вычитается (сигнал ниже базы); пунктир — база. Флажок «Показывать площади окон» под графиком.": [
    "By default the area is calculated from a horizontal baseline at the background level, as in LabSolutions; the method is changed with the “Area baseline” list above the window cards (details under “How the area is calculated”). Where the window edge is not on the background and the baselines give noticeably different areas, the “Disputed baseline” filter collects such windows with a hint which baseline is more likely; the baseline can be changed for one window (the “Window baseline” list in the card; there is also the third baseline, “skim along neighbor’s tail”, for a small peak on the tail of a large one) or for all such windows of the channel. On the chart, what goes into the area is shaded for each window: green is added, blue is subtracted (signal below the baseline); the dashed line is the baseline. The “Show window areas” checkbox is below the chart.",
    "Standardmäßig wird die Fläche von einer waagerechten Basislinie auf Untergrundniveau berechnet, wie in LabSolutions; die Methode wird mit der Liste „Basislinie der Fläche“ über den Fensterkarten geändert (Einzelheiten unter „Wie die Fläche berechnet wird“). Wo der Fensterrand nicht auf dem Untergrund liegt und die Basislinien deutlich verschiedene Flächen ergeben, sammelt der Filter „Strittige Basislinie“ solche Fenster mit einem Hinweis, welche Basislinie wahrscheinlicher ist; die Basislinie lässt sich für ein Fenster ändern (Liste „Basislinie des Fensters“ in der Karte; dort auch die dritte Basislinie, „Abtrennung am Tailing des Nachbarn“, für einen kleinen Peak auf dem Tailing eines großen) oder für alle solchen Fenster des Kanals. Im Diagramm ist bei jedem Fenster eingefärbt, was in die Fläche eingeht: grün wird addiert, blau abgezogen (Signal unter der Basislinie); gestrichelt ist die Basislinie. Das Kästchen „Fensterflächen anzeigen“ befindet sich unter dem Diagramm."],
  "Масштаб: колесо мыши или щипок на тачпаде, рамка в режиме «⬚ Масштаб рамкой», «Вся серия» — вернуть. Канал — кнопки m/z справа от названия серии.": [
    "Zoom: mouse wheel or trackpad pinch, a box in “⬚ Box zoom” mode, “Whole series” to go back. Channel: the m/z buttons to the right of the series name.",
    "Zoom: Mausrad oder Zusammenziehen auf dem Trackpad, ein Rahmen im Modus „⬚ Rahmenzoom“, „Ganze Serie“ zum Zurücksetzen. Kanal: die m/z-Schaltflächen rechts neben dem Seriennamen."],
  "Как устроены алгоритмы, чем они проверены и чего приложение не умеет — в документе «Методы и ограничения», который прилагается к приложению (в репозитории — docs/METHODS.md).": [
    "How the algorithms work, how they were tested and what the app cannot do is described in the “Methods and limitations” document that comes with the app (docs/METHODS.md in the repository).",
    "Wie die Algorithmen funktionieren, wie sie geprüft wurden und was die App nicht kann, steht im Dokument „Methoden und Grenzen“, das der App beiliegt (docs/METHODS.md im Repository, auf Englisch)."],
  "Наложение — только для вида: площади и разметка не меняются, под курсором — исходные значения. Множитель помогает сравнить пики разной высоты: приблизьте нужный пик и нажмите «по высоте» — вершины в показанном интервале совпадут. «Совместить нижний уровень» сдвигает каждую линию так, что её минимум в показанном интервале совпадает с минимумом основного канала, — тогда множитель увеличивает пик, а не фон под ним. Для другого файла можно задать сдвиг по времени; «по серии» совмещает первые позиции серий инъекций этих двух каналов.": [
    "The overlay is for viewing only: areas and annotation do not change, and the original values are shown under the cursor. The multiplier helps to compare peaks of different height: zoom in on the peak and press “by height” — the apexes in the shown interval will coincide. “Align the lower level” shifts each trace so that its minimum in the shown interval coincides with the minimum of the main channel — then the multiplier enlarges the peak and not the background under it. For another file, a time shift can be set; “by series” aligns the first positions of the injection series of the two channels.",
    "Die Überlagerung dient nur der Ansicht: Flächen und Annotation ändern sich nicht, unter dem Cursor stehen die Originalwerte. Der Faktor hilft, Peaks unterschiedlicher Höhe zu vergleichen: den gewünschten Peak vergrößern und „nach Höhe“ drücken — die Scheitel im gezeigten Intervall fallen zusammen. „Untere Niveaus angleichen“ verschiebt jede Linie so, dass ihr Minimum im gezeigten Intervall mit dem Minimum des Hauptkanals übereinstimmt — dann vergrößert der Faktor den Peak und nicht den Untergrund darunter. Für eine andere Datei lässt sich ein Zeitversatz festlegen; „nach Serie“ richtet die ersten Positionen der Injektionsserien beider Kanäle aneinander aus."],
  // Peak card, series, peak search, processing
  "Площадь — сумма трапеций между сигналом и базой по времени в секундах, по исходным отсчётам. Синий участок ниже базы вычитается. RT — время максимальной высоты над базой; при равной высоте берётся первый отсчёт, при отсутствии положительной высоты RT пуст.": [
    "The area is the sum of trapezoids between the signal and the baseline over time in seconds, on the original data points. A blue part below the baseline is subtracted. RT is the time of maximum height above the baseline; with equal heights the first point is taken, and without a positive height RT is empty.",
    "Die Fläche ist die Summe der Trapeze zwischen Signal und Basislinie über der Zeit in Sekunden, auf den Originalmesspunkten. Ein blauer Teil unter der Basislinie wird abgezogen. RT ist die Zeit der maximalen Höhe über der Basislinie; bei gleicher Höhe zählt der erste Messpunkt, ohne positive Höhe bleibt RT leer."],
  "База выбирается в списке «База площади» над карточками окон, сразу для всех окон; у отдельного окна — списком «База окна» в карточке «Выбранный пик». По умолчанию — «уровень фона»: горизонтальная линия на среднем уровне фона около окна и вертикальные границы, как при ручной обработке в LabSolutions. Уровень — минимум сглаженного по 5 сканам сигнала в пределах ±30 с от границ плюс поправка на шум, иначе база ложилась бы по нижнему краю шума и завышала слабые пики. На синтетических пиках с известной площадью этот способ почти не смещён и для слабых пиков точнее прямой. Уровень отдельного окна можно задать вручную в карточке «Выбранный пик». Второй способ — «прямая через границы»: прямая между исходными отсчётами на двух границах; он точен для чистого пика, но площадь зависит от шума в этих двух точках и обычно меньше, чем в LabSolutions. Третий способ, только для отдельного окна, — «срез по хвосту соседа»: база — экспонента, которая проходит через сигнал на границах окна (среднее по 5 сканам) и спадает к уровню фона, границы вертикальные. Это стандартный экспоненциальный срез (exponential skim) программ обработки хроматограмм для маленького пика на хвосте или склоне большого: уровень фона в таком окне захватывает хвост соседа и завышает площадь, прямая через границы срезает часть самого пика. Если сигнал на границе не выше уровня фона, база совпадает с уровнем фона. Асимптота — уровень фона окна (его можно задать вручную, если хвост спадает к другому уровню). Общий выбор «База площади» окна со срезом не меняет.": [
    "The baseline is chosen in the “Area baseline” list above the window cards, for all windows at once; for a single window, with the “Window baseline” list in the “Selected peak” card. The default is “background level”: a horizontal line at the mean background level around the window and vertical limits, as in manual processing in LabSolutions. The level is the minimum of the signal smoothed over 5 scans within ±30 s of the limits plus a noise correction; otherwise the baseline would follow the lower edge of the noise and overestimate weak peaks. On synthetic peaks with known area this method is almost unbiased and, for weak peaks, more accurate than the straight line. The level of a single window can be set manually in the “Selected peak” card. The second method is the “straight line through limits”: a straight line between the original data points at the two limits; it is accurate for a clean peak, but the area depends on the noise at these two points and is usually smaller than in LabSolutions. The third method, for a single window only, is “skim along neighbor’s tail”: the baseline is an exponential that passes through the signal at the window limits (mean over 5 scans) and decays to the background level, with vertical limits. This is the standard exponential skim of chromatography data systems for a small peak on the tail or slope of a large one: the background level in such a window takes in the neighbor’s tail and overestimates the area, while the straight line through the limits cuts off part of the peak itself. If the signal at the limit is not above the background level, the baseline coincides with the background level. The asymptote is the background level of the window (it can be set manually if the tail decays to another level). The common “Area baseline” choice does not change a window with a skim.",
    "Die Basislinie wird in der Liste „Basislinie der Fläche“ über den Fensterkarten gewählt, für alle Fenster zugleich; für ein einzelnes Fenster mit der Liste „Basislinie des Fensters“ in der Karte „Ausgewählter Peak“. Standard ist „Untergrundniveau“: eine waagerechte Linie auf dem mittleren Untergrundniveau um das Fenster und senkrechte Grenzen, wie bei der manuellen Auswertung in LabSolutions. Das Niveau ist das Minimum des über 5 Scans geglätteten Signals innerhalb von ±30 s um die Grenzen plus eine Rauschkorrektur; sonst läge die Basislinie am unteren Rand des Rauschens, und schwache Peaks würden überschätzt. An synthetischen Peaks mit bekannter Fläche ist diese Methode nahezu unverzerrt und für schwache Peaks genauer als die Gerade. Das Niveau eines einzelnen Fensters lässt sich in der Karte „Ausgewählter Peak“ von Hand festlegen. Die zweite Methode ist die „Gerade durch die Grenzen“: eine Gerade zwischen den Originalmesspunkten an beiden Grenzen; sie ist für einen sauberen Peak genau, aber die Fläche hängt vom Rauschen in diesen zwei Punkten ab und ist meist kleiner als in LabSolutions. Die dritte Methode, nur für ein einzelnes Fenster, ist die „Abtrennung am Tailing des Nachbarn“: die Basislinie ist eine Exponentialfunktion, die durch das Signal an den Fenstergrenzen (Mittel über 5 Scans) geht und zum Untergrundniveau abfällt, die Grenzen sind senkrecht. Das ist die übliche exponentielle Abtrennung (exponential skim) der Chromatographie-Software für einen kleinen Peak auf dem Tailing oder der Flanke eines großen: das Untergrundniveau nimmt in einem solchen Fenster das Tailing des Nachbarn mit und überschätzt die Fläche, die Gerade durch die Grenzen schneidet einen Teil des Peaks selbst ab. Liegt das Signal an der Grenze nicht über dem Untergrundniveau, fällt die Basislinie mit dem Untergrundniveau zusammen. Die Asymptote ist das Untergrundniveau des Fensters (es lässt sich von Hand festlegen, wenn das Tailing zu einem anderen Niveau abfällt). Die gemeinsame Wahl „Basislinie der Fläche“ ändert ein Fenster mit Abtrennung nicht."],
  "«База спорная» — окна, где площади с уровнем фона и с прямой через границы различаются больше чем на 20 % (и больше, чем может дать шум на ширине окна). Так бывает, когда край окна не на фоне. Карточка показывает площадь со всеми тремя базами. Подсказка смотрит, что делает сигнал за более высокой границей: опускается к фону — окно обрезает край пика (вероятнее уровень фона, а лучше раздвинуть границу); поднимается к соседнему пику и спадает — граница в долине: у симметричного соседа вероятнее уровень фона (разделение перпендикуляром), у соседа с длинным хвостом в сторону окна (спад на половине высоты шире подъёма больше чем в 1,25 раза) пик сидит на его хвосте — вероятнее срез по хвосту (и когда пик окна выше соседа: на синтетике срез точнее и тогда); не возвращается к фону — при почти линейном подъёме это дрейф (вероятнее прямая), при выпуклом, как у экспоненты, — склон большого соседа (вероятнее срез). Если площадь с уровнем фона, с подсказанной базой или с прямой через границы (кроме подсказки «срез») не больше нуля, край окна, похоже, лежит на склоне другого пика, и подсказки нет. На синтетических пиках с известной площадью (проверка base_dispute.js, 11 сценариев) подсказка указывает лучшую из трёх баз в 95–100 % случаев каждой простой ситуации (дрейф, обрезанный край, долина между сравнимыми пиками, склон соседа), у маленького пика (5–20 % высоты) на хвосте соседа — в 92 %, в широком наборе пиков на хвостах и склонах — в 74 %, у пика выше соседа с хвостом — в 58 %, а при обрезанном окне на дрейфе — лишь в 53 %. Поэтому это подсказка, а не решение: база сама не меняется, а окно из-за неё не попадает в «Требуют внимания». Точной площади у пика на хвосте нет ни у одного способа: срез в той же проверке занижал площадь маленького пика на хвосте в среднем на 11 % (у 5 % окон — больше чем на 30 %), уровень фона завышал её почти вдвое, прямая — занижала на 70 %; надёжнее улучшить разделение пиков. Для пробы со схемой пересчёта карточка показывает и концентрацию при другой базе, в том числе когда спорна база окна первой позиции (бланк и опорная точка схемы).": [
    "“Disputed baseline” marks windows where the areas with the background level and with the straight line through the limits differ by more than 20 % (and by more than the noise over the window width can give). This happens when the window edge is not on the background. The card shows the area with all three baselines. The hint looks at what the signal does beyond the higher limit: if it falls to the background, the window cuts off the edge of the peak (the background level is more likely, and widening the limit is better); if it rises to a neighboring peak and falls, the limit is in a valley: with a symmetric neighbor the background level is more likely (perpendicular drop), with a neighbor that has a long tail toward the window (the fall at half height is more than 1.25 times wider than the rise) the peak sits on its tail and the skim along the tail is more likely (also when the window peak is higher than the neighbor: on synthetic data the skim is more accurate then too); if it does not return to the background, a nearly linear rise is drift (the straight line is more likely), and a convex one, like an exponential, is the slope of a large neighbor (the skim is more likely). If the area with the background level, with the hinted baseline or with the straight line through the limits (except for the “skim” hint) is not above zero, the window edge apparently lies on the slope of another peak, and there is no hint. On synthetic peaks with known area (check base_dispute.js, 11 scenarios) the hint points to the best of the three baselines in 95–100 % of cases in each simple situation (drift, cut-off edge, valley between comparable peaks, slope of a neighbor), for a small peak (5–20 % of the height) on a neighbor’s tail in 92 %, in a broad set of peaks on tails and slopes in 74 %, for a peak higher than a tailing neighbor in 58 %, and for a cut-off window on drift in only 53 %. Therefore it is a hint, not a decision: the baseline does not change by itself, and the window does not go to “Need attention” because of it. No method gives the exact area of a peak on a tail: in the same test the skim underestimated the area of a small peak on a tail by 11 % on average (by more than 30 % in 5 % of windows), the background level overestimated it almost twofold, and the straight line underestimated it by 70 %; improving the peak separation is more reliable. For a sample with a recalculation scheme the card also shows the concentration with the other baseline, including when the baseline of the first-position window (the blank and reference point of the scheme) is disputed.",
    "„Strittige Basislinie“ kennzeichnet Fenster, in denen sich die Flächen mit Untergrundniveau und mit Gerade durch die Grenzen um mehr als 20 % unterscheiden (und um mehr, als das Rauschen über die Fensterbreite ergeben kann). Das kommt vor, wenn der Fensterrand nicht auf dem Untergrund liegt. Die Karte zeigt die Fläche mit allen drei Basislinien. Der Hinweis prüft, was das Signal hinter der höheren Grenze tut: fällt es zum Untergrund ab, schneidet das Fenster den Rand des Peaks ab (Untergrundniveau ist wahrscheinlicher, besser noch die Grenze erweitern); steigt es zu einem Nachbarpeak an und fällt wieder, liegt die Grenze im Tal: bei einem symmetrischen Nachbarn ist das Untergrundniveau wahrscheinlicher (Lotfällung), bei einem Nachbarn mit langem Tailing zum Fenster hin (der Abfall in halber Höhe ist mehr als 1,25-mal breiter als der Anstieg) sitzt der Peak auf dessen Tailing, und die Abtrennung am Tailing ist wahrscheinlicher (auch wenn der Fensterpeak höher ist als der Nachbar: an synthetischen Daten ist die Abtrennung auch dann genauer); kehrt es nicht zum Untergrund zurück, ist ein nahezu linearer Anstieg Drift (Gerade wahrscheinlicher) und ein konvexer, wie bei einer Exponentialfunktion, die Flanke eines großen Nachbarn (Abtrennung wahrscheinlicher). Ist die Fläche mit Untergrundniveau, mit der vorgeschlagenen Basislinie oder mit der Geraden durch die Grenzen (außer beim Hinweis „Abtrennung“) nicht größer als null, liegt der Fensterrand offenbar auf der Flanke eines anderen Peaks, und es gibt keinen Hinweis. An synthetischen Peaks mit bekannter Fläche (Prüfung base_dispute.js, 11 Szenarien) zeigt der Hinweis die beste der drei Basislinien in 95–100 % der Fälle jeder einfachen Situation (Drift, abgeschnittener Rand, Tal zwischen vergleichbaren Peaks, Flanke eines Nachbarn), bei einem kleinen Peak (5–20 % der Höhe) auf dem Tailing eines Nachbarn in 92 %, in einer breiten Auswahl von Peaks auf Tailings und Flanken in 74 %, bei einem Peak, der höher ist als ein Nachbar mit Tailing, in 58 % und bei einem abgeschnittenen Fenster auf Drift nur in 53 %. Daher ist es ein Hinweis, keine Entscheidung: die Basislinie ändert sich nicht von selbst, und das Fenster kommt deswegen nicht zu „Zu prüfen“. Keine Methode liefert die genaue Fläche eines Peaks auf einem Tailing: in derselben Prüfung unterschätzte die Abtrennung die Fläche eines kleinen Peaks auf einem Tailing im Mittel um 11 % (bei 5 % der Fenster um mehr als 30 %), das Untergrundniveau überschätzte sie fast um das Doppelte, die Gerade unterschätzte sie um 70 %; zuverlässiger ist eine bessere Trennung der Peaks. Für eine Probe mit Umrechnungsschema zeigt die Karte auch die Konzentration mit der anderen Basislinie, auch wenn die Basislinie des Fensters der ersten Position (Blindwert und Bezugspunkt des Schemas) strittig ist."],
  "«Предложить границы» оценивает наклонный фон по медианам крайних 15 % окна (минимум по три скана), а шум — по соседним отсчётам на краях окна. Сигнал слегка сглаживается, и от вершины поиск идёт в обе стороны, пока сглаженный сигнал не опустится до уровня шума (у крупного пика — до 0,1 % высоты, если это выше шума). Затем граница отходит ещё на несколько сканов наружу. Если раньше начинается подъём соседнего пика, граница ставится в долине. Эвристика требует ручной проверки, особенно при наложении пиков или длинном хвосте. Если окно осталось без уточнённых границ (широким), площадь с уровнем фона может захватить соседний сигнал — такие окна попадают в «Требуют внимания».": [
    "“Suggest limits” estimates a sloping background from the medians of the outer 15 % of the window (at least three scans each) and the noise from adjacent data points at the window edges. The signal is smoothed slightly, and the search goes from the apex in both directions until the smoothed signal falls to the noise level (for a large peak, to 0.1 % of the height if that is above the noise). Then the limit moves a few more scans outward. If the rise of a neighboring peak begins earlier, the limit is set in the valley. The heuristic needs a manual check, especially with overlapping peaks or a long tail. If a window is left without refined limits (wide), the area with the background level can take in neighboring signal — such windows go to “Need attention”.",
    "„Grenzen vorschlagen“ schätzt einen schrägen Untergrund aus den Medianen der äußeren 15 % des Fensters (mindestens je drei Scans) und das Rauschen aus benachbarten Messpunkten an den Fensterrändern. Das Signal wird leicht geglättet, und die Suche geht vom Scheitel in beide Richtungen, bis das geglättete Signal auf Rauschniveau fällt (bei einem großen Peak auf 0,1 % der Höhe, wenn das über dem Rauschen liegt). Dann rückt die Grenze noch einige Scans nach außen. Beginnt der Anstieg eines Nachbarpeaks früher, wird die Grenze ins Tal gesetzt. Die Heuristik erfordert eine manuelle Prüfung, besonders bei überlappenden Peaks oder langem Tailing. Bleibt ein Fenster ohne verfeinerte Grenzen (breit), kann die Fläche mit Untergrundniveau benachbartes Signal mitnehmen — solche Fenster kommen zu „Zu prüfen“."],
  "«Обработать автоматически» делает два прохода на каждом канале. Первый — предложение границ в каждом окне и принятие уверенных. Второй исходит из того, что пик канала выходит вместе с инъекцией: ожидаемое время — вершина опорного канала в окне плюс обычная задержка этого канала по принятым окнам (сигнал в середине между инъекциями не считается). В непринятых окнах границы ищутся у ожидаемого времени. Если там пик слабый, обрезан или его нет, ставятся узкие границы по образцу серии — обычная для канала ширина вокруг ожидаемой вершины, со статусом «Шаблон серии». Так площадь слабого канала не захватывает соседний сигнал всего окна, но эти окна стоит проверить глазами. Если край такого окна всё же попадает на фронт или хвост соседнего пика (сигнал за краем растёт или за долиной поднимается выше своего пика), край переносится в долину перед соседом, а если своего пика у ожидаемого времени нет (бланк) — туда, где сигнал перед подъёмом ещё на фоне. Меньший горб внутри окна и пик с вершиной внутри окна не трогаются — считать ли их вместе, решаете вы (фильтр «Второй максимум»). На синтетике с соседом в 15–30 с ошибка площади таких окон упала с +280 % до −1 % (медиана), площадь бланка — со 170 % обычного пика до нуля; без соседа край не переносится (проверка template_front.js). Пик, слитый с фронтом соседа без долины, и бланк на хвосте соседа так не исправляются — они остаются в «Требуют внимания» или в «Базе спорной».": [
    "“Process automatically” makes two passes on each channel. The first suggests limits in every window and accepts the confident ones. The second assumes that the channel’s peak comes with the injection: the expected time is the apex of the reference channel in the window plus the usual delay of this channel from the accepted windows (signal midway between injections is not counted). In windows that were not accepted, the limits are searched for near the expected time. If the peak there is weak, cut off or absent, narrow limits are set from the series template — the usual width for the channel around the expected apex, with the status “Series template”. This way the area of a weak channel does not take in the neighboring signal of the whole window, but these windows are worth a visual check. If the edge of such a window still falls on the front or tail of a neighboring peak (the signal beyond the edge rises, or rises above its own peak beyond a valley), the edge is moved into the valley before the neighbor, and if there is no own peak at the expected time (a blank), to where the signal is still on the background before the rise. A smaller shoulder inside the window and a peak with its apex inside the window are left alone — whether to integrate them together is your decision (the “Second maximum” filter). On synthetic data with a neighbor 15–30 s away, the area error of such windows fell from +280 % to −1 % (median), and the blank area from 170 % of a normal peak to zero; without a neighbor the edge is not moved (check template_front.js). A peak merged with the front of a neighbor without a valley and a blank on a neighbor’s tail are not corrected this way — they stay in “Need attention” or in “Disputed baseline”.",
    "„Automatisch auswerten“ macht auf jedem Kanal zwei Durchgänge. Der erste schlägt in jedem Fenster Grenzen vor und übernimmt die sicheren. Der zweite geht davon aus, dass der Peak des Kanals mit der Injektion kommt: die erwartete Zeit ist der Scheitel des Referenzkanals im Fenster plus die übliche Verzögerung dieses Kanals aus den übernommenen Fenstern (Signal in der Mitte zwischen Injektionen zählt nicht). In nicht übernommenen Fenstern werden die Grenzen um die erwartete Zeit gesucht. Ist der Peak dort schwach, abgeschnitten oder fehlt er, werden schmale Grenzen nach der Serienvorlage gesetzt — die für den Kanal übliche Breite um den erwarteten Scheitel, mit dem Status „Serienvorlage“. So nimmt die Fläche eines schwachen Kanals nicht das benachbarte Signal des ganzen Fensters mit, aber diese Fenster sollte man sich ansehen. Fällt der Rand eines solchen Fensters dennoch auf die Front oder das Tailing eines Nachbarpeaks (das Signal hinter dem Rand steigt oder steigt hinter einem Tal über den eigenen Peak), wird der Rand ins Tal vor dem Nachbarn verschoben, und gibt es zur erwarteten Zeit keinen eigenen Peak (Blindwert), dorthin, wo das Signal vor dem Anstieg noch auf dem Untergrund liegt. Eine kleinere Schulter im Fenster und ein Peak mit Scheitel im Fenster bleiben unberührt — ob sie zusammen integriert werden, entscheiden Sie (Filter „Zweites Maximum“). An synthetischen Daten mit einem Nachbarn in 15–30 s Abstand fiel der Flächenfehler solcher Fenster von +280 % auf −1 % (Median), die Fläche des Blindwerts von 170 % eines normalen Peaks auf null; ohne Nachbarn wird der Rand nicht verschoben (Prüfung template_front.js). Ein Peak, der ohne Tal mit der Front eines Nachbarn verschmilzt, und ein Blindwert auf dem Tailing eines Nachbarn werden so nicht korrigiert — sie bleiben bei „Zu prüfen“ oder „Strittige Basislinie“."],
  "Для файла с одной инъекцией (стандарт, отдельная проба) или когда нужна не серия, а все заметные пики записи. На каждом канале ищутся пики выше порога «сигнал/шум», и для них ставятся окна-черновики с границами. Лишние окна удалите, недостающие разметьте вручную. Имена файлов и вещества не используются.": [
    "For a file with one injection (a standard, a single sample), or when you need not a series but all prominent peaks of the record. On each channel, peaks above the “signal/noise” threshold are searched for, and draft windows with limits are set for them. Delete unneeded windows and mark missing ones manually. File names and substance names are not used.",
    "Für eine Datei mit einer Injektion (ein Standard, eine einzelne Probe) oder wenn statt einer Serie alle deutlichen Peaks der Aufzeichnung gebraucht werden. Auf jedem Kanal werden Peaks über der Schwelle „Signal/Rauschen“ gesucht und für sie Entwurfsfenster mit Grenzen gesetzt. Überflüssige Fenster löschen, fehlende von Hand markieren. Datei- und Substanznamen werden nicht verwendet."],
  // "Kinetics" and "File summary" windows
  "Дополнительный инструмент. Площади берутся из разметки основного окна и здесь не меняются. Кинетика подходит не для всех данных: если ход не похож ни на экспоненту, ни на прямую, смотрите график с моделью «без модели».": [
    "An additional tool. The areas come from the annotation of the main window and are not changed here. Kinetics does not suit all data: if the course looks neither exponential nor linear, view the chart with the “no model” option.",
    "Ein Zusatzwerkzeug. Die Flächen stammen aus der Annotation des Hauptfensters und werden hier nicht geändert. Die Kinetik passt nicht zu allen Daten: verläuft die Kurve weder exponentiell noch linear, das Diagramm mit „ohne Modell“ ansehen."],
  "Пустое поле — время по расписанию серии (показано серым) и без разбавления. Время — от начала пробы, «2:30» (мин:с) или «2,5» (мин). Разбавление — множитель площади, например 1,111 или 10/9. Столбец из Excel можно вставить в ячейку: значения лягут на эту и следующие позиции; при вставке во «Время реакции» второй столбец — разбавление.": [
    "An empty field means the scheduled series time (shown in gray) and no dilution. Time is counted from the start of the sample, “2:30” (min:s) or “2.5” (min). Dilution is an area multiplier, for example 1.111 or 10/9. A column from Excel can be pasted into a cell: the values fill this and the following positions; when pasting into “Reaction time”, the second column is the dilution.",
    "Ein leeres Feld bedeutet die Zeit nach dem Serienplan (grau angezeigt) und keine Verdünnung. Die Zeit zählt ab Probenbeginn, „2:30“ (min:s) oder „2,5“ (min). Die Verdünnung ist ein Flächenfaktor, zum Beispiel 1,111 oder 10/9. Eine Spalte aus Excel lässt sich in eine Zelle einfügen: die Werte füllen diese und die folgenden Positionen; beim Einfügen in „Reaktionszeit“ ist die zweite Spalte die Verdünnung."],
  "Экспонента к плато: y = A∞ + (A₀ − A∞)·e<sup>−k·t</sup>, t½ = ln 2 / k — убыль вещества или накопление продукта. Прямая: y = b₀ + v·t — начальная скорость или участок без изгиба. После «±» — стандартная ошибка подгонки; под графиком — остатки (площадь − модель): если они идут дугой, а не разбросаны вокруг нуля, модель не подходит. Промежуточный продукт (подъём и спад) ни одна модель не описывает — исключите часть точек или выберите «без модели». Щелчок по точке исключает её из подгонки или возвращает, двойной щелчок открывает окно. Окна со статусом «Фон» не используются. Строка «Среднее» — среднее ± СО по пробам с флажком (снимите флажок, если проба — не реплика) и проверка, согласуется ли разброс с погрешностями подгонки (χ², p ≥ 0,05). Подгонка не меняет площади.": [
    "Exponential to plateau: y = A∞ + (A₀ − A∞)·e<sup>−k·t</sup>, t½ = ln 2 / k — decay of a substance or accumulation of a product. Straight line: y = b₀ + v·t — initial rate or a section without curvature. After “±” comes the standard error of the fit; below the chart are the residuals (area − model): if they form an arc instead of scattering around zero, the model does not fit. No model describes an intermediate product (rise and fall) — exclude some points or choose “no model”. Clicking a point excludes it from the fit or brings it back; a double click opens the window. Windows with the status “Background” are not used. The “Mean” row gives the mean ± SD over the samples with a checkmark (clear the checkmark if a sample is not a replicate) and a test of whether the scatter agrees with the fit errors (χ², p ≥ 0.05). Fitting does not change the areas.",
    "Exponentialfunktion mit Plateau: y = A∞ + (A₀ − A∞)·e<sup>−k·t</sup>, t½ = ln 2 / k — Abbau einer Substanz oder Bildung eines Produkts. Gerade: y = b₀ + v·t — Anfangsgeschwindigkeit oder ein Abschnitt ohne Krümmung. Nach „±“ steht der Standardfehler der Anpassung; unter dem Diagramm stehen die Residuen (Fläche − Modell): verlaufen sie bogenförmig, statt um null zu streuen, passt das Modell nicht. Ein Zwischenprodukt (Anstieg und Abfall) beschreibt kein Modell — einige Punkte ausschließen oder „ohne Modell“ wählen. Ein Klick auf einen Punkt schließt ihn aus der Anpassung aus oder nimmt ihn wieder auf, ein Doppelklick öffnet das Fenster. Fenster mit dem Status „Untergrund“ werden nicht verwendet. Die Zeile „Mittelwert“ zeigt Mittelwert ± SD über die markierten Proben (Häkchen entfernen, wenn eine Probe kein Replikat ist) und prüft, ob die Streuung zu den Anpassungsfehlern passt (χ², p ≥ 0,05). Die Anpassung ändert die Flächen nicht."],
  "Файлы без серии инъекций (одна инъекция на файл: стандарты, отдельные пробы). Пик одного вещества в разных файлах выходит почти в одно время, поэтому окна каждого канала собраны в столбцы по времени выхода: в столбце — пики, чьи вершины отстоят от медианы столбца не больше допуска, из каждого файла не больше одного. Площади — из разметки основного окна, с той же базой, что в «Экспорт CSV»; окна, отмеченные как фон, не входят. Серым — непроверенные черновики. Щелчок по числу открывает это окно в основном окне. Имена файлов и веществ не разбираются.": [
    "Files without an injection series (one injection per file: standards, single samples). The peak of one substance elutes at almost the same time in different files, so the windows of each channel are grouped into columns by retention time: a column holds the peaks whose apexes are within the tolerance of the column median, at most one from each file. Areas come from the annotation of the main window, with the same baseline as in “Export CSV”; windows marked as background are not included. Unchecked drafts are shown in gray. Clicking a number opens that window in the main window. File and substance names are not parsed.",
    "Dateien ohne Injektionsserie (eine Injektion pro Datei: Standards, einzelne Proben). Der Peak einer Substanz eluiert in verschiedenen Dateien fast zur gleichen Zeit, daher sind die Fenster jedes Kanals nach Retentionszeit in Spalten gruppiert: eine Spalte enthält die Peaks, deren Scheitel höchstens um die Toleranz vom Spaltenmedian abweichen, höchstens einen aus jeder Datei. Die Flächen stammen aus der Annotation des Hauptfensters, mit derselben Basislinie wie bei „CSV exportieren“; als Untergrund markierte Fenster zählen nicht. Grau sind ungeprüfte Entwürfe. Ein Klick auf eine Zahl öffnet dieses Fenster im Hauptfenster. Datei- und Substanznamen werden nicht ausgewertet."],
  "Градуировка по таким файлам: скачайте сводку, в Excel добавьте столбец «C, мкМ» (концентрация каждого файла-стандарта), скопируйте таблицу и вставьте её в «Градуировка…» → «Вставить таблицу». Вещества получат имена «m/z 150 · 2,33 мин», m/z подставится сам.": [
    "Calibration from such files: download the summary, add a column “C, µM” in Excel (the concentration of each standard file), copy the table and paste it into “Calibration…” → “Paste table”. The substances get names like “m/z 150 · 2.33 min”, and m/z is filled in automatically.",
    "Kalibrierung aus solchen Dateien: die Übersicht herunterladen, in Excel eine Spalte „C, µM“ hinzufügen (Konzentration jeder Standarddatei), die Tabelle kopieren und unter „Kalibrierung…“ → „Tabelle einfügen“ einfügen. Die Substanzen erhalten Namen wie „m/z 150 · 2,33 min“, m/z wird automatisch eingesetzt."],
  // "Calibration" window (table headers in the examples are those understood by the table parser, concentrations.js)
  "Градуировка переводит площади окон в концентрации. Она действует на каналы m/z всех открытых файлов и сохраняется вместе с разметкой (JSON). Площади и границы окон не меняются; флажок «в концентрациях» рядом с кнопкой «Градуировка…» переключает показ.": [
    "Calibration converts window areas to concentrations. It applies to the m/z channels of all open files and is saved with the annotation (JSON). Window areas and limits do not change; the “in concentrations” checkbox next to the “Calibration…” button switches the display.",
    "Die Kalibrierung rechnet Fensterflächen in Konzentrationen um. Sie gilt für die m/z-Kanäle aller geöffneten Dateien und wird mit der Annotation (JSON) gespeichert. Flächen und Grenzen der Fenster ändern sich nicht; das Kästchen „in Konzentrationen“ neben der Schaltfläche „Kalibrierung…“ schaltet die Anzeige um."],
  "<b>Точки стандартов.</b> Строка заголовков: столбец концентрации («C, мкМ», «Концентрация, мкМ», «Nominal C, µM») и правее — столбец площади для каждого вещества («A (m/z 150)», «Площадь B», «Area»). Повторы — отдельными строками с той же концентрацией. Имя и m/z можно написать и строкой выше.": [
    "<b>Standard points.</b> A header row: a concentration column (“C, µM”, “Conc., µM”, “Nominal C, µM”) and to its right an area column for each substance (“A (m/z 150)”, “Area B”, “Area”). Replicates go in separate rows with the same concentration. The name and m/z can also be written in the row above.",
    "<b>Standardpunkte.</b> Eine Kopfzeile: eine Konzentrationsspalte („C, µM“, „Conc., µM“, „Nominal C, µM“) und rechts davon eine Flächenspalte für jede Substanz („A (m/z 150)“, „Fläche B“, „Area“). Wiederholungen stehen in eigenen Zeilen mit derselben Konzentration. Name und m/z können auch in der Zeile darüber stehen."],
  "<b>Готовые коэффициенты.</b> Строки «Вещество | m/z | p1 | p2 | a | b | k | Относительно» (так их копирует кнопка «Скопировать коэффициенты») или «p1_A | 150000», «p2_A | 0,9», «a_C | …», «k_D | 0,3 | … vs A». Степенная модель: A = p1·C^p2; прямая: A = a·C + b; k — доля отклика другого вещества.": [
    "<b>Ready-made coefficients.</b> Rows “Substance | m/z | p1 | p2 | a | b | k | Of” (the “Copy coefficients” button copies rows like these) or “p1_A | 150000”, “p2_A | 0.9”, “a_C | …”, “k_D | 0.3 | … vs A”. Power model: A = p1·C^p2; straight line: A = a·C + b; k is the response fraction of another substance.",
    "<b>Fertige Koeffizienten.</b> Zeilen „Substance | m/z | p1 | p2 | a | b | k | Of“ (solche Zeilen kopiert die Schaltfläche „Koeffizienten kopieren“) oder „p1_A | 150000“, „p2_A | 0,9“, „a_C | …“, „k_D | 0,3 | … vs A“. Potenzmodell: A = p1·C^p2; Gerade: A = a·C + b; k ist der Anteil am Signal einer anderen Substanz."],
  "На одном листе может быть несколько таких таблиц — по одной на вещество, с названием над заголовком («A | калибровка»). Понимаются столбцы «Include» или «Учитывать» (0 — точка не участвует в подборе) и «Площадь × F» (берётся вместо исходной площади); ln(…), «Back-calculated», «RE, %» пропускаются. Если в таблице есть ln-столбцы, подбирается степенная модель, как в таблице.": [
    "One sheet may contain several such tables — one per substance, with a title above the header (“A | calibration”). The columns “Include” or “Use” (0 — the point is not used in the fit) and “Area × F” (used instead of the original area) are understood; ln(…), “Back-calculated”, “RE, %” are skipped. If the table has ln columns, a power model is fitted, as in the table.",
    "Ein Blatt kann mehrere solche Tabellen enthalten — eine pro Substanz, mit einem Titel über der Kopfzeile („A | Kalibrierung“). Verstanden werden die Spalten „Include“ oder „verwendet“ (0 — der Punkt geht nicht in die Anpassung ein) und „Fläche × F“ (statt der ursprünglichen Fläche verwendet); ln(…), „Back-calculated“, „RE, %“ werden übersprungen. Enthält die Tabelle ln-Spalten, wird wie in der Tabelle ein Potenzmodell angepasst."],
  "Если на листе есть и точки, и коэффициенты, для веществ с точками берутся точки, для остальных — коэффициенты.": [
    "If a sheet has both points and coefficients, points are used for the substances that have points, and coefficients for the others.",
    "Enthält ein Blatt sowohl Punkte als auch Koeffizienten, werden für Substanzen mit Punkten die Punkte verwendet, für die übrigen die Koeffizienten."],
  "Остальное на листе не мешает. Расчётные таблицы кинетики (со столбцом времени реакции) градуировкой не считаются. Если нужная таблица не нашлась, скопируйте в Excel только её ячейки вместе с заголовком и вставьте в поле.": [
    "Everything else on the sheet does not interfere. Calculated kinetics tables (with a reaction time column) are not taken as calibration. If the needed table was not found, copy only its cells together with the header in Excel and paste them into the field.",
    "Alles andere auf dem Blatt stört nicht. Berechnete Kinetiktabellen (mit einer Spalte Reaktionszeit) gelten nicht als Kalibrierung. Wurde die gewünschte Tabelle nicht gefunden, in Excel nur ihre Zellen mit der Kopfzeile kopieren und in das Feld einfügen."],
  "Если m/z в таблице не указан, выберите канал у каждого вещества в списке ниже. Единица концентрации берётся из заголовка (мкМ, нМ, мМ, мг/л…).": [
    "If m/z is not given in the table, choose the channel for each substance in the list below. The concentration unit is taken from the header (µM, nM, mM, mg/L…).",
    "Ist m/z in der Tabelle nicht angegeben, wählen Sie in der Liste unten für jede Substanz den Kanal. Die Konzentrationseinheit wird aus der Kopfzeile übernommen (µM, nM, mM, mg/L…)."],
  "Модели: степенная A = p1·C<sup>p2</sup> (подбор МНК в ln–ln), прямая A = a·C + b (взвешенный МНК, по умолчанию веса 1/C²), доля от другого вещества A = k × отклик родителя — для веществ без стандарта. «Стандарты» — обратный пересчёт точек: медиана и максимум |RE|. Концентрация из площади ниже нуля (после бланка) — 0.": [
    "Models: power A = p1·C<sup>p2</sup> (least-squares fit in ln–ln), straight line A = a·C + b (weighted least squares, weights 1/C² by default), fraction of another substance A = k × parent response — for substances without a standard. “Standards” — back-calculation of the points: median and maximum |RE|. A concentration from an area below zero (after the blank) is 0.",
    "Modelle: Potenzfunktion A = p1·C<sup>p2</sup> (Anpassung nach kleinsten Quadraten in ln–ln), Gerade A = a·C + b (gewichtete kleinste Quadrate, standardmäßig Gewichte 1/C²), Anteil einer anderen Substanz A = k × Signal der Muttersubstanz — für Substanzen ohne Standard. „Standards“ — Rückrechnung der Punkte: Median und Maximum von |RE|. Eine Konzentration aus einer Fläche unter null (nach dem Blindwert) ist 0."],
  "Нужен, когда пробы реакции идут сериями с нулевой точкой (пробы задаются в «Кинетике проб»). Без этих шагов концентрация окна = обратная модель от площади × разбавление позиции.": [
    "Needed when reaction samples come in series with a zero point (samples are defined in “Sample kinetics”). Without these steps the window concentration = inverse model of the area × dilution of the position.",
    "Nötig, wenn Reaktionsproben in Serien mit Nullpunkt vorliegen (Proben werden in „Kinetik der Proben“ festgelegt). Ohne diese Schritte ist die Konzentration des Fensters = Umkehrmodell der Fläche × Verdünnung der Position."],

  // Constant code strings that reach the page as a whole (window statuses and origins:
  // PeakTools.states/origins, overview filters: reviewFilters, plot mode hints: viewer.js). They are translated on
  // the page by the same walk (MutationObserver); the code does not change.
  "Ручная разметка": ["Manual", "Manuell"],
  "Черновик": ["Draft", "Entwurf"],
  "Проверено": ["Checked", "Geprüft"],
  "Ожидаемый фон": ["Expected background", "Erwarteter Untergrund"],
  "Шаблон серии": ["Series template", "Serienvorlage"],
  "Предложение алгоритма": ["Algorithm suggestion", "Vorschlag des Algorithmus"],
  "Вручную": ["Manual", "Manuell"],
  "Копия окна": ["Window copy", "Fensterkopie"],
  "Все": ["All", "Alle"],
  "Требуют внимания": ["Need attention", "Zu prüfen"],
  "Не проверены": ["Unchecked", "Ungeprüft"],
  "Фон": ["Background", "Untergrund"],
  "Второй максимум": ["Second maximum", "Zweites Maximum"],
  "База спорная": ["Disputed baseline", "Strittige Basislinie"],
  // Counter next to a name («Требуют внимания · 5»): the name is translated by the dictionary, the number stays.
  "{name} · {n}": ["{name} · {n}", "{name} · {n}"],
  "Протяните по графику рамку, чтобы приблизить интервал.": [
    "Drag a box on the chart to zoom in on an interval.", "Ziehen Sie im Diagramm einen Rahmen, um ein Intervall zu vergrößern."],
  "Щёлкните по пику первой позиции серии на текущем канале: окна этого канала сдвинутся к нему. Повторное нажатие «⌖ Сдвиг канала» отменяет выбор.": [
    "Click the peak of the first position of the series on the current channel: the windows of this channel will move to it. Pressing “⌖ Channel shift” again cancels the selection.",
    "Klicken Sie auf den Peak der ersten Position der Serie im aktuellen Kanal: die Fenster dieses Kanals werden dorthin verschoben. Erneutes Drücken von „⌖ Kanalversatz“ bricht die Auswahl ab."],
  "Щёлкните по первому пику серии, затем по последнему. Число позиций посчитается по примерному шагу из поля «Шаг», точный шаг — по двум вершинам. Повторное нажатие «⌖ Первый и последний пик» — отмена.": [
    "Click the first peak of the series, then the last one. The number of positions is calculated from the approximate interval in the “Interval” field, the exact interval from the two apexes. Pressing “⌖ First and last peak” again cancels.",
    "Klicken Sie auf den ersten Peak der Serie, dann auf den letzten. Die Anzahl der Positionen ergibt sich aus dem ungefähren Abstand im Feld „Abstand“, der genaue Abstand aus den zwei Scheiteln. Erneutes Drücken von „⌖ Erster und letzter Peak“ bricht ab."],
  "Щёлкните по первому пику серии: время его вершины станет центром первого окна. Повторное нажатие «Указать на графике» — отмена.": [
    "Click the first peak of the series: the time of its apex becomes the center of the first window. Pressing “Point on chart” again cancels.",
    "Klicken Sie auf den ersten Peak der Serie: die Zeit seines Scheitels wird zum Zentrum des ersten Fensters. Erneutes Drücken von „Im Diagramm zeigen“ bricht ab."],
  "Протяните от начала пика до конца. Чтобы уточнить границу, потяните за её линию.": [
    "Drag from the start of the peak to its end. To adjust a limit, drag its line.",
    "Ziehen Sie vom Anfang des Peaks bis zum Ende. Um eine Grenze anzupassen, ziehen Sie an ihrer Linie."],

  // Main-window messages: series, windows, annotation, draft, overlay, peak search,
  // summary, CDF and annotation read errors. [ … ] is an optional part of a message (see i18n.js).
  // Concentration units (the calibration stores them in Russian).
  "мкМ": ["µM", "µM"],
  "нМ": ["nM", "nM"],
  "мМ": ["mM", "mM"],
  "мг/л": ["mg/L", "mg/L"],
  "мкг/мл": ["µg/mL", "µg/mL"],
  "нг/мл": ["ng/mL", "ng/mL"],
  "ед. файла": ["file units", "Dateieinheiten"],
  "{values} ед. файла": ["{values} file units", "{values} Dateieinheiten"],
  // Plot and file header
  "Время, мин": ["Time, min", "Zeit, min"],
  "Интенсивность · {unit}": ["Intensity · {unit}", "Intensität · {unit}"],
  "Полярность {sign} · {n} сканов": ["Polarity: {sign} · {n} scans", "Polarität: {sign} · {n} Scans"],
  "положительная": ["positive", "positiv"],
  "отрицательная": ["negative", "negativ"],
  "{n} сканов": ["{n} scans", "{n} Scans"],
  "{t} мин · {values}": ["{t} min · {values}", "{t} min · {values}"],
  "{unit} × с": ["{unit} × s", "{unit} × s"],
  "Окна на m/z {mass}: зелёные — пик целиком внутри ({ok}), жёлтые — пик обрезан окном или слит с соседним сигналом ({cut}), серые — заметного пика нет ({none}). Точка — вершина в окне. Другой канал — кнопкой m/z над графиком.": [
    "Windows at m/z {mass}: green — the peak is entirely inside ({ok}), yellow — the peak is cut by the window or merged with a neighboring signal ({cut}), gray — no noticeable peak ({none}). The dot is the apex in the window. For another channel, use the m/z buttons above the chart.",
    "Fenster bei m/z {mass}: grün — der Peak liegt ganz innen ({ok}), gelb — der Peak ist vom Fenster abgeschnitten oder mit einem Nachbarsignal verschmolzen ({cut}), grau — kein merklicher Peak ({none}). Der Punkt ist der Scheitel im Fenster. Einen anderen Kanal wählen Sie mit den m/z-Schaltflächen über dem Diagramm."],
  "число над окном — концентрация ({name}, {unit}), при увеличении": [
    "number above the window: concentration ({name}, {unit}), when zoomed in", "Zahl über dem Fenster: Konzentration ({name}, {unit}), bei Vergrößerung"],
  "число над окном — площадь, {unit} × с (при увеличении)": [
    "number above the window: area, {unit} × s (when zoomed in)", "Zahl über dem Fenster: Fläche, {unit} × s (bei Vergrößerung)"],
  "Разметка изменена. Скачайте JSON, чтобы продолжить после закрытия (черновик в этом браузере сохранить не удалось).": [
    "Annotation changed. Download the JSON to continue after closing (the draft could not be saved in this browser).",
    "Annotation geändert. Laden Sie die JSON-Datei herunter, um nach dem Schließen weiterzuarbeiten (der Entwurf konnte in diesem Browser nicht gespeichert werden)."],
  "Разметка изменена. Черновик сохраняется в этом браузере; для переноса на другой компьютер и архива скачайте JSON.": [
    "Annotation changed. The draft is kept in this browser; to move it to another computer or to archive it, download the JSON.",
    "Annotation geändert. Der Entwurf wird in diesem Browser gespeichert; zum Übertragen auf einen anderen Computer und zur Archivierung laden Sie die JSON-Datei herunter."],
  // Series detection
  "Автоопределение серии: {reason}. Серию можно задать вручную: примерный шаг между инъекциями в поле «Шаг», затем «⌖ Первый и последний пик» и щелчки по первому и последнему пику серии. Отдельные пики файла (одна инъекция на файл) ищет раздел «Найти пики в записи».": [
    "Series detection: {reason}. You can set the series manually: the approximate interval between injections in the “Interval” field, then “⌖ First and last peak” and clicks on the first and the last peak of the series. Single peaks of a file (one injection per file) are found by the “Find peaks in the record” section.",
    "Serienerkennung: {reason}. Die Serie lässt sich manuell festlegen: ungefährer Abstand zwischen den Injektionen im Feld „Abstand“, dann „⌖ Erster und letzter Peak“ und Klicks auf den ersten und den letzten Peak der Serie. Einzelne Peaks einer Datei (eine Injektion pro Datei) findet der Abschnitt „Peaks in der Aufzeichnung suchen“."],
  "запись слишком короткая": ["the record is too short", "die Aufzeichnung ist zu kurz"],
  "в канале нет выраженных пиков": ["the channel has no distinct peaks", "im Kanal gibt es keine ausgeprägten Peaks"],
  "найдено меньше трёх пиков": ["fewer than three peaks found", "weniger als drei Peaks gefunden"],
  "окна серии не умещаются в запись": ["the series windows do not fit into the record", "die Serienfenster passen nicht in die Aufzeichnung"],
  "ни в одном канале нет серии инъекций (нужно не меньше {n} пиков через равный шаг)": [
    "no channel has an injection series (at least {n} peaks at an equal interval are needed)",
    "in keinem Kanal gibt es eine Injektionsserie (nötig sind mindestens {n} Peaks in gleichem Abstand)"],
  "сигнал без шума и без пиков": ["the signal has neither noise nor peaks", "das Signal hat weder Rauschen noch Peaks"],
  "нет пиков выше {n} шумов": ["no peaks above {n} times the noise", "keine Peaks über dem {n}-Fachen des Rauschens"],
  "Значения определены автоматически по m/z {mass}: пиков {found} на {count} позиций, шаг {period} с[, без пика позиции {omit}]. Вершины отстоят от сетки в среднем на {median} с, самое большее на {max} с.[ Позиции {joined} (на m/z {mass2} пика нет) взяты в серию по пикам m/z {masses} через тот же шаг.][ Позиция {joined1} (на m/z {mass3} пика нет) взята в серию по пикам m/z {masses1} через тот же шаг.] Выбраны все каналы. Проверьте цвет окон на графике, при необходимости поправьте значения и нажмите «Обработать автоматически».[{far}]": [
    "Values detected automatically from m/z {mass}: {found} peaks at {count} positions, interval {period} s[, positions without a peak: {omit}]. The apexes deviate from the grid by {median} s on average and by {max} s at most.[ Positions {joined} (no peak at m/z {mass2}) were added to the series from the peaks at m/z {masses} at the same interval.][ Position {joined1} (no peak at m/z {mass3}) was added to the series from the peaks at m/z {masses1} at the same interval.] All channels are selected. Check the window colors on the chart, adjust the values if needed and click “Process automatically”.[{far}]",
    "Werte automatisch anhand von m/z {mass} ermittelt: {found} Peaks an {count} Positionen, Abstand {period} s[, Positionen ohne Peak: {omit}]. Die Scheitel weichen vom Raster im Mittel um {median} s ab, höchstens um {max} s.[ Die Positionen {joined} (bei m/z {mass2} kein Peak) wurden anhand der Peaks bei m/z {masses} im selben Abstand in die Serie aufgenommen.][ Die Position {joined1} (bei m/z {mass3} kein Peak) wurde anhand der Peaks bei m/z {masses1} im selben Abstand in die Serie aufgenommen.] Alle Kanäle sind ausgewählt. Prüfen Sie die Farbe der Fenster im Diagramm, korrigieren Sie bei Bedarf die Werte und klicken Sie auf „Automatisch auswerten“.[{far}]"],
  "На m/z {list} самый высокий в среднем по позициям пик лежит у края окон или между ними (в скобках — расстояние от центра окна). Если это пик вещества канала, сдвиньте окна канала: «⌖ Сдвиг канала» и щелчок по его пику в первой позиции серии или число в поле «Сдвиг окон каналов».": [
    "At m/z {list} the peak that is highest on average over the positions lies at the edge of the windows or between them (in parentheses: distance from the window center). If this is the peak of the channel’s substance, shift the channel’s windows: “⌖ Channel shift” and a click on its peak in the first position of the series, or a number in the “Channel window shifts” field.",
    "Bei m/z {list} liegt der im Mittel über die Positionen höchste Peak am Rand der Fenster oder zwischen ihnen (in Klammern: Abstand von der Fenstermitte). Ist das der Peak der Substanz des Kanals, verschieben Sie die Fenster des Kanals: „⌖ Kanalversatz“ und ein Klick auf seinen Peak in der ersten Position der Serie oder eine Zahl im Feld „Fensterversatz der Kanäle“."],
  "{mass} ({shift} с)": ["{mass} ({shift} s)", "{mass} ({shift} s)"],
  "Сдвиг окон каналов: «m/z: секунды» через «;», например 150: 35; 180: −20.": [
    "Channel window shifts: “m/z: seconds” separated by “;”, for example 150: 35; 180: −20.",
    "Fensterversatz der Kanäle: „m/z: Sekunden“, getrennt durch „;“, zum Beispiel 150: 35; 180: −20."],
  "Сдвиг окон каналов: в файле нет канала m/z {mass}.": [
    "Channel window shifts: the file has no m/z {mass} channel.", "Fensterversatz der Kanäle: die Datei hat keinen Kanal m/z {mass}."],
  "Сдвиг окон канала m/z {mass} должен быть меньше шага серии.": [
    "The window shift of the m/z {mass} channel must be smaller than the series interval.",
    "Der Fensterversatz des Kanals m/z {mass} muss kleiner als der Serienabstand sein."],
  "Сдвиг не задан: щёлкните по пику первой позиции серии на этом канале (не дальше одного шага от центра первого окна).": [
    "Shift not set: click the peak of the first position of the series on this channel (no farther than one interval from the center of the first window).",
    "Versatz nicht festgelegt: Klicken Sie auf den Peak der ersten Position der Serie in diesem Kanal (nicht weiter als einen Abstand von der Mitte des ersten Fensters)."],
  "Окна m/z {mass} сдвинуты на {shift} с от окон серии: первое окно канала — у вершины {t} мин. Проверьте окна на графике и нажмите «Обработать автоматически».": [
    "The m/z {mass} windows are shifted by {shift} s from the series windows: the first window of the channel is at the apex at {t} min. Check the windows on the chart and click “Process automatically”.",
    "Die Fenster von m/z {mass} sind um {shift} s gegenüber den Serienfenstern verschoben: das erste Fenster des Kanals liegt am Scheitel bei {t} min. Prüfen Sie die Fenster im Diagramm und klicken Sie auf „Automatisch auswerten“."],
  "Первый центр задан по вершине {t} мин[ со сдвигом окна на {shift} с в сторону хвоста пика]. Проверьте цвет окон на графике.": [
    "The first center is set at the apex at {t} min[ with the window shifted by {shift} s toward the peak tail]. Check the window colors on the chart.",
    "Das erste Zentrum liegt am Scheitel bei {t} min[, das Fenster ist um {shift} s zum Peak-Tailing verschoben]. Prüfen Sie die Farbe der Fenster im Diagramm."],
  "Первый пик серии — {t} мин. Теперь щёлкните по последнему пику серии. Повторное нажатие «⌖ Первый и последний пик» — отмена.": [
    "First peak of the series: {t} min. Now click the last peak of the series. Pressing “⌖ First and last peak” again cancels.",
    "Erster Peak der Serie: {t} min. Klicken Sie jetzt auf den letzten Peak der Serie. Erneutes Drücken von „⌖ Erster und letzter Peak“ bricht ab."],
  "Серия не задана: между пиками меньше половины шага ({gap} с). Щёлкните по первому и последнему пику серии.": [
    "Series not set: the peaks are less than half an interval apart ({gap} s). Click the first and the last peak of the series.",
    "Serie nicht festgelegt: die Peaks liegen weniger als einen halben Abstand auseinander ({gap} s). Klicken Sie auf den ersten und den letzten Peak der Serie."],
  "Серия не задана: сначала введите в поле «Шаг» примерный шаг между инъекциями в секундах (например, 150 для 2,5 мин).": [
    "Series not set: first enter the approximate interval between injections in seconds in the “Interval” field (for example, 150 for 2.5 min).",
    "Serie nicht festgelegt: Geben Sie zuerst im Feld „Abstand“ den ungefähren Abstand zwischen den Injektionen in Sekunden ein (zum Beispiel 150 für 2,5 min)."],
  "Серия задана по двум пикам: первый {first} мин, последний {last} мин, позиций {count}, шаг {period} с (примерный шаг был {step} с[{warn}]). Позиции без инъекции укажите в «Пропустить позиции». Проверьте окна на графике.": [
    "Series set from two peaks: first {first} min, last {last} min, {count} positions, interval {period} s (the approximate interval was {step} s[{warn}]). Enter positions without an injection in “Skip positions”. Check the windows on the chart.",
    "Serie anhand von zwei Peaks festgelegt: erster {first} min, letzter {last} min, {count} Positionen, Abstand {period} s (der ungefähre Abstand war {step} s[{warn}]). Positionen ohne Injektion geben Sie unter „Positionen auslassen“ an. Prüfen Sie die Fenster im Diagramm."],
  "; точный отличается больше чем на 10 % — проверьте число позиций": [
    "; the exact interval differs by more than 10 % — check the number of positions",
    "; der genaue Abstand weicht um mehr als 10 % ab — prüfen Sie die Anzahl der Positionen"],
  // Window: baseline, level, window table
  "горизонталь на уровне фона": ["horizontal line at the background level", "Horizontale auf dem Untergrundniveau"],
  "прямая через сигнал на границах": ["straight line through the signal at the limits", "Gerade durch das Signal an den Grenzen"],
  "срез по хвосту соседа — экспонента через сигнал на границах окна к уровню фона (для пика на хвосте или фронте соседнего пика)": [
    "skim along neighbor’s tail: an exponential through the signal at the window limits toward the background level (for a peak on the tail or front of a neighboring peak)",
    "Abtrennung am Tailing des Nachbarn: Exponentialfunktion durch das Signal an den Fenstergrenzen zum Untergrundniveau (für einen Peak auf dem Tailing oder der Front eines Nachbarpeaks)"],
  "База площади этого окна: {base}. Для всех окон — список «База площади» над карточками окон.": [
    "Area baseline of this window: {base}. For all windows, use the “Area baseline” list above the window cards.",
    "Basislinie der Fläche dieses Fensters: {base}. Für alle Fenster: Liste „Basislinie der Fläche“ über den Fensterkarten."],
  "Уровень фона (к нему спадает экспонента)": ["Background level (the exponential decays to it)", "Untergrundniveau (die Exponentialfunktion fällt darauf ab)"],
  "Уровень задан вручную.": ["The level is set manually.", "Das Niveau ist manuell festgelegt."],
  "Средний фон около окна (±30 с от границ), пересчитывается при изменении границ.": [
    "Mean background around the window (±30 s from the limits), recalculated when the limits change.",
    "Mittlerer Untergrund um das Fenster (±30 s von den Grenzen), wird bei Änderung der Grenzen neu berechnet."],
  "Не пересчитано: {how}.": ["Not converted: {how}.", "Nicht umgerechnet: {how}."],
  "Пересчёт: {how}.": ["Conversion: {how}.", "Umrechnung: {how}."],
  "Внимание: {note}.": ["Note: {note}.", "Achtung: {note}."],
  "Всего в разметке: {n}": ["Total in the annotation: {n}", "Insgesamt in der Annotation: {n}"],
  "Концентрация, {unit}": ["Concentration, {unit}", "Konzentration, {unit}"],
  "Площадь, {unit} × с": ["Area, {unit} × s", "Fläche, {unit} × s"],
  "Открыть пик {id}": ["Open peak {id}", "Peak {id} öffnen"],
  "Граница должна находиться внутри серии и сохранять порядок сканов.": [
    "A limit must lie within the series and keep the scan order.", "Eine Grenze muss innerhalb der Serie liegen und die Reihenfolge der Scans einhalten."],
  "Введите интервал внутри серии, охватывающий минимум два разных скана.": [
    "Enter an interval within the series that covers at least two different scans.",
    "Geben Sie ein Intervall innerhalb der Serie ein, das mindestens zwei verschiedene Scans umfasst."],
  "После сдвига окно должно целиком помещаться в серии и содержать два разных скана.": [
    "After the shift the window must fit entirely within the series and contain two different scans.",
    "Nach dem Verschieben muss das Fenster ganz in der Serie liegen und zwei verschiedene Scans enthalten."],
  "На этом канале уже есть окно с такими границами.": [
    "This channel already has a window with these limits.", "In diesem Kanal gibt es bereits ein Fenster mit diesen Grenzen."],
  "Окно скопировано. Проверьте границы по кривой и сохраните разметку.": [
    "Window copied. Check the limits against the curve and save the annotation.",
    "Fenster kopiert. Prüfen Sie die Grenzen an der Kurve und speichern Sie die Annotation."],
  "Удалить выбранный пик № {id}?": ["Delete the selected peak no. {id}?", "Ausgewählten Peak Nr. {id} löschen?"],
  "База окна — {base}. «Отменить» вернёт прежнюю.": [
    "Window baseline: {base}. “Undo” restores the previous one.", "Basislinie des Fensters: {base}. „Rückgängig“ stellt die vorherige wieder her."],
  "База площади — уровень фона. Изменено окон: {n}[{skims}]. «Отменить» вернёт прежнюю базу.": [
    "Area baseline: background level. Windows changed: {n}[{skims}]. “Undo” restores the previous baseline.",
    "Basislinie der Fläche: Untergrundniveau. Geänderte Fenster: {n}[{skims}]. „Rückgängig“ stellt die vorherige Basislinie wieder her."],
  "База площади — прямая через границы. Изменено окон: {n}[{skims}]. «Отменить» вернёт прежнюю базу.": [
    "Area baseline: straight line through limits. Windows changed: {n}[{skims}]. “Undo” restores the previous baseline.",
    "Basislinie der Fläche: Gerade durch die Grenzen. Geänderte Fenster: {n}[{skims}]. „Rückgängig“ stellt die vorherige Basislinie wieder her."],
  ". Окна со срезом по хвосту соседа ({n}) не изменены": [
    ". Windows with a skim along neighbor’s tail ({n}) were not changed", ". Fenster mit Abtrennung am Tailing des Nachbarn ({n}) wurden nicht geändert"],
  // Files and annotation
  "Чтение {name}…": ["Reading {name}…", "{name} wird gelesen…"],
  "Добавлено серий: {added}. Уже открыто: {open}.": ["Series added: {added}. Already open: {open}.", "Hinzugefügte Serien: {added}. Bereits geöffnet: {open}."],
  "Разметка подготовлена к скачиванию. Сохраните файл JSON.": [
    "The annotation is ready for download. Save the JSON file.", "Die Annotation ist zum Herunterladen bereit. Speichern Sie die JSON-Datei."],
  "Не удалось прочитать файл JSON.": ["Could not read the JSON file.", "Die JSON-Datei konnte nicht gelesen werden."],
  "Заменить всю текущую разметку ({now}) записями из файла ({next})?": [
    "Replace the whole current annotation ({now}) with the entries from the file ({next})?",
    "Die gesamte aktuelle Annotation ({now}) durch die Einträge aus der Datei ({next}) ersetzen?"],
  "Разметка открыта. Записей: {n}.": ["Annotation opened. Entries: {n}.", "Annotation geöffnet. Einträge: {n}."],
  "Нужен файл разметки ChromatoLab версии 1 или 2.": [
    "A ChromatoLab annotation file of version 1 or 2 is needed.", "Benötigt wird eine ChromatoLab-Annotationsdatei der Version 1 oder 2."],
  "Среди открытых серий отсутствует CDF для строки {row}. Откройте исходный CDF ({name}) и повторите загрузку JSON.": [
    "None of the open series has the CDF for row {row}. Open the original CDF ({name}) and load the JSON again.",
    "Unter den geöffneten Serien fehlt die CDF für Zeile {row}. Öffnen Sie die ursprüngliche CDF ({name}) und laden Sie die JSON-Datei erneut."],
  "Среди открытых CDF отсутствует исходный файл или канал для строки {row}.": [
    "The open CDFs lack the source file or channel for row {row}.", "Unter den geöffneten CDF fehlt die Quelldatei oder der Kanal für Zeile {row}."],
  "Некорректная запись в строке {row}.": ["Invalid entry in row {row}.", "Ungültiger Eintrag in Zeile {row}."],
  "Неизвестный статус окна в строке {row}.": ["Unknown window status in row {row}.", "Unbekannter Fensterstatus in Zeile {row}."],
  "Некорректная база окна в строке {row}.": ["Invalid window baseline in row {row}.", "Ungültige Basislinie des Fensters in Zeile {row}."],
  "Неизвестное происхождение границ в строке {row}.": ["Unknown origin of the limits in row {row}.", "Unbekannte Herkunft der Grenzen in Zeile {row}."],
  // Draft in the browser
  "В этом браузере сохранён черновик разметки: {items}. Восстановить его вместо текущей разметки {which}? Пока вы не решите, черновик не перезаписывается.": [
    "A draft annotation is saved in this browser: {items}. Restore it instead of the current annotation of {which}? Until you decide, the draft is not overwritten.",
    "In diesem Browser ist ein Annotationsentwurf gespeichert: {items}. Ihn anstelle der aktuellen Annotation {which} wiederherstellen? Solange Sie nicht entscheiden, wird der Entwurf nicht überschrieben."],
  "этого файла": ["this file", "dieser Datei"],
  "этих файлов": ["these files", "dieser Dateien"],
  "{name} — окон {n}[, {time}]": ["{name} — {n} windows[, {time}]", "{name} — {n} Fenster[, {time}]"],
  "Черновик не восстановлен: {error} Его можно удалить кнопкой «Удалить черновик».": [
    "Draft not restored: {error} You can delete it with the “Delete draft” button.",
    "Entwurf nicht wiederhergestellt: {error} Sie können ihn mit der Schaltfläche „Entwurf löschen“ löschen."],
  "Черновик восстановлен: окон {n}[{cal}]. «Отменить» вернёт прежнюю разметку.": [
    "Draft restored: {n} windows[{cal}]. “Undo” restores the previous annotation.",
    "Entwurf wiederhergestellt: {n} Fenster[{cal}]. „Rückgängig“ stellt die vorherige Annotation wieder her."],
  ", с градуировкой": [", with calibration", ", mit Kalibrierung"],
  "Черновик {which} удалён из браузера.": ["The draft of {which} was removed from the browser.", "Der Entwurf {which} wurde aus dem Browser entfernt."],
  // Series windows: preview and automatic processing
  "Будет добавлено: {n}[ (заменят непроверенные автоматические окна: {replaced})]. Пропущено позиций: {omitted}. Пересекаются с ручной или проверенной разметкой: {conflicts}.[ Границы серии окон: {from}–{to} мин.][ Окна сдвинуты: {shifted1} (за пределами записи — не ставятся: {outside}).][ Окна сдвинуты: {shifted}.] Окна строятся по расписанию. Наличие сигнала оценивается при просмотре.": [
    "To be added: {n}[ (replacing unchecked automatic windows: {replaced})]. Positions skipped: {omitted}. Overlapping manual or checked annotation: {conflicts}.[ Limits of the series windows: {from}–{to} min.][ Windows shifted: {shifted1} (outside the record, not placed: {outside}).][ Windows shifted: {shifted}.] The windows are placed by schedule. Whether there is a signal is assessed during review.",
    "Hinzuzufügen: {n}[ (ersetzen ungeprüfte automatische Fenster: {replaced})]. Ausgelassene Positionen: {omitted}. Überschneidungen mit manueller oder geprüfter Annotation: {conflicts}.[ Grenzen der Serienfenster: {from}–{to} min.][ Verschobene Fenster: {shifted1} (außerhalb der Aufzeichnung, nicht gesetzt: {outside}).][ Verschobene Fenster: {shifted}.] Die Fenster werden nach Zeitplan gesetzt. Ob ein Signal vorhanden ist, wird bei der Durchsicht beurteilt."],
  "m/z {mass} на {shift} с": ["m/z {mass} by {shift} s", "m/z {mass} um {shift} s"],
  "Добавлено черновиков: {n}.[ Заменено прежних непроверенных автоматических окон: {replaced}.]": [
    "Drafts added: {n}.[ Previous unchecked automatic windows replaced: {replaced}.]",
    "Hinzugefügte Entwürfe: {n}.[ Ersetzte frühere ungeprüfte automatische Fenster: {replaced}.]"],
  "Автообработка: окон {n} на каналах {masses}. {result}": [
    "Automatic processing: {n} windows on channels {masses}. {result}", "Automatische Auswertung: {n} Fenster auf den Kanälen {masses}. {result}"],
  "Серия обработана автоматически при открытии. Окон {n} на каналах {masses}. {result}": [
    "The series was processed automatically on opening. {n} windows on channels {masses}. {result}",
    "Die Serie wurde beim Öffnen automatisch ausgewertet. {n} Fenster auf den Kanälen {masses}. {result}"],
  "Границы уточнены по уверенному предложению в {accepted} окнах[ (из них {second} — у ожидаемого времени пика в серии)][, в {narrowed} окнах со слабым сигналом или без пика границы сужены по образцу серии[ (в {clipped} из них край перенесён с соседнего пика в долину или на фон перед ним)]][, в остальных {rest} остались границы окна серии]. {warn}[ Заменено прежних непроверенных автоматических окон: {replaced}.] Все окна — «Черновик» до вашей проверки. «Отменить» вернёт всё одним действием.": [
    "Limits refined by a confident suggestion in {accepted} windows[ ({second} of them at the expected peak time in the series)][, in {narrowed} windows with a weak signal or no peak the limits were narrowed to the series pattern[ (in {clipped} of them the edge was moved off the neighboring peak into the valley or onto the background before it)]][, the other {rest} kept the limits of the series window]. {warn}[ Previous unchecked automatic windows replaced: {replaced}.] All windows are “Draft” until you check them. “Undo” reverts everything in one step.",
    "Grenzen in {accepted} Fenstern nach einem sicheren Vorschlag verfeinert[ (davon {second} an der erwarteten Peakzeit in der Serie)][, in {narrowed} Fenstern mit schwachem Signal oder ohne Peak wurden die Grenzen nach dem Muster der Serie verengt[ (in {clipped} davon wurde der Rand vom Nachbarpeak in das Tal oder auf den Untergrund davor verlegt)]][, die übrigen {rest} behielten die Grenzen des Serienfensters]. {warn}[ Ersetzte frühere ungeprüfte automatische Fenster: {replaced}.] Alle Fenster sind „Entwurf“, bis Sie sie prüfen. „Rückgängig“ macht alles in einem Schritt rückgängig."],
  "Требуют внимания по m/z: {list} (фильтр «Требуют внимания» под графиком).": [
    "Need attention by m/z: {list} (“Need attention” filter below the chart).", "Zu prüfen nach m/z: {list} (Filter „Zu prüfen“ unter dem Diagramm)."],
  "Окон, требующих внимания, нет.": ["No windows need attention.", "Keine Fenster zu prüfen."],
  "Серия обработана автоматически: окна на всех каналах — черновики. Проверьте окна с фильтром «Требуют внимания».": [
    "The series was processed automatically: the windows on all channels are drafts. Check the windows with the “Need attention” filter.",
    "Die Serie wurde automatisch ausgewertet: die Fenster auf allen Kanälen sind Entwürfe. Prüfen Sie die Fenster mit dem Filter „Zu prüfen“."],
  "Проверьте центр, шаг, ширину и число позиций (1–1000). Ширина не может превышать шаг.": [
    "Check the center, interval, width and number of positions (1–1000). The width cannot exceed the interval.",
    "Prüfen Sie Zentrum, Abstand, Breite und Anzahl der Positionen (1–1000). Die Breite darf den Abstand nicht überschreiten."],
  "Выберите каналы для разметки.": ["Select channels to annotate.", "Wählen Sie Kanäle für die Annotation."],
  "Укажите номера пропусков через запятую или диапазоном, например 2, 5–7.": [
    "Enter the skipped positions separated by commas or as a range, for example 2, 5–7.",
    "Geben Sie die ausgelassenen Positionen durch Kommas getrennt oder als Bereich an, zum Beispiel 2, 5–7."],
  "Номер пропуска вне диапазона позиций.": ["A skipped position is outside the range of positions.", "Eine ausgelassene Position liegt außerhalb des Positionsbereichs."],
  "Окно позиции {n} выходит за пределы серии.": ["The window of position {n} extends beyond the series.", "Das Fenster der Position {n} reicht über die Serie hinaus."],
  "Проверьте ширину и шаг окон относительно частоты сканирования.": [
    "Check the width and interval of the windows relative to the scan rate.", "Prüfen Sie Breite und Abstand der Fenster im Verhältnis zur Scanrate."],
  "Инъекция {n}": ["Injection {n}", "Injektion {n}"],
  // Boundary proposal (the "Propose limits" button and automatic processing)
  "Проверьте границы пика.": ["Check the peak limits.", "Prüfen Sie die Peakgrenzen."],
  "Для оценки фона нужно не менее 11 отсчётов.": [
    "At least 11 points are needed to estimate the background.", "Zur Schätzung des Untergrunds sind mindestens 11 Messpunkte nötig."],
  "Ожидаемое время вершины вне окна. Сдвиньте окно.": [
    "The expected apex time is outside the window. Move the window.", "Die erwartete Scheitelzeit liegt außerhalb des Fensters. Verschieben Sie das Fenster."],
  "В ожидаемое время нет отдельной вершины: сигнал растёт к соседнему пику.": [
    "There is no separate apex at the expected time: the signal rises toward a neighboring peak.",
    "Zur erwarteten Zeit gibt es keinen eigenen Scheitel: das Signal steigt zum Nachbarpeak an."],
  "Высота над оценённым фоном недостаточна для предложения границ.": [
    "The height above the estimated background is not enough to suggest limits.",
    "Die Höhe über dem geschätzten Untergrund reicht für einen Grenzvorschlag nicht aus."],
  "Вершина у края окна. Уточните исходный интервал.": [
    "The apex is at the window edge. Refine the initial interval.", "Der Scheitel liegt am Fensterrand. Präzisieren Sie das Ausgangsintervall."],
  "Слишком мало отсчётов для устойчивого выделения пика.": [
    "Too few points for a stable peak detection.", "Zu wenige Messpunkte für eine stabile Peakerkennung."],
  "Внутри окна не видны обе стороны пика до уровня фона.": [
    "The window does not show both sides of the peak down to the background level.",
    "Innerhalb des Fensters sind nicht beide Seiten des Peaks bis zum Untergrundniveau sichtbar."],
  "В окне несколько выраженных максимумов. Выберите границы вручную.": [
    "The window has several distinct maxima. Choose the limits manually.", "Im Fenster gibt es mehrere ausgeprägte Maxima. Wählen Sie die Grenzen manuell."],
  "Пик уже умещается в окне до уровня фона: предложение совпадает с текущими границами.": [
    "The peak already fits in the window down to the background level: the suggestion matches the current limits.",
    "Der Peak passt bereits bis zum Untergrundniveau in das Fenster: der Vorschlag stimmt mit den aktuellen Grenzen überein."],
  "По этому порогу получились те же границы окна.": ["This threshold gives the same window limits.", "Diese Schwelle ergibt dieselben Fenstergrenzen."],
  // Peak search in a record (single injections) and file summary
  "Проверьте значения: сигнал/шум не меньше 3, доля от 0 до 100 %, пиков на канал от 1 до 50.": [
    "Check the values: signal-to-noise at least 3, fraction from 0 to 100 %, peaks per channel from 1 to 50.",
    "Prüfen Sie die Werte: Signal/Rausch mindestens 3, Anteil von 0 bis 100 %, Peaks pro Kanal von 1 bis 50."],
  "Пик {t} мин": ["Peak {t} min", "Peak {t} min"],
  "Новых пиков не найдено.[ Без пиков выше порога: m/z {empty}.][ Пропущено пиков, пересекающихся с ручной или проверенной разметкой: {conflicts}.] Порог можно снизить.": [
    "No new peaks found.[ No peaks above the threshold: m/z {empty}.][ Peaks skipped because they overlap manual or checked annotation: {conflicts}.] You can lower the threshold.",
    "Keine neuen Peaks gefunden.[ Keine Peaks über der Schwelle: m/z {empty}.][ Übersprungene Peaks, die sich mit manueller oder geprüfter Annotation überschneiden: {conflicts}.] Die Schwelle lässt sich senken."],
  "Новых пиков не найдено, окна прошлого поиска убраны: {gone}.[ Без пиков выше порога: m/z {empty}.][ Пропущено пиков, пересекающихся с ручной или проверенной разметкой: {conflicts}.] «Отменить» вернёт их.": [
    "No new peaks found; the windows of the previous search were removed: {gone}.[ No peaks above the threshold: m/z {empty}.][ Peaks skipped because they overlap manual or checked annotation: {conflicts}.] “Undo” brings them back.",
    "Keine neuen Peaks gefunden, Fenster der vorherigen Suche entfernt: {gone}.[ Keine Peaks über der Schwelle: m/z {empty}.][ Übersprungene Peaks, die sich mit manueller oder geprüfter Annotation überschneiden: {conflicts}.] „Rückgängig“ stellt sie wieder her."],
  "Найдено пиков: {n} на каналах {list}.[ Без пиков выше порога: m/z {empty}.][ Пропущено пиков, пересекающихся с ручной или проверенной разметкой: {conflicts}.][ Заменено прежних непроверенных автоматических окон: {gone}.] Все окна — «Черновик». Лишние удалите кнопкой «Удалить пик», недостающие разметьте мышью («✎ Разметить пик»). «Отменить» вернёт всё одним действием.": [
    "Peaks found: {n} on channels {list}.[ No peaks above the threshold: m/z {empty}.][ Peaks skipped because they overlap manual or checked annotation: {conflicts}.][ Previous unchecked automatic windows replaced: {gone}.] All windows are “Draft”. Delete extra ones with the “Delete peak” button, mark missing ones with the mouse (“✎ Mark peak”). “Undo” reverts everything in one step.",
    "Gefundene Peaks: {n} auf den Kanälen {list}.[ Keine Peaks über der Schwelle: m/z {empty}.][ Übersprungene Peaks, die sich mit manueller oder geprüfter Annotation überschneiden: {conflicts}.][ Ersetzte frühere ungeprüfte automatische Fenster: {gone}.] Alle Fenster sind „Entwurf“. Überzählige löschen Sie mit der Schaltfläche „Peak löschen“, fehlende markieren Sie mit der Maus („✎ Peak markieren“). „Rückgängig“ macht alles in einem Schritt rückgängig."],
  "Серии инъекций в файле нет — пики найдены автоматически при открытии. {result}": [
    "The file has no injection series; peaks were found automatically on opening. {result}",
    "Die Datei enthält keine Injektionsserie — Peaks wurden beim Öffnen automatisch gefunden. {result}"],
  "Серии инъекций в файле нет: найдены отдельные пики на каналах, окна — черновики. Проверьте их в списке окон канала.": [
    "The file has no injection series: single peaks were found on the channels, the windows are drafts. Check them in the channel’s window list.",
    "Die Datei enthält keine Injektionsserie: auf den Kanälen wurden einzelne Peaks gefunden, die Fenster sind Entwürfe. Prüfen Sie sie in der Fensterliste des Kanals."],
  "Файлов: {n} · столбцов (пиков по каналам): {columns} · допуск {tolerance} с": [
    "Files: {n} · columns (peaks by channel): {columns} · tolerance {tolerance} s", "Dateien: {n} · Spalten (Peaks nach Kanal): {columns} · Toleranz {tolerance} s"],
  "Нет открытых файлов без серии инъекций с размеченными окнами.": [
    "No open files without an injection series have marked windows.", "Keine geöffnete Datei ohne Injektionsserie hat markierte Fenster."],
  "Файл": ["File", "Datei"],
  "m/z {mass} · {t} мин": ["m/z {mass} · {t} min", "m/z {mass} · {t} min"],
  "Медиана времени выхода по файлам; пиков в столбце: {n}": [
    "Median retention time over the files; peaks in the column: {n}", "Median der Retentionszeit über die Dateien; Peaks in der Spalte: {n}"],
  "RT {t} мин — открыть окно": ["RT {t} min — open the window", "RT {t} min — Fenster öffnen"],
  "RT {t} мин · не проверено — открыть окно": ["RT {t} min · unchecked — open the window", "RT {t} min · ungeprüft — Fenster öffnen"],
  "файлов с пиком": ["files with the peak", "Dateien mit dem Peak"],
  "{n} из {total}": ["{n} of {total}", "{n} von {total}"],
  // Overlay
  "{label}, сдвиг {shift}": ["{label}, shift {shift}", "{label}, Versatz {shift}"],
  "«По высоте»: в показанном интервале не с чем сравнить — сигнал ровный.": [
    "“By height”: there is nothing to compare in the shown interval; the signal is flat.",
    "„Nach Höhe“: im gezeigten Intervall gibt es nichts zu vergleichen — das Signal ist flach."],
  "«По высоте»: в показанном интервале не с чем сравнить — нет положительного сигнала.": [
    "“By height”: there is nothing to compare in the shown interval; there is no positive signal.",
    "„Nach Höhe“: im gezeigten Intervall gibt es nichts zu vergleichen — kein positives Signal."],
  "Серию инъекций в одном из файлов определить не удалось: задайте сдвиг вручную.": [
    "The injection series could not be detected in one of the files: set the shift manually.",
    "Die Injektionsserie ließ sich in einer der Dateien nicht erkennen: legen Sie den Versatz manuell fest."],
  "Сдвиг {shift}: первая позиция серии {label} ({there}) совмещена с первой позицией m/z {mass} здесь ({here}). Проверьте на графике.": [
    "Shift {shift}: the first series position of {label} ({there}) is aligned with the first position of m/z {mass} here ({here}). Check on the chart.",
    "Versatz {shift}: die erste Serienposition von {label} ({there}) ist an der ersten Position von m/z {mass} hier ({here}) ausgerichtet. Prüfen Sie im Diagramm."],
  "{t}, по сетке окон файла: в m/z {mass} серия не найдена": [
    "{t}, by the file’s window grid: no series found at m/z {mass}", "{t}, nach dem Fensterraster der Datei: bei m/z {mass} keine Serie gefunden"],
  "Наложение": ["Overlay", "Überlagerung"],
  "Наложение ▴": ["Overlay ▴", "Überlagerung ▴"],
  "Наложение, линий на графике: {n}": ["Overlay, lines on the chart: {n}", "Überlagerung, Linien im Diagramm: {n}"],
  "Основной канал графика": ["Main channel of the chart", "Hauptkanal des Diagramms"],
  "Убрать наложение": ["Remove overlay", "Überlagerung entfernen"],
  "Наложить m/z {mass}": ["Overlay m/z {mass}", "m/z {mass} überlagern"],
  "{label} (основной канал — не показан)": ["{label} (main channel, not shown)", "{label} (Hauptkanal, nicht gezeigt)"],
  "Множитель для {label}": ["Factor for {label}", "Faktor für {label}"],
  "Множитель только для вида: число, «×10» или «1/100»": [
    "Display-only factor: a number, “×10” or “1/100”", "Faktor nur für die Anzeige: eine Zahl, „×10“ oder „1/100“"],
  "Множитель — число больше нуля, например 10 или 1/100.": [
    "The factor is a number greater than zero, for example 10 or 1/100.", "Der Faktor ist eine Zahl größer als null, zum Beispiel 10 oder 1/100."],
  "Уменьшить в 10 раз": ["Divide by 10", "Durch 10 teilen"],
  "Увеличить в 10 раз": ["Multiply by 10", "Mit 10 multiplizieren"],
  "по высоте": ["by height", "nach Höhe"],
  "Множитель, при котором наибольшие значения в показанном интервале совпадают": [
    "Factor at which the largest values in the shown interval match", "Faktor, bei dem die größten Werte im gezeigten Intervall übereinstimmen"],
  "сдвиг": ["shift", "Versatz"],
  "Сдвиг по времени, мин:с или минуты («1,5», «−0:30»); плюс — линия правее": [
    "Time shift, min:s or minutes (“1.5”, “−0:30”); plus moves the line to the right",
    "Zeitversatz, min:s oder Minuten („1,5“, „−0:30“); plus — Linie weiter rechts"],
  "Сдвиг по времени для {label}": ["Time shift for {label}", "Zeitversatz für {label}"],
  "Сдвиг — минуты: «1,5», «−0:30».": ["The shift is in minutes: “1.5”, “−0:30”.", "Der Versatz in Minuten: „1,5“, „−0:30“."],
  "по серии": ["by series", "nach Serie"],
  "Совместить первую позицию серии этой линии с первой позицией серии основного канала": [
    "Align the first series position of this line with the first series position of the main channel",
    "Erste Serienposition dieser Linie an der ersten Serienposition des Hauptkanals ausrichten"],
  "Убрать {label}": ["Remove {label}", "{label} entfernen"],
  // CDF read errors (the "file — message" line under the "Open CDF" button)
  "Оборван заголовок CDF.": ["The CDF header is truncated.", "Der CDF-Header ist abgeschnitten."],
  "Некорректный список полей CDF.": ["Invalid CDF field list.", "Ungültige CDF-Feldliste."],
  "Неизвестный тип данных CDF.": ["Unknown CDF data type.", "Unbekannter CDF-Datentyp."],
  "Нужен экспорт SIM в NetCDF classic (CDF-1 или CDF-2).": [
    "A SIM export in NetCDF classic (CDF-1 or CDF-2) is needed.", "Benötigt wird ein SIM-Export in NetCDF classic (CDF-1 oder CDF-2)."],
  "Потоковый файл с незавершённым числом записей не поддерживается.": [
    "A streaming file with an unfinished number of records is not supported.", "Eine Streaming-Datei mit nicht abgeschlossener Anzahl von Datensätzen wird nicht unterstützt."],
  "Повторяется имя измерения CDF.": ["A CDF dimension name is repeated.", "Ein CDF-Dimensionsname wiederholt sich."],
  "В CDF повторяется неограниченное измерение.": ["The unlimited dimension is repeated in the CDF.", "Die unbegrenzte Dimension wiederholt sich in der CDF."],
  "В CDF требуется режим Selected Ion Detection (SIM).": [
    "The CDF must be in Selected Ion Detection (SIM) mode.", "Die CDF muss im Modus Selected Ion Detection (SIM) vorliegen."],
  "Некорректное число измерений CDF.": ["Invalid number of CDF dimensions.", "Ungültige Anzahl von CDF-Dimensionen."],
  "Некорректная ссылка на измерение CDF.": ["Invalid reference to a CDF dimension.", "Ungültiger Verweis auf eine CDF-Dimension."],
  "Размер или смещение переменной CDF не поддерживается.": [
    "The size or offset of a CDF variable is not supported.", "Größe oder Offset einer CDF-Variablen werden nicht unterstützt."],
  "Повторяется имя переменной CDF.": ["A CDF variable name is repeated.", "Ein CDF-Variablenname wiederholt sich."],
  "Повреждена область данных CDF.": ["The CDF data area is damaged.", "Der CDF-Datenbereich ist beschädigt."],
  "Некорректная раскладка записей CDF.": ["Invalid CDF record layout.", "Ungültiges Layout der CDF-Datensätze."],
  "Оборваны записи CDF.": ["The CDF records are truncated.", "Die CDF-Datensätze sind abgeschnitten."],
  "Отсутствует ожидаемый массив {name}.": ["The expected array {name} is missing.", "Das erwartete Array {name} fehlt."],
  "Некорректное масштабирование {name}.": ["Invalid scaling of {name}.", "Ungültige Skalierung von {name}."],
  "Индексы сканов должны быть целыми.": ["Scan indices must be integers.", "Scan-Indizes müssen ganze Zahlen sein."],
  "Пропущенные или бесконечные значения в {name}.": ["Missing or infinite values in {name}.", "Fehlende oder unendliche Werte in {name}."],
  "Единица времени в CDF должна быть указана в секундах.": ["The time unit in the CDF must be seconds.", "Die Zeiteinheit in der CDF muss Sekunden sein."],
  "Требуется возрастающее время хотя бы двух сканов.": [
    "Increasing time for at least two scans is required.", "Erforderlich ist eine ansteigende Zeit für mindestens zwei Scans."],
  "Нужны единицы массы m/z.": ["Mass units m/z are needed.", "Masseneinheiten m/z sind erforderlich."],
  "Нарушена последовательность точек или число каналов SIM.": [
    "The point sequence or the number of SIM channels is broken.", "Die Punktfolge oder die Anzahl der SIM-Kanäle ist gestört."],
  "Масса повторяется в одном скане.": ["A mass is repeated within one scan.", "Eine Masse wiederholt sich innerhalb eines Scans."],
  "Набор масс меняется между сканами.": ["The set of masses changes between scans.", "Der Massensatz ändert sich zwischen den Scans."],
  "Лишние точки за последним сканом.": ["Extra points after the last scan.", "Überzählige Punkte nach dem letzten Scan."],
  "Для идентификации CDF нужен браузер с поддержкой Web Crypto.": [
    "Identifying a CDF requires a browser with Web Crypto support.", "Zur Identifizierung einer CDF wird ein Browser mit Web-Crypto-Unterstützung benötigt."],
});


I18n.add({
 "Синтетическая серия":["Synthetic series","Synthetische Messreihe"],
 "2 пробы · 5 каналов · 140 окон":["2 samples · 5 channels · 140 windows","2 Proben · 5 Kanäle · 140 Fenster"],
 "Открыть пример":["Open example","Beispiel öffnen"],
 "Открыть первое окно":["Open first window","Erstes Fenster öffnen"],
 "Снять фильтр":["Clear filter","Filter entfernen"],
 "Все окна ↓":["Review ↓","Übersicht ↓"],
 "К графику ↑":["Chart ↑","Zum Diagramm ↑"],
 "Пояснения и клавиши":["Details and shortcuts","Details und Tastenkürzel"],
 "Точка или остаток · щелчок исключает или возвращает":["Click a point or residual · exclude or restore","Punkt oder Residuum anklicken · ausschließen oder wieder einbeziehen"],
 "{a} – {b} мин":["{a} – {b} min","{a} – {b} min"]
});
// Dynamic review and fit messages
I18n.add({
  "Требуют внимания по каналам:": [
    "Need attention by channel:",
    "Prüfbedarf nach Kanal:"
  ],
  "черновик": [
    "draft",
    "Entwurf"
  ],
  "проверено": [
    "checked",
    "geprüft"
  ],
  "ручная": [
    "manual",
    "manuell"
  ],
  "фон": [
    "blank",
    "Untergrund"
  ],
  "{n} тыс.": [
    "{n}k",
    "{n} Tsd."
  ],
  "{n} млн": [
    "{n}M",
    "{n} Mio."
  ],
  "{n} млрд": [
    "{n}B",
    "{n} Mrd."
  ],
  "площадь, {unit} × с · время, мин": [
    "area, {unit} × s · time, min",
    "Fläche, {unit} × s · Zeit, min"
  ],
  "концентрация, {unit} · время, мин": [
    "concentration, {unit} · time, min",
    "Konzentration, {unit} · Zeit, min"
  ],
  "Площадь по времени серии": [
    "Area by acquisition time",
    "Fläche über die Messzeit"
  ],
  "Концентрация по времени серии": [
    "Concentration by acquisition time",
    "Konzentration über die Messzeit"
  ],
  "Площадь {a} × с": [
    "Area {a} × s",
    "Fläche {a} × s"
  ],
  "Окно {i} из {n}": [
    "Window {i} of {n}",
    "Fenster {i} von {n}"
  ],
  "Не входит в фильтр «{name}»": [
    "Outside filter “{name}”",
    "Außerhalb des Filters „{name}“"
  ],
  "Это первое окно в текущем фильтре.": [
    "First window in this filter.",
    "Erstes Fenster in diesem Filter."
  ],
  "Это последнее окно в текущем фильтре.": [
    "Last window in this filter.",
    "Letztes Fenster in diesem Filter."
  ],
  "Расширение границ на {n} скана: {v} % площади.": [
    "Extending the bounds by {n} scans changes the area by {v} %.",
    "Änderung der Fläche bei Erweiterung um {n} Scans: {v} %."
  ],
  "RT относительно m/z {m}: {off} с, обычно {c} с, допуск ±{t} с.": [
    "RT vs m/z {m}: {off} s, typical {c} s, tolerance ±{t} s.",
    "RT relativ zu m/z {m}: {off} s, üblich {c} s, Toleranz ±{t} s."
  ],
  "RT относительно центра окна: {off} с, обычно {c} с, допуск ±{t} с.": [
    "RT vs window center: {off} s, typical {c} s, tolerance ±{t} s.",
    "RT relativ zur Fenstermitte: {off} s, üblich {c} s, Toleranz ±{t} s."
  ],
  "Границы: {kind}.": [
    "Bounds: {kind}.",
    "Grenzen: {kind}."
  ],
  "предложение алгоритма": [
    "algorithm suggestion",
    "Algorithmusvorschlag"
  ],
  "шаблон серии": [
    "series template",
    "Reihenvorlage"
  ],
  "вручную": [
    "manual",
    "manuell"
  ],
  "копия окна": [
    "copied window",
    "Fensterkopie"
  ],
  "Замечания: {issues}.": [
    "Flags: {issues}.",
    "Hinweise: {issues}."
  ],
  "нет высоты над базой": [
    "no signal above baseline",
    "kein Signal über der Basislinie"
  ],
  "площадь < 0": [
    "area < 0",
    "Fläche < 0"
  ],
  "вершина у границы": [
    "apex near boundary",
    "Maximum am Rand"
  ],
  "граница на склоне": [
    "boundary on slope",
    "Grenze auf der Flanke"
  ],
  "RT вне ряда": [
    "RT outlier",
    "RT-Ausreißer"
  ],
  "второй максимум в окне": [
    "second maximum inside",
    "zweites Maximum im Fenster"
  ],
  "второй максимум за границей": [
    "second maximum outside",
    "zweites Maximum außerhalb"
  ],
  "окно короче 11 сканов": [
    "fewer than 11 scans",
    "weniger als 11 Scans"
  ],
  "сигнал на уровне шума": [
    "signal at noise level",
    "Signal im Rauschen"
  ],
  "вершина у края окна": [
    "apex near window edge",
    "Maximum am Fensterrand"
  ],
  "пик не возвращается к фону": [
    "peak does not return to background",
    "Peak erreicht den Untergrund nicht"
  ],
  "слишком узкий пик": [
    "peak too narrow",
    "Peak zu schmal"
  ],
  "несколько максимумов": [
    "multiple maxima",
    "mehrere Maxima"
  ],
  "границы уже совпадают": [
    "bounds already match",
    "Grenzen stimmen bereits überein"
  ],
  "нет вершины в ожидаемое время": [
    "no apex at expected time",
    "kein Maximum zur erwarteten Zeit"
  ],
  "без предложения: {cause}": [
    "no suggestion: {cause}",
    "kein Vorschlag: {cause}"
  ],
  "предложение: {flags}": [
    "suggestion: {flags}",
    "Vorschlag: {flags}"
  ],
  "база спорная: с базой «{base}» площадь {delta}": [
    "baseline uncertain: area with “{base}” {delta}",
    "Basislinie unsicher: Fläche bei „{base}“ {delta}"
  ],
  "вероятно, верна текущая": [
    "current baseline likely better",
    "aktuelle Basislinie wahrscheinlich besser"
  ],
  "вероятно, верна она": [
    "alternative likely better",
    "Alternative wahrscheinlich besser"
  ],
  "не подходит ни одна": [
    "neither is suitable",
    "beide ungeeignet"
  ],
  "База спорная: сейчас «{base}».": [
    "Uncertain baseline. Current: “{base}”.",
    "Basislinie unsicher. Aktuell: „{base}“."
  ],
  "Площадь с базой «уровень фона» — {a}, «прямая через границы» — {b}, «срез по хвосту соседа» — {c}.": [
    "Area by method: background level — {a}, straight line — {b}, exponential skim — {c}.",
    "Fläche nach Methode: Untergrund — {a}, Gerade — {b}, exponentieller Schnitt — {c}."
  ],
  "Это подсказка, а не решение: базу выбираете вы — список «База окна» ниже, для всех таких окон канала — фильтр «База спорная».": [
    "Choose the window baseline yourself. Use the disputed baseline filter for a batch change.",
    "Wählen Sie die Basislinie selbst. Für mehrere Fenster den Filter für unsichere Basislinien verwenden."
  ],
  "Исключить точку": [
    "Exclude point",
    "Punkt ausschließen"
  ],
  "Вернуть точку": [
    "Restore point",
    "Punkt wieder einbeziehen"
  ],
  "остатки: площадь − модель": [
    "residuals: area − model",
    "Residuen: Fläche − Modell"
  ],
  "остатки: концентрация − модель": [
    "residuals: concentration − model",
    "Residuen: Konzentration − Modell"
  ],
  "время от начала пробы, мин": [
    "time from sample start, min",
    "Zeit seit Probenbeginn, min"
  ],
  "площадь, {u} × с": [
    "area, {u} × s",
    "Fläche, {u} × s"
  ],
  "площадь × разбавление, {u} × с": [
    "area × dilution, {u} × s",
    "Fläche × Verdünnung, {u} × s"
  ],
  "концентрация {u}": [
    "concentration {u}",
    "Konzentration {u}"
  ],
  "позиция {p}": [
    "position {p}",
    "Position {p}"
  ],
  "Учитывать пробу в среднем по пробам (снимите, если это не реплика)": [
    "Include this replicate in the mean",
    "Replikat im Mittelwert berücksichtigen"
  ],
  "Учитывать {code} в среднем": [
    "Include {code} in mean",
    "{code} im Mittelwert berücksichtigen"
  ],
  "Точек": [
    "Points",
    "Punkte"
  ],
  "k, мин⁻¹": [
    "k, min⁻¹",
    "k, min⁻¹"
  ],
  "t½, мин": [
    "t½, min",
    "t½, min"
  ],
  "Площадь при t = 0": [
    "Area at t = 0",
    "Fläche bei t = 0"
  ],
  "Скорость, площадь/мин": [
    "Rate, area/min",
    "Rate, Fläche/min"
  ],
  "Среднее": [
    "Mean",
    "Mittelwert"
  ],
  "Позиции серии, например 1–18": [
    "Series positions, e.g. 1–18",
    "Positionen der Reihe, z. B. 1–18"
  ],
  "{n} окон": [
    "{n} windows",
    "{n} Fenster"
  ],
  "{n} окна": [
    "{n} windows",
    "{n} Fenster"
  ],
  "{n} окно": [
    "{n} window",
    "{n} Fenster"
  ],
  "Код пробы {n}": [
    "Sample code {n}",
    "Probencode {n}"
  ],
  "Позиции пробы {code}": [
    "Positions of sample {code}",
    "Positionen der Probe {code}"
  ],
  "Убрать пробу": [
    "Remove sample",
    "Probe entfernen"
  ],
  "Убрать пробу {code}": [
    "Remove sample {code}",
    "Probe {code} entfernen"
  ],
  "все позиции {range}: разбавление": [
    "positions {range}: dilution",
    "Positionen {range}: Verdünnung"
  ],
  "все сразу": [
    "apply to all",
    "für alle"
  ],
  "Множитель для всех позиций пробы; пустое значение снимает разбавление у всех.": [
    "Factor for all positions in this sample. Clear to remove dilution.",
    "Faktor für alle Positionen dieser Probe. Leer lassen, um die Verdünnung zu entfernen."
  ],
  "Разбавление для всех позиций пробы {code}": [
    "Dilution for all positions of {code}",
    "Verdünnung für alle Positionen von {code}"
  ],
  "Пробы появятся после определения серии.": [
    "Detect a series to see samples.",
    "Proben erscheinen nach Erkennung der Reihe."
  ],
  "m/z {m}. Время — по расписанию серии: (позиция − первая позиция пробы) × {s} с[; своё время реакции — у {custom}][; разбавление — у {dil}]. Точек: {n}[, исключено из подгонки: {ex}].": [
    "m/z {m}. Scheduled time = (position − first sample position) × {s} s[; custom times: {custom}][; dilution: {dil}]. Points: {n}[, excluded from fit: {ex}].",
    "m/z {m}. Planzeit = (Position − erste Probenposition) × {s} s[; eigene Zeiten: {custom}][; Verdünnung: {dil}]. Punkte: {n}[, ausgeschlossen: {ex}]."
  ],
  "{n} позиций": [
    "{n} positions",
    "{n} Positionen"
  ],
  "{n} позиции": [
    "{n} position",
    "{n} Position"
  ],
  "Не входит в подгонку. Щелчок — вернуть.": [
    "Excluded from fit. Click to restore.",
    "Ausgeschlossen. Klicken zum Wiederherstellen."
  ],
  "Щелчок — исключить из подгонки. Двойной щелчок — открыть окно.": [
    "Click to exclude from fit. Double-click to open the window.",
    "Klicken zum Ausschließen. Doppelklick öffnet das Fenster."
  ],
  "Градуировки пока нет.": [
    "No calibration yet.",
    "Noch keine Kalibrierung."
  ],
  "Веществ: {n}. Пересчитываются каналы {list}.": [
    "Compounds: {n}. Calibrated channels: {list}.",
    "Substanzen: {n}. Kalibrierte Kanäle: {list}."
  ],
  "Распознаны готовые коэффициенты: {n}.": [
    "Imported coefficients: {n}.",
    "Erkannte Koeffizienten: {n}."
  ],
  "Проверьте имена и каналы m/z, затем «Применить».": [
    "Check the names and m/z channels, then select “Apply”.",
    "Namen und m/z-Kanäle prüfen und dann „Übernehmen“ wählen."
  ],
  "{n} вещество": [
    "{n} compound",
    "{n} Substanz"
  ],
  "{n} вещества": [
    "{n} compounds",
    "{n} Substanzen"
  ],
  "{n} веществ": [
    "{n} compounds",
    "{n} Substanzen"
  ],
  "Данные": [
    "Data",
    "Daten"
  ]
});
// Dynamic messages and export fields.
I18n.add({"C, мкМ\tA (m/z 150)\tB (m/z 180)\n5\t1020000\t245000\n10\t1980000\t512000\n20\t4000000\t1010000": ["C, µM\tA (m/z 150)\tB (m/z 180)\n5\t1020000\t245000\n10\t1980000\t512000\n20\t4000000\t1010000", "C, µM\tA (m/z 150)\tB (m/z 180)\n5\t1020000\t245000\n10\t1980000\t512000\n20\t4000000\t1010000"],
  "степенная": ["power law", "Potenzfunktion"],
  "прямая": ["linear", "linear"],
  "доля от другого вещества": ["relative response", "relatives Ansprechverhalten"],
  "без весов": ["unweighted", "ungewichtet"],
  "вещество отсутствует в выбранной градуировке": ["compound missing from selected calibration", "Substanz fehlt in der gewählten Kalibrierung"],
  "циклическая ссылка между веществами": ["circular reference between compounds", "Zirkelbezug zwischen Substanzen"],
  "модель не задана": ["no model specified", "kein Modell angegeben"],
  ": у вещества «": [": compound “", ": Substanz „"],
  "» нет годной модели.": ["” has no valid model.", "“ hat kein gültiges Modell."],
  ": у источника поправки «": [": correction source “", ": Korrekturquelle „"],
  "» нет годной модели или канала.": ["” has no valid model or channel.", "“ hat kein gültiges Modell oder keinen gültigen Kanal."],
  "выберите вещество реакции для m/z": ["select the reaction compound for m/z", "Reaktionskomponente wählen für m/z"],
  "(список ниже)": ["(list below)", "(Liste unten)"],
  "у субстрата «": ["substrate “", "Substrat „"],
  "» нет годной модели": ["” has no valid model", "“ hat kein gültiges Modell"],
  "включён баланс масс, а у": ["mass balance enabled, but", "Massenbilanz aktiv, jedoch für"],
  "веществ «": ["compounds “", "Substanzen „"],
  "вещества «": ["compound “", "Substanz „"],
  "нет годной модели: задайте модель или уберите вещество": ["no valid model. Specify a model or remove the compound", "kein gültiges Modell. Modell angeben oder Substanz entfernen"],
  "нет ни одного вещества с годной моделью": ["no compound has a valid model", "keine Substanz mit gültigem Modell"],
  "концентрация до разбавления и баланса вне диапазона стандартов (": ["concentration before dilution correction and mass balance outside standard range (", "Konzentration vor Verdünnungskorrektur und Massenbilanz außerhalb des Kalibrierbereichs ("],
  "): экстраполяция": ["): extrapolation", "): Extrapolation"],
  "площадь вне диапазона площадей стандартов (": ["area outside standard area range (", "Fläche außerhalb des Flächenbereichs der Standards ("],
  "градуировка неточна: медиана отклонений точек": ["poor calibration, median point deviation", "ungenaue Kalibrierung, Median der Punktabweichungen"],
  "окно отмечено как фон": ["window marked as background", "Fenster als Hintergrund markiert"],
  "для схемы нужна позиция окна в пробе": ["this scheme requires the window position within the sample", "dieses Schema erfordert die Fensterposition in der Probe"],
  "вещество исключено из пробы": ["compound excluded from sample", "Substanz ausgeschlossen aus Probe"],
  "нет данных для пересчёта в позиции": ["no data for conversion at position", "keine Daten zur Umrechnung an Position"],
  "минус бланк позиции": ["minus blank at position", "abzüglich Blindwert an Position"],
  "фактор отклика пробы": ["sample response factor", "Ansprechfaktor der Probe"],
  "× разбавление": ["× dilution", "× Verdünnungsfaktor"],
  "баланс масс ×": ["mass balance ×", "Massenbilanz ×"],
  "Баланс:": ["Balance:", "Bilanz:"],
  "нет окна": ["missing window", "fehlendes Fenster"],
  "в той же позиции для поправки канала": ["at the same position for channel correction", "an derselben Position für die Kanalkorrektur"],
  "минус": ["minus", "minus"],
  "Первая позиция пробы": ["First position of sample", "Erste Position der Probe"],
  "(бланк и опорная точка схемы): с базой": ["(blank and reference point). Using baseline", "(Blindwert und Bezugspunkt). Mit Basislinie"],
  "этого окна концентрации пробы изменятся до": ["for this window changes sample concentrations by up to", "in diesem Fenster ändern sich die Konzentrationen um bis zu"],
  ", позиция": [", position", ", Position"],
  "Концентрация:": ["Concentration:", "Konzentration:"],
  "градуировка неточна": ["poor calibration", "ungenaue Kalibrierung"],
  "(исходно 0)": ["(initially 0)", "(anfangs 0)"],
  "Сдвиг границы на": ["Moving the boundary by", "Grenzverschiebung um"],
  "скана: изменение концентрации до": ["scans changes concentration by up to", "Scans ändert die Konzentration um bis zu"],
  "Граница в долине у второго максимума": ["Boundary in valley near second maximum", "Grenze im Tal am zweiten Maximum"],
  "Со вторым максимумом за границей": ["Including the second maximum beyond the boundary", "Mit dem zweiten Maximum außerhalb der Grenze"],
  ": концентрация": [": concentration", ": Konzentration"],
  "У первой позиции пробы": ["At the first position of sample", "An der ersten Position der Probe"],
  "(позиция": ["(position", "(Position"],
  ") база спорная: с базой «": [") the baseline is uncertain. With “", ") ist die Basislinie unsicher. Mit „"],
  "» там концентрация этого окна": ["” there, concentration in this window", "“ dort beträgt die Konzentration in diesem Fenster"],
  "С базой": ["With baseline", "Mit Basislinie"],
  "Старый формат .xls не читается. Сохраните книгу как .xlsx или скопируйте ячейки и вставьте их в поле.": ["Legacy .xls files are unsupported. Save as .xlsx or paste the cells into the field.", "Das alte .xls-Format wird nicht unterstützt. Als .xlsx speichern oder Zellen in das Feld einfügen."],
  "Файл:": ["File:", "Datei:"],
  "вещество": ["compound", "Substanz"],
  "вещества": ["compounds", "Substanzen"],
  "веществ": ["compounds", "Substanzen"],
  "Распознаны стандарты:": ["Standards detected:", "Erkannte Standards:"],
  ", концентрация в": [", concentration in", ", Konzentration in"],
  "единицах таблицы": ["table units", "Tabelleneinheiten"],
  ". Модель подберётся по точкам; точки можно исключить на графике.": [". The model will be fitted to the points. Click points on the plot to exclude them.", ". Das Modell wird an die Punkte angepasst. Punkte im Diagramm zum Ausschließen anklicken."],
  "Готовые коэффициенты:": ["Supplied coefficients:", "Vorgegebene Koeffizienten:"],
  "Распознаны готовые коэффициенты:": ["Coefficients detected:", "Erkannte Koeffizienten:"],
  "Взять": ["Use", "Übernehmen"],
  "Имя вещества": ["Compound name", "Substanzname"],
  "Канал вещества": ["Channel for compound", "Kanal für Substanz"],
  "точка": ["point", "Punkt"],
  "точки": ["points", "Punkte"],
  "точек": ["points", "Punkte"],
  "исключена": ["excluded", "ausgeschlossen"],
  "исключены": ["excluded", "ausgeschlossen"],
  "исключено": ["excluded", "ausgeschlossen"],
  "из подбора)": ["from fit)", "aus der Anpassung)"],
  ", C от": [", C from", ", C von"],
  "до": ["to", "bis"],
  "· степенная": ["· power law", "· Potenzfunktion"],
  "· тот же m/z, что у «": ["· same m/z as “", "· gleiches m/z wie „"],
  "»: после импорта выберите вещество реакции": ["”. Select the reaction compound after import", "“. Nach dem Import Reaktionskomponente wählen"],
  "(нет в файлах)": ["(not in files)", "(nicht in Dateien)"],
  "× отклик": ["× response", "× Ansprechfaktor"],
  "Отметьте хотя бы одно вещество.": ["Select at least one compound.", "Mindestens eine Substanz auswählen."],
  "Имена выбранных веществ должны различаться.": ["Selected compounds must have unique names.", "Die gewählten Substanzen müssen unterschiedliche Namen haben."],
  "Единицы таблиц различаются. Приведите их к одной единице или замените градуировку.": ["Table units differ. Use a common unit or replace the calibration.", "Tabelleneinheiten weichen ab. Einheit vereinheitlichen oder Kalibrierung ersetzen."],
  "Градуировка применена:": ["Calibration applied:", "Kalibrierung angewendet:"],
  ". Проверьте модели и каналы в таблице ниже.": [". Check models and channels below.", ". Modelle und Kanäle in der Tabelle unten prüfen."],
  "Откройте файл серии стандартов (кнопка «Открыть CDF»): серия определится и обработается сама. Затем вернитесь сюда.": ["Open the standards run with “Open CDF”. The series will be detected and processed automatically. Then return here.", "Standardreihe über „CDF öffnen“ laden. Die Serie wird automatisch erkannt und verarbeitet. Danach hierher zurückkehren."],
  "Позиций с окнами:": ["Positions with windows:", "Positionen mit Fenstern:"],
  ". Впишите концентрацию стандарта у каждой позиции (пустое — не стандарт)": [". Enter the standard concentration at each position (leave blank for other positions)", ". Standardkonzentration je Position eintragen (andere Positionen leer lassen)"],
  "или заполните уровнями ниже; столбец из Excel можно вставить в первую ячейку.": ["or fill from the levels below. Paste an Excel column into the first cell.", "oder mit den Stufen unten füllen. Eine Excel-Spalte kann in die erste Zelle eingefügt werden."],
  "В этом файле пока нет окон. Обработайте серию в основном окне.": ["No windows in this file yet. Process the series in the main window.", "Diese Datei hat noch keine Fenster. Serie im Hauptfenster verarbeiten."],
  "Концентрация,": ["Concentration,", "Konzentration,"],
  "Концентрация, позиция": ["Concentration at position", "Konzentration an Position"],
  "Введите неотрицательную концентрацию.": ["Enter a nonnegative concentration.", "Eine nicht negative Konzentration eingeben."],
  "Вставка отменена: есть некорректная или отрицательная концентрация.": ["Paste cancelled. Invalid or negative concentration.", "Einfügen abgebrochen. Ungültige oder negative Konzentration."],
  "Подобрать градуировку по": ["Fit calibration using", "Kalibrieren mit"],
  "стандарту": ["standard", "Standard"],
  "стандартам": ["standards", "Standards"],
  "Уровни — числа через пробел или «;», например 5 10 20 50 100.": ["Separate levels with spaces or “;”, e.g. 5 10 20 50 100.", "Stufen durch Leerzeichen oder „;“ trennen, z. B. 5 10 20 50 100."],
  "Последняя позиция заполнения выходит за пределы серии.": ["Last fill position exceeds series length.", "Letzte Füllposition liegt außerhalb der Serie."],
  "Заполнено позиций:": ["Positions filled:", "Gefüllte Positionen:"],
  "(с": ["(from", "(ab"],
  "-й, по": [", with", ", jeweils"],
  "подряд на уровень). Проверьте таблицу.": ["consecutive positions per level). Check the table.", "Positionen je Stufe). Tabelle prüfen."],
  "В позициях со стандартами нет окон.": ["No windows at standard positions.", "Keine Fenster an den Standardpositionen."],
  "Сначала выберите вещество для общего канала в таблице градуировки.": ["First choose a compound for the shared channel in the calibration table.", "Zuerst in der Kalibriertabelle eine Substanz für den gemeinsamen Kanal wählen."],
  "Единицы стандартов и текущей градуировки различаются.": ["Standard and calibration units differ.", "Einheiten von Standards und Kalibrierung weichen ab."],
  "Градуировка подобрана по стандартам файла": ["Calibration fitted to standards in file", "Kalibrierung anhand der Standards in Datei"],
  "для каналов": ["for channels", "für Kanäle"],
  ". Задайте имена веществ в таблице.": [". Enter compound names in the table.", ". Substanznamen in die Tabelle eintragen."],
  "Веществ:": ["Compounds:", "Substanzen:"],
  ". Концентрации не считаются:": [". Concentrations unavailable:", ". Keine Konzentrationsberechnung:"],
  ". Пересчитываются каналы": [". Channels converted", ". Umgerechnete Kanäle"],
  "Вещество реакции для m/z": ["Reaction compound for m/z", "Reaktionskomponente für m/z"],
  "· все файлы проекта": ["· all project files", "· alle Projektdateien"],
  "Выберите вещество": ["Choose a compound", "Substanz wählen"],
  "Для одного канала есть разные кривые. Выберите вещество для пересчёта концентраций.": ["Multiple curves for one channel. Select a compound for concentration calculation.", "Mehrere Kurven für einen Kanal. Substanz für die Konzentrationsberechnung wählen."],
  "Концентрации не считаются:": ["Concentrations unavailable:", "Keine Konzentrationsberechnung:"],
  "Вещество «": ["Compound “", "Substanz „"],
  "» уже есть.": ["” already exists.", "“ ist bereits vorhanden."],
  "Канал": ["Channel", "Kanal"],
  "подобрана по точкам": ["fitted to points", "an Punkte angepasst"],
  "по точкам": ["from points", "aus Punkten"],
  "Модель пересчитывается при исключении точек. Чтобы задать параметры числами, измените их в соседних полях.": ["Excluding points refits the model. Edit adjacent fields to set parameters manually.", "Bei Punktausschluss wird neu angepasst. Parameter in den benachbarten Feldern manuell setzen."],
  "· |RE| медиана": ["· median |RE|", "· Median |RE|"],
  "%, макс": ["%, max", "%, max."],
  "Точки плохо ложатся на модель (медиана отклонений больше 15 %): концентрации по ней ненадёжны. Проверьте стандарты, их окна и модель.": ["Poor fit (median deviation above 15 %). Concentrations are unreliable. Check standards, windows and model.", "Schlechte Anpassung (Median der Abweichungen über 15 %). Konzentrationen sind unzuverlässig. Standards, Fenster und Modell prüfen."],
  "подобрать по точкам": ["fit to points", "an Punkte anpassen"],
  "Диапазон стандартов,": ["Standard range,", "Kalibrierbereich,"],
  "ед.": ["a.u.", "a.u."],
  "от": ["from", "von"],
  "Диапазон": ["Range", "Bereich"],
  "Сохранить диапазон": ["Save range", "Bereich speichern"],
  "Введите обе границы: 0 ≤ нижняя < верхняя.": ["Enter both limits, 0 ≤ lower < upper.", "Beide Grenzen eingeben, 0 ≤ unten < oben."],
  "Убрать вещество": ["Remove compound", "Substanz entfernen"],
  "Убрать": ["Remove", "Entfernen"],
  "— число, например 1000 или 0,9.": ["must be a number, e.g. 1000 or 0.9.", "muss eine Zahl sein, z. B. 1000 oder 0,9."],
  "показатель степени": ["exponent", "Exponent"],
  "наклон: A = a · C + b": ["slope: A = a · C + b", "Steigung: A = a · C + b"],
  "отрезок при C = 0": ["intercept at C = 0", "Achsenabschnitt bei C = 0"],
  "вес": ["weight", "Gewicht"],
  "Вес точек прямой": ["Linear fit weights", "Gewichtung der Geraden"],
  "Веса взвешенного МНК: 1/C² выравнивает вклад низких и высоких концентраций (обычно для LC–MS)": ["Weighted least squares. 1/C² balances low and high concentrations (common in LC–MS)", "Gewichtete kleinste Quadrate. 1/C² gleicht niedrige und hohe Konzentrationen aus (üblich bei LC–MS)"],
  "отклик этого вещества на единицу концентрации относительно выбранного (например, подобранный по балансу масс)": ["response per concentration unit relative to selected compound (e.g. estimated by mass balance)", "Ansprechen je Konzentrationseinheit relativ zur gewählten Substanz (z. B. aus der Massenbilanz)"],
  "Относительно какого вещества": ["Reference compound", "Bezugssubstanz"],
  "»: точки — стандарты, линия — модель": ["”. Points show standards, line shows model", "“. Punkte zeigen Standards, Linie zeigt Modell"],
  "(не подобрана).": ["(not fitted).", "(nicht angepasst)."],
  "Щелчок по точке исключает её из подбора или возвращает; при наведении — найденная по модели концентрация и отклонение RE.": ["Click a point to exclude or restore it. Hover for the back-calculated concentration and relative error RE.", "Punkt anklicken zum Ausschließen oder Wiederaufnehmen. Bei Mauszeigerkontakt erscheinen rückgerechnete Konzentration und relativer Fehler RE."],
  "» задано числами, точек стандартов нет.": ["” uses supplied parameters. No standard points.", "“ verwendet vorgegebene Parameter. Keine Standardpunkte."],
  "концентрация,": ["concentration,", "Konzentration,"],
  "· логарифмические оси": ["· logarithmic axes", "· logarithmische Achsen"],
  "площадь,": ["area,", "Fläche,"],
  "× с": ["× s", "× s"],
  "· площадь": ["· area", "· Fläche"],
  "· позиция": ["· position", "· Position"],
  "По модели": ["Model prediction", "Modellwert"],
  "Исключена. Щелчок — вернуть.": ["Excluded. Click to restore.", "Ausgeschlossen. Zum Wiederaufnehmen anklicken."],
  "Щелчок — исключить из подбора.": ["Click to exclude from fit.", "Zum Ausschließen anklicken."],
  "Сначала задайте вещества.": ["Define compounds first.", "Zuerst Substanzen festlegen."],
  "Бланк — первая позиция пробы (t = 0) вычитается у:": ["Subtract the first sample position (blank, t = 0) for:", "Erste Probenposition (Blindwert, t = 0) abziehen für:"],
  "Нормировать на субстрат": ["Normalize to substrate", "Auf Substrat normieren"],
  "Субстрат": ["Substrate", "Substrat"],
  "в первой позиции пробы": ["at first sample position", "an erster Probenposition"],
  "Концентрация субстрата в первой позиции": ["Substrate concentration at first position", "Substratkonzentration an erster Position"],
  "Концентрация субстрата — число больше нуля.": ["Substrate concentration must be positive.", "Substratkonzentration muss positiv sein."],
  "Фактор отклика пробы = площадь субстрата в первой позиции / площадь, которую по градуировке даёт заданная концентрация. Все площади пробы делятся на него — так снимаются различия инъекции и дня между пробами.": ["Sample response factor = substrate area at the first position / calibrated area at the specified concentration. All sample areas are divided by this factor to correct for injection and day-to-day variation.", "Ansprechfaktor der Probe = Substratfläche an erster Position / Kalibrierfläche bei angegebener Konzentration. Alle Probenflächen werden durch diesen Faktor geteilt, um Injektions- und Tagesschwankungen auszugleichen."],
  "Баланс масс": ["Mass balance", "Massenbilanz"],
  "Баланс масс: сумма веществ в каждой позиции =": ["Mass balance: sum of concentrations at each position =", "Massenbilanz: Summe der Konzentrationen je Position ="],
  "Сумма веществ": ["Sum of concentrations", "Summe der Konzentrationen"],
  "Сумма — число больше нуля.": ["The sum must be positive.", "Die Summe muss positiv sein."],
  "Поправка на вклад другого канала (например, изотопный пик соседнего вещества: из площади одного вещества вычесть долю площади другого):": ["Correct for another channel (e.g. subtract a fraction of another compound’s area to account for its isotope peak):", "Beitrag eines anderen Kanals korrigieren (z. B. für einen Isotopenpeak einen Anteil der Fläche einer anderen Substanz abziehen):"],
  "из «": ["from “", "von „"],
  "» вычесть": ["” subtract", "“ abziehen"],
  "Множитель поправки": ["Correction factor", "Korrekturfaktor"],
  "Доля площади другого вещества; можно дробью, например 1/100": ["Fraction of the other compound’s area, e.g. 1/100", "Flächenanteil der anderen Substanz, z. B. 1/100"],
  "× площадь": ["× area", "× Fläche"],
  "Источник поправки": ["Correction source", "Korrekturquelle"],
  "Множитель — число, например 0,01 или 1/100.": ["Enter a factor, e.g. 0.01 or 1/100.", "Faktor eingeben, z. B. 0,01 oder 1/100."],
  "Убрать поправку": ["Remove correction", "Korrektur entfernen"],
  "Вещество для новой поправки": ["Compound for new correction", "Substanz für neue Korrektur"],
  "＋ Поправка": ["＋ Correction", "＋ Korrektur"],
  "Не считать в пробе (например, вещество добавлено как ингибитор) — файл": ["Exclude from sample (e.g. compound added as inhibitor) — file", "Aus Probe ausschließen (z. B. als Inhibitor zugesetzt) — Datei"],
  "В «Градуировке» выберите вещество для m/z": ["In Calibration select the compound for m/z", "In der Kalibrierung Substanz wählen für m/z"],
  "Показывать концентрации вместо площадей: подписи окон на графике и кинетика": ["Show concentrations instead of areas in window labels and kinetics", "Konzentrationen statt Flächen in Fensterbeschriftungen und Kinetik anzeigen"],
  "Для m/z": ["For m/z", "Für m/z"],
  "в градуировке нет вещества — показываются площади": ["no compound in calibration. Showing areas", "keine kalibrierte Substanz. Flächen werden angezeigt"],
  "Некорректная градуировка в файле разметки.": ["Invalid calibration in annotation file.", "Ungültige Kalibrierung in der Markierungsdatei."],
  "Пересчёт в концентрацию": ["Concentration conversion", "Umrechnung in Konzentration"],
  "Вставьте таблицу в поле (Ctrl+V или ⌘V).": ["Paste a table into the field (Ctrl+V or ⌘V).", "Tabelle in das Feld einfügen (Strg+V oder ⌘V)."],
  "Коэффициенты скопированы: их можно вставить в Excel или в «Вставить таблицу» другого проекта.": ["Coefficients copied. Paste into Excel or use Paste table in another project.", "Koeffizienten kopiert. In Excel oder über „Tabelle einfügen“ in ein anderes Projekt übernehmen."],
  "Буфер обмена недоступен — коэффициенты сохранены файлом.": ["Clipboard unavailable. Coefficients saved to file.", "Zwischenablage nicht verfügbar. Koeffizienten als Datei gespeichert."],
  "Удалить градуировку? Площади и разметка не изменятся. Отменить можно кнопкой «Отменить».": ["Remove calibration? Areas and annotations will be preserved. You can undo this action.", "Kalibrierung entfernen? Flächen und Markierungen bleiben erhalten. Die Aktion lässt sich rückgängig machen."],
  "Неизвестная модель:": ["Unknown model:", "Unbekanntes Modell:"],
  ": на m/z": [": for m/z", ": für m/z"],
  "выберите одно вещество реакции.": ["select one reaction compound.", "eine Reaktionskomponente wählen."],
  ": не задан канал m/z.": [": missing m/z channel.", ": m/z-Kanal fehlt."],
  ": у степенной модели p1 и p2 должны быть больше нуля.": [": power law requires positive p1 and p2.", ": Potenzfunktion erfordert positive p1 und p2."],
  ": у прямой наклон a > 0 и число b.": [": linear model requires slope a > 0 and numeric b.", ": Gerade erfordert Steigung a > 0 und numerisches b."],
  ": относительный отклик k > 0 к веществу со своей градуировкой.": [": relative response k > 0 requires a calibrated reference.", ": relatives Ansprechen k > 0 benötigt eine kalibrierte Referenz."],
  ": модель должна быть power, linear или relative.": [": model must be power, linear or relative.", ": Modell muss power, linear oder relative sein."],
  ": не задан канал-источник поправки.": [": correction source channel missing.", ": Quellkanal der Korrektur fehlt."],
  "Субстрат: нужно вещество из списка и начальная концентрация > 0.": ["Substrate requires a listed compound and initial concentration > 0.", "Substrat erfordert eine gelistete Substanz und Anfangskonzentration > 0."],
  "Баланс масс: сумма должна быть больше нуля.": ["Mass balance requires a positive total.", "Massenbilanz erfordert eine positive Summe."],
  "В первой пробе серии нет площади субстрата": ["No substrate area in the first sample of the series", "Keine Substratfläche in der ersten Probe der Serie"],
  ": фактор отклика не определить.": [": response factor unavailable.", ": Ansprechfaktor nicht bestimmbar."],
  "Модель субстрата при начальной концентрации не даёт положительного конечного фактора отклика.": ["Substrate model gives no finite positive response factor at the initial concentration.", "Das Substratmodell ergibt bei Anfangskonzentration keinen endlichen positiven Ansprechfaktor."],
  ": отсутствует бланк первой позиции": [": missing blank at first position", ": Blindwert an erster Position fehlt"],
  ": площадь не выше бланка": [": area at or below blank", ": Fläche höchstens gleich Blindwert"],
  "Баланс: сумма по неполному набору измеренных веществ": ["Balance based on an incomplete set of measured compounds", "Bilanz aus unvollständigem Satz gemessener Substanzen"],
  "Для степенной модели нужно не меньше 3 точек при двух разных концентрациях (C > 0, площадь > 0).": ["Power law requires at least 3 points at two distinct concentrations (C > 0, area > 0).", "Potenzfunktion erfordert mindestens 3 Punkte bei zwei verschiedenen Konzentrationen (C > 0, Fläche > 0)."],
  "Площадь не растёт с концентрацией: степенная модель не подходит.": ["Area does not increase with concentration. Power law unsuitable.", "Fläche steigt nicht mit der Konzentration. Potenzfunktion ungeeignet."],
  "Для прямой нужно не меньше 3 точек при двух разных концентрациях": ["Linear fit requires at least 3 points at two different concentrations", "Gerade erfordert mindestens 3 Punkte bei zwei verschiedenen Konzentrationen"],
  "(C > 0 при весах).": ["(C > 0 with weights).", "(C > 0 bei Gewichtung)."],
  "Наклон прямой не положительный: площадь не растёт с концентрацией.": ["Nonpositive slope. Area does not increase with concentration.", "Steigung nicht positiv. Fläche steigt nicht mit der Konzentration."],
  ": нет параметров модели — строка пропущена.": [": missing model parameters. Row skipped.", ": Modellparameter fehlen. Zeile übersprungen."],
  ": неполный набор параметров.": [": incomplete parameter set.", ": unvollständiger Parametersatz."],
  "» (строка": ["” (row", "“ (Zeile"],
  ") — похоже на кинетику: время в столбце «": [") looks like kinetics. Time in column “", ") wirkt wie Kinetik. Zeit in Spalte „"],
  "» меняется от строки к строке.": ["” varies between rows.", "“ variiert je Zeile."],
  "Взята площадь «": ["Using area “", "Verwendete Fläche „"],
  "» (уже с учётом разбавления, как в таблице), а не исходная.": ["” (already dilution-corrected as supplied) instead of raw area.", "“ (laut Tabelle bereits verdünnungskorrigiert) statt Rohfläche."],
  "В таблице есть столбец разбавления: площади взяты как есть. Если стандарты разводили перед вводом, дайте введённую концентрацию (C ÷ разбавление) или площадь × разбавление.": ["Dilution column detected. Areas used as supplied. For standards diluted before injection, enter injected concentration (C ÷ dilution factor) or area × dilution factor.", "Verdünnungsspalte erkannt. Flächen unverändert übernommen. Bei vor Injektion verdünnten Standards injizierte Konzentration (C ÷ Verdünnungsfaktor) oder Fläche × Verdünnungsfaktor angeben."],
  "мин": ["min", "min"],
  "Столбец": ["Column", "Spalte"],
  "Точки с 0 в столбце «": ["Points with 0 in column “", "Punkte mit 0 in Spalte „"],
  "» не участвуют в подборе (вернуть — щелчком по точке на графике).": ["” are excluded from the fit (click a point to restore it).", "“ sind ausgeschlossen (zum Wiederaufnehmen Punkt anklicken)."],
  "В таблице есть логарифмы (ln) — подбирается степенная модель A = p1·C^p2 по ln–ln, как в таблице; другую можно выбрать в таблице веществ.": ["Logarithms (ln) detected. Fitting A = p1·C^p2 on ln–ln axes. Change the model in the compound table.", "Logarithmen (ln) erkannt. Anpassung von A = p1·C^p2 auf ln–ln-Achsen. Modell in der Substanztabelle änderbar."],
  "В блоках разные единицы концентрации (": ["Different concentration units across blocks (", "Unterschiedliche Konzentrationseinheiten in den Blöcken ("],
  "): взята": ["). Using", "). Verwendet wird"],
  ". Приведите их к одной.": [". Convert to a common unit.", ". Auf eine gemeinsame Einheit umrechnen."],
  "Единица концентрации в заголовке не указана — задайте её.": ["No concentration unit in header. Specify one.", "Konzentrationseinheit fehlt im Kopf. Bitte angeben."],
  ": на листе есть и точки стандартов, и готовые коэффициенты — взяты точки, модель подберётся по ним.": [": both standards and coefficients found. Fitting the standard points.", ": Standards und Koeffizienten gefunden. Anpassung an die Standardpunkte."],
  "Из таблицы коэффициентов:": ["From coefficient table:", "Aus Koeffiziententabelle:"],
  ": в таблице есть фон (": [": background in table (", ": Hintergrund in Tabelle ("],
  "), приложение его не вычитает — проверьте, нужен ли он.": [") is not subtracted. Check whether subtraction is required.", ") wird nicht abgezogen. Prüfen, ob ein Abzug erforderlich ist."],
  ": в строке есть и степенная, и прямая модель — взята степенная (сменить можно в таблице веществ).": [": both power and linear models supplied. Power selected. Change in the compound table.", ": Potenzfunktion und Gerade angegeben. Potenzfunktion gewählt. In der Substanztabelle änderbar."],
  "Таблица не распознана. Нужна строка заголовков: столбец концентрации («C, мкМ» или «Концентрация») и столбцы площадей": ["Table not recognized. Include a header with concentration (“C, µM” or “Concentration”) and area columns", "Tabelle nicht erkannt. Kopfzeile mit Konzentration („C, µM“ oder „Konzentration“) und Flächenspalten"],
  "по веществам — или готовые коэффициенты («Вещество | m/z | p1 | p2 …», «p1_A | 1000»).": ["for each compound or supply coefficients (“Compound | m/z | p1 | p2 …”, “p1_A | 1000”).", "je Substanz oder Koeffizienten angeben („Substanz | m/z | p1 | p2 …“, „p1_A | 1000“)."],
  "Пропущено:": ["Skipped:", "Übersprungen:"],
  "Если градуировка на другом листе книги — выберите его в списке листов.": ["If calibration is on another sheet, select it from the list.", "Bei Kalibrierung auf einem anderen Blatt dieses aus der Liste wählen."],
  "Относительно": ["Relative to", "Relativ zu"],
  "Бланк": ["Blank", "Blindwert"],
  "относительная": ["relative", "relativ"],
  "да": ["yes", "ja"],
  "Код пробы": ["Sample code", "Probencode"],
  "Позиции пробы": ["Sample positions", "Probenpositionen"],
  "Позиции пробы — номер или диапазон, например 1–18.": ["Enter a position or range, e.g. 1–18.", "Position oder Bereich eingeben, z. B. 1–18."],
  "окно": ["window", "Fenster"],
  "окна": ["windows", "Fenster"],
  "окон": ["windows", "Fenster"],
  "Изменение быстрее шага серии: k и t½ не определяются.": ["Change faster than sampling interval. Cannot determine k or t½.", "Änderung schneller als das Messintervall. k und t½ nicht bestimmbar."],
  "Площадь растёт примерно до": ["Area increases until about", "Fläche steigt bis etwa"],
  "мин, затем падает — так ведёт себя промежуточный продукт;": ["min and then decreases, as for an intermediate.", "min und fällt dann wie bei einem Zwischenprodukt."],
  "одна экспонента это не описывает. Чтобы оценить спад, исключите точки до максимума.": ["A single exponential cannot describe this. Exclude points before the maximum to estimate decay.", "Eine einzelne Exponentialfunktion beschreibt dies nicht. Für die Abklingphase Punkte vor dem Maximum ausschließen."],
  "Площадь падает примерно до": ["Area decreases until about", "Fläche fällt bis etwa"],
  "мин, затем растёт — одна экспонента это не описывает.": ["min and then increases. A single exponential cannot describe this.", "min und steigt dann. Eine einzelne Exponentialfunktion beschreibt dies nicht."],
  "Изгиба нет: на этом интервале изменение почти линейное, k и t½ не определяются. Попробуйте модель «прямая».": ["No curvature. Change is nearly linear in this interval. Cannot determine k or t½. Try a linear model.", "Keine Krümmung. Verlauf im Intervall nahezu linear. k und t½ nicht bestimmbar. Gerade versuchen."],
  "Экспонента не определяется: ход площади не похож ни на экспоненту к плато, ни на прямую. Посмотрите на график;": ["No exponential fit. Area follows neither an exponential approach to a plateau nor a straight line. Inspect the plot.", "Keine exponentielle Anpassung. Fläche zeigt weder exponentielle Annäherung an ein Plateau noch linearen Verlauf. Diagramm prüfen."],
  "при необходимости исключите часть точек или выберите «без модели».": ["If appropriate, exclude some points or select no model.", "Gegebenenfalls Punkte ausschließen oder kein Modell wählen."],
  "концентрация": ["concentration", "Konzentration"],
  "площадь × разбавление,": ["area × dilution factor,", "Fläche × Verdünnungsfaktor,"],
  "× с ·": ["× s ·", "× s ·"],
  "остатки:": ["residuals:", "Residuen:"],
  "площадь": ["area", "Fläche"],
  "− модель": ["− model", "− Modell"],
  "(задано)": ["(manual)", "(manuell)"],
  "Площадь": ["Area", "Fläche"],
  "C при t = 0,": ["C at t = 0,", "C bei t = 0,"],
  "Скорость,": ["Rate,", "Rate,"],
  "/мин": ["/min", "/min"],
  "Учитывать": ["Include", "Einbeziehen"],
  "в среднем": ["in mean", "im Mittelwert"],
  "из": ["of", "von"],
  "Разброс согласуется с погрешностями подгонки (p =": ["Scatter consistent with fit uncertainties (p =", "Streuung mit Anpassungsunsicherheiten vereinbar (p ="],
  "Разброс больше, чем дают погрешности подгонки (p": ["Scatter exceeds fit uncertainties (p", "Streuung übersteigt Anpassungsunsicherheiten (p"],
  "): пробы различаются, или стоит проверить окна.": ["). Samples differ or windows need checking.", "). Proben unterscheiden sich oder Fenster sollten geprüft werden."],
  "— среднее ± СО между пробами, n =": ["— mean ± SD across samples, n =", "— Mittelwert ± SD über Proben, n ="],
  "мин⁻¹, t½ =": ["min⁻¹, t½ =", "min⁻¹, t½ ="],
  "Разбавление": ["Dilution factor", "Verdünnungsfaktor"],
  "Время — «2:30» (мин:с) или «2,5» (мин).": ["Enter time as “2:30” (min:s) or “2.5” (min).", "Zeit als „2:30“ (min:s) oder „2,5“ (min) eingeben."],
  "Разбавление — число больше нуля, например 1,111 или 10/9.": ["Enter a positive dilution factor, e.g. 1.111 or 10/9.", "Positiven Verdünnungsfaktor eingeben, z. B. 1,111 oder 10/9."],
  "Вставка не выполнена: строка": ["Paste failed. Row", "Einfügen fehlgeschlagen. Zeile"],
  "») не распознана.": ["”) not recognized.", "“) nicht erkannt."],
  "Вставлено значений:": ["Values pasted:", "Eingefügte Werte:"],
  "(позиции": ["(positions", "(Positionen"],
  "; лишние строки (": [". Extra rows (", ". Überzählige Zeilen ("],
  ") не поместились.": [") did not fit.", ") passen nicht mehr."],
  ": разбавление": [": dilution factor", ": Verdünnungsfaktor"],
  "Разбавление для всех позиций пробы": ["Dilution factor for all positions of sample", "Verdünnungsfaktor für alle Positionen der Probe"],
  "позиции": ["positions", "Positionen"],
  "позиций": ["positions", "Positionen"],
  ". Время — по расписанию серии: (позиция − первая позиция пробы) ×": [". Scheduled time = (position − first sample position) ×", ". Planzeit = (Position − erste Probenposition) ×"],
  "с": ["s", "s"],
  "; своё время реакции — у": [", custom reaction times at", ", eigene Reaktionszeiten bei"],
  "; разбавление — у": [", dilution at", ", Verdünnung bei"],
  "Точек:": ["Points:", "Punkte:"],
  ", исключено из подгонки:": [", excluded from fit:", ", von Anpassung ausgeschlossen:"],
  "В пробах пока нет окон этого канала.": ["No windows for this channel in the samples yet.", "Noch keine Fenster für diesen Kanal in den Proben."],
  "Исходный CDF": ["Source CDF", "Quell-CDF"],
  "Позиции": ["Positions", "Positionen"],
  "Точек в подгонке": ["Points fitted", "Verwendete Punkte"],
  "Исключённые позиции": ["Excluded positions", "Ausgeschlossene Positionen"],
  "Поправки": ["Corrections", "Korrekturen"],
  "Величина": ["Quantity", "Messgröße"],
  "СО b0": ["SD b0", "SD b0"],
  "v, величина/мин": ["v, quantity/min", "v, Messgröße/min"],
  "СО v": ["SD v", "SD v"],
  "k, 1/мин": ["k, 1/min", "k, 1/min"],
  "СО k": ["SD k", "SD k"],
  "СО t½": ["SD t½", "SD t½"],
  "Примечание": ["Note", "Hinweis"],
  "своё время:": ["custom time:", "eigene Zeit:"],
  "разбавление:": ["dilution:", "Verdünnung:"],
  "Позиция в серии": ["Series position", "Serienposition"],
  "Время от начала пробы, мин": ["Time from sample start, min", "Zeit seit Probenbeginn, min"],
  "Источник времени": ["Time source", "Zeitquelle"],
  "Площадь × разбавление": ["Area × dilution factor", "Fläche × Verdünnungsfaktor"],
  "задано": ["manual", "manuell"],
  "расписание": ["schedule", "Zeitplan"],
  "Пробы предложены по имени файла:": ["Samples suggested from filename:", "Probenvorschlag aus Dateinamen:"],
  ". Проверьте позиции.": [". Check positions.", ". Positionen prüfen."],
  "Проба 1": ["Sample 1", "Probe 1"],
  "Для подгонки нужно не меньше 4 точек.": ["At least 4 points required for fitting.", "Mindestens 4 Punkte zur Anpassung erforderlich."],
  "Нужны точки хотя бы в трёх разных моментах времени.": ["At least three distinct time points required.", "Mindestens drei verschiedene Messzeiten erforderlich."],
  "Все площади одинаковы — изменения во времени нет.": ["All areas equal. No change over time.", "Alle Flächen gleich. Keine zeitliche Änderung."],
  "Экспонента не определяется по этим точкам.": ["Cannot determine an exponential from these points.", "Exponentialfunktion aus diesen Punkten nicht bestimmbar."],
  "Для прямой нужно не меньше 3 точек.": ["Linear fit requires at least 3 points.", "Gerade erfordert mindestens 3 Punkte."],
  "Нужны точки хотя бы в двух разных моментах времени.": ["At least two distinct time points required.", "Mindestens zwei verschiedene Messzeiten erforderlich."],
  "Некорректное описание проб в файле разметки.": ["Invalid samples in annotation file.", "Ungültige Proben in der Markierungsdatei."],
  "Некорректное описание проб в строке": ["Invalid sample data in row", "Ungültige Probendaten in Zeile"],
  "Этот браузер не умеет распаковывать .xlsx. Скопируйте ячейки из Excel и вставьте их в поле.": ["This browser cannot decompress .xlsx. Paste the cells from Excel.", "Dieser Browser kann .xlsx nicht entpacken. Zellen aus Excel einfügen."],
  "Файл не похож на .xlsx (нет оглавления ZIP). Старый формат .xls не читается — сохраните книгу как .xlsx или скопируйте ячейки.": ["Invalid .xlsx (ZIP directory missing). Save legacy .xls as .xlsx or paste cells.", "Ungültige .xlsx-Datei (ZIP-Verzeichnis fehlt). Alte .xls als .xlsx speichern oder Zellen einfügen."],
  "Неизвестный способ сжатия в .xlsx (": ["Unknown .xlsx compression method (", "Unbekanntes .xlsx-Kompressionsverfahren ("],
  "ИСТИНА": ["TRUE", "WAHR"],
  "ЛОЖЬ": ["FALSE", "FALSCH"],
  "В файле нет книги Excel (xl/workbook.xml).": ["Missing Excel workbook (xl/workbook.xml).", "Excel-Arbeitsmappe fehlt (xl/workbook.xml)."],
  "Лист": ["Sheet", "Blatt"],
  "В книге не найдено листов.": ["No sheets found in workbook.", "Keine Arbeitsblätter gefunden."],
  "база спорная: с базой «": ["uncertain baseline. With “", "unsichere Basislinie. Mit „"],
  "» площадь": ["” area", "“ Fläche"],
  ", вероятно, верна": ["is likely correct", "ist wahrscheinlich korrekt"],
  "она": ["it", "sie"],
  "текущая": ["current", "aktuell"],
  "Статус сохранён. Дальше в этом фильтре окон нет.": ["Status saved. No further windows in this filter.", "Status gespeichert. Keine weiteren Fenster in diesem Filter."],
  "Фиолетовый пунктир:": ["Purple dashes:", "Violett gestrichelt:"],
  "с.": ["s.", "s."],
  "к текущей).": ["relative to current).", "gegenüber aktuell)."],
  "Расширение границ на": ["Extending boundaries by", "Erweiterung der Grenzen um"],
  "скана меняет её на": ["scans changes it by", "Scans ändert sie um"],
  "Замечания:": ["Notes:", "Hinweise:"],
  "скана:": ["scans:", "Scans:"],
  "% площади.": ["% of area.", "% der Fläche."],
  "База спорная: сейчас «": ["Uncertain baseline. Currently “", "Unsichere Basislinie. Aktuell „"],
  "». Площадь с базой «уровень фона» —": ["”. Area with background level —", "“. Fläche mit Hintergrundniveau —"],
  ", «прямая через границы» —": [", straight line between boundaries —", ", Gerade zwischen Grenzen —"],
  ", «срез по хвосту соседа» —": [", exponential skim —", ", exponentielle Abtrennung —"],
  "Площадь с одной из баз не больше нуля: край окна, похоже, лежит на склоне другого пика, и базы этот склон не отделяют. Площадь приблизительна; при возможности сдвиньте границу к фону.": ["One baseline gives a nonpositive area. A boundary may lie on another peak’s slope that the baselines cannot separate. Area is approximate. Move the boundary to background if possible.", "Eine Basislinie ergibt eine nicht positive Fläche. Eine Grenze liegt wohl auf einer nicht abgetrennten Nachbarflanke. Fläche nur geschätzt. Grenze möglichst zum Hintergrund verschieben."],
  "За": ["Beyond the", "Hinter der"],
  "правой": ["right", "rechten"],
  "левой": ["left", "linken"],
  "границей сигнал опускается к фону: окно, похоже, обрезает": ["boundary the signal drops to background. The window may truncate the", "Grenze fällt das Signal zum Hintergrund. Das Fenster beschneidet vermutlich den"],
  "хвост": ["tail", "Ausläufer"],
  "начало": ["front", "Anstieg"],
  "этого пика. Ближе, вероятно, уровень фона; точнее — раздвинуть границу до фона.": ["of this peak. Background level may be closer. Extend the window to background for better accuracy.", "dieses Peaks. Das Hintergrundniveau ist vermutlich günstiger. Grenze möglichst zum Hintergrund verschieben."],
  "Граница в долине у соседнего пика: ближе, вероятно, уровень фона — это разделение перпендикуляром из долины, при котором потери и захваты соседей почти гасятся.": ["Boundary in a valley next to another peak. Background level is likely closer. A vertical split at the valley tends to balance losses and contributions from adjacent peaks.", "Grenze im Tal neben einem Nachbarpeak. Das Hintergrundniveau ist vermutlich günstiger. Ein Lot im Tal gleicht Verluste und Beiträge benachbarter Peaks weitgehend aus."],
  "Пик сидит на": ["Peak on the", "Peak auf der"],
  "фронте": ["rising edge", "steigenden Flanke"],
  "хвосте": ["tail", "abfallenden Flanke"],
  "соседнего пика с хвостом: уровень фона захватывает этот хвост (площадь завышена), прямая через границы срезает сам пик (занижена).": ["of a tailing peak. Background level includes its tail and overestimates area. A straight line cuts into the peak and underestimates area.", "eines Nachbarpeaks mit Tailing. Das Hintergrundniveau erfasst dessen Ausläufer und überschätzt die Fläche. Eine Gerade schneidet den Peak an und unterschätzt sie."],
  "Ближе, вероятно, срез по хвосту соседа — экспонента через сигнал на границах окна к уровню фона, как принято для таких пиков (exponential skim).": ["An exponential skim is likely closer. It passes through the signal at both boundaries towards background level.", "Eine exponentielle Abtrennung ist vermutlich günstiger. Die Kurve verläuft durch beide Randwerte zum Hintergrundniveau."],
  "Точной площади здесь нет ни у одного способа: в проверке на синтетических пиках срез занижал площадь маленького пика на хвосте в среднем на 11 % (у 5 % окон — больше чем на 30 %), а уровень фона завышал её почти вдвое.": ["No method gives an exact area here. On synthetic peaks, skimming underestimated the small peak on a tail by 11 % on average (by over 30 % in 5 % of windows), while background level nearly doubled its area.", "Keine Methode liefert hier die exakte Fläche. Bei synthetischen Peaks unterschätzte die Abtrennung den kleinen Peak im Ausläufer im Mittel um 11 % (bei 5 % der Fenster um über 30 %). Das Hintergrundniveau ergab fast die doppelte Fläche."],
  "границей сигнал к фону не возвращается": ["boundary the signal does not return to background", "Grenze kehrt das Signal nicht zum Hintergrund zurück"],
  "и растёт выпукло, как спад большого соседнего пика. Ближе, вероятно, срез по хвосту соседа (экспонента к уровню фона; если фон рядом дрейфует, задайте уровень вручную).": ["and curves upwards like the decay of a large adjacent peak. Consider exponential skimming towards background. Set the level manually if background drifts.", "und steigt konvex wie die abfallende Flanke eines großen Nachbarpeaks. Exponentielle Abtrennung zum Hintergrund erwägen. Bei Drift Niveau manuell setzen."],
  ", подъём почти линейный: похоже на дрейф фона. Ближе, вероятно, прямая через границы.": [", rising almost linearly. Likely background drift. A straight line may be closer.", ", der Anstieg ist fast linear. Vermutlich Hintergrunddrift. Eine Gerade kann günstiger sein."],
  "Край окна не на фоне. Если там хвост этого же пика, ближе обычно уровень фона; если дрейф или склон соседа — прямая через границы.": ["Boundary above background. Use background level for the same peak’s tail or a straight line for drift or a neighboring slope.", "Grenze außerhalb des Hintergrunds. Bei eigenem Ausläufer Hintergrundniveau erwägen, bei Drift oder Nachbarflanke eine Gerade."],
  "после": ["after", "nach"],
  "вершины (": ["apex (", "Maximum ("],
  "с): граница в долине (": ["s). A valley boundary (", "s). Eine Talgrenze ("],
  "с) меняет площадь на": ["s) changes area by", "s) ändert die Fläche um"],
  "Пики сильно перекрыты (долина выше 10 % высоты).": ["Strong overlap (valley above 10 % of peak height).", "Starke Überlappung (Tal höher als 10 % der Peakhöhe)."],
  "Пики почти разделены.": ["Peaks nearly resolved.", "Peaks nahezu getrennt."],
  "Если это то же вещество или пики решено считать вместе — оставьте, если другое — граница в долине; решите одинаково для всего канала (фильтр «Второй максимум»).": ["Keep together for the same compound or joint integration. Otherwise split at the valley. Decide consistently across the channel (Second maximum filter).", "Bei derselben Substanz oder gemeinsamer Integration zusammenlassen. Sonst im Tal trennen. Im gesamten Kanal einheitlich entscheiden (Filter „Zweites Maximum“)."],
  "Второй максимум сразу за": ["Second maximum just beyond the", "Zweites Maximum unmittelbar am"],
  "концом": ["end", "Ende"],
  "началом": ["start", "Anfang"],
  "окна (": ["of the window (", "des Fensters ("],
  "с), пик к фону между ними не возвращается: если включить его (граница": ["s). Signal stays above background between peaks. Including it (boundary", "s). Signal bleibt dazwischen über dem Hintergrund. Einschluss (Grenze"],
  "с), площадь изменится на": ["s) changes area by", "s) ändert die Fläche um"],
  ". Пики сильно перекрыты. Если это то же вещество или пики решено считать вместе — включите; решите одинаково для всего канала (фильтр «Второй максимум»).": [". Strong overlap. Include for the same compound or joint integration. Decide consistently across the channel (Second maximum filter).", ". Starke Überlappung. Bei derselben Substanz oder gemeinsamer Integration einschließen. Im gesamten Kanal einheitlich entscheiden (Filter „Zweites Maximum“)."],
  "RT относительно m/z": ["RT relative to m/z", "RT relativ zu m/z"],
  "RT относительно центра окна": ["RT relative to window center", "RT relativ zur Fenstermitte"],
  ", обычно": [", typically", ", üblich"],
  ", допуск ±": [", tolerance ±", ", Toleranz ±"],
  "Границы:": ["Boundaries:", "Grenzen:"],
  "авто · m/z": ["auto · m/z", "automatisch · m/z"],
  "центр окна": ["window center", "Fenstermitte"],
  "Принять уверенные ·": ["Accept confident suggestions ·", "Sichere Vorschläge übernehmen ·"],
  "В этом фильтре окон нет.": ["No windows match this filter.", "Keine Fenster für diesen Filter."],
  "В этом канале пока нет окон. Разметьте пик на графике или создайте окна по шаблону серии.": ["No windows in this channel yet. Mark a peak or create windows from the series template.", "Noch keine Fenster in diesem Kanal. Peak markieren oder Fenster aus der Serienvorlage erstellen."],
  "Считать вместе ·": ["Integrate together ·", "Gemeinsam integrieren ·"],
  "(расширить": ["(extend", "(erweitern"],
  "Считать раздельно ·": ["Integrate separately ·", "Getrennt integrieren ·"],
  "(сузить": ["(narrow", "(verengen"],
  "Всем:": ["All:", "Alle:"],
  "По подсказке ·": ["As suggested ·", "Wie vorgeschlagen ·"],
  "Окно": ["Window", "Fenster"],
  "Не входит в фильтр «": ["Outside filter “", "Außerhalb des Filters „"],
  "· время, мин": ["· time, min", "· Zeit, min"],
  ", площадь": [", area", ", Fläche"],
  "предложение": ["suggestion", "Vorschlag"],
  "Черновиков:": ["Drafts:", "Entwürfe:"],
  ". Уверенных предложений:": [". Confident suggestions:", ". Sichere Vorschläge:"],
  ". С замечаниями:": [". With notes:", ". Mit Hinweisen:"],
  ". Без предложения:": [". No suggestion:", ". Ohne Vorschlag:"],
  ". На графике и в карточках предложения показаны фиолетовым пунктиром.": [". Purple dashes mark suggestions in the plot and cards.", ". Violette Striche markieren Vorschläge in Diagramm und Karten."],
  "Принятие меняет только границы. Статус остаётся «Черновик» до вашей проверки.": ["Accepting changes boundaries only. Status remains Draft until review.", "Übernahme ändert nur die Grenzen. Status bleibt bis zur Prüfung „Entwurf“."],
  "Приняты предложенные границы для": ["Suggested boundaries accepted for", "Vorgeschlagene Grenzen übernommen für"],
  "черновиков. Кнопка «Отменить» вернёт их одним действием.": ["drafts. Undo reverts them in one step.", "Entwürfe. Rückgängig in einem Schritt möglich."],
  "Второй максимум считается вместе с пиком: расширено окон": ["Second maximum included. Windows extended", "Zweites Maximum eingeschlossen. Erweiterte Fenster"],
  "Второй максимум считается отдельно: сужено окон": ["Second maximum separated. Windows narrowed", "Zweites Maximum getrennt. Verengte Fenster"],
  ", без изменения границ подтверждено": [", confirmed without changing boundaries", ", ohne Grenzänderung bestätigt"],
  "Окна с другими замечаниями или уже проверенные (": ["Reviewed windows and windows with other notes (", "Geprüfte Fenster und Fenster mit weiteren Hinweisen ("],
  ") не тронуты — их решите по одному.": [") unchanged. Review individually.", ") unverändert. Einzeln prüfen."],
  "«Отменить» вернёт всё одним действием.": ["Undo reverts all changes in one step.", "Alle Änderungen in einem Schritt rückgängig machen."],
  "База по подсказке у окон со спорной базой: изменено": ["Suggested baseline for uncertain windows. Changed", "Empfohlene Basislinie bei Unsicherheit. Geändert"],
  ", без изменений": [", unchanged", ", unverändert"],
  "База «": ["Baseline “", "Basislinie „"],
  "» у окон со спорной базой: изменено": ["” for uncertain windows. Changed", "“ bei Unsicherheit. Geändert"],
  ", уже была у": [", already set for", ", bereits gesetzt für"],
  "Проверенные окна и фон (": ["Reviewed windows and background (", "Geprüfte Fenster und Hintergrund ("],
  ") не тронуты.": [") unchanged.", ") unverändert."],
  "Отметить": ["Mark", "Markieren"],
  "показанных окон как проверенные? Делайте это, только если вы просмотрели их карточки или графики.": ["displayed windows as reviewed? Only proceed if you have inspected their cards or plots.", "angezeigte Fenster als geprüft markieren? Nur fortfahren, wenn Sie die Karten oder Diagramme geprüft haben."],
  "Отмечено проверенными:": ["Marked as reviewed:", "Als geprüft markiert:"],
  ". Отмена доступна кнопкой «Отменить».": [". Use Undo to revert.", ". Rückgängig möglich."],
  "Окно позиции": ["Window at position", "Fenster an Position"],
  "выходит за пределы серии.": ["exceeds series bounds.", "liegt außerhalb der Serie."],
  "Сдвиг окон канала m/z": ["Window offset for m/z", "Fensterversatz für m/z"],
  "должен быть меньше шага серии.": ["must be smaller than the series interval.", "muss kleiner als das Serienintervall sein."],
  "Инъекция": ["Injection", "Injektion"],
  "Среди открытых серий отсутствует CDF для строки": ["No open CDF for row", "Keine offene CDF für Zeile"],
  ". Откройте исходный CDF (": [". Open the source CDF (", ". Quell-CDF öffnen ("],
  ") и повторите загрузку JSON.": [") and reload JSON.", ") und JSON erneut laden."],
  "Среди открытых CDF отсутствует исходный файл или канал для строки": ["Source file or channel missing for row", "Quelldatei oder Kanal fehlt für Zeile"],
  "Некорректная запись в строке": ["Invalid record in row", "Ungültiger Eintrag in Zeile"],
  "Неизвестный статус окна в строке": ["Unknown window status in row", "Unbekannter Fensterstatus in Zeile"],
  "Некорректная база окна в строке": ["Invalid window baseline in row", "Ungültige Basislinie in Zeile"],
  "Неизвестное происхождение границ в строке": ["Unknown boundary origin in row", "Unbekannte Grenzherkunft in Zeile"],
  "Скан начала (с 0)": ["Start scan (0-based)", "Startscan (ab 0)"],
  "Скан конца (с 0)": ["End scan (0-based)", "Endscan (ab 0)"],
  "Начало (с)": ["Start (s)", "Beginn (s)"],
  "Конец (с)": ["End (s)", "Ende (s)"],
  "RT (мин)": ["RT (min)", "RT (min)"],
  "Высота над базой": ["Height above baseline", "Höhe über Basislinie"],
  "Единица сигнала": ["Signal unit", "Signaleinheit"],
  "Единица площади": ["Area unit", "Flächeneinheit"],
  "Метод": ["Method", "Methode"],
  "Происхождение границ": ["Boundary origin", "Herkunft der Grenzen"],
  "Изменение площади при расширении границ на 2 скана, %": ["Area change on extending boundaries by 2 scans, %", "Flächenänderung bei Erweiterung um 2 Scans, %"],
  "Не записано": ["Not recorded", "Nicht erfasst"],
  "Автоопределение серии:": ["Series detection:", "Serienerkennung:"],
  "Значения определены автоматически по m/z": ["Detected using m/z", "Erkannt anhand von m/z"],
  ": пиков": [": peaks", ": Peaks"],
  "на": ["at", "bei"],
  "позиций, шаг": ["positions, interval", "Positionen, Intervall"],
  ", без пика позиции": [", no peak at positions", ", kein Peak an Positionen"],
  ". Вершины отстоят от сетки в среднем на": [". Mean apex offset from grid", ". Mittlerer Versatz der Maxima vom Raster"],
  "с, самое большее на": ["s, maximum", "s, maximal"],
  "(на m/z": ["(at m/z", "(bei m/z"],
  "пика нет)": ["no peak)", "kein Peak)"],
  "взяты": ["included", "übernommen"],
  "взята": ["included", "übernommen"],
  "в серию по пикам m/z": ["in series based on peaks at m/z", "in Serie anhand der Peaks bei m/z"],
  "через тот же шаг.": ["at the same interval.", "im gleichen Abstand."],
  "Сдвиг окон каналов: в файле нет канала m/z": ["Channel offset. Missing m/z", "Kanalversatz. Fehlendes m/z"],
  "с)": ["s)", "s)"],
  "На m/z": ["At m/z", "Bei m/z"],
  "Окна m/z": ["Windows at m/z", "Fenster bei m/z"],
  "сдвинуты на": ["shifted by", "verschoben um"],
  "с от окон серии: первое окно канала — у вершины": ["s relative to series. First channel window at apex", "s gegenüber der Serie. Erstes Kanalfenster am Maximum"],
  "мин. Проверьте окна на графике и нажмите «Обработать автоматически».": ["min. Check windows and start automatic processing.", "min. Fenster prüfen und automatisch verarbeiten."],
  "Первый центр задан по вершине": ["First center set at apex", "Erste Mitte am Maximum"],
  "со сдвигом окна на": ["with window shifted by", "mit Fensterversatz um"],
  "с в сторону хвоста пика": ["s towards peak tail", "s in Richtung Peakausläufer"],
  ". Проверьте цвет окон на графике.": [". Check window colors on plot.", ". Fensterfarben im Diagramm prüfen."],
  "Первый пик серии —": ["First peak in series —", "Erster Peak der Serie —"],
  "Серия не задана:": ["Series not set:", "Serie nicht festgelegt:"],
  "между пиками меньше половины шага (": ["less than half an interval between peaks (", "weniger als ein halbes Intervall zwischen Peaks ("],
  "с). Щёлкните по первому и последнему пику серии.": ["s). Click first and last peaks of series.", "s). Ersten und letzten Peak der Serie anklicken."],
  "Серия задана по двум пикам: первый": ["Series from two peaks. First", "Serie aus zwei Peaks. Erster"],
  "мин, последний": ["min, last", "min, letzter"],
  "мин, позиций": ["min, positions", "min, Positionen"],
  ", шаг": [", interval", ", Intervall"],
  "с (примерный шаг был": ["s (estimated interval", "s (geschätztes Intervall"],
  "Полярность": ["Polarity", "Polarität"],
  "сканов": ["scans", "Scans"],
  "Интенсивность ·": ["Intensity ·", "Intensität ·"],
  "Окна на m/z": ["Windows at m/z", "Fenster bei m/z"],
  ": зелёные — пик целиком внутри (": [": green — complete peak (", ": grün — vollständiger Peak ("],
  "), жёлтые — пик обрезан окном или слит с соседним сигналом (": ["), yellow — truncated or merged (", "), gelb — abgeschnitten oder überlagert ("],
  "), серые — заметного пика нет (": ["), gray — no clear peak (", "), grau — kein deutlicher Peak ("],
  "). Точка — вершина в окне. Другой канал — кнопкой m/z над графиком.": ["). Dot marks apex. Select m/z above plot to switch channels.", "). Punkt markiert Maximum. Kanal über m/z oberhalb des Diagramms wechseln."],
  "число над окном — концентрация (": ["number above window — concentration (", "Zahl über Fenster — Konzentration ("],
  "), при увеличении": ["), when zoomed", "), bei Vergrößerung"],
  "число над окном — площадь,": ["number above window — area,", "Zahl über Fenster — Fläche,"],
  "× с (при увеличении)": ["× s (when zoomed)", "× s (bei Vergrößerung)"],
  "мин ·": ["min ·", "min ·"],
  "Не пересчитано:": ["Not converted:", "Nicht umgerechnet:"],
  "Пересчёт:": ["Conversion:", "Umrechnung:"],
  "Внимание:": ["Warning:", "Warnung:"],
  "База площади этого окна:": ["Area baseline for this window:", "Basislinie für dieses Fenster:"],
  ". Для всех окон — список «База площади» над карточками окон.": [". For all windows use the baseline menu above the cards.", ". Für alle Fenster das Basislinienmenü über den Karten verwenden."],
  "Всего в разметке:": ["Total annotations:", "Markierungen insgesamt:"],
  "Площадь,": ["Area,", "Fläche,"],
  "Открыть пик": ["Open peak", "Peak öffnen"],
  "Разметка открыта. Записей:": ["Annotations loaded. Records:", "Markierungen geladen. Einträge:"],
  "База окна —": ["Window baseline —", "Fensterbasislinie —"],
  ". «Отменить» вернёт прежнюю.": [". Undo restores the previous one.", ". Rückgängig stellt die vorherige wieder her."],
  ". Изменено окон:": [". Windows changed:", ". Geänderte Fenster:"],
  ". Окна со срезом по хвосту соседа (": [". Windows with exponential skim (", ". Fenster mit exponentieller Abtrennung ("],
  ") не изменены": [") unchanged", ") unverändert"],
  ". «Отменить» вернёт прежнюю базу.": [". Undo restores the previous baseline.", ". Rückgängig stellt die vorige Basislinie wieder her."],
  "Чтение": ["Reading", "Lesen"],
  "Добавлено серий:": ["Series added:", "Hinzugefügte Serien:"],
  ". Уже открыто:": [". Already open:", ". Bereits geöffnet:"],
  "Границы серии окон:": ["Series bounds:", "Seriengrenzen:"],
  "мин.": ["min.", "min."],
  "Окна сдвинуты:": ["Window offsets:", "Fensterversatz:"],
  "(за пределами записи — не ставятся:": ["(outside recording, skipped:", "(außerhalb der Aufnahme, übersprungen:"],
  "Будет добавлено:": ["To add:", "Hinzuzufügen:"],
  "(заменят непроверенные автоматические окна:": ["(replacing unreviewed automatic windows:", "(ersetzt ungeprüfte automatische Fenster:"],
  ". Пропущено позиций:": [". Positions skipped:", ". Übersprungene Positionen:"],
  ". Пересекаются с ручной или проверенной разметкой:": [". Overlap with manual or reviewed annotations:", ". Überschneidungen mit manuellen oder geprüften Markierungen:"],
  "Окна строятся по расписанию. Наличие сигнала оценивается при просмотре.": ["Windows follow the schedule. Check for signal during review.", "Fenster folgen dem Zeitplan. Signal bei der Prüfung beurteilen."],
  "Заменено прежних непроверенных автоматических окон:": ["Unreviewed automatic windows replaced:", "Ersetzte ungeprüfte automatische Fenster:"],
  "Добавлено черновиков:": ["Drafts added:", "Hinzugefügte Entwürfe:"],
  "Автообработка: окон": ["Automatic processing. Windows", "Automatische Verarbeitung. Fenster"],
  "на каналах": ["across channels", "auf Kanälen"],
  ". Границы уточнены по уверенному предложению в": [". Confident boundary adjustments in", ". Sichere Grenzanpassungen in"],
  "окнах": ["windows", "Fenstern"],
  "(из них": ["(including", "(davon"],
  "— у ожидаемого времени пика в серии)": ["near expected peak time)", "nahe der erwarteten Peakzeit)"],
  ", в": [", in", ", in"],
  "окнах со слабым сигналом или без пика границы сужены по образцу серии": ["weak or empty windows narrowed using the series template", "schwachen oder leeren Fenstern Begrenzung nach Serienvorlage"],
  "(в": ["(in", "(in"],
  "из них край перенесён с соседнего пика в долину или на фон перед ним)": ["of these a boundary was moved from an adjacent peak to the valley or background)", "davon wurde eine Grenze vom Nachbarpeak ins Tal oder zum Hintergrund verschoben)"],
  ", в остальных": [", remaining", ", übrige"],
  "остались границы окна серии": ["retained series bounds", "behielten Seriengrenzen"],
  "Требуют внимания по m/z:": ["Needs attention by m/z:", "Prüfbedarf nach m/z:"],
  "(фильтр «Требуют внимания» под графиком).": ["(Needs attention filter below plot).", "(Filter für Prüfbedarf unter dem Diagramm)."],
  "Все окна — «Черновик» до вашей проверки. «Отменить» вернёт всё одним действием.": ["All windows remain drafts until reviewed. Undo reverts all changes at once.", "Alle Fenster bleiben bis zur Prüfung Entwürfe. Rückgängig macht alle Änderungen auf einmal rückgängig."],
  "Серия обработана автоматически при открытии.": ["Series processed automatically on opening.", "Serie beim Öffnen automatisch verarbeitet."],
  "Без пиков выше порога: m/z": ["No peaks above threshold at m/z", "Keine Peaks über Schwelle bei m/z"],
  "Пропущено пиков, пересекающихся с ручной или проверенной разметкой:": ["Peaks skipped due to overlap with manual or reviewed annotations:", "Übersprungene Peaks wegen Überschneidung mit manuellen oder geprüften Markierungen:"],
  "Новых пиков не найдено.": ["No new peaks found.", "Keine neuen Peaks gefunden."],
  "Порог можно снизить.": ["Try a lower threshold.", "Niedrigere Schwelle versuchen."],
  "Новых пиков не найдено, окна прошлого поиска убраны:": ["No new peaks. Previous search windows removed:", "Keine neuen Peaks. Entfernte Fenster der vorigen Suche:"],
  "«Отменить» вернёт их.": ["Undo restores them.", "Rückgängig stellt sie wieder her."],
  "Найдено пиков:": ["Peaks found:", "Gefundene Peaks:"],
  "Серии инъекций в файле нет — пики найдены автоматически при открытии.": ["No injection series. Peaks detected automatically on opening.", "Keine Injektionsserie. Peaks beim Öffnen automatisch erkannt."],
  "Файлов:": ["Files:", "Dateien:"],
  "· столбцов (пиков по каналам):": ["· columns (peaks by channel):", "· Spalten (Peaks je Kanal):"],
  "· допуск": ["· tolerance", "· Toleranz"],
  "Медиана времени выхода по файлам; пиков в столбце:": ["Median retention time across files. Peaks in column:", "Median der Retentionszeiten über Dateien. Peaks in Spalte:"],
  "· не проверено": ["· unreviewed", "· ungeprüft"],
  "— открыть окно": ["— open window", "— Fenster öffnen"],
  "— площадь": ["— area", "— Fläche"],
  "— RT, мин": ["— RT, min", "— RT, min"],
  "— статус": ["— status", "— Status"],
  "без предложения:": ["no suggestion:", "kein Vorschlag:"],
  "предложение:": ["suggestion:", "Vorschlag:"],
  "ни в одном канале нет серии инъекций (нужно не меньше": ["no injection series in any channel (at least", "keine Injektionsserie in den Kanälen (mindestens"],
  "пиков через равный шаг)": ["equally spaced peaks required)", "gleichmäßig verteilte Peaks erforderlich)"],
  "нет пиков выше": ["no peaks above", "keine Peaks über"],
  "шумов": ["noise levels", "Rauschpegeln"],
  "«По высоте»: в показанном интервале не с чем сравнить —": ["Height scaling unavailable in visible interval —", "Höhenskalierung im sichtbaren Bereich nicht möglich —"],
  "сигнал ровный.": ["flat signal.", "konstantes Signal."],
  "нет положительного сигнала.": ["no positive signal.", "kein positives Signal."],
  ", по сетке окон файла: в m/z": [", using file window grid. At m/z", ", nach Fensterraster der Datei. Bei m/z"],
  "серия не найдена": ["no series found", "keine Serie gefunden"],
  "Сдвиг": ["Offset", "Versatz"],
  ": первая позиция серии": [": first series position", ": erste Serienposition"],
  ") совмещена с первой позицией m/z": [") aligned with first position of m/z", ") ausgerichtet an erster Position von m/z"],
  "здесь (": ["here (", "hier ("],
  "). Проверьте на графике.": ["). Check plot.", "). Diagramm prüfen."],
  ", линий на графике:": [", traces plotted:", ", angezeigte Kurven:"],
  "Наложить m/z": ["Overlay m/z", "m/z überlagern"],
  "(основной канал — не показан)": ["(main channel hidden)", "(Hauptkanal ausgeblendet)"],
  "Множитель для": ["Multiplier for", "Faktor für"],
  "Сдвиг по времени для": ["Time offset for", "Zeitversatz für"],
  "В этом браузере сохранён черновик разметки:": ["Annotation draft saved in this browser:", "Markierungsentwurf in diesem Browser gespeichert:"],
  ". Восстановить его вместо текущей разметки": [". Restore it over current annotations", ". Aktuelle Markierungen durch Entwurf ersetzen"],
  "? Пока вы не решите, черновик не перезаписывается.": ["? Draft preserved until you decide.", "? Entwurf bleibt bis zur Entscheidung erhalten."],
  "Черновик не восстановлен:": ["Draft not restored:", "Entwurf nicht wiederhergestellt:"],
  "Его можно удалить кнопкой «Удалить черновик».": ["Use Delete draft to remove it.", "Mit „Entwurf löschen“ entfernen."],
  "Черновик восстановлен: окон": ["Draft restored. Windows", "Entwurf wiederhergestellt. Fenster"],
  ". «Отменить» вернёт прежнюю разметку.": [". Undo restores previous annotations.", ". Rückgängig stellt vorherige Markierungen wieder her."],
  "удалён из браузера.": ["removed from browser.", "aus Browser entfernt."],
  "Отметить {count} показанных окон как проверенные? Делайте это, только если вы просмотрели их карточки или графики.": ["Mark {count} displayed windows as reviewed? Only proceed if you have inspected their cards or plots.", "{count} angezeigte Fenster als geprüft markieren? Nur fortfahren, wenn Sie die Karten oder Diagramme geprüft haben."]});
I18n.add({
  "Распознаны стандарты: {n}, концентрация в {unit}. Модель подберётся по точкам; точки можно исключить на графике.": [
    "Standards detected: {n}. Concentration in {unit}. The model will be fitted to these points. Click a point on the plot to exclude it.",
    "Standards erkannt: {n}. Konzentration in {unit}. Das Modell wird an diese Punkte angepasst. Zum Ausschließen einen Punkt im Diagramm anklicken."],
  "Проба {n}": ["Sample {n}", "Probe {n}"],
  "с базой": ["with baseline", "mit Basislinie"],
  "база спорная": ["uncertain baseline", "unsichere Basislinie"]
});
I18n.add({
 "Площадь в единицах сигнала × с. Если единица не задана, ед. означает условные единицы.": [
 "Area in signal units × s. If no unit is specified, a.u. means arbitrary units.",
 "Fläche in Signaleinheiten × s. Ohne Einheitenangabe steht a.u. für willkürliche Einheiten."],
 "Взять {name}":["Use {name}","{name} übernehmen"],
 "Канал вещества {name}":["Channel for {name}","Kanal für {name}"],
 "Время реакции, позиция {n}":["Reaction time at position {n}","Reaktionszeit an Position {n}"],
 "Разбавление, позиция {n}":["Dilution factor at position {n}","Verdünnungsfaktor an Position {n}"]
});
I18n.start();
