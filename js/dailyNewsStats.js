"use strict";

/**
 * Tagesstatistiken für die News-Kacheln.
 * Die große Marktwerthistorie wird erst geladen, wenn der Statistikbereich
 * in die Nähe des sichtbaren Bereichs scrollt.
 * Historische User-Kader werden aus der aktuellen Besitzerzuordnung und späteren
 * Transfer-/Besitzerwechsel-News zurückgerechnet.
 */
(() => {
    let marketValuesPromise = null;
    let ownerMapPromise = null;
    const renderedCards = new WeakSet();

    function dateNumber(value) {
        const match = String(value || "").match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        return match ? Number(match[3] + match[2] + match[1]) : NaN;
    }

    function numeric(value) {
        if (typeof value === "number" && Number.isFinite(value)) return value;
        if (typeof value !== "string") return null;
        const parsed = Number(value.replace(/[.\s€]/g, "").replace(",", "."));
        return Number.isFinite(parsed) ? parsed : null;
    }

    function money(value) {
        const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
        return prefix + Math.abs(value).toLocaleString("de-DE") + " €";
    }

    function injectStyles() {
        if (document.getElementById("daily-news-stats-styles")) return;
        const style = document.createElement("style");
        style.id = "daily-news-stats-styles";
        style.textContent = [
            ".daily-news-tabs{display:flex;gap:8px;margin:0 0 16px;padding:4px;background:var(--surface-2,rgba(127,127,127,.08));border:1px solid var(--line);border-radius:12px}",
            ".daily-news-tab{flex:1;display:flex;align-items:center;justify-content:center;min-height:40px;padding:8px 12px;border:0;border-radius:9px;background:transparent;color:var(--muted);font:inherit;font-size:var(--fs-sm);font-weight:700;text-decoration:none;cursor:pointer}",
            ".daily-news-tab:hover{background:var(--card,var(--surface));color:var(--ink)}",
            ".daily-news-tab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}",
            ".daily-news-panel,.daily-news-stats{scroll-margin-top:90px}",
            ".daily-news-stats{display:block}",
            ".daily-news-stats__summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2,rgba(127,127,127,.06));color:var(--ink);font-weight:800;cursor:pointer;list-style:none}",
            ".daily-news-stats__summary::-webkit-details-marker{display:none}",
            "@media(min-width:761px){.daily-news-stats__summary{display:none}}",
            ".daily-news-stats[open] .daily-news-stats__summary{margin-bottom:14px}",
            ".mobile-news-day__accordion{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--card,var(--surface))}",
            ".mobile-news-day__summary{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:13px 15px;font-weight:800;cursor:pointer;list-style:none}",
            ".mobile-news-day__summary::-webkit-details-marker{display:none}",
            ".mobile-news-day__count{color:var(--muted);font-size:var(--fs-xs);font-weight:700;white-space:nowrap}",
            ".mobile-news-day__content{padding:0 10px 10px}",
            ".mobile-news-feed-sentinel{height:1px;pointer-events:none}",
            "@media(max-width:760px){.daily-news-tabs{position:static}.mobile-news-day{margin-bottom:12px}.mobile-news-day__content>.em-read.card{padding:12px!important}.mobile-news-day__content .daily-news-stats{margin-top:14px;padding-top:12px}}",
            ".daily-news-stats{margin-top:22px;padding-top:20px;border-top:1px solid var(--line)}",
            ".daily-stats-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:16px}",
            ".daily-stats-kpi,.daily-stats-card{min-width:0;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2,rgba(127,127,127,.06))}",
            ".daily-stats-kpi__label{display:block;color:var(--muted);font-size:var(--fs-xs);line-height:1.35}",
            ".daily-stats-kpi__value{display:block;margin-top:5px;font-size:clamp(15px,2vw,20px);font-weight:800;overflow-wrap:anywhere}",
            ".daily-stats-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}",
            ".daily-stats-card h3{margin:0 0 10px;font-size:var(--fs-md);font-weight:800;color:var(--ink)}",
            ".daily-stats-row{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line-2);font-size:var(--fs-sm)}",
            ".daily-stats-row:last-child{border-bottom:0}",
            ".daily-stats-rank{color:var(--muted);font-weight:700;text-align:center}",
            ".daily-stats-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-2)}",
            ".daily-stats-name a{color:inherit;text-decoration:none}.daily-stats-name a:hover{color:var(--accent);text-decoration:underline}",
            ".daily-stats-value{font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}",
            ".daily-stats-value.is-positive,.daily-stats-kpi__value.is-positive{color:#22c55e}",
            ".daily-stats-value.is-negative,.daily-stats-kpi__value.is-negative{color:#ef4444}",
            ".daily-stats-empty,.daily-stats-footnote{color:var(--muted);font-size:var(--fs-xs);line-height:1.5}",
            ".daily-stats-empty{padding:10px 0;margin:0}.daily-stats-footnote{margin:12px 0 0}",
            ".daily-stats-loading{padding:20px 4px;color:var(--muted);font-size:var(--fs-sm)}",
            "@media(max-width:760px){.daily-stats-summary{gap:7px}.daily-stats-kpi{padding:9px}.daily-stats-kpi__value{font-size:15px}.daily-stats-grid{grid-template-columns:1fr}.daily-news-tabs{position:sticky;top:66px;z-index:5;background:var(--card,var(--surface))}}"
        ].join("");
        document.head.appendChild(style);
    }

    function loadMarketValues() {
        if (!marketValuesPromise) {
            marketValuesPromise = fetch(DATA_URLS.marktwerte)
                .then(response => {
                    if (!response.ok) throw new Error("Marktwerthistorie: HTTP " + response.status);
                    return response.json();
                })
                .then(data => Array.isArray(data) ? data : [])
                .catch(error => {
                    marketValuesPromise = null;
                    throw error;
                });
        }
        return marketValuesPromise;
    }

    function loadCurrentOwners() {
        if (!IS_COMMUNITY_MODE || !DATA_URLS.playerToUser) return Promise.resolve(new Map());
        if (!ownerMapPromise) {
            ownerMapPromise = fetch(DATA_URLS.playerToUser)
                .then(response => {
                    if (!response.ok) throw new Error("Spielerzuordnung: HTTP " + response.status);
                    return response.json();
                })
                .then(data => {
                    const result = new Map();
                    (Array.isArray(data) ? data : []).forEach(entry => {
                        if (!entry || typeof entry !== "object") return;
                        const keys = Object.keys(entry);
                        if (keys.length === 1) result.set(String(keys[0]), String(entry[keys[0]]));
                    });
                    return result;
                })
                .catch(error => {
                    ownerMapPromise = null;
                    throw error;
                });
        }
        return ownerMapPromise;
    }

    function playerChange(record, targetDate) {
        const history = record && record.data && record.data.normal;
        if (!Array.isArray(history) || history.length < 2) return null;
        const entries = history.map(entry => ({
            date: dateNumber(entry.date),
            value: numeric(entry.wert)
        })).filter(entry => Number.isFinite(entry.date) && entry.value !== null)
          .sort((a, b) => b.date - a.date);
        const index = entries.findIndex(entry => entry.date === targetDate);
        if (index < 0) return null;
        const previous = entries.slice(index + 1).find(entry => entry.date < targetDate);
        if (!previous) return null;
        const delta = entries[index].value - previous.value;
        return delta === 0 ? null : delta;
    }

    function laterOwnerChanges(targetDate) {
        if (typeof allNewsDays === "undefined" || !Array.isArray(allNewsDays)) return [];
        const changes = [];
        const ownerChangeKeys = new Set();

        allNewsDays.forEach(day => {
            if (dateNumber(day.date) <= targetDate) return;
            (day.news || []).forEach(item => {
                if (item.art !== "OWNERCHANGE" && item.art !== "TRANSFER") return;
                try {
                    const data = JSON.parse(item.text);
                    const playerId = data.playerId != null ? data.playerId : (data.playerID != null ? data.playerID : item.playerId);
                    const buyerId = data.buyerId != null ? data.buyerId : data.buyer;
                    const sellerId = data.sellerId != null ? data.sellerId : data.seller;
                    if (playerId == null || buyerId == null || sellerId == null) return;
                    const key = day.date + "|" + playerId + "|" + buyerId + "|" + sellerId;
                    if (item.art === "OWNERCHANGE") ownerChangeKeys.add(key);
                    changes.push({
                        date: dateNumber(day.date), playerId: String(playerId),
                        buyerId: String(buyerId), sellerId: String(sellerId),
                        art: item.art, key: key
                    });
                } catch (_) {
                    // Eine fehlerhafte Einzelmeldung darf die Statistik nicht abbrechen.
                }
            });
        });

        return changes.filter(change => change.art === "OWNERCHANGE" || !ownerChangeKeys.has(change.key))
            .sort((a, b) => b.date - a.date);
    }

    async function ownersAtEndOfDay(targetDate) {
        const owners = new Map(await loadCurrentOwners());
        laterOwnerChanges(targetDate).forEach(change => owners.set(change.playerId, change.sellerId));
        return owners;
    }

    function createRanking(title, entries, kind) {
        const card = document.createElement("section");
        card.className = "daily-stats-card";
        const heading = document.createElement("h3");
        heading.textContent = title;
        card.appendChild(heading);

        if (!entries.length) {
            const empty = document.createElement("p");
            empty.className = "daily-stats-empty";
            empty.textContent = "Für diesen Tag liegen keine passenden Daten vor.";
            card.appendChild(empty);
            return card;
        }

        entries.forEach((entry, index) => {
            const row = document.createElement("div");
            row.className = "daily-stats-row";
            const rank = document.createElement("span");
            rank.className = "daily-stats-rank";
            rank.textContent = (index + 1) + ".";
            const name = document.createElement("span");
            name.className = "daily-stats-name";
            const link = document.createElement("a");
            link.href = kind === "user"
                ? "useruebersicht.html?userId=" + encodeURIComponent(entry.id)
                : "player.html?id=" + encodeURIComponent(entry.id);
            link.textContent = entry.name;
            name.appendChild(link);
            const value = document.createElement("strong");
            value.className = "daily-stats-value " + (entry.delta > 0 ? "is-positive" : "is-negative");
            value.textContent = money(entry.delta);
            row.append(rank, name, value);
            card.appendChild(row);
        });
        return card;
    }

    function transferSummary(day) {
        const transfers = (day.news || []).filter(item => item.art === "TRANSFER");
        const storno = (day.news || []).filter(item => item.art === "TRANSFER_STORNO");
        const active = new Map();
        transfers.forEach(item => {
            try {
                const data = JSON.parse(item.text);
                [[data.buyerId, data.buyer], [data.sellerId, data.seller]].forEach(pair => {
                    if (pair[0] == null || String(pair[0]) === "1") return;
                    const key = String(pair[0]);
                    const current = active.get(key) || { id: key, name: pair[1] || key, count: 0 };
                    current.count++;
                    active.set(key, current);
                });
            } catch (_) {}
        });
        return {
            count: transfers.length,
            storno: storno.length,
            active: Array.from(active.values()).sort((a, b) => b.count - a.count).slice(0, 5)
        };
    }

    async function calculate(day) {
        const targetDate = dateNumber(day.date);
        if (!Number.isFinite(targetDate)) throw new Error("Ungültiges Tagesdatum.");
        const results = await Promise.all([loadMarketValues(), ownersAtEndOfDay(targetDate)]);
        const records = results[0];
        const owners = results[1];
        const changes = [];
        let total = 0, winners = 0, losers = 0;

        records.forEach(record => {
            const delta = playerChange(record, targetDate);
            if (delta === null) return;
            changes.push({
                id: String(record.id || ""),
                name: String(record.name || "Unbekannter Spieler").trim(),
                delta: delta
            });
            total += delta;
            if (delta > 0) winners++;
            if (delta < 0) losers++;
        });

        const gainers = changes.filter(entry => entry.delta > 0)
            .sort((a, b) => b.delta - a.delta).slice(0, 5);
        const losersTop = changes.filter(entry => entry.delta < 0)
            .sort((a, b) => a.delta - b.delta).slice(0, 5);

        const names = new Map();
        if (typeof allUsers !== "undefined" && Array.isArray(allUsers)) {
            allUsers.forEach(user => names.set(String(user.id), user.name));
        }
        const totals = new Map();
        changes.forEach(player => {
            const owner = owners.get(player.id);
            if (!owner || owner === "1") return;
            totals.set(owner, (totals.get(owner) || 0) + player.delta);
        });

        const userGainers = Array.from(totals.entries())
            .filter(entry => entry[1] > 0)
            .map(entry => ({ id: entry[0], delta: entry[1], name: names.get(entry[0]) || "User " + entry[0] }))
            .sort((a, b) => b.delta - a.delta).slice(0, 5);
        const userLosers = Array.from(totals.entries())
            .filter(entry => entry[1] < 0)
            .map(entry => ({ id: entry[0], delta: entry[1], name: names.get(entry[0]) || "User " + entry[0] }))
            .sort((a, b) => a.delta - b.delta).slice(0, 5);

        return {
            total: total, winners: winners, losers: losers,
            gainers: gainers, losersTop: losersTop,
            userGainers: userGainers, userLosers: userLosers,
            transfers: transferSummary(day)
        };
    }

    function addSummary(stats, panel) {
        const summary = document.createElement("div");
        summary.className = "daily-stats-summary";
        [
            { label: "Marktwert-Veränderung", value: money(stats.total), tone: stats.total >= 0 ? "is-positive" : "is-negative" },
            { label: "Spieler mit Plus", value: stats.winners.toLocaleString("de-DE"), tone: "is-positive" },
            { label: "Spieler mit Minus", value: stats.losers.toLocaleString("de-DE"), tone: "is-negative" }
        ].forEach(item => {
            const box = document.createElement("div");
            box.className = "daily-stats-kpi";
            const label = document.createElement("span");
            label.className = "daily-stats-kpi__label";
            label.textContent = item.label;
            const value = document.createElement("strong");
            value.className = "daily-stats-kpi__value " + item.tone;
            value.textContent = item.value;
            box.append(label, value);
            summary.appendChild(box);
        });
        panel.appendChild(summary);
    }

    async function fillStatistics(day, panel) {
        panel.innerHTML = '<div class="daily-stats-loading">Tagesstatistiken werden geladen …</div>';
        try {
            const stats = await calculate(day);
            panel.replaceChildren();
            addSummary(stats, panel);
            const grid = document.createElement("div");
            grid.className = "daily-stats-grid";
            grid.append(
                createRanking("Top 5 Marktwertgewinner", stats.gainers, "player"),
                createRanking("Top 5 Marktwertverlierer", stats.losersTop, "player")
            );
            if (IS_COMMUNITY_MODE) {
                grid.append(
                    createRanking("Top 5 User – Kaderwertplus", stats.userGainers, "user"),
                    createRanking("Top 5 User – Kaderwertminus", stats.userLosers, "user")
                );
            }

            // Transferaktivitäten existieren ausschließlich im Community-Kontext.
            // In der öffentlichen Ansicht ohne Community-ID wird diese Kachel nicht angezeigt.
            if (IS_COMMUNITY_MODE) {
                const transferCard = document.createElement("section");
                transferCard.className = "daily-stats-card";
                const heading = document.createElement("h3");
                heading.textContent = "Transferaktivität";
                const transferText = document.createElement("p");
                transferText.className = "daily-stats-empty";
                transferText.textContent = stats.transfers.count + " Transfers · " + stats.transfers.storno + " Stornos";
                transferCard.append(heading, transferText);

                if (stats.transfers.active.length) {
                    const hint = document.createElement("p");
                    hint.className = "daily-stats-empty";
                    hint.textContent = "Aktivste User an diesem Tag";
                    transferCard.appendChild(hint);
                    stats.transfers.active.forEach((user, index) => {
                        const row = document.createElement("div");
                        row.className = "daily-stats-row";
                        const rank = document.createElement("span");
                        rank.className = "daily-stats-rank";
                        rank.textContent = (index + 1) + ".";
                        const name = document.createElement("span");
                        name.className = "daily-stats-name";
                        name.textContent = user.name;
                        const count = document.createElement("strong");
                        count.className = "daily-stats-value";
                        count.textContent = user.count + (user.count === 1 ? " Transfer" : " Transfers");
                        row.append(rank, name, count);
                        transferCard.appendChild(row);
                    });
                }
                grid.appendChild(transferCard);
            }
            panel.appendChild(grid);

            const note = document.createElement("p");
            note.className = "daily-stats-footnote";
            note.textContent = IS_COMMUNITY_MODE
                ? "User-Kaderwerte werden aus den Marktwertänderungen der Spieler berechnet, die dem jeweiligen User am Tagesende gehörten. Spätere Besitzerwechsel werden anhand der gespeicherten Transfer-News zurückgerechnet."
                : "Die Marktwert-Ranglisten basieren auf den für diesen Tag gespeicherten normalen Comunio-Marktwerten.";
            panel.appendChild(note);
        } catch (error) {
            console.error("Tagesstatistiken konnten nicht geladen werden:", error);
            panel.innerHTML = '<p class="daily-stats-empty">Die Statistiken konnten nicht geladen werden: ' +
                String(error.message || "Unbekannter Fehler").replace(/[&<>"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]) +
                '</p>';
        }
    }

    /**
     * Ergänzt die Tages-News-Kachel um Sprunglinks und einen darunterliegenden
     * Statistikbereich. News und Statistiken bleiben immer gleichzeitig sichtbar.
     * Die aufwendige Statistikberechnung startet erst kurz vor dem Erreichen
     * des Statistikbereichs (Lazy Loading für lange mobile News-Feeds).
     */
    window.renderDailyNewsStatistics = function(day, detailDiv) {
        if (!day || !detailDiv) return;
        const card = detailDiv.querySelector(".em-read.card");
        if (!card || renderedCards.has(card)) return;
        renderedCards.add(card);
        injectStyles();

        const newsPanel = document.createElement("div");
        newsPanel.className = "daily-news-panel";
        while (card.firstChild) newsPanel.appendChild(card.firstChild);

        // Statistikbereich auf Mobilgeräten standardmäßig einklappen.
        // Die Berechnung startet erst, wenn der Nutzer den Bereich öffnet.
        const statsPanel = document.createElement("details");
        statsPanel.className = "daily-news-stats";
        statsPanel.open = window.innerWidth > 760;
        const statsSummary = document.createElement("summary");
        statsSummary.className = "daily-news-stats__summary";
        statsSummary.textContent = "📊 Tagesstatistiken anzeigen";
        const statsContent = document.createElement("div");
        statsContent.className = "daily-news-stats__content";
        statsPanel.append(statsSummary, statsContent);

        const suffix = String(dateNumber(day.date));
        newsPanel.id = "daily-news-panel-" + suffix;
        statsPanel.id = "daily-stats-panel-" + suffix;

        const navigation = document.createElement("nav");
        navigation.className = "daily-news-tabs";
        navigation.setAttribute("aria-label", "Auf dieser Tageskarte navigieren");

        const newsLink = document.createElement("a");
        newsLink.className = "daily-news-tab";
        newsLink.href = "#" + newsPanel.id;
        newsLink.textContent = "📰 News";

        const statsLink = document.createElement("a");
        statsLink.className = "daily-news-tab";
        statsLink.href = "#" + statsPanel.id;
        statsLink.textContent = "📊 Statistiken";

        navigation.append(newsLink, statsLink);
        card.append(navigation, newsPanel, statsPanel);

        let loadStarted = false;
        const loadStats = () => {
            if (loadStarted) return;
            loadStarted = true;
            fillStatistics(day, statsContent);
        };

        // Mobil erst beim Öffnen laden; Desktop behält die bisher sichtbare Statistik.
        statsPanel.addEventListener("toggle", () => {
            if (statsPanel.open) loadStats();
        });
        if (window.innerWidth > 760) loadStats();

        // Der Sprunglink öffnet den Statistikbereich und löst damit das Lazy Loading aus.
        statsLink.addEventListener("click", () => {
            statsPanel.open = true;
            loadStats();
        });
    };
})();