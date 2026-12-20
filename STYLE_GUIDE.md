# STYLE_GUIDE.md — Comunio Ultra (Cirrel Design System)

## 0. vorabhinweise
- **referenzseite**: https://demo.codeandchill.store/cirrel/#/dashboard
- **MASTERDESIGN**: Die Seite und ihre Elemente müssen genau so aussehen wie auf den Screenshots unter `designPic/`;
- `@/finances.html` ist als Orientierung zu nutzen (ist aber nicht perfekt).
- **CSS-Quelle**: `cirrel-full.css` (einzige Style-Quelle).
- **Externe Tracking-Scripte** (z.B. yogizaehler.de) sind **nicht** Teil des Cirrel-Designs und müssen entfernt werden.

## 1. Design-Philosophie: Glassmorphism
Das Projekt nutzt das "Cirrel"-Design-System. Der Kern ist **Glassmorphism** auf einem tiefen, blau-schwarzen Hintergrund mit dem gemeinsamen Stadion-Hintergrundbild.

- **Schrift**: "Urbanist" (Google Fonts)
- **Effekt**: `backdrop-filter: blur(34px) saturate(190%)`
- **Karten**: `.card` / `.db-card` mit halbtransparentem Hintergrund und feinen Rändern

## 2. Farb-System
- **Hintergrund**: `#04070d` (sehr dunkles Blau/Schwarz)
- **Text**: `#f2f5fa` (klar), `#9ea8b9` (muted)
- **Accent**: `#0a84ff` (lebhaftes Blau für Daten, Links)
- **Positiv (Gewinn)**: `#30d1a0` / `#4fdc78`
- **Negativ (Verlust)**: `#ff6f66` / `#ff3b30`
- **Warnung**: `#ffb340` / `#ff9500`

> **Light Mode (`[data-theme=light]`)**: Hintergrund `#f5f7fa`, Text `#0b1220`,
> Akzent-Text für aktive Elemente `#0a66c0` (`--accent-text`). Aktive
> Buttons/Pillen/Tabs/Chips werden auf helles Blau `rgba(10,132,255,0.14)`
> mit dunkelblauer Schrift umgestellt (siehe 5.4a). Dark Mode bleibt davon
> unberührt.

### 2.1 Einheitlicher Balkendiagramm-Verlauf (verbindlicher Standard)

Alle **quantitativen Balkendiagramme** verwenden projektweit denselben zweifarbigen Blau-Türkis-Verlauf. Das gilt unabhängig von der Ausrichtung:
- **Horizontale Balken:** Verlauf von links nach rechts (`linear-gradient(90deg, var(--chart-bar-start), var(--chart-bar-end))`).
- **Vertikale Balken:** Verlauf von unten nach oben (`linear-gradient(0deg, var(--chart-bar-start), var(--chart-bar-end))` bzw. bei Canvas/Chart.js ein CanvasGradient von `chartArea.bottom` nach `chartArea.top`).
- **Dark Mode:** `--chart-bar-start: #3d9bff` (kräftiges Blau), `--chart-bar-end: #30d1a0` (Türkis/Grün).
- **Light Mode:** `--chart-bar-start: #1769d2`, `--chart-bar-end: #087a59`. Beide Enden werden bewusst dunkler gewählt, damit der Verlauf auch auf hellen Tracks klar erkennbar bleibt.
- Die CSS-Variablen sind die einzige Farbquelle. Keine fest codierten Verlauf-Farben in einzelnen Komponenten und keine abweichenden Einzelfarben für normale Mengen-/Vergleichsbalken.
- Tracks bleiben themeabhängig mit `var(--card-2)` oder `var(--line)`; Füllung mit `border-radius: inherit`, ohne den Track zu überdecken.
- Der Verlauf ist rein visuell: Werte, Sortierung, Skalierung und Bedeutung der Daten bleiben unverändert.

**Ausnahmen:** Balken, deren Farbe eine fachliche Bedeutung codiert (z. B. negative Historienwerte rot, Verletzungs-/Warnstatus oder Gewinn/Verlust), behalten die semantischen Farben. Auch Liniencharts, Donuts und Status-Indikatoren sind keine Balkendiagramme und werden nicht zwanghaft auf den Verlauf umgestellt.

**Chart.js/Canvas:** CSS-Variablen vor dem Erstellen des Charts aus `getComputedStyle(document.documentElement)` lesen. Für vertikale Balken einen dynamischen CanvasGradient von unten nach oben verwenden; bei noch nicht verfügbarem `chartArea` zunächst eine themeabhängige Fallback-Farbe zurückgeben. Keine CSS-Variablen direkt als Canvas-Farbwert übergeben.

**Responsive:** Verlauf, Kontrast, Track und Wertebeschriftungen müssen bei Desktop und Mobil sowie in Dark und Light geprüft werden. Keine festen Balkenbreiten; Tracks müssen den verfügbaren Container nutzen.
## 3. Space Scale (CSS Variables)
Die folgenden Variablen sind in `:root` und `[data-theme=dark]` definiert und müssen für alle Abstände verwendet werden:

| Variable | Wert | Verwendung |
|----------|------|------------|
| `--space-1` | `4px` | Kleiner Innenabstand |
| `--space-2` | `8px` | Standard-Padding, kleiner Gap |
| `--space-3` | `12px` | Standard-Gap, mittlerer Padding |
| `--space-4` | `16px` | Sektion-Abstand, card-Padding |
| `--space-5` | `20px` | Großer Gap |
| `--space-6` | `24px` | Sektion-Marge |

## 4. Typografie (Utility Classes)
| Klasse | Font-Size | Verwendung |
|--------|-----------|------------|
| `.fs-2xs` | 11px | Kleine Labels, Metadaten |
| `.fs-xs` | 12px | Helper-Text, kleine Werte |
| `.fs-sm` | 12.5px | Tabellen-Überschriften, Input-Labels |
| `.fs-md` | 13.5px | Standard-Text |
| `.fs-base` | 14px | Body-Text |
| `.fs-lg` | 15px | Karten-Titel |
| `.fs-xl` | 17px | Seiten-Überschriften (h1) |
| `.fs-2xl` | 20px | Große Überschriften |
| `.fs-3xl` | 22px | Display-Texte |
| `.fs-4xl` | 26px | Hero-Überschriften |
| `.fs-display` | 34px | Landingpage-Hero |

**Font-Weight**: 500 (Standard), 600 (Buttons, Links), 700 (Badges, wichtige Werte)

## 5. Komponenten-Bibliothek

### 5.1 KPI-Block (Statistikkacheln)
- `.db-kpi-group`: Container für 2-4 KPIs horizontal (flex-wrap, gap `--space-3`).
- `.db-kpi-label`: Kleine, uppercase Beschriftung (`--fs-xs`, muted). **`white-space: nowrap`** — darf niemals umbrechen.
- `.db-kpi-value`: Große, fette Zahl (`--fs-xl`, 700 weight, ink color). **`white-space: nowrap`** — darf niemals umbrechen. **`text-align: right`** — alle Werte stehen rechtsbündig untereinander (symmetrisch bei Beträgen).

### 5.2 Grid-System (`.grid`, 12-spaltig)
- `.grid`: `display: grid`, `grid-template-columns: repeat(12, 1fr)`, `gap: var(--gap)` (18px).
- `.col-span-12`: Volle Breite über 12 Spalten.
- **Keine festen Höhen!** Karten fließen automatisch nach unten.
- Vermeide negative Margins.

### 5.3 Karten (`.card`)
- Basis: Glassmorphism (`backdrop-filter: blur(20px) saturate(180%)`, border `1px solid var(--line)`, `border-radius: var(--r-md)`).
- Hover: `transform: translateY(-2px)`, `box-shadow: var(--shadow-lg)`.
- `.card--flush`: Kein Border, kein Schatten, transparenter Hintergrund (für Listen-Inhalte).
- `.card--well`: `background-color: var(--card-2)`, `inset`-Border (für eingehobene Karten).

### 5.4 Buttons (`.btn`)
- Basis: `inline-flex`, `items-center`, `justify-center`, Padding `var(--space-2) var(--space-3)`, `border-radius: var(--r-md)`, `font-weight: 600`, `font-size: var(--fs-sm)`.
- `.btn--ghost`: Transparent, Text `var(--ink-2)`, Hover: Hintergrund `var(--card-2)`.
- `.btn--primary`: Hintergrund `var(--accent)`, Text `var(--accent-ink)`, Hover: `var(--accent-hi)` + Glow.
- `.btn--sm`: Kompakte Variante für Filter-/Aktionsleisten — Height `34px`, Padding `0 14px`, `font-size: var(--fs-sm)`, SVG `16×16px`. Hover: `var(--card-2)`. Verwendung z. B. für „Filter zurücksetzen“.

#### 5.4a Light Mode — Aktive Zustände (Nav-Pille, Tabs, Chips, Dropdown)
Im hellen Modus (`[data-theme=light]`) wirken die dunklen Highlight-Flächen
(`--accent-soft-solid` = `#0d2747`) und der kräftige blaue Nav-Pillen-Glow fehl
am Platz. Daher werden alle aktiven Zustände auf einen hellen Blauton mit
dunkelblauer Schrift umgestellt (nur `[data-theme=light]` überschreibt, Dark
Mode bleibt unberührt):

- **Nav-Pille (`.snav__pill`)**: Hintergrund `rgba(10,132,255,0.14)` (helles
  Blau), dezenter `drop-shadow`; Text `var(--accent-text)` (`#0a66c0`)
  statt `#fff`.
- **Tab-Button aktiv (`.tab-button.active` / `[aria-selected="true"]`)**, **Chip
  aktiv (`.chip.active`)**, **Dropdown-Auswahl (`select option`)**,
  **`.db-switch-btn.db-switch--active`**, **`.club-nav-item.active`**:
  Hintergrund `rgba(10,132,255,0.14)`, Text/Badge `var(--accent-text)` bzw.
  `var(--ink)` für Optionen, Border `var(--accent)`.

### 5.5 Inputs (`.input`)
- Basis: `width: 100%`, Padding `var(--space-2) var(--space-3)`, Hintergrund `var(--card)`, Border `1px solid var(--line)`, `border-radius: var(--r-md)`.
- `.input--glass`: Hintergrund `var(--glass)` + `backdrop-filter: var(--blur)` (dunkles Glas wie das Menü, nicht zu hell).
- `.input--full`: `width: 100%`.
- Focus: Border `var(--accent)`, `box-shadow: 0 0 0 3px var(--accent-soft)`.

### 5.6 Tabellen (`.table`)
- `.table`: `width: 100%`, `border-collapse: collapse`.
- `.table th`: `border-bottom: 1px solid var(--line)`, `font-weight: 600`, `text-transform: uppercase`, `letter-spacing: 0.05em`, `font-size: var(--fs-sm)`.
- `.table td`: `padding: var(--space-2) var(--space-3)`, `font-size: var(--fs-sm)`, `color: var(--muted)`.
- `.table tr:hover`: Hintergrund `var(--card-2)`.
- `.border-b`: Untere Border `1px solid var(--line)`.
- **Sortierbare Spalten**: Header mit `class="... cursor-pointer sortable"`, `data-sort="<field>"` und `onclick="sortTable('<field>')"`. Der aktive Sortierpfeil steckt in `<span class="sort-indicator" id="sort-indicator-<field>">` (▲ aufsteigend / ▼ absteigend, Farbe `var(--accent)`). Standard-Sortierung: **nach Datum absteigend**, falls eine Datumsspalte existiert.
- **Numerische Spalten** (Preis, Marktwert, Aktueller Wert): Werte rechtsbündig (`style="text-align:right"`), passend zum `text-right`-Header — Beträge stehen exakt untereinander.

#### Mobil bis 760 px
- Spielerdatenbank und Kader zeigen kompakte Zeilen mit Verein, Status, Position, Punkten und Marktwert; Trendgrafik und redundante Zusatzspalten bleiben dem Desktop vorbehalten. Spielerdetails sind über das Overlay erreichbar.
- Transfer-, Finanz- und Spieltagsdaten verwenden bei Bedarf beschriftete, mehrzeilige Einträge statt horizontaler Scrollbereiche. Sortiersteuerungen beziehen sich auf sichtbare Daten; Desktop-Tabellen bleiben unverändert.
- Filter starten geschlossen, Kennzahlen geöffnet und kompakt; beide lassen sich über die beschrifteten Schalter mit `aria-expanded` ein- und ausklappen. Filterwerte bleiben beim Einklappen und beim Wechsel der Bildschirmbreite erhalten.
- Tab-Leisten dürfen umbrechen. Lange Namen und Beträge müssen lesbar umbrechen; Status benötigt neben Farbe eine zugängliche Beschriftung.

### 5.6a Transferübersicht (transfers.html)
- **Kein äußerer `.card`-Layer** um den kompletten Inhalt — KPI-Kacheln, Filter und Tabelle liegen direkt im `.content`-Bereich (der störende Glass-Hintergrund „hinter allem" wurde entfernt). Die Tabelle selbst bleibt in eigener `.card` (`#transfersTableWrapper`).
- **Reihenfolge**: zuerst KPI-Kacheln (`.db-kpi-group`), dann Transfer-Zähler (`.filter-info`), dann Filter-Leiste (Dropdown + Suchfeld + Reset) — Dropdowns/Suchfeld ohne Label-Überschriften.
- **Sortierung** (`js/transfersPage.js`): `sortState = { field: 'date', dir: 'desc' }` (Standard Datum absteigend). `sortTable(field)` togglet die Richtung, `updateSortIndicators()` setzt die Pfeile. Sortierbar sind Datum, Spieler, Verkäufer, Käufer, Preis, Marktwert, Aktueller Wert, Deal.
- **Kein doppelter Header**: nur eine `<tr>` mit Spaltenüberschriften; der frühere zusätzliche „N Transfers"-Header und der doppelte Zähler wurden entfernt.

### 5.7 Tabs (`.tabs`)
- Container: `display: flex`, `gap: var(--space-2)`, `border-bottom: 1px solid var(--line)`.
- Tab-Button: Padding `var(--space-2) var(--space-3)`, `border-bottom: 2px solid transparent`.
- Aktiv: `color: var(--accent)`, `border-bottom-color: var(--accent)`.
- Hover: `color: var(--ink)`.

### 5.8 Badges (`.badge`)
- `inline-flex`, `padding: 2px 8px`, `border-radius: var(--r-sm)`, `font-size: var(--fs-xs)`, `font-weight: 700`.
- `.badge--accent`: Hintergrund `var(--accent-soft)`, Text `var(--accent-text)`.
- `.badge--good`: Hintergrund `var(--good-soft)`, Text `var(--good)`.
- `.badge--bad`: Hintergrund `var(--bad-soft)`, Text `var(--bad)`.
- `.badge--warn`: Hintergrund `var(--warn-soft)`, Text `var(--warn)`.

### 5.9 Scrollbars (WebKit)
- Breite: 8px, Track: transparent, Thumb: `var(--line-2)` mit `border-radius: 4px`.
- Hover-Thumb: `var(--edge-2)`.
- Corner: transparent.
- **`.em-items` + `.em-read` (News-Feed-Panelen):** `scrollbar-gutter: stable;` — reserviert Platz für den Scrollbalken im Layout, damit er beim Erscheinen nicht über den Inhalt liegt.
- **`.em-pane.em-read` (Detail-Panel, `#newsDetail`):** Die SECTION ist die **einzige** Glass-Karte — `background: var(--glass-hi)` + `backdrop-filter: var(--blur)` + `border-radius: var(--r-lg)` + `overflow: hidden`. Das Stadionbild bleibt hinter der Karte sichtbar.
- **`.em-pane.em-read .em-read.card` (per JS gerenderte innere Karte):** flachgelegt — `background: transparent`, `backdrop-filter: none`, `border: 0`, `box-shadow: none`, `border-radius: 0`, `overflow: visible`; `::before`/`::after` mit `display: none`. Verhindert doppelte Glass-Ebene + doppelten Scroll-Container.

### 5.11 Schalter / Filter-Toggle (`.switch` / `.switch-field`)
- `.switch`: Pill-Track für Umschalter, `width: 46px`, `height: 28px`, `border-radius: 24px`, Hintergrund `var(--card-2)` / `var(--accent)` (aktiv). Thumb: `20×20px`, `translateX(18px)` im aktiven Zustand.
- `.switch-field`: Wrapper für Switch + Label nebeneinander — `display: inline-flex`, `align-items: center`, `gap: var(--space-3)`, `white-space: nowrap`, `cursor: pointer`. `.switch` erhält `flex-shrink: 0`, damit der Text nicht in den 46px-Pill gedrückt wird und Switches nicht übereinander liegen.
- Verwendung: Ein-/Wegblendfilter auf `voraussichtlicheAufstellung.html` (Checkbox-IDs bleiben erhalten, JS-Logik unverändert).

### 5.10 Focus-Ring
- `:focus-visible`: `outline: 2px solid var(--accent)`, `outline-offset: 2px`.

## 4. Daten-Struktur
Die Seiten müssen datengetrieben sein. Die Datenquellen liegen im `comunioFanApp`-Repo (siehe `js/config.js`).

- **Mock-Daten**: `js/mock-data.js` (für Prototypen)
- **Live-Daten**: `js/config.js` (definiert die URLs für `MarktwerteJson.txt`, `SpielerdatenbankNeutralJson.txt`, etc.)

## 6. Pages & Routing
- **`finances.html`**: Dashboard-Referenz (1:1 Cirrel Match).
- **`index.html`**: News-Dashboard 2.0 (KPIs + Live-News-Feed).
- **`playerDb.html`**: Spielerdatenbank 2.0 (Karten + Filter-Drawer).
- **`transfermarktComunio.html`**: Börsen-Check (Preis vs. Marktwert Analyse).
- **`statistik.html`**: Statistik-Dashboard (KPIs, Charts, User-Tabelle, Stats-Kacheln).
- **`voraussichtlicheAufstellung.html`**: Aufstellungen (Balkendiagramm 0-11, Computer-Filter).
- **`transfers.html`**: Transferhistorie (Live-Suche, Storno-Style, KPIs).
- **`useruebersicht.html`**: User-Detail (KPIs, Tabs, Player-Details, Empfehlungen).
- **`transfers.html`**: Transferhistorie (Live-Suche, Storno-Style, KPIs).
- **Kontostände**: Die separate Seite wurde entfernt. Finanzdetails erscheinen in der Statistik nur bei gültigem `access`-URL-Parameter; derselbe Parameter steuert die Finanzanzeige in der Userübersicht. Dies ist eine Anzeigebedingung, kein Schutz der Daten.
- **`player.html`**: Spieler-Dashboard mit permanentem Profil, vier Kennzahlen, Marktwertchart und drei Tabs: Leistung & Markt, Historie und Vergleich. Die Historie zeigt Transfers in einer eigenen Tabelle und weitere Ereignisse separat. Der Vergleich lässt sich auf Verein oder Liga begrenzen und zeigt Status, Vereins- und Positionslogos sowie Comunio- und realen Marktwert. Desktop mit Hauptchart und Seitenkarten, mobil gestapelte Karten und zwei KPI-Spalten; Diagrammdaten sind zusätzlich als Tabelle zugänglich. Die seitenbezogenen Ergänzungen stehen in `cirrel-full.css` unter „Spieler-Dashboard“.

## 7. Globale Komponenten

- Das Stadion-Hintergrundbild, Sidebar, Suche und Theme-Schalter sind auf allen Hauptseiten einheitlich. Mobil öffnet die Sidebar über das Menü und schließt über Button, Hintergrund oder Escape.
- Spieler-Klicks öffnen auf Desktop/Tablet weiterhin das Detail-Overlay. Auf Mobile (≤760 px) wird direkt das vollständige Spieler-Dashboard geöffnet. Die zentrale Navigation übernimmt `communityId` und einen gültigen `access`-Parameter. Der Zurück-Button im Spieler-Dashboard kehrt zur vorherigen gleich-originigen Seite zurück und nutzt bei direktem Aufruf `playerDb.html` als Fallback.
- Fünf Klicks auf das Comunio-Logo aktivieren die bestehende Finanz-Anzeigebedingung auf der aktuellen Seite; interne Navigation übernimmt den Parameter. Dies ist keine Zugriffskontrolle.
- Breite Tabellen bleiben vollständig und sind innerhalb eines fokussierbaren Bereichs horizontal scrollbar; Sortierung ist per Tastatur bedienbar.

### 6.1 Globale Suche (`.global-search`)
- Container: `.global-search` (flex, 280px max)
- Input: `.global-search-input` (Padding links 40px für Icon)
- Icon: `.global-search-input` (SVG Lupe, position absolute)
- Overlay: `.global-search-overlay` (fixed, backdrop-blur, z-index 200)
- Ergebnisse: `.global-search-results` (absolute, Glassmorphism, max-height 50vh)
- Item: `.search-result-item` (Logo 40px, Name, Position-Badge, Punkte, ID)
- Verhalten: Live ab 3 Zeichen, PlayerID-Suche, ESC/Click-outside schließt

### 6.2 Sidebar Collapse (`.side.collapsed`)
- Toggle-Button: `.side-toggle-btn` (32×32px, Rahmen `var(--rim)`, Hintergrund `#ffffff0d`, Hover `var(--glass-hi)`)
- Symbol: Pfeil (⇨/⇦) statt Rechtecke – zeigt bei ausgeklappter Sidebar nach links (einklappen), bei eingeklappter Sidebar nach rechts (ausklappen)
- Icon rotiert bei `side.collapsed` um 180° (CSS-Transform)
- State: `localStorage.sidebarCollapsed` (persistent)
- Body-Klasse: `body.sidebar-collapsed` wird gesetzt/entfernt (robustes CSS-Layout statt Adjacent Sibling)
- Rail-Mode: Width `--side-rail` (84px), Labels sanft ausgeblendet (`opacity: 0`, `max-width: 0`), Icons zentriert (`justify-content: center`, `margin: 0 auto`)
- Transition: Sidebar `width` 0.42s `cubic-bezier(.65, 0, .35, 1)`; Main-Content `margin-left`/`width` 0.42s `cubic-bezier(.65, 0, .35, 1)` (wie Master-Seite)
- Druck auf Button: `transform: scale(0.95)` (`:active`)
- Element wird oben in `.side__head` eingefügt (neben Brand-Logo, nicht unten in `.side__foot`)

### 6.3 Header (`.top`)
- Background: `rgba(255,255,255,0.04)` mit `backdrop-filter: blur(16px) saturate(140%)`
- Kein Border, Height ~56px, Sticky top z-index 50
- `.top__in`: max-width `--max`, flex, gap `--space-3`
- `.tools`: Global Search + Theme Toggle + Mobile Menu Button

### 6.4 Theme Toggle (Sidebar, Cirrel-Stil)
- **Element**: `.side__theme` (Zeile in der Sidebar-Fußzeile) mit Icon, Label und Schalter
- **Schalter**: `.side__switch` (42×24px, `border-radius: 99px`, Hintergrund `var(--card)` / `var(--accent)` (aktiv), weißer Knob)
- **Icons**: `.ico--sun` (Sonne, Gelb/Orange `#f59e0b`) und `.ico--moon` (Mond, muted)
- **Verhalten**: Klick auf Schalter wechselt zwischen `dark` ↔ `light` (2-Zustände). Kein „Auto“-Zustand über den Schalter.
- **Animation**: Opazität von Sonne/Mond wechselt über `opacity` + `transform` (translateX) mit `var(--ease)`\n- **Zustand**: `aria-checked="true"` → Dark (`data-theme="dark"`), `false` → Light (`data-theme="light"`)
- **Hinweis**: Der frühere `#themeToggleTop`/#`themeToggle` wurden entfernt; nur der Sidebar-Toggle bleibt.
- Steuerelement: `js/theme-manager.js` (ThemeManager) – wechselt zwischen `light` / `dark` / `auto`, speichert in `localStorage.theme`, feuert `themeChanged`-Event

### 6.5 Elf des Tages (`.elfdestages-*`, News-Typ ELFDESTAGES)
- Layout: Spieler werden nach Position gruppiert (Torwart, Abwehr, Mittelfeld, Sturm)
- Jede Position ist eine eigene Glass-Kachel mit Header: Symbol (Nav-Icon-Stil, 20×20, muted) + Label (Uppercase, 700) + Dots-Füller + Gesamtpunkte rechtsbündig (`gesamt: X Pkt.`)
- Spieler-Zeile: kleines Vereinslogo (16×16, keine Zeilenhöhen-Änderung) + klickbarer Spielername (blau, `.news-link--player`) + Stats (⚽ Tore / 📋 Vorlagen / 🟥 Rote Karte, nur wenn > 0, aus Points-DB) + Punkte rechtsbündig + Owner-Name (klickbar grün, `.news-link--user`, außer „Computer")
- Kein „Owner"-Vorwort mehr, keine Position pro Spieler (nur einmal als Gruppen-Header)
- Jeder News-Typ (ELF DES TAGES, SPIELERSTATUS, …) liegt in eigener `.card.card--flush news-art-card` Kachel, einklappbar (Standard offen)
- CSS-Klassen: `.elfdestages-groups` (Container), `.elfdestages-group` (Glass-Kachel pro Position), `.elfdestages-group__header`, `.elfdestages-group__icon`, `.elfdestages-group__label`, `.elfdestages-group__dots`, `.elfdestages-group__total`, `.elfdestages-group__players`, `.elfdestages-player` (Hover `var(--card-2)`), `.elfdestages-player__logo`, `.elfdestages-player__name`, `.elfdestages-player__stats`, `.elfdestages-player__points`, `.elfdestages-player__owner`, `.elfdestages-total` (Grand-Total am Block-Ende)
- Datenquelle: `data/News.json` → `art === 'ELFDESTAGES'` → `text` (JSON-Array mit `playerName`, `playerId`, `punkte`, `position`, `owner`); Stats + Vereinslogo aus Points-DB / Spieler-DB

### 6.6 Statistik-Seite (statistik.html)

- Die Reiter „User“ und „Spieler“ verwenden `.tabs` und sind mit Pfeiltasten bedienbar. Spieler-Ranglisten können zwischen allen Spielern der aktuellen Spielerdatenbank und den aktuellen Kadern der Ligamanager gefiltert werden.
- `.statistics-pair` und `.stat-grid--lb` bilden responsive Cirrel-Glass-Karten; jede Rangliste zeigt zunächst bis zu drei Einträge und klappt bei Bedarf bis zu zehn Einträge auf. Spielerlinks öffnen zuerst das gemeinsame Overlay.
- Der User-Reiter zeigt aktuelle KPIs, Spieltagspunkte als Chart mit zugänglicher Datentabelle, Transferaktivität und dynamische Ranglisten. Das Transfervolumen zählt einen abgeschlossenen Transfer einmal; stornierte Transfers werden ausgeschlossen. Kauf- und Verkaufsbalken zählen die jeweiligen Managerseiten, sodass ein Transfer zwischen zwei Managern in beiden Kategorien erscheint. Kaufdeals vergleichen den Marktwert beim Transfer mit dem Kaufpreis; Verkaufsdeals vergleichen den Verkaufspreis mit diesem Marktwert. Dies ist kein realisierter Gewinn.
- Ein historischer Teamwert ist mangels belegter historischer Kader nicht verfügbar; aktuelle Spielerbesitzer werden nicht rückwirkend als historische Kader ausgegeben.
- Der Spieler-Reiter wertet verfügbare Spieltagsdaten für Punkte, Bundesliga-Einsätze und Startelf, Minuten, Tore, Vorlagen, Scorer, xG, Disziplin und aktuellen Verletzungsstatus aus. `Tore − xG` ist die Abweichung von den erwarteten Toren. Für Punkte pro Einsatz sind mindestens drei Einsätze mit vollständigen Punktedaten erforderlich. Marktwertänderungen beziehen sich auf den in der Spielerdatenbank enthaltenen Vorwert; xA und xT sind mangels Datenquelle nicht enthalten.
- Die Finanztabelle ist nur bei bestehender Finanz-Anzeigebedingung sichtbar, nach Rohwerten sortierbar und mobil innerhalb eines fokussierbaren Bereichs scrollbar. Die Anzeigebedingung ist keine Zugriffskontrolle.
- Fehlende optionale Daten werden benannt; fehlende Kernquellen zeigen einen Fehler mit Wiederholungsfunktion. Ist Chart.js nicht erreichbar, bleiben die Punktedaten als Tabelle zugänglich.

### 6.5 Kompakte KPI-Gruppe (`.db-kpi-group`)
- Flex wrap, gap `--space-3`
- Cards: min-width 160px, padding `--space-3`
- Label: `--fs-xs`, uppercase, muted
- Value: `--fs-xl`, 700 weight, ink color

### 6.6 Player Link (`.player-link`)
- Color: Accent, font-weight 600, inline-flex
- Hover: Accent-hi, underline, Pfeil-Animation (opacity + translateX)

### 6.6b News Links (`.news-link`)
- `.news-link`: font-weight 600, border-bottom 1px transparent, hover: border-bottom currentColor, cursor pointer
- `.news-link--player`: color `var(--link-player)` (#0a84ff, Blau) — für Spielernamen
- `.news-link--player:hover`: color `var(--link-player-hover)` (#3d9bff)
- `.news-link--user`: color `var(--link-user)` (#30d1a0, Grün) — für Usernamen (außer "Computer")
- `.news-link--user:hover`: color `var(--link-user-hover)` (#63dfb8)
- CSS-Variablen: `--link-player`, `--link-player-hover`, `--link-user`, `--link-user-hover`

### 6.6c Dropdown-Optionen Kontrast
- `select { color-scheme: dark; }` erzwingt die native Popup-Liste im Dark Mode
- `select option`: Hintergrund `#12161f` (solide dunkel, nicht halbtransparentes `var(--card)`), Text `#f2f5fa` (ink), Padding `6px 10px`
- `select option:checked`, `:hover`, `:focus`: Hintergrund `#0a84ff` (accent), Text `#ffffff`
- `select option[value=""]`: Platzhalter-Einträge („Alle Vereine“, „Alle Positionen“…) in `#b6bfcd` (muted)

### 6.6d Filter-Leiste News (`.news-filters`)
- `.news-filters`: flex, flex-wrap, gap `var(--space-3)`, margin-top `var(--space-3)`
- `.news-search`: unterhalb des Suchfelds, margin-bottom `var(--space-3)`
- `.news-filters .input`, `.news-filters .select`: flex 1 1 160px, min-width 140px, width auto

### 6.6e Reset-Button (`.btn--reset`)
- display inline-flex, height 42px, padding 0 var(--space-4), border-radius 12px
- color `var(--ink-2)`, background `var(--card)`, box-shadow `inset 0 0 0 1px var(--line-2)`
- hover: color `var(--ink)`, background `var(--card-3)`, Glow `var(--accent-glow)`

### 6.6h Vereinslogo im News-Feed (`.elfdestages-player__club-logo`)

**Wie man ein Logo einbindet (WICHTIG – siehe Fehler-Historie unten):**

1. `getClubLogoHtml(clubId, alt)` in `js/news.js` ruft `window.getLogoFileName(String(clubId))` aus `js/utils.js` auf → liefert Dateiname (z.B. `leipzig.png`).
2. Pfad: `logos/<dateiname>` (relativ zum HTML-Root, z.B. `logos/leipzig.png`).
3. Das `` erhält die Klasse `.elfdestages-player__club-logo` (16×16px, verändert die Zeilenhöhe nicht).
4. `clubId` kommt aus `getClubIdForPlayer(playerId)` → liest `player.data.verein` aus der Spieler-DB (`window.getPlayerDb()`).

**FALLE (getestet per Playwright):**
- **`escapeNewsHtml()` war undefiniert** → jeder `getClubLogoHtml()`-Aufruf warf `ReferenceError`, wurde vom `try/catch` gefangen und gab `''` zurück → **kein Logo**. Lösung: direkte String-Einsetzung ohne `escapeNewsHtml()`.
- **Cache**: Nach CSS/JS-Änderungen Cache-Buster in `index.html` erhöhen (`?v=...`), sonst alte Version im Browser.

### 6.6i Elf des Tages – Grid-Spalten (`.elfdestages-player`)

**Regeln für konsistente Spaltenbreiten über alle Gruppen:**

| Spalte | Breite | Inhalt |
|---|---|---|
| 1 | `16px` | Vereinslogo (`.elfdestages-player__logo`) |
| 2 | `var(--elf-name-w)` | Spielername (`.elfdestages-player__name`) — dynamisch = längster Name + 10px |
| 3 | `50px` | Punkte (`.elfdestages-player__points`) |
| 4 | `140px` | Owner (`.elfdestages-player__owner`) |
| 5 | `minmax(100px, auto)` | Stats (`.elfdestages-player__stats`) — Tore/Vorlagen, mindestens 100px |

**`--elf-name-w` wird per JS gesetzt** (`requestAnimationFrame` nach `innerHTML`):
```js
const nameEls = container.querySelectorAll('.elfdestages-player__name');
let maxW = 0;
nameEls.forEach(el => { const w = el.scrollWidth || el.offsetWidth || 0; if (w > maxW) maxW = w; });
container.style.setProperty('--elf-name-w', (maxW + 10) + 'px');
```

**WICHTIG:** Keine `minmax(0, auto)` für die letzte Spalte — das kollabiert auf 0px auf schmalen Viewports. Stattdessen `minmax(100px, auto)`.

### 6.6f KPI-Kacheln
- `.db-kpi-group .card`: padding `var(--space-3) var(--space-4)` (Text nicht mehr am Rand)
- `.db-kpi-label`: `var(--fs-sm)`, muted, `white-space: nowrap`, `overflow-wrap: normal` — niemals umbrechen
- `.db-kpi-value`: clamp(16px, 2vw, 20px), font-weight 700, `var(--ink)`, `white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis` — niemals umbrechen

### 6.6g News Listenkopf (`.em-list__head`)
- border-bottom `1px solid var(--line)`, padding 14px

## 8. Index (News) — Spezifische Änderungen

### 8.1 Entfernte Elemente
- KPI-Kachel "User aktiv" entfernt (User gesamt nicht mehr gewünscht)

### 8.2 KPI-Werte
- "News gesamt", "Heute", "Transfers" werden nun aus `allNewsDays` berechnet (`js/news.js`, `updateKpis()`)
- POSITIONSWECHSEL mit unbekannter alter Position werden nicht gezählt

### 8.3 UNBEKANNT-Filter
- Funktion `isInvalidPositionChange(item)` in `js/news.js`
- POSITIONSWECHSEL mit `oldPos === ''` / `'UNBEKANNT'` / `'UNKNOWN'` werden weder angezeigt noch gezählt
- Betrifft Listen-Ansicht und Detail-Panel

### 8.4 Links
- User (außer Computer) und Player werden als `.news-link` gerendert
- Player: blau (`--link-player`), User: grün (`--link-user`)

### 6.7 Transfer Storno (`.transfer-cancelled`)
- Row: Background `var(--bad-soft)`, opacity 0.7
- Badge: `.transfer-storno-badge` (rot, `(Storno)`)
- Prefix: `.transfer-storno-x` (rotes ✕ vor Name)

### 6.8 Dropdown Menu (`.dropdown-menu`)
- Position: absolute, top calc(100% + 4px), right 0, z-index 100
- Glassmorphism: `backdrop-filter: blur(20px)`, border `var(--line)`
- Items: Padding `--space-2 --space-3`, hover → accent color

### 6.9 Tab System (`.overview-tabs` / `.tab-content`)
- Buttons: `.tab-button` (ghost, padding, muted → accent on active)
- Active: Border-bottom 2px accent, color accent
- Panels: `.tab-content` (display none), `.active` → display block

### 6.10 Club Nav (`.club-nav-item` / `.club-nav-logo`)
- Button: transparent, padding, hover card-2
- Logo: 32px, border-radius 50%, background card, object-fit contain

### 6.11 Balkendiagramm Aufstellung (`.lineup-club-bar`)
- Container: Height 8px, background `var(--line)`, border-radius 4px
- Fill: `var(--accent-grad)`, width proportional (0-11 → 0-100%)
- Label: `${count} / 11` mit font-variant-numeric tabular-nums

## 7. Global Search (Spielersuche)


### 7.1 Trigger-Button (Header)
- `.global-search`: relativer Container, z-index 150
- `.global-search-trigger`: runder Button (50% border-radius), 36×36px, Hintergrund `var(--accent-soft)`, Text `var(--ink)`, cursor pointer; Hover: `var(--accent)` + `color: #fff` + `scale(1.05)`
- SVG-Icon: 18×18px, `stroke-linecap="round"`, `stroke-linejoin="round"`
- Kein sichtbarer Input im Header – erst nach Klick auf die Lupe öffnet sich das Overlay


### 7.2 Overlay / Layer
- `.global-search-layer`: `position: fixed`, voller Viewport, `z-index: 900`, `background: rgba(0,0,0,0.55)`, `backdrop-filter: blur(6px)`, `display: none` (centriert via flex)
- `.global-search-layer.is-open`: `display: flex`
- `.global-search-panel`: max-width 640px, max-height 80vh, `background: var(--card)`, `border: 1px solid var(--line)`, `border-radius: var(--r-lg)`, `box-shadow: var(--shadow-xl)`, `overflow: hidden`


### 7.3 Overlay-Kopf
- `.global-search-header`: Padding `var(--space-5)`, `border-bottom: 1px solid var(--line)`, flex layout mit Lupe-Icon, Input, Close-Button und Zähler
- `.global-search-input`: `flex: 1`, `background: transparent`, `border: 0`, `outline: none`, `color: var(--ink)`, `font-size: var(--fs-base)`, `font-weight: 500`; Placeholder `var(--muted)`
- `.global-search-close`: transparenter Button, `color: var(--muted)`, Hover: `background: var(--card-2)`, `color: var(--ink)`
- `.global-search-count`: `margin-left: auto`, `font-size: var(--fs-sm)`, `color: var(--muted)` (zeigt "X Spieler")


### 7.4 Spieler-Liste
- `.global-search-list`: `overflow-y: auto`, `max-height: 60vh`
- `.gs-row`: flex, `align-items: center`, gap `var(--space-4)`, Padding `var(--space-3) var(--space-5)`, `border-bottom: 1px solid var(--line-2)`, cursor pointer; Hover: `background: var(--card-2)`; letzte Zeile ohne Border
- `.gs-logo`: 40×40px, `object-fit: contain`, `border-radius: var(--r-sm)`, `background: var(--bg-2)`; bei Fehler → inline SVG-Platzhalter (keine Endlosschleife)
- `.gs-info`: `flex: 1`, `min-width: 0`
- `.gs-name`: font-weight 600, `color: var(--ink)`, `font-size: var(--fs-base)`, `white-space: nowrap`, `text-overflow: ellipsis`
- `.gs-meta-row`: flex, gap `var(--space-3)`, margin-top `var(--space-1)`, `font-size: var(--fs-sm)`, `color: var(--muted)`, `flex-wrap: wrap`
- `.gs-status`: inline-flex, gap 4px
- `.gs-status-dot`: 8×8px, `border-radius: 50%`, grün (`var(--ok)`) = aktiv, rot (`var(--danger)`) = verletzt, orange (`var(--warn)`) = aufbau
- `.gs-badge`: Hintergrund `var(--accent-soft)`, Text `var(--accent-text)`, padding 2px 8px, `border-radius: var(--r-sm)`, font-weight 600, fs-2xs (Position)
- `.gs-value`: `font-variant-numeric: tabular-nums`, font-weight 600, `color: var(--ink)` (Punkte, Marktwert)
- `.gs-trend`: 16×16px, `color: var(--muted)`; `--up`: `var(--ok)` (↑), `--down`: `var(--danger)` (↓)


### 7.5 Verhalten (JS)
- Klick auf Lupe → Overlay öffnet sich mit **Top 50 Spielern nach Marktwert** (absteigend sortiert)
- Beim Tippen werden alle Spieler durchsucht (ab 1 Zeichen), sortiert nach Namensbeginn, max. 50 Treffer
- Logos werden über `DATA_URLS.logos + getLogoFileName(clubId)` geladen (globale Funktion aus `js/utils.js`)
- Trendpfeil (↑/↓) aus `MarktwerteJson.txt`; Status-Dot aus `InjuriesDB.json` (via `buildInjuriesMap`)
- Klick auf ein Suchergebnis öffnet `player.html?id=<id>` im selben Tab.
- Escape oder Klick außerhalb schließt das Overlay


### 7.6 Mobile
- `.global-search-layer` Padding `var(--space-4)` statt `var(--space-6)`
- `.global-search-panel` max-height 90vh
- `.global-search-header` Padding `var(--space-4)`
- `.gs-row` Padding `var(--space-3) var(--space-4)`

## 9. playerDb.html — Spielerdatenbank 2.0 (Cirrel Style)

### 9.1 Filter-Anordnung
- `.filter-form-row`: flex-wrap, gap `var(--space-3)`, align-items: center
- Reihenfolge: **Spielername** (Suche, breit) → **Verein** → **Position** → **Status** → **Besitzer**
- `.filter-form-row label.input__label`: uppercase, font-size `var(--fs-xs)`, muted
- `.filter-form-row .input`: width 100%
- `.filter-pills`: margin-bottom: 0 (kein Abstand unter der Pill-Row)

### 9.2 Nicht-in-Liga-Pill (`.pill--inactive` / `.pill--active`)
- Standard: inaktiv (`.pill--inactive`), Hintergrund `var(--card-2)`, Text `var(--muted)`, Border `var(--line)`
- Hover: Farbe `var(--ink)`, Border `var(--line-2)`
- Aktiv: `.pill--active` (accent-grad, wie News-Filter-Pills)
- Klick schaltet zwischen den Zuständen um, aktualisiert die Anzahl im `.pill__count` und die Spielerliste
- Alte versteckte Checkbox `#hideNonLeague` wurde entfernt

### 9.3 Tabellen-Spalten (playerDb.html)
- **Spalte 1 (Status-Punkt, 24px)**: Dezenter farbiger Punkt (grün=AKTIV, rot=VERLETZT, gelb=GESPERRT, blau=REHA/AUFBAU, muted=NICHT_IN_LIGA). Keine Farbe hinter dem Status-Text.
- **Spalte 2 (Verein / Name)**: Logo links, darunter Vereinsname (klein, muted), darüber Spielername (fett). Sortierbar nach Name. Filter sucht nach Verein und Name.
- **Spalte 3 (Position)**: Position-Logo mit Tooltip (Haupt + Nebenpositionen).
- **Spalte 4 (Status)**: Status-Indikator mit Tooltip.
- **Spalte 5 (Punkte)**: Zahl, rechtsbündig.
- **Spalte 6 (Marktwert)**: Formatiert (Tsd./Mio. €), rechtsbündig, mit Trend-Pfeil.
- **Spalte 7 (Graf, 90px)**: Kleiner SVG-Balken-Chart für die letzten 5 Spieltage (Punkte). Bei fehlenden Daten: "—".
- **Spalte 8 (Besitzer)**: Name des Besitzers oder "Computer".
- Standard-Sortierung: Marktwert absteigend (Spalte Index 5)
- Wert/Punkt wurde aus der Tabelle entfernt und ist nur noch im Spieler-Detail-Layer (Effizienz-Kachel) sichtbar.

### 9.4 Trend-Mini (`.trend-mini`)

### 9.4 Trend-Mini (`.trend-mini`)
- `.trend-mini.trend-up`: weißer Text auf **grün** (`var(--good)`)
- `.trend-mini.trend-down`: weißer Text auf **rot** (`var(--bad)`)
- `.trend-mini.trend-eq`: weißer Text auf **weiß** (`var(--ink)`) — gleichbleibend als Kreis
- 16×16px, border-radius 4px, font-weight 700, font-size 11px

### 9.5 Spieler-Detail-Layer (Overlay)
- `.player-detail-layer`: fixed, inset 0, z-index 1200, `rgba(4,7,13,0.6)` + `backdrop-filter: blur(8px)`, Inhalt rechtsbündig (`justify-content: flex-end`)
- Hintergrund-Overlay (::before): Abdunkelt den Hintergrund, fade-in Animation
- Close-Button: `.player-detail-close` (rund, 40×40px, card-2, z-index 1210, oben rechts)
- `.player-detail-panel`: max-width 480px, height 100vh, Glassmorphism, `var(--shadow-lg)`, Animation `pdSlideIn` (von rechts eingefahren), kein border-radius
- Bei ≤640px: Panel 100vw Breite
- `.player-detail-content`: overflow-y: auto (Scrollbalken bei viel Inhalt), flex: 1, min-height: 0
- `.pd-head`: Logo (64×64px), Name, Meta (Position-Logo, Status-Chip, Verein & Besitzer untereinander in `.pd-club-owner`), Profil-Link
- `.pd-hero`: Marktwert (fs-3xl) mit Trend-Mini + Delta (grün/rot/weiß)
- `.pd-groups`: Grid mit `.pd-group` (card-2, border, padding) pro Kategorie
- `.pd-tiles`: Grid `repeat(auto-fit, minmax(130px, 1fr))`, `.pd-tile` (card, border, padding, zentriert)
- `.pd-sparkline`: SVG-Linien-Chart aus MarktwerteJson (grün/rot abhängig von Richtung)
- `.pd-links`: Buttons für Ligainsider, Transfermarkt, com-analytics (aus `player.data`) mit ↗
- `.pd-footer`: Link "Alle Details & Statistiken anzeigen →" zu `player.html?id=<id>`
- ESC + Klick außerhalb schließt das Overlay
- Wert pro Punkt (Effizienz): Nur im Overlay als `.pd-tile` in der "Effizienz"-Gruppe (NICHT in der Tabelle)

### 9.6 Status-Chips
- `.status-aktiv`: grün (`var(--good)` / `var(--good-soft)`)
- `.status-verletzt`, `.status-gesperrt`: rot (`var(--bad)` / `var(--bad-soft)`)
- `.status-reha`, `.status-aufbau`: orange (`var(--warn)` / `var(--warn-soft)`)
- `.status-nichtliga`: muted (`var(--muted)` / `var(--card-2)`)

### 9.7 Mobile (≤640px)
- Overlay: padding `var(--space-3)`, Close-Button 34×34px
- `.pd-head`: flex-direction column
- `.pd-tiles`: 2 Spalten
- `.pd-head-actions`: Button width 100%

### 9.8 Layout: KPIs oben, Filter darunter (Resize-Fix)
- KPIs und Filter stehen in **zwei getrennten Zeilen** (nicht mehr in einem gemeinsamen Flex-Container)
- `.db-kpi-row`: eigene Zeile oben, enthält `.db-kpi-group` (Grid, `repeat(auto-fill, minmax(175px, 1fr))`)
- `.filter-form-row`: eigene Zeile unterhalb, `flex-wrap: wrap`, `gap: var(--space-3)`, `align-items: center`
- Bei ≤760px: Filter-Felder werden auf 100% Breite gezwungen (untereinander statt nebeneinander), damit nichts verschwindet
- Die Tabelle ist **nicht mehr** im Filter-Container enthalten (war der Root-Cause für „Filter verschwinden beim Resize“)

### 9.9 Charts im Spieler-Detail-Layer (Chart.js)
- `.pd-chart-grid`: Grid `1fr 1fr` (Desktop), `1fr` (Mobile ≤640px), `gap: var(--space-3)`
- `.pd-chart-card`: Card-Design, `border-radius: var(--r-md)`, `padding: var(--space-3) var(--space-4)`
- `.pd-chart-line`: Höhen-Container 160px für Linien-Chart (Marktwerte)
- `.pd-chart-bar`: Höhen-Container 160px für Balken-Chart (Punkte pro Spieltag)
- `.pd-chart-canvas`: `position: absolute, inset: 0`, füllt den Container aus
- **Marktwerte-Chart**: Linien-Chart (type: 'line'), gefüllt, `tension: 0.4`, Farbe `#0a84ff` (Chart.js kann **keine** CSS-Variablen auflösen → echte Hex-Farbe statt `var(--accent)`), Verlauf aus `MarktwerteJson`
- **Punkte-pro-Spieltag-Chart**: Balken-Chart (type: 'bar'), `borderRadius: 4`, vertikaler Blau-Türkis-Verlauf von unten nach oben gemäß Abschnitt 2.1; Farben zur Laufzeit aus den Theme-CSS-Variablen lesen.

### 9.9a SVG-Punkteverlauf im Spieler-Overlay
- `.pd-points-bar` nutzt einen SVG-`linearGradient` mit `x1=0, y1=1, x2=0, y2=0`: Blau unten, Türkis oben gemäß Abschnitt 2.1. Die Stop-Farben referenzieren `--chart-bar-start` und `--chart-bar-end`, damit Dark/Light automatisch stimmen.

### 9.10 Effizienz-Kachel (Wert pro Punkt)
- `.pd-value-per-point`: Label + großer Wert, `align-items: baseline`
- Wert = `Marktwert ÷ Punkte` (größer = schlechter, kleiner = besser)
- Grün (`var(--good)`) wenn vorhanden, sonst '—'

### 9.11 KPI-Umbruch-Fix + „Nicht aktive Spieler“-Kachel (playerDb.html)
- **`.db-kpi-label` / `.db-kpi-value`**: `white-space: nowrap !important` — weder Label noch Wert dürfen jemals umbrechen (z. B. „DURCHSCHNITTSWERT €2.165.734“ bleibt auf einer Zeile).
- **Neue KPI-Kachel „Nicht aktive Spieler“**: Zählt alle Spieler aus dem Pool, deren Status von `getPlayerStatus(player.id)` ungleich `'AKTIV'` ist (verletzt, gesperrt, NICHT_IN_LIGA, UNBEKANNT etc.). Element-ID: `#kpiNotActivePlayers`. Wird in `updateKPIs()` (js/playerDb.js) berechnet und bei jedem Filter-Wechsel neu gerendert.
- **Grid-Mindestbreite**: `.db-kpi-row` verwendet `minmax(175px, 1fr)` (vorher `150px`), damit lange Labels wie „DURCHSCHNITTSWERT“ oder „NICHT AKTIVE SPIELER“ ohne Umbruch passen.

### 9.12 Früheres Player-Glass-Tile-System
Die folgenden `.pd-*`-Komponenten beschreiben das bestehende Spieler-Overlay bzw. den früheren Seitenstand, nicht das neue Dashboard. Dessen aktueller Aufbau steht unter „Pages & Routing“.
- **Grundprinzip**: Jede Fläche (Hero, Kacheln, Tab-Panels, Tabellen, Charts) besteht aus einzelnen `.pd-tile`-Elementen mit Glassmorphism.
- **.pd-tile**:
  - Hintergrund: `var(--glass)` oder `var(--glass-hi)` (semi-transparent, abhängig von Hierarchie)
  - `backdrop-filter: var(--blur)` (30px blur + 150% saturation)
  - `border-radius: var(--r-sm)` (12px) für kleine Kacheln, `var(--r-md)` (16px) für Gruppen
  - `box-shadow: inset 0 1px 0 var(--edge), inset 0 0 0 1px var(--rim), var(--glow), var(--shadow-lg)` (Kantenlicht + Glass-Rand + Glow + tiefer Schatten)
  - `padding: var(--space-2) var(--space-3)` (8px / 12px) für Innenabstand
  - `text-align: center` für Werte
- **.pd-group** (Gruppencontainer):
  - `background: var(--card-2)` (leicht transparente Karte)
  - `border: 1px solid var(--line)`
  - `border-radius: var(--r-md)` (16px)
  - `padding: var(--space-3)` (12px)
  - Enthält mehrere `.pd-tile`-Kacheln in CSS Grid (`repeat(auto-fit, minmax(120px, 1fr))`).
- **.pd-tiles** (Grid für Kacheln):
  - `display: grid`
  - `grid-template-columns: repeat(auto-fit, minmax(120px, 1fr))` (mindestens 120px pro Kachel)
  - `gap: var(--space-2)` (8px)
- **pd-tile small** (Label): `font-size: var(--fs-2xs)` (11px), `color: var(--muted)`, `text-transform: uppercase`, `letter-spacing: 0.05em`, `display: block`.
- **pd-tile b** (Wert): `font-size: var(--fs-md)` (13.5px), `font-weight: 700`, `color: var(--ink)`, `font-variant-numeric: tabular-nums`.
- **.tone-positive b**: `color: var(--good)` (#4fdc78).
- **.tone-negative b**: `color: var(--bad)` (#ff6f66).

### 9.13 Historische Player-Detail-Tabs
Dieser Abschnitt dokumentiert die frühere, ersetzte Sechs-Tab-Ansicht. Das aktuelle Dashboard hat die drei Tabs Leistung & Markt, Historie und Vergleich.
- **Tab-Navigation**:
  - `.tabs` flex-container, gap `var(--space-1)` (4px), `overflow-x: auto`.
  - `.tab-button`: Hintergrund `var(--card-2)`, Border `var(--line)`, Border-radius `var(--r-md)` (16px), Padding `var(--space-1) var(--space-3)`, Font `var(--fs-sm)` (12.5px), `font-weight: 600`, `color: var(--ink-2)`.
  - Hover: `background: var(--card)` (leicht heller), `color: var(--ink)`.
  - Aktiv: `background: var(--accent-soft-solid)`, `color: var(--ink)`, `border-color: var(--accent)`.
- **.tab-panel**: `display: none`; `.active` → `display: block`.
- **Info-Tab** (`.pd-hero` + `.pd-groups`):
  - Hero: Marktwert prominent oben, mit Trend-Pfeil (▲/▼/●) und Delta.
  - Gruppen: Saison (Punkte, Ø-Punkte, Spiele, Tore, Vorlagen, 11 des Tages), Marktwerte (Marktwert, Vorheriger, Real, Transfermarkt), Stammdaten (Position, Nationalität, Alter, Größe, Trikot, Fuß, Länderspiele), Effizienz (Wert/Punkt, Punkte/Spiel, xG-Effizienz).
- **Punkte-Tab** (`.points-panel`):
  - Punktetrend-Chart (Linien-Chart, 200px Höhe) + Zusammenfassungs-Kacheln (Spieltage gesamt, Ø Punkte, Beste, Schwächste, Gesamt) + Matchday-Karten (einzelne Karten pro Spieltag mit Punkten, Zeit, Note).
- **Historie-Tab** (`.history-panel`):
  - Transfer-Tabelle (Datum, Verkäufer, Käufer, Preis, Wert; Storno-Zeilen rot markiert).
  - Verletzungs-Historie (Cards mit Beginn, Dauer, Statuswechsel, Meldung).
  - Historische Saisons (Saison → Punkte).
- **Rivalen-Tab** (`.rivals-panel`):
  - Kontroll-Leiste: Positions-Select, „Nur Hauptposition“-Checkbox, „Alle Vereine“-Checkbox, Reset-Button.
  - Tabelle: Spieler (Logo+Name+ID), Status (Dot+Text), Ligainsider Rang, Marktwert (+Trend), Realwert, Punkte, Besitzer.
- **Marktwerte-Tab** (`.mv-panel`):
  - Chart (Linien-Chart, 200px, Daten aus MarktwerteJson).
  - Aktuelle Werte (Kacheln: Aktueller Wert, Vorheriger, Änderung, Realwert, Transfermarkt).
  - Donut-Chart (Comunio vs Realwert vs Transfermarkt, `cutout: '70%'`, Legende unten).
- **LigaInsider-Tab** (`.li-panel`):
  - Kachel-Grid (Rang, Punkte, Einsätze bewertet, Durchschnittsnote, Durchschnittsminuten, Durchschnittspunkte, letztes Update).
  - Radar-Chart (Comunio Punkte vs LigaInsider Ø).

### 9.14 Chart.js-Integration
Die folgende Beschreibung stammt aus der früheren Ansicht. Das aktuelle Dashboard verwendet ein Linien- und ein Balkendiagramm mit Tabellenalternativen; es verwendet keinen Donut- oder Radarvergleich.
- **Farben**: Chart.js kann **keine** CSS-Variablen auflösen → echte Hex-Werte verwenden:
  - Linien: `#0a84ff` (accent), Füllung `rgba(10,132,255,0.15)`.
  - Punkte: `#30d158` (in/positiv), Füllung `rgba(48,209,88,0.15)`.
  - Donut: `['#0a84ff', '#30d158', '#ff9f0a']`.
  - Radar: `borderColor: '#0a84ff'`, `backgroundColor: 'rgba(10,132,255,0.25)'`.
- **Tooltips**: Titel = Datum/Spieltag, Label = formatierter Wert (Tsd./Mio. €).
- **Scales**: Y-Achse `beginAtZero: false`, Ticks `color: '#b6bfcd'`, Font `size: 11`; X-Achse `grid: { display: false }`, Ticks `maxRotation: 0`, `autoSkip: true`.
- **Animation**: `duration: 400` ms.

### 9.15 Player-Detail-Layer (Overlay)
- **Layer**: `.player-detail-layer` fixed, inset 0, z-index 1200, Hintergrund `rgba(4,7,13,0.6)` + `backdrop-filter: blur(8px)`, Inhalt rechtsbündig (`justify-content: flex-end`), `overflow: hidden`.
- **Panel**: `.player-detail-panel` max-width 480px, height 100vh, Glassmorphism (`var(--glass-hi)` + `var(--blur)`), `border-radius: var(--r-lg)` (26px), `box-shadow: var(--shadow-lg)`, Animation `pdSlideIn` (von rechts einfahren).
- **Close-Button**: `.player-detail-close` rund, 40×40px, `background: var(--card-2)`, z-index 1210, oben rechts.
- **Content**: `.player-detail-content` overflow-y auto, flex: 1, min-height: 0; Custom Scrollbar 12px (Track `rgba(255,255,255,0.08)`, Thumb `var(--line-2)`, Radius 12px).
- **Responsive (≤640px)**: Panel max-width 100vw, Close-Button 34×34px, `.pd-head` flex-direction column, `.pd-tiles` 2 Spalten, Button width 100%.

### 9.16 Status-Chips
- `.status-aktiv`: grün (`var(--good)` / transparent), `.status-verletzt`, `.status-gesperrt`: rot (`var(--bad)` / transparent), `.status-reha`, `.status-aufbau`: orange (`var(--warn)` / transparent), `.status-nichtliga`: muted (`var(--muted)` / `var(--card-2)`), `.status-unbekannt`: muted.
- Chips: `padding: 2px 8px`, `border-radius: var(--r-sm)`, `font-size: var(--fs-xs)`, `font-weight: 700`, `text-transform: uppercase`, `letter-spacing: 0.05em`.

### 9.17 Delta / Trend-Pfeile
- `.pd-delta`: `font-size: var(--fs-sm)`, `font-weight: 600`, `margin-left: 6px`, `vertical-align: middle`.
  - `.tone-positive`: `color: var(--good)` (#4fdc78).
  - `.tone-negative`: `color: var(--bad)` (#ff6f66).
  - `.tone-flat`: `color: var(--muted)`.
- `.trend-mini`: 16×16px Inline-Block, `border-radius: 4px`, `font-weight: 700`, `font-size: 11px`.
  - `.trend-up`: weißer Text auf **grün** (`var(--good)`).
  - `.trend-down`: weißer Text auf **rot** (`var(--bad)`).
  - `.trend-eq`: weißer Text auf **weiß** (`var(--ink)`).

### 9.18 Externe Links (.pd-links / .pd-link-btn)
- `.pd-links`: Flex-Wrap, gap `var(--space-2)`, margin-top `var(--space-2)`.
- `.pd-link-btn`: `padding: 6px 12px`, `background: var(--card-2)`, `border: 1px solid var(--line)`, `border-radius: var(--r-sm)`, `font-size: var(--fs-sm)`, `font-weight: 600`, `color: var(--ink)`, `text-decoration: none`, `transition: all var(--ease)`.
  - Hover: `background: var(--card-3)`, `border-color: var(--line-2)`, `color: var(--ink)`.
  - `.pd-link-primary`: `background: var(--accent)`, `color: var(--accent-ink)`, `border-color: transparent`.
    - Hover: `background: var(--accent-hi)`.

### 9.19 Layout-Responsive (früherer Seitenstand und Overlay)
Für das neue Spieler-Dashboard gilt abweichend: Die globale Suche bleibt mobil erreichbar und das mobile Menü öffnet die Sidebar. Die Overlay-Regeln unten gelten weiterhin für das separate Overlay.
- **≤760px**:
  - `.content` overflow-x hidden, width 100%, max-width 100vw.
  - `.side` display none.
  - `.global-search` display none.
  - `.top__hello b` font-size `var(--fs-2xl)`.
- **≤640px**:
  - `.player-detail-layer` padding `var(--space-3)`.
  - `.player-detail-close` top/right `var(--space-3)`, width/height 34px.
  - `.pd-head` flex-direction column, gap `var(--space-3)`.
  - `.pd-logo` width/height 48px.
  - `.pd-head-actions` align-self stretch, margin-top `var(--space-2)`, Button width 100%.
  - `.pd-tiles` grid-template-columns repeat(2, 1fr), gap `var(--space-2)`.

## 10. voraussichtlicheAufstellung.html — Aufstellungen (Cirrel Design System)

### 10.1 Owner-Balken (`.owner-stat-item`)
- Besitzerstatistik: eine gemeinsame, abgerundete Cirrel-Glass-Kachel mit Blur, Innenkante und Glanz. Überschrift „Spieler in den voraussichtlichen Aufstellungen“. Darunter kompakte User-Zeilen in zwei Spalten ab Tabletbreite und drei Spalten ab 1200 px. Je Zeile stehen Name, ausschließlich die numerische Spieleranzahl und der Verlaufsbalken ohne Überlappung. Lange Namen werden mit Ellipsis gekürzt. Unter 720 px bleibt die mobile gestapelte Darstellung erhalten. Marktwert wird nicht gezeigt.
- `.owner-stat-bar`: `height: 8px`, `width: 100%`, Track `var(--line)`, runde Enden.
- `.owner-stat-bar-fill`: horizontaler Blau-Türkis-Verlauf gemäß Abschnitt 2.1, Füllbreite in %, `transition: width 0.3s ease`.
- Desktop und Tablet-Querformat: Name/Anzahl und Balken bleiben in einer Zeile; Mobil: Balken unter der Kopfzeile. Alle Ansichten ohne horizontalen Overflow.
### 10.2 Selection-Info Overlay (`.sel-*`)
- `.sel-head`: Flex, `align-items: center`, `gap: var(--space-2)`, `border-bottom: 1px solid var(--line)`.
- `.sel-owner`: `font-weight: 600`, `color: var(--ink)`.
- `.sel-body`: `display: flex`, `gap: var(--space-2)`.
- `.sel-label`: `font-size: var(--fs-xs)`, `color: var(--muted)`, `margin-bottom: 4px`.
- `.sel-chips`: `display: flex`, `gap: var(--space-2)`, `margin-left: auto`.
- `.sel-chip`: Padding `4px 10px`, `font-size: var(--fs-xs)`, `font-weight: 600`, `background: var(--card-2)`, `border: 1px solid var(--line)`, `color: var(--ink)`, `cursor: pointer`, `transition: all var(--ease)`.
- `.sel-chip-warning`: `background: var(--warn-soft)`, `color: var(--warn)`.
- `.sel-status`: `font-size: var(--fs-sm)`, `color: var(--ink-2)`.
- `.sel-none`: `text-align: center`, `color: var(--muted)`.
- `.sel-close`: Kein Hintergrund/Border, `cursor: pointer`, `font-size: var(--fs-sm)`.

### 10.3 Lineup Club Card (`.lineup-club-card`)
- Volle Breite: `grid-column: span 12`.
- Glassmorphism: `background-color: var(--glass)`, `border-radius: var(--r-lg)`, `min-width: 0`, `box-shadow: inset 0 1px 0 var(--edge), inset 0 0 0 1px var(--rim), var(--shadow)`, `padding: var(--space-4)`, `margin-bottom: var(--space-3)`, `backdrop-filter: blur(20px) saturate(180%)`, `border: 1px solid var(--line)`, `position: relative`, `transition: transform var(--ease), box-shadow var(--ease)`.
- Header: `display: flex`, `align-items: center`, `gap: var(--space-2)`, `margin-bottom: var(--space-3)`, `padding-bottom: var(--space-3)`, `border-bottom: 1px solid var(--line)`.
- Logo: `width: 32px`, `height: 32px`, `object-fit: contain`, `flex-shrink: 0`.
- Info: `flex-direction: column`, `gap: var(--space-2)`.
- Name: `font-weight: 700`, `color: var(--ink)`.
- Bar: Höhe 6px, `background: var(--card-2)`, `border-radius: 99px`, `overflow: hidden`.
- Bar-Füllung: `width: var(--barPercent)%`, `height: 100%`, `border-radius: 99px`, horizontaler Verlauf nach Abschnitt 2.1, `transition: width 0.3s ease`.
- Zählstand: `font-size: var(--fs-xs)`, `font-weight: 700`.
- Body: `padding: var(--space-3)`.

### 10.4 Lineup Table (`.lineup-table`)
- `border-collapse: collapse`, `width: 100%`, `font-size: var(--fs-md)`.
- Zellen: `padding: var(--space-3)`, `text-align: left`, `border-bottom: 1px solid var(--line)`.
- Kopfzeile: `color: var(--muted)`, `font-weight: 600`.
- Hover-Zeile: `background: var(--card-2)`.

### 10.5 Club Navigation (`.club-nav-item` / `.club-nav-logo` / `.club-nav-flash`)
- `.club-nav-item`: `display: inline-block`, `padding: var(--space-2)`, `margin-right: var(--space-2)`, `background: var(--card)`, `border: 1px solid var(--line)`, `border-radius: var(--r-md)`, `cursor: pointer`, `transition: all var(--ease)`.
- Logo: `width: 24px`, `height: 24px`, `object-fit: contain`.
- Flash-Animation: `animation: flash 1.5s ease forwards`, `from: box-shadow: 0 0 0 0 rgba(255,255,255,0.4)`, `to: box-shadow: 0 0 0 6px rgba(255,255,255,0)`.

### 10.6 Non-Starter Table (`.non-starter-table`)
- `border-collapse: collapse`, `width: 100%`, `font-size: var(--fs-md)`.
- Zellen: `padding: var(--space-3)`, `text-align: left`, `border-bottom: 1px solid var(--line)`.
- Hover-Zeile: `background: var(--card-2)`.

### 10.7 Empty State (`.lineup-empty`)
- `text-align: center`, `padding: var(--space-4)`, `color: var(--muted)`, `font-size: var(--fs-sm)`.

### 10.8 Selected Row (`.selected`)
- `background: var(--accent-soft)`, `color: var(--accent-text)`, `border: 1px solid var(--accent)`, `padding: var(--space-2)`, `border-radius: var(--r-sm)`.

### 10.9 Note Badges (`.note-badge` / `.note-bad` / `.note-good` / `.note-mid`)
- `inline-flex`, `align-items: center`, `gap: 4px`, `padding: 2px 8px`, `font-size: var(--fs-2xs)`, `font-weight: 700`, `border-radius: 10px`, `white-space: nowrap`.
- `.note-bad`: `background: var(--bad-soft)`, `color: var(--bad)`.
- `.note-good`: `background: var(--good-soft)`, `color: var(--on)`.
- `.note-mid`: `background: var(--warn-soft)`, `color: var(--warn)`.

### 10.10 Statistik-Karten Hover-Animation (`.stat-card`)
- `transition: transform var(--ease), box-shadow var(--ease)`.
- Hover: `transform: translateY(-2px)`, `box-shadow: var(--shadow-lg)`.

### 10.11 Statistik-Karten Header & Einträge
- `.stat-card h3`: `margin: 0`, `font-size: var(--fs-md)`, `font-weight: 600`, `color: var(--ink)`, `display: flex`, `align-items: center`, `gap: var(--space-2)`.
- `.stat-card h3 .stat-icon`: `font-size: var(--fs-lg)`.
- `.stat-card-content`: `display: flex`, `flex-direction: column`, `gap: var(--space-2)`.
- `.stat-entry`: `display: flex`, `align-items: baseline`, `justify-content: space-between`, `gap: var(--space-2)`.
- `.stat-entry-rank`: `color: var(--muted)`, `font-weight: 600`, `font-size: var(--fs-sm)`, `min-width: 18px`.
- `.stat-entry-main`: `font-size: var(--fs-md)`, `font-weight: 700`, `color: var(--ink)`, `font-variant-numeric: tabular-nums`.
- `.stat-entry-secondary`: `font-size: var(--fs-sm)`, `color: var(--muted)`, `text-align: right`.
- `.stat-card .stat-entry.hidden-entry`: `display: none`.
- `.stat-card.expanded .stat-entry.hidden-entry`: `display: flex`.
- `.stat-card-footer`: `margin-top: var(--space-3)`, `display: flex`, `justify-content: flex-end`.
- `.toggle-button`: `background: var(--card)`, `border: 1px solid var(--line-2)`, `border-radius: var(--r-sm)`, `color: var(--ink-2)`, `font-family: inherit`, `font-size: var(--fs-sm)`, `font-weight: 600`, `padding: 6px 12px`, `cursor: pointer`, `transition: all var(--ease)`.
- `.toggle-button:hover`: `background: var(--card-2)`, `color: var(--ink)`, `border-color: var(--accent)`.

## 11. Userübersicht (useruebersicht.html) — Cirrel Design System

### 11.1 Layout-Struktur
- **KPI-Bereich**: `.db-kpi-group` mit 6 KPI-Kacheln (Mannschaftswert, Kontostand, Gesamtwert, Punkte, Ø Punkte/Spieltag, Transfers).
- **User-Dropdown**: `.dropdown` mit `.dropdown-menu` (Glassmorphism, `backdrop-filter: blur(20px)`, `z-index: 100`, ESC-Schließen, Click-Outside).
- **Tab-System**: `.tabs` / `.tab-button` / `.tab-panel` (wie statistik.html, ARIA-konform, Fade-In-Animation).
- **Spieler-Tabelle**: `.overview-table-wrap` nutzt die volle Breite; die Spalten Status, Name mit Vereinslogo, Position, Punkte, Trend, Marktwert und Besitzer entsprechen der Spielerdatenbank. Position und Status sind filterbar, Spalten außer Trend sortierbar.

### 11.2 Spieler-Details
- Klick auf eine Spielerzeile öffnet das gemeinsame Detail-Overlay; ein separates Seitenpanel gibt es nicht.

### 11.3 Transfers Tab
- **Filter-Chips**: `.transfer-filter-chips` / `.chip` (Alle/Käufe/Verkäufe/Stornos, `.chip.active` → Accent).
- **Tabelle**: Einheitliche Transfers-Tabelle mit Typ-Badge, Preis (rot/grün), Partner-Link, Marktwert.

### 11.4 Aufstellung Tab
- **Club-Nav**: `.club-nav` / `.club-nav-item` / `.club-nav-logo` (Filter nach Verein).
- **Club-Cards**: `.lineup-club-card` (Glassmorphism, Balken 0-11, Startelf/Ersatzbank-Tabellen).

### 11.5 Empfehlung Tab
- **Gruppen**: `<details class="recommendation-group">` (Urgent/Warning/Suggestion/Positive/Changes).
- **Items**: `.recommendation-item` mit Icon, Club/Position-Logo, Player-Link, Priority-Badge, Evidence-Chips.

### 11.6 CSS-Klassen (Neu in cirrel-full.css)
```css
/* Dropdown */
.dropdown-menu { background: var(--glass); backdrop-filter: blur(20px) saturate(180%); }
.dropdown-menu li { padding: var(--space-2) var(--space-3); }
.dropdown-menu li:hover { background: var(--accent-soft); color: var(--accent); }

/* Transfer Chips */
.chip { border-radius: var(--r-full); padding: var(--space-1) var(--space-3); }
.chip.active { background: var(--accent-soft-solid); color: var(--accent); border-color: var(--accent); }

/* Recommendation */
.recommendation-group summary { background: var(--card-2); cursor: pointer; list-style: none; }
.recommendation-item { background: var(--card); border: 1px solid var(--line); }
.recommendation-priority { font-size: var(--fs-2xs); font-weight: 700; padding: 2px 8px; border-radius: var(--r-sm); }
.tone-urgent .recommendation-priority { background: var(--bad-soft); color: var(--bad); }
.tone-warning .recommendation-priority { background: var(--warn-soft); color: var(--warn); }
.tone-suggestion .recommendation-priority { background: var(--accent-soft); color: var(--accent); }
.tone-positive .recommendation-priority { background: var(--good-soft); color: var(--good); }

/* Lineup Club Cards */
.lineup-club-card { background: var(--glass); backdrop-filter: blur(20px) saturate(180%); grid-column: span 12; }
.lineup-club-bar { height: 8px; background: var(--line); border-radius: 4px; }
.lineup-club-bar-fill { background: var(--accent-grad); transition: width 0.6s ease; }
```

### 11.7 JavaScript-Module (useruebersicht.js)
- `initUserDropdown()` — ARIA-konform, ESC/Click-Outside, URL-Parameter-Support.
- `initTabs()` — Einheitliches Tab-System (wie statistik.html).
- `initTransferFilterChips()` / `filterTransferTable()` — Client-seitiges Filtern.
- `initTableFilters()` — Position/Status-Filter für Spieler-Tabelle.
- `loadPlayersForUser()` — Rendert Tabelle, Transfers, Aufstellungen und Empfehlungen.
- `renderTable()` — Spieler-Tabelle mit Status und Click-Handler zum Overlay; Punktetrends nutzen den gemeinsamen Tabellen-Helfer.
- `renderTransfers()` — Einheitliche Tabelle mit Filter-Chips.
- `renderLineups()` — Club-Cards mit Balken 0-11.
- `renderRecommendations()` — Gruppen mit `<details>`, Client-seitige Logik (Status, Aufstellung, Form).

### 11.8 Responsive Breakpoints
| Breakpoint | Verhalten |
|------------|-----------|
| ≤760px | Mobile: Filter umbrechen; breite Kadertabelle ist lokal scrollbar |
| >760px | Kadertabelle nutzt die verfügbare Breite |

### 11.9 Playwright-Verifikation (27.11.2026)
- ✅ Desktop 1440×900 (Dark + Light): 0 Console Errors, aktive Nav-Pille passt in beide Modi
- ✅ Mobile 390×844 (Dark + Light): 0 Console Errors, aktive Nav-Pille passt in beide Modi
- ✅ Dropdown: Öffnet (Click), `aria-expanded` toggelt, ESC schließt, `aria-expanded="false"`
- ✅ Tabs: 4 Tabs wechseln, `aria-selected` + Panel-Visibility korrekt
- ✅ Transfers: Filter-Chips (Alle/Käufe/Verkäufe/Stornos) funktional
- ✅ Light Mode: aktive Zustände (Nav-Pille, Tabs, Chips, Dropdown-Optionen) auf
  hellem Blauton mit dunkelblauer Schrift (`--accent-text` #0a66c0) umgestellt
- ✅ Keine JavaScript-Fehler (`sortTable` definiert, `escapeHtml` Syntax korrigiert)

---

## 12. Position-Logos (Neu: 27.11.2026, Update: 27.11.2026 v4)

### 12.1 Design-Prinzip (v4: Squircle + Starke Position-Differenzierung + Bunte Kugeln sichtbar)
Die Positionslogos wurden **neu designed mit Fokus auf die Abkürzung** (DEF, MF, ST, TW, ?) als **zentrales Hauptelement**:
- **Format**: 200×200px PNG (RGBA), **Rounded Rectangle (Squircle, 40px Eckenradius)** — NICHT komplett rund
- **Hauptfokus**: Riesige, fette Abkürzung in der Mitte — **maximaler Kontrast**, perfekt lesbar bis **16px**
- **Kontrast-Stack** (4 Schichten für Lesbarkeit auf jedem Hintergrund):
  1. Breiter schwarzer Outline (6px, radial abgestufter Alpha)
  2. Weißer Inner-Glow (4px, 200 Alpha)
  3. Haupttext: **Reinweiß (#ffffff), 100% Opazität, Bold** (68–100px)
  4. Farbiger Halo in Positionsfarbe (unter dem Text, Blur 5px)
- **Hintergrund (v4)**: `logos/background.png` (1213×1296) → 200×200 Cover-Crop, **nur leicht abgedunkelt (Alpha 40)** → **bunte Kugeln/Orbs bleiben deutlich sichtbar**
- **Pro Position stark differenzierter Farb-Tint** (Screen-Modus, im Squircle-Bereich):
  - TW (Violett): 40% Tint + 110 Glow — **stärkste Färbung**
  - DEF (Blau): 35% Tint + 100 Glow
  - ST (Orange): 35% Tint + 100 Glow
  - MF (Grün): 30% Tint + 90 Glow
  - Unbekannt (Grau): 20% Tint + 60 Glow — **schwächste Färbung**
- **Zusätzlicher Bottom-Tint** (unteres Drittel, Positionsfarbe, Blur 20px) für Tiefe
- **Glass-Effekte (Squircle)**: Farbiger Außenrand (3px, 70% Opazität), weißer Inner-Rand (1px, 20%), Top-Sheen, Inner-Shadow unten, Edge-Highlight oben links
- **Symbole**: Nur **Watermark** (10% Opazität, 25 Alpha) — absolut nicht ablenkend
- **Skalierung**: Funktionieren perfekt bei 16–32px (via `object-fit: contain` in CSS)

### 12.2 Positionen & Farbzuordnung (Cirrel Design System)
| Position | Code | Datei | Farbe | Tint | Glow | Symbol (Watermark) | Design-Token |
|----------|------|-------|-------|------|------|-------------------|--------------|
| Torwart (TW) | `TORHÜTER` | `tors.png` | Violett `#9b59b6` | 40% | 110 | Handschuhe | Einzigartig für TW |
| Abwehr (DEF) | `ABWEHR` | `defs.png` | Blau `#0a84ff` | 35% | 100 | Schild | `--accent` |
| Mittelfeld (MF) | `MITTELFELD` | `mits.png` | Grün `#30d1a0` | 30% | 90 | Fußball | `--good` / `--in` |
| Sturm (ST) | `STURM` | `sts.png` | Orange `#ffb340` | 35% | 100 | Ziel/Visier | `--warn` |
| Unbekannt | — | `ubs.png` | Grau `#8d97a8` | 20% | 60 | Fragezeichen | `--muted` / `--out` |

### 12.3 Technische Einbindung
```js
// In js/utils.js
function getLogoPositionFilename(pos) {
  const mapping = {
    "STURM": "sts",
    "MITTELFELD": "mits",
    "ABWEHR": "defs",
    "TORHÜTER": "tors",
  };
  return (mapping[pos] || "ubs") + ".png";
}
```

### 12.4 CSS-Styling (cirrel-full.css)
```css
img.pos-logo, img.club-logo { 
  width: 32px; height: 32px; 
  object-fit: contain; flex-shrink: 0; 
}

.table .pos-logo { 
  width: 24px; height: 24px; 
  object-fit: contain; vertical-align: middle; flex-shrink: 0; 
}
```

### 12.5 Generierung
Neue Logos werden via `generate_logos.py` erstellt (nur PIL/Pillow, keine externen Dependencies):
```bash
python3 generate_logos.py
```
Das Script rendert prozedural:
1. **`logos/background.png` laden** → 200×200 Cover-Crop → leicht abdunkeln (Alpha 40, Kugeln sichtbar)
2. **Squircle-Maske** erstellen (40px Eckenradius, 12px Padding)
3. **Positionsfarb-Tint** im Squircle (Screen-Modus, 20–40% Stärke, vertikaler Verlauf)
4. **Radialer Farb-Glow** (oben, positions-spezifische Intensität 60–110)
5. **Bottom-Tint** (unteres Drittel, Positionsfarbe, Blur 20px)
6. **Glass-Highlights** (Außenrand 3px, Inner-Rand 1px, Sheen, Inner-Shadow, Edge-Light)
7. **Watermark-Symbol** (sehr transparent, 25 Alpha)
8. **Haupttext mit 4-Schicht-Kontrast-Stack** (Outline → Glow → Weiß → Halo)
9. **Squircle-Maske** anwenden (weicher Rand 1.5px Blur)

### 12.6 Playwright-Verifikation (27.11.2026)
- ✅ `voraussichtlicheAufstellung.html`: 198 Logos geladen, 0 Errors
- ✅ `playerDb.html`: 525 Logos geladen, 0 Errors  
- ✅ `useruebersicht.html`: 122 Logos geladen, 0 Errors (1 unrelated 404)
- ✅ Desktop 1440×900 & Mobile 390×844: Kein Horizontal Overflow, keine Console Errors
- ✅ Screenshots: `designPic/test_*_v4.png`


### 5.6b Spielerdatenbank-Tabelle — eigener Glass-Container (Mobile)
- In `playerDb.html` ist der gemeinsame äußere Inhalts-Card-Container mobil transparent. KPI-Kacheln und Filter behalten ihre jeweils eigenen Oberflächen.
- **Die Tabelle muss trotzdem eine eigene Glass-Karte behalten.** Dafür wird ausschließlich der Tabellen-Scrollwrapper `.overflow-x-auto[role="region"][aria-label="Spielertabelle"]` gestylt — nicht `table`, `tbody` oder ein gemeinsamer Parent.
- Mobile (bis 760px): `background: var(--glass-hi)`, `backdrop-filter: var(--blur)`, feiner Rand `var(--line-2)`, Radius 16px, dezenter innerer Glanz/Schatten und 8px Padding. `overflow-x: auto` bleibt erhalten, damit breite Tabellenspalten erreichbar sind.
- Diese Regel ist auf die Spielerdatenbank und den mobilen Breakpoint begrenzt. Desktop bleibt unverändert.
- **Wichtig bei späteren Änderungen:** Nie den Tabellen-Glass-Effekt entfernen, wenn der äußere Sammel-Container entfernt oder transparent gemacht wird. KPI, Filter und Tabelle sind drei getrennte Oberflächen.


### 5.7 Mobile-Spielerzeile — Spielerdatenbank
- Mobile Spielerzeilen verwenden ein festes CSS-Grid mit einer einzigen horizontalen Zeile: Statuspunkt, Vereinslogo, Spieleridentität, Positionslogo und Kennzahlen.
- Im Identitätsbereich steht der Spielername in der ersten Zeile; direkt darunter steht ausschließlich der Besitzer in kleinerer, dezenter Schrift. Der Vereinsname wird nicht zusätzlich angezeigt, da das Vereinslogo bereits vorhanden ist.
- Punkte und Marktwert stehen rechts kompakt übereinander innerhalb desselben Kennzahlenbereichs. Der Marktwert darf nicht in eine zusätzliche Tabellenzeile umbrechen.
- Die ursprünglichen Tabellenzellen für Punkte und Besitzer bleiben als Sortierdaten erhalten, werden aber mobil ausgeblendet. Besitzerfilter und Besitzer-Sortierung basieren weiterhin auf den unveränderten Daten in `ownersMap` bzw. `data-sort`.
- Trend-/Sparkline-Spalte wird nur in der mobilen Darstellung ausgeblendet. Desktop-Markup, Desktop-CSS und die vorhandene Filterlogik bleiben erhalten.
- Keine mobilen CSS-Regeln mit mehrzeiligem Grid für Tabellenzellen verwenden: Nur Spielername und Besitzer bilden zwei Textzeilen innerhalb der Identitätsspalte.


### 5.8 Marktwert-Trend und mobile Kennzahlen
- Marktwertänderungen verwenden projektweit dezente reine Zeichen: grüner Aufwärtspfeil, roter Abwärtspfeil und grauer Punkt bei unverändertem Wert. Keine gefüllten Badge-Kacheln oder großen Dreiecke.
- Die Darstellung wird zentral über `unicodeTrend()` in `js/utils.js` und `.trend-mini` in `cirrel-full.css` gesteuert; sie gilt auf Desktop und Mobile.
- In der mobilen Spielerdatenbank bleibt die Spieler-/Besitzer-Spalte flexibel und erhält Ellipsis bei langen Besitzernamen. Der Abstand zur Positionsspalte ist klein und die Position sitzt fest in ihrer eigenen Grid-Spalte.
- Punkte werden mittig über dem rechtsbündigen Marktwert ausgerichtet. Beide Werte bleiben im selben Kennzahlenblock und in derselben Spielerzeile.


### 11.10 KPI-Gruppierung der Userübersicht (28.11.2026)
- Die Profil-KPIs sind in „Mannschaft & Leistung“ und „Finanzübersicht“ getrennt.
- Die Finanzübersicht wird ausschließlich bei gültigem `?access=torresbig`-Zugriff gerendert. Das gilt auch für Punkte-Geld.
- Beide Gruppen verwenden ein eigenes responsives Grid: Desktop mit flexibler Spaltenzahl, Mobile mit zwei gleich breiten Spalten.
- KPI-Beschriftungen und Werte dürfen umbrechen; sie werden nicht mehr pauschal mit Ellipsis abgeschnitten.
- Der Punkteverlauf bleibt auf Desktop sichtbar und wird auf schmalen Displays ausgeblendet, damit die Kennzahlen nicht gequetscht werden.


### 11.11 Aufstellungs-Statistiken und mobile Detailzeilen (28.11.2026)
- Die Aufstellung nutzt `UserLineups.json` für gespeicherte Spieler, Position, Ersatzbank-Status, Taktik und damaligen `quotedprice`. Die Spieltagswerte kommen separat aus `PointsDB.json` über `pointsMap[playerId][matchday]`.
- Die Detailansicht wertet die flachen Points-DB-Felder aus: Comunio-Punkte, Status, Einsatzzeit, Wechselminuten, Note, Tore, Vorlagen, xGoals, Karten, Elfmeter, Eigentore, Fouls, Man of the Match, Torwartwerte, ESPN-Saisonwerte sowie Noten- und Punktedurchschnitt (sofern in den Daten vorhanden).
- Mobile Aufstellungstabellen behalten alle fünf Spalten bei. Die Detailzeile verwendet `colspan="5"`; Note und Spielzeit dürfen deshalb nicht per `display:none` aus dem Tabellenraster entfernt werden. Andernfalls kann der Browser die Spalten beim Aufklappen falsch neu berechnen.
- Detailwerte dürfen umbrechen und ihre Gruppen müssen innerhalb der Tabellenbreite bleiben.


### 11.12 Desktop-Aufstellung (28.11.2026)
- Oberhalb von 760 px erhält die Aufstellungsansicht mehr horizontale Luft: Kennzahlen in der Kopfzeile werden als kompakte Pills angeordnet, die Spielertabelle nutzt lesbare Abstände und rechtsbündige Zahlen-Spalten.
- Aufgeklappte Spieltagsdetails werden auf Desktop in bis zu drei Gruppen-Spalten dargestellt. Innerhalb der Gruppen stehen Kennzahlen in zwei Spalten mit rechts ausgerichteten Werten.
- Der Desktop-Block ist auf `min-width: 761px` begrenzt. Die mobile Aufstellungsdarstellung bleibt davon unberührt.

### 11.13 Mobile User-KPIs – standardmäßig eingeklappt (28.11.2026)
- Die KPI-Fläche der Userübersicht verwendet die bestehende mobile Disclosure „Kennzahlen“ und startet auf Smartphones geschlossen (`data-mobile-open="false"`). Die Werte werden erst nach bewusster Nutzeraktion eingeblendet.
- Die geöffnete KPI-Fläche bleibt zweispaltig. Kachelhöhe, Innenabstand, Beschriftungen und Zahlen sind auf kleinen Displays kompakter; lange Zahlen werden innerhalb der Kachel gekürzt statt zusätzliche Zeilen und Höhe zu erzeugen.
- Die Änderung betrifft ausschließlich die mobile Darstellung der User-KPIs. Desktop und die Detail-Aufklappfunktion der Aufstellung bleiben unverändert.

### 11.14 Mobile User-KPIs als Textliste und geschlossene Aufstellungsdetails (28.11.2026)
- Die mobilen User-KPIs werden innerhalb der bestehenden Disclosure nicht mehr als einzelne Karten dargestellt. Beschriftung und Wert stehen kompakt in einer Textzeile mit dezenter Trennlinie; optionale Unterzeilen entfallen mobil.
- Die Disclosure „Kennzahlen“ startet geschlossen. Die HTML-Referenzen auf `userInfo.js`, `useruebersicht.js` und das Stylesheet erhalten gemeinsam einen neuen Cache-Buster, damit veröffentlichte Änderungen nicht durch alte Browser-Caches verdeckt werden.
- Mobile Aufstellungs-Detailzeilen dürfen nicht per `display: table-row !important` erzwungen werden. Die Sichtbarkeit folgt dem Inline-Zustand der Spieler-Aufklappfunktion: initial verborgen, nach Klick eingeblendet. Die Zellen bleiben im Tabellenlayout.


## 11.15 Kompaktes Spieler-Overlay (28.11.2026)
- Die neuen Layout-Regeln sind ausschließlich unter `.player-detail-layer` gekapselt; allgemeine `.pd-*`-Komponenten auf der Spielerseite bleiben unberührt.
- Das Overlay zeigt den Marktwert prominent, Saison- und Stammdaten in schlichten Datenzeilen statt großer KPI-Karten.
- Auf Mobilgeräten werden zwei Spalten, auf breiteren Ansichten drei Spalten verwendet.
- Marktwertverlauf/Sparkline und redundante Zusatzkennzahlen werden im Schnellüberblick ausgeblendet; ausführliche Statistiken bleiben auf der Spielerseite.
- Das seitlich einfahrende Overlay bleibt erhalten; mobil nutzt das Panel die volle Bildschirmhöhe.


### 11.16 Spieler-Overlay – Marktwertverlauf und Glasoptik (28.11.2026)
- Das Overlay ergänzt den Schnellüberblick um einen SVG-Liniengraphen aus `MarktwerteJson.txt` (Datenfeld `data.normal`). Die Historie wird einmalig geladen und zwischengespeichert; fehlende Verlaufsdaten beeinträchtigen die übrigen Spielerdaten nicht.
- Die Positionsanzeige verwendet das vorhandene Positionslogo aus `logos/` statt einer ausgeschriebenen Positionsbezeichnung. Der Besitzer wird nur noch als Name angezeigt.
- Kopf, Marktwertbereich, Diagramm, Datengruppen und Footer verwenden transparente Glasflächen, Blur, feine Lichtkanten und stärker abgerundete Ecken.
- Das Layout bleibt auf Desktop ein seitliches Panel und nutzt auf Smartphones die volle Bildschirmhöhe. Die eigenständige `player.html` bleibt unverändert.

 
## 11.17 Spieler-Overlay – Kopf, Marktwert-Zeiträume und externe Profile (28.11.2026)
- Vereinslogo und Spielername bleiben im Kopfbereich nebeneinander; der Spielerprofil-Link oben bleibt der einzige interne Detail-Link. Der doppelte Link am unteren Ende entfällt.
- Der Marktwertgraph bietet eine Umschaltung zwischen den letzten 15 und 30 gespeicherten Messpunkten. Die Datenquelle akzeptiert sowohl ein direktes JSON-Array als auch das Objektformat mit `marktwerte`-Array.
- Externe Profile werden aus den tatsächlichen Datenbankfeldern `ligainsider.playerLink`, `transfermarktDoDe.link` und `comAnalystics.link` gelesen; ältere Feldvarianten und ID-basierte Links bleiben unterstützt.


### 11.18 Voraussichtliche Aufstellungen – kompakter Vereinskopf und Spielerzeilen (28.11.2026)
- Die Vereinskarte zeigt nur Vereinslogo und Vereinsnamen direkt nebeneinander. Fortschrittsbalken und Anzeige „x / 11“ entfallen.
- Spielerstatus steht am Anfang jeder Zeile als einzelner farbiger Punkt; Emoji-Statussymbole werden in dieser Tabelle nicht mehr ausgegeben. Der Status bleibt über Tooltip und zugängliche Beschriftung erkennbar.
- Auf kleinen Displays erscheint unter dem Spielernamen eine zweite kompakte Positions-/Notenzeile. Die übrigen Werte werden als kompakte Zusatzinformationen angeordnet.
- Die Anpassungen sind auf die lineup-Komponenten der Seite „Voraussichtliche Aufstellungen“ begrenzt.

- Mobile-Korrektur: Spielername erhält in der Aufstellungszeile eine eigene, volle Textspalte. Die Statusspalte bleibt schmal; die Zusatzwerte werden darunter angeordnet, damit Namen nicht buchstabenweise umbrechen.


### 11.19 Mobile-Aufstellung – Tabellenlayout final eingegrenzt (28.11.2026)
- Die mobile Tabellenkarten-Darstellung der voraussichtlichen Aufstellungen ist ausschließlich über `body:has(#lineupList)` gekapselt. Regeln für andere Seiten und die Userübersicht werden nicht mitverändert.
- Jede Spielerzeile verwendet ein festes zweispaltiges Grid: links der Statuspunkt, rechts die volle verfügbare Breite für den Spielernamen. Die Zeile ist als vollbreiter Flex-Eintrag im Tabellen-Body fixiert, damit sie nicht auf ihre minimale Inhaltsbreite zusammenschrumpft.
- Der Spielerlink erzwingt normalen Wortumbruch statt Buchstabenumbruch. Position/Note bleiben in einer zweiten Identitätszeile; weitere vorhandene Werte stehen in kompakten Folgezeilen.
- Desktop bleibt unverändert.


### 11.20 Mobile-Aufstellung – PlayerDB-Zeilenstruktur übernommen (28.11.2026)
- Die mobile Aufstellung verwendet jetzt eigene mobile Tabellenzellen nach dem Muster von `playerDbTable.js`: Statuspunkt links, Spielername mit Besitzer darunter, Positionslogo als eigenständige Spalte und Kennzahlen rechts.
- Die Positionsbezeichnung wird nicht mehr als Text unter dem Spielernamen ausgegeben. Stattdessen wird das Positionslogo über `getLogoPositionFilename()` verwendet.
- Mobile zeigt Punkte, Marktwert, Note und letzte Einsätze kompakt rechts. Besitzer und Owner-Balken stehen unter dem Spielernamen.
- Die ursprünglichen Desktop-Spalten bleiben separat erhalten und werden nur auf schmalen Ansichten ausgeblendet. Desktop-Layout und Daten-/Filterlogik bleiben unverändert.


### 11.21 Mobile-Aufstellung – native Tabellenstruktur neu aufgebaut (28.11.2026)
- Die vorherigen mobilen Grid-/Karten-Experimente (11.19 und 11.20) sind überholt und dürfen nicht erneut aktiviert werden.
- Mobile Spielerzeilen bleiben echte HTML-Tabellenzeilen: `table`, `tbody`, `tr` und `td` behalten ihre nativen Display-Rollen. Es gibt kein CSS-Grid auf `tr` und keine Flex-Umwandlung des `tbody`.
- Auf Mobilgeräten bleiben vier sichtbare Zellen in einer horizontalen Zeile: Statuspunkt, Spieleridentität mit Besitzer/Owner-Balken, Positionslogo sowie Kennzahlenblock.
- Der Kennzahlenblock zeigt Punkte grün hervorgehoben, darunter Marktwert, Note und letzte Einsätze. Die Identitätsspalte erhält den flexiblen Restplatz; die Punkte-/Positionsspalten haben feste Breiten.
- Desktop-Spalten und bestehende Filter-, Sortier-, Auswahl- und Linklogik bleiben erhalten. Nur die mobilen Zusatzspalten werden mobil eingeblendet.


### 11.22 Aufstellungsseite – Disclosure in Glas-Kacheln und getrennte Glasflächen (28.11.2026)
- Die mobilen Disclosure-Schalter für Spieltag und Besitzerstatistik werden durch die vorhandene `initMobileDisclosures()`-Funktion innerhalb ihrer jeweiligen äußeren Karte eingefügt. Dafür liegt `data-mobile-disclosure` auf einem inneren Element statt auf der Karte selbst.
- Die Filter liegen in einer eigenen Glasfläche. Der übergeordnete Bereich `.lineup-controls-shell` bleibt vollständig transparent und erzeugt keinen zusätzlichen Hintergrund, Rahmen, Schatten oder Blur-Layer.
- Ergebnisinfo, Spielerauswahl, Vereinsnavigation und Nicht-Starter-Bereich erhalten bei Bedarf jeweils eine eigene dezente Glasfläche. Die Vereins-Spielerkarten behalten ihren bestehenden Glasstil.
- Alle neuen CSS-Regeln sind auf die Aufstellungsseite begrenzt; andere Seiten und die Daten-/Filterlogik bleiben unberührt.


## 11.23 Transfermarkt-Übersicht – eigenständige native Mobil-Tabelle (28.11.2026)
- Die mobile Transfermarkt-Ansicht verwendet eine klar definierte Vier-Spalten-Struktur innerhalb der bestehenden HTML-Tabelle: Statuspunkt, Spieleridentität, Positionslogo und Angebotswerte.
- Die globale mobile Tabellen-Card-Transformation wird für `.transfer-market-page #transferTable` vollständig durch native Tabellenrollen zurückgesetzt. Tabelle, Tabellenkörper, Zeilen und Zellen behalten `table`, `table-row-group`, `table-row` und `table-cell`.
- Die Tabellenkopfzeile ist mobil ausgeblendet. `data-label`-Pseudobeschriftungen werden ausdrücklich unterdrückt; Status, Punkte, Besitzer und Restzeit erscheinen nicht als wiederholte Überschriften in jeder Zeile.
- Spielername, Besitzer und Restzeit stehen kompakt untereinander neben dem Vereinslogo. Rechts stehen Angebotspreis, Marktwert und Punkte in einem eigenen Werteblock; das Positionslogo hat eine feste schmale Spalte.
- Die separaten Desktop-Spalten für Punkte, Trend, Besitzer und Restzeit werden mobil ausgeblendet. Die Werte bleiben über die mobilen Duplikate sichtbar; die ursprünglichen Sortierdaten und Desktop-Spalten bleiben erhalten.
- Der Punkteverlauf der letzten fünf Spieltage bleibt im zentralen Spieler-Overlay. Desktop-Trendspalte, Desktop-Tabellenstruktur sowie Sortier-, Filter-, Besitzerlink-, Spielerprofil- und Statuslogik werden nicht verändert.
- Alle neuen Layout-Regeln sind auf `body.transfer-market-page` und den mobilen Breakpoint bis 760 px begrenzt.


### Ergänzung 11.23 – Statusabstand und heutige Ablaufzeit
- Die Statusspalte erhält auf Mobilgeräten mehr Breite, damit der Statuspunkt optisch klar vom Vereinslogo getrennt bleibt.
- Angebote mit einer tatsächlichen Restlaufzeit von weniger als 24 Stunden werden anhand des Zeitstempels (nicht anhand gerundeter Stunden) mit `time-today` markiert und mobil rot/fett dargestellt. Abgelaufene Angebote behalten die bestehende `expired`-Kennzeichnung.


### Ergänzung 11.23 – Mobile-Besitzer und Restzeit neu angeordnet
- Der Besitzername steht kleiner und dezent unter dem Spielernamen. Die Besitzerzeile darf umbrechen und wird nicht mehr per Ellipsis abgeschnitten.
- Die Restzeit wird mobil aus dem Identitätsbereich in den rechten Angebotsblock verschoben. So bleibt links mehr nutzbare Breite für Spieler- und Besitzernamen.
- Status-, Positions- und Angebots-Spalten bleiben eigenständig; die Desktop-Darstellung und Daten-/Sortierlogik bleiben unverändert.


### Ergänzung 11.23 – Restzeit unter dem Positionslogo
- Die mobile Restzeit wird nicht mehr im rechten Angebotsblock angezeigt, sondern direkt unter dem Positionslogo in einer vertikalen Positionszelle.
- Die Positionsspalte erhält dafür etwas mehr Breite; der Angebotsblock bleibt schmal und die Spieler-/Besitzeridentität behält den übrigen Platz.
- Die Zeit bleibt bei weniger als 24 Stunden rot/fett markiert. Desktop und Daten-/Sortierlogik bleiben unverändert.

### 11.23 Mobile Disclosure-Schalter im hellen Design (28.11.2026)
- Die mobilen Ein-/Ausklapp-Schalter, insbesondere „Filter“, erhalten im Light Mode eine helle, leicht transparente Fläche, dunkle Schrift und einen dezenten Rand/Schatten.
- Die spezielleren Filter-Regeln der Aufstellungsseite werden ebenfalls im Light Mode überschrieben.
- Dark Mode und die Funktion der Disclosure-Schalter bleiben unverändert.



### 6.7 Mobile Header-Navigation (28.11.2026)
- Ausschließlich bis 760 px: Hamburger-Menü links, daneben die kompakte Comunio-Brand-Marke und der jeweilige Seitentitel; die Lupe sitzt rechts.
- Die Suchfunktion bleibt ein eigenständiges Icon ohne sichtbare Button-Fläche. Menü und Suche behalten ausreichend große Touch-Flächen.
- Die Sidebar-/Suchfunktion und ihre bestehenden IDs/JavaScript-Handler bleiben unverändert. Die Anordnung wird ausschließlich über gekapselte Mobile-CSS-Regeln gesteuert.
- Desktop-Header und Desktop-Navigation bleiben unverändert. Keine Änderungen an Seiteninhalten, Routing oder Suchlogik.


### 11.24 Spieler-Dashboard: Kennzahlen und mobiler Positionsvergleich
- Die KPI-Kacheln im Spieler-Dashboard erhalten keinen zusätzlichen mobilen Disclosure-Schalter. Die vier Kennzahlen bleiben direkt sichtbar.
- Der mobile Positionsvergleich bleibt eine native HTML-Tabelle (keine Karten-/Grid-Umwandlung der Tabellenzeilen).
- Mobil werden Status, Spieleridentität, Punkte und Marktwert als Hauptspalten gezeigt. Verein/Position sowie der reale Marktwert stehen als kompakte Zweitinformation in der Spieler- bzw. Marktwertzelle; weitere Detailspalten bleiben auf Desktop vollständig verfügbar.
- Die Anpassungen sind auf das Spieler-Dashboard und den mobilen Breakpoint bis 760 px begrenzt; andere Tabellen und Desktop-Layouts bleiben unverändert.

## 12 Übergreifende Darstellungsregeln

Diese Regeln gelten seitenübergreifend für Desktop und Mobile. Spezifische Seitenregeln und ausdrücklich festgelegte responsive Ausnahmen in den vorherigen Abschnitten haben Vorrang.

- **Redundante Beschriftungen vermeiden:** Wenn der Kontext bereits eindeutig macht, welche Information gemeint ist, wird keine zusätzliche erklärende Beschriftung wiederholt.
- **Besitzernamen:** In kompakten Spieler-Metadaten, Overlays und Identitätszeilen wird nur der Besitzername angezeigt. Die Vorwörter „Besitzer:“ und „Owner:“ entfallen. Eigenständige Tabellenüberschriften, Filterlabels und verständnisnotwendige Beschriftungen bleiben bestehen.
- **Positionsdarstellung:** Vorhandene Positionslogos dürfen ausgeschriebene Positionsnamen dort ersetzen, wo die Position durch das Logo eindeutig und ohne Informationsverlust erkennbar ist. In ausführlichen Statistiken und erklärungsbedürftigen Ansichten bleibt Text zulässig.
- **Statusinformationen:** Ein Status soll innerhalb desselben kompakten Anzeige-Kontexts nicht mehrfach redundant erscheinen. Tooltip und zugängliche Beschriftung dürfen zusätzliche Erklärung liefern.
- **Kennzahlen:** Werte werden einheitlich und entsprechend ihrer Bedeutung hervorgehoben. Zusätzliche Karten, Container oder Hintergrundflächen werden nicht allein aus gestalterischer Gewohnheit ergänzt.
- **Links und Aktionen:** Doppelte Links oder mehrfach angebotene Aktionen zum selben Ziel werden vermieden, sofern sie keinen klar unterschiedlichen Bediennutzen haben.
- **Responsive Trennung:** Eine Änderung für Mobile darf Desktop nicht unbeabsichtigt verändern und umgekehrt. Gemeinsame Daten- und Funktionslogik bleibt erhalten; abweichende Darstellungen werden gezielt und nachvollziehbar gekapselt.
- **Bestehende Funktionalität:** Layout-Optimierungen dürfen Datenquellen, Sortierung, Filter, Auswahl, Links, Berechtigungsprüfungen und sonstige bestehende Logik nicht entfernen oder verändern, sofern dies nicht ausdrücklich beauftragt wurde.
- **Prüfung:** Nach Änderungen werden die betroffenen Dateien erneut vom Zielbranch gelesen und die relevanten Markup-/Logikpfade geprüft. Eine tatsächliche visuelle Browserprüfung wird nur behauptet, wenn sie ausgeführt wurde.


### 6.1a Mobile-Suche und Bildschirmtastatur
- Auf Smartphones bleibt der Suchkopf am oberen Rand des Such-Overlays ausgerichtet; das Overlay wird nicht vertikal zentriert. So bleibt das Eingabefeld auch bei geöffneter Bildschirmtastatur sichtbar.
- Die Ergebnisliste ist der flexible Scrollbereich innerhalb des Suchpanels. Der Suchkopf bleibt stehen; die Panelhöhe orientiert sich am dynamischen Viewport (dvh) mit vh-Fallback.
- Die Regel gilt ausschließlich bis 760 px. Desktop-Ausrichtung und Such-/Ergebnislogik bleiben unverändert.


### 6.1b Globale Spielersuche – Datenbankauswahl und ID-Suche
- Standardmäßig durchsucht die globale Spielersuche ausschließlich Spieler der Liga. Die optionale Umschaltung zeigt stattdessen Spieler außerhalb der Liga; eine kombinierte Ansicht („Alle“) wird nicht angeboten.
- Rein numerische Suchbegriffe werden als Spieler-ID interpretiert. Exakte ID-Treffer stehen vor ID-Präfixtreffern; Namensbestandteile werden bei rein numerischer Eingabe nicht durchsucht.
- Die Suche nach Namen bleibt unverändert.


### 11.25 Vereinsübersicht und Vereinsdetailseite (02.12.2026)
- `vereine.html` enthält sowohl die Ligaübersicht als auch die Detailansicht eines Vereins. Die Auswahl erfolgt über `?clubId=<comunioId>`; bestehende `communityId`- und Finanzzugriffsparameter werden bei internen Vereinslinks beibehalten.
- Die Vereinsübersicht nutzt ausschließlich Vereine mit `inLiga === true` aus `VereinsdatenbankJson.txt`. Kader, Marktwert und Comunio-Punkte werden live aus `SpielerdatenbankNeutralJson.txt` berechnet; Verletzungs-/Sperrenstatus stammt aus `InjuriesDB.json`.
- Vereinsdetail: Kopf mit Logo, vier Kennzahlen, Kaderstruktur nach Position, drei Team-Highlights sowie durchsuchbarer und sortierbarer Spielerkader. Spielerprofile bleiben über die vorhandenen Spieler-URLs erreichbar.
- Vereinsseiten verwenden die bestehenden Cirrel-Variablen, Urbanist-Typografie, Glasflächen und Rahmen. Neue Styles sind ausschließlich unter `.clubs-page` gekapselt.
- Mobile zeigt die Vereinskarten einspaltig und den Spielerkader als kompakte responsive Zeilen; Desktop behält das mehrspaltige Vereinsraster und die native Kader-Tabelle.
- `js/clubNavigation.js` ergänzt den zentralen Hamburger-Menüeintrag sowie den Desktop-Sidebar-Eintrag. Vereinslogos in bestehenden Ansichten werden anhand des vorhandenen Logodateinamens mit der Vereins-ID verknüpft; Tastaturbedienung und bestehende Zeilen-Klickaktionen bleiben erhalten.
- Playwright-Prüfung: Vereinsliste, Detailansicht, Kadersuche, Mobile-Menü, Logo-Navigation sowie horizontales Overflow auf 1440px und 390px prüfen. Visuelle Änderungen bleiben auf diese Seite begrenzt.


### 11.23 Aufstellungsseite – abgeschlossenen Spieltag kennzeichnen und Besitzerstatistik verdichten (02.12.2026)
- Die angezeigte Daten-Spieltagnummer und der letzte Aktualisierungszeitpunkt bleiben getrennte Angaben.
- `updateMatchdayNotice()` prüft über OpenLigaDB, ob alle Spiele des Daten-Spieltags beendet sind und für den Folgespieltag Begegnungen vorliegen. Nur dann erscheint ein Hinweis auf den abgeschlossenen Daten-Spieltag und den nächsten Spieltag. Bei API-Ausfall oder unvollständigen Daten wird kein Status erfunden; die Aufstellungsseite bleibt benutzbar.
- Ab 761 px werden die Besitzerstatistik und ihre äußere Disclosure-Fläche flach und platzsparend dargestellt. Die Statistik nutzt zwei Spalten ab Tabletbreite und drei ab 1200 px; jede Besitzerzeile bleibt ohne Kartenhintergrund und übermäßige Rundungen. Unterhalb 761 px bleibt die mobile Darstellung erhalten.


### Mobile-Aufstellungsstatistik und Spieltag-Hinweis
- Auf Mobilgeräten darf die Besitzerstatistik nur eine sichtbare Überschrift haben: den automatisch erzeugten Disclosure-Schalter. Die zusätzliche Desktop-Überschrift wird mobil ausgeblendet.
- Jeder User wird in einer kompakten einzeiligen Zeile dargestellt. Der Balken liegt als halbtransparenter Verlauf hinter Name und Zahl; Name und Zahl bleiben lesbar und dürfen sich nicht überlappen.
- Der Hinweis zum abgeschlossenen Spieltag ist kurz zu halten: Daten-Spieltag, Hinweis auf abgeschlossene/veraltete Aufstellungen und nächster Spieltag. Keine langen Erklärungssätze.


### 11.26 Userübersicht – Glasflächen und größerer Punkteverlauf (02.12.2026)
- Die Profilkarte und die Kader-Tabelle bleiben eigenständige Glasoberflächen mit dem zentralen Glassmorphism-Effekt (Blur, Sättigung, feiner Rand und Schatten). Es wird kein zusätzlicher äußerer Layer um beide Bereiche gelegt.
- Auf Desktop werden KPI-Kacheln oberhalb des Punkteverlaufs kompakter. Der Punkteverlauf erhält mehr Höhe, ohne die gesamte Profilfläche unnötig stark zu vergrößern.
- Die Anpassungen am KPI-/Graph-Verhältnis gelten ausschließlich ab 761 px. Mobile KPI-Disclosure und mobile Graph-Ausblendung bleiben unverändert.
- Die globale Spielersuche ist auch im Header der Vereinsübersicht verfügbar und verwendet dieselbe Suche samt Overlay wie die Userübersicht; die lokale Vereins- und Kadersuche bleibt separat bestehen.


### 11.27 News-Desktop – feste Scrollbereiche und 25er Lazy Rendering (02.12.2026)
- Ausschließlich ab 761 px: Das News-Grid erhält eine feste Höhe relativ zum Viewport. Linke Datums-/Rubrikenliste und rechter Detailbereich scrollen unabhängig innerhalb dieser Fläche. Die Gesamtseite wächst nicht mit der Anzahl aller News.
- Die linke Liste baut initial maximal 25 Datums-Einträge in den DOM ein. Ein IntersectionObserver am Ende der linken Scrollfläche ergänzt beim Herunterscrollen jeweils weitere 25 Einträge.
- Beim Filtern wird die Liste auf die neuesten 25 Einträge zurückgesetzt. Wird ein älterer Tag direkt ausgewählt, wird der benötigte 25er-Abschnitt ebenfalls aufgebaut.
- Die mobile News-Ansicht und deren bestehendes 10er-Lazy-Loading werden nicht verändert.
- Die feste Desktop-Höhe wird über `.em { height: calc(100vh - 270px); }` gesteuert. Falls die tatsächliche Höhe der oberen Dashboard-Bereiche je nach Bildschirm abweicht, wird ausschließlich dieser Offset angepasst.


### 11.28 Vereinsdetail – getrennte Kacheln, Statuspunkte und Besitzer (02.12.2026)
- Auf `vereine.html?clubId=...` liegen die Kaderfilter in einer eigenen Glass-Kachel und die Spielertabelle in einer zweiten, unabhängigen Glass-Kachel. Es gibt keinen gemeinsamen äußeren Karten-Layer.
- Die erste Tabellenspalte zeigt ausschließlich den farbigen Statuspunkt im selben Farbschema wie die Spielerdatenbank: grün aktiv, gelb Aufbau/Reha, rot verletzt/gesperrt, grau unbekannt. Der Statusname bleibt als zugänglicher Tooltip/ARIA-Text verfügbar, wird aber nicht ausgeschrieben angezeigt.
- Die letzte Tabellenspalte heißt „Besitzer“. Im Community-Modus wird sie über `PlayerToUserMap_<communityId>` und `UserdatenbankJson_<communityId>` aus der gemeinsamen Besitzerzuordnung (`js/ownerMap.js`) befüllt. Im öffentlichen Modus ohne Community-ID steht dort „—“, da ein Spielerbesitzer ohne Community-Kontext nicht eindeutig bestimmbar ist.
- Die getrennte Kachelstruktur und die Status-/Besitzerspalten gelten für Desktop und Mobil. Die mobile Tabelle bleibt als kompakte, beschriftete Spielerzeilen lesbar.
- Cache-Buster für `vereine.html` werden bei Änderungen an CSS/JS erhöht; bestehende Kader-, Such-, Sortier- und Statuslogik bleibt erhalten.


### 9.12 Verletzungsinformationen im Overlay und Spielerprofil
- Das zentrale Player Overlay zeigt unterhalb des Spieler-Headers eine kompakte Verletzungskarte.
- Die Overlay-Karte erscheint nur bei Verletzten/Aufbautraining/Reha und nur, wenn Beginn, Grund oder News-Informationen vorhanden sind.
- Im ausführlichen Spielerprofil steht rechts neben dem Marktwertgraph eine eigene Status-Karte; sie zeigt den Status auch bei aktiven Spielern.
- Verletzungsbeginn, Grund und News-Text werden nur bei vorhandenen Werten ausgegeben. Ein gültiger HTTP(S)-Quellenlink führt zum Originalbeitrag.
- Die Verletzungshistorie verlinkt den zugehörigen Originalbeitrag, sofern ein gültiger Link vorliegt.
- Die Karten bleiben kompakt und passen sich der mobilen Einspaltenansicht an.


### 11.21 Mobile-Spielernavigation (05.12.2026)
- Auf Ansichten bis einschließlich 760 px führt ein Klick auf einen Spieler direkt zu `player.html`; das seitliche Detail-Overlay wird dort nicht geöffnet.
- Desktop und Tablet behalten das bisherige Overlay-Verhalten unverändert bei.
- Die zentrale Overlay-Funktion und die ältere Detail-Layer-Funktion der Spielerdatenbank verwenden denselben Mobile-Breakpoint wie das Stylesheet.
- Der Zurück-Button im Spieler-Dashboard nutzt `history.back()`, sofern die vorherige Seite zur gleichen Origin gehört. Bei direktem Aufruf oder externem Referrer führt er zu `playerDb.html`; `communityId` und `access` werden im Fallback übernommen.
- Die Cache-Versionen der eingebundenen Overlay-Datei wurden auf allen betroffenen Seiten angehoben, damit Browser die neue Navigation laden.


### 11.29 Spielerdatenbank – mobile Sortier- und Zusatzfilter (06.12.2026)
- Die erweiterte Sortier- und Filtersteuerung der Spielerdatenbank ist ausschließlich bis einschließlich 760 px sichtbar. Sie verwendet eine kompakte Glasfläche mit Schieberegler-Icon und einem aufklappbaren Panel.
- Mobile Sortierkriterien: Comunio-Marktwert, Comunio-Punkte, Real-Marktwert, Name, Status, Position und Besitzer. Auf-/absteigende Reihenfolge ist separat umschaltbar; Standard bleibt Marktwert absteigend.
- Zusätzliche mobile Filter: Marktwert-Minimum/-Maximum, Punkte-Minimum/-Maximum sowie „Nur im Kader“, „Nur auf dem Transfermarkt“ und „Ausgemusterte Spieler ausblenden“. Es werden ausschließlich bereits geladene Spielerdaten ausgewertet; es entstehen keine zusätzlichen Datenabfragen.
- Die vorhandenen Basisfilter für Name, Verein, Position, Status, Besitzer und Nicht-in-Liga bleiben bestehen und kombinieren sich mit den Zusatzfiltern. Der Gesamt-Reset setzt auch die mobilen Zusatzfilter und Sortierung zurück.
- Desktop bleibt unverändert: Sortierung erfolgt weiterhin direkt über die vorhandenen Tabellenüberschriften. Es wird dort kein zusätzliches Sortierpanel eingeblendet.
- Die Umsetzung ist in `playerDb.html`, `js/playerDb.js` und der seitenbezogenen Datei `playerDbFilters.css` gekapselt. Die neuen Styles greifen ausschließlich innerhalb des mobilen Breakpoints.
- Technische Prüfung: JavaScript-Syntax sowie das Vorhandensein der Panel-/CSS-Einbindung wurden nach dem Commit geprüft. Eine visuelle Browser-/Playwright-Prüfung wurde in dieser Änderung nicht ausgeführt.


### 6.7 Liegen gelassene Punkte – Communityvergleich
- Im User-Reiter der Statistikseite wird im Community-Modus eine eigene Auswertung für liegen gelassene Punkte angezeigt.
- Die drei KPI-Werte zeigen sichere Gesamtpunkte, separat ausgewiesene unsichere Punkte und die Anzahl der Manager mit sicheren Punkten.
- Die Manager-Rangliste sortiert ausschließlich nach sicheren Punkten. Unsichere Fälle werden nur als Zusatzhinweis angezeigt und niemals in die Ranglisten- oder sichere Gesamtsumme eingerechnet.
- Die Auswahl eines Managers zeigt den Verlauf der sicheren Punkte je Spieltag als Balkendiagramm und darunter die Einzelspieler mit Spieltag und Punktzahl. Unsichere Spieler werden in einer separaten Tabelle mit rotem Sternchen und Erklärung dargestellt.
- Spieltage ohne exakt elf eindeutige Startelfspieler werden für den jeweiligen Manager nicht ausgewertet und im Detailbereich kenntlich gemacht.
- Die aktuelle Website-Berechnung rekonstruiert den Kaderstand vorläufig aus aktuellem Besitzerstand, Transfers, Aufstellungen und PointsDB. Sie ist eine Übergangslösung; die fachliche Berechnung soll später aus dem Java-Datenexport kommen.
- Das Layout ist auf Desktop zweispaltig und unter 900 px einspaltig. Die KPI-Kacheln und Ranglisten bleiben auf Mobilgeräten kompakt. Andere Statistikbereiche und der Spieler-Reiter bleiben unverändert.


## 13. Cirrel Motion Design (19.12.2026)

- **Ziel:** Dezente, einmalige Einblendungen im Balanced-Stil. Bestehendes Glassmorphism, Farben, Abstände und Layouts bleiben unverändert.
- **Zentrale Dateien:** `motion.css` enthält die visuellen Übergänge; `js/motion.js` steuert Einblendungen, Zahlenanimationen und dynamisch gerenderte Inhalte.
- **Einbindung:** Alle HTML-Hauptseiten laden `motion.css` im Head und `js/motion.js` am Ende des Body.
- **Once-Verhalten:** Einblendungen werden pro Element nur einmal abgespielt. Bereits sichtbare Elemente werden beim Scrollen nicht erneut animiert. Dynamisch neu erzeugte Elemente dürfen einmalig erscheinen.
- **Zahlen:** Nur definierte KPI-Selektoren und Elemente mit `data-motion-counter` werden hochgezählt. Deutsche Zahlenformate, Vorzeichen, Nachkommastellen und Suffixe bleiben erhalten.
- **Diagramme und Balken:** Chart.js-Animationen werden in den Statistikdiagrammen mit 950 ms und `easeOutQuart` ausgeführt. Horizontale Statistik-, Aufstellungs- und Struktur-Balken wachsen beim ersten Sichtbarwerden von links auf ihre vorhandene Zielbreite. Die vertikalen Spieltags-Trendbalken in den Spielertabellen verwenden den Blau-Türkis-Verlauf und wachsen von unten nach oben. Datenwerte, Reihenfolge und Berechnungen bleiben unverändert.
- **Interaktion:** Dezente Hover-/Active-Rückmeldungen sind auf Geräten mit Mauszeiger beschränkt, soweit Hover betroffen ist.
- **Barrierefreiheit:** `prefers-reduced-motion: reduce` deaktiviert die Bewegungsanimationen. Inhalte bleiben vollständig sichtbar.
- **Performance:** Animationen nutzen bevorzugt Opacity und Transform/Translate; Beobachtung erfolgt über `IntersectionObserver`. Dynamische Inhalte werden über einen begrenzten `MutationObserver` erkannt.
- **Regel:** Keine Layoutänderungen, künstlichen Ladeverzögerungen, zusätzlichen Animationsbibliotheken oder dauerhaften Effekte. Desktop und Mobile sind getrennt zu prüfen.
