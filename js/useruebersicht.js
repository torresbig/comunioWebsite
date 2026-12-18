// ============================================================================
// USERUEBERSICHT — Hauptmodul (Cirrel Design System)
// ============================================================================

let newsData, playersData, p2uData, usersData, clubsData, lineupsData, possibleLineupsData, marktwerteData, matchdayInfoData;
const clubsMap = new Map();
const ownersMap = new Map();
const marketValueSeries = new Map(); // playerId -> [{ts, wert}] sortiert aufsteigend
let recommendationRenderToken = 0;
let currentPlayersById = new Map();
let currentTransferFilter = 'all';
let urlParams = { username: null, userId: null, withMenue: true };

function getUrlParams() {
    const params = new URLSearchParams(window.location.search);
    return {
        username: params.get('username'),
        userId: params.get('userId'),
        withMenue: params.get('withMenue') !== 'false'
    };
}

function findUserByName(users, username) {
    if (!username) return null;
    const name = username.toLowerCase();
    const exact = users.find(u => (
        (u.user.loginName && u.user.loginName.toLowerCase() === name) ||
        (u.user.name && u.user.name.toLowerCase() === name) ||
        (u.user.firstName && u.user.firstName.toLowerCase() === name) ||
        (u.user.lastName && u.user.lastName.toLowerCase() === name)
    ));
    if (exact) return exact;
    const normalized = name.replace(/[._-]/g, '');
    if (!normalized) return null;
    const matches = users.filter(u => u.user.loginName && u.user.loginName.toLowerCase().replace(/[._-]/g, '') === normalized);
    return matches.length === 1 ? matches[0] : null;
}

function processUrlParams(params) {
    const hamburgerMenu = document.querySelector('.hamburger-menu');
    if (hamburgerMenu) hamburgerMenu.style.display = params.withMenue ? '' : 'none';
    urlParams = params;
}

async function loadData() {
    try {
        [clubsData, playersData, usersData, p2uData, newsData, lineupsData, possibleLineupsData, marktwerteData, matchdayInfoData] = await Promise.all([
            fetchJSON(DATA_URLS.clubs),
            fetchJSON(DATA_URLS.players),
            fetchJSON(DATA_URLS.users),
            fetchJSON(DATA_URLS.playerToUser),
            fetchJSON(DATA_URLS.news),
            fetchJSON(DATA_URLS.lineups),
            loadPossibleLineups(),
            loadMarktwerte(),
            fetchJSON(DATA_URLS.matchdayInfo),
            loadNotInLigaMap(),
            loadInjuriesMap()
        ]);
        addDebug('InjuriesMap geladen: ' + (window.injuriesMap?.size || 0) + ' Einträge');
        addDebug('NotInLigaMap geladen: ' + (window.notInLigaMap?.size || 0) + ' Spieler');

        clubsData.forEach(club => {
            if (club?.id && club?.name) {
                clubsMap.set(club.id, club.name);
            }
        });

        usersData.forEach(user => {
            ownersMap.set(user.user.id, user.user.firstName || 'Computer');
        });

        const params = getUrlParams();
        processUrlParams(params);

        initUserDropdown();
        initTabs();
        initTransferFilterChips();
        initTableFilters();
        window.UI?.showContent?.();
    } catch (error) {
        console.error('Fehler beim Laden:', error);
        addDebug('Fehler beim Laden: ' + (error && error.message ? error.message : JSON.stringify(error)));
        if (typeof showError === 'function') {
            showError(error.message || 'Unbekannter Fehler beim Laden');
        }
        if (typeof hideLoading === 'function') {
            hideLoading();
        }
    }
}

async function loadPossibleLineups() {
    try {
        return await fetchJSON(DATA_URLS.possibleLineups);
    } catch (error) {
        addDebug('Voraussichtliche Aufstellungen für Empfehlungen nicht verfügbar: ' + (error?.message || error));
        return null;
    }
}

/**
 * Parst Datumsangaben aus den Datenquellen ("31.10.2026", "2026-10-31", ISO).
 * @param {*} value
 * @returns {number|null} Timestamp (ms) oder null
 */
function parseGermanDate(value) {
    if (value === null || value === undefined || value === '') return null;
    const raw = String(value).trim();
    let match = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (match) return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])).getTime();
    match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
    const ts = new Date(raw).getTime();
    return Number.isNaN(ts) ? null : ts;
}

function toNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(String(value).replace(',', '.'));
    return Number.isFinite(num) ? num : null;
}

/**
 * Lädt MarktwerteJson.txt und baut eine Map playerId -> Zeitreihe [{ts, wert}].
 * Wird für Marktwerte in der Übersicht, bei Transfers (Wert zum Transfertag)
 * und in den Empfehlungen (Wertentwicklung) verwendet.
 */
async function loadMarktwerte() {
    try {
        const data = await fetchJSON(DATA_URLS.marktwerte);
        const list = Array.isArray(data) ? data : [];
        list.forEach(entry => {
            if (!entry || entry.id === undefined || entry.id === null) return;
            const normal = Array.isArray(entry.data?.normal) ? entry.data.normal : [];
            const series = normal
                .map(item => ({ ts: parseGermanDate(item?.date), wert: toNumber(item?.wert) }))
                .filter(item => item.ts !== null && item.wert !== null)
                .sort((a, b) => a.ts - b.ts);
            if (series.length) marketValueSeries.set(String(entry.id), series);
        });
        addDebug('Marktwerte geladen: ' + marketValueSeries.size + ' Spieler');
        return list;
    } catch (error) {
        addDebug('Marktwerte nicht verfügbar: ' + (error?.message || error));
        return null;
    }
}

/** Aktueller Marktwert eines Spielers (playerDB.data.wert, Fallback letzte Zeitreihe). */
function getPlayerMarketValue(player) {
    const wert = toNumber(player?.data?.wert);
    if (wert !== null) return wert;
    const series = marketValueSeries.get(String(player?.id));
    return series && series.length ? series[series.length - 1].wert : null;
}

/**
 * Marktwert eines Spielers zu einem bestimmten Datum (letzter Eintrag <= Datum).
 * @param {string|number} playerId
 * @param {*} dateStr Datum aus den News ("31.10.2026")
 * @param {number|null} [fallback] Fallback-Wert (z.B. playerValue aus der News)
 */
function getMarketValueAtDate(playerId, dateStr, fallback = null) {
    const series = marketValueSeries.get(String(playerId));
    const ts = parseGermanDate(dateStr);
    if (!series || !series.length) return fallback;
    if (ts === null) return series[series.length - 1].wert;
    let value = null;
    for (const item of series) {
        if (item.ts <= ts) value = item.wert;
        else break;
    }
    return value !== null ? value : series[0].wert;
}

/**
 * Marktwert-Entwicklung eines Spielers über die letzten N Tage (in Prozent).
 * @returns {{diff: number, pct: number, from: number, to: number}|null}
 */
function getMarketValueChange(playerId, days = 14) {
    const series = marketValueSeries.get(String(playerId));
    if (!series || series.length < 2) return null;
    const to = series[series.length - 1];
    const threshold = to.ts - days * 24 * 60 * 60 * 1000;
    let from = series[0];
    for (const item of series) {
        if (item.ts <= threshold) from = item;
        else break;
    }
    if (from === to || from.wert <= 0) return null;
    const diff = to.wert - from.wert;
    return { diff, pct: (diff / from.wert) * 100, from: from.wert, to: to.wert };
}

async function fetchJSON(url) {
    addDebug('Lade Datei: ' + url);
    const cacheBusterUrl = url + '?t=' + new Date().getTime();
    try {
        const response = await fetch(cacheBusterUrl);
        if (!response.ok) {
            addDebug('Fehler beim Laden: HTTP ' + response.status);
            throw new Error('HTTP ' + response.status + ' für ' + url);
        }
        const text = await response.text();
        if (!text.trim()) {
            addDebug('Warnung: Datei ist leer!');
            throw new Error('Leere Datei: ' + url);
        }
        addDebug('Datei geladen, versuche JSON zu parsen...');
        const data = JSON.parse(text);
        addDebug('Erfolgreich geparst: ' + (data.length || Object.keys(data).length) + ' Einträge');
        return data;
    } catch (error) {
        addDebug('Fehler beim Laden/JSON-Parsen: ' + error.message);
        throw error;
    }
}

function initUserDropdown() {
    const btn = document.getElementById('userSelectBtn');
    const btnText = document.getElementById('userSelectBtnText');
    const ul = document.getElementById('userDropdown');
    const dropdown = btn.closest('.dropdown');

    const realUsers = usersData.filter(u => u.user.firstName !== 'Computer');
    ul.innerHTML = '';

    realUsers.forEach(u => {
        const li = document.createElement('li');
        li.setAttribute('role', 'option');
        li.textContent = u.user.firstName + (u.user.lastName ? ' ' + u.user.lastName : '');
        li.onclick = () => {
            if (btnText) btnText.textContent = li.textContent;
            document.getElementById('urlNotice')?.classList.add('hidden');
            ul.classList.remove('show');
            dropdown.classList.remove('show');
            btn.setAttribute('aria-expanded', 'false');
            loadPlayersForUser(u.user.id);
        };
        ul.appendChild(li);
    });

    btn.onclick = function (e) {
        const isOpen = ul.classList.toggle('show');
        dropdown.classList.toggle('show', isOpen);
        btn.setAttribute('aria-expanded', String(isOpen));
        e.stopPropagation();
    };

    document.addEventListener('click', function (e) {
        if (!e.target.closest('.dropdown')) {
            ul.classList.remove('show');
            dropdown.classList.remove('show');
            btn.setAttribute('aria-expanded', 'false');
        }
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && ul.classList.contains('show')) {
            ul.classList.remove('show');
            dropdown.classList.remove('show');
            btn.setAttribute('aria-expanded', 'false');
            btn.focus();
        }
    });

    const defaultUsername = window.hasFinanceAccess() ? window.ACCESS_KEY : null;
    if (urlParams && (urlParams.userId || urlParams.username || defaultUsername)) {
        const userFromUrl = urlParams.userId
            ? usersData.find(user => String(user.user?.id) === urlParams.userId)
            : findUserByName(usersData, urlParams.username || defaultUsername);
        const noticeEl = document.getElementById('urlNotice');
        if (userFromUrl) {
            const displayName = userFromUrl.user.firstName + (userFromUrl.user.lastName ? ' ' + userFromUrl.user.lastName : '');
            if (btnText) btnText.textContent = displayName;
            addDebug('Username aus URL verwendet: ' + displayName);
            loadPlayersForUser(userFromUrl.user.id);
            return;
        } else {
            const msg = 'User nicht gefunden: ' + (urlParams.userId || urlParams.username || defaultUsername) + ' — bitte User auswählen.';
            addDebug(msg);
            if (noticeEl) {
                noticeEl.textContent = msg;
                noticeEl.classList.remove('hidden');
            }
            if (!urlParams.userId && !urlParams.username) return;
        }
    }

    const firstUser = realUsers[0];
    if (firstUser) {
        if (btnText) btnText.textContent = firstUser.user.firstName + (firstUser.user.lastName ? ' ' + firstUser.user.lastName : '');
        loadPlayersForUser(firstUser.user.id);
    }
}

function renderUserHeader(user, transfersCount) {
    if (!user) return;
    try { renderUserInfo(user.user.id, transfersCount !== null && transfersCount !== undefined ? transfersCount : 0); } catch (err) { addDebug && addDebug('renderUserInfo error: ' + err.message); }
}


function initTabs() {
    const tabsContainer = document.querySelector('.tabs');
    if (!tabsContainer) return;
    const buttons = tabsContainer.querySelectorAll('.tab-button');
    const panels = document.querySelectorAll('.tab-panel');
    
    const setTab = (targetButton) => {
        const tabId = targetButton.getAttribute('data-tab');
        buttons.forEach(btn => {
            btn.classList.remove('active');
            btn.setAttribute('aria-selected', 'false');
            btn.tabIndex = -1;
        });
        targetButton.classList.add('active');
        targetButton.setAttribute('aria-selected', 'true');
        targetButton.tabIndex = 0;
        panels.forEach(panel => {
            panel.classList.remove('active');
            panel.hidden = true;
        });
        const targetPanel = document.getElementById('tab' + tabId.charAt(0).toUpperCase() + tabId.slice(1));
        if (targetPanel) {
            targetPanel.classList.add('active');
            targetPanel.hidden = false;
            addDebug('Tab gewechselt zu: ' + tabId, 'info');
        }
    };
    
    let defaultBtn = tabsContainer.querySelector('.tab-button.active');
    if (!defaultBtn) {
        defaultBtn = buttons[0];
        if (defaultBtn) defaultBtn.classList.add('active');
    }
    if (defaultBtn) setTab(defaultBtn);
    buttons.forEach(button => {
        button.addEventListener('click', () => setTab(button));
    });
    tabsContainer.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const index = [...buttons].indexOf(document.activeElement);
        if (index < 0) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
            : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
        setTab(buttons[next]);
        buttons[next].focus();
    });
    addDebug('Tabs initialisiert', 'success');
}

function initTransferFilterChips() {
    const chips = document.querySelectorAll('.transfer-filter-chips .chip');
    if (!chips.length) return;
    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            currentTransferFilter = chip.dataset.filter;
            renderTransfers(currentTransferUserId, currentTransferList);
        });
    });
}

function filterTransferTable(filter) {
    // Aktiviert einen Transfer-Filter und rendert die Tabelle neu
    currentTransferFilter = filter;
    if (currentTransferUserId !== null) renderTransfers(currentTransferUserId, currentTransferList);
}

function initTableFilters() {
    const positionFilter = document.getElementById('positionFilter');
    const statusFilter = document.getElementById('statusFilter');
    if (positionFilter) positionFilter.addEventListener('change', applyTableFilters);
    if (statusFilter) statusFilter.addEventListener('change', applyTableFilters);
    const table = document.getElementById('playerTable');
    const headers = table.querySelectorAll('th[data-sort]');
    headers.forEach(header => {
        header.setAttribute('aria-sort', 'none');
        header.querySelector('button').addEventListener('click', () => {
            const ascending = header.getAttribute('aria-sort') !== 'ascending';
            headers.forEach(item => {
                item.setAttribute('aria-sort', item === header ? (ascending ? 'ascending' : 'descending') : 'none');
                item.classList.toggle('sorted-asc', item === header && ascending);
                item.classList.toggle('sorted-desc', item === header && !ascending);
            });
            const column = [...header.parentElement.children].indexOf(header);
            const numeric = ['points', 'value'].includes(header.dataset.sort);
            const tbody = table.tBodies[0];
            [...tbody.rows].sort((a, b) => {
                const first = a.cells[column].dataset.sort || '';
                const second = b.cells[column].dataset.sort || '';
                const result = numeric ? Number(first) - Number(second) : first.localeCompare(second, 'de', { sensitivity: 'base' });
                return ascending ? result : -result;
            }).forEach(row => tbody.appendChild(row));
        });
    });
}

function applyTableFilters() {
    const positionFilter = document.getElementById('positionFilter')?.value || '';
    const statusFilter = document.getElementById('statusFilter')?.value || '';
    const tbody = document.querySelector('#playerTable tbody');
    if (!tbody) return;
    const rows = tbody.querySelectorAll('tr');
    rows.forEach(row => {
        const playerId = row.dataset.playerId;
        const player = currentPlayersById.get(playerId);
        if (!player) return;
        const position = player.data?.position || '';
        const status = getPlayerStatusDisplay(player);
        const positionMatch = !positionFilter || position === positionFilter;
        const statusMatch = !statusFilter || status === statusFilter;
        row.style.display = (positionMatch && statusMatch) ? '' : 'none';
    });
}

function getPlayerStatusDisplay(player) {
    if (player.unknown) return 'UNBEKANNT';
    if (player.notInLiga) return 'NICHT_IN_LIGA';
    const statusEntry = getPlayerStatusEntry ? getPlayerStatusEntry(player.id, { unknown: player.unknown === true }) : null;
    return statusEntry?.status || 'AKTIV';
}

function buildPlayerIndex() {
    const index = new Map();
    (playersData?.playerDB || []).forEach(player => {
        if (!player || player.id === undefined || player.id === null) return;
        index.set(String(player.id), player);
    });
    return index;
}

function findPlayerById(playerId) {
    if (playerId === null || playerId === undefined || playerId === '') return null;
    const id = String(playerId);
    const fromDb = (playersData?.playerDB || []).find(p => String(p.id) === id);
    return fromDb || getNotInLigaEntry(id) || null;
}

function findPlayerNameInNews(playerId) {
    const id = String(playerId);
    const days = newsData?.newsDB || [];
    for (const day of days) {
        for (const item of (day.news || [])) {
            if (String(item.playerId) !== id) continue;
            if (item.art === 'TRANSFER') {
                try {
                    const transfer = JSON.parse(item.text);
                    if (transfer?.playerName) return transfer.playerName;
                } catch (err) { }
            }
            const parsed = (typeof parseSpielerstatusNewsText === 'function')
                ? parseSpielerstatusNewsText(item.text)
                : null;
            if (parsed?.playerName) return parsed.playerName;
        }
    }
    return '';
}

function buildUnknownPlayer(playerId) {
    const name = findPlayerNameInNews(playerId);
    return {
        id: String(playerId),
        name: name || ('Spieler ' + playerId),
        data: {},
        unknown: true
    };
}

function getPlayersForUser(userId) {
    const map = Object.assign({}, ...p2uData);
    const index = buildPlayerIndex();
    const players = [];
    let notInLigaCount = 0;
    let unknownCount = 0;
    Object.keys(map).forEach(playerId => {
        if (String(map[playerId]) !== String(userId)) return;
        let player = index.get(String(playerId)) || getNotInLigaEntry(playerId);
        if (player) {
            if (player.notInLiga) notInLigaCount++;
        } else {
            player = buildUnknownPlayer(playerId);
            unknownCount++;
        }
        players.push(player);
    });
    addDebug('Players for user ' + userId + ': ' + players.length + ' (' + notInLigaCount + ' nicht in Liga, ' + unknownCount + ' unbekannt)');
    return players;
}

function loadPlayersForUser(userId) {
    addDebug('=== loadPlayersForUser START ===');
    const user = usersData.find(u => u.user.id === userId);
    const transfers = collectUserTransfers(userId);
    if (user) renderUserHeader(user, transfers.length);
    let list = getPlayersForUser(userId);
    addDebug('Found ' + list.length + ' players for user ' + userId);

    list.forEach(p => {
        const hint = p.notInLiga ? ' (nicht in Liga)' : (p.unknown ? ' (unbekannt)' : '');
        addDebug('Player ' + p.name + ': Position = ' + (p.data?.position || '') + hint);
    });

    const getPositionSortValue = (position) => {
        const positionOrder = { 'TORHÜTER': 0, 'ABWEHR': 1, 'MITTELFELD': 2, 'STURM': 3 };
        const value = positionOrder[position];
        if (value === undefined) {
            addDebug('WARNING: Unknown position: ' + position);
            return 999;
        }
        return value;
    };

    const sortedList = [...list].sort((a, b) => {
        const posA = getPositionSortValue(a.data?.position || '');
        const posB = getPositionSortValue(b.data?.position || '');
        if (posA !== posB) return posA - posB;
        return a.name.localeCompare(b.name, 'de', { sensitivity: 'base' });
    });

    addDebug('=== Sorted Players ===');
    sortedList.forEach(p => {
        addDebug((p.data?.position || '') + ': ' + p.name);
    });

    const ownerName = [user?.user.firstName, user?.user.lastName].filter(Boolean).join(' ');
    renderTable(sortedList, ownerName);

    renderTransfers(userId, transfers);
    renderLineups(userId);
    renderRecommendations(userId);
    addDebug('=== loadPlayersForUser END ===');
}

function renderTable(players, ownerName) {
    currentPlayersById.clear();
    players.forEach(p => currentPlayersById.set(String(p.id), p));
    const tbody = document.querySelector('#playerTable tbody');
    if (!tbody) return;
    document.querySelectorAll('#playerTable th[data-sort]').forEach(header => {
        header.setAttribute('aria-sort', 'none');
        header.classList.remove('sorted-asc', 'sorted-desc');
    });

    tbody.innerHTML = players.map(player => {
        const clubId = player.data?.verein;
        const clubName = player.notInLiga ? 'Nicht in Liga' : (clubsMap.get(clubId) || 'Verein unbekannt');
        const clubLogo = '<img src="' + DATA_URLS.logos + getLogoFileName(clubId) + '" class="club-logo" alt="' + escapeHtml(clubName) + '" title="' + escapeHtml(clubName) + '">';
        const position = player.data?.position || '';
        const posName = player.data?.spielerDaten?.hauptposition || position;
        const positionLogo = position ? '<img src="' + DATA_URLS.logos + getLogoPositionFilename(normalizeLineupPosition(position)) + '" class="pos-logo" alt="' + escapeHtml(posName) + '" title="' + escapeHtml(posName) + '">' : '—';
        
        const statusEntry = getPlayerStatusEntry ? getPlayerStatusEntry(player.id, { unknown: player.unknown === true }) : null;
        const status = (statusEntry && statusEntry.status) ? statusEntry.status : 'AKTIV';
        const statusDotClass = getStatusDotColorClass(status);
        const statusTooltip = statusEntry?.notInLiga ? buildNotInLigaTooltip(statusEntry) : buildInjuryStatusTooltip(statusEntry, status);
        const statusHtml = `<span class="status-dot ${statusDotClass}" role="img" aria-label="${escapeHtml(statusTooltip)}" title="${escapeHtml(statusTooltip)}"></span>`;

        const marketValue = getPlayerMarketValue(player);
        const mvTrend = unicodeTrend(getPlayerValueTrend(player));
        const mvHtml = marketValue !== null ? formatValue(marketValue) + ' ' + mvTrend : '—';
        const points = toNumber(player.data?.punkte) ?? 0;
        return '<tr data-player-id="' + player.id + '" style="cursor: pointer;">'
            + '<td class="text-center" data-sort="' + escapeHtml(status) + '">' + statusHtml + '</td>'
            + '<td data-sort="' + escapeHtml(player.name) + '">'
            + '<div class="flex items-center gap-2">'
            + clubLogo
            + '<a href="javascript:void(0)" class="player-name-link fw-bold" data-player-id="' + player.id + '">' + escapeHtml(player.name) + '</a>'
            + '</div>'
            + '</td>'
            + '<td class="text-center" data-sort="' + escapeHtml(position) + '">' + positionLogo + '</td>'
            + '<td class="text-center" data-sort="' + points + '">' + points + '</td>'
            + '<td class="sparkline-cell" data-player-id="' + escapeHtml(player.id) + '"></td>'
            + '<td class="text-right" data-sort="' + (marketValue ?? 0) + '">' + mvHtml + '</td>'
            + '<td class="text-center" data-sort="' + escapeHtml(ownerName) + '">' + escapeHtml(ownerName) + '</td>'
            + '</tr>';
    }).join('');
    renderTableSparklines(players, document.getElementById('playerTable'));
    applyTableFilters();

    // Listener wieder anhängen...
    tbody.querySelectorAll('.player-name-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const playerId = link.dataset.playerId;
            const player = currentPlayersById.get(playerId);
            if (player) {
                window.openPlayerDetails(playerId);
            }
        });
    });

    tbody.querySelectorAll('tr[data-player-id]').forEach(row => {
        row.addEventListener('click', () => {
            const playerId = row.dataset.playerId;
            const player = currentPlayersById.get(playerId);
            if (player) {
                window.openPlayerDetails(playerId);
            }
        });
    });
}

function getStatusDotColorClass(status) {
    const s = String(status || '').toUpperCase().trim();
    if (!s || s === 'UNBEKANNT') return 'status-dot--unbekannt';
    if (s === 'AKTIV') return 'status-dot--aktiv';
    if (s === 'AUFBAUTRAINING' || s === 'AUFBAU' || s === 'REHA') return 'status-dot--aufbau';
    return 'status-dot--verletzt';
}


/**
 * Sammelt alle Transfers eines Users aus den News.
 */
function collectUserTransfers(userId) {
    const uid = String(userId);
    const map = Object.assign({}, ...p2uData);
    const userPlayerIds = new Set(Object.keys(map).filter(pid => String(map[pid]) === uid));
    const transfers = [];
    const stornoByOrigId = new Map();

    (newsData?.newsDB || []).forEach(day => {
        (day.news || []).forEach(item => {
            if (item.art !== 'TRANSFER' && item.art !== 'TRANSFER_STORNO') return;
            let transfer = null;
            try { transfer = JSON.parse(item.text); } catch (err) { transfer = null; }
            if (!transfer || typeof transfer !== 'object') return;
            const date = day.date || item.date || '';
            if (item.art === 'TRANSFER_STORNO') {
                const origId = transfer.origTransferId ?? transfer.origId ?? transfer.transferId;
                if (origId) stornoByOrigId.set(String(origId), date);
                return;
            }
            const buyerId = String(transfer.buyerId || '');
            const sellerId = String(transfer.sellerId || '');
            const playerId = String(transfer.playerId || item.playerId || '');
            const isBuy = buyerId === uid;
            const isSell = sellerId === uid;
            if (!isBuy && !isSell && !userPlayerIds.has(playerId)) return;
            const player = findPlayerById(playerId);
            transfers.push({
                id: String(item.id ?? ''),
                date,
                playerId,
                playerName: player?.name || transfer.playerName || 'Unbekannt',
                type: isBuy ? 'KAUF' : (isSell ? 'VERKAUF' : 'UNBEKANNT'),
                price: toNumber(transfer.price) ?? 0,
                partnerName: isBuy ? (transfer.seller || 'Unbekannt') : (transfer.buyer || 'Unbekannt'),
                partnerId: isBuy ? sellerId : buyerId,
                marketValue: getMarketValueAtDate(playerId, date, toNumber(transfer.playerValue))
            });
        });
    });

    transfers.forEach(t => { t.stornoDate = stornoByOrigId.get(t.id) || null; });
    transfers.sort((a, b) => (parseGermanDate(b.date) ?? 0) - (parseGermanDate(a.date) ?? 0));
    return transfers;
}

let currentTransferList = [];
let currentTransferUserId = null;

function transferMatchesFilter(t, filter) {
    switch (filter) {
        case 'buy': return t.type === 'KAUF';
        case 'sell': return t.type === 'VERKAUF';
        case 'storno': return Boolean(t.stornoDate);
        default: return true;
    }
}

function renderTransfers(userId, transfers) {
    const tbody = document.querySelector('#transferTable tbody');
    const countEl = document.getElementById('transfersCount');
    if (!tbody) return;
    const list = Array.isArray(transfers) ? transfers : collectUserTransfers(userId);
    currentTransferList = list;
    currentTransferUserId = userId;

    const stornoCount = list.filter(t => t.stornoDate).length;
    const stornoChip = document.querySelector('.transfer-filter-chips .chip[data-filter="storno"]');
    if (stornoChip) {
        stornoChip.hidden = stornoCount === 0;
        if (stornoCount === 0 && currentTransferFilter === 'storno') currentTransferFilter = 'all';
    }
    document.querySelectorAll('.transfer-filter-chips .chip').forEach(chip => {
        chip.classList.toggle('active', chip.dataset.filter === currentTransferFilter);
    });

    const visible = list.filter(t => transferMatchesFilter(t, currentTransferFilter));
    if (countEl) countEl.textContent = visible.length + (visible.length === 1 ? ' Transfer' : ' Transfers') + ' von ' + list.length;

    tbody.innerHTML = visible.map(t => {
        const priceClass = t.type === 'KAUF' ? 'negative' : (t.type === 'VERKAUF' ? 'positive' : '');
        const pricePrefix = t.type === 'KAUF' ? '-' : (t.type === 'VERKAUF' ? '+' : '');
        const partnerLabel = responsiveUsernameHtml(t.partnerName);
        const partnerLink = t.partnerId && t.partnerId !== '0' && t.partnerId !== '1' ? '<a href="useruebersicht.html?username=' + encodeURIComponent(t.partnerName) + '" class="user-name">' + partnerLabel + '</a>' : partnerLabel;
        const badge = t.type === 'KAUF' ? 'badge--bad' : (t.type === 'VERKAUF' ? 'badge--good' : 'badge--warn');
        const rowClass = t.stornoDate ? ' class="transfer-row--storno"' : '';
        const stornoBadge = t.stornoDate ? ' <span class="badge badge--bad" title="Storniert am ' + escapeHtml(formatDate(t.stornoDate)) + '">STORNO</span>' : '';
        return '<tr data-transfer-type="' + t.type + '"' + rowClass + '><td data-label="Datum">' + escapeHtml(formatDate(t.date)) + '</td><td data-label="Spieler"><a href="javascript:void(0)" class="player-name-link" data-player-id="' + t.playerId + '">' + escapeHtml(t.playerName) + '</a></td><td data-label="Typ"><span class="badge ' + badge + '">' + escapeHtml(t.type) + '</span>' + stornoBadge + '</td><td data-label="Preis" class="text-right ' + priceClass + '">' + pricePrefix + formatValue(t.price) + '</td><td data-label="Partner">' + partnerLink + '</td><td data-label="Marktwert" class="text-right">' + (t.marketValue ? formatValue(t.marketValue) : '—') + '</td></tr>';
    }).join('');
    tbody.querySelectorAll('.player-name-link').forEach(link => {
        link.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const playerId = link.dataset.playerId; if (window.playerOverlay) window.playerOverlay.openPlayerOverlay(playerId); });
    });
}
const UNAVAILABLE_RECOMMENDATION_STATUSES = new Set(['VERLETZT', 'REHA', 'AUFBAUTRAINING', 'NICHT_IN_LIGA', 'NICHT_IM_KADER', 'ROTE_KARTE', 'GELBROTE_KARTE', 'FUENFTE_GELBE_KARTE', 'GESPERRT']);

/**
 * Rendert eine Spielerzeile mit kompakten Spieldetails für Desktop.
 * Auf Mobilgeräten bleiben die bisherigen aufklappbaren Detailzeilen erhalten.
 * @param {Object} p Aufbereiteter Spieler inklusive Spieltagsdaten
 * @param {number|string} matchday Spieltag für die eindeutige Detail-ID
 * @returns {string} HTML für Haupt- und Detailzeile
 */
/** Desktop-Zeile mit festen Spalten analog zur Spielerdatenbank. */
function renderLineupDesktopPlayerRow(player) {
    const entry = player.pointEntry;
    const posCode = normalizeLineupPosition(player.position);
    const posLogo = DATA_URLS.logos + getLogoPositionFilename(posCode);
    const clubLogo = player.clubId ? '<img src="' + DATA_URLS.logos + getLogoFileName(player.clubId) + '" class="club-logo" alt="">' : '';
    const statusEntry = typeof getPlayerStatusEntry === 'function' ? getPlayerStatusEntry(player.id, { unknown: player.unknown === true }) : null;
    const status = String(statusEntry?.status || 'AKTIV').toUpperCase();
    const statusClass = status === 'AKTIV' ? 'status-dot--aktiv' : status === 'AUFBAUTRAINING' ? 'status-dot--aufbau' : status === 'UNBEKANNT' ? 'status-dot--unbekannt' : 'status-dot--verletzt';
    const statusTitle = typeof getStatusDisplayName === 'function' ? getStatusDisplayName(status) : status;
    const rating = entry ? formatLineupRating(entry.rating) : '—';
    const minutes = entry ? getLineupEinsatzzeit(entry) : null;
    const points = player.pointsValue !== null ? player.pointsValue : '—';
    const pointsClass = player.pointsValue !== null ? (player.pointsValue > 0 ? 'positive' : (player.pointsValue < 0 ? 'negative' : '')) : '';
    const roleLabel = player.substitute ? 'Ersatzbank' : 'Startelf';
    return '<tr class="lineup-player-row lineup-desktop-player-row"><td class="lineup-status-col" title="' + escapeHtml(statusTitle) + '"><span class="status-dot ' + statusClass + '"></span></td><td class="lineup-player-col"><div class="lineup-player-cell">' + clubLogo + '<a href="javascript:void(0)" class="player-name-link" data-player-id="' + player.id + '">' + escapeHtml(player.name) + '</a></div></td><td class="pos-col"><img src="' + posLogo + '" class="pos-logo" alt="' + escapeHtml(posCode) + '" title="' + escapeHtml(posCode) + '"></td><td class="lineup-desktop-details-cell"><div class="lineup-desktop-details"><span class="lineup-role-badge">' + roleLabel + '</span>' + buildLineupDesktopDetailsHtml(player) + '</div></td><td class="text-right note-col">' + rating + '</td><td class="text-right min-col">' + (minutes !== null && minutes > 0 ? minutes + ' Min.' : '—') + '</td><td class="text-right points-col fw-bold ' + pointsClass + '">' + points + '</td></tr>';
}

/** Einheitliches Zusatzdaten-Raster; Note, Spielzeit und Punkte stehen in eigenen Spalten. */
function buildLineupDesktopDetailsHtml(player) {
    const groups = buildLineupDetailGroups(player) || [];
    const excluded = new Set(['Punkte (Comunio)', 'Note', 'Einsatzzeit', 'Marktwert']);
    const items = groups.flatMap(group => group.items || []).filter(item => !excluded.has(item.label));
    if (!items.length) return '<span class="lineup-desktop-no-details">—</span>';
    return items.map(item => '<span class="lineup-desktop-detail-item"><span>' + escapeHtml(item.label) + '</span><b class="' + (item.tone === 'positive' ? 'tone-positive' : (item.tone === 'negative' ? 'tone-negative' : '')) + '">' + escapeHtml(item.value) + '</b></span>').join('');
}

function renderLineupMobilePlayerRow(p, matchday) {
    const entry = p.pointEntry;
    const posCode = normalizeLineupPosition(p.position);
    const posLogoFile = getLogoPositionFilename(posCode);
    const clubId = p.clubId;
    const clubLogo = clubId ? '<img src="' + DATA_URLS.logos + getLogoFileName(clubId) + '" class="club-logo" alt="">' : '';
    const statusText = getLineupStatusText(p, entry);
    const rating = entry ? formatLineupRating(entry.rating) : '—';
    const minutes = entry ? getLineupEinsatzzeit(entry) : null;
    const minText = minutes !== null && minutes > 0 ? minutes + ' Min.' : '—';
    const points = p.pointsValue !== null ? p.pointsValue : '—';
    const pointsClass = p.pointsValue !== null ? (p.pointsValue > 0 ? 'positive' : (p.pointsValue < 0 ? 'negative' : '')) : '';
    const detailId = 'lineup-detail-' + matchday + '-' + p.id;
    const desktopDetails = buildLineupDesktopDetailsHtml(p);

    return '<tr class="lineup-player-row" onclick="toggleLineupDetail(\'' + detailId + '\')"><td class="pos-col"><img src="' + DATA_URLS.logos + posLogoFile + '" class="pos-logo" alt="' + posCode + '" title="' + posCode + '"></td><td><div class="lineup-player-cell">' + clubLogo + '<div style="min-width:0;"><div class="lineup-player-name"><a href="javascript:void(0)" class="player-name-link" data-player-id="' + p.id + '">' + escapeHtml(p.name) + '</a></div><div class="lineup-player-sub">' + escapeHtml(statusText) + '</div></div></div></td><td class="lineup-desktop-details-cell">' + desktopDetails + '</td><td class="text-right note-col">' + rating + '</td><td class="text-right min-col">' + minText + '</td><td class="text-right points-col fw-bold ' + pointsClass + '">' + points + '</td></tr><tr class="lineup-detail-row" id="' + detailId + '" style="display:none;"><td colspan="6"><div class="lineup-detail-panel">' + buildLineupDetailPanelsHtml(p) + '</div></td></tr>';
}

/**
 * Gibt alle tatsächlich vorhandenen Detailwerte als kompakte Desktop-Angaben aus.
 * Die bestehenden Detailgruppen bleiben die zentrale Datenquelle.
 * @param {Object} player Aufbereiteter Spieler
 * @returns {string} Kompakte HTML-Darstellung oder Hinweis bei fehlenden Details
 */
function buildLineupDetailPanelsHtml(player) {
    const groups = buildLineupDetailGroups(player);
    if (!groups || !groups.length) return '<div class="lineup-detail-group"><div class="lineup-detail-group-title">Details</div><div class="lineup-detail-items"><span class="muted">Keine weiteren Spieldetails vorhanden.</span></div></div>';
    return groups.map(g => '<div class="lineup-detail-group"><div class="lineup-detail-group-title">' + escapeHtml(g.title) + '</div><div class="lineup-detail-items">' + g.items.map(i => '<div class="lineup-detail-item"><span>' + escapeHtml(i.label) + ':</span> <b class="' + (i.tone === 'positive' ? 'tone-positive' : (i.tone === 'negative' ? 'tone-negative' : '')) + '">' + escapeHtml(i.value) + '</b></div>').join('') + '</div></div>').join('');
}

function toggleLineupDetail(detailId) {
    const row = document.getElementById(detailId);
    if (row) row.style.display = row.style.display === 'none' ? '' : 'none';
}
window.toggleLineupDetail = toggleLineupDetail;

/**
 * Wertet positive Punkte von gespeicherten Ersatzbank-Spielern je Spieltag aus.
 * Die Auswertung nutzt ausschließlich Spieler, die in der historischen Aufstellung
 * als Ersatzspieler gespeichert sind; nicht gespeicherte Kader-Spieler sind nicht
 * zuverlässig rückwirkend rekonstruierbar.
 * @param {string|number} userId Comunio-User-ID
 * @param {Object} pointsDb Historische Spielerdaten
 */
/**
 * Rekonstruiert den Kader zum ersten Anpfiff eines Spieltags.
 *
 * Ausgangspunkt ist die aktuelle PlayerToUserMap. Transfers nach dem Anpfiff
 * werden rückwärts aufgelöst, damit ein Verkauf am Samstag den Kader vom
 * Freitagabend nicht nachträglich verändert. Da News-Transfers nur ein Datum
 * ohne Uhrzeit enthalten, werden Transfers am Anpfiff-Kalendertag als
 * mehrdeutig ausgeschlossen.
 *
 * Die gespeicherte UserLineups-Aufstellung enthält die Startelf (normalerweise
 * 11 Spieler). Alle weiteren Spieler des rekonstruierten Kaders gelten als
 * nicht aufgestellt. Explizit als Ersatz markierte Spieler bleiben ebenfalls
 * Bankspieler.
 *
 * @param {string|number} userId Comunio-User-ID
 * @param {Object} pointsDb Historische Spielerdaten
 * @returns {void}
 */
/**
 * Berechnet liegen gelassene Punkte aus dem vollständigen Kader zum Spieltagsbeginn.
 *
 * UserLineups.json enthält nur die Startelf. Der übrige Kader wird deshalb aus
 * der aktuellen PlayerToUserMap und den späteren Transfers rückwärts rekonstruiert.
 * Käufe am Kickoff-Kalendertag bleiben ohne Uhrzeit unsicher und werden separat
 * mit einem Stern markiert. Verkäufe am Kickoff-Tag gelten bei Nicht-Startern
 * als vor Spieltagsbeginn erfolgt.
 *
 * @param {string|number} userId Comunio-User-ID
 * @param {Object} pointsDb Historische Spielerdaten
 */
function renderMissedPointsStats(userId, pointsDb) {
    const container = document.getElementById('missedPointsStats');
    if (!container) return;

    const uid = String(userId);
    const byPlayer = new Map();
    const byMatchday = new Map();
    const uncertainByMatchday = new Map();
    const incompleteMatchdays = [];

    // Aktueller Besitzer jedes Spielers als Ausgangspunkt der Rückwärtsrekonstruktion.
    const currentOwners = new Map();
    (Array.isArray(p2uData) ? p2uData : []).forEach(item => {
        if (!item || typeof item !== 'object') return;
        Object.entries(item).forEach(([playerId, ownerId]) => {
            if (playerId && ownerId !== null && ownerId !== undefined) {
                currentOwners.set(String(playerId), String(ownerId));
            }
        });
    });

    // Stornierte Transfers über die Transfer-ID sammeln.
    const cancelledTransferIds = new Set();
    (newsData?.newsDB || []).forEach(day => {
        (day.news || []).forEach(entry => {
            if (entry?.art !== 'TRANSFER_STORNO') return;
            try {
                const storno = JSON.parse(entry.text || '{}');
                if (storno.origTransferId !== undefined && storno.origTransferId !== null) {
                    cancelledTransferIds.add(String(storno.origTransferId));
                }
            } catch (error) {
                console.warn('Transfer-Storno konnte nicht gelesen werden:', error);
            }
        });
    });

    // Transferdaten normalisieren. Das Datum aus dem Transferobjekt ist maßgeblich.
    const transfersByPlayer = new Map();
    (newsData?.newsDB || []).forEach(day => {
        (day.news || []).forEach(entry => {
            if (entry?.art !== 'TRANSFER' || cancelledTransferIds.has(String(entry.id))) return;
            try {
                const transfer = JSON.parse(entry.text || '{}');
                const playerId = String(transfer.playerId || entry.playerId || '');
                const sellerId = transfer.sellerId === undefined ? '' : String(transfer.sellerId);
                const buyerId = transfer.buyerId === undefined ? '' : String(transfer.buyerId);
                const rawDate = String(entry.date || '').trim();
                const germanDate = rawDate.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
                const dateKey = germanDate
                    ? germanDate[3] + '-' + germanDate[2].padStart(2, '0') + '-' + germanDate[1].padStart(2, '0')
                    : (/^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : '');
                if (!playerId || !sellerId || !buyerId || !dateKey) return;

                if (!transfersByPlayer.has(playerId)) transfersByPlayer.set(playerId, []);
                transfersByPlayer.get(playerId).push({
                    playerId, sellerId, buyerId, dateKey,
                    transferId: String(entry.id || ''),
                    name: transfer.playerName || ''
                });
            } catch (error) {
                console.warn('Transfer konnte nicht gelesen werden:', error);
            }
        });
    });

    const matchdays = Object.keys(matchdayInfoData || {})
        .filter(key => /^\d+$/.test(key))
        .map(Number)
        .sort((a, b) => b - a);

    matchdays.forEach(matchday => {
        const matchdayInfo = matchdayInfoData?.[String(matchday)];
        const kickoff = matchdayInfo?.earliestKickoff;
        const kickoffDateKey = kickoff ? String(kickoff).slice(0, 10) : '';
        const lineup = lineupsData?.[String(matchday)]?.[uid];
        const lineupPlayers = Array.isArray(lineup?.players) ? lineup.players : [];

        if (!kickoffDateKey || !lineup || matchdayInfo?.isStarted === false) return;

        // Die gespeicherte Aufstellung muss genau elf eindeutige Startelfspieler enthalten.
        // Unvollständige Snapshots dürfen nicht zur Ableitung der Ersatzbank dienen.
        const starters = new Set(
            lineupPlayers
                .filter(player => player?.substitute !== true && player?.id !== null && player?.id !== undefined)
                .map(player => String(player.id))
        );
        if (starters.size !== 11) {
            incompleteMatchdays.push(matchday);
            return;
        }

        const ownersAtKickoff = new Map(currentOwners);
        const uncertainPlayers = new Set();
        const excludedSameDaySales = new Set();

        // Spätere Transfers rückwärts auflösen: Ein Verkauf nach dem ersten Anpfiff
        // ändert den Kader dieses Spieltags nicht.
        transfersByPlayer.forEach((entries, playerId) => {
            const laterTransfers = entries.filter(entry => entry.dateKey > kickoffDateKey);
            const sameDayTransfers = entries.filter(entry => entry.dateKey === kickoffDateKey);

            const laterByDate = new Map();
            laterTransfers.forEach(entry => {
                if (!laterByDate.has(entry.dateKey)) laterByDate.set(entry.dateKey, []);
                laterByDate.get(entry.dateKey).push(entry);
            });

            for (const [, dailyTransfers] of [...laterByDate.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
                if (dailyTransfers.length !== 1) {
                    uncertainPlayers.add(playerId);
                    break;
                }
                const transfer = dailyTransfers[0];
                if (ownersAtKickoff.get(playerId) !== transfer.buyerId) {
                    uncertainPlayers.add(playerId);
                    break;
                }
                ownersAtKickoff.set(playerId, transfer.sellerId);
            }

            // Nutzerregel: Verkauf am Kickoff-Tag und nicht in der Startelf bedeutet,
            // dass der Spieler für diese Statistik als vor Spieltagsbeginn verkauft gilt.
            const sameDaySales = sameDayTransfers.filter(entry => entry.sellerId === uid);
            const sameDayBuys = sameDayTransfers.filter(entry => entry.buyerId === uid);

            if (sameDaySales.length && !starters.has(playerId)) {
                excludedSameDaySales.add(playerId);
                ownersAtKickoff.set(playerId, sameDaySales[sameDaySales.length - 1].buyerId);
            }

            // Kauf am Kickoff-Tag: Mangels Uhrzeit ist nicht feststellbar, ob er
            // vor dem ersten Anpfiff oder erst danach erfolgte. Separat ausweisen.
            if (sameDayBuys.length) {
                uncertainPlayers.add(playerId);
                ownersAtKickoff.set(playerId, uid);
            }

            // Mehrere Bewegungen am selben Tag sind nicht zuverlässig sortierbar.
            if (sameDayTransfers.length > 1) uncertainPlayers.add(playerId);
        });

        const getPositivePoints = playerId => {
            const entry = getPointsEntriesForPlayer(pointsDb, playerId)
                .find(item => String(item.key) === String(matchday));
            const value = entry ? toLineupNumber(entry.points) : null;
            return value !== null && value > 0 ? value : null;
        };

        const addRecord = (targetMap, playerId, points, uncertain) => {
            const lineupPlayer = lineupPlayers.find(player => String(player?.id) === playerId);
            const master = findPlayerById(playerId);
            const transferName = (transfersByPlayer.get(playerId) || []).find(item => item.name)?.name;
            const name = lineupPlayer?.name || master?.name || transferName || ('Spieler ' + playerId);
            const record = { playerId, name, matchday, points, uncertain };
            if (!targetMap.has(matchday)) targetMap.set(matchday, []);
            targetMap.get(matchday).push(record);
            if (!uncertain) {
                if (!byPlayer.has(playerId)) byPlayer.set(playerId, { playerId, name, total: 0, entries: [] });
                const playerStats = byPlayer.get(playerId);
                playerStats.total += points;
                playerStats.entries.push(record);
            }
        };

        ownersAtKickoff.forEach((ownerId, playerId) => {
            if (ownerId !== uid || starters.has(playerId) || excludedSameDaySales.has(playerId)) return;
            const points = getPositivePoints(playerId);
            if (points === null) return;
            if (uncertainPlayers.has(playerId)) {
                addRecord(uncertainByMatchday, playerId, points, true);
            } else {
                addRecord(byMatchday, playerId, points, false);
            }
        });
    });

    const allEntries = [...byMatchday.values()].flat();
    const uncertainEntries = [...uncertainByMatchday.values()].flat();
    const totalPoints = allEntries.reduce((sum, item) => sum + item.points, 0);
    const affectedMatchdays = byMatchday.size;
    const topPlayers = [...byPlayer.values()]
        .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'de'))
        .slice(0, 10);
    const pointsText = value => Number(value).toLocaleString('de-DE', { maximumFractionDigits: 2 });

    const renderEntry = item =>
        '<div class="missed-points-entry"><span>' + escapeHtml(item.name) +
        (item.uncertain ? ' <strong class="missed-points-uncertain-marker" title="Kaderzugehörigkeit zum Spieltagsbeginn nicht sicher">*</strong>' : '') +
        '</span><strong>+' + pointsText(item.points) + ' Pkt.</strong></div>';

    const topHtml = topPlayers.length
        ? topPlayers.map((player, index) => {
            const entries = player.entries.slice().sort((a, b) => b.matchday - a.matchday);
            return '<details class="missed-points-player"><summary><span class="missed-points-rank">' + (index + 1) +
                '.</span><span class="missed-points-player-name">' + escapeHtml(player.name) +
                '</span><strong>+' + pointsText(player.total) + ' Pkt.</strong></summary><div class="missed-points-entry-list">' +
                entries.map(renderEntry).join('') + '</div></details>';
        }).join('')
        : '<p class="muted missed-points-empty">Keine sicher zugeordneten Punkte vorhanden.</p>';

    const renderMatchdayGroups = map => [...map.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([matchday, entries]) => {
            const total = entries.reduce((sum, item) => sum + item.points, 0);
            return '<details class="missed-points-matchday"><summary><span>Spieltag ' + matchday +
                '</span><strong>+' + pointsText(total) + ' Pkt.</strong></summary><div class="missed-points-entry-list">' +
                entries.sort((a, b) => b.points - a.points).map(renderEntry).join('') + '</div></details>';
        }).join('');

    const uncertainHtml = uncertainEntries.length
        ? '<section><h3>Nicht sicher zugeordnete Punkte</h3>' + renderMatchdayGroups(uncertainByMatchday) +
            '<p class="missed-points-note"><strong class="missed-points-uncertain-marker">*</strong> Nicht sicher, ob der Spieler zum ersten Anpfiff bereits im Kader war. Diese Punkte sind nicht in der sicheren Gesamtsumme enthalten.</p></section>'
        : '';

    const incompleteNote = incompleteMatchdays.length
        ? '<p class="missed-points-note">Für Spieltag' + (incompleteMatchdays.length === 1 ? '' : 'e') + ' ' +
            incompleteMatchdays.sort((a, b) => a - b).join(', ') +
            ' liegt keine vollständige Startelf mit genau elf eindeutigen Spielern vor. Diese Spieltage wurden nicht ausgewertet.</p>'
        : '';

    container.innerHTML =
        '<details class="missed-points-card">' +
            '<summary class="missed-points-summary">' +
                '<span class="missed-points-heading"><strong>Liegen gelassene Punkte</strong><small>Kaderstand zum ersten Anpfiff des Spieltags</small></span>' +
                '<span class="missed-points-kpis"><span><small>Sichere Punkte</small><strong>' + pointsText(totalPoints) +
                '</strong></span><span><small>Betroffene Spieltage</small><strong>' + affectedMatchdays + '</strong></span></span>' +
                '<span class="missed-points-chevron" aria-hidden="true">⌄</span>' +
            '</summary>' +
            '<div class="missed-points-content">' +
                '<section><h3>Top 10 – liegen gelassene Punkte</h3>' + topHtml + '</section>' +
                '<section><h3>Aufschlüsselung nach Spieltag</h3>' +
                    (renderMatchdayGroups(byMatchday) || '<p class="muted missed-points-empty">Keine Einträge vorhanden.</p>') + '</section>' +
                uncertainHtml +
                '<p class="missed-points-note">Gezählt werden positive Punkte von Spielern, die zum ersten Anpfiff im Kader waren, aber nicht in der vollständigen Startelf standen. Verkäufe nach dem Anpfiff bleiben dem bisherigen Besitzer für diesen Spieltag zugeordnet. Verkäufe am Kickoff-Tag werden bei Nicht-Startern als vor Spieltagsbeginn erfolgt gewertet. Negative oder fehlende Punkte werden nicht addiert.</p>' +
                incompleteNote +
            '</div>' +
        '</details>';
}

async function renderLineups(userId) {
    const container = document.getElementById('lineupClubs');
    const statusEl = document.getElementById('lineupStatus');
    if (!container) return;
    if (!lineupsData || typeof lineupsData !== 'object') {
        container.innerHTML = '<div class="text-center text-muted py-8">Keine Aufstellungdaten geladen.</div>';
        if (statusEl) statusEl.textContent = 'Keine Daten';
        return;
    }
    let pointsDb = {};
    try { pointsDb = await getPointsDb(); } catch (err) { addDebug('PointsDB Error: ' + err.message); }
    const uid = String(userId);
    const rawMatchdays = Object.keys(lineupsData).filter(m => /^\d+$/.test(m)).map(Number).sort((a, b) => b - a);
    if (!rawMatchdays.length) {
        container.innerHTML = '<div class="text-center text-muted py-8">Keine Aufstellungen für diesen User gespeichert.</div>';
        if (statusEl) statusEl.textContent = 'Keine Aufstellungen';
        return;
    }
    renderMissedPointsStats(userId, pointsDb);
    if (statusEl) statusEl.textContent = rawMatchdays.length + (rawMatchdays.length === 1 ? ' Spieltag' : ' Spieltage') + ' gefunden';
    let html = '';
    rawMatchdays.forEach(matchday => {
        const mdObj = lineupsData[String(matchday)] || {};
        const userLineup = mdObj[uid];
        if (!userLineup) return;
        const tactic = userLineup.tactic || '—';
        const rawPlayers = Array.isArray(userLineup.players) ? userLineup.players : [];
        const enriched = rawPlayers.map(p => {
            const pid = String(p.id);
            const master = findPlayerById(pid);
            const entries = getPointsEntriesForPlayer(pointsDb, pid);
            const pointEntry = entries.find(e => String(e.key) === String(matchday)) || null;
            const pointsValue = pointEntry ? toLineupNumber(pointEntry.points) : null;
            return { ...p, id: pid, name: p.name || master?.name || ('Spieler ' + pid), position: p.position || master?.data?.position || '', clubId: p.clubId || master?.data?.verein, quotedprice: p.quotedprice ?? master?.data?.wert, pointEntry, pointsValue };
        });
        const summary = buildLineupSummary(enriched);
        const starters = enriched.filter(p => p.substitute !== true);
        const substitutes = enriched.filter(p => p.substitute === true);
        const goalsSummary = summary.goals > 0 ? ` &bull; ${summary.goals} ${summary.goals === 1 ? 'Tor' : 'Tore'}` : '';
        const assistsSummary = summary.assists > 0 ? ` &bull; ${summary.assists} ${summary.assists === 1 ? 'Vorlage' : 'Vorlagen'}` : '';
        html += `<div class="lineup-md-card">
    <div class="lineup-md-head">
        <div><h3>Spieltag ${matchday}</h3><div class="lineup-md-summary"><span>Startelf: <strong>${summary.starterPoints} Pkt.</strong></span>${goalsSummary}${assistsSummary}</div></div>
        <span class="lineup-tactic-badge">${escapeHtml(tactic)}</span>
    </div>
    <div class="lineup-md-body">
        <div class="lineup-desktop-table-wrap">
            <table class="table lineup-table lineup-table-desktop">
                <thead><tr><th class="lineup-status-col">Status</th><th>Spieler</th><th class="pos-col">Pos.</th><th>Infos zur Aufstellung</th><th class="text-right note-col">Note</th><th class="text-right min-col">Spielzeit</th><th class="text-right points-col">Pkt.</th></tr></thead>
                <tbody>${starters.map(p => renderLineupDesktopPlayerRow(p)).join('')}</tbody>
            </table>
            ${substitutes.length ? '<div class="lineup-substitutes-header"><span class="lineup-subtitle">Ersatzbank (' + summary.benchPoints + ' Pkt.)</span></div><table class="table lineup-table lineup-table-desktop"><tbody>' + substitutes.map(p => renderLineupDesktopPlayerRow(p)).join('') + '</tbody></table>' : ''}
        </div>
        <div class="lineup-mobile-table-wrap">
            <table class="table lineup-table">
                <thead><tr><th class="pos-col">Pos.</th><th>Spieler</th><th class="lineup-desktop-details-heading">Spieldetails</th><th class="text-right note-col">Note</th><th class="text-right min-col">Spielzeit</th><th class="text-right points-col">Pkt.</th></tr></thead>
                <tbody>${starters.map(p => renderLineupMobilePlayerRow(p, matchday)).join('')}</tbody>
            </table>
            ${substitutes.length ? '<div class="lineup-substitutes-header"><span class="lineup-subtitle">Ersatzbank (' + summary.benchPoints + ' Pkt.)</span></div><table class="table lineup-table"><tbody>' + substitutes.map(p => renderLineupMobilePlayerRow(p, matchday)).join('') + '</tbody></table>' : ''}
        </div>
    </div>
</div>`
    });
    container.innerHTML = html;
    container.querySelectorAll('.player-name-link').forEach(link => {
        link.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const playerId = link.dataset.playerId; if (window.playerOverlay) window.playerOverlay.openPlayerOverlay(playerId); });
    });
}


function getRecommendationLineupForm(entry) {
    const values = [];
    (Array.isArray(entry?.last5MatchStatus) ? entry.last5MatchStatus : []).forEach(item => {
        if (!item || typeof item !== 'object') return;
        Object.entries(item).forEach(([index, status]) => { values.push({ index: Number(index), status: String(status || '').toUpperCase() }); });
    });
    return values.filter(item => Number.isFinite(item.index)).sort((a, b) => a.index - b.index).slice(0, 5);
}

function getRecommendationStarterLikelihood(entry) {
    const form = getRecommendationLineupForm(entry);
    if (form.length < 3) return null;
    let weightedStarts = 0, totalWeight = 0;
    form.forEach((item, index) => {
        const weight = form.length - index;
        const contribution = item.status === 'START' ? 1 : item.status === 'SUBIN' ? 0.35 : item.status === 'BANK' ? 0.05 : 0;
        weightedStarts += weight * contribution;
        totalWeight += weight;
    });
    return totalWeight ? weightedStarts / totalWeight : null;
}

function getRecommendationMetrics(playerId, pointsDb) {
    const entries = getPointsEntriesForPlayer(pointsDb, playerId).slice().sort((a, b) => (Number(b.key) || 0) - (Number(a.key) || 0));
    const played = entries.filter(entry => { const status = String(entry.status || '').toUpperCase(); const minutes = getLineupEinsatzzeit(entry); return (status && status !== 'NONE') || minutes > 0 || toLineupNumber(entry.active) === 1; });
    const recent = played.slice(0, 5);
    const average = list => { const values = list.map(entry => toLineupNumber(entry.points)).filter(value => value !== null); return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null; };
    const recentAverage = average(recent);
    const seasonAverage = average(played);
    const minuteValues = recent.map(getLineupEinsatzzeit).filter(value => value !== null);
    const averageMinutes = minuteValues.length ? minuteValues.reduce((sum, value) => sum + value, 0) / minuteValues.length : null;
    const starts = recent.filter(entry => ['FULL', 'SUBOUT'].includes(String(entry.status || '').toUpperCase())).length;
    const startRate = recent.length ? starts / recent.length : 0;
    const score = recentAverage === null || seasonAverage === null ? null : (recentAverage * 0.55) + (seasonAverage * 0.3) + (startRate * 10 * 0.1) + ((averageMinutes === null ? 0 : averageMinutes / 90 * 10) * 0.05);
    return { appearances: played.length, recentCount: recent.length, recentAverage, seasonAverage, averageMinutes, startRate, score };
}

function getRecommendationLineupContext(userId) {
    const savedLineups = Object.entries(lineupsData || {}).map(([m, u]) => ({ matchday: m, lineup: u?.[String(userId)] })).filter(e => e.lineup).sort((a, b) => a.matchday === 'current' ? -1 : (b.matchday === 'current' ? 1 : Number(b.matchday) - Number(a.matchday)));
    if (!savedLineups.length) return { current: null, previous: null };
    const targetMatchday = possibleLineupsData?.matchday;
    const current = savedLineups.find(e => e.matchday === 'current') || savedLineups.find(e => String(e.matchday) === String(targetMatchday)) || savedLineups[0];
    const currentMatchday = Number(current.matchday === 'current' ? targetMatchday : current.matchday);
    const previous = savedLineups.find(e => e !== current && Number.isFinite(Number(e.matchday)) && (!Number.isFinite(currentMatchday) || Number(e.matchday) < currentMatchday)) || null;
    return { current, previous };
}

function formatRecommendationPoints(value) { return value === null || value === undefined ? '—' : 'Ø ' + value.toFixed(1).replace('.', ',') + ' Pkt.'; }

async function renderRecommendations(userId) {
    const statusElement = document.getElementById('recommendationStatus');
    const container = document.getElementById('recommendationGroups');
    if (!statusElement || !container) return;
    const renderToken = ++recommendationRenderToken;
    const roster = getPlayersForUser(userId);
    statusElement.textContent = 'Empfehlungen werden erstellt ...';
    container.innerHTML = '';
    let pointsDb = {};
    try { pointsDb = await getPointsDb(); } catch (error) { addDebug('Leistungsdaten für Empfehlungen konnten nicht geladen werden: ' + (error?.message || error)); }
    if (renderToken !== recommendationRenderToken) return;
    const { current: savedLineup, previous: previousLineup } = getRecommendationLineupContext(userId);
    const savedMatchdayLabel = savedLineup ? (savedLineup.matchday === 'current' ? 'Spieltag ' + (possibleLineupsData?.matchday || '') : 'Spieltag ' + savedLineup.matchday) : '';
    const savedPlayers = Array.isArray(savedLineup?.lineup?.players) ? savedLineup.lineup.players : [];
    const starters = savedPlayers.filter(p => !p.substitute);
    const substitutes = savedPlayers.filter(p => p.substitute);
    const starterIds = new Set(starters.map(p => String(p.id)));
    const targetMatchday = possibleLineupsData?.matchday;
    const hasCurrentMatchdayLineup = targetMatchday ? Boolean(lineupsData?.current?.[String(userId)] || lineupsData?.[String(targetMatchday)]?.[String(userId)]) : Boolean(lineupsData?.current?.[String(userId)] || savedLineup);
    const currentStarterIds = hasCurrentMatchdayLineup ? starterIds : new Set();
    const groups = { urgent: { title: '⚠ Bitte prüfen', items: [], tone: 'urgent' }, warning: { title: '⚠ Aufstellungsänderungen', items: [], tone: 'warning' }, suggestion: { title: '↑ Startelf-Kandidaten', items: [], tone: 'suggestion' }, positive: { title: '✓ Gute Wahl', items: [], tone: 'positive' }, changes: { title: '🔄 Änderungen', items: [], tone: 'changes' } };
    const rosterById = new Map(roster.map(p => [String(p.id), p]));
    const metricsByPlayerId = new Map();
    const getPlayerMetrics = playerId => { const id = String(playerId); if (!metricsByPlayerId.has(id)) metricsByPlayerId.set(id, getRecommendationMetrics(id, pointsDb)); return metricsByPlayerId.get(id); };
    const possibleFormationMap = possibleLineupsData?.possibleFormationMap || {};
    roster.forEach(player => {
        const statusEntry = getPlayerStatusEntry ? getPlayerStatusEntry(player.id, { unknown: player.unknown === true }) : null;
        const playerStatus = String(statusEntry?.status || 'AKTIV').toUpperCase();
        if (!UNAVAILABLE_RECOMMENDATION_STATUSES.has(playerStatus)) return;
        const isNotInLiga = playerStatus === 'NICHT_IN_LIGA';
        groups.urgent.items.push({ player, tone: isNotInLiga ? 'warning' : 'urgent', title: isNotInLiga ? 'Nicht mehr in der Liga' : (getStatusDisplayName(playerStatus) + ' – Einsatz fraglich'), description: statusEntry?.reason ? (statusEntry.reason + (statusEntry.sinceString ? ' · seit ' + statusEntry.sinceString : '')) : 'Aktuell nicht verfügbar – Ersatz prüfen.', icon: isNotInLiga ? '↗' : '!' });
    });
    if (hasCurrentMatchdayLineup) {
        starters.forEach(starter => {
            const playerId = String(starter.id);
            const player = rosterById.get(playerId) || findPlayerById(playerId) || starter;
            const playerStatusEntry = getPlayerStatusEntry ? getPlayerStatusEntry(playerId, { unknown: player.unknown === true }) : null;
            const playerStatus = String(playerStatusEntry?.status || 'AKTIV').toUpperCase();
            const isUnavailable = UNAVAILABLE_RECOMMENDATION_STATUSES.has(playerStatus);
            const position = starter.position || player.data?.position;
            const clubId = String(player.data?.verein ?? starter.clubId ?? '');
            const possibleClubPlayers = possibleFormationMap[clubId];
            const hasPossibleLineupForClub = Array.isArray(possibleClubPlayers) && possibleClubPlayers.length > 0;
            const isInPossibleLineup = hasPossibleLineupForClub && possibleClubPlayers.some(e => String(e?.comunioPlayerId ?? '') === playerId);
            const isMissingFromPossibleLineup = hasPossibleLineupForClub && !isInPossibleLineup;
            if (!isUnavailable && !isMissingFromPossibleLineup) return;
            const rosterAlternatives = roster.filter(candidate => { const candidateId = String(candidate.id); if (starterIds.has(candidateId)) return false; if ((candidate.data?.position || '') !== position) return false; const candidateStatusEntry = getPlayerStatusEntry ? getPlayerStatusEntry(candidate.id, { unknown: candidate.unknown === true }) : null; const candidateStatus = String(candidateStatusEntry?.status || 'AKTIV').toUpperCase(); if (UNAVAILABLE_RECOMMENDATION_STATUSES.has(candidateStatus)) return false; const candidateClubId = String(candidate.data?.verein ?? ''); const possibleCandidates = possibleFormationMap[candidateClubId]; return Array.isArray(possibleCandidates) && possibleCandidates.some(e => String(e?.comunioPlayerId ?? '') === candidateId); });
            const details = [];
            if (isUnavailable) details.push(playerStatusEntry?.reason || (getStatusDisplayName(playerStatus) + ' – Einsatz fraglich.'));
            if (isMissingFromPossibleLineup) details.push('Der Spieler steht nicht in der möglichen Aufstellung seines Vereins.');
            if (rosterAlternatives.length) details.push('Mögliche Alternative aus deinem Kader: ' + rosterAlternatives.map(c => c.name).join(', ') + '.');
            else details.push('Keine passende Alternative aus deinem Kader in der möglichen Aufstellung (' + (position || 'Position unbekannt') + ').');
            groups.warning.items.push({ player, tone: 'warning', title: 'Aufstellung prüfen', description: details.join(' '), icon: '!' });
        });
    }
    const expectedCandidates = [];
    Object.entries(possibleFormationMap).forEach(([clubId, players]) => {
        if (!Array.isArray(players)) return;
        players.forEach(entry => {
            const playerId = String(entry?.comunioPlayerId ?? '');
            if (!playerId) return;
            const likelihood = getRecommendationStarterLikelihood(entry);
            const player = rosterById.get(playerId);
            if (!player) return;
            const rosterPlayerStatusEntry = getPlayerStatusEntry ? getPlayerStatusEntry(player.id, { unknown: player.unknown === true }) : null;
            const rosterPlayerStatus = String(rosterPlayerStatusEntry?.status || 'AKTIV').toUpperCase();
            if (UNAVAILABLE_RECOMMENDATION_STATUSES.has(rosterPlayerStatus)) return;
            if (likelihood === null || likelihood < 0.68) return;
            const noteValue = toLineupNumber(String(entry.playerNote ?? '').replace(',', '.'));
            const metrics = getPlayerMetrics(playerId);
            const rankingScore = likelihood * 100 + (metrics.score === null ? 0 : metrics.score * 2) + (noteValue === null ? 0 : (5 - noteValue) * 1.5);
            expectedCandidates.push({ player, likelihood, form: getRecommendationLineupForm(entry), noteValue, metrics, rankingScore });
        });
    });
    expectedCandidates.sort((a, b) => b.rankingScore - a.rankingScore);
    const suggestedStarters = expectedCandidates.filter(c => !currentStarterIds.has(String(c.player.id)));
    const confirmedStarters = expectedCandidates.filter(c => currentStarterIds.has(String(c.player.id)));
    suggestedStarters.slice(0, 4).forEach(candidate => {
        const starts = candidate.form.filter(item => item.status === 'START').length;
        const playerId = String(candidate.player.id);
        const isOnBench = hasCurrentMatchdayLineup && substitutes.some(p => String(p.id) === playerId);
        groups.suggestion.items.push({ player: candidate.player, tone: isOnBench ? 'warning' : 'suggestion', title: 'Aufstellung prüfen', description: '', evidence: [starts + '/' + candidate.form.length + ' Prognosen', candidate.metrics.recentAverage !== null ? formatRecommendationPoints(candidate.metrics.recentAverage) + ' zuletzt' : ''].filter(Boolean), icon: '↑' });
    });
    confirmedStarters.forEach(candidate => {
        const playerId = String(candidate.player.id);
        const starts = candidate.form.filter(item => item.status === 'START').length;
        groups.positive.items.push({ player: candidate.player, tone: 'positive', title: 'Gute Wahl in der Startelf', description: '', evidence: [starts + '/' + candidate.form.length + ' Prognosen'], icon: '✓' });
    });
    if (!hasCurrentMatchdayLineup) {
        groups.urgent.items.push({ player: null, tone: 'urgent', title: 'Keine aktuelle Aufstellung gespeichert', description: targetMatchday ? 'Für Spieltag ' + targetMatchday + ' fehlt noch eine gespeicherte Aufstellung.' : 'Es ist noch keine Aufstellung gespeichert.', evidence: ['11 Starter eintragen'], icon: '!' });
    } else if (savedLineup) {
        const startersCount = starters.length;
        if (startersCount !== 11) {
            groups.urgent.items.push({ player: null, tone: 'urgent', title: startersCount < 11 ? 'Startelf unvollständig' : 'Startelf prüfen', description: startersCount < 11 ? 'Für ' + savedMatchdayLabel + ' sind ' + startersCount + ' von 11 Startelf-Plätzen besetzt. Aufstellung ergänzen, damit keine Punkte durch leere Plätze verloren gehen.' : 'Für ' + savedMatchdayLabel + ' sind ' + startersCount + ' statt 11 Spielern als Starter markiert. Aufstellung prüfen.', evidence: [savedMatchdayLabel, startersCount + '/11 Plätze'], icon: '!' });
        }
    }
    if (renderToken !== recommendationRenderToken) return;
    statusElement.textContent = '';
    let hasContent = false;
    Object.entries(groups).forEach(([key, group]) => {
        if (!group.items.length) return;
        hasContent = true;
        const details = document.createElement('details');
        details.className = 'recommendation-group';
        details.open = key === 'urgent' || key === 'warning';
        let itemsHtml = group.items.map(item => {
            const p = item.player;
            const clubId = p?.data?.verein;
            const clubName = clubId ? clubsMap.get(clubId) : '—';
            const clubLogo = clubId ? DATA_URLS.logos + getLogoFileName(clubId) : '';
            const position = p?.data?.position || '—';
            const positionLogo = DATA_URLS.logos + getLogoPositionFilename(normalizeLineupPosition(position));
            const playerName = p ? escapeHtml(p.name) : '';
            const playerLink = p ? '<a href="javascript:void(0)" class="player-name-link" data-player-id="' + p.id + '">' + playerName + '</a>' : '';
            return '<div class="recommendation-item tone-' + item.tone + '"><span class="recommendation-icon">' + escapeHtml(item.icon) + '</span><div class="recommendation-item-main"><div class="recommendation-item-heading">' + (clubLogo ? '<img src="' + clubLogo + '" class="recommendation-club-logo" alt="' + escapeHtml(clubName) + '" title="' + escapeHtml(clubName) + '">' : '') + '<img src="' + positionLogo + '" class="recommendation-position-logo" alt="' + escapeHtml(position) + '" title="' + escapeHtml(position) + '">' + playerLink + '<span class="recommendation-priority">' + escapeHtml(item.tone.toUpperCase()) + '</span></div>' + (item.title ? '<div class="recommendation-item-detail"><strong>' + escapeHtml(item.title) + '</strong></div>' : '') + (item.description ? '<div class="recommendation-item-detail">' + escapeHtml(item.description) + '</div>' : '') + (item.evidence && item.evidence.length ? '<div class="recommendation-evidence-list">' + item.evidence.map(e => '<span class="recommendation-evidence">' + escapeHtml(e) + '</span>').join('') + '</div>' : '') + '</div></div>';
        }).join('');
        details.innerHTML = '<summary>' + escapeHtml(group.title) + ' <span style="font-weight:400;color:var(--muted);font-size:var(--fs-xs);">(' + group.items.length + ')</span></summary><div class="recommendation-group-items">' + itemsHtml + '</div>';
        container.appendChild(details);
    });
    if (!hasContent) container.innerHTML = '<div class="text-center text-muted py-8">Keine Empfehlungen vorhanden.</div>';
    container.querySelectorAll('.player-name-link').forEach(link => {
        link.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); const playerId = link.dataset.playerId; if (window.playerOverlay) window.playerOverlay.openPlayerOverlay(playerId); });
    });
}

function formatValue(value) { if (!value || value === 0) return '—'; const abs = Math.abs(value); if (abs >= 1000000) return (value / 1000000).toFixed(2).replace('.', ',') + ' Mio. €'; if (abs >= 1000) return (value / 1000).toFixed(1).replace('.', ',') + ' Tsd. €'; return value.toLocaleString('de-DE') + ' €'; }
function formatDate(dateStr) { if (!dateStr) return '—'; const ts = parseGermanDate(dateStr); if (!ts) return dateStr || '—'; return new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }); }
function formatShortUsername(name) {
    const clean = String(name || '').trim();
    if (!clean || clean === 'Computer') return clean || 'Computer';
    const parts = clean.split(/\s+/).filter(Boolean);
    return parts.length < 2 ? clean : `${parts[0]} ${Array.from(parts[parts.length - 1])[0]}.`;
}
function responsiveUsernameHtml(name) {
    return `<span class="username-full">${escapeHtml(name)}</span><span class="username-short">${escapeHtml(formatShortUsername(name))}</span>`;
}

function escapeHtml(str) { if (str === null || str === undefined) return ''; return String(str).replace(/[&<>"'`]/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' })[s]); }
function getStatusDisplayName(status) { const map = { 'VERLETZT': 'Verletzt', 'REHA': 'Reha', 'AUFBAUTRAINING': 'Aufbautraining', 'NICHT_IN_LIGA': 'Nicht in Liga', 'NICHT_IM_KADER': 'Nicht im Kader', 'ROTE_KARTE': 'Rote Karte', 'GELBROTE_KARTE': 'Gelb-Rote Karte', 'FUENFTE_GELBE_KARTE': '5. Gelbe Karte', 'GESPERRT': 'Gesperrt' }; return map[status] || status; }

window.loadPlayersForUser = loadPlayersForUser;
window.renderUserHeader = renderUserHeader;
window.renderTransfers = renderTransfers;
window.renderLineups = renderLineups;
window.renderRecommendations = renderRecommendations;

document.addEventListener('DOMContentLoaded', () => { if (!IS_COMMUNITY_MODE) return; loadData(); });
