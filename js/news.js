"use strict";

let allNewsDays = [];
let filteredNewsDays = [];
let selectedDay = null;
let clubsMap = new Map();
let userMap = new Map();       // userId -> userName
let ownersMap = new Map();     // playerId -> ownerName (zum User-Filter)
let allTypes = new Set();
let allUsers = [];             // [{id, name}]
// Points-DB & Spieler-DB werden aus utils.js übernommen
let _newsPointsDb = null;
let _newsPlayerDb = null;

// ===== URL builders (relativ, funktioniert überall: lokal, GH Pages, wo auch immer) =====

// Datum im Format DD.MM.YYYY (Ortszeit des Browsers)
function getLocalDateStr() {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
}

function newsPlayerUrl(playerId) {
    // Zentrale URL-Funktion erhält communityId und den aktiven Finanzzugriff.
    if (typeof window.getPlayerUrl === 'function') return window.getPlayerUrl(playerId);
    return `player.html?id=${encodeURIComponent(playerId)}`;
}

function getUserUrl(userId) {
    return `useruebersicht.html?userId=${userId}`;
}

// ===== Filter state =====
let searchFilter = '';        // Textsuche
let typeFilter = '';          // Newstyp
let userFilterVal = '';       // userId

// Status dot for SPIELERSTATUS (nur farbiger Kreis, kein Label - steht schon im Text)
function getStatusDot(status) {
    const upper = status.toUpperCase();
    let color;
    if (upper === 'AKTIV') {
        color = '#22c55e'; // green
    } else if (upper === 'AUFBAUTRAINING') {
        color = '#eab308'; // yellow
    } else {
        color = '#ef4444'; // red
    }
    return `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};margin-right:8px;flex-shrink:0;"></span>`;
}

// Formatiert Usernamen nur für die mobile Anzeige; der Originalname bleibt erhalten.
function formatShortUsername(name) {
    const clean = String(name || '').trim();
    if (!clean || clean === 'Computer') return clean || 'Computer';
    const parts = clean.split(/\s+/).filter(Boolean);
    return parts.length < 2 ? clean : `${parts[0]} ${Array.from(parts[parts.length - 1])[0]}.`;
}
function responsiveUsernameHtml(name) {
    const full = String(name || '');
    const shortName = formatShortUsername(name);
    return `<span class="username-full">${full}</span><span class="username-short">${shortName}</span>`;
}

// Make user link (skip "Computer" und ohne ID) – GRÜN
function makeUserLink(name, id) {
    if (!name || name === 'Computer') return name || 'Computer';
    const uid = id != null ? String(id) : '';
    const label = responsiveUsernameHtml(name);
    if (!uid || uid === '') return label;
    return `<a href="${getUserUrl(uid)}" class="news-link news-link--user">${label}</a>`;
}

// Make player link – BLAU
function makePlayerLink(name, id) {
    if (!name) return '';
    const pid = id != null ? String(id) : '';
    if (!pid || pid === '') return name;
    return `<a href="${newsPlayerUrl(pid)}" class="news-link news-link--player">${name}</a>`;
}

// Make owner link – GRÜN (User-Übersicht), falls Owner nicht Computer/leer
function makeOwnerLink(name, id) {
    if (!name || name === 'Computer') return name || 'Computer';
    const uid = id != null ? String(id) : '';
    const label = responsiveUsernameHtml(name);
    if (!uid || uid === '') return label;
    return `<a href="${getUserUrl(uid)}" class="news-link news-link--user">${label}</a>`;
}

// Format market value (e.g., 3240000 -> 3,24 Mio. €)
function formatValue(val) {
    if (!val || val === 0) return '';
    const num = Number(val);
    if (num >= 1000000) {
        return (num / 1000000).toFixed(2).replace('.', ',') + ' Mio. €';
    }
    return num.toLocaleString('de-DE') + ' €';
}

// Vereinslogo für einen Spieler (klein, 16px – keine Größenänderung der Zeile)
function getClubLogoHtml(clubId, alt) {
    if (!clubId) return '';
    try {
        const file = (typeof window.getLogoFileName === 'function') ? window.getLogoFileName(String(clubId)) : null;
        if (!file) return '';
        let clubName = '';
        try { clubName = (typeof getClubName === 'function' ? getClubName(clubId) : '') || ''; } catch (_) {}
        return `<img src="logos/${file}" class="elfdestages-player__club-logo" alt="${(alt || clubName) || ''}" title="${clubName || ''}">`;
    } catch (e) {
        console.warn('getClubLogoHtml failed for clubId', clubId, e);
        return '';
    }
}

// Ermittelt die ClubId für einen Spieler aus der Spielerdatenbank
function getClubIdForPlayer(playerId) {
    if (!_newsPlayerDb || !playerId) return null;
    const pidStr = String(playerId);
    const found = _newsPlayerDb.find(p => String(p.id) === pidStr || String(p.playerId) === pidStr);
    if (found) return found.verein || found.clubId || found.club || (found.data && found.data.verein) || null;
    return null;
}

// Ermittelt die Spieltags-Stats (Tore, Vorlagen, rote Karten) eines Spielers aus der Points-DB
function getPlayerMatchdayStats(playerId) {
    const stats = { tore: null, vorlagen: null, roteKarten: null };
    if (!_newsPointsDb || !playerId) return stats;
    try {
        const entries = (typeof getPointsEntriesForPlayer === 'function')
            ? getPointsEntriesForPlayer(_newsPointsDb, playerId)
            : [];
        if (entries.length === 0) return stats;
        const last = entries[entries.length - 1];
        if (last.tore != null) stats.tore = Number(last.tore);
        if (last.goalAssists != null) stats.vorlagen = Number(last.goalAssists);
        if (last.rotekarten != null) stats.roteKarten = Number(last.rotekarten);
    } catch (e) { }
    return stats;
}

// Baut die Stats-Zeile (Tore/Vorlagen/Rote Karten, nur wenn vorhanden)
function buildPlayerStatsHtml(stats) {
    const parts = [];
    if (stats.tore != null && stats.tore > 0) parts.push(`⚽ ${stats.tore} Tor${stats.tore > 1 ? 'e' : ''}`);
    if (stats.vorlagen != null && stats.vorlagen > 0) parts.push(`📋 ${stats.vorlagen} Vorlage${stats.vorlagen > 1 ? 'n' : ''}`);
    if (stats.roteKarten != null && stats.roteKarten > 0) parts.push(`🟥 ${stats.roteKarten} Rote${stats.roteKarten > 1 ? 'n' : ''} Karte${stats.roteKarten > 1 ? 'n' : ''}`);
    // Immer einen Span zurueckgeben (leer wenn keine Stats), damit das Grid-Layout
    // die Spaltenreihenfolge beibehaelt (logo | name | stats | points | owner).
    return `<span class="elfdestages-player__stats">${parts.join(' · ')}</span>`;
}

// ===== News-Text je Art rendern (inkl. Links) =====
function renderItemText(item) {
    if (item.art === 'TRANSFER' || item.art === 'OWNERCHANGE') {
        const data = JSON.parse(item.text);
        // TRANSFER: buyer/seller sind Namen, buyerId/sellerId sind IDs
        // OWNERCHANGE: buyer/seller sind IDs (Strings), buyerId/sellerId fehlen oft
        const isOwnerChange = item.art === 'OWNERCHANGE';
        let buyerName, buyerId, sellerName, sellerId;
        if (isOwnerChange) {
            buyerId = data.buyerId || data.buyer;
            sellerId = data.sellerId || data.seller;
            buyerName = (buyerId === '1') ? 'Computer' : (userMap.get(String(buyerId)) || buyerId);
            sellerName = (sellerId === '1') ? 'Computer' : (userMap.get(String(sellerId)) || sellerId);
        } else {
            buyerName = data.buyer || 'Computer';
            sellerName = data.seller || 'Computer';
            buyerId = data.buyerId;
            sellerId = data.sellerId;
        }
        const price = data.price ? ` für ${Number(data.price).toLocaleString('de-DE')} €` : '';
        const mv = data.playerValue ? ` <span style="color:var(--muted);font-weight:400;font-size:0.9em;">(MW: ${formatValue(data.playerValue)})</span>` : '';
        const buyerLink = makeUserLink(buyerName, buyerId);
        const sellerLink = makeUserLink(sellerName, sellerId);
        const playerLink = makePlayerLink(data.playerName, data.playerId);
        return `${playerLink} von ${sellerLink} zu ${buyerLink}${price}${mv}`;
    } else if (item.art === 'VEREINSWECHSEL') {
        const data = JSON.parse(item.text);
        const oldClub = getClubName(data.oldClub) || 'unbekannt';
        const newClub = getClubName(data.newClub) || 'unbekannt';
        const playerLink = makePlayerLink(data.playerName, data.playerID || data.playerId);
        return `${playerLink} wechselt von <b>${oldClub}</b> zu <b>${newClub}</b>`;
    } else if (item.art === 'POSITIONSWECHSEL') {
        const data = JSON.parse(item.text);
        const playerLink = makePlayerLink(data.playerName, data.playerID || data.playerId);
        return `${playerLink}: Position geändert von <b>${data.oldPos}</b> auf <b>${data.newPos}</b>`;
    } else if (item.art === 'NEW_PLAYER') {
        // Format: "Neuer Spieler: Maluze (ID: 34221)"
        const text = item.text;
        const match = text.match(/Neuer Spieler:\s*([^(]+)\s*\(ID:\s*(\d+)\)/);
        if (match) {
            const playerName = match[1].trim();
            const playerId = match[2];
            return `Neuer Spieler: ${makePlayerLink(playerName, playerId)}`;
        }
        return text;
    } else if (item.art === 'ELFDESTAGES') {
        const data = JSON.parse(item.text);
        if (Array.isArray(data)) {
            // Gruppiere Spieler nach Position (Torwart/Abwehr/Mittelfeld/Sturm)
            const positionOrder = ['keeper', 'defender', 'midfielder', 'striker'];
            const positionLabels = { keeper: 'Torwart', defender: 'Abwehr', midfielder: 'Mittelfeld', striker: 'Sturm' };
            const positionIcons = { keeper: '🧤', defender: '🛡️', midfielder: '⚡', striker: '⚽' };

            const groups = {};
            data.forEach(p => {
                const pos = p.position || 'unknown';
                if (!groups[pos]) groups[pos] = [];
                groups[pos].push(p);
            });

            const sortedPositions = Object.keys(groups).sort((a, b) => positionOrder.indexOf(a) - positionOrder.indexOf(b));

            let html = '<div class="elfdestages-groups">';
            let grandTotal = 0;
            sortedPositions.forEach(pos => {
                const players = groups[pos];
                const label = positionLabels[pos] || pos;
                const icon = positionIcons[pos] || '•';
                const posPoints = players.reduce((sum, p) => sum + (Number(p.punkte) || 0), 0);
                grandTotal += posPoints;

                html += '<div class="elfdestages-group">';
                html += `<div class="elfdestages-group__header">`;
                html += `<span class="elfdestages-group__icon">${icon}</span>`;
                html += `<span class="elfdestages-group__label">${label}</span>`;
                html += `<span class="elfdestages-group__total">gesamt: ${posPoints} Pkt.</span>`;
                html += '</div>';
                players.forEach(p => {
                    const playerLink = makePlayerLink(p.playerName, p.playerId);
                    const ownerId = p.owner != null ? String(p.owner) : '';
                    const ownerName = (ownerId === '1') ? 'Computer' : (userMap.get(ownerId) || (p.ownerName || ownerId));
                    const ownerHtml = makeOwnerLink(ownerName, ownerId);
                    const clubId = getClubIdForPlayer(p.playerId);
                    const clubLogoHtml = getClubLogoHtml(clubId, p.playerName);
                    const stats = getPlayerMatchdayStats(p.playerId);
                    const statsHtml = buildPlayerStatsHtml(stats);
                    const punkteText = Number(p.punkte).toLocaleString('de-DE') + ' Pkt.';
                    html += `<div class="elfdestages-player">`;
                    html += `<span class="elfdestages-player__logo">${clubLogoHtml}</span>`;
                    html += `<span class="elfdestages-player__name">${playerLink}</span>`;
                    html += `<span class="elfdestages-player__points" title="${punkteText}">${p.punkte}</span>`;
                    html += `<span class="elfdestages-player__owner">${ownerHtml}</span>`;
                    html += `${statsHtml}`;
                    html += `</div>`;
                });
                html += '</div>';
            });
            html += '</div>';
            // Grand total stored on item for detail view header
            item._elfTotalPoints = grandTotal;
            html += `<div class="elfdestages-total">ELF DES TAGES – ${grandTotal} Pkt.</div>`;
            return html;
        }
        return item.text;
    } else if (item.art === 'USERPOINTS') {
        const data = JSON.parse(item.text);
        const userLink = makeUserLink(data.userName, data.userID);
        return `${userLink}: ${data.gamedayPoints} Pkt. (Gesamt: ${data.totalPoints})`;
    } else if (item.art === 'TRANSFER_STORNO') {
        const data = JSON.parse(item.text);
        const buyer = data.buyer || 'Computer';
        const seller = data.seller || 'Computer';
        const stornoFrom = data.stornoFrom || 'Unbekannt';
        const price = data.price ? ` für ${Number(data.price).toLocaleString('de-DE')} €` : '';
        const mv = data.playerValue ? ` <span style="color:var(--muted);font-weight:400;font-size:0.9em;">(MW: ${formatValue(data.playerValue)})</span>` : '';
        const buyerLink = makeUserLink(buyer, data.buyerId);
        const sellerLink = makeUserLink(seller, data.sellerId);
        const playerLink = makePlayerLink(data.playerName, data.playerId);
        return `STORNO: ${playerLink} (${price}${mv}) – war ${sellerLink} → ${buyerLink}, storniert von ${stornoFrom}`;
    } else if (item.art === 'SPIELERSTATUS') {
        // Original: "Statuswechsel: Robert Skov (33158) ist jetzt VERLETZT"
        // Ziel: "● Robert Skov ist jetzt VERLETZT" mit klickbarem Spielernamen
        let text = item.text;
        // Player-ID extrahieren (in Klammern)
        const idMatch = text.match(/\((\d+)\)/);
        const playerId = idMatch ? idMatch[1] : null;
        // "Statuswechsel: " entfernen
        text = text.replace(/^Statuswechsel:\s*/, '');
        // ID in Klammern entfernen
        text = text.replace(/\s*\(\d+\)/, '');
        // Spielername verlinken (steht vor "ist jetzt/wieder")
        const nameMatch = text.match(/^([^\s]+(?:\s+[^\s]+)*)\s+ist\s+(?:jetzt|wieder)/);
        if (nameMatch && playerId) {
            const playerName = nameMatch[1];
            const playerLink = makePlayerLink(playerName, playerId);
            text = text.replace(playerName, playerLink);
        }
        // Status-Dot HINZUFÜGEN – erst nach dem Link ist aufgebaut, damit der
        // Dot nicht innerhalb des <a>-Tags landet (kein visueller Strich/Rand).
        const statusMatch = text.match(/ist (?:jetzt|wieder) ([A-Z_ÄÖÜ]+)/);
        if (statusMatch) {
            const status = statusMatch[1];
            const dot = getStatusDot(status);
            text = `${dot} ${text}`;
        }
        return text;
    }
    return item.text;
}

// ===== Filter: liefert für einen Tag die gefilterten News (oder null = Tag ausblenden) =====
// ===== Filter: liefert für einen Tag die gefilterten News (oder null = Tag ausblenden) =====
function filterDayNews(day) {
    const term = searchFilter;
    const selUser = userFilterVal;
    const selUserName = selUser ? userMap.get(selUser) : '';
    const selType = typeFilter;

    // Vor-Filter: POSITIONSWECHSEL mit unbekannter alter Position entfernen
    let news = (day.news || []).filter(item => {
        if (item.art === 'POSITIONSWECHSEL') {
            try {
                const d = JSON.parse(item.text);
                const oldPos = (d.oldPos || '').toUpperCase().trim();
                // Nur wenn oldPos UNBEKANNT/UNKNOWN ist, filtern
                if (oldPos === '' || oldPos === 'UNBEKANNT' || oldPos === 'UNKNOWN') {
                    return false;
                }
            } catch (e) {
                // Bei JSON-Fehler: filtern
                return false;
            }
        }
        return true;
    });

    // Haupt-Filter
    news = news.filter(item => {
        // Newstyp-Filter
        if (selType && item.art !== selType) return false;
        // Textsuche (Roh-Text + Art)
        if (term) {
            const haystack = (item.text + ' ' + item.art).toLowerCase();
        }
        // User-Filter: Name/ID im Text, oder Owner des Spielers
        if (selUser) {
            const matchUser = item.text.includes(selUserName) ||
                              item.text.includes(selUser) ||
                              (item.text.includes('"playerId":') &&
                                (() => {
                                    try {
                                        const d = JSON.parse(item.text);
                                        const pid = d.playerId != null ? String(d.playerId) : (d.playerID != null ? String(d.playerID) : '');
                                        if (pid && ownersMap.get(pid) === selUserName) return true;
                                        // bei ELFDESTAGES: Array
                                        if (Array.isArray(d)) {
                                            return d.some(p => String(p.playerId) === selUser || ownersMap.get(String(p.playerId)) === selUserName);
                                        }
                                        return false;
                                    } catch (e) { return false; }
                                })());
        }
        return true;
    });

    // Sonderfall: Wenn nach Filtern nur noch 0 oder 1 POSITIONSWECHSEL übrig sind, diese komplett ausblenden
    const posChanges = news.filter(n => n.art === 'POSITIONSWECHSEL');
    if (posChanges.length <= 1) {
        news = news.filter(n => n.art !== 'POSITIONSWECHSEL');
    }

    return news.length > 0 ? news : null;
}

function applyAllFilters() {
    desktopNewsRenderedCount = DESKTOP_NEWS_BATCH_SIZE;
    filteredNewsDays = [];
    for (const day of allNewsDays) {
        const news = filterDayNews(day);
        if (news !== null) {
            filteredNewsDays.push({ date: day.date, news: news });
        }
    }
    renderNewsDayList();
    renderMobileNewsFeed();
    // falls aktuell gewählter Tag noch da ist, Detail neu rendern
    if (selectedDay) {
        const stillThere = filteredNewsDays.find(d => d.date === selectedDay.date);
        if (stillThere) {
            selectedDay = stillThere;
            renderNewsDetail(selectedDay);
        }
    }
}

// ===== Filter-UI setup =====
function setupNewsFilters() {
    // Dropdowns befüllen
    const typeSel = document.getElementById('newsTypeFilter');
    const userSel = document.getElementById('userFilter');
    const resetBtn = document.getElementById('resetFilters');

    if (typeSel) {
        [...allTypes].sort((a, b) => a.localeCompare(b)).forEach(type => {
            const opt = document.createElement('option');
            opt.value = type;
            opt.textContent = type;
            typeSel.appendChild(opt);
        });
        typeSel.addEventListener('change', () => {
            typeFilter = typeSel.value;
            applyAllFilters();
        });
    }

    if (userSel) {
        allUsers.sort((a, b) => a.name.localeCompare(b.name)).forEach(u => {
            const opt = document.createElement('option');
            opt.value = u.id;
            opt.textContent = u.name;
            userSel.appendChild(opt);
        });
        userSel.addEventListener('change', () => {
            userFilterVal = userSel.value;
            applyAllFilters();
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            const search = document.getElementById('newsSearch');
            if (search) search.value = '';
            if (typeSel) typeSel.value = '';
            if (userSel) userSel.value = '';
            searchFilter = '';
            typeFilter = '';
            userFilterVal = '';
            applyAllFilters();
        });
    }

    // Textsuche
    const searchInput = document.getElementById('newsSearch');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            searchFilter = e.target.value.toLowerCase();
            applyAllFilters();
        });
    }
}

async function initNewsPage() {
    try {
        const response = await fetch(DATA_URLS.news);
        const newsData = await response.json();

        // Zeigt den Zeitstempel aus News.json an, nicht das aktuelle Browserdatum.
        const lastUpdateElement = document.getElementById('newsLastUpdate');
        if (lastUpdateElement) {
            const lastUpdate = String(newsData.lastUpdate || '').trim();
            lastUpdateElement.textContent = lastUpdate
                ? 'Letzte Datenaktualisierung: ' + lastUpdate
                : 'Letzte Datenaktualisierung: unbekannt';
        }
        allNewsDays = (newsData.newsDB || []).map(day => ({ ...day, news: (day.news || []).filter(item => IS_COMMUNITY_MODE || !['TRANSFER', 'TRANSFER_STORNO', 'OWNERCHANGE', 'USERPOINTS'].includes(item.art)) })).filter(day => day.news.length).sort((a, b) => {
            // DD.MM.YYYY -> YYYYMMDD für Vergleich
            const parse = d => {
                const [day, month, year] = d.date.split('.');
                return parseInt(year + month + day, 10);
            };
            return parse(b) - parse(a); // absteigend: neueste zuerst
        });

        // Typen + Spieler sammeln
        allNewsDays.forEach(day => {
            (day.news || []).forEach(n => allTypes.add(n.art));
        });

        // Initial: alle News anzeigen (Filter werden danach angewendet)
        filteredNewsDays = allNewsDays.map(day => {
            const filtered = filterDayNews(day);
            return filtered ? { date: day.date, news: filtered } : null;
        }).filter(d => d !== null);

        // User + Owners laden (best-effort, Filter brauchen sie)
        if (IS_COMMUNITY_MODE) await Promise.all([
            (async () => {
                try {
                    const r = await fetch(DATA_URLS.users);
                    const userData = await r.json();
                    allUsers = [];
                    userData.forEach(userEntry => {
                        if (userEntry.user && userEntry.user.id != null) {
                            userMap.set(String(userEntry.user.id), userEntry.user.name);
                            allUsers.push({ id: String(userEntry.user.id), name: userEntry.user.name });
                        }
                    });
                } catch (e) {
                    console.warn('Userdaten nicht geladen (Filter beschränkt):', e.message);
                }
            })(),
            (async () => {
                try {
                    const r = await fetch(DATA_URLS.playerToUser);
                    const playerToUserMap = await r.json();
                    (Array.isArray(playerToUserMap) ? playerToUserMap : []).forEach(item => {
                        const keys = Object.keys(item);
                        if (keys.length === 1) {
                            ownersMap.set(keys[0], userMap.get(String(item[keys[0]])) || '');
                        }
                    });
                } catch (e) {
                    console.warn('PlayerToUser nicht geladen:', e.message);
                }
            })()
        ]);

        await loadClubsData();

        // KPI-Kacheln befüllen (News-Dashboard)
        updateNewsKpis();

        // Points-DB & Spieler-DB vorab laden (best-effort)
        try {
            if (typeof window.getPointsDb === 'function') {
                _newsPointsDb = await window.getPointsDb();
                console.log('Points-DB loaded:', _newsPointsDb ? _newsPointsDb.length : 0, 'entries');
            }
        } catch (e) {
            console.warn('Points-DB vorabladen fehlgeschlagen:', e.message);
        }
        try {
            if (typeof window.getPlayerDb === 'function') {
                _newsPlayerDb = await window.getPlayerDb();
                console.log('Player-DB loaded:', _newsPlayerDb ? _newsPlayerDb.length : 0, 'entries');
            }
        } catch (e) {
            console.warn('Spieler-DB vorabladen fehlgeschlagen:', e.message);
        }

        setupNewsFilters();
        renderNewsDayList();
        renderMobileNewsFeed();

        if (window.innerWidth > 760 && filteredNewsDays.length > 0) {
            selectNewsDay(filteredNewsDays[0].date);
        }
    } catch (error) {
        console.error('Error initNewsPage:', error);
        const errorEl = document.getElementById('errorState');
        if (errorEl) {
            errorEl.style.display = 'block';
            const msg = document.getElementById('errorMessage');
            if (msg) msg.textContent = error.message;
        }
    }
}



async function loadClubsData() {
    try {
        const response = await fetch(DATA_URLS.clubs);
        const clubsData = await response.json();
        clubsMap = new Map(clubsData.map(club => [club.id.toString(), club.name]));
    } catch (error) {
        console.error('Error loading clubs:', error);
    }
}

function getClubName(clubId) {
    if (!clubId) return null;
    return clubsMap.get(String(clubId).trim()) || null;
}

// Desktop-News werden in 25er-Schritten aufgebaut; mobil bleibt die bestehende Ansicht unverändert.
const DESKTOP_NEWS_BATCH_SIZE = 25;
let desktopNewsRenderedCount = DESKTOP_NEWS_BATCH_SIZE;
let desktopNewsObserver = null;

/** Rendert die linke Datums-/Rubrikenliste. Desktop lädt weitere Tage erst beim Scrollen. */
function renderNewsDayList() {
    const listDiv = document.getElementById('newsDayList');
    if (!listDiv) return;

    // Alte Beobachter immer lösen, auch wenn ein Filter keine Treffer liefert.
    if (desktopNewsObserver) {
        desktopNewsObserver.disconnect();
        desktopNewsObserver = null;
    }
    listDiv.onscroll = null;

    if (filteredNewsDays.length === 0) {
        listDiv.innerHTML = `<div style="padding:24px; text-align:center; color:var(--muted); font-size:var(--fs-sm);">Keine News gefunden.</div>`;
        return;
    }

    const isDesktop = window.innerWidth > 760;
    const selectedIndex = selectedDay
        ? filteredNewsDays.findIndex(day => day.date === selectedDay.date)
        : -1;
    const requiredCount = selectedIndex >= 0
        ? Math.ceil((selectedIndex + 1) / DESKTOP_NEWS_BATCH_SIZE) * DESKTOP_NEWS_BATCH_SIZE
        : DESKTOP_NEWS_BATCH_SIZE;
    const visibleCount = isDesktop
        ? Math.min(filteredNewsDays.length, Math.max(desktopNewsRenderedCount, requiredCount))
        : filteredNewsDays.length;
    const previousScrollTop = listDiv.scrollTop;

    listDiv.innerHTML = filteredNewsDays.slice(0, visibleCount).map(day => {
        const isSelected = selectedDay && selectedDay.date === day.date;
        const totalNews = day.news.length;

        const typeCounts = {};
        day.news.forEach(n => {
            typeCounts[n.art] = (typeCounts[n.art] || 0) + 1;
        });

        const artColors = {
            'ELFDESTAGES':     '#3b82f6',
            'NEW_PLAYER':      '#f59e0b',
            'TRANSFER':        '#10b981',
            'TRANSFER_STORNO': '#ef4444',
            'POSITIONSWECHSEL':'#f97316',
            'SPIELERSTATUS':   '#9734f3',
            'USERPOINTS':      '#06b6d4',
            'VEREINSWECHSEL':  '#22c55e',
            'OWNERCHANGE':     '#ec4899'
        };

        const typeSummary = Object.entries(typeCounts).map(([art, count]) => {
            let c = artColors[art] || "var(--accent)";
            // ELFDESTAGES + POSITIONSWECHSEL im selben Tag -> Lila
            if (art === "ELFDESTAGES" && typeCounts["POSITIONSWECHSEL"]) {
                c = "#a855f7";
            }
            return '<span style="color:' + c + '; font-weight:700;">' + art + '</span>: ' + count;
        }).join(" \u2022 ");
        let firstPreview = '';
        try {
            const first = day.news[0];
            if (first && first.text.startsWith('{')) {
                const d = JSON.parse(first.text);
                if (Array.isArray(d)) firstPreview = `${d.length} Elfdestage`;
                else if (d.playerName) { firstPreview = d.playerName + (d.buyer ? (d.seller ? ': ' + d.seller + ' → ' + d.buyer : '') : (d.userName ? d.userName : '')); }
                else firstPreview = first.text.substring(0, 50);
            } else {
                firstPreview = first ? first.text.replace(/^Statuswechsel:\s*/, '').replace(/\s*\(\d+\)/, '') : '';
            }
        } catch (e) {
            firstPreview = day.news[0]?.text || '';
        }
        if (firstPreview.length > 45) firstPreview = firstPreview.substring(0, 45) + '…';

        return `
            <button type="button" class="em-item ${isSelected ? 'is-on' : ''}" onclick="selectNewsDay('${day.date}', true)">
                <div class="av" style="background:var(--accent-soft); color:var(--accent-text); display:flex; align-items:center; justify-content:center; font-weight:700; font-size:10px; width:36px; height:36px; border-radius:8px; border:1px solid var(--line);">
                    ${totalNews}
                </div>
                <span class="cell__text">
                    <span class="em-item__top">
                        <b>${day.date}</b>
                        <small>${totalNews} News</small>
                    </span>
                    <span class="em-item__subj" style="color:var(--muted); font-size:var(--fs-sm); font-weight:500;">${typeSummary}</span>
                </span>
            </button>
        `;
    }).join('');

    // Der Sentinel liegt innerhalb des linken Scrollbereichs. Erst wenn er
    // beim Scrollen sichtbar wird, werden die nächsten 25 Datums-Einträge gebaut.
    if (isDesktop && visibleCount < filteredNewsDays.length) {
        const sentinel = document.createElement('div');
        sentinel.className = 'desktop-news-list-sentinel';
        sentinel.setAttribute('aria-hidden', 'true');
        sentinel.style.cssText = 'height:1px; pointer-events:none;';
        listDiv.appendChild(sentinel);
        listDiv.scrollTop = previousScrollTop;

        if ('IntersectionObserver' in window) {
            desktopNewsObserver = new IntersectionObserver(entries => {
                if (entries.some(entry => entry.isIntersecting)) {
                    desktopNewsRenderedCount = Math.min(
                        visibleCount + DESKTOP_NEWS_BATCH_SIZE,
                        filteredNewsDays.length
                    );
                    renderNewsDayList();
                }
            }, { root: listDiv, rootMargin: '220px 0px' });
            desktopNewsObserver.observe(sentinel);
        } else {
            // Fallback für Browser ohne IntersectionObserver.
            listDiv.onscroll = () => {
                if (listDiv.scrollTop + listDiv.clientHeight >= listDiv.scrollHeight - 80) {
                    desktopNewsRenderedCount = Math.min(
                        visibleCount + DESKTOP_NEWS_BATCH_SIZE,
                        filteredNewsDays.length
                    );
                    listDiv.onscroll = null;
                    renderNewsDayList();
                }
            };
        }
    } else {
        listDiv.scrollTop = previousScrollTop;
        listDiv.onscroll = null;
    }
}

/**
 * Rendert auf Mobilgeräten alle gefilterten News-Tage fortlaufend.
 * Die Desktop-Tagesliste und der separate Detailbereich bleiben unverändert.
 */
let mobileFeedRenderedCount = 0;
let mobileFeedObserver = null;
const MOBILE_NEWS_BATCH_SIZE = 10;

/**
 * Fügt einen News-Tagesblock zur mobilen Liste hinzu.
 * Nur der neueste Tag ist initial geöffnet; ältere Tage bleiben eingeklappt.
 */
function appendMobileNewsBatch(feed) {
    const end = Math.min(mobileFeedRenderedCount + MOBILE_NEWS_BATCH_SIZE, filteredNewsDays.length);

    for (let index = mobileFeedRenderedCount; index < end; index++) {
        const day = filteredNewsDays[index];
        const dayCard = document.createElement('section');
        dayCard.className = 'mobile-news-day';

        // Alle Tageskarten bleiben geöffnet; nur die Statistik ist einklappbar.
        feed.insertBefore(dayCard, feed.querySelector('.mobile-news-feed-sentinel'));
        renderNewsDetail(day, dayCard);
    }

    mobileFeedRenderedCount = end;
    const sentinel = feed.querySelector('.mobile-news-feed-sentinel');
    if (sentinel) sentinel.hidden = mobileFeedRenderedCount >= filteredNewsDays.length;
}
/**
 * Rendert mobil zunächst zehn Tagesblöcke und lädt beim Scrollen jeweils zehn nach.
 * Die Desktop-Tagesliste und der separate Detailbereich bleiben unverändert.
 */
function renderMobileNewsFeed() {
    const feed = document.getElementById('mobileNewsFeed');
    if (!feed || window.innerWidth > 760) return;

    if (mobileFeedObserver) {
        mobileFeedObserver.disconnect();
        mobileFeedObserver = null;
    }

    feed.replaceChildren();
    mobileFeedRenderedCount = 0;

    if (filteredNewsDays.length === 0) {
        feed.innerHTML = '<div class="mobile-news-empty">Keine News gefunden.</div>';
        return;
    }

    const sentinel = document.createElement('div');
    sentinel.className = 'mobile-news-feed-sentinel';
    sentinel.setAttribute('aria-hidden', 'true');
    feed.appendChild(sentinel);
    appendMobileNewsBatch(feed);

    if (mobileFeedRenderedCount < filteredNewsDays.length && 'IntersectionObserver' in window) {
        mobileFeedObserver = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                appendMobileNewsBatch(feed);
            }
        }, { rootMargin: '500px 0px' });
        mobileFeedObserver.observe(sentinel);
    }
}

function selectNewsDay(date, scrollToDetail = false) {
    // in gefilterter Liste suchen, sonst in original
    let day = filteredNewsDays.find(d => d.date === date) || allNewsDays.find(d => d.date === date);
    if (!day) return;
    selectedDay = day;
    renderNewsDayList();
    renderNewsDetail(day);
    if (scrollToDetail) {
        const detail = document.getElementById('newsDetail');
        if (window.innerWidth <= 760) {
            detail?.focus({ preventScroll: true });
            detail?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            document.querySelector('.em-item.is-on')?.focus();
        }
    }

    if (window.innerWidth <= 760) {
        const em = document.querySelector('.em');
        if (em) em.classList.add('has-msg');
    }
}

async function renderNewsDetail(day, targetElement = null) {
    const detailDiv = targetElement || document.getElementById('newsDetail');
    if (!detailDiv) return;

    let html = `
        <div class="em-read card card--flush" style="padding: 20px;">
            <div class="em-read__bar" style="border-bottom:1px solid var(--line); padding-bottom:14px; margin-bottom:16px;">
                <div class="em-read__subj">${day.date}</div>
            </div>
    `;

    // Gruppieren nach Art
    const grouped = {};
    day.news.forEach(n => {
        if (!grouped[n.art]) grouped[n.art] = [];
        grouped[n.art].push(n);
    });

    // Sort: TRANSFER zuerst, danach alphabetisch
    const sortedArts = Object.keys(grouped).sort((a, b) => {
        if (a === 'TRANSFER') return -1;
        if (b === 'TRANSFER') return 1;
        return a.localeCompare(b);
    });

    if (sortedArts.length === 0) {
        html += `<div style="padding: 24px; text-align: center; color: var(--muted);">Keine News für diesen Tag.</div>`;
    } else {
        for (const art of sortedArts) {
            const items = grouped[art];
            // Zwei Typen umbenennen
            let displayName = art;
            if (art === 'ELFDESTAGES') displayName = 'ELF DES TAGES';
            if (art === 'NEW_PLAYER') displayName = 'NEUER SPIELER';

            // Badge: bei ELFDESTAGES Gesamtpunkte, sonst Anzahl
            let badgeText = items.length;
            if (art === 'ELFDESTAGES') {
                let elfTotal = 0;
                try {
                    items.forEach(pItem => {
                        const d = JSON.parse(pItem.text);
                        if (Array.isArray(d)) elfTotal += d.reduce((s, p) => s + (Number(p.punkte) || 0), 0);
                    });
                } catch (e) { }
                badgeText = elfTotal + ' Pkt.';
            }

            // Rubrik-spezifische Farbe (Farbliche Trennung der Rubriken)
            const artColors = {
                'ELFDESTAGES':     { accent: '#3b82f6', soft: 'rgba(245,158,11,0.12)' },
                'NEW_PLAYER':      { accent: '#f59e0b', soft: 'rgba(34,197,94,0.12)' },
                'TRANSFER':        { accent: '#10b981', soft: 'rgba(59,130,246,0.12)' },
                'TRANSFER_STORNO': { accent: '#ef4444', soft: 'rgba(239,68,68,0.12)' },  // STORNO rot
                'POSITIONSWECHSEL':{ accent: '#f97316', soft: 'rgba(168,85,247,0.12)' },  // Lila, andere Farbe
                'SPIELERSTATUS':   { accent: '#9734f3', soft: 'rgba(249,115,22,0.12)' },
                'USERPOINTS':      { accent: '#06b6d4', soft: 'rgba(6,182,212,0.12)' },
                'VEREINSWECHSEL':  { accent: '#22c55e', soft: 'rgba(16,185,129,0.12)' },
                'OWNERCHANGE':     { accent: '#ec4899', soft: 'rgba(236,72,153,0.12)' }
            };
            const col = artColors[art] || { accent: 'var(--accent)', soft: 'var(--accent-soft)' };

            html += `
                <div class="card card--flush news-art-card" style="margin-bottom: 16px; overflow:hidden; border:1px solid var(--line);">
                    <div class="news-art-collapsible" style="margin-bottom: 0;">
                        <div style="padding: 12px 16px; border-bottom:1px solid var(--line); font-weight:700; color:${col.accent}; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onclick="this.parentNode.querySelector('ul').classList.toggle('collapsed');">
                            <span style="display:flex; align-items:center; gap:8px;">${displayName}</span>
                            <span class="badge" style="background:${col.soft}; color:${col.accent}; padding:2px 8px; border-radius:12px;">${badgeText}</span>
                        </div>
                        <ul class="news-art-list" style="list-style:none; padding:0; margin:0;">
            `;

            if (art === 'USERPOINTS') {
                // Spieltagspunkte als Rangliste darstellen (höchste Punktzahl zuerst).
                const ranking = items.map(item => {
                    try {
                        const value = JSON.parse(item.text);
                        return { data: value, points: Number(value.gamedayPoints) || 0 };
                    } catch (error) { return null; }
                }).filter(entry => entry && entry.data)
                  .sort((a, b) => b.points - a.points);

                let previousPoints = null;
                let currentRank = 0;
                html += '<li class="userpoints-list-item"><div class="userpoints-ranking">';
                ranking.forEach((entry, index) => {
                    if (previousPoints === null || entry.points < previousPoints) currentRank = index + 1;
                    previousPoints = entry.points;
                    const rankClass = currentRank <= 3 ? ' userpoints-rank--top-' + currentRank : '';
                    const medal = currentRank === 1 ? '👑' : (currentRank === 2 ? '🥈' : (currentRank === 3 ? '🥉' : String(currentRank)));
                    const value = entry.data;
                    const userLink = makeUserLink(value.userName, value.userID);
                    html += `
                        <div class="userpoints-row${rankClass}">
                            <span class="userpoints-rank" aria-label="Platz ${currentRank}">${medal}</span>
                            <span class="userpoints-name">${userLink}</span>
                            <strong class="userpoints-points">${entry.points.toLocaleString('de-DE')} <small>Pkt.</small></strong>
                            <span class="userpoints-total">Gesamt: ${Number(value.totalPoints || 0).toLocaleString('de-DE')}</span>
                        </div>`;
                });
                html += '</div></li>';
            } else {
                for (const item of items) {
                    let itemText = '';
                    try { itemText = renderItemText(item); }
                    catch (e) { itemText = item.text; }
                    html += `
                        <li style="padding: 10px 16px; border-bottom: 1px solid var(--line-2); font-size: var(--fs-md); color:var(--ink-2); line-height:1.5;">
                            ${itemText}
                        </li>`;
                }
            }

            html += `</ul></div></div>`;
        }
    }

    html += `</div>`;
    detailDiv.innerHTML = html;

    // Mobil nur unter der neuesten (ersten) Tageskarte Statistiken anzeigen.
    // Auf Desktop bleibt die Statistik im ausgewählten Detailbereich verfügbar.
    const isFirstMobileDay = !targetElement ||
        (filteredNewsDays.length > 0 && day.date === filteredNewsDays[0].date);
    if (isFirstMobileDay && typeof window.renderDailyNewsStatistics === 'function') {
        window.renderDailyNewsStatistics(day, detailDiv);
    }

    // ELFDESTAGES: Namensspalte buendig ueber alle Positionen
    // (Breite = laengster Name + kleiner Puffer)
    requestAnimationFrame(() => {
        const groupsEl = detailDiv.querySelector('.elfdestages-groups');
        const container = groupsEl || detailDiv;
        const nameEls = container.querySelectorAll('.elfdestages-player__name');
        let maxW = 0;
        nameEls.forEach(el => {
            const w = el.scrollWidth || el.offsetWidth || 0;
            if (w > maxW) maxW = w;
        });
        if (maxW > 0) {
            const newW = (maxW + 10) + 'px';
            container.style.setProperty('--elf-name-w', newW);
            console.log('[ELFDESTAGES] name width set to', newW, '(' + nameEls.length + ' names measured)');
        } else {
            console.warn('[ELFDESTAGES] no names measured for width');
        }
    });
}

// ===== News-Dashboard KPIs (kpiTotalNews / kpiNewsToday / kpiTransfers) =====
function updateNewsKpis() {
    const elTotal = document.getElementById('kpiTotalNews');
    const elToday = document.getElementById('kpiNewsToday');
    const elTransfers = document.getElementById('kpiTransfers');
    if (!elTotal && !elToday && !elTransfers) return;

    const todayStr = getLocalDateStr();
    let todayCount = 0;
    let transferCount = 0;

    allNewsDays.forEach(day => {
        (day.news || []).forEach(n => {
            if (n.art === 'TRANSFER' || n.art === 'TRANSFER_STORNO') transferCount++;
            if (day.date === todayStr) todayCount++;
        });
    });

    const total = allNewsDays.reduce((sum, day) => sum + (day.news || []).length, 0);

    if (elTotal) elTotal.textContent = total;
    if (elToday) elToday.textContent = todayCount;
    if (elTransfers) elTransfers.textContent = transferCount;
}

// Retry-Button
const retryBtn = document.getElementById('retryBtn');
if (retryBtn) {
    retryBtn.addEventListener('click', () => {
        document.getElementById('errorState').style.display = 'none';
        initNewsPage();
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initNewsPage();
});
