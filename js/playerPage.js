"use strict";

(function () {
    const $ = id => document.getElementById(id);
    const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const num = value => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
    const decimal = value => num(typeof value === 'string' ? value.replace(',', '.') : value);
    const display = value => value === null || value === undefined || value === '' ? '—' : String(value);
    const number = value => num(value) === null ? '—' : num(value).toLocaleString('de-DE', { maximumFractionDigits: 2 });
    const money = value => num(value) === null ? '—' : `${num(value).toLocaleString('de-DE')} €`;
    const compact = value => {
        const n = num(value);
        if (n === null) return '—';
        if (Math.abs(n) >= 1000000) return `${(n / 1000000).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Mio. €`;
        return money(n);
    };
    const row = (label, value) => `<div class="player-stat-row"><span>${esc(label)}</span><strong>${esc(display(value))}</strong></div>`;
    const byId = (a, b) => String(a) === String(b);
    let model, marketChart, pointsChart, comparison = 'club', sortField = 'points', sortDirection = -1;

    function parseDate(value) {
        if (!value) return null;
        const match = String(value).match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        const date = match ? new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1])) : new Date(value);
        if (!Number.isFinite(date.getTime())) return null;
        if (match && (date.getFullYear() !== Number(match[3]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[1]))) return null;
        return date;
    }

    function age(value) {
        const birthday = parseDate(value);
        if (!birthday || birthday > new Date()) return null;
        const now = new Date();
        return now.getFullYear() - birthday.getFullYear() - (now.getMonth() < birthday.getMonth() || (now.getMonth() === birthday.getMonth() && now.getDate() < birthday.getDate()) ? 1 : 0);
    }

    async function fetchSource(key, valid) {
        const response = await fetch(DATA_URLS[key]);
        if (!response.ok) throw new Error(`${key}: HTTP ${response.status}`);
        const data = await response.json();
        if (!valid(data)) throw new Error(`${key}: unbekanntes Datenformat`);
        return data;
    }

    const validators = {
        players: data => Array.isArray(data?.playerDB),
        clubs: Array.isArray,
        users: Array.isArray,
        playerToUser: Array.isArray,
        marktwerte: Array.isArray,
        points: data => data?.pointsMap && typeof data.pointsMap === 'object',
        injuries: data => data?.injuriedAndBannedPlayer && typeof data.injuriedAndBannedPlayer === 'object',
        notInLiga: data => data?.db && typeof data.db === 'object',
        news: data => Array.isArray(data?.newsDB)
    };

    async function load() {
        const id = new URLSearchParams(location.search).get('id');
        $('playerLoading').hidden = false;
        $('playerError').hidden = true;
        $('playerContent').hidden = true;
        if (!id || !/^\d+$/.test(id)) {
            showError('Bitte eine gültige Spieler-ID in der URL angeben.');
            return;
        }
        const keys = Object.keys(validators).filter(key => IS_COMMUNITY_MODE || !['users', 'playerToUser'].includes(key));
        const results = await Promise.allSettled(keys.map(key => fetchSource(key, validators[key])));
        const sources = {};
        keys.forEach((key, index) => {
            if (results[index].status === 'fulfilled') sources[key] = results[index].value;
            else console.warn(`[Spieler-Dashboard] ${key} konnte nicht geladen werden:`, results[index].reason);
        });
        if (!sources.players) {
            showError('Die Spielerdatenbank konnte nicht geladen werden. Bitte erneut versuchen.');
            return;
        }
        const player = sources.players.playerDB.find(item => byId(item.id, id)) || sources.notInLiga?.db?.[id];
        if (!player) {
            showError(sources.notInLiga ? 'Spieler nicht gefunden.' : 'Spieler nicht gefunden; die Datenbank für ehemalige Spieler ist nicht erreichbar.');
            return;
        }
        model = { id, player, sources };
        setupPlayerCompareAction(id, player);
        $('playerLoading').hidden = true;
        $('playerContent').hidden = false;
        render();
    }

    /**
     * Fügt das aktuell geöffnete Spielerprofil zum Spielervergleich hinzu.
     * Bei einer bestehenden Auswahl kann der Nutzer ergänzen oder neu starten.
     */
    function setupPlayerCompareAction(id, player) {
        const button = $('playerAddToCompare');
        if (!button || !window.PlayerCompare) return;

        button.hidden = false;
        button.disabled = false;
        const selectedIds = window.PlayerCompare.getIds();
        const alreadySelected = selectedIds.includes(String(id));
        button.querySelector('span').textContent = alreadySelected
            ? 'Im Spielervergleich öffnen'
            : 'Diesen Spieler vergleichen';
        button.title = 'Spieler ' + (player.name || id) + ' zum Spielervergleich hinzufügen';

        button.onclick = function () {
            const currentIds = window.PlayerCompare.getIds();
            if (currentIds.includes(String(id))) {
                window.location.assign(window.PlayerCompare.compareUrl());
                return;
            }

            if (currentIds.length > 0) {
                const addToCurrent = window.confirm(
                    'Im Spielervergleich sind bereits ' + currentIds.length + ' Spieler ausgewählt.\\n\\n' +
                    'OK: ' + (player.name || 'Diesen Spieler') + ' zum bestehenden Vergleich hinzufügen.\\n' +
                    'Abbrechen: Einen neuen Vergleich nur mit diesem Spieler starten.'
                );
                if (addToCurrent) {
                    const result = window.PlayerCompare.add(id);
                    if (!result.success) {
                        window.alert('Der Vergleich enthält bereits die maximal ' + window.PlayerCompare.maxPlayers + ' Spieler. Bitte entferne zuerst einen Spieler oder starte einen neuen Vergleich.');
                        return;
                    }
                } else {
                    window.PlayerCompare.clear();
                    window.PlayerCompare.add(id);
                }
            } else {
                const result = window.PlayerCompare.add(id);
                if (!result.success) {
                    window.alert('Der Spieler konnte nicht hinzugefügt werden.');
                    return;
                }
            }

            window.location.assign(window.PlayerCompare.compareUrl());
        };
    }

    function showError(message) {
        $('playerLoading').hidden = true;
        $('playerErrorText').textContent = message;
        $('playerError').hidden = false;
    }

    function externalLink(label, raw) {
        if (!raw) return '';
        try {
            const url = new URL(raw);
            if (!['http:', 'https:'].includes(url.protocol)) return '';
            return `<a class="btn btn--ghost btn--sm" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
        } catch (error) {
            console.warn(`[Spieler-Dashboard] Ungültiger ${label}-Link`, error);
            return '';
        }
    }

    function owner(sources, id) {
        if (!sources.users || !sources.playerToUser) return 'Nicht verfügbar';
        const mapping = sources.playerToUser.find(item => item && Object.hasOwn(item, id));
        if (!mapping) return 'Computer';
        const ownerId = String(mapping[id]);
        if (ownerId === '1') return 'Computer';
        const user = sources.users.find(item => byId(item.user?.id, ownerId))?.user;
        if (!user) return `Unbekannt (${esc(ownerId)})`;
        const name = user.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || ownerId;
        const parts = String(name).trim().split(/\s+/).filter(Boolean);
        const shortName = parts.length < 2 ? name : `${parts[0]} ${Array.from(parts[parts.length - 1])[0]}.`;
        return `<a class="news-link news-link--user" href="useruebersicht.html?userId=${encodeURIComponent(ownerId)}"><span class="username-full">${esc(name)}</span><span class="username-short">${esc(shortName)}</span></a>`;
    }

    function playerStatus(id) {
        const { sources } = model;
        if (sources.notInLiga?.db?.[String(id)]) return 'NICHT_IN_LIGA';
        if (!sources.notInLiga || !sources.injuries) return 'UNBEKANNT';
        return sources.injuries.injuriedAndBannedPlayer?.[String(id)]?.status || 'AKTIV';
    }

    function positionLogo(position) {
        const label = display(position);
        const file = getLogoPositionFilename(normalizeLineupPosition(position));
        return `<img class="pos-logo" src="logos/${esc(file)}" alt="${esc(label)}" title="${esc(label)}">`;
    }

    function marketValues() {
        const entry = model.sources.marktwerte?.find(item => byId(item.id, model.id));
        return (Array.isArray(entry?.data?.normal) ? entry.data.normal : []).map(item => ({ date: parseDate(item.date), rawDate: item.date, value: num(item.wert) }))
            .filter(item => item.date && item.value !== null).sort((a, b) => a.date - b.date);
    }

    function render() {
        const { player, sources, id } = model;
        const data = player.data || {}, stats = data.stats || {}, bio = data.spielerDaten || {}, ranking = data.attribute?.ligainsiderRanking || {};
        const club = sources.clubs?.find(item => byId(item.id, data.verein));
        const injury = sources.injuries?.injuriedAndBannedPlayer?.[id];
        const status = playerStatus(id);
        const current = num(data.wert), previous = num(data.lastWert), points = num(data.punkte), games = num(stats.playedGames);
        const delta = current !== null && previous !== null ? current - previous : null;
        $('playerName').textContent = player.name || `Spieler ${id}`;
        document.title = `${player.name || 'Spieler'} – Comunio Ultra`;
        $('playerLogo').src = `logos/${getLogoFileName(String(data.verein || ''))}`;
        $('playerLogo').alt = club?.name ? `Logo ${club.name}` : '';
        // Einheitliche Statusfarben wie im zentralen Player Overlay:
        // Verletzungen und Sperren rot, Aufbautraining/Reha gelb, aktive Spieler grün.
        const normalizedStatus = String(status || '').toUpperCase();
        const isUnknownStatus = ['UNBEKANNT', 'NICHT_IN_LIGA'].includes(normalizedStatus);
        const isHardUnavailable = normalizedStatus.includes('VERLETZT') ||
            normalizedStatus.includes('GESPERRT') ||
            normalizedStatus.includes('ROTE_KARTE') ||
            normalizedStatus.includes('GELBROTE_KARTE') ||
            normalizedStatus.includes('FUENFTE_GELBE_KARTE');
        const isRehabStatus = normalizedStatus.includes('AUFBAU') || normalizedStatus.includes('REHA');
        const statusTone = normalizedStatus === 'AKTIV' ? 'badge--good' :
            isUnknownStatus ? '' : isHardUnavailable ? 'badge--bad' :
            isRehabStatus ? 'badge--warn' : 'badge--warn';

        $('playerMeta').innerHTML = `<span class="player-position">${positionLogo(data.position)}</span><span class="badge ${statusTone}" title="${esc(injury?.reason || '')}">${esc(getStatusDisplayName(status))}</span>${IS_COMMUNITY_MODE ? `<span>${owner(sources, id)}</span>` : ''}`;

        // Status als eigene Karte; Verletzungsdetails nur bei vorhandenen Daten.
        const injurySince = injury?.sinceString || '';
        const injuryReason = injury?.reason || '';
        const injuryNewsText = injury?.lastNewsText || '';
        const injuryNewsLink = injury?.lastNewsLink || '';
        const injuryDetails = [
            injurySince ? row('Verletzt seit', injurySince) : '',
            injuryReason ? row('Grund', injuryReason) : '',
            injuryNewsText ? `<div class="player-status-news">${esc(injuryNewsText)}</div>` : ''
        ].filter(Boolean).join('');
        $('playerStatusCard').innerHTML = `
            <div class="player-status-card__heading">
                <h3>Status</h3>
                <span class="badge ${statusTone}">${esc(getStatusDisplayName(status))}</span>
            </div>
            ${injuryDetails}
            ${externalLink('Originalbeitrag', injuryNewsLink)}
        `;
        $('playerLinks').innerHTML = externalLink('LigaInsider', data.ligainsider?.playerLink) + externalLink('Transfermarkt', data.transfermarktDoDe?.link) + externalLink('Com-Analytics', data.comAnalystics?.link);
        const deltaText = delta === null ? 'Vorheriger Wert nicht verfügbar' : `${delta > 0 ? '▲ +' : delta < 0 ? '▼ ' : '● '}${compact(delta)} zum Vorwert`;
        $('playerKpis').innerHTML = [
            ['Marktwert', compact(current), deltaText, delta > 0 ? 'positive' : delta < 0 ? 'negative' : ''],
            ['Saisonpunkte', number(points), 'Comunio', ''],
            ['Punkte / Einsatz', number(decimal(stats.punkteDurchschnitt)), `Statistik · Stand ${display(stats.lastUpdate)}`, ''],
            ['Einsätze', number(games), `Statistik · Stand ${display(stats.lastUpdate)}`, '']
        ].map(([label, value, hint, tone]) => `<div class="player-kpi"><span>${esc(label)}</span><strong>${esc(value)}</strong><small class="${tone}">${esc(hint)}</small></div>`).join('');
        $('playerSummary').innerHTML = row('Punkte letzte Saison', number(data.lastSeasonPoints)) + row('Elf des Tages', number(data.elfDesSpieltages)) + row('LigaInsider Rang', number(ranking.rang)) + row('LigaInsider Ø-Note', number(ranking.durchschnittsnote)) + row('Datenstand', data.lastUpdate);
        $('playerBio').innerHTML = row('Nationalität', bio.nationalitaet) + row('Alter', age(bio.geburtstag)) + row('Geburtstag', bio.geburtstag) + row('Größe', bio.groesse ? `${bio.groesse} m` : null) + row('Fuß', bio.fuss) + row('Trikotnummer', bio.trikotNummer) + row('Hauptposition', bio.hauptposition) + row('Nebenpositionen', Array.isArray(bio.nebenpositionen) ? bio.nebenpositionen.join(', ') : null) + row('Länderspiele', number(bio.laenderspiele));
        $('seasonStats').innerHTML = row('Einsätze', number(stats.playedGames)) + row('Bewertete Spiele', number(stats.ratedGames)) + row('Tore', number(stats.tore)) + row('Ø-Note', stats.notenDurchschnitt) + row('Ø-Punkte', stats.punkteDurchschnitt) + row('Gelbe Karten', number(stats.gelbekarten)) + row('Gelb-Rote Karten', number(stats.gelbrotekarten)) + row('Rote Karten', number(stats.rotekarten)) + row('Datenstand', stats.lastUpdate);
        $('marketStats').innerHTML = row('Comunio aktuell', money(current)) + row('Comunio vorher', money(previous)) + row('Realer Wert', money(data.realWert)) + row('Transfermarkt', money(data.transfermarktDoDe?.marktwert)) + row('Wert / Punkt', points > 0 && current !== null ? money(Math.round(current / points)) : '—');
        $('rankingStats').innerHTML = row('Rang', number(ranking.rang)) + row('Punkte', number(ranking.punkte)) + row('Bewertete Einsätze', number(ranking.einsaetzeBewertet)) + row('Ø-Note', number(ranking.durchschnittsnote)) + row('Ø-Minuten', number(ranking.durchschnittsminuten)) + row('Ø-Punkte', number(ranking.durchschnittspunkte)) + row('Datenstand', ranking.lastUpdate);
        renderMarket(0);
        renderPoints();
        renderHistory();
        renderComparison();
    }

    function makeChart(canvas, type, labels, values, label) {
        if (typeof Chart === 'undefined') return null;
        const tickColor = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
        try {
            return new Chart(canvas, {
                type,
                data: { labels, datasets: [{
                    label,
                    data: values,
                    borderColor: '#0a84ff',
                    backgroundColor: type === 'line' ? 'rgba(10,132,255,.15)' : (context) => {
                        // Balken erhalten den einheitlichen Theme-Verlauf von unten nach oben.
                        const styles = getComputedStyle(document.documentElement);
                        const start = styles.getPropertyValue('--chart-bar-start').trim() || '#3d9bff';
                        const end = styles.getPropertyValue('--chart-bar-end').trim() || '#30d1a0';
                        const chart = context.chart;
                        const area = chart.chartArea;
                        if (!area) return start;
                        const gradient = chart.ctx.createLinearGradient(0, area.bottom, 0, area.top);
                        gradient.addColorStop(0, start);
                        gradient.addColorStop(1, end);
                        return gradient;
                    },
                    fill: type === 'line',
                    tension: .3,
                    pointRadius: type === 'line' ? 0 : 2
                }] },
                options: { locale: 'de-DE', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: tickColor, maxTicksLimit: 8 }, grid: { display: false } }, y: { ticks: { color: tickColor }, grid: { color: 'rgba(150,160,180,.15)' } } } }
            });
        } catch (error) {
            console.warn('[Spieler-Dashboard] Diagramm konnte nicht erstellt werden:', error);
            return null;
        }
    }

    function renderMarket(days) {
        if (marketChart) marketChart.destroy();
        const values = marketValues();
        const last = values.at(-1)?.date;
        const filtered = days && last ? values.filter(item => item.date >= new Date(last.getTime() - days * 86400000)) : values;
        $('marketChartStatus').textContent = !model.sources.marktwerte ? 'Marktwertdaten konnten nicht geladen werden.' : !filtered.length ? 'Keine Marktwertdaten vorhanden.' : typeof Chart === 'undefined' ? 'Diagramm nicht verfügbar; die Daten stehen in der Tabelle.' : '';
        $('marketChart').parentElement.hidden = !filtered.length || typeof Chart === 'undefined';
        $('marketTable').innerHTML = filtered.length ? `<table class="table"><thead><tr><th>Datum</th><th>Marktwert</th></tr></thead><tbody>${filtered.slice().reverse().map(item => `<tr><td>${esc(item.rawDate)}</td><td>${esc(money(item.value))}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Keine Daten vorhanden.</p>';
        if (filtered.length) {
            marketChart = makeChart($('marketChart'), 'line', filtered.map(item => item.rawDate), filtered.map(item => item.value), 'Marktwert (€)');
            if (!marketChart) {
                $('marketChart').parentElement.hidden = true;
                $('marketChartStatus').textContent = 'Diagramm nicht verfügbar; die Daten stehen in der Tabelle.';
            }
        }
    }

    function renderPoints() {
        if (pointsChart) pointsChart.destroy();
        const entries = model.sources.points ? getPointsEntriesForPlayer(model.sources.points, model.id).sort((a, b) => Number(a.key) - Number(b.key)) : [];
        model.pointEntries = entries;
        $('pointsStatus').textContent = !model.sources.points ? 'Spieltagspunkte konnten nicht geladen werden.' : !entries.length ? 'Keine Spieltagspunkte vorhanden.' : typeof Chart === 'undefined' ? 'Diagramm nicht verfügbar; die Daten stehen in der Tabelle.' : '';
        $('pointsChart').parentElement.hidden = !entries.length || typeof Chart === 'undefined';
        const orderedEntries = entries.slice().reverse();
        const desktopTable = entries.length ? `<table class="table player-points-desktop"><thead><tr><th>Spieltag</th><th>Punkte</th><th>Minuten</th><th>Note</th><th>Tore</th><th>Vorlagen</th><th>Karten (G / GR / R)</th><th>xG</th></tr></thead><tbody>${orderedEntries.map(e => `<tr><td data-label="Spieltag">${esc(e.key)}</td><td data-label="Punkte">${esc(number(e.points))}</td><td data-label="Minuten">${esc(number(getLineupEinsatzzeit(e)))}</td><td data-label="Note">${esc(formatLineupRating(e.rating))}</td><td data-label="Tore">${esc(number(e.tore))}</td><td data-label="Vorlagen">${esc(number(e.goalAssists))}</td><td data-label="Karten (G / GR / R)">${esc([number(e.gelbekarten), number(e.gelbrotekarten), number(e.rotekarten)].join(' / '))}</td><td data-label="xG">${esc(number(e.xgoals))}</td></tr>`).join('')}</tbody></table>` : '';
        const mobileList = entries.length ? `<div class="player-points-mobile-list">${orderedEntries.map(e => {
            const points = num(e.points);
            const pointsTone = points === null ? 'neutral' : points >= 8 ? 'good' : points <= 0 ? 'bad' : 'neutral';
            const goals = num(e.tore) || 0, assists = num(e.goalAssists) || 0;
            const yellow = num(e.gelbekarten) || 0, secondYellow = num(e.gelbrotekarten) || 0, red = num(e.rotekarten) || 0;
            const actions = [
                goals > 0 ? `<span class="player-points-event player-points-event--goal">⚽ ${goals} ${goals === 1 ? 'Tor' : 'Tore'}</span>` : '',
                assists > 0 ? `<span class="player-points-event player-points-event--assist">↗ ${assists} ${assists === 1 ? 'Vorlage' : 'Vorlagen'}</span>` : '',
                yellow > 0 ? `<span class="player-points-card player-points-card--yellow" title="Gelbe Karten">🟨 ${yellow}</span>` : '',
                secondYellow > 0 ? `<span class="player-points-card player-points-card--second-yellow" title="Gelb-Rote Karten">🟧 ${secondYellow}</span>` : '',
                red > 0 ? `<span class="player-points-card player-points-card--red" title="Rote Karten">🟥 ${red}</span>` : ''
            ].filter(Boolean).join('');
            const hasRed = red > 0 || secondYellow > 0;
            return `<article class="player-points-matchday${hasRed ? ' has-red-card' : ''}">
                <div class="player-points-matchday-head">
                    <span class="player-points-matchday-label">Spieltag <strong>${esc(e.key)}</strong></span>
                    <span class="player-points-score player-points-score--${pointsTone}">${esc(number(e.points))} <small>Punkte</small></span>
                </div>
                <div class="player-points-matchday-meta">
                    <span><small>Minuten</small><strong>${esc(number(getLineupEinsatzzeit(e)))}</strong></span>
                    <span><small>Note</small><strong>${esc(formatLineupRating(e.rating))}</strong></span>
                    <span><small>xG</small><strong>${esc(number(e.xgoals))}</strong></span>
                </div>
                ${actions ? `<div class="player-points-events">${actions}</div>` : '<div class="player-points-no-events">Keine Tore oder Karten</div>'}
            </article>`;
        }).join('')}</div>` : '';
        $('pointsTable').innerHTML = desktopTable + mobileList;
        if (entries.length) {
            pointsChart = makeChart($('pointsChart'), 'bar', entries.map(e => e.key), entries.map(e => num(e.points)), 'Punkte');
            if (!pointsChart) {
                $('pointsChart').parentElement.hidden = true;
                $('pointsStatus').textContent = 'Diagramm nicht verfügbar; die Daten stehen in der Tabelle.';
            }
        }
    }

    function eventText(item) {
        if (typeof item.text !== 'string') return display(item.text);
        if (!item.text.trim().startsWith('{')) return item.text;
        try {
            const data = JSON.parse(item.text);
            if (item.art === 'VEREINSWECHSEL') return `Vereinswechsel: ${display(data.oldClub)} → ${display(data.newClub)}`;
            if (item.art === 'POSITIONSWECHSEL') return `Positionswechsel: ${display(data.oldPos)} → ${display(data.newPos)}`;
            return item.art || 'Ereignis';
        } catch (error) {
            console.warn('[Spieler-Dashboard] Ereignis konnte nicht gelesen werden:', error);
            return item.text;
        }
    }

    function transferParticipant(value, userId) {
        const id = String(userId ?? value ?? '');
        if (id === '1' || value === 'Computer') return 'Computer';
        if (userId && value && !/^\d+$/.test(String(value))) return value;
        const user = model.sources.users?.find(item => byId(item.user?.id, id))?.user;
        return user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(' ') || display(value ?? userId);
    }

    function renderTransfers(events) {
        if (!model.sources.news) return '<p class="muted">Transfers konnten nicht geladen werden.</p>';
        if (!events.length) return '<p class="muted">Keine Transfers vorhanden.</p>';
        const transfers = events.map(item => {
            try {
                const data = JSON.parse(item.text);
                if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Ungültiges Transferformat');
                return { item, data };
            } catch (error) {
                console.warn('[Spieler-Dashboard] Transfer konnte nicht gelesen werden:', error);
                return { item, data: null };
            }
        });
        const cancelled = new Set(transfers.filter(t => t.item.art === 'TRANSFER_STORNO' && t.data?.origTransferId != null).map(t => String(t.data.origTransferId)));
        return `<table class="table player-transfer-table"><thead><tr><th>Datum</th><th>Art</th><th>Verkäufer</th><th>Käufer</th><th>Preis</th><th>Marktwert beim Transfer</th></tr></thead><tbody>${transfers.map(({ item, data }) => {
            const label = item.art === 'TRANSFER_STORNO' ? 'Storno' : item.art === 'OWNERCHANGE' ? 'Besitzerwechsel' : cancelled.has(String(item.id)) ? 'Transfer · storniert' : 'Transfer';
            if (!data) return `<tr><td data-label="Datum">${esc(display(item.date))}</td><td data-label="Art">${esc(label)}</td><td colspan="4">Transferdaten nicht lesbar: ${esc(display(item.text))}</td></tr>`;
            return `<tr><td data-label="Datum">${esc(display(item.date))}</td><td data-label="Art">${esc(label)}</td><td data-label="Verkäufer">${esc(transferParticipant(data.seller, data.sellerId))}</td><td data-label="Käufer">${esc(transferParticipant(data.buyer, data.buyerId))}</td><td data-label="Preis">${esc(money(data.price))}</td><td data-label="Marktwert beim Transfer">${esc(money(data.playerValue))}</td></tr>`;
        }).join('')}</tbody></table>`;
    }

    function renderHistory() {
        const { player, sources, id } = model;
        const history = (Array.isArray(player.data?.historicalPoints) ? player.data.historicalPoints : []).flatMap(item => Object.entries(item)).sort((a, b) => Number(b[0]) - Number(a[0]));
        $('seasonHistory').innerHTML = history.length ? history.map(([year, points]) => row(year, `${number(points)} Punkte`)).join('') : '<p class="muted">Keine Saisonhistorie vorhanden.</p>';
        const injuries = Array.isArray(sources.injuries?.history?.[id]) ? sources.injuries.history[id] : [];
        $('injuryHistory').innerHTML = !sources.injuries ? '<p class="muted">Verletzungsdaten konnten nicht geladen werden.</p>' : injuries.length ? injuries.slice().sort((a, b) => (parseDate(b.statusChangeTimestamp || b.statusChangeString)?.getTime() || 0) - (parseDate(a.statusChangeTimestamp || a.statusChangeString)?.getTime() || 0)).map(item => `<div class="player-event"><strong>${esc(getStatusDisplayName(item.status))}</strong><small>${esc(item.statusChangeString || 'Datum unbekannt')}</small><span>${esc(item.reason || item.lastNewsText || '—')}</span>${externalLink('Beitrag', item.lastNewsLink)}</div>`).join('') : '<p class="muted">Keine Verletzungs- oder Sperrenhistorie vorhanden.</p>';
        const events = (sources.news?.newsDB || []).flatMap(day => (Array.isArray(day.news) ? day.news : []).filter(item => byId(item.playerId, id) && (IS_COMMUNITY_MODE || !['TRANSFER', 'TRANSFER_STORNO', 'OWNERCHANGE', 'USERPOINTS'].includes(item.art))).map(item => ({ ...item, date: item.date || day.date }))).sort((a, b) => (parseDate(b.date)?.getTime() || 0) - (parseDate(a.date)?.getTime() || 0));
        const transferTypes = IS_COMMUNITY_MODE ? ['TRANSFER', 'TRANSFER_STORNO', 'OWNERCHANGE'] : [];
        const otherEvents = events.filter(item => !transferTypes.includes(item.art));
        $('transferHistory').innerHTML = renderTransfers(events.filter(item => transferTypes.includes(item.art)));
        $('newsHistory').innerHTML = !sources.news ? '<p class="muted">Ereignisse konnten nicht geladen werden.</p>' : otherEvents.length ? otherEvents.map(item => `<div class="player-event"><strong>${esc(item.art || 'Ereignis')}</strong><small>${esc(item.date || 'Datum unbekannt')}</small><span>${esc(eventText(item))}</span></div>`).join('') : '<p class="muted">Keine weiteren Ereignisse vorhanden.</p>';
    }

    /**
     * Rendert den Positionsvergleich.
     * Desktop behält die vollständige Tabelle; mobil wird eine eigene,
     * zweispaltige Zeilenansicht mit gestapelten Marktwerten ausgegeben.
     */
    function renderComparison() {
        const { player, sources, id } = model;
        const position = normalizeLineupPosition(player.data?.position);
        const clubId = player.data?.verein;
        if (!position || (comparison === 'club' && !clubId)) {
            $('comparisonStatus').textContent = 'Position oder Verein für diesen Vergleich nicht verfügbar.';
            $('comparisonTable').innerHTML = '';
            return;
        }

        const pool = new Map(sources.players.playerDB.map(p => [String(p.id), p]));
        if (sources.notInLiga) Object.entries(sources.notInLiga.db).forEach(([key, p]) => {
            if (!pool.has(key)) pool.set(key, p);
        });

        const list = [...pool.values()].filter(p =>
            normalizeLineupPosition(p.data?.position) === position &&
            (comparison === 'league' || byId(p.data?.verein, clubId)) &&
            (comparison !== 'league' || !sources.notInLiga?.db?.[String(p.id)] || byId(p.id, id))
        );

        const value = (p, key) => {
            const data = p.data || {};
            const games = num(data.stats?.playedGames);
            const points = num(data.punkte);
            return ({
                status: getStatusDisplayName(playerStatus(p.id)),
                name: p.name || '',
                club: sources.clubs?.find(c => byId(c.id, data.verein))?.name || '',
                points,
                games,
                average: decimal(data.stats?.punkteDurchschnitt),
                value: num(data.wert),
                realValue: num(data.realWert)
            })[key];
        };

        list.sort((a, b) => {
            const av = value(a, sortField), bv = value(b, sortField);
            if (av === null || av === '') return bv === null || bv === '' ? 0 : 1;
            if (bv === null || bv === '') return -1;
            return (typeof av === 'string' ? av.localeCompare(bv, 'de') : av - bv) * sortDirection;
        });

        $('comparisonStatus').textContent =
            !sources.notInLiga && comparison === 'league'
                ? 'Nicht-in-Liga-Status nicht verfügbar; Vergleich kann ehemalige Spieler enthalten.'
                : !sources.clubs ? 'Vereinsnamen konnten nicht geladen werden.'
                : !list.length ? 'Keine vergleichbaren Spieler vorhanden.'
                : `${list.length} Spieler`;

        const columns = [['status', 'Status'], ['name', 'Spieler'], ['club', 'Verein'], ['points', 'Punkte'], ['games', 'Einsätze'], ['average', 'Pkt. / Einsatz'], ['value', 'Marktwert'], ['realValue', 'Realer Marktwert']];
        const tableHtml = list.length ? `<table class="table player-comparison-table">
            <thead><tr>${columns.map(([key, label]) => `<th aria-sort="${sortField === key ? (sortDirection === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" class="player-sort" data-sort="${key}">${esc(label)}${sortField === key ? (sortDirection === 1 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead>
            <tbody>${list.map(p => {
                const status = playerStatus(p.id), statusLabel = getStatusDisplayName(status);
                const dot = status === 'AKTIV' ? 'aktiv' : status === 'UNBEKANNT' ? 'unbekannt' : status === 'NICHT_IN_LIGA' ? 'notinliga' : status === 'AUFBAUTRAINING' || status === 'AUFBAU' ? 'aufbau' : 'verletzt';
                const clubName = value(p, 'club');
                return `<tr${byId(p.id, id) ? ' class="player-comparison-current"' : ''}>
                    <td data-label="Status"><span class="player-comparison-status" title="${esc(sources.injuries?.injuriedAndBannedPlayer?.[String(p.id)]?.reason || statusLabel)}"><span class="status-dot status-dot--${dot}" aria-hidden="true"></span>${esc(statusLabel)}</span></td>
                    <td data-label="Spieler"><span class="player-comparison-name"><img class="club-logo" src="logos/${esc(getLogoFileName(String(p.data?.verein || '')))}" alt="" title="${esc(display(clubName))}"><span class="player-comparison-identity"><a class="news-link news-link--player" href="${esc(getPlayerUrl(p.id))}">${esc(p.name || 'Unbekannt')}</a>${byId(p.id, id) ? ' (aktuell)' : ''}</span></span></td>
                    <td data-label="Verein">${esc(display(clubName))}</td>
                    <td data-label="Punkte">${esc(number(value(p, 'points')))}</td>
                    <td data-label="Einsätze">${esc(number(value(p, 'games')))}</td>
                    <td data-label="Pkt. / Einsatz">${esc(number(value(p, 'average')))}</td>
                    <td data-label="Marktwert" class="player-comparison-market-value">${esc(compact(value(p, 'value')))}</td>
                    <td data-label="Realer Marktwert">${esc(compact(value(p, 'realValue')))}</td>
                </tr>`;
            }).join('')}</tbody></table>` : '';

        const mobileHtml = list.length ? `<div class="player-comparison-mobile">
            <div class="player-comparison-mobile-sort" aria-label="Vergleich sortieren">
                <span>Sortieren:</span>
                ${[['points', 'Punkte'], ['value', 'Comunio'], ['realValue', 'Real']].map(([key, label]) =>
                    `<button type="button" class="player-comparison-sort-chip${sortField === key ? ' is-active' : ''}" data-sort="${key}" aria-pressed="${sortField === key}">${label}${sortField === key ? (sortDirection === 1 ? ' ↑' : ' ↓') : ''}</button>`
                ).join('')}
            </div>
            <div class="player-comparison-mobile-list">
                ${list.map(p => {
                    const status = playerStatus(p.id), statusLabel = getStatusDisplayName(status);
                    const dot = status === 'AKTIV' ? 'aktiv' : status === 'UNBEKANNT' ? 'unbekannt' : status === 'NICHT_IN_LIGA' ? 'notinliga' : status === 'AUFBAUTRAINING' || status === 'AUFBAU' ? 'aufbau' : 'verletzt';
                    const data = p.data || {};
                    const currentValue = num(data.wert);
                    const previousValue = num(data.lastWert);
                    const trend = currentValue === null || previousValue === null ? '' : currentValue > previousValue ? 'up' : currentValue < previousValue ? 'down' : 'eq';
                    const trendIcon = trend === 'up' ? '▲' : trend === 'down' ? '▼' : trend === 'eq' ? '●' : '';
                    const trendLabel = trend === 'up' ? 'Marktwert gestiegen' : trend === 'down' ? 'Marktwert gefallen' : trend === 'eq' ? 'Marktwert unverändert' : 'Keine Trenddaten';
                    const clubName = value(p, 'club');
                    return `<article class="player-comparison-mobile-row${byId(p.id, id) ? ' is-current' : ''}">
                        <div class="player-comparison-mobile-status" title="${esc(sources.injuries?.injuriedAndBannedPlayer?.[String(p.id)]?.reason || statusLabel)}"><span class="status-dot status-dot--${dot}" aria-hidden="true"></span></div>
                        <div class="player-comparison-mobile-player">
                            <img class="club-logo" src="logos/${esc(getLogoFileName(String(data.verein || '')))}" alt="" title="${esc(display(clubName))}">
                            <div class="player-comparison-mobile-identity">
                                <a class="news-link news-link--player" href="${esc(getPlayerUrl(p.id))}">${esc(p.name || 'Unbekannt')}</a>
                                <span class="player-comparison-mobile-points">${esc(number(value(p, 'points')))} Punkte</span>
                            </div>
                        </div>
                        <div class="player-comparison-mobile-values">
                            <div class="player-comparison-mobile-comunio" title="${esc(trendLabel)}">
                                <span class="player-comparison-mobile-value-label">Comunio</span>
                                <strong>${esc(compact(currentValue))}</strong>
                                ${trendIcon ? `<span class="player-comparison-trend player-comparison-trend--${trend}" aria-label="${esc(trendLabel)}">${trendIcon}</span>` : ''}
                            </div>
                            <div class="player-comparison-mobile-real">
                                <span>Real</span><span>${esc(compact(value(p, 'realValue')))}</span>
                            </div>
                        </div>
                    </article>`;
                }).join('')}
            </div>
        </div>` : '';

        $('comparisonTable').innerHTML = tableHtml + mobileHtml;
    }

    function selectTab(tab, focus) {
        const tabs = [...document.querySelectorAll('.player-tabs [role="tab"]')];
        tabs.forEach(button => {
            const active = button === tab;
            button.setAttribute('aria-selected', String(active));
            button.tabIndex = active ? 0 : -1;
            $(button.getAttribute('aria-controls')).hidden = !active;
        });
        if (focus) tab.focus();
        if (tab.id === 'tab-performance' && pointsChart) pointsChart.resize();
    }

    document.addEventListener('DOMContentLoaded', () => {
        // Möglichst zur tatsächlich vorherigen App-Seite zurückkehren.
        // Bei direktem Aufruf oder externem Referrer dient playerDb.html als Fallback.
        const backButton = $('playerBackButton');
        if (backButton) {
            backButton.addEventListener('click', () => {
                let canReturnToPreviousPage = false;
                try {
                    canReturnToPreviousPage = Boolean(
                        document.referrer
                        && new URL(document.referrer).origin === window.location.origin
                        && window.history.length > 1
                    );
                } catch (error) {
                    canReturnToPreviousPage = false;
                }

                if (canReturnToPreviousPage) {
                    window.history.back();
                    return;
                }

                const fallbackUrl = new URL('playerDb.html', window.location.href);
                const currentParams = new URLSearchParams(window.location.search);
                ['communityId', 'access'].forEach(parameter => {
                    const value = currentParams.get(parameter);
                    if (value) fallbackUrl.searchParams.set(parameter, value);
                });
                window.location.assign(fallbackUrl.href);
            });
        }

        $('playerRetry').addEventListener('click', load);
        document.querySelectorAll('.player-tabs [role="tab"]').forEach((tab, index, tabs) => {
            tab.addEventListener('click', () => selectTab(tab, false));
            tab.addEventListener('keydown', event => {
                let next;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = tabs.length - 1;
                else return;
                event.preventDefault();
                selectTab(tabs[next], true);
            });
        });
        document.querySelectorAll('[data-days]').forEach(button => button.addEventListener('click', () => {
            document.querySelectorAll('[data-days]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
            renderMarket(Number(button.dataset.days));
        }));
        document.querySelectorAll('[data-comparison]').forEach(button => button.addEventListener('click', () => {
            comparison = button.dataset.comparison;
            document.querySelectorAll('[data-comparison]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
            renderComparison();
        }));
        window.addEventListener('themeChanged', () => {
            const color = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
            [marketChart, pointsChart].filter(Boolean).forEach(chart => {
                chart.options.scales.x.ticks.color = color;
                chart.options.scales.y.ticks.color = color;
                chart.update('none');
            });
        });
        $('comparisonTable').addEventListener('click', event => {
            const button = event.target.closest('[data-sort]');
            if (!button) return;
            sortDirection = sortField === button.dataset.sort ? -sortDirection : (['status', 'name', 'club', 'position'].includes(button.dataset.sort) ? 1 : -1);
            sortField = button.dataset.sort;
            renderComparison();
            $('comparisonTable').querySelector(`[data-sort="${sortField}"]`)?.focus();
        });
        load();
    });
})();
