// ---------- lokale Hilfsfunktionen für playerDbTable ----------
function localEscapeHtmlTable(text) {
    if (text == null) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

function getStatusDotColorClass(status) {
    const s = String(status || '').toUpperCase().trim();
    if (!s || s === 'UNBEKANNT') return 'status-dot--unbekannt'; // grau
    if (s === 'AKTIV') return 'status-dot--aktiv'; // grün
    if (s === 'AUFBAUTRAINING' || s === 'AUFBAU') return 'status-dot--aufbau'; // gelb
    return 'status-dot--verletzt'; // alles andere rot (VERLETZT, GESPERRT, NICHT_IN_LIGA, etc.)
}

function renderTable(players) {
    const tableBody = document.querySelector('#spielerdb-playerTable tbody');
    tableBody.innerHTML = '';
    addDebug(`Rendere Tabelle mit ${players.length} Spielern`);
    players.forEach(player => {
        const row = document.createElement('tr');
        row.setAttribute('data-player-id', player.id);
        row.addEventListener('click', (e) => {
            if (e.target.tagName !== 'TH' && !e.target.closest('th')) {
                if (e.target.closest('a')) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                addDebug(`Spieler angeklickt: ${player.name} (ID: ${player.id})`);
                if (typeof showPlayerDetailLayer === 'function') {
                    showPlayerDetailLayer(player.id);
                } else {
                    const playerUrl = getPlayerUrl(player.id);
                    addDebug(`Navigation zu: ${playerUrl}`);
                    window.location.href = playerUrl;
                }
            }
        });
        const clubId = player.data?.verein || "0";
        const clubName = player.notInLiga
            ? 'Nicht in Liga'
            : (clubsMap.get(clubId) || 'UNBEKANNT');
        const logoFile = getLogoFileName(clubId);
        const logoHtml = `<img src="logos/${logoFile}" class="club-logo" alt="${clubName}" title="${clubName}">`;
        const playerName = player.name || "Unbekannt";
        const playerId = player.id || "";
        const playerNameHtml = `<a href="${getPlayerUrl(playerId)}" class="player-name-link" title="${localEscapeHtmlTable(playerName)}">${localEscapeHtmlTable(playerName)}</a>`;
        const position = player.position || "Unbekannt";
        const hauptposition = player.data?.spielerDaten?.hauptposition || "N/A";
        const nebenpositionen = player.data?.spielerDaten?.nebenpositionen || [];
        const nebenpositionenTooltip = nebenpositionen.length > 0 ? "Hauptposition: " + hauptposition + " | Nebenposition: " + nebenpositionen.join(", ") : hauptposition;
        const posLogoFile = getLogoPositionFilename(player.position);
        const positionHtml = `<img src="logos/${posLogoFile}" class="pos-logo" alt="${hauptposition}" title="${nebenpositionenTooltip}">`;

        const statusEntry = getPlayerStatusEntry(player.id, { unknown: player.unknown === true });
        const status = (statusEntry && statusEntry.status) ? statusEntry.status : 'AKTIV';
        const statusTooltip = (statusEntry && statusEntry.notInLiga)
            ? buildNotInLigaTooltip(statusEntry)
            : buildInjuryStatusTooltip(statusEntry, status);
        const statusDotClass = getStatusDotColorClass(status);
        let marketValue = 'Unbekannt';
        let marketValueSort = 0;
        if (player.data?.wert) {
            marketValueSort = player.data.wert;
            marketValue = marketValueSort < 1000000
                ? `${(marketValueSort / 1000).toFixed(0)} Tsd. €`
                : `${(marketValueSort / 1000000).toFixed(2)} Mio. €`;
        }
        marketValue += ` ${unicodeTrend(getPlayerValueTrend(player))}`;
        const owner = ownersMap.get(player.id) || 'Computer';
        const points = player.data?.punkte || 0;

        row.innerHTML = `
        <td data-sort="${status}" style="width: 50px; text-align: center; white-space: nowrap; vertical-align: middle;" title="${localEscapeHtmlTable(statusTooltip)}">
            <span class="status-dot ${statusDotClass}" role="img" aria-label="${localEscapeHtmlTable(statusTooltip)}" title="${localEscapeHtmlTable(statusTooltip)}" style="width: 10px; height: 10px; flex-shrink: 0;"></span>
        </td>
        <td data-sort="${playerName}" class="club-name-combined" style="text-align: left; min-width: 0;">
            <div class="club-name-row" style="display: flex; align-items: center; justify-content: flex-start; gap: var(--space-2); min-width: 0;">
                ${logoHtml}
                <div style="min-width: 0;">
                    <div class="player-name-text" style="font-size: var(--fs-md); font-weight: 700;">${playerNameHtml}</div>
                    <div class="mobile-player-owner">${localEscapeHtmlTable(owner)}</div>
                </div>
            </div>
        </td>
        <td data-sort="${position}" style="width: 65px; text-align: center;">${positionHtml}</td>
        <td data-sort="${points}" class="points-sort-cell" style="width: 65px; text-align: center;">${points}</td>
        <td class="sparkline-cell" data-player-id="${player.id}" style="width: 200px; text-align: center; padding-top: 6px;"></td>
        <td data-sort="${marketValueSort}" class="market-value-cell" style="width: 150px; text-align: right; white-space: nowrap;">
            <div class="mobile-player-metrics">
                <span class="mobile-player-points">${points} <small>Pkt.</small></span>
                <span class="mobile-player-market-value">${marketValue}</span>
            </div>
        </td>
        <td data-sort="${owner}" class="owner-sort-cell" style="text-align: center;">${owner}</td>
        `;
        tableBody.appendChild(row);
    });
    renderTableSparklines(players);
}

function setupSorting() {
    const table = document.getElementById('spielerdb-playerTable');
    const headers = table.querySelectorAll('th[data-sort]');
    headers.forEach(header => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sort-control';
        button.textContent = header.textContent;
        header.replaceChildren(button);
        header.setAttribute('aria-sort', 'none');
        header.addEventListener('click', () => {
            const sortType = header.getAttribute('data-sort');
            const columnIndex = [...header.parentNode.children].indexOf(header);
            const rows = [...table.querySelectorAll('tbody tr')];
            let sortOrder = 1;
            if (header.classList.contains('sorted-asc')) {
                header.classList.remove('sorted-asc');
                header.classList.add('sorted-desc');
                sortOrder = -1;
            } else if (header.classList.contains('sorted-desc')) {
                header.classList.remove('sorted-desc');
                sortOrder = 0;
            } else {
                header.classList.add('sorted-asc');
            }
            headers.forEach(h => {
                if (h !== header) {
                    h.classList.remove('sorted-asc', 'sorted-desc');
                }
                h.setAttribute('aria-sort', h === header && sortOrder !== 0 ? (sortOrder === 1 ? 'ascending' : 'descending') : 'none');
            });
            if (sortOrder === 0) {
                applyFilters();
                return;
            }
            rows.sort((a, b) => {
                const aCell = a.children[columnIndex];
                const bCell = b.children[columnIndex];
                let aValue = aCell.getAttribute('data-sort') || aCell.textContent;
                let bValue = bCell.getAttribute('data-sort') || bCell.textContent;
                if (sortType === 'number' || sortType === 'value') {
                    aValue = parseFloat(aValue) || 0;
                    bValue = parseFloat(bValue) || 0;
                }
                return (aValue < bValue ? -1 : 1) * sortOrder;
            });
            const tbody = table.querySelector('tbody');
            rows.forEach(row => tbody.appendChild(row));
            addDebug(`Tabelle sortiert nach Spalte ${columnIndex + 1} (${sortOrder === 1 ? 'aufsteigend' : 'absteigend'})`);
        });
    });

    // Standard-Sortierung nach Marktwert (absteigend) - Index 5 ist Marktwert (neue Spaltenanzahl)
    const marketValueHeader = headers[4];
    if (marketValueHeader) {
        marketValueHeader.classList.add('sorted-desc');
        marketValueHeader.setAttribute('aria-sort', 'descending');
        const rows = [...table.querySelectorAll('tbody tr')];
        rows.sort((a, b) => {
            const aValue = parseFloat(a.children[5].getAttribute('data-sort')) || 0;
            const bValue = parseFloat(b.children[5].getAttribute('data-sort')) || 0;
            return bValue - aValue;
        });
        const tbody = table.querySelector('tbody');
        rows.forEach(row => tbody.appendChild(row));
    }

}
