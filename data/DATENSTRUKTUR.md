# Datenstruktur im Verzeichnis `data/`

Diese Datei beschreibt die Dateien direkt in `data/` anhand ihres aktuellen Inhalts und der Java-Lese-/Schreibpfade. Sie ist eine Orientierung, kein festes Schema: Viele Felder sind optional, Strukturen können sich ändern und die Dateien haben keine Datenbank-Constraints.

## Umfang und Leseregeln

- Erfasst sind alle vorhandenen Daten- und Metadaten-Dateien direkt in `data/`; diese Übersichtsdatei selbst ist kein Datensatz. Die Jahresordner (z. B. `data/2025/`) und `data/mvhistory/` sind bewusst nicht enthalten.
- Dateien mit `.txt`-Endung enthalten hier JSON und sollten als JSON geparst werden.
- IDs sind in Objektschlüsseln immer Strings; in Datensätzen können sie je nach Quelle als String oder Zahl vorkommen. Für Vergleiche IDs als Strings normalisieren.
- Die Beispiele und Feldlisten beschreiben Formen, nicht vollständige oder verbindliche Schemas. Fehlende Felder nicht als Fehler interpretieren.
- Die Daten selbst sind nicht kopiert. Community-Dateien können Benutzer- und Spielerinformationen enthalten; keine Einzelwerte in abgeleitete Dokumentation oder Prompts übernehmen.

## Überblick

| Datei | Wurzelform | Zweck |
|---|---|---|
| `.project` | XML | Eclipse-Projektmetadaten, keine Anwendungsdaten |
| `ErrorDb.json` | Objekt nach Datum | Fehlerprotokoll |
| `EspnClubMapping.json` | Objekt mit Mapping-Array | ESPN- zu Comunio-Vereinszuordnung |
| `EspnPlayerMapping.json` | Objekt mit Mapping-Arrays | ESPN- zu Comunio-Spielerzuordnung |
| `FobmobData.json` | aktuell leeres Objekt `{}` | FotMob-Zuordnungen und -Daten |
| `InjuriesDB.json` | Objekt mit Spieler-Maps | Aktuelle Verletzungen/Sperren und Verlauf |
| `LastUpdatesList.json` | Objekt mit Zeitstempeln/Zählern | Aktualisierungsstände |
| `MarketValueArchive.json` | aktuell leeres Objekt `{}` | Archiv-Platzhalter; gespeichertes Schema nicht feststellbar |
| `MarktwerteJson.txt` | Array von Spielerobjekten | Marktwertverlauf |
| `MatchdayDataList.json` | Objekt nach Spieltag | Spieltagsstatus und Ereignis-IDs |
| `News.json` | Objekt mit News-Array | Nach Datum gruppierte Comunio-News |
| `NotInLigaDB.json` | Objekt mit Spieler-Map | Spielerdaten außerhalb der aktuellen Liga |
| `PlayerToUserMap_<communityId>.txt` | Array ein-keyiger Objekte | Comunio-Spieler-ID zu Besitzer-/User-ID |
| `PointsDB.json` | Objekt mit Spieler-/Spieltag-Maps | Spieltagsstatistiken pro Spieler |
| `PossibleFormatin.json` | Objekt mit Vereins-Map | Erwartete Aufstellungen; Dateiname ist exakt so geschrieben |
| `SpielerdatenbankNeutralJson.txt` | Objekt mit `playerDB`-Array | Zentrale Spielerdatenbank |
| `TransfermarktListe.json` | Objekt mit zwei Spieler-Maps | Aktuelle und frühere Comunio-Transfermarktangebote |
| `UserdatenbankJson_<communityId>.txt` | Array von Userobjekten | Community-Tabelle und Kontostände |
| `UserLineups.json` | Objekt nach Spieltag/User | Aufstellungen pro User |
| `VereinsdatenbankJson.txt` | Array von Vereinsobjekten | Vereine und externe Vereinszuordnungen |

## Dateien

### `.project`

Eclipse-Metadaten für das Projekt `data`; enthält keine Spieler-, Vereins- oder Community-Datensätze.

### `ErrorDb.json`

Objektschlüssel sind Datumsstrings (`YYYY-MM-DD`); jeder Wert ist ein Array protokollierter Fehler. Beobachtete Felder eines Eintrags:

- `errorType`, `message`, `timestamp`
- teilweise zusätzlich `methode`, `acception`, `url` (ältere/abweichende Einträge)

Felder können je nach Fehlerquelle fehlen. `timestamp` ist hier ein String und nicht mit den Epoch-Millisekunden aus `LastUpdatesList.json` gleichzusetzen.

### `EspnClubMapping.json`

- `mapping`: Array mit `espnName`, `espnId`, `comunioName`, `comunioId`
- `mapped`: Anzahl der Zuordnungen

`espnId` ist die externe ESPN-Vereins-ID; `comunioId` verweist auf `VereinsdatenbankJson.txt` → `id`.

### `EspnPlayerMapping.json`

- `mapping`: erfolgreich zugeordnete Spieler
- `failedPlayers`: Spieler ohne erfolgreiches Mapping; ähnliche Datensatzform wie `mapping`
- `mapped`, `mappingFailed`, `mappedOnlyLastName`, `mappedInitials`: Zähler

Spielerfelder umfassen unter anderem `espnId`, `comunioId`, `name`, `firstName`, `lastName`, `position`, `status`, `club` und `mappedOnlyLastName`. `club` enthält ESPN-Vereinsdaten (`espnId`/`espnName` und Comunio-Gegenstück). `comunioId` verweist auf `SpielerdatenbankNeutralJson.txt` → `playerDB[].id`; `club.comunioId` verweist auf die Comunio-Vereins-ID.

### `FobmobData.json`

Aktuell `{}`; daraus lässt sich keine gespeicherte Datensatzform ableiten. Die Java-Klasse `FotmobContainer` erwartet beim Befüllen ein Objekt mit:

- `lastUpdate`
- `clubMap`: nach Comunio-Vereins-ID indizierte FotMob-Vereinsdaten
- `playerMap`: nach Comunio-Spieler-ID indizierte FotMob-Spielerdaten

Diese erwartete Form stammt aus dem Code, nicht aus dem derzeit leeren Dateiinhalt. Der Dateiname `FobmobData.json` ist im Repository so geschrieben.

### `InjuriesDB.json`

- `injuriedAndBannedPlayer`: Objekt, Schlüssel = Comunio-Spieler-ID; Wert enthält unter anderem `reason`, `playerName`, `status`, `club`, `quelle`, `comunioPlayerId`, `ligainsiderPlayerId`, Zeit-/Statusfelder sowie News- und Profil-Links
- `lastUpdate`: Zeitstempel-String
- `history`: Objekt, Schlüssel = Spieler-ID; Wert = Array früherer Statusobjekte ähnlicher Form

Die Feldnamen enthalten im Bestand auch die Schreibweise `injuriedAndBannedPlayer`. Das aktive Objekt kann mit `SpielerdatenbankNeutralJson.txt` → `playerDB[].id` verbunden werden; Verlaufseinträge müssen nicht für jeden aktiven Spieler vorhanden sein.

### `LastUpdatesList.json`

Objekt aus Aktualisierungsmarkern. Zeitstempel-Felder werden im Java-Code als Epoch-Millisekunden gelesen:

`news`, `comAnalystics`, `matchdayInfo`, `ligainsider`, `playerDbFull`, `seasonStart`, `notInLigaDb`, `transfermarktDe`, `clubDb`, `users`, `playerDbShort`, `transfermarktList`, `comAnalysticsTopFlop`, `playerStatus`

Zusätzliche Spieltags-/Laufzähler sind Ganzzahlen und keine Zeitstempel: `lastUsersUpdateMatchday`, `lastEspnMatchday`, `comstatsSpieltagsdaten`. Nicht jeder Marker muss gesetzt sein.

### `MarketValueArchive.json`

Aktuell `{}`. Es gibt im Code eine URL-Konstante für diese Datei, aber der aktuelle Inhalt belegt kein Archivschema. Keine Struktur aus `MarktwerteJson.txt` oder `data/mvhistory/` ungeprüft auf diese Datei übertragen.

### `MarktwerteJson.txt`

JSON-Array mit Einträgen der Form:

- `id`: Comunio-Spieler-ID
- `name`: Spielername
- `data.normal`, `data.plus`: Arrays von `{ "date": ..., "wert": ... }`

`normal` und `plus` enthalten jeweils eine Wertentwicklung; eines der Arrays kann leer sein. IDs verbinden die Einträge mit `playerDB[].id`. Das ist eine Historie und nicht zwingend der aktuelle Einzelwert.

### `MatchdayDataList.json`

Objekt, dessen Schlüssel Spieltagsnummern als Strings sind. Jeder Wert enthält:

- `currentMatchday`, `pointsMatchday`
- `earliestKickoff`, `latestKickoff`
- `isStarted`, `isFinished`, `isShifted`, `fetchNow`
- `eventInfo`: Objekt mit `date`, `next`, `previous`, `id`, `event` (kann fehlen oder null sein)

Die `eventInfo`-IDs beziehen sich auf Spieltagsereignisse, nicht auf Spieler oder Vereine. Die Spieltagsnummer passt zu den Schlüsseln in `PointsDB.json` und den numerischen Schlüsseln in `UserLineups.json`.

### `News.json`

- `lastUpdate`: Aktualisierungszeit als String
- `newsDB`: Array von Datumsgruppen `{ "date": ..., "news": [...] }`
- News-Einträge enthalten typischerweise `date`, `art`, `gelesen`, `text`, `id`, `playerId`

`playerId` ist die Comunio-Spieler-ID. `text` ist ein String und kann je nach `art` wiederum JSON-kodierte Details enthalten; ihn nicht pauschal als ein festes Objekt interpretieren.

### `NotInLigaDB.json`

- `lastUpdate`: Zeitstempel-String
- `db`: Objekt, Schlüssel = Spieler-ID; Wert hat die zentrale Spielerform `{ "id": ..., "name": ..., "data": {...} }`

`data` enthält Spielerattribute und kann sich mit der zentralen Spielerdatenbank überschneiden. Der Ablageort bezeichnet den Status „nicht in Liga“; er ist keine Garantie, dass derselbe Spieler nicht zusätzlich in anderen Dateien oder historischen Datensätzen vorkommt.

### `PlayerToUserMap_<communityId>.txt`

JSON-Array aus Objekten mit jeweils einem Eintrag: **Schlüssel = Comunio-Spieler-ID**, **Wert = Besitzer-/Comunio-User-ID** (als String). Das Suffix `<communityId>` identifiziert die Comunio-Community und ist nicht selbst die ID des Users.

Im aktuellen Bestand gibt es je eine Datei dieses Musters für die Spielerdaten-zu-User-Zuordnung und die Userdatenbank. Die tatsächliche Community-ID im Dateinamen wird hier nicht wiederholt.

Diese Form ist kein normales JSON-Objekt. Ein Spieler kann je nach Bestand/Status ohne Zuordnung sein; `UserdatenbankJson_<communityId>.txt` enthält die User-Datensätze.

### `PointsDB.json`

- `lastProcessedMatchday`: zuletzt verarbeiteter Spieltag
- `pointsMap`: `Spieler-ID` → `Spieltag` (String) → Statistikobjekt

Statistikfelder sind quell- und spieltagabhängig. Beispiele sind `key`, `points`, `einsatzzeit`, `status`, `rating`, `xgoals`, `tore`, `playedGames`, `gelbekarten` sowie ESPN-Saisonwerte wie `goalAssists`, `appearances` und `shotsOnTarget`. Werte fehlen oft, wenn eine Quelle sie nicht liefert. `Spieler-ID` verbindet mit `playerDB[].id`; der innere Schlüssel entspricht dem Spieltag.

### `PossibleFormatin.json`

Schreibweise des Dateinamens im Repository: `PossibleFormatin.json`.

- `matchday`: Spieltagsnummer
- `lastUpdate`: Zeitstempel-String
- `possibleFormationMap`: Objekt nach Vereins-ID; Wert ist ein Array möglicher Spieler

Ein Spielerdatensatz enthält unter anderem `comunioPlayerId`, `playerId` (Ligainsider), `clubId`, `playerName`, `playerLink`, `playerNote` und `last5MatchStatus`. `comunioPlayerId` verbindet mit `playerDB[].id`; `clubId` mit der Vereins-ID.

### `SpielerdatenbankNeutralJson.txt`

Zentrale Datei. Wurzelobjekt:

- `lastProcessedMatchday`, `lastBigUpdate`, `lastProcessedComstatsSpieltagsdaten`, `lastUpdate`
- `playerDB`: Array aus `{ "id": ..., "name": ..., "data": {...} }`

`data` ist ein umfangreiches, teils optionales Objekt. Häufige Gruppen/Felder:

- Werte/Status: `wert`, `realWert`, `lastWert`, `lastPoints`, `punkte`, `position`, `verein`, `withinSquad`, `onMarket`, `retired`
- Saison/Spieltag: `stats`, `historicalPoints`, `spieltagspunkte`, `lastSeasonPoints`, `elfDesSpieltages`
- ergänzende Daten: `spielerDaten`, `ligainsider`, `transfermarktDoDe`, `comAnalystics`, `attribute`, `possibleNames`, `isNotName`

Unterobjekte und Felder ändern sich nach Datenquelle und Aktualisierung. `id` ist der zentrale Comunio-Spielerschlüssel für Punkte, Marktwerte, Verletzungsstatus, Aufstellungen und Mappings. `data.verein` wird im Code als Comunio-Vereins-ID verwendet.

### `TransfermarktListe.json`

- `transfermarktMap`: Spieler-ID → aktuelles Angebotsobjekt mit Feldern wie `playerID`, `playerName`, `date`, `remainingDate`, `remainingSeconds`, `setOnMarket`, `ownerId`, `verein`, `wert`, `punkte`, `preis`, `position`, `status`
- `playerOnMarketCounter`: Spieler-ID → Array früherer Angebotsdatensätze (`id`, `name`, `date`, `preis`, `wert`)

Die Schlüssel sind Spieler-IDs und verbinden zu `playerDB[].id`. `ownerId` ist dagegen eine User-ID und verbindet – sofern vorhanden – zu `UserdatenbankJson_<communityId>.txt` → `[].user.id`.

### `UserdatenbankJson_<communityId>.txt`

JSON-Array mit einem Objekt pro User. Wichtige Felder: `punkte`, `punkteHistorie` (Objekt nach Spieltag), `sellValue`, `guthaben`, `rank`, `teamValue`, `buyValue`, `lastPoints`, `punkteGeld`, `tactic`, `punkteGeldKorrekturen` sowie `user`.

`user` enthält Identität und Comunio-Metadaten, insbesondere `id`, `name`, `firstName`, `lastName`, `type` und `negativesBudget`. `user.id` ist der User-Schlüssel für Aufstellungen und Besitzerzuordnungen. Die Datei ist Community-spezifisch; nicht mit einer globalen User-Tabelle gleichsetzen.

### `UserLineups.json`

Objekt nach Spieltagsschlüssel (`current` oder Spieltagsnummer) → User-ID → Aufstellung:

- `tactic`
- `players`: Array; Spielereinträge enthalten laut Lineup-Parser `id`, `name`, `kaderPos`, `wasLiveSubstituted`, `quotedprice`, `substitute`, `position`

`players[].id` ist eine Spieler-ID; der User-Schlüssel verbindet mit `user.id` aus der Userdatenbank. Numerische Spieltags-Keys passen zu `MatchdayDataList.json`.

### `VereinsdatenbankJson.txt`

JSON-Array mit Vereinsobjekten. Kernfelder sind `id`, `name`, `inLiga`. Optionale externe Zuordnungen:

- `ligainsider`: externe Vereinsinformationen
- `wettbasis`: externe Vereinsinformationen
- `transfermarktClub`: Transfermarkt-Daten

`id` ist die Comunio-Vereins-ID. Sie verbindet unter anderem mit `playerDB[].data.verein`, `EspnClubMapping.json` → `mapping[].comunioId` und `PossibleFormatin.json` → `possibleFormationMap`.

## Verknüpfungen als Kurzgraph

```text
Vereine
  VereinsdatenbankJson.txt.id
    <- SpielerDB.data.verein
    <- EspnClubMapping.mapping[].comunioId
    <- PossibleFormatin.possibleFormationMap[clubId]

Spieler (Comunio-ID)
  SpielerdatenbankNeutralJson.txt.playerDB[].id
    <-> PointsDB.json.pointsMap[playerId]
    <-> MarktwerteJson.txt[].id
    <-> InjuriesDB.json.injuriedAndBannedPlayer[playerId] / history[playerId]
    <-> NotInLigaDB.json.db[playerId]
    <-> TransfermarktListe.json.transfermarktMap[playerId]
    <-> PlayerToUserMap_<communityId>.txt: Schlüssel in einem Array-Eintrag (Spieler-ID)
    <-> EspnPlayerMapping.json.mapping[].comunioId
    <-> UserLineups.json[matchday][userId].players[].id
    <-> News.json.newsDB[].news[].playerId

User (Comunio-ID)
  UserdatenbankJson_<communityId>.txt[].user.id
    <-> UserLineups.json[matchday][userId]
    <-> PlayerToUserMap_<communityId>.txt: Wert des Eintrags (User-ID)
    <-> TransfermarktListe.json.transfermarktMap[playerId].ownerId
```

`<->` bedeutet, dass die Dateien über dieselbe ID verbunden werden können, nicht dass jeder Datensatz in beiden Dateien vorhanden sein muss. Daten können veraltet, unvollständig oder saisonabhängig sein. ESPN-/Ligainsider-/FotMob-IDs sind externe IDs und dürfen nicht mit Comunio-IDs verwechselt werden; nur ausdrücklich benannte `comunioId`-/`comunioPlayerId`-Felder bilden die Zuordnung.

## Relevante Implementierung

Die wichtigsten Lade-/Speicherpfade stehen in `nasApp/src/main/java/comunio/nas/objects/orga/UpdaterContextData.java`; Dateipfade in `nasApp/src/main/java/comunio/nas/dataVariable/Urls.java`. Weitere konkrete Feldformen werden unter anderem in `objects/player/PointsDbContainer.java`, `objects/club/ClubObject.java`, `objects/espn/` und `objects/News.java` serialisiert.
