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
    let marketValuesPromise = null;
    let marketValuesCache = null;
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
                load(DATA_URLS.players), load(DATA_URLS.clubs),
                IS_COMMUNITY_MODE ? load(DATA_URLS.playerToUser) : Promise.resolve([]),
                IS_COMMUNITY_MODE ? load(DATA_URLS.users) : Promise.resolve([]),
                load(DATA_URLS.injuries), load(DATA_URLS.notInLiga)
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


    /** Lädt die Marktwerthistorie einmalig; fehlende Daten beeinträchtigen das Overlay nicht. */
    async function loadMarketValues() {
        if (marketValuesCache) return marketValuesCache;
        if (!marketValuesPromise) marketValuesPromise = (async () => {
            const response = await fetch(DATA_URLS.marktwerte);
            if (!response.ok) throw new Error(`Marktwerte HTTP ${response.status}`);
            const payload = await response.json();
            const entries = Array.isArray(payload) ? payload : payload.marktwerte;
            if (!Array.isArray(entries)) throw new Error('Ungültiges Marktwertformat');
            marketValuesCache = entries;
            return marketValuesCache;
        })();
        try { return await marketValuesPromise; }
        finally { marketValuesPromise = null; }
    }

    /** Parst das Comunio-Datumsformat TT.MM.JJJJ. */
    function parseMarketDate(value) {
        const match = String(value || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        const date = match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])) : new Date(value);
        return Number.isFinite(date.getTime()) ? date : null;
    }

    /** Rendert die letzten 15 oder 30 gespeicherten Marktwert-Messpunkte als SVG. */
    function renderMarketValueChart(playerId, days = 15) {
        if (!marketValuesCache) return '<div class="pd-chart-empty">Marktwertverlauf konnte nicht geladen werden.</div>';
        const entry = marketValuesCache.find(item => String(item.id ?? item.playerId ?? item.comunioPlayerId) === String(playerId));
        const values = (Array.isArray(entry?.data?.normal) ? entry.data.normal : [])
            .map(item => ({ date: parseMarketDate(item.date), rawDate: item.date, value: Number(item.wert) }))
            .filter(item => item.date && Number.isFinite(item.value))
            .sort((a, b) => a.date - b.date);
        const plotted = values.slice(-days);
        if (plotted.length < 2) return '<div class="pd-chart-empty">Für diesen Zeitraum sind noch nicht genügend Marktwertdaten vorhanden.</div>';
        const width = 640, height = 190, padX = 12, padTop = 16, padBottom = 30;
        const min = Math.min(...plotted.map(v => v.value));
        const max = Math.max(...plotted.map(v => v.value));
        const range = Math.max(1, max - min);
        const x = index => padX + index * (width - 2 * padX) / Math.max(1, plotted.length - 1);
        const y = value => padTop + (max - value) * (height - padTop - padBottom) / range;
        const points = plotted.map((value, index) => [x(index), y(value.value)]);
        const line = points.map(point => point.map(number => number.toFixed(1)).join(',')).join(' ');
        const area = `M ${points[0][0].toFixed(1)} ${height-padBottom} L ${points.map(point => point.map(number => number.toFixed(1)).join(' ')).join(' L ')} L ${points.at(-1)[0].toFixed(1)} ${height-padBottom} Z`;
        const first = plotted[0], last = plotted.at(-1), change = last.value - first.value;
        const tone = change > 0 ? 'is-positive' : change < 0 ? 'is-negative' : '';
        return `<div class="pd-chart-content">
          <div class="pd-chart-summary"><span>${escapeHtml(first.rawDate)} – ${escapeHtml(last.rawDate)}</span><strong class="${tone}">${change > 0 ? '+' : change < 0 ? '−' : '±'}${formatEuroShort(Math.abs(change))}</strong></div>
          <div class="pd-market-chart"><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Marktwertentwicklung der letzten ${days} Messpunkte">
            <defs><linearGradient id="pdMarketFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#0a84ff" stop-opacity=".32"/><stop offset="100%" stop-color="#0a84ff" stop-opacity="0"/></linearGradient></defs>
            <path class="pd-chart-grid" d="M${padX} 55 H${width-padX} M${padX} 105 H${width-padX} M${padX} 155 H${width-padX}"/>
            <path d="${area}" fill="url(#pdMarketFill)"/><polyline points="${line}" fill="none" stroke="#3d9bff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="${points.at(-1)[0]}" cy="${points.at(-1)[1]}" r="5" fill="#3d9bff" stroke="var(--glass-solid)" stroke-width="3"/>
          </svg></div>
          <div class="pd-chart-foot"><span>Start: ${formatEuroShort(first.value)}</span><span>Aktuell: ${formatEuroShort(last.value)}</span></div>
        </div>`;
    }

    /**
     * Rendert die Punkte der letzten fünf Spieltage für das Spieler-Overlay.
     * Nutzt die zentrale Points-DB aus utils.js; fehlende Daten blockieren das Overlay nicht.
     * @param {string|number} playerId Comunio-Spieler-ID
     * @returns {Promise<string>} HTML-Abschnitt mit kompakter Punktehistorie
     */
    async function renderLastFivePoints(playerId) {
        try {
            if (typeof window.getPlayerSpieltagspunkte !== 'function') {
                return '<section class="pd-points-history"><div class="pd-group-title">Letzte 5 Spieltage</div><div class="pd-chart-empty">Punkteverlauf derzeit nicht verfügbar.</div></section>';
            }
            const entries = await window.getPlayerSpieltagspunkte(playerId);
            const lastFive = (Array.isArray(entries) ? entries : []).filter(entry => entry && Number.isFinite(Number(entry.points))).sort((a, b) => Number(a.key) - Number(b.key)).slice(-5);
            if (!lastFive.length) return '<section class="pd-points-history"><div class="pd-group-title">Letzte 5 Spieltage</div><div class="pd-chart-empty">Noch keine Spieltagspunkte vorhanden.</div></section>';
            const values = lastFive.map(entry => Number(entry.points));
            const max = Math.max(...values, 1), min = Math.min(...values, 0), range = Math.max(1, max - min);
            const width = 320, height = 112, baseY = 78, chartHeight = 54, gap = 12;
            const barWidth = Math.min(42, (width - 24 - gap * (lastFive.length - 1)) / lastFive.length);
            const totalWidth = lastFive.length * barWidth + (lastFive.length - 1) * gap;
            const startX = (width - totalWidth) / 2;
            const bars = lastFive.map((entry, index) => {
                const value = Number(entry.points), barHeight = Math.max(3, ((value - min) / range) * chartHeight);
                const x = startX + index * (barWidth + gap), y = baseY - barHeight, day = escapeHtml(entry.key == null ? '' : entry.key);
                return '<g><rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barWidth.toFixed(1) + '" height="' + barHeight.toFixed(1) + '" rx="4" class="pd-points-bar"><title>' + day + '. Spieltag: ' + value + ' Punkte</title></rect><text x="' + (x + barWidth / 2).toFixed(1) + '" y="96" text-anchor="middle" class="pd-points-label">' + day + '.</text><text x="' + (x + barWidth / 2).toFixed(1) + '" y="' + Math.max(12, y - 5).toFixed(1) + '" text-anchor="middle" class="pd-points-value">' + value + '</text></g>';
            }).join('');
            const total = values.reduce((sum, value) => sum + value, 0);
            return '<section class="pd-points-history" aria-label="Punkte der letzten fünf Spieltage"><div class="pd-group-title">Letzte 5 Spieltage</div><div class="pd-points-chart"><svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Punkte der letzten fünf Spieltage"><defs><linearGradient id="pd-points-gradient" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="var(--chart-bar-start)"/><stop offset="100%" stop-color="var(--chart-bar-end)"/></linearGradient></defs>' + bars + '</svg></div><div class="pd-points-foot"><span>' + lastFive.length + ' Spieltage</span><strong>' + total + ' Punkte gesamt</strong></div></section>';
        } catch (error) {
            console.warn('[playerOverlay] Punkteverlauf nicht verfügbar:', error);
            return '<section class="pd-points-history"><div class="pd-group-title">Letzte 5 Spieltage</div><div class="pd-chart-empty">Punkteverlauf konnte nicht geladen werden.</div></section>';
        }
    }

    /** Ermittelt das passende vorhandene Positionslogo. */
    function getPositionLogo(player) {
        const raw=String(player.data?.position || player.position || player.data?.spielerDaten?.hauptposition || '').toUpperCase();
        const normalized=raw==='TORWART'?'TORHÜTER':raw;
        return typeof window.getLogoPositionFilename==='function'
            ? window.getLogoPositionFilename(normalized)
            : ({STURM:'sts.png',MITTELFELD:'mits.png',ABWEHR:'defs.png',TORHÜTER:'tors.png'}[normalized] || 'ubs.png');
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

    /**
     * Rendert eine kompakte Verletzungskarte nur bei konkreten Zusatzinformationen.
     * @param {Object|null} entry Zentraler InjuriesDB-Eintrag
     * @param {string} status Aktueller Spielerstatus
     * @returns {string} HTML-Karte oder leerer String
     */
    function renderInjuryInfoCard(entry, status) {
        const normalizedStatus = String(status || '').toUpperCase();
        const injuryStatus = normalizedStatus.includes('VERLETZT') || normalizedStatus.includes('AUFBAU') || normalizedStatus.includes('REHA');
        if (!injuryStatus || !entry) return '';

        const since = entry.sinceString || '';
        const reason = entry.reason || '';
        const newsText = entry.lastNewsText || '';
        let newsUrl = '';
        try {
            const parsed = new URL(entry.lastNewsLink || '');
            if (['http:', 'https:'].includes(parsed.protocol)) newsUrl = parsed.href;
        } catch (error) {
            // Ungültige oder relative Quellenlinks werden nicht als externe Links ausgegeben.
        }
        if (!since && !reason && !newsText && !newsUrl) return '';

        const details = [
            since ? `<div class="pd-injury-detail"><small>Verletzt seit</small><strong>${escapeHtml(since)}</strong></div>` : '',
            reason ? `<div class="pd-injury-detail"><small>Grund</small><strong>${escapeHtml(reason)}</strong></div>` : '',
            newsText ? `<div class="pd-injury-news">${escapeHtml(newsText)}</div>` : ''
        ].filter(Boolean).join('');
        const link = newsUrl
            ? `<a class="pd-injury-source" href="${escapeHtml(newsUrl)}" target="_blank" rel="noopener noreferrer">Zum Originalbeitrag ↗</a>`
            : '';
        return `<section class="pd-injury-card" aria-label="Verletzungsinformationen">
            <div class="pd-injury-title">Verletzungsinformationen</div>
            <div class="pd-injury-details">${details}</div>
            ${link}
        </section>`;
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

        const positionBadge = `<img class="pd-position-logo" src="logos/${escapeHtml(getPositionLogo(player))}" alt="${escapeHtml(sd.hauptposition || player.position || 'Position unbekannt')}" title="${escapeHtml(sd.hauptposition || player.position || 'Position')}">`;

        const statusClass = getStatusClass(status);
        const injuryInfoHtml = renderInjuryInfoCard(injuriesEntry, status);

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

        const externalLinks = [];
        const ligainsiderUrl = data.ligainsider?.playerLink || data.ligainsider?.link ||
            (data.ligainsiderId ? `https://www.ligainsider.de/spieler/${data.ligainsiderId}/` : '');
        const transfermarktUrl = data.transfermarktDoDe?.link || data.transfermarktDoDe?.url || data.transfermarkt?.url || '';
        const analyticsUrl = data.comAnalystics?.link || data.comAnalytics?.link ||
            (data.comAnalyticsId ? `https://com-analytics.de/player/${data.comAnalyticsId}` : '');
        if (ligainsiderUrl) externalLinks.push(['Ligainsider', ligainsiderUrl]);
        if (transfermarktUrl) externalLinks.push(['Transfermarkt', transfermarktUrl]);
        if (analyticsUrl) externalLinks.push(['com-analytics', analyticsUrl]);
        const linksHtml = externalLinks.length ? `
            <div class="pd-group pd-external-links">
                <div class="pd-group-title">Externe Profile</div>
                <div class="pd-links">${externalLinks.map(([label, url]) => `<a class="pd-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('')}</div>
            </div>` : '';

        const hints = [];
        if (notInLiga) hints.push('Nicht mehr in der Liga');
        if (retired) hints.push('Karriere beendet');
        if (player.unknown) hints.push('Keine Daten in der Datenbank');
        const hintsHtml = hints.length ? `<div class="pd-notice">${escapeHtml(hints.join(' · '))}</div>` : '';

        const owner = ownersMapCache.get(String(player.id)) || 'Computer';

        return {
            status, clubName, logoFile, positionBadge, statusClass, seasonTiles,
            marketTiles, infoTiles, effizienzTiles, linksHtml, injuryInfoHtml,
            sparklineHtml: '', chartsHtml: '', hintsHtml,
            wert, wertDelta, trend, owner
        };
    }

    // Overlay-HTML rendern
    function renderPlayerDetailHtml(player, model) {
        const { status, clubName, logoFile, positionBadge, statusClass, seasonTiles, marketTiles, infoTiles, effizienzTiles, linksHtml, injuryInfoHtml, sparklineHtml, chartsHtml, hintsHtml, wert, wertDelta, trend, owner } = model;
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
                        <span class="pd-owner">${escapeHtml(owner)}</span>
                    </div>
                </div>
                ${hintsHtml}
            </div>
            <div class="pd-head-actions">
                <a class="btn btn--primary" href="${getPlayerUrl(player.id)}">Spielerprofil →</a>
            </div>
        </div>
        ${injuryInfoHtml}
        <div class="pd-hero">
            <div class="pd-hero-value">${formatEuroShort(wert)} ${unicodeTrend(trend)}<span class="trend-mini ${trendDir}"></span>${wertDeltaHtml}</div>
            <div class="pd-hero-label">Marktwert</div>
        </div>
        <section class="pd-market-history" aria-label="Marktwertentwicklung"><div class="pd-chart-card__head"><div class="pd-group-title">Marktwertentwicklung</div><div class="pd-chart-period" role="group" aria-label="Zeitraum wählen"><button type="button" class="pd-chart-period-btn" data-market-days="15" aria-pressed="true">15 Tage</button><button type="button" class="pd-chart-period-btn" data-market-days="30" aria-pressed="false">30 Tage</button></div></div><div class="pd-chart-render">${renderMarketValueChart(player.id, 15)}</div></section>
        <div class="pd-groups">
            <div class="pd-group"><div class="pd-group-title">Saison</div><div class="pd-tiles">${seasonTiles}</div></div>
            <div class="pd-group"><div class="pd-group-title">Marktwerte</div><div class="pd-tiles">${marketTiles}</div></div>
            <div class="pd-group"><div class="pd-group-title">Stammdaten</div><div class="pd-tiles">${infoTiles}</div></div>
            <div class="pd-group"><div class="pd-group-title">Effizienz</div><div class="pd-tiles">${effizienzTiles}</div></div>
            ${model.pointsHistoryHtml || ''}
            ${sparklineHtml}
            ${chartsHtml}
            ${linksHtml}
        </div>
`;
    }

    /**
     * Prüft den zentralen Mobile-Breakpoint des Stylesheets (max. 760 px).
     * Auf Smartphones wird das vollständige Spieler-Dashboard statt des Overlays geöffnet.
     * @returns {boolean} true, wenn die aktuelle Ansicht mobil ist
     */
    function isMobilePlayerNavigation() {
        return typeof window.matchMedia === 'function'
            && window.matchMedia('(max-width: 760px)').matches;
    }

    /** Öffnet das vollständige Spielerprofil und übernimmt Community-/Access-Parameter. */
    function navigateToPlayerProfile(playerId) {
        const target = typeof window.getPlayerUrl === 'function'
            ? window.getPlayerUrl(playerId)
            : `player.html?id=${encodeURIComponent(playerId)}`;
        window.location.assign(target);
    }

    // Overlay öffnen – mobil stattdessen direkt das vollständige Spielerprofil aufrufen.
    async function openPlayerOverlay(playerId) {
        if (isMobilePlayerNavigation() && !window.location.pathname.endsWith('/player.html')) {
            navigateToPlayerProfile(playerId);
            return;
        }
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
            try { await loadMarketValues(); } catch (marketError) { console.warn('[playerOverlay] Marktwertverlauf nicht verfügbar:', marketError); }
            if (currentPlayerId !== String(playerId)) return;
            const player = findPlayer(playerId);
            if (!player) throw new Error('Spieler nicht gefunden.');
            const model = buildPlayerDetailModel(player);
            model.pointsHistoryHtml = await renderLastFivePoints(player.id);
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
        layer.addEventListener('click', (event) => {
            if (event.target === layer) { closePlayerOverlay(); return; }
            const periodButton = event.target.closest('[data-market-days]');
            if (!periodButton || !contentEl?.contains(periodButton)) return;
            const days = Number(periodButton.dataset.marketDays);
            if (![15, 30].includes(days)) return;
            contentEl.querySelectorAll('[data-market-days]').forEach(button => {
                const active = button === periodButton;
                button.classList.toggle('pd-chart-period-btn--active', active);
                button.setAttribute('aria-pressed', String(active));
            });
            const chartTarget = contentEl.querySelector('.pd-chart-render');
            if (chartTarget) chartTarget.innerHTML = renderMarketValueChart(currentPlayerId, days);
        });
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
