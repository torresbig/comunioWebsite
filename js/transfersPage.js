// transferTable.js

document.addEventListener("DOMContentLoaded", async () => {
    if (!IS_COMMUNITY_MODE) return;
    // --- Datenquellen wie config.js


    // Elemente in HTML
    const userFilter = document.getElementById("userFilter"); // <select> für Nutzer
    const tableBody = document.querySelector("#transfersTable tbody"); // Tabelle

    // --- Spielerdatenbank laden
    const playerDbResp = await fetch(DATA_URLS.players);
    const playerDbJson = await playerDbResp.json();
    const playerDb = {};
    (playerDbJson.playerDB || []).forEach(p => {
        // ID und aktuellen Wert mit Referenzwert merken
        playerDb[String(p.id)] = {
            value: p.data?.wert || 0,
            lastValue: p.data?.lastWert
        };
    });

    // Spieler, die nicht mehr in der Liga stehen (NotInLigaDB), mitladen:
    // nur so stimmen auch bei ihnen Wert/Trend.
    await loadNotInLigaMap();

    // --- Transfernews laden
    const newsResp = await fetch(DATA_URLS.news);
    const newsJson = await newsResp.json();

    // Transfers extrahieren und stornierte Ursprungs-Transfers markieren.
    const transfers = [];
    const stornoByTransferId = new Map();
    newsJson.newsDB.forEach(day => {
        (day.news || []).forEach(entry => {
            if (entry.art === "TRANSFER_STORNO") {
                try {
                    const storno = JSON.parse(entry.text);
                    if (storno.origTransferId) {
                        stornoByTransferId.set(String(storno.origTransferId), entry.date);
                    }
                } catch (err) {
                    console.error("Fehler beim Parsen eines Transfer-Stornos:", err);
                }
            }
        });
    });
    newsJson.newsDB.forEach(day => {
        (day.news || []).forEach(entry => {
            if (entry.art === "TRANSFER") {
                try {
                    const tData = JSON.parse(entry.text);
                    transfers.push({
                        id: String(entry.id),
                        date: entry.date,
                        playerId: String(entry.playerId),
                        playerName: tData.playerName,
                        seller: tData.seller,
                        buyer: tData.buyer,
                        price: tData.price,
                        value: tData.playerValue,
                        stornoDate: stornoByTransferId.get(String(entry.id)) || null
                    });
                } catch (err) {
                    // Fehler ignorieren
                }
            }
        });
    });

    function parseTransferDate(dateString) {
        if (!dateString) return 0;

        const germanDate = String(dateString).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
        if (germanDate) {
            const [, day, month, year, hours = "0", minutes = "0"] = germanDate;
            return new Date(year, month - 1, day, hours, minutes).getTime();
        }

        const timestamp = Date.parse(dateString);
        return Number.isNaN(timestamp) ? 0 : timestamp;
    }

    transfers.sort((a, b) => parseTransferDate(b.date) - parseTransferDate(a.date));

    // --- User-Liste sammeln
    const allUsersSet = new Set();
    transfers.forEach(t => {
        if (t.buyer) allUsersSet.add(t.buyer);
        if (t.seller) allUsersSet.add(t.seller);
    });
    const allUsers = Array.from(allUsersSet).sort();
    const defaultUser = allUsers.includes("Computer") ? "Computer" : "";

    // --- Filter-Dropdown erstellen
    allUsers.forEach(u => {
        const opt = document.createElement("option");
        opt.value = u;
        opt.textContent = u;
        userFilter.appendChild(opt);
    });
    userFilter.value = defaultUser;

    // --- Sortier-Zustand (Standard: Datum absteigend)
    let sortState = { field: 'date', dir: 'desc' };

    function updateSortIndicators() {
        document.querySelectorAll('.sort-indicator').forEach(el => el.textContent = '');
        document.querySelectorAll('#transfersTable th[data-sort]').forEach(header => {
            header.setAttribute('aria-sort', header.dataset.sort === sortState.field
                ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none');
        });
        const active = document.getElementById('sort-indicator-' + sortState.field);
        if (active) {
            active.textContent = sortState.dir === 'desc' ? ' ▼' : ' ▲';
            active.style.color = 'var(--accent)';
        }
    }

    function sortTable(field) {
        if (sortState.field === field) {
            sortState.dir = sortState.dir === 'asc' ? 'desc' : 'asc';
        } else {
            sortState.field = field;
            sortState.dir = field === 'date' ? 'desc' : 'asc';
        }
        updateSortIndicators();
        renderTable(userFilter.value);
    }

    // --- Tabelle rendern
    function renderTable(filterUser) {
        tableBody.innerHTML = "";
        const searchTerm = playerSearch.value.trim().toLowerCase();
        const filtered = filterUser ? transfers.filter(t => t.buyer === filterUser || t.seller === filterUser) : transfers;

        // Live-Suche filtern
        const searched = searchTerm ? filtered.filter(t => 
            t.playerName.toLowerCase().includes(searchTerm) ||
            t.buyer.toLowerCase().includes(searchTerm) ||
            t.seller.toLowerCase().includes(searchTerm)
        ) : filtered;

        // Sortierung anwenden
        const sortField = sortState.field;
        const sortDir = sortState.dir;
        searched.sort((a, b) => {
            let va, vb;
            switch (sortField) {
                case 'date': va = parseTransferDate(a.date); vb = parseTransferDate(b.date); break;
                case 'player': va = (a.playerName || '').toLowerCase(); vb = (b.playerName || '').toLowerCase(); break;
                case 'seller': va = (a.seller || '').toLowerCase(); vb = (b.seller || '').toLowerCase(); break;
                case 'buyer': va = (a.buyer || '').toLowerCase(); vb = (b.buyer || '').toLowerCase(); break;
                case 'price': va = Number(a.price) || 0; vb = Number(b.price) || 0; break;
                case 'marketValue': va = Number(a.value) || 0; vb = Number(b.value) || 0; break;
                case 'currentValue': va = Number(a.value) || 0; vb = Number(b.value) || 0; break;
                case 'deal': va = 0; vb = 0; break;
                default: va = 0; vb = 0;
            }
            if (va < vb) return sortDir === 'asc' ? -1 : 1;
            if (va > vb) return sortDir === 'asc' ? 1 : -1;
            return 0;
        });

        // Update player count (both filter info and table header)
        const countEl = document.getElementById('transfersPlayerCount');
        if (countEl) countEl.textContent = searched.length;
        const tableCountEl = document.getElementById('transfersTablePlayerCount');
        if (tableCountEl) tableCountEl.textContent = `${searched.length} Transfers`;

        let totalPurchases = 0, totalSales = 0, profitLoss = 0; // Summen init

    searched.forEach(t => {
            const transferValue = Number(t.value) || 0;
            const notInLigaPlayer = getNotInLigaEntry(t.playerId);
            const currentPlayer = playerDb[t.playerId] || (notInLigaPlayer ? {
                value: notInLigaPlayer.data?.wert || 0,
                lastValue: notInLigaPlayer.data?.lastWert,
                notInLiga: true
            } : {});
            const currentRawValue = Number(currentPlayer.value);
            const currentValue = Number.isFinite(currentRawValue) ? currentRawValue : transferValue;
            let dealHtml = "";
            let diff = 0;
            let tooltip = "";
            const price = Number(t.price) || 0;

            if (filterUser && !t.stornoDate) {
                if (t.buyer === filterUser) { // Kauf
                    diff = currentValue - price;
                    totalPurchases += price;
                    tooltip = `Aktueller Wert minus Kaufpreis: ${formatCurrency(diff)}`;
                } else if (t.seller === filterUser) { // Verkauf
                    diff = price - transferValue;
                    totalSales += price;
                    profitLoss += diff;
                    tooltip = `Verkaufspreis minus Marktwert bei Transfer: ${formatCurrency(diff)}`;
                }
            } else if (!filterUser && !t.stornoDate) {
                diff = transferValue - price;
                tooltip = `Marktwert bei Transfer minus Preis: ${formatCurrency(diff)}`;
            }

            if (t.stornoDate) dealHtml = '<span aria-label="Transfer storniert">—</span>';
            else if (diff > 0) dealHtml = `<span style="color:#27ae60;font-weight:bold;" title="${tooltip}">&#9650;</span>`;
            else if (diff < 0) dealHtml = `<span style="color:#e74c3c;font-weight:bold;" title="${tooltip}">&#9660;</span>`;
            else if (transferValue || filterUser) dealHtml = `<span style="color:#888;font-weight:bold;" title="Keine Änderung">&#9654;</span>`;

            const tr = document.createElement("tr");
            if (t.stornoDate) tr.classList.add("transfer-cancelled");
            const stornoPrefix = t.stornoDate ? `<span class="transfer-storno-x" aria-label="Storno">✕</span> ` : '';
            const stornoBadge = t.stornoDate ? ` <span class="transfer-storno-badge" title="Storniert am ${t.stornoDate}">(Storno)</span>` : '';
            tr.innerHTML = `
                <td data-label="Datum">${t.date}</td>
                <td data-label="Spieler">${stornoPrefix}<a class="news-link news-link--player" href="javascript:void(0)" onclick="window.playerOverlay.openPlayerOverlay(${t.playerId})">${t.playerName}</a>${stornoBadge}</td>
                <td data-label="Verkäufer">${t.seller}</td>
                <td data-label="Käufer">${t.buyer}</td>
                <td data-label="Preis" style="text-align:right">${formatCurrency(price)}</td>
                <td data-label="Marktwert (Transfer)" style="text-align:right">${formatCurrency(transferValue)}</td>
                <td data-label="Aktueller Wert" style="text-align:right"><span class="currency">${formatCurrency(currentValue)}</span>${unicodeTrend(getValueTrend(currentValue, currentPlayer.lastValue))}${currentPlayer.notInLiga ? ' ' + getStatusIndicator('NICHT_IN_LIGA') : ''}</td>
                <td data-label="Deal" style="text-align:center">${dealHtml}</td>
            `;
            tableBody.appendChild(tr);
        });

        const labelTotalPurchases = document.getElementById("labelTotalPurchases");
        const labelTotalSales = document.getElementById("labelTotalSales");
        const labelBalance = document.getElementById("labelBalance");
        const labelProfitLoss = document.getElementById("labelProfitLoss");

        if (filterUser) {
            labelTotalPurchases.textContent = "Gesamtausgaben:";
            labelTotalSales.textContent = "Gesamteinnahmen:";
            labelBalance.textContent = "Transferbilanz:";
            labelProfitLoss.textContent = "Gewinn/Verlust bei Verkäufen:";
            document.getElementById("totalPurchases").textContent = formatCurrency(totalPurchases);
            document.getElementById("totalSales").textContent = formatCurrency(totalSales);
            document.getElementById("balance").textContent = formatCurrency(totalSales - totalPurchases);
            document.getElementById("profitLoss").textContent = formatCurrency(profitLoss) + " " + (profitLoss >= 0 ? "📈" : "📉");
        } else {
            const activeTransfers = transfers.filter(t => !t.stornoDate);
            const totalVolume = activeTransfers.reduce((sum, t) => sum + (Number(t.price) || 0), 0);
            const transferCount = activeTransfers.length;
            labelTotalPurchases.textContent = "Gesamtvolumen:";
            labelTotalSales.textContent = "Anzahl Transfers:";
            labelBalance.textContent = "Aktueller Filter:";
            labelProfitLoss.textContent = "Hinweis:";
            document.getElementById("totalPurchases").textContent = formatCurrency(totalVolume);
            document.getElementById("totalSales").textContent = transferCount;
            document.getElementById("balance").textContent = filterUser ? filterUser : "Alle Benutzer";
            document.getElementById("profitLoss").textContent = "Wähle einen Benutzer für detaillierte Auswertung.";
        }
    }

    // Währungsformat (mit Komma und €)
    function formatCurrency(v) {
        if (v == null || isNaN(Number(v))) return "-";
        return Number(v).toLocaleString("de-DE") + " €";
    }

    document.querySelectorAll('#transfersTable th[data-sort]').forEach(header => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sort-control';
        while (header.firstChild) button.appendChild(header.firstChild);
        header.appendChild(button);
        button.addEventListener('click', () => sortTable(header.dataset.sort));
    });

    // --- Initial-Tabelle mit aktuellem Filterwert
    renderTable(userFilter.value);
    updateSortIndicators();
    window.UI?.showContent?.();

    // --- Filter-Events
    userFilter.addEventListener("change", () => {
        renderTable(userFilter.value);
    });
    // Live-Suche ab erstem Zeichen
    playerSearch.addEventListener("input", () => {
        renderTable(userFilter.value);
    });
    // Filter zurücksetzen
    const resetBtn = document.getElementById('resetFilters');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            userFilter.value = '';
            playerSearch.value = '';
            renderTable('');
        });
    }
});
