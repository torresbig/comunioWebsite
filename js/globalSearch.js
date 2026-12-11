/**
 * Global Search Module – Cirrel Style
 * Klick auf Lupe öffnet zentrales Overlay. Initial Top 30 Spieler nach Marktwert,
 * beim Tippen werden alle Spieler durchsucht. Klick öffnet das Spielerprofil.
 * Features:
 * - 2-stufiger DB-Schalter: Standardmäßig Liga, optional Nicht in Liga
 * - Pagination: Initial 30, dann beim Scrollen/Mehr laden nachladen
 * - Zeigt Gesamtanzahl aller Spieler im Overlay
 */
(function () {
    'use strict';

    let players = [];           // Liga-Spieler
    let notInLigaPlayers = [];  // Nicht-in-Liga-Spieler
    let trendMap = new Map();
    let injuriesMap = null;
    let ownersMap = new Map();
    let isSearchOpen = false;
    let debounceTimer = null;
    let currentDbMode = 'liga'; // Standardmäßig nur Spieler aus der Liga
    let displayedCount = 30;    // Anzahl angezeigter Spieler
    const PAGE_SIZE = 30;       // Spieler pro Lade-Schritt
    let lastSearchQuery = '';   // Letzter Suchbegriff für Pagination
    let playersLoadPromise = null; // Gemeinsamer Ladevorgang, damit das Overlay keine leere Trefferliste zeigt

    let triggerBtn, layer, closeBtn, inputEl, listEl, countEl;
    let loadMoreBtn, dbSwitchContainer;

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    async function loadTrends() {
        if (typeof DATA_URLS === 'undefined' || !DATA_URLS.marktwerte) return;
        try {
            const res = await fetch(DATA_URLS.marktwerte);
            if (!res.ok) return;
            const data = await res.json();
            const arr = data.marktwerte || data || [];
            arr.forEach(entry => {
                const id = String(entry.id || entry.playerId || entry.comunioPlayerId);
                const vals = entry.values || entry.werte || [];
                if (vals.length >= 2) {
                    const cur = Number(vals[vals.length - 1]);
                    const prev = Number(vals[vals.length - 2]);
                    trendMap.set(id, cur > prev ? 'up' : cur < prev ? 'down' : null);
                }
            });
        } catch (e) {
            console.warn('[globalSearch] Marktwerte-Trend nicht ladebar:', e);
        }
    }

    async function loadInjuries() {
        if (typeof buildInjuriesMap === 'function' && window.injuriesMap && window.injuriesMap.size) {
            injuriesMap = window.injuriesMap;
            return;
        }
        if (typeof DATA_URLS === 'undefined' || !DATA_URLS.injuries) return;
        try {
            const res = await fetch(DATA_URLS.injuries);
            if (!res.ok) return;
            const data = await res.json();
            injuriesMap = buildInjuriesMap ? buildInjuriesMap(data) : null;
        } catch (e) {
            console.warn('[globalSearch] InjuriesDB nicht ladebar:', e);
        }
    }

    /**
     * Lädt Besitzerzuordnungen nur im Community-Modus.
     * Die Zuordnung wird aus PlayerToUserMap und Userdatenbank aufgelöst.
     */
    async function loadOwners() {
        if (!window.IS_COMMUNITY_MODE || !DATA_URLS.playerToUser || !DATA_URLS.users) return;

        try {
            const [ownerResponse, usersResponse] = await Promise.all([
                fetch(DATA_URLS.playerToUser),
                fetch(DATA_URLS.users)
            ]);
            if (!ownerResponse.ok || !usersResponse.ok) {
                throw new Error('Besitzerdaten konnten nicht geladen werden.');
            }

            const [ownerEntries, usersData] = await Promise.all([
                ownerResponse.json(),
                usersResponse.json()
            ]);
            const userNames = new Map();

            (Array.isArray(usersData) ? usersData : []).forEach(entry => {
                const user = entry?.user || entry;
                const name = user?.name ||
                    [user?.firstName, user?.lastName].filter(Boolean).join(' ');
                if (user?.id && name) userNames.set(String(user.id), name);
            });

            (Array.isArray(ownerEntries) ? ownerEntries : []).forEach(entry => {
                if (!entry || typeof entry !== 'object') return;
                const playerId = Object.keys(entry)[0];
                if (!playerId) return;
                const ownerId = entry[playerId];
                ownersMap.set(String(playerId), userNames.get(String(ownerId)) || 'Computer');
            });
        } catch (error) {
            console.warn('[globalSearch] Besitzer konnten nicht geladen werden:', error);
        }
    }

    async function loadNotInLigaPlayers() {
        if (typeof DATA_URLS === 'undefined' || !DATA_URLS.notInLiga) return [];
        try {
            const res = await fetch(DATA_URLS.notInLiga);
            if (!res.ok) return [];
            const data = await res.json();
            // NotInLigaDB Format: { db: { id: { data, name, id, notInLiga, retired, unknownRetired } } }
            const payload = data.db || data;
            const players = [];
            Object.entries(payload).forEach(([playerId, rawEntry]) => {
                if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) return;
                const entry = rawEntry;
                const id = String(entry.id || playerId);
                const name = entry.name || ('Spieler ' + id);
                const club = entry.data?.verein || '0';
                const position = entry.data?.position || 'Unbekannt';
                const points = entry.data?.punkte || 0;
                const value = entry.data?.wert || 0;
                
                players.push({
                    id,
                    name,
                    owner: ownersMap.get(id) || 'Computer',
                    position,
                    club,
                    points,
                    value,
                    logo: DATA_URLS.logos + getLogoFileName(club),
                    notInLiga: true,
                    retired: entry.retired === true || entry.data?.retired === true
                });
            });
            console.log('[globalSearch] Nicht-in-Liga-Spieler geladen:', players.length);
            return players;
        } catch (e) {
            console.warn('[globalSearch] NotInLigaDB nicht ladebar:', e);
            return [];
        }
    }

    function statusFor(player) {
        const id = String(player.id);
        if (!injuriesMap || !injuriesMap.has(id)) return 'ok';
        const entry = injuriesMap.get(id);
        const reason = String(entry.reason || entry.status || '').toUpperCase();
        if (reason.includes('VERLETZT') || reason.includes('GESPERRT')) return 'injured';
        if (reason.includes('AUFBAU') || reason.includes('ZWEIFELHAFT')) return 'doubtful';
        return 'ok';
    }

    function statusLabel(player) {
        const s = statusFor(player);
        if (s === 'injured') return 'verletzt';
        if (s === 'doubtful') return 'aufbau';
        return 'aktiv';
    }

    async function loadPlayers() {
        // Liga-Spieler laden
        let source = [];
        if (typeof window.allPlayers !== 'undefined' && window.allPlayers.length) {
            source = window.allPlayers;
        } else if (typeof DATA_URLS !== 'undefined' && DATA_URLS.players) {
            try {
                const res = await fetch(DATA_URLS.players);
                const data = await res.json();
                source = data.playerDB || data || [];
            } catch (e) {
                console.error('[globalSearch] Fehler beim Laden der Spielerdaten:', e);
            }
        }
        await loadOwners();

        // Falls eine andere Seite die Besitzer bereits geladen hat, deren Map übernehmen.
        if (window.globalOwnersMap instanceof Map && ownersMap.size === 0) {
            ownersMap = new Map(window.globalOwnersMap);
        }

        players = (source || []).map(p => ({
            id: String(p.id),
            owner: ownersMap.get(String(p.id)) || 'Computer',
            name: p.name || 'Unbekannt',
            position: p.data?.position || p.position || 'Unbekannt',
            club: p.data?.verein || p.club || '0',
            points: p.data?.punkte || p.points || 0,
            value: p.data?.wert || p.wert || 0,
            logo: DATA_URLS.logos + getLogoFileName(p.data?.verein || p.club || '0'),
            notInLiga: false
        }));
        console.log('[globalSearch] Liga-Spieler geladen:', players.length);

        // Nicht-in-Liga-Spieler laden
        notInLigaPlayers = await loadNotInLigaPlayers();

        await loadTrends();
        await loadInjuries();
    }

    function getCurrentPlayerPool() {
        return currentDbMode === 'notinliga' ? notInLigaPlayers : players;
    }

    function searchPlayers(query, pool = null) {
        const q = (query || '').trim().toLowerCase();
        const isNumeric = /^\d+$/.test(q);
        const searchPool = pool || getCurrentPlayerPool();

        // Numerische Eingaben werden als Spieler-ID interpretiert, nicht als Namenssuche.
        // Exakte ID-Treffer stehen vor Teiltreffern (ID beginnt mit der Eingabe).
        const results = searchPool.filter(p => {
            if (!q) return true;
            if (isNumeric) return String(p.id).startsWith(q);
            return p.name.toLowerCase().includes(q);
        });

        results.sort((a, b) => {
            if (!q) return (b.value || 0) - (a.value || 0);
            if (isNumeric) {
                const aExact = String(a.id) === q;
                const bExact = String(b.id) === q;
                if (aExact !== bExact) return aExact ? -1 : 1;

                const aIdStarts = String(a.id).startsWith(q);
                const bIdStarts = String(b.id).startsWith(q);
                if (aIdStarts !== bIdStarts) return aIdStarts ? -1 : 1;
                return a.name.localeCompare(b.name);
            }

            const aStarts = a.name.toLowerCase().startsWith(q);
            const bStarts = b.name.toLowerCase().startsWith(q);
            if (aStarts !== bStarts) return aStarts ? -1 : 1;
            return a.name.localeCompare(b.name);
        });

        return results;
    }

    function formatValue(v) {
        const n = Number(v || 0);
        if (n >= 1000000) return (n / 1000000).toFixed(2) + ' Mio.';
        if (n >= 1000) return (n / 1000).toFixed(1) + ' Tsd.';
        return n.toLocaleString('de-DE');
    }

    function formatPoints(v) {
        const n = Number(v || 0);
        if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
        return n.toLocaleString('de-DE');
    }

    function updateCountDisplay(totalCount, displayedCount) {
        if (!countEl) return;
        const pool = getCurrentPlayerPool();
        const poolName = currentDbMode === 'liga' ? 'Liga' : currentDbMode === 'notinliga' ? 'Nicht in Liga' : 'Gesamt';
        countEl.textContent = `${displayedCount} / ${totalCount} Spieler (${poolName})`;
    }

    function render(results, append = false) {
        if (!listEl) return;
        
        const pool = getCurrentPlayerPool();
        const totalCount = pool.length;
        
        if (!append) {
            listEl.innerHTML = '';
            displayedCount = 0;
        }
        
        const toRender = results.slice(displayedCount, displayedCount + PAGE_SIZE);
        
        if (!append && toRender.length === 0) {
            listEl.innerHTML = '<div style="padding:var(--space-5); color:var(--muted); text-align:center;">Keine Spieler gefunden</div>';
            updateCountDisplay(0, 0);
            return;
        }

        toRender.forEach(p => {
            const row = document.createElement('div');
            row.className = 'gs-row';
            row.setAttribute('role', 'group');
            row.setAttribute('data-player-id', p.id);
            row.tabIndex = 0;

            const trend = trendMap.get(p.id);
            const trendCls = trend === 'up' ? 'gs-trend--up' : trend === 'down' ? 'gs-trend--down' : '';
            const trendChar = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '•';
            const status = statusFor(p);
            const statusCls = status === 'injured' ? 'gs-status-dot--injured' : status === 'doubtful' ? 'gs-status-dot--doubtful' : '';
            
            // Badge für Nicht-in-Liga-Spieler
            const notInLigaBadge = p.notInLiga ? '<span class="gs-badge gs-badge--notinliga" style="background: var(--warn-soft); color: var(--warn);">Nicht in Liga</span>' : '';
            const ownerHtml = window.IS_COMMUNITY_MODE
                ? `<span class="gs-owner">Besitzer: ${escapeHtml(p.owner || 'Computer')}</span>`
                : '';
            const compareIds = window.PlayerCompare ? window.PlayerCompare.getIds() : [];
            const isCompared = compareIds.includes(String(p.id));
            const compareLimitReached = compareIds.length >= (window.PlayerCompare ? window.PlayerCompare.maxPlayers : 4);
            const compareAction = `<button type="button" class="gs-compare-toggle${isCompared ? ' is-selected' : ''}" data-player-id="${escapeHtml(p.id)}" aria-pressed="${isCompared}" aria-label="${isCompared ? 'Aus Vergleich entfernen' : 'Zum Vergleich hinzufügen'}: ${escapeHtml(p.name)}" title="${isCompared ? 'Aus Vergleich entfernen' : compareLimitReached ? 'Maximal vier Spieler vergleichbar' : 'Zum Vergleich hinzufügen'}" ${compareLimitReached && !isCompared ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${isCompared ? '<path d="m5 12 4 4L19 6"/>' : '<path d="M12 5v14M5 12h14"/>'}</svg></button>`;

            row.innerHTML = `
                <img class="gs-logo" src="${escapeHtml(p.logo)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22 viewBox=%220 0 40 40%22%3E%3Crect width=%2240%22 height=%2240%22 fill=%22%232a2a2a%22/%3E%3Ccircle cx=%2220%22 cy=%2220%22 r=%2214%22 fill=%22%23444%22/%3E%3C/svg%3E'">
                <div class="gs-info">
                    <div class="gs-name">${escapeHtml(p.name)}${p.retired ? ' <span class="muted" style="font-size:var(--fs-2xs);">(karriereende)</span>' : ''}</div>
                    ${ownerHtml}
                    <div class="gs-meta-row">
                        <span class="gs-status"><span class="gs-status-dot ${statusCls}"></span><span>${p.notInLiga ? 'Nicht in Liga' : statusLabel(p)}</span></span>
                        <span class="gs-badge">${escapeHtml(p.position)}</span>
                        ${notInLigaBadge}
                        <span class="gs-value">${formatPoints(p.points)} Pkt.</span>
                        <span class="gs-value">${formatValue(p.value)}</span>
                        <span class="gs-trend ${trendCls}" aria-label="Marktwert-Trend">${trendChar}</span>
                    </div>
                </div>
                ${compareAction}
            `;

            row.addEventListener('click', (event) => {
                if (event.target.closest('.gs-compare-toggle')) return;
                openPlayer(p.id);
            });
            row.addEventListener('keydown', e => {
                if (e.target.closest('.gs-compare-toggle')) return;
                if (e.key === 'Enter') openPlayer(p.id);
            });
            const compareButton = row.querySelector('.gs-compare-toggle');
            if (compareButton) {
                compareButton.addEventListener('click', event => {
                    event.preventDefault();
                    event.stopPropagation();
                    if (!window.PlayerCompare) return;
                    const result = window.PlayerCompare.toggle(p.id);
                    if (!result.success && result.reason === 'limit') {
                        compareButton.title = 'Maximal vier Spieler vergleichbar';
                        return;
                    }
                    updateCompareButtons();
                });
            }
            listEl.appendChild(row);
        });

        displayedCount += toRender.length;
        updateCountDisplay(totalCount, displayedCount);

        // "Mehr laden" Button anzeigen/verstecken
        if (loadMoreBtn) {
            loadMoreBtn.style.display = displayedCount < totalCount ? 'inline-flex' : 'none';
        }
    }


    /**
     * Aktualisiert ausschließlich die Vergleichsaktionen der bereits gerenderten Treffer.
     * Die Suchanfrage und der aktuelle Pagination-Stand bleiben dadurch unverändert.
     */
    function updateCompareButtons() {
        if (!window.PlayerCompare || !listEl) return;
        const ids = window.PlayerCompare.getIds();
        listEl.querySelectorAll('.gs-compare-toggle').forEach(button => {
            const selected = ids.includes(String(button.dataset.playerId));
            const limitReached = ids.length >= window.PlayerCompare.maxPlayers;
            button.classList.toggle('is-selected', selected);
            button.disabled = limitReached && !selected;
            button.setAttribute('aria-pressed', String(selected));
            button.setAttribute('aria-label', selected ? 'Aus Vergleich entfernen' : 'Zum Vergleich hinzufügen');
            button.title = selected ? 'Aus Vergleich entfernen' : limitReached ? 'Maximal vier Spieler vergleichbar' : 'Zum Vergleich hinzufügen';
            button.innerHTML = selected
                ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>'
                : '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>';
        });
    }

    function openPlayer(id) {
        closeSearch();
        // getPlayerUrl übernimmt Community-ID und den aktiven Torres-Big-Zugriff zentral.
        window.location.href = getPlayerUrl(id);
    }

    async function openSearch() {
        isSearchOpen = true;
        layer.classList.add('is-open');
        inputEl.value = '';
        inputEl.focus();
        lastSearchQuery = '';
        displayedCount = 0;

        // Die Spielerdaten werden beim Seitenstart asynchron geladen. Vor dem
        // ersten Rendern warten, damit ein früher Klick keine leere Suche zeigt.
        if (playersLoadPromise) await playersLoadPromise;
        if (!isSearchOpen) return;

        lastSearchQuery = inputEl.value.trim();
        const results = searchPlayers(lastSearchQuery);
        render(results, false);
    }

    function closeSearch() {
        isSearchOpen = false;
        layer.classList.remove('is-open');
        listEl.innerHTML = '';
        inputEl.value = '';
        displayedCount = 0;
        lastSearchQuery = '';
        const fallbackFocus = document.querySelector('#compareAddPlayer, [data-player-compare-trigger]');
        const focusTarget = triggerBtn && triggerBtn.getClientRects().length ? triggerBtn : fallbackFocus;
        if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
    }

    function setDbMode(mode) {
        currentDbMode = mode;
        // UI aktualisieren
        if (dbSwitchContainer) {
            dbSwitchContainer.querySelectorAll('.db-switch-btn').forEach(btn => {
                btn.classList.toggle('db-switch--active', btn.dataset.db === mode);
            });
        }
        // Suche neu rendern
        const results = searchPlayers(lastSearchQuery);
        render(results, false);
    }

    function initGlobalSearch() {
        triggerBtn = document.getElementById('globalSearchTrigger');
        layer = document.getElementById('globalSearchLayer');
        closeBtn = document.getElementById('globalSearchClose');
        inputEl = document.getElementById('globalSearchInput');
        listEl = document.getElementById('globalSearchList');
        countEl = document.getElementById('globalSearchCount');
        loadMoreBtn = document.getElementById('loadMoreBtn');
        dbSwitchContainer = document.getElementById('globalSearchDbSwitch');

        if (!triggerBtn || !layer || !inputEl || !listEl) {
            console.warn('[globalSearch] Elemente nicht gefunden – Suche nicht initialisiert');
            return;
        }

        playersLoadPromise = loadPlayers();
        window.addEventListener('playercomparechange', updateCompareButtons);

        triggerBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openSearch();
        });

        closeBtn.addEventListener('click', closeSearch);

        // DB-Schalter Events
        if (dbSwitchContainer) {
            dbSwitchContainer.querySelectorAll('.db-switch-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    setDbMode(btn.dataset.db);
                });
            });
        }

        // "Mehr laden" Button
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                const results = searchPlayers(lastSearchQuery);
                render(results, true); // append = true
            });
        }

        // Infinite Scroll in der Liste
        listEl.addEventListener('scroll', () => {
            if (listEl.scrollTop + listEl.clientHeight >= listEl.scrollHeight - 100) {
                if (loadMoreBtn && loadMoreBtn.style.display !== 'none') {
                    loadMoreBtn.click();
                }
            }
        });

        inputEl.addEventListener('input', () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                lastSearchQuery = inputEl.value.trim();
                const results = searchPlayers(lastSearchQuery);
                render(results, false);
            }, 150);
        });

        layer.addEventListener('click', e => {
            if (e.target === layer) closeSearch();
        });

        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && isSearchOpen) closeSearch();
            if (e.key === 'Tab' && isSearchOpen) {
                const focusable = [...layer.querySelectorAll('button, input, [tabindex="0"]')]
                    .filter(el => el.getClientRects().length && !el.disabled);
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        });

        document.addEventListener('click', e => {
            if (isSearchOpen &&
                !e.target.closest('.global-search-layer') &&
                !e.target.closest('.global-search-trigger')) {
                closeSearch();
            }
        });

        console.log('[globalSearch] Initialisiert (Standard: Liga, optional Nicht in Liga) mit Pagination');
    }

    window.GlobalSearch = {
        init: initGlobalSearch,
        open: openSearch,
        close: closeSearch
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGlobalSearch);
    } else {
        initGlobalSearch();
    }
})();
