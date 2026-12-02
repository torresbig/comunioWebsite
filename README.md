# ⚽ Comunio Ultra

<p align="center">
  <strong>Die zentrale Weboberfläche für Statistiken, Spielerdaten und Community-Analysen rund um Comunio.</strong>
  <br>
  <a href="https://torresbig.github.io/comunioWebsite/">🌐 Webseite öffnen</a>
  ·
  <a href="https://github.com/torresbig/comunioWebsite">💻 Website-Repository</a>
  ·
  <a href="https://github.com/torresbig/comunioFanApp">🛠️ Comunio Fan App Database</a>
   ·
  <a href="https://github.com/torresbig/comunioNasApp">🛠️ Comunio Fan App fürs Nas (Datensammler)</a>
</p>

---

**Comunio Ultra** ist ein privates, kontinuierlich weiterentwickeltes Projekt zur Auswertung und übersichtlichen Darstellung von Daten aus dem Comunio-Umfeld. Die Website bündelt Spielerdaten, Marktwerte, Statistiken, Transfers, News und Community-Informationen in einer modernen, responsiven Oberfläche.

Das Projekt besteht aus zwei miteinander verbundenen Teilen: einer Java-basierten Datenverarbeitung und einer darauf aufbauenden Weboberfläche.

## ✨ Funktionen

| Bereich | Beschreibung |
| --- | --- |
| 📰 **News** | Comunio-News und aktuelle Meldungen in einer zentralen Übersicht |
| 👥 **Userübersicht** | Community-Übersicht mit Mannschaften, Kaderwerten und weiteren Kennzahlen |
| ⚽ **Spielerdatenbank** | Spielersuche und detaillierte Informationen zu Spielern |
| 📊 **Statistiken** | Leistungs- und Spieltagsdaten sowie Auswertungen |
| 🧩 **Aufstellungen** | Voraussichtliche Aufstellungen der Bundesliga-Vereine |
| 💶 **Transfermarkt** | Gegenüberstellung und Auswertung von Comunio- und Transfermarkt-Daten |
| 🔄 **Transferhistorie** | Nachvollziehbare Transfers und Spielerbewegungen |
| 📱 **Responsive Design** | Für Desktop, Tablet und Smartphone optimierte Darstellung |
| 🎨 **Dark & Light Mode** | Umschaltbares Erscheinungsbild |

Die verfügbaren Informationen hängen davon ab, welche Daten aktuell in der verbundenen Datenbasis vorhanden sind.

## 🧩 Die beiden Projektteile

### 1. Comunio Ultra – Website

**Dieses Repository:** [github.com/torresbig/comunioWebsite](https://github.com/torresbig/comunioWebsite)

Die Website ist das Frontend des Projekts. Sie basiert auf HTML, CSS und JavaScript und stellt die aufbereiteten Daten in verschiedenen Ansichten dar.

**Live-Version:** [https://torresbig.github.io/comunioWebsite/](https://torresbig.github.io/comunioWebsite/)

### 2. Comunio Fan App – Datenbank

**Separates Repository:** [github.com/torresbig/comunioFanApp](https://github.com/torresbig/comunioFanApp)

### 3. Comunio Fan App – Java Programm zum Datensammeln, -aufbereiten, -sortieren. ..

**Separates Repository:** [github.com/torresbig/comunioNasApp](https://github.com/torresbig/comunioNasApp)

Die Comunio Fan App ist die Java-Anwendung hinter der Datensammlung und -aufbereitung. Sie verwaltet unter anderem Spieler- und Vereinsdaten, wertet Transfers und Spieltagsinformationen aus und verarbeitet Daten aus verschiedenen Fußball-Datenquellen.

Die erzeugten JSON-Daten und Datenbankdateien werden im Verzeichnis `data/` des Fan-App-Repositories abgelegt. Die Website greift auf ausgewählte Dateien dieses Repositories zu.

### 🔗 Zusammenspiel

```text
┌──────────────────────────────┐
│       Comunio Nas App        │
│          Java                │
│                              │
│ • Daten sammeln              │
│ • Daten aktualisieren        │
│ • Daten verarbeiten          │
│ • Statistiken vorbereiten    │
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│     GitHub: comunioFanApp    │
│                              │
│          data/               │
│ • Spielerdatenbanken         │
│ • Vereinsdaten               │
│ • Marktwerte                 │
│ • News und Statistiken       │
│ • Community-Daten            │
└──────────────┬───────────────┘
               │
               │ JSON-Dateien
               ▼
┌──────────────────────────────┐
│       Comunio Ultra          │
│       HTML / CSS / JS        │
│                              │
│ • Daten laden                │
│ • Daten darstellen           │
│ • Suchen und filtern         │
│ • Auswertungen visualisieren │
└──────────────────────────────┘
```

Die Verbindung zwischen beiden Projekten ist in `js/config.js` definiert. Dort sind die GitHub-Rohdaten-URLs und die Website-Pfade zentral hinterlegt.

## 🧰 Technologien

**Website**
- HTML5
- CSS3
- JavaScript (Vanilla JS)
- GitHub Pages
- JSON als Datenaustauschformat

**Datenverarbeitung**
- Java
- Maven
- JSON-basierte Datenhaltung
- Externe Fußball- und Statistikdatenquellen

## 📁 Projektstruktur

Ein Überblick über die wichtigsten Dateien und Verzeichnisse:

```text
comunioWebsite/
│
├── index.html                     # News-Startseite
├── player.html                    # Spieler-Detailansicht
├── vereine.html                   # Vereinsübersicht & -Detailansicht
├── playerDb.html                  # Spielerdatenbank
├── statistik.html                 # Statistiken
├── useruebersicht.html             # Community- / Userübersicht
├── voraussichtlicheAufstellung.html
├── transfermarktComunio.html      # Transfermarkt-Auswertung
├── transfers.html                 # Transferhistorie
│
├── js/
│   ├── config.js                  # Zentrale Konfiguration und Daten-URLs
│   ├── app.js                     # Gemeinsame App-Funktionen
│   ├── news.js                    # News-Ansicht
│   ├── playerDb.js                # Spielerdatenbank
│   ├── statistics.js              # Statistik-Funktionen
│   └── ...                        # Weitere Seiten- und Hilfsmodule
│
├── logos/                         # Vereins- und weitere Grafiken
├── data/
│   └── DATENSTRUKTUR.md           # Dokumentation der Datenbasis
│
├── cirrel-full.css                # Zentrales Stylesheet
└── STYLE_GUIDE.md                 # Design- und UI-Richtlinien
```

## 🚀 Lokal starten

Die Website benötigt keinen eigenen Build-Prozess. Da JavaScript Daten aus externen Quellen lädt, sollte sie über einen lokalen Webserver und nicht direkt per `file://` geöffnet werden.

Zum Beispiel mit Python:

```bash
python -m http.server 8000
```

Anschließend im Browser öffnen:

```text
http://localhost:8000
```

Alternativ kann die Website mit der VS-Code-Erweiterung **Live Server** gestartet werden.

## 🌐 Veröffentlichung

Die Website wird über **GitHub Pages** aus dem Repository veröffentlicht.

- Repository: [comunioWebsite](https://github.com/torresbig/comunioWebsite)
- Standard-Branch: `main`
- Veröffentlichte Website: [torresbig.github.io/comunioWebsite](https://torresbig.github.io/comunioWebsite/)

Änderungen, die in den veröffentlichten Branch übernommen werden, können nach dem GitHub-Pages-Deployment auf der Website sichtbar werden.

## 📝 Dokumentation

- [STYLE_GUIDE.md](STYLE_GUIDE.md) – Designsystem, Farben, Typografie und UI-Komponenten
- [data/DATENSTRUKTUR.md](data/DATENSTRUKTUR.md) – Aufbau und Bedeutung der Daten im Datenverzeichnis des Projekts

## ⚠️ Hinweise

- Das Projekt ist ein privates Fan- und Analyseprojekt und steht in keiner offiziellen Verbindung zu Comunio.
- Comunio und weitere genannte Marken sowie Datenquellen gehören ihren jeweiligen Rechteinhabern.
- Die Website ist auf die Datenstruktur des Repositories [comunioFanApp](https://github.com/torresbig/comunioFanApp) und Datenbereitstellung des Repositories [comunioFanApp](https://github.com/torresbig/comunioNasApp) abgestimmt.
- Community-bezogene Daten können personenbezogene oder nicht für die Öffentlichkeit bestimmte Informationen enthalten. Solche Daten sollten nicht unbedacht veröffentlicht werden.
- Für dieses Repository ist derzeit keine separate Open-Source-Lizenz hinterlegt.

---

<p align="center">
  <strong>Comunio Ultra</strong><br>
  Mit Leidenschaft entwickelt – für mehr Überblick, Daten und Analysen rund um Comunio. ⚽
</p>
