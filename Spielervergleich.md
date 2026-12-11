# Konzept: Spielervergleich

> **Status:** Erste Umsetzung auf `feature/spielervergleich` vorhanden – Browserprüfung durch den Nutzer steht noch aus  
> **Ziel:** Mehrere Comunio-Spieler auf einer eigenen Vergleichsansicht gegenüberstellen.  
> **Geltungsbereich:** Dieses Dokument beschreibt Zielbild und Umsetzung. Die Implementierung liegt ausschließlich auf `feature/spielervergleich`; `main` bleibt unverändert.

## 1. Ziel und Leitplanken

Die Website erhält eine zentrale Funktion, mit der Nutzer mehrere Spieler auswählen und deren Leistungsdaten direkt miteinander vergleichen können. Der Vergleich soll sowohl bei der Spielerauswahl als auch bei der späteren Analyse schnell erreichbar sein.

Die beigefügten Comunio-Grafiken sind ausschließlich eine **Funktionsreferenz** für Auswahl, Vergleichskarten, Kennzahlen, Diagramm und Spieltagsvergleich. Sie sind **keine Designvorlage**.

Verbindliche Leitplanken:

- Das bestehende **Comunio-Ultra-/Cirrel-Design** aus `STYLE_GUIDE.md` und `cirrel-full.css` bleibt maßgeblich.
- Bestehende Farben, Urbanist-Typografie, Glassmorphism, Abstände, Karten, Buttons, Light-/Dark-Mode und responsive Regeln wiederverwenden.
- Keine Übernahme des fremden grün-blauen Werbe-/Posterdesigns, seiner Schrift, seiner Rahmen oder seiner Kartenoptik.
- Keine Änderung am bestehenden Desktop-Layout außerhalb der gezielt ergänzten Vergleichsaktion.
- Mobile und Desktop bewusst separat gestalten und testen.
- Bestehende Spieler-, Punkte-, Marktwert- und Statusdaten nutzen. Keine Beispielwerte oder erfundenen Statistiken anzeigen.
- Fehlende Werte sichtbar als „–“ bzw. „Keine Daten“ behandeln und nicht als 0 ausgeben.
- Bestehende Funktionen, insbesondere die globale Suche, Spielerprofile, Community-Kontext und Theme-Umschaltung, dürfen nicht beschädigt werden.

## 2. Einstieg in den Spielervergleich

### 2.1 Desktop: Symbol neben der globalen Suche

Im Header befindet sich bereits die globale Spielersuche mit Lupen-Button (`#globalSearchTrigger`). Direkt daneben wird ein eigener Vergleichs-Button ergänzt.

- Als Symbol eignet sich ein verständliches Vergleichs-/Verbindungssymbol, beispielsweise zwei gegeneinander gerichtete Spieler-/Pfeil-Elemente.
- Der Button erhält einen Tooltip und einen zugänglichen Namen, z. B. „Spielervergleich öffnen“.
- Optik, Größe, Hover, Fokus, aktive Zustände und Abstände entsprechen den vorhandenen Header-Tools.
- Der Button bleibt auch bei schmaleren Desktop-Fenstern erreichbar und darf nicht mit Suche, Theme- oder Menübedienelementen kollidieren.
- Eine kleine Zählanzeige am Symbol kann die aktuell vorgemerkte Spielerzahl anzeigen, sofern sie dezent und im bestehenden Stil umgesetzt wird.

### 2.2 Mobile: sichtbar neben der Suche

Auf Smartphones soll die Funktion ohne Umweg über ein Menü auffindbar sein.

- Der Vergleichs-Button sitzt direkt neben der Lupe bzw. in derselben sichtbaren Header-Toolgruppe.
- Beide Aktionen müssen ausreichend große Touch-Flächen haben.
- Die vorhandene mobile Header-Anordnung bleibt erhalten; insbesondere dürfen Menü- und Suchposition nicht ungewollt verschoben werden.
- Falls die verfügbare Breite knapp ist, werden die Buttons kompakt als gleichwertige Icon-Buttons dargestellt. Der Vergleich darf nicht hinter einem zusätzlichen Menü verschwinden.
- Zähler und Tooltip dürfen den Header nicht überladen; auf Touch-Geräten genügt ein zugänglicher Label-Text.

### 2.3 Verhalten des Vergleichs-Buttons

- Klick öffnet die Vergleichsansicht.
- Sind noch keine Spieler ausgewählt, wird eine verständliche leere Ansicht mit einer klaren Aktion „Spieler hinzufügen“ angezeigt.
- Sind Spieler vorgemerkt, öffnet sich die Vergleichsansicht mit dieser Auswahl.
- Die Auswahl bleibt beim Wechsel zwischen Suche und Vergleich erhalten, bis Spieler entfernt oder die Auswahl ausdrücklich geleert wird.
- Ein erneuter Klick auf einen bereits ausgewählten Spieler darf keinen Duplikateintrag erzeugen.

## 3. Spieler auswählen

### 3.1 Integration in die globale Suche

Die bestehende globale Suche (`js/globalSearch.js`) wird funktional erweitert, aber nicht durch eine zweite unabhängige Suchlogik ersetzt.

In jeder Trefferzeile kommt eine zusätzliche Aktion hinzu:

- Ein Plus-/Vergleichs-Button fügt den Spieler zur Vergleichsauswahl hinzu.
- Der bisherige Klick auf die Trefferzeile behält seine aktuelle Funktion und öffnet weiterhin das Spielerprofil.
- Die neue Aktion muss separat bedienbar sein und darf den Klick auf die Zeile nicht auslösen.
- Bereits ausgewählte Spieler erhalten einen klaren Zustand, z. B. Häkchen oder „Ausgewählt“.
- Erneuter Klick entfernt den Spieler entweder gezielt wieder oder zeigt einen eindeutigen Entfernen-Zustand. Die Bedienlogik muss überall identisch sein.

Die Suche behält ihre vorhandenen Funktionen: Standard „Nur Liga“, Umschaltung „Nicht in Liga“, ID-Suche, Sortierung, Pagination und Besitzeranzeige im Community-Modus.

### 3.2 Auswahlbereich

Beim Hinzufügen eines Spielers wird ein kompakter Auswahlbereich sichtbar:

- Spielername
- Vereinslogo
- Positionssymbol bzw. vorhandene Positionsdarstellung
- Status-Dot gemäß bestehender Statuslogik
- Entfernen-Schaltfläche
- Anzahl ausgewählter Spieler

Der Bereich darf die Trefferliste nicht unnötig verkleinern. Auf Mobilgeräten kann er kompakt am oberen oder unteren Rand des Suchdialogs sitzen und bei mehreren Spielern horizontal bzw. in einer platzsparenden Liste dargestellt werden.

### 3.3 Anzahl und Grenzen

- Zielgröße: **2 bis 4 Spieler gleichzeitig**.
- Ein Spieler allein ist noch kein sinnvoller Vergleich; die Ansicht erklärt dann, dass ein weiterer Spieler benötigt wird.
- Bei vier Spielern wird die Hinzufügen-Aktion für weitere Spieler deaktiviert und die Begrenzung verständlich erklärt.
- Die Grenze von vier Spielern orientiert sich an der Referenz und hält Diagramm, Legende und Tabellen lesbar.
- Spieler dürfen unabhängig von Verein und Besitzer ausgewählt werden.
- Spieler aus „Nicht in Liga“ dürfen nur dann in den Vergleich aufgenommen werden, wenn die benötigten Vergleichsdaten tatsächlich vorhanden sind. Fehlende Daten werden pro Kennzahl ausgewiesen.

## 4. Vergleichsansicht

Empfohlen wird eine eigenständige Seite **`spielervergleich.html`**. Dadurch bleibt die bestehende Spieler-Detailseite übersichtlich und der Vergleich kann auf Desktop und Mobil gezielt aufgebaut werden.

Die Ansicht besteht aus folgenden Bereichen:

### 4.1 Kopfbereich und Auswahl

- Überschrift „Spielervergleich“.
- Anzahl der ausgewählten Spieler.
- Spieler-Karten in einer Reihe bzw. einem responsiven Grid.
- Pro Karte: Vereinslogo, Spielername, Positionssymbol, Status-Dot und Entfernen-Button.
- Die Karten erhalten dezente, unterscheidbare Diagrammfarben. Diese Farben dienen nur zur Zuordnung der Spieler und ersetzen nicht die semantischen Statusfarben.
- Aktion „Spieler hinzufügen“ öffnet die globale Suche direkt im Auswahlmodus.
- Aktion „Auswahl leeren“ mit Rückfrage, damit die Auswahl nicht versehentlich verloren geht.

### 4.2 Kurze Vergleichs-Erkenntnisse

Oberhalb der Diagramme können wenige kompakte Erkenntniskarten erscheinen, beispielsweise:

- Beste Punkte-pro-Einsatz-Leistung
- Beste aktuelle Form
- Höchste Gesamtpunktzahl
- Größter aktueller Marktwert

Diese Aussagen werden ausschließlich aus tatsächlich vorhandenen und vergleichbaren Werten berechnet. Bei Gleichstand wird kein künstlicher Sieger bestimmt. Wenn Daten fehlen oder die Kennzahlen nicht vergleichbar sind, wird die jeweilige Karte weggelassen oder neutral erklärt.

Keine automatische Empfehlung wie „Kaufen“ oder „Aufstellen“ vortäuschen. Die Karten sollen Daten zusammenfassen, nicht eine sichere Prognose versprechen.

## 5. Diagramm: Leistungsprofil

### 5.1 Radar-/Netzdiagramm

Als zentrales visuelles Element ist ein Radar-/Netzdiagramm vorgesehen, angelehnt an die Funktionsidee der ersten Referenzgrafik. Es wird jedoch vollständig im Cirrel-Stil umgesetzt.

Mögliche Achsen:

1. Punkte pro Einsatz
2. Aktuelle Form
3. Durchschnitts-/Leistungsrating
4. Konstanz
5. Einsatzquote bzw. Einsatzhäufigkeit

Die endgültigen Achsen hängen davon ab, welche Werte in den vorhandenen Datenquellen zuverlässig und für alle ausgewählten Spieler verfügbar sind. Die Implementierung muss vorab die tatsächlichen Felder und Berechnungsgrundlagen prüfen.

**Wichtig zur Vergleichbarkeit:**

- Unterschiedliche Einheiten dürfen nicht ungeprüft auf derselben Skala verglichen werden.
- Werte müssen nachvollziehbar normalisiert werden, z. B. relativ zu einer definierten Skala oder einer passenden Positions-/Liga-Referenz.
- Die Normalisierung muss dokumentiert sein und darf keine Rangfolge durch willkürliche Grenzwerte erzeugen.
- Fehlende Kennzahlen werden nicht als Nullpunkt eingezeichnet. Entweder wird die betreffende Achse für alle Spieler aus dem Diagramm genommen oder der fehlende Wert wird transparent behandelt.
- Tooltip/Legende zeigen den tatsächlichen Originalwert, nicht nur den normalisierten Diagrammwert.
- Farben und Flächenfüllung bleiben dezent, damit sich bis zu vier Spieler überlagern können.

### 5.2 Gestaltung im bestehenden Design

- Dunkler bzw. heller Hintergrund entsprechend dem aktiven Theme.
- Beschriftungen, Linien, Raster und Tooltips mit den vorhandenen Cirrel-Farbvariablen.
- Spielerfarben werden aus einer konsistenten, kontrastreichen Palette gewählt und sind in Legende und Spielerkarten identisch.
- Keine grellen Neonflächen und keine fremden Rahmen.
- Diagramm passt sich der Kartenbreite an und erhält auf Mobilgeräten eine sinnvolle Mindesthöhe.
- Die Darstellung darf nicht abgeschnitten werden; Achsenbeschriftungen müssen lesbar bleiben.

### 5.3 Datenalternative

Wie bei den bestehenden Spielerdiagrammen muss es auch für den Vergleich eine zugängliche Tabellenalternative geben. So bleiben die Werte ohne Diagramm verständlich und auf kleinen Displays nutzbar.

## 6. Kennzahlenvergleich als Tabelle

Unterhalb des Leistungsprofils folgt eine klare Gegenüberstellung. Die Spieler stehen als Spalten nebeneinander, die Kennzahlen als Zeilen.

Vorgesehene Kennzahlen – jeweils nur dann anzeigen, wenn die Datenquelle sie tatsächlich hergibt:

### Leistung
- Gesamtpunkte der laufenden Saison
- Punkte pro Einsatz
- Einsätze
- Aktuelle Form (Berechnungszeitraum sichtbar benennen)
- Durchschnitts-/Leistungsrating
- Konstanz (Definition und Berechnung dokumentieren)
- Punkte der Vorsaison, sofern vorhanden

### Marktwert
- Aktueller Comunio-Marktwert
- Marktwertveränderung über einen definierten Zeitraum
- Realer Marktwert, falls für alle ausgewählten Spieler vorhanden
- Differenz zwischen Comunio- und realem Marktwert nur bei belastbarer Datenbasis

### Status und Stammdaten
- Position
- Verein
- Aktueller Status (aktiv, verletzt, gesperrt, Aufbautraining usw.)
- Statusgrund bzw. Verletzungsinformation nur, wenn vorhanden

Tabellenregeln:

- Bestehende Tabellenoptik aus dem Cirrel-Design verwenden.
- Werte mit Einheiten und sinnvoller deutscher Formatierung darstellen.
- Pro Kennzahl darf der beste Wert dezent hervorgehoben werden. Die Hervorhebung muss auch im Light Mode funktionieren.
- Bei Kennzahlen, bei denen ein höherer Wert nicht automatisch besser ist (z. B. Marktwert), keine pauschale Sieger-Markierung verwenden.
- Auf Mobilgeräten keine unlesbar schmale Vier-Spalten-Tabelle erzwingen. Stattdessen kompakte, untereinander angeordnete Kennzahlenvergleiche oder horizontal gut bedienbare Abschnitte verwenden. Die wichtigsten Werte müssen ohne seitliches Suchen erkennbar bleiben.

## 7. Spieltagsvergleich

Ein weiterer Bereich zeigt die Punkte der ausgewählten Spieler je Spieltag.

- Spieltage chronologisch bzw. mit dem neuesten Spieltag zuerst – die Reihenfolge muss eindeutig sein.
- Pro Spieltag werden die Punkte aller ausgewählten Spieler nebeneinander dargestellt.
- Fehlende Einsätze und fehlende Datensätze müssen unterscheidbar sein; fehlende Werte dürfen nicht automatisch als 0 Punkte interpretiert werden.
- Ein kompakter gruppierter Balkenvergleich eignet sich für Desktop.
- Für Balkendiagramme gilt der verbindliche Blau-Türkis-Verlauf aus `STYLE_GUIDE.md`, soweit keine fachliche Statusfarbe codiert wird.
- Auf Mobilgeräten muss die Darstellung lesbar bleiben. Bei zu vielen Spieltagen ist eine begrenzte aktuelle Auswahl mit Möglichkeit zum Erweitern sinnvoll.
- Die Werte müssen zusätzlich tabellarisch zugänglich sein.
- Tooltip oder Beschriftung zeigt Spieltag und exakte Punktzahl.

## 8. Datenbasis und technische Leitlinien

Die Website ist ein statisches HTML-/CSS-/JavaScript-Frontend. Die Daten kommen aus den vorhandenen JSON-Dateien der Comunio-Datenbasis. Es ist keine neue Backend- oder Datenbankarchitektur für den ersten Umsetzungsschritt vorgesehen.

Vor der Implementierung müssen die vorhandenen Quellen und Felder konkret geprüft werden. Relevante, bereits dokumentierte Datenbereiche sind unter anderem:

- `SpielerdatenbankNeutralJson.txt`: zentrale Spielerstammdaten und aktuelle Spielerwerte.
- `PointsDB.json`: Spieltagsdaten je Spieler.
- `MarktwerteJson.txt`: historische Marktwertentwicklung.
- `InjuriesDB.json`: aktueller Status und Statushistorie.
- gegebenenfalls weitere bereits eingebundene Leistungs-/Ranking-Datenquellen.

Die genaue Verfügbarkeit von Einsätzen, Rating, Form, Konstanz und realem Marktwert ist je Feld zu verifizieren. Die Datenstruktur-Dokumentation ist eine Orientierung, kein starres Schema.

Technische Regeln:

- Vorhandene Datenladefunktionen und bereits geladene globale Daten bevorzugt wiederverwenden, statt dieselben JSON-Dateien mehrfach parallel zu laden.
- Spieler-IDs vor Vergleichen einheitlich als Strings behandeln.
- Die Auswahl zentral verwalten, damit Suchdialog, Header-Zähler und Vergleichsseite denselben Stand verwenden.
- Auswahl beim Seitenwechsel zuverlässig erhalten. Für die erste Version reicht eine klar definierte lokale Browser-Speicherung, sofern sie keine Community- oder Benutzerdaten unnötig persistiert. Alternativ kann die Auswahl über URL-Parameter transportiert werden, wenn Länge und Datenschutz dabei unproblematisch bleiben.
- Keine Spieler- oder Community-Daten in fremde Dienste übertragen.
- Community-ID bzw. bestehende URL-Kontextparameter bei internen Links und Navigation erhalten. Der Vergleich darf den aktuellen Community-Kontext nicht verlieren.
- Community-spezifische Besitzerinformationen nur im bestehenden Community-Modus anzeigen. Im neutralen Modus keine Besitzer- oder Community-Daten einblenden.
- Bestehende Statuslogik und Statusfarben wiederverwenden, nicht eine zweite abweichende Statusinterpretation implementieren.
- Chart.js ist auf der Spieler-Seite bereits eingebunden. Prüfen, ob die Vergleichsdiagramme damit konsistent umgesetzt werden können, statt eine zusätzliche Chart-Bibliothek einzuführen.
- Diagramme bei Theme-Wechsel, Größenänderung und Entfernen/Hinzufügen von Spielern korrekt aktualisieren und alte Instanzen sauber zerstören.
- Datenladefehler, leere Daten und unvollständige Spielerdatensätze verständlich behandeln.

## 9. Navigation und URLs

- Neue Vergleichsseite: `spielervergleich.html`.
- Die Seite muss ohne ausgewählte Spieler sinnvoll funktionieren und einen leeren Startzustand zeigen.
- Die Auswahl darf beim Öffnen der Seite nicht verloren gehen.
- Interne Links müssen bestehende URL-Parameter wie Community-Kontext und gegebenenfalls weitere aktive Zugriffsparameter erhalten.
- Ein Zurück-Button führt möglichst zur vorherigen Seite zurück; bei direktem Aufruf gibt es einen sinnvollen Fallback zur Spielerdatenbank oder Startseite.
- Spielername bzw. Spielerkarten können das jeweilige Spielerprofil öffnen, ohne die Vergleichsauswahl versehentlich zu löschen.

## 10. Responsive Verhalten

### Desktop

- Vergleichskarten nebeneinander.
- Radar-Diagramm ausreichend groß und zentral.
- Kennzahlentabelle mit Spielern als Spalten.
- Spieltagsvergleich als gruppiertes Balkendiagramm plus Tabelle.
- Header-Button direkt neben der Lupe.
- Vorhandene Desktop-Seitenstruktur und andere Seiten bleiben unverändert.

### Mobile

- Vergleichsbutton im Header direkt neben der Suche und dauerhaft sichtbar.
- Spieler-Karten in kompakter, gut lesbarer Anordnung.
- Diagramm innerhalb einer eigenen Karte; keine abgeschnittenen Achsen oder Legenden.
- Legende bei Bedarf unter dem Diagramm.
- Kennzahlen als kompakte Vergleichsblöcke oder gut bedienbare Tabellenabschnitte.
- Spieltagsdaten nicht als unlesbare Miniatur darstellen.
- Touch-Ziele ausreichend groß; Entfernen-Buttons dürfen nicht zu klein sein.
- Keine horizontale Gesamtseiten-Überbreite und kein ungewolltes Verschieben des bestehenden Headers.

## 11. Barrierefreiheit und Bedienung

- Icon-Buttons erhalten `aria-label` und sichtbare Fokuszustände.
- Auswahlzustände sind nicht nur über Farbe erkennbar.
- Diagramme haben eine verständliche Beschriftung und eine Datentabelle als Alternative.
- Tastaturbedienung für Hinzufügen, Entfernen, Suche und Navigation unterstützen.
- Status wird nicht nur durch einen farbigen Punkt vermittelt, sondern zusätzlich als Text, wo der Status inhaltlich wichtig ist.

## 12. Umsetzung in sinnvollen Etappen

### Phase 1 – Datenprüfung
- Vorhandene Datenquellen und Felder für alle gewünschten Kennzahlen untersuchen.
- Berechnungen für Form, Punkte pro Einsatz, Rating und Konstanz definieren.
- Festlegen, welche Kennzahlen wirklich vergleichbar sind.
- Keine neuen Datenfelder voraussetzen, bevor ihre Verfügbarkeit belegt ist.

### Phase 2 – Auswahlmechanik
- Vergleichsbutton neben der globalen Suche in Desktop und Mobile ergänzen.
- Auswahlzustand zentral bereitstellen.
- Spieler aus der bestehenden globalen Suche hinzufügen und entfernen.
- Grenze von vier Spielern und Zähler umsetzen.
- Bestehenden Trefferzeilen-Klick auf das Spielerprofil unverändert lassen.

### Phase 3 – Vergleichsseite
- `spielervergleich.html` mit leerem Zustand und Spielerkarten erstellen.
- Kennzahlentabelle implementieren.
- Community-Kontext und Auswahl beim Navigieren erhalten.

### Phase 4 – Diagramme
- Leistungsprofil als Radar-/Netzdiagramm umsetzen, sofern genügend valide Kennzahlen vorliegen.
- Spieltagsvergleich als gruppiertes Balkendiagramm ergänzen.
- Tabellenalternativen, Tooltips und fehlende Werte berücksichtigen.
- Farben und Theme-Verhalten gemäß `STYLE_GUIDE.md` umsetzen.

### Phase 5 – Qualitätssicherung
- Desktop und Mobile separat prüfen.
- Dark Mode und Light Mode prüfen.
- Zwei, drei und vier Spieler testen.
- Spieler mit fehlenden Statistikdaten und Spieler außerhalb der Liga testen.
- Auswahl hinzufügen, entfernen, leeren und erneutes Öffnen testen.
- Community-Modus und neutralen Modus testen.
- URL-Parameter, Zurück-Navigation und Spielerprofil-Links prüfen.
- Browser-Konsole auf Fehler prüfen.
- Playwright-Tests für zentrale Abläufe ergänzen.

## 13. Abnahmekriterien

Die Funktion gilt erst dann als fertig, wenn:

- [ ] Der Vergleichsbutton neben der Lupe auf Desktop und Mobile sichtbar und bedienbar ist.
- [ ] Spieler über die bestehende Suche hinzugefügt und wieder entfernt werden können.
- [ ] Der normale Klick auf einen Suchtreffer weiterhin das Spielerprofil öffnet.
- [ ] Zwei bis vier Spieler gleichzeitig verglichen werden können.
- [ ] Die Auswahl beim Öffnen und Verlassen der Vergleichsseite erhalten bleibt.
- [ ] Die Vergleichsansicht dem bestehenden Cirrel-Design entspricht – nicht dem Design der Referenzbilder.
- [ ] Das Leistungsprofil nur valide, nachvollziehbare Kennzahlen verwendet.
- [ ] Die Kennzahlentabelle exakte Werte und Einheiten zeigt.
- [ ] Der Spieltagsvergleich echte Spieltagsdaten nutzt und fehlende Werte korrekt behandelt.
- [ ] Diagramme und Tabellen in Dark Mode und Light Mode lesbar sind.
- [ ] Mobile keine abgeschnittenen Inhalte oder horizontale Gesamtseiten-Überbreite aufweist.
- [ ] Community-Kontext und bestehende URL-Parameter erhalten bleiben.
- [ ] Bestehende Suche, Spielerprofile und andere Seiten weiterhin funktionieren.

---

## 14. Bewusst nicht Bestandteil der ersten Umsetzungsstufe

- Keine automatische Kauf-/Verkaufsempfehlung.
- Keine Prognose zukünftiger Punkte ohne belastbare Prognosedaten.
- Keine Änderung an der Java-Datenverarbeitung, solange die benötigten Werte bereits in den vorhandenen JSON-Dateien verfügbar sind.
- Keine Übernahme des fremden Designs aus den Referenzbildern.
- Keine automatische Kauf-/Verkaufsempfehlung.
- Keine Prognose zukünftiger Punkte ohne belastbare Prognosedaten.
- Keine zusätzliche Backend- oder Java-Datenverarbeitung.
- Keine Übernahme des fremden Designs aus den Referenzbildern.

## 15. Umsetzungsstand auf `feature/spielervergleich`

Die erste funktionsfähige Ausbaustufe wurde auf dem separaten Entwicklungs-Branch angelegt. Sie ist nicht nach `main` übernommen.

### Bereits umgesetzt
- Neuer Einstiegspunkt mit Vergleichssymbol neben der globalen Suche auf den Seiten mit globalem Header.
- Vergleichssymbol bleibt auf Mobilgeräten sichtbar; die bestehende mobile Header-Struktur wird nicht durch eine zusätzliche Vorschau-Seite ersetzt.
- Zentrale Spielerauswahl mit maximal vier Spieler-IDs und Speicherung ausschließlich lokal im Browser (`localStorage`).
- Spieler lassen sich direkt aus der bestehenden globalen Suche hinzufügen und wieder entfernen. Der normale Klick auf einen Suchtreffer öffnet weiterhin das Spielerprofil.
- Neue Seite `spielervergleich.html` mit Cirrel-Glassmorphism, Theme-Variablen und responsivem Layout.
- Leistungsprofil als Radar-Diagramm mit Punkte pro Einsatz, Ø-Punkte der letzten fünf Einsätze, Saisonpunkte, Einsätze und LigaInsider-Durchschnittsnote.
- Radarwerte werden für die Darstellung innerhalb der aktuellen Auswahl auf 0–100 normalisiert. Die Originalwerte bleiben in Tooltips und Tabelle sichtbar. Bei der Durchschnittsnote gilt die niedrigere Note als besser.
- Kennzahlenvergleich mit Saisonpunkten, Punkte pro Einsatz, Einsätzen, Form, Durchschnittsnote, Comunio-Marktwert, realem Marktwert, Position, Verein und Status.
- Spieltagsvergleich der letzten zehn verfügbaren Spieltage. Fehlende Einträge werden als „–“ und nicht als 0 dargestellt.
- Zentrale Statuslogik aus `js/utils.js` wird wiederverwendet.

### Noch nicht Teil dieser ersten Ausbaustufe
- Historischer Marktwertverlauf bzw. Marktwertveränderung im Vergleich.
- Erweiterte Form-/Konstanz-Berechnung über die dargestellten Kennzahlen hinaus.
- Eine automatische Kauf-, Verkaufs- oder Aufstellungsempfehlung.

### Geänderte bzw. neue Dateien
- Neu: `spielervergleich.html`
- Neu: `js/playerCompareStore.js`
- Neu: `js/playerComparePage.js`
- Geändert: `js/globalSearch.js`
- Geändert: `cirrel-full.css`
- Geändert: die HTML-Seiten mit globaler Suche für den Header-Einstieg und die Script-/CSS-Cache-Versionen.

### Lokale Prüfung
1. Branch `feature/spielervergleich` in VS Code auschecken.
2. Projekt mit einem lokalen Webserver (z. B. VS Code Live Server) starten; nicht direkt per `file://` öffnen, da die JSON-Daten per `fetch` geladen werden.
3. `spielervergleich.html` öffnen und mindestens zwei Spieler über „Spieler hinzufügen“ auswählen.
4. Desktop und Mobile sowie Dark und Light Mode prüfen.
5. Auswahl entfernen, leeren, vier Spieler auswählen und die Navigation zwischen Seiten testen.

**Prüfstatus:** Die JavaScript-Dateien wurden auf Syntaxfehler geprüft. Eine visuelle Browser-/Playwright-Prüfung wurde hier noch nicht ausgeführt. Vor einem Merge nach `main` ist die lokale Browserprüfung erforderlich.
