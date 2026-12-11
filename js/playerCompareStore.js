/**
 * PlayerCompareStore – zentrale Auswahlverwaltung für den Spielervergleich.
 * Speichert ausschließlich Comunio-Spieler-IDs lokal im Browser.
 */
(function () {
    'use strict';

    const STORAGE_KEY = 'comunioUltra.playerCompare.v1';
    const MAX_PLAYERS = 4;
    let memoryIds = [];

    function normalizeIds(ids) {
        const result = [];
        (Array.isArray(ids) ? ids : []).forEach(function (id) {
            if (id === null || id === undefined || id === '') return;
            const value = String(id);
            if (!/^\d+$/.test(value) || result.includes(value)) return;
            if (result.length < MAX_PLAYERS) result.push(value);
        });
        return result;
    }

    function read() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            memoryIds = normalizeIds(raw ? JSON.parse(raw) : memoryIds);
        } catch (error) {
            memoryIds = normalizeIds(memoryIds);
        }
        return memoryIds.slice();
    }

    function write(ids) {
        memoryIds = normalizeIds(ids);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryIds));
        } catch (error) {
            // Die Auswahl bleibt für den aktuellen Seitenaufruf im Arbeitsspeicher.
            console.warn('[PlayerCompare] Lokaler Speicher nicht verfügbar:', error);
        }
        updateHeader();
        window.dispatchEvent(new CustomEvent('playercomparechange', {
            detail: { ids: memoryIds.slice(), count: memoryIds.length }
        }));
        return memoryIds.slice();
    }

    function add(id) {
        const value = String(id);
        const ids = read();
        if (ids.includes(value)) return { success: true, selected: true, ids: ids };
        if (ids.length >= MAX_PLAYERS) return { success: false, reason: 'limit', ids: ids };
        ids.push(value);
        write(ids);
        return { success: true, selected: true, ids: read() };
    }

    function remove(id) {
        const value = String(id);
        return write(read().filter(function (item) { return item !== value; }));
    }

    function toggle(id) {
        const value = String(id);
        const ids = read();
        if (ids.includes(value)) {
            return { success: true, selected: false, ids: remove(value) };
        }
        return add(value);
    }

    function clear() {
        return write([]);
    }

    function compareUrl() {
        const target = new URL('spielervergleich.html', window.location.href);
        const params = new URLSearchParams(window.location.search);
        const communityId = window.COMMUNITY_ID || params.get('communityId');
        if (communityId && /^\d+$/.test(String(communityId))) {
            target.searchParams.set('communityId', String(communityId));
        }
        if (params.get('access') === (window.ACCESS_KEY || 'torresbig')) {
            target.searchParams.set('access', window.ACCESS_KEY || 'torresbig');
        }
        return target.href;
    }

    function updateHeader() {
        const ids = read();
        document.querySelectorAll('[data-player-compare-trigger]').forEach(function (button) {
            const badge = button.querySelector('.player-compare-count');
            if (badge) {
                badge.textContent = String(ids.length);
                badge.hidden = ids.length === 0;
            }
            button.setAttribute('aria-label', 'Spielervergleich öffnen' + (ids.length ? ', ' + ids.length + ' Spieler ausgewählt' : ''));
            button.setAttribute('title', ids.length ? 'Spielervergleich (' + ids.length + ')' : 'Spielervergleich öffnen');
        });
    }

    function init() {
        updateHeader();
        document.querySelectorAll('[data-player-compare-trigger]').forEach(function (button) {
            button.addEventListener('click', function () {
                window.location.href = compareUrl();
            });
        });
        window.addEventListener('storage', function (event) {
            if (event.key === STORAGE_KEY) {
                if (event.newValue === null) {
                    memoryIds = [];
                } else {
                    try {
                        memoryIds = normalizeIds(JSON.parse(event.newValue));
                    } catch (error) {
                        memoryIds = [];
                    }
                }
                updateHeader();
                window.dispatchEvent(new CustomEvent('playercomparechange', {
                    detail: { ids: memoryIds.slice(), count: memoryIds.length }
                }));
            }
        });
    }

    window.PlayerCompare = {
        maxPlayers: MAX_PLAYERS,
        getIds: read,
        add: add,
        remove: remove,
        toggle: toggle,
        clear: clear,
        updateHeader: updateHeader,
        compareUrl: compareUrl
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
