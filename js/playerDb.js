let allPlayers = [];
let clubsMap = new Map();
let ownersMap = new Map();
let filteredPlayers = [];
let lastUpdateTime = null;
let playerDbReady;
// Globale Map für Spieler-Status aus injuriesDB
window.injuriesMap = new Map();

document.addEventListener('DOMContentLoaded', async () => {
    // Overlay muss auch während des Ladens bereits geschlossen werden können.
    const layer = document.getElementById('playerDetailLayer');
    const closeBtn = document.getElementById('playerDetailClose');
    if (closeBtn) closeBtn.addEventListener('click', closePlayerDetailLayer);
    if (layer) {
        layer.addEventListener('click', (e) => {
            if (e.target === layer) closePlayerDetailLayer();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && layer && !layer.hidden) closePlayerDetailLayer();
    });

    playerDbReady = (async () => {
        try {
            addDebug("Seite geladen, starte Besitzerdaten-Ladevorgang...");
            await loadOwnersData();
            addDebug("Besitzerdaten geladen, starte restliche Daten...");
            await loadData();
            setupSorting();
        } catch (error) {
            showError("Laden fehlgeschlagen: " + error.message);
            addDebug("Fehler beim Laden: " + error.message);
        }
    })();
    await playerDbReady;

    // Option "Nicht-in-Liga-Spieler anzeigen" (NotInLigaDB) - funktioniert auch
    // mit dem alten HTML-Stand (#hideNonLeague = ausblenden)
    const showNonLeagueToggle = getShowNonLeagueToggle();
    if (showNonLeagueToggle) showNonLeagueToggle.addEventListener('change', applyFilters);

    // Pill-Button Event für Nicht-in-Liga (Standard: inaktiv / aus)
    const pillHideNonLeague = document.getElementById('pillHideNonLeague');
    if (pillHideNonLeague) {
        pillHideNonLeague.addEventListener('click', () => {
            const wasActive = pillHideNonLeague.classList.contains('pill--active');
            const nowActive = !wasActive;
            pillHideNonLeague.classList.toggle('pill--active', nowActive);
            pillHideNonLeague.classList.toggle('pill--inactive', !nowActive);
            pillHideNonLeague.setAttribute('aria-pressed', String(nowActive));
            pillHideNonLeague.setAttribute('aria-checked', String(nowActive));
            applyFilters();
            updateFilterInfo();
        });
    }

    // Form-Submit verhindern (Filter werden über Events gesteuert)
    const filterForm = document.getElementById('filterForm');
    if (filterForm) {
        filterForm.addEventListener('submit', (e) => e.preventDefault());
    }



    // Toggle-Menü-Logik
    // Filter startet immer zugeklappt (mobil und Desktop)
    function setupToggle(labelId, contentId) {
        const label = document.getElementById(labelId);
        const content = document.getElementById(contentId);
        if (!label || !content) return;
        let open = false;
        function update() {
            if (open) {
                content.style.maxHeight = content.scrollHeight + 'px';
                content.style.overflowY = 'hidden';
                label.classList.add('open');
            } else {
                content.style.maxHeight = '0';
                content.style.overflowY = 'hidden';
                label.classList.remove('open');
            }
        }
        label.addEventListener('click', () => {
            open = !open;
            update();
        });
        window.addEventListener('resize', () => { if (open) update(); });
        update();
    }
    setupToggle('filterLabel', 'filterContentWrapper');
});

async function loadData() {
    try {
        showLoading();
        addDebug("Starte Ladevorgang...");
        addDebug(`Lade URLs:
                    Clubs: ${DATA_URLS.clubs}
                    Players: ${DATA_URLS.players}
                    Users: ${DATA_URLS.users}
                    PlayerToUser: ${DATA_URLS.playerToUser}
                    Injuries: ${DATA_URLS.injuries}`);
        const [clubsData, playersData, usersData, playerToUserMap, injuriesData] = await Promise.all([
            fetchJSON(DATA_URLS.clubs),
            fetchJSON(DATA_URLS.players),
            IS_COMMUNITY_MODE ? fetchJSON(DATA_URLS.users) : Promise.resolve([]),
            IS_COMMUNITY_MODE ? fetchJSON(DATA_URLS.playerToUser) : Promise.resolve([]),
            fetchJSON(DATA_URLS.injuries),
            // NotInLigaDB: Spieler ohne aktuellen Spielerdatenbank-Eintrag
            loadNotInLigaMap()
            
        ]);

        addDebug("Daten erfolgreich geladen, verarbeite...");
        addDebug(`Daten empfangen:
                    Clubs: ${clubsData.length}
                    Players: ${playersData.length}
                    Users: ${usersData.length}
                                        PlayerToUser: ${playerToUserMap.length}
                    Injuries: ${buildInjuriesMap(injuriesData).size}`);
        processData(clubsData, playersData, usersData, playerToUserMap, injuriesData);
        // newsList.lastUpdate beispiel: "31.10.2025 16:34"
        hideLoading();
        showContent();
        setupEventListeners();
        applyFilters();
        addDebug("Datenverarbeitung abgeschlossen.");
    } catch (error) {
        hideLoading();
        addDebug("Fehler beim Laden: " + error.message);
        throw error;
    }
}



function processData(clubsData, playersData, usersData, playerToUserMap, injuriesData) {
    addDebug("Starte Datenverarbeitung...");
    clubsMap = new Map();
    clubsData.forEach(club => {
        clubsMap.set(club.id, club.name);
    });
    addDebug(`Vereine verarbeitet: ${clubsMap.size}`);

    // Basis-Pool: Liga-Spieler + NotInLigaDB (Spieler ohne aktuellen
    // Spielerdatenbank-Eintrag, aber weiterhin Usern zugeordnet)
    allPlayers = getMergedPlayerPool(playersData.playerDB).map(player => ({
        ...player,
        position: player.data?.position || "Unbekannt"
    }));
    const notInLigaPlayers = allPlayers.filter(player => player.notInLiga);
    const notInLigaCountLabel = document.getElementById('showNonLeagueCount');
    if (notInLigaCountLabel) notInLigaCountLabel.textContent = notInLigaPlayers.length ? `(${notInLigaPlayers.length})` : '';
    addDebug(`Spieler verarbeitet: ${allPlayers.length} (davon ${notInLigaPlayers.length} nicht in Liga)`);

    updateKPIs();

    ownersMap = window.globalOwnersMap || new Map();

    addDebug(`Besitzerzuordnungen: ${ownersMap.size}`);

        // InjuriesDB in Map umwandeln (comunioPlayerId -> Status-Objekt)
        // Aktuelles Format: { lastUpdate, injuriedAndBannedPlayer: {...}, history: {...} }
        // Es wird nur "injuriedAndBannedPlayer" verwendet (history folgt später).
        // (Helper aus js/utils.js, das in playerDb.html vorher geladen wird)
        window.injuriesMap = buildInjuriesMap(injuriesData);
        if (window.injuriesMap.size > 0) {
            addDebug(`InjuriesDB verarbeitet: ${window.injuriesMap.size} Einträge`);
        } else {
            addDebug("InjuriesData ist kein Objekt oder leer!", "warn");
        }

        initClubFilter();
        initPositionFilter();
        initStatusFilter();
        if (IS_COMMUNITY_MODE) initOwnerFilter();
    addDebug("Datenverarbeitung abgeschlossen.");
}

function updateKPIs() {
    const totalPlayers = allPlayers.length;
    const totalValue = allPlayers.reduce((sum, p) => sum + (p.data?.wert || 0), 0);
    const avgValue = totalPlayers > 0 ? totalValue / totalPlayers : 0;

    // Nicht aktive Spieler zählen (Status ungleich AKTIV)
    let notActive = 0;
    allPlayers.forEach(player => {
        if (getPlayerStatus(player.id) !== 'AKTIV') notActive++;
    });

    const fmt = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 0 });

    const elTotal = document.getElementById('kpiTotalPlayers');
    const elValue = document.getElementById('kpiTotalValue');
    const elAvg = document.getElementById('kpiAvgValue');
    const elNotActive = document.getElementById('kpiNotActivePlayers');
    if (elTotal) elTotal.textContent = totalPlayers;
    if (elValue) elValue.textContent = '€' + fmt(totalValue);
    if (elAvg) elAvg.textContent = '€' + fmt(avgValue);
    if (elNotActive) elNotActive.textContent = notActive;
}

function initClubFilter() {
    const clubFilter = document.getElementById('club');
    clubFilter.innerHTML = '<option value="">Alle Vereine</option>';
    const uniqueClubs = [...new Set(clubsMap.values())].sort();
    uniqueClubs.forEach(club => {
        const option = document.createElement('option');
        option.value = club;
        option.textContent = club;
        clubFilter.appendChild(option);
    });
    // Zusatzoption fuer Spieler ohne Verein (NotInLigaDB), damit der
    // Vereinsfilter zum Anzeigenamen der Club-Spalte passt
    if (allPlayers.some(player => player.notInLiga)) {
        const option = document.createElement('option');
        option.value = 'Nicht in Liga';
        option.textContent = 'Nicht in Liga';
        clubFilter.appendChild(option);
    }
}

function initOwnerFilter() {
    const ownerFilter = document.getElementById('owner');
    if (!ownerFilter) return;
    ownerFilter.innerHTML = '<option value="">Alle Besitzer</option>';
    const ownerSet = new Set(ownersMap.values());
    ownerSet.forEach(owner => {
        if (owner !== "Kein Besitzer") {
            const option = document.createElement('option');
            option.value = owner;
            option.textContent = owner;
            ownerFilter.appendChild(option);
        }
    });
}

function initPositionFilter() {
    const positionFilter = document.getElementById('position');
    positionFilter.innerHTML = '<option value="">Alle Positionen</option>';
    const uniquePositions = [...new Set(allPlayers.map(player => player.position).filter(Boolean))].sort();
    uniquePositions.forEach(position => {
        const option = document.createElement('option');
        option.value = position;
        option.textContent = position;
        positionFilter.appendChild(option);
    });
}

function initStatusFilter() {
    const statusFilter = document.getElementById('status');
    statusFilter.innerHTML = '<option value="">Alle Status</option>';
    const statuses = getKnownInjuryStatuses();
    if (allPlayers.some(player => player.unknown === true)) {
        statuses.push('UNBEKANNT');
    }
    statuses.forEach(status => {
        const option = document.createElement('option');
        option.value = status;
        option.textContent = getStatusDisplayName(status);
        statusFilter.appendChild(option);
    });
}

function showLoading() {
    window.UI?.showLoading?.();
}

function hideLoading() {
    window.UI?.hideLoading?.();
}

function showContent() {
    window.UI?.showContent?.();
}

function showError(message) {
    window.UI?.showError?.(message);
}



/**
 * Liefert das Steuerelement fuer die Anzeige der Nicht-in-Liga-Spieler.
 * Unterstuetzt den Pill-Button #pillHideNonLeague.
 * @returns {HTMLElement|null}
 */
function getShowNonLeagueToggle() {
    return document.getElementById('pillHideNonLeague') || null;
}

/**
 * Sollen Spieler aus der NotInLigaDB mit angezeigt werden?
 * Standard: inaktiv (false) – nur Liga-Spieler.
 * @returns {boolean}
 */
function isShowNonLeagueEnabled() {
    const pill = document.getElementById('pillHideNonLeague');
    if (pill) return pill.getAttribute('aria-pressed') === 'true' || pill.classList.contains('pill--active');
    return false;
}

/**
 * Aktualisiert die kompakten Kennzahlen ueber dem Filter.
 * Alle Werte beziehen sich auf die aktuell angezeigten Zeilen; die Spielerzahl
 * zeigt bei aktivem Filter zusaetzlich den Gesamtbestand (angezeigt / gesamt).
 */
function updateDbStats() {
    const players = Array.isArray(filteredPlayers) ? filteredPlayers : [];
    const total = allPlayers.length;
    let totalValue = 0;
    let totalPoints = 0;
    let notActive = 0;
    players.forEach(player => {
        totalValue += Number(player.data?.wert) || 0;
        totalPoints += Number(player.data?.punkte) || 0;
        if (getPlayerStatus(player.id) !== 'AKTIV') notActive++;
    });
    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };
    setText('dbStatPlayers', players.length === total ? String(total) : players.length + ' / ' + total);
    setText('dbStatValue', formatCompactValue(totalValue));
    setText('dbStatNotActive', String(notActive));
    setText('dbStatPoints', totalPoints.toLocaleString('de-DE'));
}

/**
 * Kompakte Betragsausgabe fuer die Kennzahlen (Tsd./Mio./Mrd.).
 * @param {number} value Betrag in Euro
 * @returns {string}
 */
function formatCompactValue(value) {
    const amount = Number(value) || 0;
    if (amount >= 1000000000) return (amount / 1000000000).toFixed(2).replace('.', ',') + ' Mrd. €';
    if (amount >= 1000000) return (amount / 1000000).toFixed(1).replace('.', ',') + ' Mio. €';
    if (amount >= 1000) return Math.round(amount / 1000).toLocaleString('de-DE') + ' Tsd. €';
    return amount.toLocaleString('de-DE') + ' €';
}


/**
 * Liest einen optionalen numerischen Eingabewert. Leere Felder bleiben null,
 * damit sie keine unbeabsichtigte Grenze von 0 erzeugen.
 * @param {string} id ID des Eingabefeldes
 * @returns {number|null}
 */
function getOptionalNumber(id) {
    const element = document.getElementById(id);
    if (!element || element.value.trim() === '') return null;
    const value = Number(element.value);
    return Number.isFinite(value) ? value : null;
}

/**
 * Normalisiert optionale Boolean-Felder aus JSON-Daten.
 * Akzeptiert echte Booleans sowie die gaengigen JSON-/Importdarstellungen.
 * @param {*} value Rohwert aus dem Spielerdatensatz
 * @returns {boolean}
 */
function isPlayerFlagEnabled(value) {
    return value === true || value === 1 || String(value).toLowerCase() === 'true' || String(value) === '1';
}

/**
 * Sortiert die gefilterten Spieler anhand der mobilen Sortierauswahl.
 * Auf Desktop bleibt ausschließlich die bestehende Sortierung über Tabellenköpfe aktiv.
 * @param {Array<Object>} players Gefilterte Spieler
 * @returns {Array<Object>} Sortierte Kopie
 */
function sortMobilePlayers(players) {
    if (!window.matchMedia?.('(max-width: 760px)').matches) return players;
    const sortBy = document.getElementById('mobileSortBy')?.value || 'marketValue';
    const direction = document.querySelector('[data-mobile-sort-order].is-active')?.dataset.mobileSortOrder || 'desc';
    const factor = direction === 'asc' ? 1 : -1;
    const statusRank = { AKTIV: 0, AUFBAUTRAINING: 1, VERLETZT: 2, GESPERRT: 3, UNBEKANNT: 4 };
    return [...players].sort((a, b) => {
        let av;
        let bv;
        switch (sortBy) {
            case 'points':
                av = Number(a.data?.punkte) || 0; bv = Number(b.data?.punkte) || 0; break;
            case 'realValue':
                av = Number(a.data?.realWert) || 0; bv = Number(b.data?.realWert) || 0; break;
            case 'name':
                return String(a.name || '').localeCompare(String(b.name || ''), 'de') * factor;
            case 'status':
                av = statusRank[getPlayerStatus(a.id, { unknown: a.unknown === true })] ?? 5;
                bv = statusRank[getPlayerStatus(b.id, { unknown: b.unknown === true })] ?? 5; break;
            case 'position':
                return String(a.position || '').localeCompare(String(b.position || ''), 'de') * factor;
            case 'owner':
                return String(ownersMap.get(a.id) || 'Computer').localeCompare(String(ownersMap.get(b.id) || 'Computer'), 'de') * factor;
            case 'marketValue':
            default:
                av = Number(a.data?.wert) || 0; bv = Number(b.data?.wert) || 0;
        }
        return (av - bv) * factor;
    });
}

/**
 * Aktualisiert den Zähler der zusätzlich gesetzten mobilen Filter.
 */
function updateMobileAdvancedFilterCount() {
    const ids = ['mobileMinValue', 'mobileMaxValue', 'mobileMinPoints', 'mobileMaxPoints',
        'mobileOnlySquad', 'mobileOnlyMarket', 'mobileHideRetired'];
    const count = ids.reduce((total, id) => {
        const element = document.getElementById(id);
        if (!element) return total;
        if (element.type === 'checkbox') return total + (element.checked && id !== 'mobileHideRetired' ? 1 : 0);
        return total + (element.value.trim() !== '' ? 1 : 0);
    }, 0);
    const badge = document.getElementById('mobileDbActiveCount');
    if (badge) {
        badge.textContent = String(count);
        badge.hidden = count === 0;
    }
}

/**
 * Bindet die mobile Sortier-/Filterfläche ein. Die vorhandenen Basisfilter
 * (Name, Verein, Position, Status und Besitzer) bleiben davon unabhängig.
 */
function setupMobileAdvancedControls() {
    const toggle = document.getElementById('mobileDbControlsToggle');
    const panel = document.getElementById('mobileDbControlsPanel');
    if (!toggle || !panel) return;

    toggle.addEventListener('click', () => {
        const open = toggle.getAttribute('aria-expanded') !== 'true';
        toggle.setAttribute('aria-expanded', String(open));
        panel.hidden = !open;
    });

    panel.querySelectorAll('[data-mobile-sort-order]').forEach(button => {
        button.addEventListener('click', () => {
            panel.querySelectorAll('[data-mobile-sort-order]').forEach(other => {
                const active = other === button;
                other.classList.toggle('is-active', active);
                other.setAttribute('aria-pressed', String(active));
            });
            applyFilters();
        });
    });

    ['mobileSortBy', 'mobileMinValue', 'mobileMaxValue', 'mobileMinPoints', 'mobileMaxPoints',
        'mobileOnlySquad', 'mobileOnlyMarket', 'mobileHideRetired'].forEach(id => {
        const element = document.getElementById(id);
        if (!element) return;
        element.addEventListener(element.type === 'checkbox' || element.tagName === 'SELECT' ? 'change' : 'input', () => {
            updateMobileAdvancedFilterCount();
            applyFilters();
        });
    });

    const reset = document.getElementById('mobileAdvancedReset');
    if (reset) reset.addEventListener('click', () => {
        ['mobileMinValue', 'mobileMaxValue', 'mobileMinPoints', 'mobileMaxPoints'].forEach(id => {
            const element = document.getElementById(id);
            if (element) element.value = '';
        });
        ['mobileOnlySquad', 'mobileOnlyMarket'].forEach(id => {
            const element = document.getElementById(id);
            if (element) element.checked = false;
        });
        const retired = document.getElementById('mobileHideRetired');
        if (retired) retired.checked = true;
        const sort = document.getElementById('mobileSortBy');
        if (sort) sort.value = 'marketValue';
        const descending = panel.querySelector('[data-mobile-sort-order="desc"]');
        if (descending) descending.click();
        updateMobileAdvancedFilterCount();
        applyFilters();
    });
    updateMobileAdvancedFilterCount();
}


function applyFilters() {
    addDebug("Filter werden angewendet...");
    const searchTerm = document.getElementById('search').value.toLowerCase();
    const clubFilter = document.getElementById('club').value;
    const positionFilter = document.getElementById('position').value;
    const statusFilter = document.getElementById('status').value;
    // Explizite Statusauswahl "Nicht in Liga" schlaegt die Anzeige-Option
    const statusWantsNotInLiga = String(statusFilter || '').toUpperCase().includes('NICHT_IN_LIGA');
    const ownerFilter = document.getElementById('owner').value;
    const showNonLeague = isShowNonLeagueEnabled();
    filteredPlayers = allPlayers.filter(player => {
        if (searchTerm &&
            !player.name.toLowerCase().includes(searchTerm) &&
            !String(player.id).toLowerCase().includes(searchTerm)) {
            return false;
        }
        if (clubFilter) {
            // Anzeigename wie in der Club-Spalte (NotInLiga-Spieler ohne Verein)
            const clubName = player.notInLiga ? 'Nicht in Liga' : (clubsMap.get(player.data?.verein) || '');
            if (clubName !== clubFilter) return false;
        }
        if (positionFilter && player.position !== positionFilter) return false;
        // Status aus injuriesMap (Key: comunioPlayerId) statt aus player.data
        // Kein Eintrag in der InjuriesDB = aktiv (wie in der Status-Spalte)
        // Status zentral aus utils (NotInLigaDB vor InjuriesDB)
        const statusValue = getPlayerStatus(player.id, { unknown: player.unknown === true });
        if (statusFilter && !statusValue.includes(statusFilter)) return false;
        const owner = ownersMap.get(player.id) || 'Kein Besitzer';
        if (ownerFilter === "Kein Besitzer" && owner !== 'Kein Besitzer') return false;
        if (ownerFilter && ownerFilter !== "Kein Besitzer" && owner !== ownerFilter) return false;

        // Erweiterte mobile Wertefilter greifen auf bereits geladene Spielerdaten zu.
        const minValue = getOptionalNumber('mobileMinValue');
        const maxValue = getOptionalNumber('mobileMaxValue');
        const minPoints = getOptionalNumber('mobileMinPoints');
        const maxPoints = getOptionalNumber('mobileMaxPoints');
        const marketValue = Number(player.data?.wert) || 0;
        const points = Number(player.data?.punkte) || 0;
        if (minValue !== null && marketValue < minValue) return false;
        if (maxValue !== null && marketValue > maxValue) return false;
        if (minPoints !== null && points < minPoints) return false;
        if (maxPoints !== null && points > maxPoints) return false;
        const onlySquad = document.getElementById('mobileOnlySquad')?.checked;
        const onlyMarket = document.getElementById('mobileOnlyMarket')?.checked;
        const hideRetired = document.getElementById('mobileHideRetired')?.checked;
        if (onlySquad && !isPlayerFlagEnabled(player.data?.withinSquad)) return false;
        if (onlyMarket && !isPlayerFlagEnabled(player.data?.onMarket)) return false;
        if (hideRetired && isPlayerFlagEnabled(player.data?.retired)) return false;

        // NotInLiga-Spieler nur einblenden, wenn die Option aktiv ist.
        // Wird im Statusfilter gezielt "Nicht in Liga" gewaehlt, gewinnt diese Auswahl.
        if (!showNonLeague && !statusWantsNotInLiga && player.notInLiga) {
            return false;
        }
        return true;
    });
    filteredPlayers = sortMobilePlayers(filteredPlayers);
    renderTable(filteredPlayers);
    updateDbStats();
    updateFilterInfo();
    addDebug("Filter angewendet.");
}

function resetFilters() {
    document.getElementById('search').value = '';
    document.getElementById('position').value = '';
    document.getElementById('status').value = '';
    document.getElementById('club').value = '';
    document.getElementById('owner').value = '';
    // Auch die zusätzlichen mobilen Wertefilter auf den Ausgangszustand setzen.
    ['mobileMinValue', 'mobileMaxValue', 'mobileMinPoints', 'mobileMaxPoints'].forEach(id => {
        const element = document.getElementById(id);
        if (element) element.value = '';
    });
    ['mobileOnlySquad', 'mobileOnlyMarket'].forEach(id => {
        const element = document.getElementById(id);
        if (element) element.checked = false;
    });
    const retiredFilter = document.getElementById('mobileHideRetired');
    if (retiredFilter) retiredFilter.checked = true;
    const mobileSort = document.getElementById('mobileSortBy');
    if (mobileSort) mobileSort.value = 'marketValue';
    const descendingSort = document.querySelector('[data-mobile-sort-order="desc"]');
    if (descendingSort) {
        document.querySelectorAll('[data-mobile-sort-order]').forEach(button => {
            const active = button === descendingSort;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', String(active));
        });
    }
    updateMobileAdvancedFilterCount();
    // Pill-Button zurücksetzen (Standard: inaktiv)
    const pill = document.getElementById('pillHideNonLeague');
    if (pill) {
        pill.classList.remove('pill--active');
        pill.classList.add('pill--inactive');
        pill.setAttribute('aria-pressed', 'false');
    }
    applyFilters();
    updateFilterInfo();
    addDebug("Filter zurueckgesetzt.");
}

// Aktualisiert die Filter-Info-Zeile und Pill-Zaehler
function updateFilterInfo() {
    const infoCount = document.getElementById('playerDbInfoCount');
    if (infoCount) {
        infoCount.textContent = filteredPlayers.length;
    }
    const pill = document.getElementById('pillHideNonLeague');
    if (pill) {
        const countSpan = pill.querySelector('.pill__count');
        if (countSpan) {
            // Anzahl der Nicht-in-Liga-Spieler in der gesamten Liste
            const notInLigaCount = allPlayers.filter(p => p.notInLiga).length;
            countSpan.textContent = notInLigaCount;
        }
    }
}
function setupEventListeners() {
    document.getElementById('search').addEventListener('input', applyFilters);
    document.getElementById('position').addEventListener('change', applyFilters);
    document.getElementById('status').addEventListener('change', applyFilters);
    document.getElementById('club').addEventListener('change', applyFilters);
    document.getElementById('owner').addEventListener('change', applyFilters);
    document.getElementById('resetFilters').addEventListener('click', resetFilters);
    setupMobileAdvancedControls();
}

// ============================================================
// Spieler-Detail-Layer (Overlay) – öffnet sich auf Spielerzeile-Klick
// ============================================================
let currentDetailPlayerId = null;

function closePlayerDetailLayer() {
    const layer = document.getElementById('playerDetailLayer');
    if (layer) layer.hidden = true;
    document.body.style.overflow = '';
    currentDetailPlayerId = null;
}



async function showPlayerDetailLayer(playerId) {
    // Die Spielerdatenbank besitzt eine ältere, eigene Overlay-Implementierung.
    // Auf Mobile muss auch dieser Einstieg direkt zum vollständigen Profil führen.
    if (typeof window.matchMedia === 'function'
        && window.matchMedia('(max-width: 760px)').matches
        && typeof getPlayerUrl === 'function') {
        window.location.assign(getPlayerUrl(playerId));
        return;
    }

    const layer = document.getElementById('playerDetailLayer');
    const loading = document.getElementById('playerDetailLoading');
    const content = document.getElementById('playerDetailContent');
    if (!layer) return;
    currentDetailPlayerId = String(playerId);

    // Scrollsperre für Hintergrund aktivieren
    document.body.style.overflow = 'hidden';

    layer.hidden = false;
    if (loading) loading.hidden = false;
    if (content) { content.hidden = true; content.innerHTML = ''; }

    try {
        await playerDbReady;
        if (currentDetailPlayerId !== String(playerId)) return;
        const player = allPlayers.find(p => String(p.id) === String(playerId));
        if (!player) throw new Error(`Spieler nicht im Pool gefunden: ${playerId}`);
        const model = await buildPlayerDetailModel(player);
        if (currentDetailPlayerId !== String(player.id)) return; // veralteter Klick
        if (loading) loading.hidden = true;
        if (content) {
            content.innerHTML = renderPlayerDetailHtml(player, model);
            content.hidden = false;
            initPlayerCharts(player, model);
        }
    } catch (e) {
        if (currentDetailPlayerId !== String(playerId)) return;
        addDebug('Fehler beim Aufbau der Spieler-Details: ' + e.message);
        if (loading) loading.hidden = true;
        if (content) {
            content.innerHTML = `<div class="card p-4 text-center"><p class="muted">Details konnten nicht geladen werden.</p></div>`;
            content.hidden = false;
        }
    }
}

// ---------- lokale Hilfsfunktionen (nicht auf playerDb.html geladen, daher hier definiert) ----------
function localToLineupNumber(value) {
    return value !== null && value !== undefined && value !== '' && !isNaN(Number(value)) ? Number(value) : null;
}

function localFmtEuroShort(value) {
    const amount = localToLineupNumber(value);
    if (amount === null) return '—';
    if (amount >= 1000000) return (amount / 1000000).toFixed(2).replace('.', ',') + ' Mio. €';
    if (amount >= 1000) return (amount / 1000).toFixed(0).replace('.', ',') + ' Tsd. €';
    return amount.toFixed(0).replace('.', ',') + ' €';
}

function localCalcPlayerAge(birthday) {
    if (!birthday || birthday === 'N/A') return null;
    try {
        const parts = birthday.split('.');
        if (parts.length === 3) {
            const b = new Date(parts[2], parts[1] - 1, parts[0]);
            const now = new Date();
            let age = now.getFullYear() - b.getFullYear();
            const m = now.getMonth() - b.getMonth();
            if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
            return age;
        }
    } catch (e) { return null; }
    return null;
}

function localEscapeHtml(text) {
    if (text == null) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

function localPdTile(label, valueHtml, tone) {
    if (valueHtml === null || valueHtml === undefined || valueHtml === '' || valueHtml === '—') return '';
    return `<div class="pd-tile${tone ? ` tone-${tone}` : ''}"><small>${localEscapeHtml(label)}</small><b>${valueHtml}</b></div>`;
}

// ---------- Detail-Modell ----------
async function buildPlayerDetailModel(player) {
    const data = player.data || {};
    const sd = data.spielerDaten || {};
    const stats = data.stats || {};
    const statusEntry = getPlayerStatusEntry(player.id, { unknown: player.unknown === true });
    const status = (statusEntry && statusEntry.status) ? statusEntry.status : 'AKTIV';
    const clubId = data.verein || '0';
    const clubName = player.notInLiga ? 'Nicht in Liga' : (clubsMap.get(clubId) || 'Unbekannt');
    const logoFile = getLogoFileName(clubId);
    const wert = localToLineupNumber(data.wert);
    const lastWert = localToLineupNumber(data.lastWert);
    const wertDelta = (wert !== null && lastWert !== null) ? wert - lastWert : null;
    const trend = getPlayerValueTrend(player);

    const hints = [];
    if (player.notInLiga) hints.push('Nicht mehr in der Liga');
    if (player.retired) hints.push('Karriere beendet');
    if (player.unknown) hints.push('Keine Daten in der Datenbank');

    const seasonTiles = [
        localPdTile('Punkte', data.punkte !== null && data.punkte !== undefined ? String(data.punkte) : null, (Number(data.punkte) || 0) > 0 ? 'positive' : ''),
        localPdTile('Ø-Punkte', stats.punkteDurchschnitt ? Number(stats.punkteDurchschnitt).toFixed(1).replace('.', ',') : null),
        localPdTile('Spiele', stats.playedGames !== null && stats.playedGames !== undefined ? String(stats.playedGames) : null),
        localPdTile('Tore', stats.tore !== null && stats.tore !== undefined ? String(stats.tore) : null),
        localPdTile('Vorlagen', stats.assists !== null && stats.assists !== undefined ? String(stats.assists) : null),
        localPdTile('11 des Tages', data.elfDesSpieltages ? `${data.elfDesSpieltages} ×` : null)
    ].join('');

    const marketTiles = [
        localPdTile('Marktwert', localFmtEuroShort(wert) + ' ' + unicodeTrend(trend), trend === 'up' ? 'positive' : trend === 'down' ? 'negative' : ''),
        localPdTile('Vorheriger Wert', wertDelta !== null ? localFmtEuroShort(lastWert) : null),
        localPdTile('Realer Wert', localToLineupNumber(data.realWert) !== null ? localFmtEuroShort(data.realWert) : null),
        localPdTile('Transfermarkt', localToLineupNumber(data.transfermarktDoDe?.marktwert) !== null ? localFmtEuroShort(data.transfermarktDoDe.marktwert) : null)
    ].join('');

    const infoTiles = [
        localPdTile('Hauptposition', sd.hauptposition || player.position || null),
        localPdTile('Nationalität', sd.nationalitaet ? localEscapeHtml(sd.nationalitaet) : null),
        localPdTile('Alter', localCalcPlayerAge(sd.geburtstag)),
        localPdTile('Größe', sd.groesse ? `${localEscapeHtml(sd.groesse)} m` : null),
        localPdTile('Trikot-Nr.', localToLineupNumber(sd.trikotNummer) !== null ? String(sd.trikotNummer) : null),
        localPdTile('Fuß', sd.fuss ? localEscapeHtml(sd.fuss) : null),
        localPdTile('Länderspiele', localToLineupNumber(sd.laenderspiele) !== null ? String(sd.laenderspiele) : null),
        localPdTile('Datenstand', data.lastUpdate ? localEscapeHtml(data.lastUpdate) : null)
    ].join('');

    // Effizienz: Wert pro Punkt (Vergleichswert)
    const punkte = Number(data.punkte || 0);
    const wertProPunkt = wert !== null && punkte > 0 ? (wert / punkte) : 0;
    const effizienzTiles = [
        localPdTile('Wert pro Punkt', wertProPunkt > 0
            ? wertProPunkt >= 1000000
                ? `${(wertProPunkt / 1000000).toFixed(2).replace('.', ',')} Mio. €`
                : wertProPunkt >= 1000
                ? `${(wertProPunkt / 1000).toFixed(0).replace('.', ',')} Tsd. €`
                : `${wertProPunkt.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} €`
            : '—', wertProPunkt > 0 ? 'positive' : '')
    ].join('');

    // Marktwerte-Verlauf (Sparkline) aus MarktwerteJson
    let sparklineHtml = '';
    try {
        const mvResp = await fetch(DATA_URLS.marktwerte);
        if (mvResp.ok) {
            const mvData = await mvResp.json();
            const arr = mvData.marktwerte || mvData || [];
            const entry = arr.find(e => String(e.id || e.playerId || e.comunioPlayerId) === String(player.id));
            const vals = entry?.data?.normal?.map(e => Number(e.wert)).filter(n => Number.isFinite(n)) || [];
            if (vals.length >= 2) {
                const maxV = Math.max(...vals, 1);
                const minV = Math.min(...vals, 0);
                const range = Math.max(maxV - minV, 1);
                const w = 300, h = 60, p = 4;
                const pts = vals.map((v, i) => {
                    const x = p + (i / (vals.length - 1)) * (w - 2 * p);
                    const y = h - p - ((v - minV) / range) * (h - 2 * p);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                });
                const color = vals[vals.length - 1] >= vals[0] ? 'var(--good)' : 'var(--bad)';
                sparklineHtml = `<div class="pd-group"><div class="pd-group-title">Marktwerte-Verlauf</div><div class="pd-sparkline"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pts[pts.length - 1].split(',')[0]}" cy="${pts[pts.length - 1].split(',')[1]}" r="2.5" fill="${color}"/></svg></div></div>`;
            }
        }
    } catch (e) { /* sparkline optional */ }

    // Einzelner, breiter Marktwert-Chart mit 15/30-Tage-Umschaltung
    const chartsHtml = `
        <div class="pd-chart-single">
            <div class="pd-chart-card">
                <div class="pd-chart-card__head">
                    <div class="pd-chart-card__title">Marktwertverlauf</div>
                    <div class="pd-chart-period" role="group" aria-label="Zeitraum wählen">
                        <button type="button" class="pd-chart-period-btn pd-chart-period-btn--active" data-days="15">15 Tage</button>
                        <button type="button" class="pd-chart-period-btn" data-days="30">30 Tage</button>
                    </div>
                </div>
                <div class="pd-chart-line"><canvas class="pd-chart-canvas" id="pd-chart-marktwerte-${player.id}"></canvas></div>
                <div class="pd-chart-card__sub">Marktwertverlauf aus der Marktwerte-Datenbank</div>
            </div>
        </div>
    `;

    // Externe Links
    const extLinks = [];
    if (data?.ligainsider?.playerLink) extLinks.push(['Ligainsider', data.ligainsider.playerLink]);
    if (data?.transfermarktDoDe?.link) extLinks.push(['Transfermarkt', data.transfermarktDoDe.link]);
    if (data?.comAnalystics?.link) extLinks.push(['com-analytics', data.comAnalystics.link]);
    const linksHtml = extLinks.length
        ? `<div class="pd-group"><div class="pd-group-title">Externe Profile</div><div class="pd-links">${extLinks.map(([label, url]) => `<a class="pd-link-btn" href="${localEscapeHtml(url)}" rel="noopener" target="_blank">${localEscapeHtml(label)} ↗</a>`).join('')}</div></div>`
        : '';

    return {
        status, clubName, logoFile,
        positionBadge: `<img src="logos/${getLogoPositionFilename(player.position)}" class="pos-logo" alt="${localEscapeHtml(sd.hauptposition || player.position || '')}">`,
        statusClass: getStatusClass(status),
        seasonTiles, marketTiles, infoTiles, effizienzTiles, linksHtml, sparklineHtml, chartsHtml,
        wert, lastWert, wertDelta, trend,
        hintsHtml: hints.length ? `<div class="pd-notice">${localEscapeHtml(hints.join(' · '))}</div>` : ''
    };
}

// ---------- Rendering des Overlay-Inhalts ----------
function renderPlayerDetailHtml(player, model) {
    const { status, clubName, logoFile, positionBadge, statusClass, seasonTiles, marketTiles, infoTiles, effizienzTiles, linksHtml, sparklineHtml, chartsHtml, wert, wertDelta, trend, hintsHtml } = model;
    const trendDir = trend === 'up' ? 'trend-up' : trend === 'down' ? 'trend-down' : 'trend-eq';
    const wertDeltaHtml = wertDelta !== null
        ? ` <span class="pd-delta ${wertDelta > 0 ? 'tone-positive' : wertDelta < 0 ? 'tone-negative' : 'tone-flat'}">(${wertDelta > 0 ? '+' : wertDelta < 0 ? '−' : '±'}${localFmtEuroShort(Math.abs(wertDelta))})</span>`
        : '';
    const owner = ownersMap.get(player.id) || 'Computer';

    return `
    <div class="pd-head">
        <img class="pd-logo" src="logos/${logoFile}" alt="${localEscapeHtml(clubName)}">
        <div class="pd-head-info">
            <div class="pd-name">${localEscapeHtml(player.name)}</div>
            <div class="pd-meta">
                ${positionBadge}
                <span class="status-chip ${statusClass}">${localEscapeHtml(getStatusDisplayName(status))}</span>
                <div class="pd-club-owner">
                    <span class="pd-owner">${localEscapeHtml(owner)}</span>
                </div>
            </div>
            ${hintsHtml}
        </div>
        <div class="pd-head-actions">
            <a class="btn btn--primary" href="${getPlayerUrl(player.id)}">Spielerprofil →</a>
        </div>
    </div>
    <div class="pd-hero">
        <div class="pd-hero-value">${localFmtEuroShort(wert)} ${unicodeTrend(trend)}<span class="trend-mini ${trendDir}"></span>${wertDeltaHtml}</div>
        <div class="pd-hero-label">Marktwert</div>
    </div>
    <div class="pd-groups">
        <div class="pd-group"><div class="pd-group-title">Saison</div><div class="pd-tiles">${seasonTiles}</div></div>
        <div class="pd-group"><div class="pd-group-title">Marktwerte</div><div class="pd-tiles">${marketTiles}</div></div>
        <div class="pd-group"><div class="pd-group-title">Stammdaten</div><div class="pd-tiles">${infoTiles}</div></div>
        <div class="pd-group"><div class="pd-group-title">Effizienz</div><div class="pd-tiles">${effizienzTiles}</div></div>
        ${sparklineHtml}
        ${chartsHtml}
        ${linksHtml}
    </div>
    <div class="pd-footer">
        <a class="pd-link-btn pd-link-primary" href="${getPlayerUrl(player.id)}">Alle Details & Statistiken anzeigen →</a>
    </div>`;
}

// ---------- Chart-Initialisierung für den Spieler-Detail-Layer ----------

async function initPlayerCharts(player, model) {
    const mvCanvas = document.getElementById(`pd-chart-marktwerte-${player.id}`);
    if (!mvCanvas || typeof Chart === 'undefined') return;

    let points = [];
    try {
        const mvResp = await fetch(DATA_URLS.marktwerte);
        if (mvResp.ok) {
            const mvData = await mvResp.json();
            const arr = mvData.marktwerte || mvData || [];
            const entry = arr.find(e => String(e.id || e.playerId || e.comunioPlayerId) === String(player.id));
            const normal = entry?.data?.normal || [];
            points = normal
                .map(e => ({ date: String(e.date || ''), value: Number(e.wert) }))
                .filter(p => Number.isFinite(p.value));
        }
    } catch (e) { addDebug('Marktwerte-Chart Fehler: ' + e.message); }

    if (points.length < 2) {
        mvCanvas.parentElement.innerHTML = '<div class="pd-chart-empty muted" style="padding-top: var(--space-3); text-align: center;">Keine Marktwertdaten verfügbar.</div>';
        return;
    }

    const formatEuro = (v) => {
        if (!Number.isFinite(v)) return '—';
        if (v >= 1000000) return (v / 1000000).toFixed(2).replace('.', ',') + ' Mio. €';
        if (v >= 1000) return Math.round(v / 1000).toLocaleString('de-DE') + ' Tsd. €';
        return v.toLocaleString('de-DE') + ' €';
    };
    const shortDate = (d) => {
        const parts = String(d || '').split('.');
        return parts.length >= 3 ? `${parts[0]}.${parts[1]}.${parts[2]}` : d;
    };

    let chart = null;
    let currentDays = 15;

    const render = (days) => {
        const slice = points.slice(-days);
        const labels = slice.map(p => p.date);
        const values = slice.map(p => p.value);
        if (chart) {
            chart.destroy();
            chart = null;
        }
        chart = new Chart(mvCanvas.getContext('2d'), {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Marktwert',
                    data: values,
                    borderColor: '#0a84ff',
                    backgroundColor: 'rgba(10, 132, 255, 0.15)',
                    borderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 7,
                    pointBackgroundColor: '#0a84ff',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 1,
                    fill: true,
                    tension: 0.35
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            title: (items) => items.length ? `Datum: ${items[0].label}` : '',
                            label: (item) => `Marktwert: ${formatEuro(item.parsed.y)}`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: false,
                        grid: { color: 'rgba(255,255,255,0.05)' },
                        ticks: { color: '#b6bfcd', font: { size: 11 }, callback: (v) => formatEuro(v) }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: '#b6bfcd', font: { size: 11 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 8, callback: function (val) { return shortDate(this.getLabelForValue(val)); }
                        }
                    }
                },
                animation: { duration: 400 }
            }
        });
    };

    render(currentDays);

    // Umschaltung 15 / 30 Tage
    const wrapper = mvCanvas.closest('.pd-chart-single');
    if (wrapper) {
        const periodBtns = wrapper.querySelectorAll('.pd-chart-period-btn');
        periodBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const days = Number(btn.dataset.days) || 15;
                if (days === currentDays) return;
                currentDays = days;
                periodBtns.forEach(b => b.classList.toggle('pd-chart-period-btn--active', b === btn));
                render(currentDays);
            });
        });
    }
}

