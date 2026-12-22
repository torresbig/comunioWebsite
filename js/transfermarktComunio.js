let ownersMap = new Map();
let clubsMap = new Map();
let originalData = [];
let sortColumnIndex = 6; // Standard: Restzeit-Spalte (Index 6 nach Umstrukturierung)
let sortDirection = -1;  // -1 = absteigend (wenigste Zeit zuerst)

document.addEventListener('DOMContentLoaded', async () => {
    if (!IS_COMMUNITY_MODE) return;
    try {
        addDebug("Seite geladen, lade Besitzerdaten...");
        await loadOwnersData();  // Besitzer laden, füllt globalOwnersMap

        addDebug("Besitzerdaten geladen, lade Vereinsdaten...");
        await loadClubsData();

        addDebug("Vereinsdaten geladen, lade InjuriesMap...");
        await loadInjuriesMap();
        await loadNotInLigaMap();
        addDebug(`InjuriesMap geladen: ${window.injuriesMap?.size || 0} Einträge`);

        addDebug("Besitzerdaten geladen, lade Transfermarkt-Daten...");
        await loadTransferMarktData();
    } catch (error) {
        showError("Fehler beim Laden: " + error.message);
        addDebug("Fehler beim Laden: " + error.message);
    }
});

/**
 * Lädt die Vereinsdatenbank und baut die clubsMap auf.
 */
async function loadClubsData() {
    try {
        addDebug("Lade Vereinsdatenbank...");
        const response = await fetch(DATA_URLS.clubs);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const clubsData = await response.json();
        // Format: [{id, name, ...}, ...]
        clubsMap = new Map();
        (Array.isArray(clubsData) ? clubsData : []).forEach(club => {
            if (club?.id !== undefined && club?.id !== null && club?.name) {
                clubsMap.set(String(club.id), club.name);
            }
        });
        addDebug(`Vereine geladen: ${clubsMap.size}`);
    } catch (error) {
        addDebug("Fehler beim Laden der Vereinsdaten: " + error.message);
        clubsMap = new Map();
    }
}

/**
 * Normalisiert die Rohdaten der Transfermarkt-Liste zu einem Array.
 *
 * Die Datenquelle (TransfermarktListe.json) liefert inzwischen ein Objekt
 *   { "transfermarktMap": { "<playerID>": { ...eintrag... } }, "playerOnMarketCounter": n }
 * statt wie früher ein direktes Array. Beide Formate werden unterstützt.
 *
 * @param {*} json Geparste JSON-Antwort des Endpunkts
 * @returns {Array<Object>} Liste der Transfermarkt-Einträge
 */
function normalizeTransfermarktData(json) {
    if (Array.isArray(json)) return json; // Alt-Format: direktes Array

    if (json && typeof json === 'object') {
        // Neues Format: Map mit playerID als Key
        if (json.transfermarktMap && typeof json.transfermarktMap === 'object') {
            addDebug("Transfermarkt-Daten im Map-Format (transfermarktMap) erkannt");
            return Object.values(json.transfermarktMap);
        }

        // Fallback: erstes Objekt, dessen Werte wie Transfermarkt-Einträge aussehen
        const container = Object.values(json).find(value =>
            value && typeof value === 'object' && !Array.isArray(value) &&
            Object.values(value).some(entry => entry && typeof entry === 'object' && 'playerID' in entry)
        );
        if (container) {
            addDebug("Transfermarkt-Daten im Map-Format (Fallback) erkannt");
            return Object.values(container);
        }
    }

    throw new Error("Unerwartetes Datenformat der Transfermarkt-Liste");
}

async function loadTransferMarktData() {
    try {
        showLoading();
        addDebug("Lade Transfermarkt-Liste...");
        const response = await fetch(DATA_URLS.transfermarkt);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const json = await response.json();
        const data = normalizeTransfermarktData(json);
        addDebug(`${data.length} Einträge geladen`);

        ownersMap = window.globalOwnersMap || new Map();
        originalData = data; // Rohdaten merken

        // WICHTIG: InjuriesMap muss vor applyAllFilters() vollständig geladen sein
        if (typeof loadInjuriesMap === 'function') {
            try {
                await loadInjuriesMap();
                addDebug(`InjuriesMap nach Transfermarkt-Laden gesichert: ${window.injuriesMap?.size || 0} Einträge`);
            } catch (e) {
                addDebug("InjuriesMap-Sicherung fehlgeschlagen: " + e.message);
            }
        }

        // Initiale Sortierung nach Restzeit setzen (Index 7 nach der neuen Struktur)
        sortColumnIndex = 7;
        sortDirection = 1; // 1 = aufsteigend (kürzeste Zeit oben)

        applyAllFilters(); // Filter anwenden, das rendert auch die Tabelle

        hideLoading();
        showContent();

        // Sortier-Events nur einmal nach dem Laden setzen!
        initSortEvents();
        
        // Header-Klasse für initiale Sortierung setzen
        const header = document.querySelectorAll('#transferTable th')[sortColumnIndex];
        if (header) {
            header.classList.add('sorted-asc');
            header.setAttribute('aria-sort', 'ascending');
        }
    } catch (error) {
        hideLoading();
        throw error;
    }
}

/**
 * Initialisiert Click-Events für alle th-Header,
 * damit alle Spalten mit Typ sortiert werden können.
 */
function initSortEvents() {
    document.querySelectorAll('#transferTable th[data-sort]').forEach(th => {
        const idx = [...th.parentNode.children].indexOf(th);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sort-control';
        button.textContent = th.textContent;
        th.replaceChildren(button);
        th.setAttribute('aria-sort', 'none');
        th.style.cursor = 'pointer';
        th.addEventListener('click', () => {
            if (sortColumnIndex === idx) {
                sortDirection *= -1; // Richtung wechseln
            } else {
                sortColumnIndex = idx;
                sortDirection = idx === 6 ? -1 : 1; // Restzeit default absteigend, sonst aufsteigend
            }
            // Visuelles Feedback für Sortierung
            document.querySelectorAll('#transferTable th[data-sort]').forEach(h => {
                h.classList.remove('sorted-asc', 'sorted-desc');
                h.setAttribute('aria-sort', 'none');
            });
            th.classList.add(sortDirection === 1 ? 'sorted-asc' : 'sorted-desc');
            th.setAttribute('aria-sort', sortDirection === 1 ? 'ascending' : 'descending');
            applyAllFilters();
        });
    });
}

/**
 * CSS-Klasse für Status-Dot basierend auf Status
 */
function getStatusDotClass(status) {
    const s = String(status || '').toUpperCase().trim();
    if (!s || s === 'UNBEKANNT') return 'status-dot--unbekannt'; // grau
    if (s === 'AKTIV') return 'status-dot--aktiv'; // grün
    if (s === 'AUFBAUTRAINING' || s === 'AUFBAU') return 'status-dot--aufbau'; // gelb
    // alles andere rot (VERLETZT, GESPERRT, NICHT_IN_LIGA, ROTE_KARTE, etc.)
    return 'status-dot--verletzt';
}

/**
 * Erstellt die HTML-Tabelle mit Spielerinformationen (wie playerDbTable.js).
 */
function renderTable(data) {
    const tbody = document.querySelector('#transferTable tbody');
    tbody.innerHTML = '';

    data.forEach(item => {
        const row = document.createElement('tr');
        row.style.cursor = 'pointer';

        // Status zentral aus utils: NotInLigaDB -> NICHT_IN_LIGA, sonst InjuriesDB
        const statusData = getPlayerStatusEntry(item.playerID);
        let statusValue = statusData?.status || item.status || 'AKTIV';
        if (!statusValue || String(statusValue).toLowerCase() === 'unbekannt' || statusValue === '') {
            statusValue = 'AKTIV';
        }
        const statusTooltip = (statusData && statusData.notInLiga)
            ? buildNotInLigaTooltip(statusData)
            : buildInjuryStatusTooltip(statusData, statusValue);
        const statusDotClass = getStatusDotClass(statusValue);

        // Vereinslogo & Name
        const clubId = item.verein || '0';
        const clubName = clubsMap?.get(clubId) || 'Unbekannt';
        const logoFile = getLogoFileName(clubId);
        const logoHtml = `<img src="logos/${logoFile}" class="club-logo" alt="${clubName}" title="${clubName}" style="width: 28px; height: 28px; border-radius: 50%; margin-right: 8px; vertical-align: middle;">`;
        const playerName = item.playerName || 'Unbekannt';
        const playerId = item.playerID || '';
        const playerUrl = getPlayerUrl(playerId);

        // Position Logo
        const posLogoFile = getLogoPositionFilename(item.position);
        const positionHtml = `<img src="logos/${posLogoFile}" class="pos-logo" alt="${item.position}" title="${item.position}" style="width: 30px; height: 30px;">`;

        // Punkte
        const points = item.punkte || 0;

        // Preis & Marktwert
        const preis = Number(item.preis) || 0;
        const wert = Number(item.wert) || 0;
        const preisFormatted = formatCurrency(preis);
        const wertFormatted = formatCurrency(wert);
        const isGoodDeal = wert > preis;

        // Besitzer
        const ownerName = ownersMap.get(item.playerID) || ownersMap.get(Number(item.playerID)) || "Computer";
        const ownerHtml = ownerName === 'Computer'
            ? 'Computer'
            : `<a href="${getUseruebersichtUrl(ownerName)}" class="owner-name news-link--user">${responsiveUsernameHtml(ownerName)}</a>`;

        // Restzeit
        const remainingTime = calculateRemainingTime(item.remainingDate);
        const deadline = getDeadlineDate(item.remainingDate);
        const remainingMs = deadline.getTime() - Date.now();
        let timeClass = '';
        if (remainingMs <= 0) {
            row.classList.add('expired');
            timeClass = 'expired';
        } else if (remainingMs < 24 * 60 * 60 * 1000) {
            // Läuft innerhalb der nächsten 24 Stunden ab (einschließlich heute): rot markieren.
            timeClass = 'time-today';
        } else {
            const match = remainingTime.match(/(\d+)h/);
            const hoursLeft = match ? parseInt(match[1], 10) : 72;
            if (hoursLeft > 24) timeClass = 'time-high';
            else if (hoursLeft > 5) timeClass = 'time-medium';
            else timeClass = 'time-low';
        }

        row.innerHTML = `
            <td data-label="Status" data-sort="${statusValue}" style="width: 50px; text-align: center; white-space: nowrap; vertical-align: middle;" title="${escapeHtml(statusTooltip)}">
                <span class="status-dot ${statusDotClass}" role="img" aria-label="${escapeHtml(statusTooltip)}" style="width: 10px; height: 10px; border-radius: 50%; display: inline-block; flex-shrink: 0;" title="${escapeHtml(statusTooltip)}"></span>
            </td>
            <td data-label="Spieler" data-sort="${playerName}" class="transfer-player-cell" style="text-align: left; white-space: nowrap; vertical-align: middle;">
                <div class="transfer-player-identity">
                    ${logoHtml}
                    <div class="transfer-player-text">
                        <a href="${playerUrl}" class="player-link news-link--player">${playerName}</a>
                        <span class="transfer-mobile-owner">${ownerHtml}</span>
                    </div>
                </div>
            </td>
            <td data-label="Position" data-sort="${item.position || ''}" class="transfer-position-cell" style="width: 60px; text-align: center; vertical-align: middle;"><div class="transfer-position-stack">${positionHtml}<span class="transfer-mobile-time ${timeClass}">${remainingTime}</span></div></td>
            <td data-label="Punkte" data-sort="${points}" style="width: 70px; text-align: center; vertical-align: middle; font-variant-numeric: tabular-nums;">${points}</td>
            <td class="sparkline-cell hide-mobile" data-player-id="${playerId}" style="width: 200px; text-align: center; vertical-align: middle; padding-top: 6px;"></td>
            <td data-label="Preis / Marktwert" data-sort="${preis}" class="transfer-price-cell" style="width: 140px; text-align: right; vertical-align: middle; white-space: nowrap; font-variant-numeric: tabular-nums;">
                <div class="transfer-price-stack">
                    <div class="transfer-price-value" style="font-weight: 700; color: ${isGoodDeal ? 'var(--good)' : 'var(--ink)'};">${preisFormatted}</div>
                    <div class="transfer-market-value" style="font-size: var(--fs-xs); color: var(--muted); opacity: 0.8;">MW: ${wertFormatted}</div>
                    <div class="transfer-mobile-points">${points} <small>Punkte</small></div>
                </div>
            </td>
            <td data-label="Besitzer" data-sort="${ownerName}" style="width: 120px; text-align: center; vertical-align: middle; white-space: nowrap;">${ownerHtml}</td>
            <td data-label="Restzeit" data-sort="${getTimeLeftForSort(item.remainingDate)}" style="width: 100px; text-align: right; vertical-align: middle; white-space: nowrap; font-variant-numeric: tabular-nums;" class="${timeClass}">${remainingTime}</td>
        `;
        tbody.appendChild(row);
    });

    renderTableSparklines(data);

}

/**
 * Rendert die Sparklines für die Punkte der letzten zehn Spieltage.
 *
 * Die Darstellung entspricht bewusst der zentralen Spielerdatenbank:
 * gleiche Anzahl an Spieltagen, Balkenabstände, Höhen-Skalierung und
 * blau-türkiser SVG-Verlauf. Die bestehende Motion-Initialisierung bleibt
 * für dynamisch nachgeladene Tabellenzeilen erhalten.
 *
 * @param {Array<Object>} players Transfermarkt-Spieler der aktuell gerenderten Tabelle
 * @returns {Promise<void>} Wird abgeschlossen, sobald die Sparklines gerendert sind
 */
async function renderTableSparklines(players) {
    try {
        const db = await getPointsDb();
        const pointsMap = db && db.pointsMap ? db.pointsMap : db;
        players.forEach(player => {
            const playerId = player.playerID;
            const cell = document.querySelector(`.sparkline-cell[data-player-id="${playerId}"]`);
            if (!cell) return;
            const found = pointsMap[String(playerId)] ?? pointsMap[playerId] ?? pointsMap[Number(playerId)];
            const entries = Array.isArray(found)
                ? found
                : (found ? Object.entries(found).map(([key, value]) => ({ ...value, key })) : []);
            if (entries.length === 0) {
                cell.innerHTML = '<span class="muted" style="font-size: var(--fs-2xs);">—</span>';
                return;
            }

            // Nur die zehn aktuellsten Spieltage berücksichtigen – passend zum Tabellenkopf.
            entries.sort((a, b) => Number(a.key) - Number(b.key));
            const last10 = entries.slice(-10);
            const values = last10.map(entry => Number(entry.points) || 0);
            const maxV = Math.max(...values, 1);
            const minV = Math.min(...values, 0);
            const range = Math.max(maxV - minV, 1);
            const barCount = last10.length;
            const barGap = 6;
            const availableWidth = 176;
            const barWidth = Math.max(6, Math.floor((availableWidth - (barCount - 1) * barGap) / barCount));
            const totalWidth = barCount * barWidth + (barCount - 1) * barGap;
            const gradientId = 'tableTrendGradient-' + String(playerId).replace(/[^a-zA-Z0-9_-]/g, '');

            const barsHtml = values.map((value, index) => {
                const height = Math.max(4, (value - minV) / range * 34);
                const x = index * (barWidth + barGap);
                const tip = `${last10[index].key}. Spieltag - ${value} Punkte`;
                return `<rect class="table-trend-bar" x="${x}" y="${40 - height}" width="${barWidth}" height="${height}" fill="url(#${gradientId})" rx="2"><title>${tip}</title></rect>`;
            }).join('');

            const labelsHtml = last10.map((entry, index) => {
                const x = index * (barWidth + barGap) + barWidth / 2;
                return `<text x="${x}" y="50" text-anchor="middle" font-size="8px" fill="var(--muted)" font-family="Urbanist, sans-serif">${Number(entry.points) || 0}</text>`;
            }).join('');

            cell.innerHTML = `<svg class="table-trend-chart" width="${totalWidth}" height="48" viewBox="0 0 ${totalWidth} 48" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="${gradientId}" x1="0%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="var(--chart-bar-start)"/><stop offset="100%" stop-color="var(--chart-bar-end)"/></linearGradient></defs>${barsHtml}${labelsHtml}</svg>`;

            // Die zentrale Motion-Engine initialisiert die vertikale Animation auch nach Filter-/Sortieraktionen.
            window.CirrelMotion?.refresh(cell);
        });
    } catch (error) {
        addDebug('Sparkline-Fehler: ' + error.message);
    }
}

/**
 * Escape HTML für Tooltips
 */
function formatShortUsername(name) {
    const clean = String(name || '').trim();
    if (!clean || clean === 'Computer') return clean || 'Computer';
    const parts = clean.split(/\s+/).filter(Boolean);
    return parts.length < 2 ? clean : `${parts[0]} ${Array.from(parts[parts.length - 1])[0]}.`;
}
function responsiveUsernameHtml(name) {
    return `<span class="username-full">${escapeHtml(name)}</span><span class="username-short">${escapeHtml(formatShortUsername(name))}</span>`;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

/**
 * Sortiert die Daten nach Spalte und Typ.
 * Indizes: 0=Status, 1=Spieler, 2=Position, 3=Punkte, 4=Trend, 5=Preis/Marktwert, 6=Besitzer, 7=Restzeit
 */
function sortedData(arr = null) {
    const data = (arr || originalData).slice();
    return data.sort((a, b) => {
        switch (sortColumnIndex) {
            case 0: { // Status
                const injuryA = getPlayerStatusEntry(a.playerID);
                const injuryB = getPlayerStatusEntry(b.playerID);
                const statusA = (injuryA?.status || a.status || 'AKTIV').trim().toUpperCase();
                const statusB = (injuryB?.status || b.status || 'AKTIV').trim().toUpperCase();
                if (statusA === statusB) return 0;
                if (statusA === 'AKTIV') return 1 * sortDirection;
                if (statusB === 'AKTIV') return -1 * sortDirection;
                return sortDirection * statusA.localeCompare(statusB);
            }
            case 1: return cmpStr(a.playerName, b.playerName);
            case 2: return cmpStr(a.position, b.position);
            case 3: return cmpNum(a.punkte, b.punkte);
            case 5: return cmpNum(a.preis, b.preis);
            case 6: { // Besitzer
                const ownerA = ownersMap.get(a.playerID) || ownersMap.get(Number(a.playerID)) || "Computer";
                const ownerB = ownersMap.get(b.playerID) || ownersMap.get(Number(b.playerID)) || "Computer";
                return cmpStr(ownerA, ownerB);
            }
            case 7: // Restzeit
                return sortDirection * (getTimeLeftForSort(a.remainingDate) - getTimeLeftForSort(b.remainingDate));
            default: return 0;
        }
    });
}


function cmpStr(a, b) {
    return sortDirection * String(a).localeCompare(String(b));
}
function cmpNum(a, b) {
    return sortDirection * (Number(a) - Number(b));
}


/**
 * Formatiert einen numerischen Wert als EUR-Währung ohne Nachkommastellen.
 * @param {number} value Numerischer Wert
 * @returns {string} formatierter String
 */
function formatCurrency(value) {
    return new Intl.NumberFormat('de-DE', {
        style: 'currency',
        currency: 'EUR',
        maximumFractionDigits: 0
    }).format(value);
}

function getDeadlineDate(dateString) {
    // Korrigiere Zeitzonen-Format wie bisher
    const normalized = dateString.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
    const deadline = new Date(normalized);
    return deadline;
}

function calculateRemainingTime(dateString) {
    const deadline = getDeadlineDate(dateString);
    const now = new Date();

    if (deadline <= now) return '0h 0m'; // Geändert von 'Abgelaufen'

    const diffMS = deadline - now;
    const hours = Math.floor(diffMS / (1000 * 60 * 60));
    const minutes = Math.floor((diffMS % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
}

function getTimeLeftForSort(dateString) {
    const deadline = getDeadlineDate(dateString);
    const now = new Date();
    return deadline - now;
}

/**
 * Zeigt einen Lade-Spinner und versteckt den Inhaltsbereich.
 */
function showLoading() {
    window.UI?.showLoading?.();
}

/**
 * Versteckt den Lade-Spinner.
 */
function hideLoading() {
    window.UI?.hideLoading?.();
}

/**
 * Zeigt den Hauptinhalt.
 */
function showContent() {
    window.UI?.showContent?.();
}

/**
 * Zeigt eine Fehlermeldung auf der Seite an.
 * @param {string} message Fehlermeldungstext
 */
function showError(message) {
    window.UI?.showError?.(message);
}
