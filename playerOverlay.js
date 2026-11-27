/**
 * Player Overlay Module - Zentraler Overlay für Spielerdetails
 * Wird auf allen Seiten eingebunden, die Spielernamen anzeigen (News, Transfers, Userübersicht, etc.)
 * 
 * Spielerlinks öffnen zuerst das Overlay; der Profil-Link darin führt zur Spielerseite.
 */

(function () {
    'use strict';

    // Interner State
    let currentPlayerId = null;
    let allPlayersCache = null;
    let clubsMapCache = new Map();
    let ownersMapCache = new Map();
    let injuriesMapCache = new Map();
    let notInLigaMapCache = new Map();
    let isInitialized = false;
    let dataPromise = null;
    let previousFocus = null;

    // DOM-Elemente (werden in initPlayerOverlay gesetzt)
    let layer = null;
    let closeBtn = null;
    let loadingEl = null;
    let contentEl = null;

    // Hilfsfunktionen
    function escapeHtml(text) {
        if (text == null) return '';
        const div = document.createElement('div');
        div.textContent = String(text);
        return div.innerHTML;
    }

    function formatEuroShort(value) {
        const amount = Number(value);
        if (!Number.isFinite(amount)) return '—';
        if (amount >= 1000000) return (amount / 1000000).toFixed(2).replace('.', ',') + ' Mio. €';
        if (amount >= 1000) return (amount / 1000).toFixed(0).replace('.', ',') + ' Tsd. €';
        return amount.toFixed(0).replace('.', ',') + ' €';
    }

    function calcAge(birthday) {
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

    function getStatusDisplayName(status) {
        const map = {
            'AKTIV': 'Aktiv',
            'VERLETZT': 'Verletzt',
            'AUFBAUTRAINING': 'Aufbautraining',
            'REHA': 'Reha',
            'NICHT_IM_KADER': 'Nicht im Kader',
            'ROTE_KARTE': 'Rote Karte',
            'GELBROTE_KARTE': 'Gelb-Rote Karte',
            'FUENFTE_GELBE_KARTE': '5. Gelbe Karte',
            'GESPERRT': 'Gesperrt',
            'SONSTIGES': 'Sonstiges',
            'NICHT_IN_LIGA': 'Nicht in Liga',
            'UNBEKANNT': 'Unbekannt'
        };
        return map[status] || status;
    }

    function getStatusClass(status) {
        const value = String(status || '').toUpperCase();
        if (!value) return '';
        if (value.includes('NICHT_IN_LIGA') || value.includes('NICHT_IM_KADER')) return 'status-nichtliga';
        if (value.includes('AKTIV')) return 'status-aktiv';
        if (value.includes('VERLETZT')) return 'status-verletzt';
        if (value.includes('AUFBAU') || value.includes('REHA')) return 'status-reha';
        if (value.includes('ROTE_KARTE') || value.includes('GELBROTE_KARTE') || value.includes('FUENFTE_GELBE_KARTE') || value.includes('GESPERRT')) return 'status-gesperrt';
        return '';
    }

    function unicodeTrend(trend) {
        if (trend === 'up') return '<span class="trend-up" aria-hidden="true">▲</span>';
        if (trend === 'down') return '<span class="trend-down" aria-hidden="true">▼</span>';
        return '<span class="trend-eq" aria-hidden="true">●</span>';
    }

    function getValueTrend(value, lastValue) {
        if (lastValue === null || lastValue === undefined || lastValue === '') return '';
        const current = Number(value);
        const previous = Number(lastValue);
        if (!Number.isFinite(current) || !Number.isFinite(previous)) return '';
        if (current > previous) return 'up';
        if (current < previous) return 'down';
        return 'eq';
    }

    // Daten laden (einmalig, dann gecached)
    async function loadPlayerData() {
        if (allPlayersCache) return allPlayersCache;
        if (!dataPromise) dataPromise = (async () => {
            const load = async url => {
                const response = await fetch(url);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json();
            };
            const [playersData, clubsData, ownersData, usersData, injuriesData, notInLigaData] = await Promise.all([
                load(DATA_URLS.players), load(DATA_URLS.clubs), load(DATA_URLS.playerToUser),
                load(DATA_URLS.users), load(DATA_URLS.injuries), load(DATA_URLS.notInLiga)
            ]);
            if (!Array.isArray(playersData.playerDB) || !Array.isArray(ownersData) || !Array.isArray(usersData)) {
                throw new Error('Unerwartetes Datenformat');
            }
            (Array.isArray(clubsData) ? clubsData : (clubsData.clubs || [])).forEach(c => clubsMapCache.set(String(c.id), c.name));
            ownersData.forEach(item => {
                const playerId = Object.keys(item)[0];
                const ownerId = item[playerId];
                ownersMapCache.set(playerId, ownerId);
            });
            const userNameMap = new Map();
            usersData.forEach(u => {
                if (u.user && u.user.id && u.user.name) userNameMap.set(String(u.user.id), u.user.name);
            });
            ownersMapCache.forEach((ownerId, playerId) => {
                const name = userNameMap.get(String(ownerId)) || 'Computer';
                ownersMapCache.set(playerId, name);
            });
            Object.entries(injuriesData.injuriedAndBannedPlayer || {}).forEach(([id, entry]) => {
                injuriesMapCache.set(String(id), entry);
            });
            Object.entries(notInLigaData.db || {}).forEach(([id, player]) => {
                notInLigaMapCache.set(String(id), { ...player, id: player.id ?? id });
            });
            allPlayersCache = playersData.playerDB;
            return allPlayersCache;
        })();
        try {
            return await dataPromise;
        } finally {
            dataPromise = null;
        }
    }

    function findPlayer(playerId) {
        return allPlayersCache.find(p => String(p.id) === String(playerId)) || notInLigaMapCache.get(String(playerId));
    }

    function getLogoFileName(clubId) {
        if (!clubId || clubId === '0') return 'unbestimmt.png';
        const mapping = {
            "3": "gladbach",
            "21": "freiburg",
            "18": "mainz",
            "92": "leipzig",
            "1": "bayern",
            "6": "werderBremen",
            "12": "wolfsburg",
            "5": "dortmund",
            "8": "leverkusen",
            "13": "koeln",
            "14": "stuttgart",
            "62": "hoffenheim",
            "68": "augsburg",
            "9": "frankfurt",
            "109": "unionBerlin",
            "110": "heidenheim",
            "25": "stpauli",
            "4": "hamburg",
            "81": "paderborn",
            "10": "schalke",
            "118": "elversberg",
        };
        return (mapping[clubId] || "unbestimmt") + ".png";
    }

    // Spieler-Detail-Modell bauen
    function buildPlayerDetailModel(player) {
        const data = player.data || {};
        const sd = data.spielerDaten || {};
        const stats = data.stats || {};

        const notInLigaEntry = notInLigaMapCache.get(String(player.id));
        const injuriesEntry = injuriesMapCache.get(String(player.id));
        let status = 'AKTIV';
        let notInLiga = false;
        let retired = false;

        if (notInLigaEntry) {
            status = 'NICHT_IN_LIGA';
            notInLiga = true;
            retired = notInLigaEntry.retired === true;
        } else if (injuriesEntry && injuriesEntry.status) {
            status = injuriesEntry.status;
        }

        const clubId = data.verein || '0';
        const clubName = notInLiga ? 'Nicht in Liga' : (clubsMapCache.get(String(clubId)) || 'Unbekannt');
        const logoFile = getLogoFileName(clubId);
        const wert = Number(data.wert);
        const lastWert = Number(data.lastWert);
        const wertDelta = (Number.isFinite(wert) && Number.isFinite(lastWert)) ? wert - lastWert : null;
        const trend = getValueTrend(data.wert, data.lastWert);

        const positionMap = {
            'TORWART': 'TW', 'ABWEHR': 'AB', 'MITTELFELD': 'MF', 'STURM': 'ST',
            'LIBERO': 'LIB', 'MANNDECKER': 'MD', 'AUSSENVERTEIDIGER': 'AV',
            'INNENVERTEIDIGER': 'IV', 'DEFENSIVES MITTELFELD': 'DM',
            'ZENTRALES MITTELFELD': 'ZM', 'OFFENSIVES MITTELFELD': 'OM',
            'FLUEGEL': 'FL', 'STUERMER': 'ST', 'HAENGENDE SPITZE': 'HS'
        };
        const positionBadge = sd.hauptposition
            ? `<span class="pd-position pd-position--${String(sd.hauptposition).toLowerCase().replace(/\s+/g, '-')}">${positionMap[sd.hauptposition.toUpperCase()] || sd.hauptposition}</span>`
            : (data.position ? `<span class="pd-position">${escapeHtml(positionMap[String(data.position).toUpperCase()] || data.position)}</span>` : '');

        const statusClass = getStatusClass(status);

        function pdTile(label, valueHtml, tone) {
            if (valueHtml === null || valueHtml === undefined || valueHtml === '' || valueHtml === '—') return '';
            return `<div class="pd-tile${tone ? ` tone-${tone}` : ''}"><small>${escapeHtml(label)}</small><b>${valueHtml}</b></div>`;
        }

        const seasonTiles = [
            pdTile('Punkte', data.punkte !== null && data.punkte !== undefined ? String(data.punkte) : null, (Number(data.punkte) || 0) > 0 ? 'positive' : ''),
            pdTile('Ø-Punkte', stats.punkteDurchschnitt ? Number(stats.punkteDurchschnitt).toFixed(1).replace('.', ',') : null),
            pdTile('Spiele', stats.playedGames !== null && stats.playedGames !== undefined ? String(stats.playedGames) : null),
            pdTile('Tore', stats.tore !== null && stats.tore !== undefined ? String(stats.tore) : null),
            pdTile('Vorlagen', stats.assists !== null && stats.assists !== undefined ? String(stats.assists) : null),
            pdTile('11 des Tages', data.elfDesSpieltages ? `${data.elfDesSpieltages} ×` : null)
        ].join('');

        const marketTiles = [
            pdTile('Marktwert', formatEuroShort(wert) + ' ' + unicodeTrend(trend), trend === 'up' ? 'positive' : trend === 'down' ? 'negative' : ''),
            pdTile('Vorheriger Wert', wertDelta !== null ? formatEuroShort(lastWert) : null),
            pdTile('Realer Wert', Number.isFinite(data.realWert) ? formatEuroShort(data.realWert) : null),
            pdTile('Transfermarkt', data.transfermarktDoDe?.marktwert !== null && data.transfermarktDoDe?.marktwert !== undefined ? formatEuroShort(data.transfermarktDoDe.marktwert) : null)
        ].join('');

        const infoTiles = [
            pdTile('Hauptposition', sd.hauptposition || player.position || null),
            pdTile('Nationalität', sd.nationalitaet ? escapeHtml(sd.nationalitaet) : null),
            pdTile('Alter', calcAge(sd.geburtstag)),
            pdTile('Größe', sd.groesse ? `${escapeHtml(sd.groesse)} m` : null),
            pdTile('Fuß', sd.fuss ? escapeHtml(sd.fuss) : null),
            pdTile('Trikot', sd.rueckennummer ? String(sd.rueckennummer) : null),
            pdTile('Länderspiele', sd.laenderspiele ? String(sd.laenderspiele) : null)
        ].join('');

        const punkte = Number(data.punkte) || 0;
        const wertNum = Number.isFinite(wert) ? wert : 0;
        const effizienz = (punkte > 0 && wertNum > 0) ? (wertNum / punkte) : null;
        const effizienzTiles = [
            pdTile('Wert pro Punkt', effizienz !== null ? formatEuroShort(effizienz) : null, effizienz !== null && effizienz < 50000 ? 'positive' : effizienz !== null && effizienz > 150000 ? 'negative' : '')
        ].join('');

        const linksHtml = `
            <div class="pd-group">
                <div class="pd-group-title">Externe Links</div>
                <div class="pd-links">
                    ${data.ligainsiderId ? `<a class="pd-link" href="https://www.ligainsider.de/spieler/${data.ligainsiderId}/" target="_blank" rel="noopener">Ligainsider ↗</a>` : ''}
                    ${data.transfermarktDoDe?.url ? `<a class="pd-link" href="${data.transfermarktDoDe.url}" target="_blank" rel="noopener">Transfermarkt ↗</a>` : ''}
                    ${data.comAnalyticsId ? `<a class="pd-link" href="https://com-analytics.de/player/${data.comAnalyticsId}" target="_blank" rel="noopener">com-analytics ↗</a>` : ''}
                </div>
            </div>
        `;

        const hints = [];
        if (notInLiga) hints.push('Nicht mehr in der Liga');
        if (retired) hints.push('Karriere beendet');
        if (player.unknown) hints.push('Keine Daten in der Datenbank');
        const hintsHtml = hints.length ? `<div class="pd-notice">${escapeHtml(hints.join(' · '))}</div>` : '';

        const owner = ownersMapCache.get(String(player.id)) || 'Computer';

        return {
            status, clubName, logoFile, positionBadge, statusClass, seasonTiles,
            marketTiles, infoTiles, effizienzTiles, linksHtml,
            sparklineHtml: '', chartsHtml: '', hintsHtml,
            wert, wertDelta, trend, owner
        };
    }

    // Overlay-HTML rendern
    function renderPlayerDetailHtml(player, model) {
        const { status, clubName, logoFile, positionBadge, statusClass, seasonTiles, marketTiles, infoTiles, effizienzTiles, linksHtml, sparklineHtml, chartsHtml, hintsHtml, wert, wertDelta, trend, owner } = model;
        const trendDir = trend === 'up' ? 'trend-up' : trend === 'down' ? 'trend-down' : 'trend-eq';
        const wertDeltaHtml = wertDelta !== null
            ? ` <span class="pd-delta ${wertDelta > 0 ? 'tone-positive' : wertDelta < 0 ? 'tone-negative' : 'tone-flat'}">(${wertDelta > 0 ? '+' : wertDelta < 0 ? '−' : '±'}${formatEuroShort(Math.abs(wertDelta))})</span>`
            : '';

        const getPlayerUrl = window.getPlayerUrl || ((id) => `player.html?id=${id}`);

        return `
        <div class="pd-head">
            <img class="pd-logo" src="logos/${logoFile}" alt="${escapeHtml(clubName)}" onerror="this.onerror=null;this.src='logos/${logoFile}'">
            <div class="pd-head-info">
                <div class="pd-name">${escapeHtml(player.name)}</div>
                <div class="pd-meta">
                    ${positionBadge}
                    <span class="status-chip ${statusClass}">${escapeHtml(getStatusDisplayName(status))}</span>
                    <div class="pd-club-owner">
                        <span class="pd-owner">Besitzer: ${escapeHtml(owner)}</span>
                    </div>
                </div>
                ${hintsHtml}
            </div>
            <div class="pd-head-actions">
                <a class="btn btn--primary" href="${getPlayerUrl(player.id)}">Spielerprofil →</a>
            </div>
        </div>
        <div class="pd-hero">
            <div class="pd-hero-value">${formatEuroShort(wert)} ${unicodeTrend(trend)}<span class="trend-mini ${trendDir}"></span>${wertDeltaHtml}</div>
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

    // Overlay öffnen
    async function openPlayerOverlay(playerId) {
        initPlayerOverlay();
        currentPlayerId = String(playerId);
        previousFocus = document.activeElement;
        layer.hidden = false;
        if (loadingEl) loadingEl.hidden = false;
        if (contentEl) { contentEl.hidden = true; contentEl.innerHTML = ''; }
        document.body.style.overflow = 'hidden';
        closeBtn?.focus();

        try {
            await loadPlayerData();
            if (currentPlayerId !== String(playerId)) return;
            const player = findPlayer(playerId);
            if (!player) throw new Error('Spieler nicht gefunden.');
            const model = buildPlayerDetailModel(player);
            if (currentPlayerId !== String(player.id)) return;
            if (loadingEl) loadingEl.hidden = true;
            if (contentEl) {
                contentEl.innerHTML = renderPlayerDetailHtml(player, model);
                contentEl.hidden = false;
            }
        } catch (e) {
            if (currentPlayerId !== String(playerId)) return;
            console.error('[playerOverlay] Fehler beim Laden der Spieler-Details:', e);
            if (loadingEl) loadingEl.hidden = true;
            if (contentEl) {
                contentEl.innerHTML = `<div class="card p-4 text-center" role="alert"><p class="muted">Spieler-Details konnten nicht geladen werden.</p></div>`;
                contentEl.hidden = false;
            }
        }
    }

    // Overlay schließen
    function closePlayerOverlay() {
        if (layer) layer.hidden = true;
        document.body.style.overflow = '';
        currentPlayerId = null;
        if (previousFocus?.isConnected) previousFocus.focus();
    }

    // Initialisierung
    function initPlayerOverlay() {
        if (isInitialized) return;
        if (typeof window.showPlayerDetailLayer === 'function') return;
        layer = document.getElementById('playerDetailLayer');
        if (!layer) {
            layer = document.createElement('div');
            layer.id = 'playerDetailLayer';
            layer.className = 'player-detail-layer';
            layer.setAttribute('role', 'dialog');
            layer.setAttribute('aria-modal', 'true');
            layer.setAttribute('aria-label', 'Spieler-Details');
            layer.hidden = true;
            layer.innerHTML = '<button type="button" class="player-detail-close" id="playerDetailClose" aria-label="Schließen">×</button><div class="player-detail-panel"><div class="player-detail-loading" id="playerDetailLoading"><div class="spinner"></div><p class="muted">Spieler-Details werden geladen…</p></div><div class="player-detail-content" id="playerDetailContent" hidden></div></div>';
            document.body.appendChild(layer);
        }
        closeBtn = document.getElementById('playerDetailClose');
        loadingEl = document.getElementById('playerDetailLoading');
        contentEl = document.getElementById('playerDetailContent');

        if (closeBtn) closeBtn.addEventListener('click', closePlayerOverlay);
        layer.addEventListener('click', (e) => { if (e.target === layer) closePlayerOverlay(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && layer && !layer.hidden) closePlayerOverlay(); });

        isInitialized = true;
        console.log('[playerOverlay] Initialisiert');
    }

    // Globales API
    window.playerOverlay = {
        initPlayerOverlay,
        openPlayerOverlay,
        closePlayerOverlay
    };

    window.openPlayerDetails = playerId => {
        if (typeof window.showPlayerDetailLayer === 'function') return window.showPlayerDetailLayer(playerId);
        return openPlayerOverlay(playerId);
    };
    document.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (!link || link.closest('#playerDetailLayer') || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const url = new URL(link.href, location.href);
        const playerId = url.searchParams.get('id');
        if (url.origin !== location.origin || !url.pathname.endsWith('/player.html') || !playerId) return;
        event.preventDefault();
        window.openPlayerDetails(playerId);
    });
    document.addEventListener('DOMContentLoaded', initPlayerOverlay);
})();
