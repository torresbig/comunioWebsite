/**
 * PlayerComparePage – Darstellung und Auswertung des Mehrspieler-Vergleichs.
 * Nutzt ausschließlich die vorhandenen Comunio-JSON-Daten und Chart.js.
 */
(function () {
    'use strict';

    const $ = function (id) { return document.getElementById(id); };
    const PLAYER_COLORS = ['--c1', '--c2', '--c3', '--c4'];
    let sourceData = null;
    let radarChart = null;
    let matchdayChart = null;

    function escapeHtml(value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function numberValue(value) {
        if (value === null || value === undefined || value === '') return null;
        const parsed = typeof value === 'string'
            ? Number(value.replace(/\s/g, '').replace(',', '.'))
            : Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }

    function formatNumber(value, digits) {
        if (value === null || value === undefined || !Number.isFinite(Number(value))) return '–';
        return Number(value).toLocaleString('de-DE', {
            minimumFractionDigits: digits === undefined ? 0 : digits,
            maximumFractionDigits: digits === undefined ? 1 : digits
        });
    }

    function formatMoney(value) {
        const amount = numberValue(value);
        return amount === null ? '–' : amount.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
    }

    async function fetchJson(url, label) {
        if (!url) return null;
        const response = await fetch(url);
        if (!response.ok) throw new Error(label + ' konnte nicht geladen werden (' + response.status + ').');
        return response.json();
    }

    function playerId(value) {
        return String(value === null || value === undefined ? '' : value);
    }

    function entriesForPlayer(pointsDb, id) {
        if (typeof window.getPointsEntriesForPlayer === 'function') {
            return window.getPointsEntriesForPlayer(pointsDb, id);
        }
        const map = pointsDb && pointsDb.pointsMap ? pointsDb.pointsMap : pointsDb;
        const found = map && (map[playerId(id)] || map[Number(id)]);
        if (Array.isArray(found)) return found;
        if (!found || typeof found !== 'object') return [];
        return Object.keys(found).map(function (key) {
            const entry = found[key];
            return entry && typeof entry === 'object'
                ? Object.assign({ key: key }, entry)
                : null;
        }).filter(Boolean);
    }

    function getStatus(id, injuries, notInLiga) {
        // Die zentrale Statuslogik aus utils.js hat Vorrang, damit die
        // Vergleichsansicht dieselben Regeln wie Spielerdatenbank und Profil nutzt.
        if (typeof window.getPlayerStatus === 'function') return window.getPlayerStatus(id);
        const outside = notInLiga && notInLiga.db && notInLiga.db[playerId(id)];
        if (outside) return 'NICHT_IN_LIGA';
        const entry = injuries && injuries.injuriedAndBannedPlayer
            ? injuries.injuriedAndBannedPlayer[playerId(id)]
            : null;
        return entry && entry.status ? entry.status : 'AKTIV';
    }

    function statusTone(status) {
        const value = String(status || '').toUpperCase();
        if (value === 'AKTIV') return 'good';
        if (value.includes('VERLETZT') || value.includes('GESPERRT') || value.includes('ROTE_KARTE') || value.includes('GELBROTE_KARTE') || value.includes('FUENFTE_GELBE_KARTE')) return 'bad';
        if (value.includes('AUFBAU') || value.includes('REHA')) return 'warn';
        return 'neutral';
    }

    function statusLabel(status) {
        return typeof getStatusDisplayName === 'function' ? getStatusDisplayName(status) : String(status || 'Unbekannt');
    }

    function buildPlayer(id) {
        const key = playerId(id);
        const base = sourceData.players.find(function (item) { return playerId(item.id) === key; });
        const former = sourceData.notInLiga && sourceData.notInLiga.db ? sourceData.notInLiga.db[key] : null;
        const raw = base || former;
        if (!raw) return null;

        const data = raw.data || {};
        const stats = data.stats || {};
        const points = entriesForPlayer(sourceData.points, key).map(function (entry) {
            return Object.assign({}, entry, { key: numberValue(entry.key) });
        }).filter(function (entry) {
            return entry.key !== null;
        }).sort(function (a, b) { return a.key - b.key; });

        const appearances = numberValue(stats.playedGames);
        const totalPoints = numberValue(data.punkte);
        // Vorrang hat der von Comunio gelieferte Ø-Wert. Nur wenn dieser
        // fehlt oder ungültig ist, wird aus Saisonpunkten / Einsätzen gerechnet.
        let pointsPerGame = numberValue(stats.punkteDurchschnitt);
        if (pointsPerGame === null && appearances !== null && appearances > 0 && totalPoints !== null) {
            pointsPerGame = totalPoints / appearances;
        }

        const playedEntries = points.filter(function (entry) {
            const minutes = numberValue(entry.einsatzzeit);
            return minutes !== null && minutes > 0 && numberValue(entry.points) !== null;
        });
        const lastFive = playedEntries.slice(-5);
        const form = lastFive.length
            ? lastFive.reduce(function (sum, entry) { return sum + numberValue(entry.points); }, 0) / lastFive.length
            : null;

        const clubId = playerId(data.verein || '0');
        const club = sourceData.clubs.find(function (item) { return playerId(item.id) === clubId; });
        const status = getStatus(key, sourceData.injuries, sourceData.notInLiga);
        const injury = sourceData.injuries && sourceData.injuries.injuriedAndBannedPlayer
            ? sourceData.injuries.injuriedAndBannedPlayer[key]
            : null;

        return {
            id: key,
            name: raw.name || 'Spieler ' + key,
            data: data,
            stats: stats,
            position: data.position || data.spielerDaten && data.spielerDaten.hauptposition || 'Unbekannt',
            clubId: clubId,
            clubName: club ? club.name : 'Unbekannt',
            logo: 'logos/' + (typeof getLogoFileName === 'function' ? getLogoFileName(clubId) : 'unbestimmt.png'),
            status: status,
            statusLabel: statusLabel(status),
            statusTone: statusTone(status),
            injury: injury,
            totalPoints: totalPoints,
            appearances: appearances,
            pointsPerGame: pointsPerGame,
            form: form,
            rating: numberValue(data.attribute && data.attribute.ligainsiderRanking && data.attribute.ligainsiderRanking.durchschnittsnote),
            marketValue: numberValue(data.wert),
            realValue: numberValue(data.realWert),
            pointEntries: points
        };
    }

    function getColor(index) {
        const variable = PLAYER_COLORS[index % PLAYER_COLORS.length];
        return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || '#0a84ff';
    }

    function withAlpha(color, alpha) {
        const value = String(color || '').trim();
        const match = value.match(/^#([0-9a-f]{6})$/i);
        if (match) {
            const hex = match[1];
            return 'rgba(' + parseInt(hex.slice(0, 2), 16) + ',' + parseInt(hex.slice(2, 4), 16) + ',' + parseInt(hex.slice(4, 6), 16) + ',' + alpha + ')';
        }
        return value;
    }

    function metricDefinitions() {
        return [
            { key: 'pointsPerGame', label: 'Punkte pro Einsatz', format: function (v) { return formatNumber(v, 2); }, higherBetter: true },
            { key: 'form', label: 'Ø Punkte der letzten 5 Einsätze', format: function (v) { return formatNumber(v, 2); }, higherBetter: true },
            { key: 'totalPoints', label: 'Saisonpunkte', format: function (v) { return formatNumber(v, 0); }, higherBetter: true },
            { key: 'appearances', label: 'Einsätze', format: function (v) { return formatNumber(v, 0); }, higherBetter: true },
            { key: 'rating', label: 'Ø-Note (LigaInsider)', format: function (v) { return formatNumber(v, 2); }, higherBetter: false }
        ];
    }

    /**
     * Einheitliche Referenzskala statt einer dynamischen Skalierung anhand
     * der gerade ausgewählten Spieler. Dadurch bleiben Radarwerte über
     * verschiedene Vergleiche hinweg interpretierbar.
     */
    function normalizedValues(players, metric) {
        const values = players.map(function (player) { return player[metric.key]; });
        return values.map(function (value) {
            if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
            const numeric = Number(value);
            let score;

            switch (metric.key) {
                case 'pointsPerGame':
                case 'form':
                    // 10 Punkte pro Einsatz bzw. Formwert entsprechen dem Skalenmaximum.
                    score = numeric / 10 * 100;
                    break;
                case 'totalPoints':
                    // Referenz: 300 Saisonpunkte.
                    score = numeric / 300 * 100;
                    break;
                case 'appearances':
                    // Referenz: 34 mögliche Ligaspiele.
                    score = numeric / 34 * 100;
                    break;
                case 'rating':
                    // LigaInsider-Noten: 1,0 ist besser als 6,0.
                    score = (6 - numeric) / 5 * 100;
                    break;
                default:
                    return null;
            }

            // Werte außerhalb des Referenzbereichs bleiben sichtbar am Rand.
            return Math.round(Math.max(0, Math.min(100, score)));
        });
    }

    function bestPlayerNames(players, key, higherBetter) {
        const valid = players.filter(function (player) { return player[key] !== null && player[key] !== undefined; });
        if (!valid.length) return 'Keine Daten';
        const best = higherBetter
            ? Math.max.apply(null, valid.map(function (player) { return player[key]; }))
            : Math.min.apply(null, valid.map(function (player) { return player[key]; }));
        return valid.filter(function (player) { return player[key] === best; }).map(function (player) { return player.name; }).join(' / ');
    }

    function renderSummary(players) {
        const items = [
            { label: 'Punkte pro Einsatz', key: 'pointsPerGame', higher: true, format: function (v) { return formatNumber(v, 2); } },
            { label: 'Form · letzte 5 Einsätze', key: 'form', higher: true, format: function (v) { return formatNumber(v, 2); } },
            { label: 'Saisonpunkte', key: 'totalPoints', higher: true, format: function (v) { return formatNumber(v, 0); } }
        ];
        $('compareSummary').innerHTML = items.map(function (item) {
            const valid = players.filter(function (player) { return player[item.key] !== null; });
            if (!valid.length) return '';
            const best = item.higher
                ? Math.max.apply(null, valid.map(function (player) { return player[item.key]; }))
                : Math.min.apply(null, valid.map(function (player) { return player[item.key]; }));
            const winners = valid.filter(function (player) { return player[item.key] === best; }).map(function (player) { return player.name; });
            return '<article class="card compare-summary-card"><span class="compare-summary-label">' + escapeHtml(item.label) +
                '</span><strong>' + escapeHtml(item.format(best)) + '</strong><span class="compare-summary-winner">' +
                escapeHtml(winners.join(' / ')) + '</span></article>';
        }).join('');
    }

    function renderPlayerCards(players, targetId) {
        const target = $(targetId || 'comparePlayerCards');
        target.innerHTML = players.map(function (player, index) {
            const color = getColor(index);
            const reason = player.injury && player.injury.reason ? '<span class="compare-player-reason">' + escapeHtml(player.injury.reason) + '</span>' : '';
            return '<article class="card compare-player-card" style="--player-color:' + escapeHtml(color) + '">' +
                '<div class="compare-player-accent"></div>' +
                '<img class="compare-club-logo" src="' + escapeHtml(player.logo) + '" alt="" onerror="this.onerror=null;this.src=&quot;logos/unbestimmt.png&quot;">' +
                '<div class="compare-player-info"><strong>' + escapeHtml(player.name) + '</strong>' +
                '<span class="compare-player-meta">' + escapeHtml(player.clubName) + ' · ' + escapeHtml(player.position) + '</span>' +
                '<span class="compare-player-status compare-player-status--' + player.statusTone + '"><i></i>' + escapeHtml(player.statusLabel) + '</span>' + reason +
                '</div><button type="button" class="compare-remove" data-remove-player="' + escapeHtml(player.id) + '" aria-label="' + escapeHtml(player.name) + ' aus Vergleich entfernen" title="Entfernen">×</button></article>';
        }).join('');

        target.querySelectorAll('[data-remove-player]').forEach(function (button) {
            button.addEventListener('click', function () {
                window.PlayerCompare.remove(button.dataset.removePlayer);
            });
        });
    }

    function renderRadar(players) {
        if (radarChart) {
            radarChart.destroy();
            radarChart = null;
        }
        const canvas = $('compareRadarChart');
        const status = $('compareRadarStatus');
        if (typeof Chart === 'undefined') {
            status.textContent = 'Diagrammbibliothek nicht verfügbar. Die Kennzahlen stehen in der Tabelle.';
            canvas.parentElement.hidden = true;
            return;
        }

        const metrics = metricDefinitions();
        const datasets = players.map(function (player, index) {
            const color = getColor(index);
            return {
                label: player.name,
                data: metrics.map(function (metric) { return normalizedValues(players, metric)[index]; }),
                rawValues: metrics.map(function (metric) { return player[metric.key]; }),
                borderColor: color,
                backgroundColor: withAlpha(color, 0.13),
                pointBackgroundColor: color,
                pointBorderColor: color,
                pointRadius: 3,
                borderWidth: 2
            };
        });
        const hasData = datasets.some(function (dataset) { return dataset.data.some(function (value) { return value !== null; }); });
        canvas.parentElement.hidden = !hasData;
        status.textContent = hasData
            ? 'Feste Referenzskala: Ø/Form 0–10 Punkte, Saison 0–300 Punkte, Einsätze 0–34, Note 1,0–6,0 (besser = weiter außen). Originalwerte stehen im Tooltip und in der Tabelle.'
            : 'Für diese Auswahl liegen nicht genügend gemeinsame Leistungsdaten vor.';
        if (!hasData) return;

        const muted = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
        const line = getComputedStyle(document.documentElement).getPropertyValue('--line').trim();
        radarChart = new Chart(canvas, {
            type: 'radar',
            data: { labels: metrics.map(function (metric) { return metric.label; }), datasets: datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { intersect: false, mode: 'nearest' },
                plugins: {
                    legend: { position: 'bottom', labels: { color: muted, usePointStyle: true, boxWidth: 8, padding: 18 } },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                const dataset = context.dataset;
                                const metric = metrics[context.dataIndex];
                                const raw = dataset.rawValues[context.dataIndex];
                                return dataset.label + ': ' + (raw === null ? 'Keine Daten' : metric.format(raw));
                            }
                        }
                    }
                },
                scales: {
                    r: {
                        min: 0,
                        max: 100,
                        ticks: { display: false, stepSize: 25 },
                        grid: { color: line || 'rgba(150,160,180,.2)' },
                        angleLines: { color: line || 'rgba(150,160,180,.2)' },
                        pointLabels: { color: muted, font: { family: 'Urbanist', size: 11, weight: '600' } }
                    }
                }
            }
        });
    }

    function renderMetricsTable(players) {
        const metrics = [
            { label: 'Saisonpunkte', key: 'totalPoints', format: formatNumber, better: true },
            { label: 'Punkte pro Einsatz', key: 'pointsPerGame', format: function (v) { return formatNumber(v, 2); }, better: true },
            { label: 'Einsätze', key: 'appearances', format: formatNumber, better: true },
            { label: 'Aktuelle Form · Ø letzte 5 Einsätze', key: 'form', format: function (v) { return formatNumber(v, 2); }, better: true },
            { label: 'Ø-Note · LigaInsider', key: 'rating', format: function (v) { return formatNumber(v, 2); }, better: false },
            { label: 'Comunio-Marktwert', key: 'marketValue', format: formatMoney, better: null },
            { label: 'Realer Marktwert', key: 'realValue', format: formatMoney, better: null },
            { label: 'Position', key: 'position', format: function (v) { return v || '–'; }, better: null },
            { label: 'Verein', key: 'clubName', format: function (v) { return v || '–'; }, better: null },
            { label: 'Status', key: 'statusLabel', format: function (v) { return v || 'Unbekannt'; }, better: null }
        ];

        const desktopRows = metrics.map(function (metric) {
            const values = players.map(function (player) { return player[metric.key]; });
            const valid = values.filter(function (value) { return value !== null; });
            const best = metric.better === null || !valid.length ? null : (metric.better
                ? Math.max.apply(null, valid)
                : Math.min.apply(null, valid));
            return '<tr><th scope="row">' + escapeHtml(metric.label) + '</th>' + players.map(function (player, index) {
                const value = player[metric.key];
                const isBest = best !== null && value !== null && value === best;
                return '<td class="' + (isBest ? 'is-best' : '') + '"><span class="compare-cell-value">' +
                    escapeHtml(value === null ? '–' : metric.format(value)) + '</span></td>';
            }).join('') + '</tr>';
        }).join('');

        $('compareMetricsDesktop').innerHTML = '<div class="compare-table-scroll"><table class="table compare-metrics-table"><thead><tr><th scope="col">Kennzahl</th>' +
            players.map(function (player, index) {
                return '<th scope="col"><span class="compare-table-player" style="--player-color:' + escapeHtml(getColor(index)) + '">' + escapeHtml(player.name) + '</span></th>';
            }).join('') + '</tr></thead><tbody>' + desktopRows + '</tbody></table></div>';

        $('compareMetricsMobile').innerHTML = metrics.map(function (metric) {
            const values = players.map(function (player) { return player[metric.key]; });
            const valid = values.filter(function (value) { return value !== null; });
            const best = metric.better === null || !valid.length ? null : (metric.better
                ? Math.max.apply(null, valid)
                : Math.min.apply(null, valid));
            return '<article class="compare-mobile-metric"><h4>' + escapeHtml(metric.label) + '</h4><div class="compare-mobile-values">' +
                players.map(function (player, index) {
                    const value = player[metric.key];
                    const isBest = best !== null && value !== null && value === best;
                    return '<div class="compare-mobile-value ' + (isBest ? 'is-best' : '') + '" style="--player-color:' + escapeHtml(getColor(index)) + '">' +
                        '<span>' + escapeHtml(player.name) + '</span><strong>' + escapeHtml(value === null ? '–' : metric.format(value)) + '</strong></div>';
                }).join('') + '</div></article>';
        }).join('');
    }

    function renderMatchdays(players) {
        if (matchdayChart) {
            matchdayChart.destroy();
            matchdayChart = null;
        }
        const allKeys = new Set();
        players.forEach(function (player) {
            player.pointEntries.forEach(function (entry) { allKeys.add(entry.key); });
        });
        const keys = Array.from(allKeys).sort(function (a, b) { return a - b; }).slice(-10);
        const hasAnyPoints = players.some(function (player) {
            return player.pointEntries.some(function (entry) { return numberValue(entry.points) !== null; });
        });
        $('compareMatchdayStatus').textContent = !sourceData.points
            ? 'Die Spieltagsdaten konnten nicht geladen werden.'
            : !keys.length || !hasAnyPoints
                ? 'Für die ausgewählten Spieler liegen keine Spieltagspunkte vor.'
                : typeof Chart === 'undefined'
                    ? 'Diagrammbibliothek nicht verfügbar; die Spieltagswerte stehen in der Tabelle.'
                    : 'Die letzten ' + keys.length + ' verfügbaren Spieltage. Fehlende Einträge werden als „–“ angezeigt.';
        $('compareMatchdayChart').parentElement.hidden = !keys.length || !hasAnyPoints || typeof Chart === 'undefined';

        const rows = keys.slice().reverse().map(function (key) {
            return '<tr><th scope="row">' + key + '. Spieltag</th>' + players.map(function (player) {
                const entry = player.pointEntries.find(function (item) { return item.key === key; });
                const value = entry ? numberValue(entry.points) : null;
                return '<td>' + escapeHtml(value === null ? '–' : formatNumber(value, 0)) + '</td>';
            }).join('') + '</tr>';
        }).join('');
        $('compareMatchdayTable').innerHTML = keys.length
            ? '<div class="compare-table-scroll"><table class="table"><thead><tr><th>Spieltag</th>' +
                players.map(function (player) { return '<th>' + escapeHtml(player.name) + '</th>'; }).join('') +
                '</tr></thead><tbody>' + rows + '</tbody></table></div>'
            : '';

        if (!keys.length || !hasAnyPoints || typeof Chart === 'undefined') {
            if (typeof Chart === 'undefined' && keys.length) $('compareMatchdayStatus').textContent += ' Diagrammbibliothek nicht verfügbar; die Tabelle bleibt nutzbar.';
            return;
        }

        const start = getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-start').trim() || '#3d9bff';
        const end = getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-end').trim() || '#30d1a0';
        const datasets = players.map(function (player, index) {
            const color = getColor(index);
            return {
                label: player.name,
                data: keys.map(function (key) {
                    const entry = player.pointEntries.find(function (item) { return item.key === key; });
                    return entry ? numberValue(entry.points) : null;
                }),
                borderColor: color,
                borderWidth: 1,
                backgroundColor: function (context) {
                    // Jeder Spieler erhält einen eigenen vertikalen Farbverlauf:
                    // unten transparenter, oben kräftiger in seiner Spielerfarbe.
                    const area = context.chart.chartArea;
                    if (!area) return withAlpha(color, 0.72);
                    const gradient = context.chart.ctx.createLinearGradient(0, area.bottom, 0, area.top);
                    gradient.addColorStop(0, withAlpha(color, 0.42));
                    gradient.addColorStop(1, withAlpha(color, 0.95));
                    return gradient;
                }
            };
        });
        const muted = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim();
        const line = getComputedStyle(document.documentElement).getPropertyValue('--line').trim();
        matchdayChart = new Chart($('compareMatchdayChart'), {
            type: 'bar',
            data: { labels: keys.map(function (key) { return 'ST ' + key; }), datasets: datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: muted, usePointStyle: true, boxWidth: 8 } } },
                scales: {
                    x: { ticks: { color: muted }, grid: { display: false } },
                    y: { ticks: { color: muted }, grid: { color: line || 'rgba(150,160,180,.2)' } }
                }
            }
        });
    }

    function renderEmpty(ids) {
        $('compareEmpty').hidden = false;
        $('compareContent').hidden = true;
        $('compareSelectionCount').textContent = ids.length + ' von 4 Spielern ausgewählt';

        const singlePlayer = $('compareSinglePlayer');
        singlePlayer.hidden = true;
        $('compareSinglePlayerCard').innerHTML = '';

        if (ids.length === 1) {
            const player = buildPlayer(ids[0]);
            $('compareEmptyText').textContent = player
                ? 'Dieser Spieler ist bereits ausgewählt. Füge einen weiteren Spieler hinzu, um den Vergleich zu starten.'
                : 'Du hast einen Spieler ausgewählt. Seine Spielerdaten sind aktuell nicht verfügbar.';
            if (player) {
                singlePlayer.hidden = false;
                renderPlayerCards([player], 'compareSinglePlayerCard');
            }
        } else {
            $('compareEmptyText').textContent = 'Wähle mindestens zwei Spieler aus, um ihre Leistungen gegenüberzustellen.';
        }
    }

    function renderUnavailable(ids) {
        $('compareEmpty').hidden = false;
        $('compareContent').hidden = true;
        $('compareSelectionCount').textContent = ids.length + ' von 4 Spielern ausgewählt';
        $('compareEmptyText').textContent = 'Mindestens ein ausgewählter Spieler ist in den geladenen Spielerdaten nicht vorhanden. Entferne ihn oder wähle einen anderen Spieler aus.';
    }

    function renderFromSelection() {
        if (!sourceData) return;
        const ids = window.PlayerCompare.getIds();
        $('compareSelectionCount').textContent = ids.length + ' von 4 Spielern ausgewählt';
        if (ids.length < 2) {
            renderEmpty(ids);
            return;
        }
        const players = ids.map(buildPlayer);
        if (players.some(function (player) { return !player; })) {
            renderUnavailable(ids);
            return;
        }
        $('compareEmpty').hidden = true;
        $('compareContent').hidden = false;
        renderPlayerCards(players);
        renderSummary(players);
        renderRadar(players);
        renderMetricsTable(players);
        renderMatchdays(players);
    }

    async function load() {
        $('compareLoading').hidden = false;
        $('compareError').hidden = true;
        try {
            const results = await Promise.allSettled([
                fetchJson(DATA_URLS.players, 'Spielerdatenbank'),
                fetchJson(DATA_URLS.points, 'Points-DB'),
                fetchJson(DATA_URLS.injuries, 'Injuries-DB'),
                fetchJson(DATA_URLS.notInLiga, 'NotInLiga-DB'),
                fetchJson(DATA_URLS.clubs, 'Vereinsdatenbank')
            ]);
            if (results[0].status !== 'fulfilled') throw results[0].reason;
            sourceData = {
                players: Array.isArray(results[0].value.playerDB) ? results[0].value.playerDB : [],
                points: results[1].status === 'fulfilled' ? results[1].value : null,
                injuries: results[2].status === 'fulfilled' ? results[2].value : null,
                notInLiga: results[3].status === 'fulfilled' ? results[3].value : null,
                clubs: results[4].status === 'fulfilled' && Array.isArray(results[4].value) ? results[4].value : []
            };
            // Bestehende zentrale Status-Maps initialisieren, statt Statusregeln
            // in der Vergleichsansicht ein zweites Mal zu implementieren.
            if (typeof buildInjuriesMap === 'function') {
                window.injuriesMap = buildInjuriesMap(sourceData.injuries);
            }
            if (typeof buildNotInLigaMap === 'function') {
                window.notInLigaMap = buildNotInLigaMap(sourceData.notInLiga);
            }
            $('compareLoading').hidden = true;
            renderFromSelection();
            const failed = results.slice(1).filter(function (result) { return result.status === 'rejected'; }).length;
            if (failed) $('compareDataNotice').textContent = failed + ' ergänzende Datenquelle(n) waren nicht erreichbar. Fehlende Werte werden als „–“ dargestellt.';
        } catch (error) {
            $('compareLoading').hidden = true;
            $('compareError').hidden = false;
            $('compareErrorText').textContent = error && error.message ? error.message : 'Die Spielerdaten konnten nicht geladen werden.';
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        const openPlayerSearch = function (event) {
            // Der globale Such-Listener schließt das Overlay bei Klicks außerhalb
            // der Suche. Diese beiden Buttons öffnen es absichtlich von außen;
            // deshalb darf ihr Klick nicht bis zum document-Listener hochblubbern.
            if (event) event.stopPropagation();

            if (window.GlobalSearch && typeof window.GlobalSearch.open === 'function') {
                window.GlobalSearch.open();
            } else {
                const searchButton = $('globalSearchTrigger');
                if (searchButton) searchButton.click();
            }
        };
        $('compareAddPlayer').addEventListener('click', openPlayerSearch);
        $('compareAddPlayerEmpty').addEventListener('click', openPlayerSearch);
        $('compareClear').addEventListener('click', function () {
            if (window.PlayerCompare.getIds().length && window.confirm('Möchtest du die gesamte Vergleichsauswahl wirklich leeren?')) {
                window.PlayerCompare.clear();
            }
        });
        $('compareRetry').addEventListener('click', load);
        window.addEventListener('playercomparechange', renderFromSelection);
        load();
    });
})();
