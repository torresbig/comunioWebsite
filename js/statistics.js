"use strict";

(function () {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const number = value => value === null || value === undefined || (typeof value === 'string' && !value.trim()) || !Number.isFinite(Number(value)) ? null : Number(value);
  const fmt = value => value === null ? '—' : value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const money = value => value === null ? '—' : `${fmt(value)} €`;
  const compact = value => value === null ? '—' : Math.abs(value) >= 1000000
    ? `${(value / 1000000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mio. €` : money(value);
  const signedMoney = value => value === null ? '—' : `${value > 0 ? '+' : ''}${money(value)}`;
  const id = value => String(value ?? '');
  const isManager = value => id(value) !== '' && id(value) !== '0' && id(value) !== '1';
  const dateValue = value => {
    const match = String(value || '').match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (!match) return null;
    const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
    return date.getFullYear() === Number(match[3]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[1]) ? date.getTime() : null;
  };
  const sourceDefinitions = {
    users: { label: 'Manager', valid: Array.isArray },
    players: { label: 'Spieler', valid: data => Array.isArray(data?.playerDB), required: true },
    news: { label: 'Transfers', valid: data => Array.isArray(data?.newsDB) },
    points: { label: 'Spieltagsdaten', valid: data => data?.pointsMap && typeof data.pointsMap === 'object' && !Array.isArray(data.pointsMap) },
    lineups: { label: 'Aufstellungen', valid: data => data && typeof data === 'object' && !Array.isArray(data) },
    matchdayInfo: { label: 'Spieltagstermine', valid: data => data && typeof data === 'object' && !Array.isArray(data) },
    injuries: { label: 'Spielerstatus', valid: data => data?.injuriedAndBannedPlayer && typeof data.injuriedAndBannedPlayer === 'object' },
    clubs: { label: 'Vereine', valid: Array.isArray },
    playerToUser: { label: 'Besitzer', valid: Array.isArray }
  };
  let state, chart, missedPointsChart;

  async function fetchSource(key, definition) {
    if (!DATA_URLS[key] || (!IS_COMMUNITY_MODE && key === 'news')) return definition.valid([]) ? [] : null;
    const response = await fetch(DATA_URLS[key]);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!definition.valid(data)) throw new Error('Unbekanntes Datenformat');
    return data;
  }

  async function load() {
    $('loadingState').hidden = false;
    $('errorState').hidden = true;
    $('mainArea').hidden = true;
    const entries = Object.entries(sourceDefinitions);
    const results = await Promise.allSettled(entries.map(([key, definition]) => fetchSource(key, definition)));
    const sources = {};
    const unavailable = [];
    entries.forEach(([key, definition], index) => {
      const result = results[index];
      if (result.status === 'fulfilled') sources[key] = result.value;
      else {
        console.warn(`[Statistik] ${definition.label} nicht verfügbar:`, result.reason);
        unavailable.push(definition.label);
      }
    });
    const missingRequired = entries.filter(([key, definition]) => definition.required && !sources[key]);
    if (missingRequired.length) {
      $('loadingState').hidden = true;
      $('errorMessage').textContent = `Die Daten für ${missingRequired.map(([, item]) => item.label).join(' und ')} konnten nicht geladen werden.`;
      $('errorState').hidden = false;
      return;
    }

    const owners = IS_COMMUNITY_MODE && sources.playerToUser ? Object.assign({}, ...sources.playerToUser) : null;
    const managers = (sources.users || []).filter(user => isManager(user.user?.id));
    const players = sources.players.playerDB.filter(player => player && id(player.id));
    const transferResult = IS_COMMUNITY_MODE && sources.news ? extractTransfers(sources.news) : null;
    state = {
      sources, managers, players, owners,
      managersById: new Map(managers.map(user => [id(user.user.id), user])),
      playersById: new Map(players.map(player => [id(player.id), player])),
      clubsById: new Map((sources.clubs || []).map(club => [id(club.id), club])),
      finance: window.hasFinanceAccess(),
      transfers: transferResult?.transfers ?? null
    };
    const notices = [];
    if (unavailable.length) notices.push(`Nicht verfügbar: ${unavailable.join(', ')}.`);
    if (transferResult?.invalid) notices.push(`${transferResult.invalid} Transferereignisse konnten nicht ausgewertet werden; Transferstatistiken sind nicht verfügbar.`);
    if (transferResult?.unlinked) notices.push('Ein Storno konnte keinem Transfer zugeordnet werden; Transferstatistiken sind nicht verfügbar.');
    $('statsNotice').hidden = !notices.length;
    $('statsNotice').textContent = notices.join(' ');
    const ownedOption = $('playerScope').querySelector('[value="owned"]');
    if (ownedOption) ownedOption.disabled = !owners;
    if (!owners) $('playerScope').value = 'all';
    document.querySelectorAll('.finance-hidden').forEach(element => element.classList.toggle('show', state.finance));
    if (IS_COMMUNITY_MODE) {
      renderUsers();
      renderMissedPointsStatistics();
    } else {
      const missedSection = $('missedPointsSection');
      if (missedSection) missedSection.hidden = true;
    }
    renderPlayers();
    $('loadingState').hidden = true;
    $('mainArea').hidden = false;
    renderPointsChart();
  }

  function extractTransfers(news) {
    const events = news.newsDB.flatMap(day => (Array.isArray(day.news) ? day.news : []).filter(event => event.art === 'TRANSFER' || event.art === 'TRANSFER_STORNO').map(event => ({ ...event, date: event.date || day.date })));
    const parsed = [];
    let invalid = 0;
    events.forEach(event => {
      try {
        const data = JSON.parse(event.text);
        if (!data || typeof data !== 'object') throw new Error('Ungültiger Transfer');
        parsed.push({ ...data, eventId: id(event.id), playerId: id(event.playerId ?? data.playerId), date: event.date, time: dateValue(event.date), art: event.art });
      } catch (error) {
        invalid++;
        console.warn('[Statistik] Transferereignis konnte nicht gelesen werden:', error);
      }
    });
    const unlinked = parsed.some(event => event.art === 'TRANSFER_STORNO' && !event.origTransferId);
    const cancelled = new Set(parsed.filter(event => event.art === 'TRANSFER_STORNO' && event.origTransferId).map(event => id(event.origTransferId)));
    return { transfers: unlinked || invalid ? null : parsed.filter(event => event.art === 'TRANSFER' && !cancelled.has(event.eventId)), invalid, unlinked };
  }

  function formatShortUsername(name) {
    const clean = String(name || '').trim();
    if (!clean || clean === 'Computer') return clean || 'Computer';
    const parts = clean.split(/\s+/).filter(Boolean);
    return parts.length < 2 ? clean : `${parts[0]} ${Array.from(parts[parts.length - 1])[0]}.`;
  }
  function userLink(user) {
    const name = user.user.name || user.user.loginName || 'Unbekannt';
    const label = `<span class="username-full">${esc(name)}</span><span class="username-short">${esc(formatShortUsername(name))}</span>`;
    return `<a class="news-link news-link--user" href="useruebersicht.html?userId=${encodeURIComponent(id(user.user.id))}">${label}</a>`;
  }

  function playerLink(playerId, name) {
    return playerId && state.playersById.has(id(playerId))
      ? `<a class="news-link news-link--player" href="${esc(getPlayerUrl(playerId))}">${esc(name)}</a>`
      : esc(name || 'Unbekannter Spieler');
  }

  function makeLeaderboard(container, title, description, entries, options = {}) {
    if (!entries.length && options.hideEmpty) return;
    const article = document.createElement('article');
    article.className = 'stat-card';
    const shown = entries.slice(0, 10);
    const rows = shown.map((entry, index) => `
      <li class="lb-item"${index >= 3 ? ' hidden' : ''}>
        <span class="lb-rank">${index + 1}.</span>
        ${entry.logo || ''}
        <div class="lb-info"><span class="lb-name">${entry.name}</span>${entry.meta ? `<span class="lb-meta" title="${esc(entry.meta)}">${esc(entry.meta)}</span>` : ''}</div>
        <span class="lb-value${entry.tone ? ` lb-value--${entry.tone}` : ''}">${esc(entry.value)}</span>
      </li>`).join('');
    article.innerHTML = `<div class="stat-card__head"><h3 class="stat-card__title">${esc(title)}</h3><span class="stat-card__count">Top ${Math.min(3, shown.length)}</span></div>
      ${description ? `<p class="statistics-card-description muted">${esc(description)}</p>` : ''}
      ${rows ? `<ol class="leaderboard-list">${rows}</ol>` : '<p class="muted">Keine auswertbaren Daten vorhanden.</p>'}
      ${shown.length > 3 ? '<button type="button" class="stat-card__footer statistics-expand" aria-expanded="false">Top 10 anzeigen ↓</button>' : ''}`;
    const button = article.querySelector('.statistics-expand');
    if (button) button.addEventListener('click', () => {
      const expanded = button.getAttribute('aria-expanded') === 'true';
      article.querySelectorAll('.lb-item').forEach((row, index) => { if (index >= 3) row.hidden = expanded; });
      button.setAttribute('aria-expanded', String(!expanded));
      button.textContent = expanded ? 'Top 10 anzeigen ↓' : 'Weniger anzeigen ↑';
      article.querySelector('.stat-card__count').textContent = `Top ${expanded ? 3 : shown.length}`;
    });
    container.appendChild(article);
  }

  function sortEntries(entries, direction = -1) {
    return entries.slice().sort((a, b) => direction * (a.raw - b.raw) || a.sortName.localeCompare(b.sortName, 'de') || id(a.sortId).localeCompare(id(b.sortId), 'de', { numeric: true }));
  }

  function managerEntry(user, raw, value, meta = '') {
    return { raw, value, meta, name: userLink(user), sortName: user.user.name || '', sortId: user.user.id };
  }

  function transferCounts() {
    if (!state.transfers) return null;
    const counts = new Map();
    state.transfers.forEach(transfer => {
      const involved = new Set([id(transfer.buyerId), id(transfer.sellerId)].filter(managerId => state.managersById.has(managerId)));
      involved.forEach(managerId => counts.set(managerId, (counts.get(managerId) || 0) + 1));
    });
    return counts;
  }

  function renderUsers() {
    const users = state.managers;
    const counts = transferCounts();
    const teamValues = users.map(user => number(user.teamValue));
    const pointValues = users.map(user => number(user.punkte));
    const sumComplete = values => values.length && values.every(value => value !== null) ? values.reduce((sum, value) => sum + value, 0) : null;
    const totalTeam = sumComplete(teamValues);
    const totalPoints = sumComplete(pointValues);
    const transfers = state.transfers?.filter(transfer => state.managersById.has(id(transfer.buyerId)) || state.managersById.has(id(transfer.sellerId))) ?? null;
    const prices = transfers?.map(transfer => number(transfer.price));
    const volume = prices && prices.every(value => value !== null && value >= 0) ? prices.reduce((sum, value) => sum + value, 0) : null;
    $('kpiTotalUsers').textContent = fmt(users.length);
    $('kpiTotalTeamValue').textContent = compact(totalTeam);
    $('kpiAvgTeamValue').textContent = compact(totalTeam !== null && users.length ? totalTeam / users.length : null);
    $('kpiTotalPoints').textContent = fmt(totalPoints);
    $('kpiTotalTransfers').textContent = transfers ? fmt(transfers.length) : '—';
    $('kpiTransferVolume').textContent = compact(volume);
    const matchdays = users.flatMap(user => Object.keys(user.punkteHistorie || {}).map(Number).filter(Number.isFinite));
    $('statsPeriod').textContent = `${users.length} Manager · ${matchdays.length ? `Spieltage bis ${Math.max(...matchdays)}` : 'Spieltag nicht verfügbar'}`;
    renderTopPerformers(counts);
    renderTransfers(transfers);
    renderFinance(counts);
    renderUserLeaderboards(counts, transfers);
  }

  function renderTopPerformers(counts) {
    const points = sortEntries(state.managers.filter(user => number(user.punkte) !== null).map(user => managerEntry(user, number(user.punkte), `${fmt(number(user.punkte))} Pkt.`)));
    $('topPerformers').innerHTML = points.slice(0, 5).map((entry, index) => `<div class="db-goal__item"><span class="db-goal__item-rank">${index + 1}.</span><span class="db-goal__item-name">${entry.name}</span><span class="db-goal__item-value">${esc(entry.value)}</span></div>`).join('') || '<p class="muted">Keine Punktedaten vorhanden.</p>';
    const categories = [
      ['Höchster Teamwert', user => number(user.teamValue), compact],
      ['Meiste Punkte', user => number(user.punkte), value => `${fmt(value)} Pkt.`],
      ...(counts ? [['Meiste Transfers', user => counts.get(id(user.user.id)) || 0, fmt]] : []),
      ...(state.finance ? [['Bester Kontostand', user => number(user.guthaben), money]] : [])
    ];
    const results = categories.flatMap(([label, getter, format]) => {
      const entries = sortEntries(state.managers.flatMap(user => {
        const value = getter(user);
        return value === null ? [] : [managerEntry(user, value, format(value))];
      }));
      return entries.length ? [{ label, entry: entries[0] }] : [];
    });
    $('bestPerformers').innerHTML = results.map(({ label, entry }, index) => `<div class="db-top__row"><span class="db-top__rank">${index + 1}</span><div class="db-top__info"><div class="db-top__name">${entry.name}</div><div class="db-top__meta">${esc(label)}</div></div><div class="db-top__value">${esc(entry.value)}</div></div>`).join('') || '<p class="muted">Keine Bestleistungen verfügbar.</p>';
  }

  function renderTransfers(transfers) {
    if (!transfers) {
      $('transferPeriod').textContent = 'Daten nicht verfügbar';
      $('transferSplit').innerHTML = '<p class="muted">Transferdaten konnten nicht geladen werden.</p>';
      $('transfersCount').textContent = 'Daten nicht verfügbar';
      $('recentTransfers').innerHTML = '';
      return;
    }
    const dated = transfers.filter(transfer => transfer.time !== null).sort((a, b) => b.time - a.time);
    $('transferPeriod').textContent = dated.length ? `Verfügbare Transfers: ${dated[dated.length - 1].date} – ${dated[0].date} · ohne Stornos` : 'Verfügbare Transfers · ohne Stornos';
    const groups = [
      ['Käufe', transfers.filter(transfer => state.managersById.has(id(transfer.buyerId)))],
      ['Verkäufe', transfers.filter(transfer => state.managersById.has(id(transfer.sellerId)))]
    ];
    const values = groups.map(([, items]) => {
      const prices = items.map(item => number(item.price));
      return prices.every(value => value !== null && value >= 0) ? prices.reduce((sum, value) => sum + value, 0) : null;
    });
    const max = Math.max(...values.filter(value => value !== null), 0);
    $('transferSplit').innerHTML = groups.map(([label, items], index) => `<div class="statistics-bar"><div class="statistics-bar__label"><span>${label} · ${fmt(items.length)}</span><strong>${esc(money(values[index]))}</strong></div><div class="statistics-bar__track" aria-hidden="true"><div class="statistics-bar__fill ${index ? 'statistics-bar__fill--sell' : ''}" style="width:${max && values[index] !== null ? values[index] / max * 100 : 0}%"></div></div></div>`).join('');
    $('transfersCount').textContent = `${fmt(transfers.length)} Transfers · ohne Stornos`;
    $('recentTransfers').innerHTML = dated.slice(0, 5).map(transfer => {
      const player = state.playersById.get(id(transfer.playerId));
      const name = player?.name || transfer.playerName || 'Unbekannter Spieler';
      return `<div class="db-queue__row"><div class="db-queue__avatar">${esc(name.charAt(0))}</div><div class="db-queue__info"><div class="db-queue__name">${playerLink(transfer.playerId, name)}</div><div class="db-queue__meta">${esc(transfer.seller || '?')} → ${esc(transfer.buyer || '?')} · ${esc(transfer.date)}</div></div><div class="db-queue__value">${esc(money(number(transfer.price)))}</div></div>`;
    }).join('') || '<p class="muted">Keine datierten Transfers vorhanden.</p>';
  }

  function renderFinance(counts) {
    if (!state.finance) return;
    const labels = [...$('userTable').querySelectorAll('th')].map(header => header.textContent);
    const rows = state.managers.map(user => {
      const balance = number(user.guthaben), team = number(user.teamValue), buys = number(user.buyValue), sells = number(user.sellValue);
      const values = [user.user.name || '', balance, team, balance !== null && team !== null ? balance + team : null, counts ? counts.get(id(user.user.id)) || 0 : null, number(user.punkte), number(user.punkteGeld), buys, sells, buys !== null && sells !== null ? sells - buys : null];
      const tr = document.createElement('tr');
      values.forEach((value, index) => {
        const td = document.createElement('td');
        td.dataset.sortValue = value === null ? '' : String(value);
        td.dataset.label = labels[index];
        if (index === 0) td.innerHTML = userLink(user);
        else {
          td.textContent = index === 4 || index === 5 ? fmt(value) : index === 9 ? signedMoney(value) : money(value);
          if (index !== 4 && index !== 5 && value !== null) td.classList.toggle('negative', value < 0);
        }
        tr.appendChild(td);
      });
      return tr;
    });
    $('userTableBody').replaceChildren(...rows);
    const table = $('userTable');
    table.querySelectorAll('th').forEach((header, index) => {
      const text = header.textContent;
      header.setAttribute('aria-sort', 'none');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'statistics-sort';
      button.textContent = text;
      header.replaceChildren(button);
      button.addEventListener('click', () => {
        const ascending = header.getAttribute('aria-sort') !== 'ascending';
        table.querySelectorAll('th').forEach(item => item.setAttribute('aria-sort', 'none'));
        header.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
        const sorted = [...$('userTableBody').rows].sort((a, b) => {
          const first = a.cells[index].dataset.sortValue, second = b.cells[index].dataset.sortValue;
          if (first === '' || second === '') return first === second ? 0 : first === '' ? 1 : -1;
          const result = index === 0 ? first.localeCompare(second, 'de') : Number(first) - Number(second);
          return ascending ? result : -result;
        });
        $('userTableBody').replaceChildren(...sorted);
      });
    });
  }

  /**
   * Verknüpft ausschließlich direkt aufeinanderfolgende Transfers desselben Spielers.
   * Ein Manager-Ergebnis entsteht nur, wenn er einen Spieler kauft und beim
   * unmittelbar nächsten Transfer wieder verkauft. Der Computer ist dabei nur
   * Gegenpartei und wird nie als Manager-Ranglisteneintrag geführt.
   *
   * Da die Quelldaten teilweise nur ein Datum ohne Uhrzeit enthalten, wird die
   * Reihenfolge innerhalb eines Tages anhand der ursprünglichen News-Reihenfolge
   * beibehalten. Die Transferliste wird dafür vorab chronologisch sortiert.
   */
  function getCompletedManagerDeals(transfers) {
    if (!transfers) return null;
    const byPlayer = new Map();
    const incompletePlayers = new Set();
    transfers.forEach((transfer, index) => {
      const playerId = id(transfer.playerId);
      if (!playerId) return;
      if (transfer.time === null) {
        incompletePlayers.add(playerId);
        return;
      }
      if (!byPlayer.has(playerId)) byPlayer.set(playerId, []);
      byPlayer.get(playerId).push({ transfer, index });
    });

    const deals = [];
    byPlayer.forEach((items, playerId) => {
      // Fehlt ein Datum, lässt sich der direkte Nachfolger nicht sicher bestimmen.
      if (incompletePlayers.has(playerId)) return;
      let ambiguousOrder = false;
      for (let index = 0; index < items.length; index++) {
        for (let next = index + 1; next < items.length; next++) {
          if (items[index].transfer.time !== items[next].transfer.time) break;
          const firstId = Number(items[index].transfer.eventId);
          const secondId = Number(items[next].transfer.eventId);
          if (!Number.isFinite(firstId) || !Number.isFinite(secondId) || firstId === secondId) ambiguousOrder = true;
        }
      }
      // Bei mehreren Transfers am selben Tag muss die News-ID die Reihenfolge
      // eindeutig festlegen. Andernfalls wird kein Ergebnis geraten.
      if (ambiguousOrder) return;
      items.sort((a, b) => {
        const dateDifference = a.transfer.time - b.transfer.time;
        if (dateDifference) return dateDifference;
        return Number(a.transfer.eventId) - Number(b.transfer.eventId);
      });
      for (let index = 0; index < items.length - 1; index++) {
        const purchase = items[index].transfer;
        const sale = items[index + 1].transfer;
        const managerId = id(purchase.buyerId);
        // Nur ein tatsächlicher Besitzzeitraum desselben Managers zählt.
        if (!state.managersById.has(managerId) || managerId !== id(sale.sellerId)) continue;
        const buyPrice = number(purchase.price);
        const sellPrice = number(sale.price);
        if (buyPrice === null || buyPrice < 0 || sellPrice === null || sellPrice < 0) continue;
        deals.push({ managerId, purchase, sale, buyPrice, sellPrice, profit: sellPrice - buyPrice });
      }
    });
    return deals;
  }

  function renderUserLeaderboards(counts, transfers) {
    const container = $('leaderboardGrid');
    container.replaceChildren();
    const managerRanking = (title, getter, format, description) => {
      const entries = state.managers.flatMap(user => {
        const value = getter(user);
        return value === null ? [] : [managerEntry(user, value, format(value))];
      });
      makeLeaderboard(container, title, description, sortEntries(entries));
    };
    managerRanking('Meiste Punkte', user => number(user.punkte), value => `${fmt(value)} Pkt.`, 'Aktuelle Saison');
    managerRanking('Höchster Teamwert', user => number(user.teamValue), money, 'Aktueller Kaderwert');
    if (counts) managerRanking('Meiste Transfers', user => counts.get(id(user.user.id)) || 0, value => `${fmt(value)} Transfers`, 'Käufe und Verkäufe · ohne Stornos');
    if (!transfers) return;

    const transferRanking = (title, deals, getTransfer, description) => {
      const entries = deals.flatMap(deal => {
        const transfer = getTransfer(deal);
        const value = number(transfer.price);
        if (value === null || value < 0) return [];
        const name = state.playersById.get(id(transfer.playerId))?.name || transfer.playerName || 'Unbekannter Spieler';
        return [{
          raw: value,
          value: money(value),
          name: playerLink(transfer.playerId, name),
          meta: `${transfer.seller || '?'} → ${transfer.buyer || '?'} · ${transfer.date || 'Datum unbekannt'}`,
          sortName: name,
          sortId: transfer.eventId
        }];
      });
      makeLeaderboard(container, title, description, sortEntries(entries));
    };

    const completedDeals = getCompletedManagerDeals(transfers);
    // Ein Kauf/Verkauf erscheint erst, wenn derselbe Manager den Spieler beim
    // unmittelbar folgenden Transfer wieder abgibt. Computer bleibt Gegenpartei.
    transferRanking('Teuerste Käufe', completedDeals, deal => deal.purchase,
      'Abgeschlossene Besitzzeiträume von Ligamanagern · nur bis zum nächsten Transfer');
    transferRanking('Teuerste Verkäufe', completedDeals, deal => deal.sale,
      'Abgeschlossene Besitzzeiträume von Ligamanagern · nur bis zum nächsten Transfer');

    const dealRanking = (title, side, direction) => {
      const entries = completedDeals.flatMap(deal => {
        const delta = deal.profit;
        if (direction === -1 ? delta <= 0 : delta >= 0) return [];
        const transfer = side === 'buyer' ? deal.purchase : deal.sale;
        const name = state.playersById.get(id(transfer.playerId))?.name || transfer.playerName || 'Unbekannter Spieler';
        return [{
          raw: delta,
          value: signedMoney(delta),
          name: playerLink(transfer.playerId, name),
          meta: `${state.managersById.get(deal.managerId)?.user?.name || 'Manager'} · ${deal.purchase.date || 'Datum unbekannt'} → ${deal.sale.date || 'Datum unbekannt'}`,
          sortName: name,
          sortId: transfer.eventId,
          tone: delta > 0 ? 'good' : 'bad'
        }];
      });
      makeLeaderboard(container, title,
        'Verkaufspreis beim unmittelbar nächsten Transfer minus ursprünglicher Kaufpreis',
        sortEntries(entries, direction), { hideEmpty: true });
    };
    dealRanking('Beste Kaufdeals', 'buyer', -1);
    dealRanking('Schlechteste Kaufdeals', 'buyer', 1);
    dealRanking('Beste Verkaufsdeals', 'seller', -1);
    dealRanking('Schlechteste Verkaufsdeals', 'seller', 1);
  }

  /**
   * Ermittelt liegen gelassene Punkte communityweit als Übergangslösung.
   * Die Besitzhistorie wird aus dem aktuellen Besitzerstand und späteren Transfers
   * rückwärts rekonstruiert. Die endgültige fachliche Berechnung soll aus Java kommen.
   */
  function renderMissedPointsStatistics() {
    const section = $('missedPointsSection');
    const ranking = $('missedPointsRanking');
    const detail = $('missedPointsDetail');
    if (!section || !ranking || !detail) return;
    section.hidden = false;

    const sources = state.sources;
    if (!sources.lineups || !sources.matchdayInfo || !sources.points || !sources.playerToUser || !state.transfers) {
      ranking.innerHTML = '<p class="muted">Die benötigten Aufstellungs-, Transfer- oder Spieltagsdaten sind nicht vollständig verfügbar. Die Auswertung kann deshalb nicht zuverlässig erstellt werden.</p>';
      detail.hidden = true;
      $('missedPointsSecureTotal').textContent = '—';
      $('missedPointsUncertainTotal').textContent = '—';
      $('missedPointsManagerCount').textContent = '—';
      return;
    }

    const currentOwners = new Map();
    sources.playerToUser.forEach(item => {
      if (!item || typeof item !== 'object') return;
      Object.entries(item).forEach(([playerId, ownerId]) => {
        if (playerId && ownerId !== null && ownerId !== undefined) currentOwners.set(String(playerId), String(ownerId));
      });
    });

    const dateKey = value => {
      const raw = String(value || '').trim();
      const german = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      if (german) return german[3] + '-' + german[2].padStart(2, '0') + '-' + german[1].padStart(2, '0');
      return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : '';
    };
    const transfersByPlayer = new Map();
    let invalidTransfer = false;
    state.transfers.forEach(transfer => {
      const playerId = id(transfer.playerId);
      const sellerId = id(transfer.sellerId);
      const buyerId = id(transfer.buyerId);
      const day = dateKey(transfer.date);
      if (!playerId || !sellerId || !buyerId || !day) {
        invalidTransfer = true;
        return;
      }
      if (!transfersByPlayer.has(playerId)) transfersByPlayer.set(playerId, []);
      transfersByPlayer.get(playerId).push({ playerId, sellerId, buyerId, day });
    });
    if (invalidTransfer) {
      ranking.innerHTML = '<p class="muted">Mindestens ein Transfer besitzt keine eindeutige Spieler-, Käufer-, Verkäufer- oder Datumsangabe. Die Rangliste wird vorsichtshalber nicht berechnet.</p>';
      detail.hidden = true;
      $('missedPointsSecureTotal').textContent = '—';
      $('missedPointsUncertainTotal').textContent = '—';
      $('missedPointsManagerCount').textContent = '—';
      return;
    }

    const results = new Map(state.managers.map(manager => [id(manager.user.id), {
      manager, secureTotal: 0, uncertainTotal: 0, affectedMatchdays: 0,
      secureEntries: [], uncertainEntries: [], incompleteMatchdays: []
    }]));
    const matchdays = Object.keys(sources.matchdayInfo).filter(key => /^\d+$/.test(key)).map(Number).sort((a,b) => a-b);

    matchdays.forEach(matchday => {
      const info = sources.matchdayInfo[String(matchday)];
      const kickoff = info && info.earliestKickoff;
      const kickoffDay = dateKey(kickoff);
      if (!kickoffDay || info.isStarted === false) return;

      // Besitzstand am Spieltagsbeginn: spätere Transfers rückwärts auflösen.
      const ownersAtKickoff = new Map(currentOwners);
      const ambiguousPlayers = new Set();
      const sameDayByPlayer = new Map();
      transfersByPlayer.forEach((entries, playerId) => {
        const later = entries.filter(entry => entry.day > kickoffDay);
        const sameDay = entries.filter(entry => entry.day === kickoffDay);
        if (sameDay.length) sameDayByPlayer.set(playerId, sameDay);
        const grouped = new Map();
        later.forEach(entry => {
          if (!grouped.has(entry.day)) grouped.set(entry.day, []);
          grouped.get(entry.day).push(entry);
        });
        [...grouped.entries()].sort((a,b) => b[0].localeCompare(a[0])).forEach(([, daily]) => {
          if (daily.length !== 1) {
            ambiguousPlayers.add(playerId);
            return;
          }
          const transfer = daily[0];
          if (ownersAtKickoff.get(playerId) !== transfer.buyerId) {
            ambiguousPlayers.add(playerId);
            return;
          }
          ownersAtKickoff.set(playerId, transfer.sellerId);
        });
      });

      const dayLineups = sources.lineups[String(matchday)] || {};
      results.forEach((result, managerId) => {
        const lineup = dayLineups[managerId];
        if (!lineup) return;
        const players = Array.isArray(lineup.players) ? lineup.players : [];
        const starters = new Set(players
          .filter(player => player && player.substitute !== true && player.id !== null && player.id !== undefined)
          .map(player => id(player.id)));
        if (starters.size !== 11) {
          result.incompleteMatchdays.push(matchday);
          return;
        }

        const records = [];
        ownersAtKickoff.forEach((ownerId, playerId) => {
          if (ownerId !== managerId || starters.has(playerId)) return;
          const sameDay = sameDayByPlayer.get(playerId) || [];
          // Verkauf am Kickoff-Tag bei Nicht-Startern zählt als vor Spieltagsbeginn erfolgt.
          if (sameDay.some(transfer => transfer.sellerId === managerId)) return;

          const pointsEntry = sources.points.pointsMap && sources.points.pointsMap[playerId]
            ? sources.points.pointsMap[playerId][String(matchday)] : null;
          const points = number(pointsEntry && pointsEntry.points);
          if (points === null || points <= 0) return;

          const uncertain = ambiguousPlayers.has(playerId)
            || sameDay.length > 1
            || sameDay.some(transfer => transfer.buyerId === managerId);
          const player = state.playersById.get(playerId);
          records.push({
            playerId,
            name: player && player.name ? player.name : 'Spieler ' + playerId,
            matchday, points, uncertain
          });
        });

        records.forEach(record => {
          if (record.uncertain) {
            result.uncertainEntries.push(record);
            result.uncertainTotal += record.points;
          } else {
            result.secureEntries.push(record);
            result.secureTotal += record.points;
          }
        });
        if (records.some(record => !record.uncertain)) result.affectedMatchdays += 1;
      });
    });

    const ordered = [...results.values()].sort((a,b) =>
      b.secureTotal - a.secureTotal
      || b.uncertainTotal - a.uncertainTotal
      || String(a.manager.user.name || '').localeCompare(String(b.manager.user.name || ''), 'de')
    );
    const secureTotal = ordered.reduce((sum,item) => sum + item.secureTotal, 0);
    const uncertainTotal = ordered.reduce((sum,item) => sum + item.uncertainTotal, 0);
    const managersWithPoints = ordered.filter(item => item.secureTotal > 0).length;
    $('missedPointsSecureTotal').textContent = fmt(secureTotal);
    $('missedPointsUncertainTotal').textContent = fmt(uncertainTotal);
    $('missedPointsManagerCount').textContent = fmt(managersWithPoints);

    const max = Math.max(0, ...ordered.map(item => item.secureTotal));
    let showAll = false;
    let selectedManagerId = ordered.length ? id(ordered[0].manager.user.id) : '';
    const renderRanking = () => {
      const visible = showAll ? ordered : ordered.slice(0, 10);
      ranking.innerHTML = visible.map((item,index) => {
        const managerId = id(item.manager.user.id);
        const selected = managerId === selectedManagerId;
        const name = item.manager.user.name || item.manager.user.loginName || 'Unbekannt';
        const uncertainHint = item.uncertainTotal > 0 ? ' · ' + fmt(item.uncertainTotal) + ' unsicher*' : '';
        return '<button type="button" class="missed-rank-row' + (selected ? ' is-selected' : '') + '" data-manager-id="' + esc(managerId) + '" aria-pressed="' + (selected ? 'true' : 'false') + '">' +
          '<span class="missed-rank-number">' + (index + 1) + '</span>' +
          '<span class="missed-rank-main"><span class="missed-rank-name">' + esc(name) + '</span>' +
          '<span class="missed-rank-meta">' + fmt(item.affectedMatchdays) + ' Spieltage' + esc(uncertainHint) + '</span>' +
          '<span class="missed-rank-track"><span style="width:' + (max ? item.secureTotal / max * 100 : 0) + '%"></span></span></span>' +
          '<strong class="missed-rank-value">' + fmt(item.secureTotal) + ' Pkt.</strong></button>';
      }).join('') || '<p class="muted">Keine sicher zugeordneten Punkte vorhanden.</p>';
      const expandButton = $('missedPointsExpand');
      if (expandButton) {
        expandButton.hidden = ordered.length <= 10;
        expandButton.textContent = showAll ? 'Weniger Manager anzeigen' : 'Alle ' + ordered.length + ' Manager anzeigen';
        expandButton.setAttribute('aria-expanded', String(showAll));
      }
      ranking.querySelectorAll('[data-manager-id]').forEach(button => {
        button.addEventListener('click', () => {
          selectedManagerId = button.dataset.managerId;
          ranking.querySelectorAll('[data-manager-id]').forEach(row => {
            const selected = row === button;
            row.classList.toggle('is-selected', selected);
            row.setAttribute('aria-pressed', String(selected));
          });
          renderManagerDetail(results.get(button.dataset.managerId));
        });
      });
    };

    const expandButton = $('missedPointsExpand');
    if (expandButton) {
      expandButton.onclick = () => {
        showAll = !showAll;
        renderRanking();
      };
    }
    renderRanking();
    if (ordered.length) renderManagerDetail(ordered[0]);
    else detail.hidden = true;
  }

  /**
   * Zeigt Spieltagsverlauf und Spieler-Details eines ausgewählten Managers.
   * @param {Object} result Berechnetes Ergebnis eines Managers.
   */
  function renderManagerDetail(result) {
    const detail = $('missedPointsDetail');
    if (!detail || !result) return;
    detail.hidden = false;
    const name = result.manager.user.name || result.manager.user.loginName || 'Unbekannt';
    $('missedPointsSelectedName').textContent = name;
    $('missedPointsSelectedMeta').textContent =
      fmt(result.secureTotal) + ' sichere Punkte · ' + fmt(result.affectedMatchdays) + ' betroffene Spieltage';

    const safeByDay = new Map();
    result.secureEntries.forEach(entry => {
      if (!safeByDay.has(entry.matchday)) safeByDay.set(entry.matchday, []);
      safeByDay.get(entry.matchday).push(entry);
    });
    const days = [...safeByDay.keys()].sort((a,b) => a-b);
    const chartStatus = $('missedPointsChartStatus');
    if (missedPointsChart) {
      missedPointsChart.destroy();
      missedPointsChart = null;
    }
    if (days.length && typeof Chart !== 'undefined') {
      chartStatus.hidden = true;
      missedPointsChart = new Chart($('missedPointsChart'), {
        type: 'bar',
        data: {
          labels: days.map(day => 'ST ' + day),
          datasets: [{
            label: 'Liegen gelassene Punkte',
            data: days.map(day => safeByDay.get(day).reduce((sum,entry) => sum + entry.points, 0)),
            // Vertikaler Verlauf wie bei den übrigen Statistik- und Trendbalken.
            backgroundColor: context => {
              const chart = context.chart;
              const area = chart.chartArea;
              if (!area) return 'rgba(38, 153, 214, 0.72)';
              const gradient = chart.ctx.createLinearGradient(0, area.bottom, 0, area.top);
              const styles = getComputedStyle(document.documentElement);
              gradient.addColorStop(0, styles.getPropertyValue('--chart-bar-start').trim() || '#258ed0');
              gradient.addColorStop(1, styles.getPropertyValue('--chart-bar-end').trim() || '#39c3c0');
              return gradient;
            },
            borderColor: '#2699d6',
            borderWidth: 1,
            borderRadius: 5,
            maxBarThickness: 34
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false, locale: 'de-DE',
          animation: { duration: 950, easing: 'easeOutQuart' },
          // Säulen starten auf der Nulllinie und wachsen nach oben.
          animations: { y: { from: context => context.chart.scales.y.getPixelForValue(0) } },
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: context => fmt(context.parsed.y) + ' Punkte' } } },
          scales: {
            x: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim() } },
            y: { beginAtZero: true, ticks: { precision: 0, color: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim() } }
          }
        }
      });
    } else {
      chartStatus.hidden = false;
      chartStatus.textContent = days.length ? 'Diagramm nicht verfügbar; die Einzelwerte stehen in der Tabelle.' : 'Keine sicheren Punkte in den verfügbaren Spieltagen.';
    }

    const rows = result.secureEntries.slice().sort((a,b) => b.matchday - a.matchday || b.points - a.points)
      .map(entry => '<tr><td>ST ' + entry.matchday + '</td><td>' + esc(entry.name) + '</td><td class="text-right">+' + fmt(entry.points) + '</td></tr>');
    $('missedPointsDetailRows').innerHTML = rows.join('')
      || '<tr><td colspan="3" class="muted">Keine sicheren Einträge vorhanden.</td></tr>';

    const uncertain = result.uncertainEntries.slice().sort((a,b) => b.matchday - a.matchday || b.points - a.points);
    $('missedPointsUncertainDetails').hidden = !uncertain.length;
    $('missedPointsUncertainRows').innerHTML = uncertain.map(entry =>
      '<tr><td>ST ' + entry.matchday + '</td><td>' + esc(entry.name) + ' <strong class="missed-points-uncertain-marker" title="Kaderzugehörigkeit nicht sicher">*</strong></td><td class="text-right">+' + fmt(entry.points) + '</td></tr>'
    ).join('');
    const incomplete = [...new Set(result.incompleteMatchdays)].sort((a,b) => a-b);
    $('missedPointsIncompleteNote').hidden = !incomplete.length;
    $('missedPointsIncompleteNote').textContent = incomplete.length
      ? 'Nicht ausgewertet: Spieltag' + (incomplete.length === 1 ? '' : 'e') + ' ' + incomplete.join(', ') + ' – keine vollständige Startelf mit genau elf eindeutigen Spielern gespeichert.'
      : '';
  }


  function renderPointsChart() {
    if (chart) { chart.destroy(); chart = null; }
    const users = state.managers.filter(user => user.punkteHistorie && typeof user.punkteHistorie === 'object');
    const days = [...new Set(users.flatMap(user => Object.keys(user.punkteHistorie).filter(key => /^\d+$/.test(key))))].sort((a, b) => Number(a) - Number(b));
    const rows = [];
    days.forEach(day => users.forEach(user => {
      const value = number(user.punkteHistorie[day]);
      if (value === null) return;
      const row = document.createElement('tr');
      [day, user.user.name || 'Unbekannt', fmt(value)].forEach(text => {
        const cell = document.createElement('td');
        cell.textContent = text;
        row.appendChild(cell);
      });
      rows.push(row);
    }));
    $('pointsChartData').replaceChildren(...rows);
    const status = $('pointsChartStatus');
    status.hidden = true;
    if (!days.length || typeof Chart === 'undefined') {
      status.textContent = days.length ? 'Diagramm nicht verfügbar. Die Punktedaten stehen in der Tabelle.' : 'Keine Spieltagsdaten verfügbar.';
      status.hidden = false;
      return;
    }
    const colors = ['#0a84ff', '#30d158', '#ffb340', '#ff6f66', '#a8d05a', '#64d2ff', '#ff7b55', '#a3b0c6', '#a78bfa', '#f472b6', '#14b8a6', '#eab308'];
    try {
      chart = new Chart($('pointsChart'), {
        type: 'line',
        data: { labels: days.map(day => `ST ${day}`), datasets: users.map((user, index) => ({ label: user.user.name || 'Unbekannt', data: days.map(day => number(user.punkteHistorie[day])), borderColor: colors[index % colors.length], backgroundColor: colors[index % colors.length], tension: 0.2, pointRadius: 2, spanGaps: false })) },
        options: { responsive: true, maintainAspectRatio: false, locale: 'de-DE', animation: { duration: 950, easing: 'easeOutQuart' }, interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom', labels: { color: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(), boxWidth: 10 } } }, scales: { x: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim(), maxTicksLimit: 10 } }, y: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim() } } } }
      });
    } catch (error) {
      console.warn('[Statistik] Punktediagramm konnte nicht erstellt werden:', error);
      status.textContent = 'Diagramm nicht verfügbar. Die Punktedaten stehen in der Tabelle.';
      status.hidden = false;
    }
  }

  function playerRows() {
    const scope = $('playerScope').value;
    return state.players.filter(player => scope === 'all' || (state.owners && state.managersById.has(id(state.owners[id(player.id)])))).map(player => {
      const entries = state.sources.points ? getPointsEntriesForPlayer(state.sources.points, id(player.id)) : [];
      const played = entries.filter(entry => {
        const status = String(entry.status || '').toUpperCase();
        return ['FULL', 'SUBOUT', 'SUBIN'].includes(status) || (!status && number(entry.active) === 1);
      });
      const sum = field => played.length && played.every(entry => number(entry[field]) !== null) ? played.reduce((total, entry) => total + number(entry[field]), 0) : null;
      const times = played.map(entry => number(entry.einsatzzeit));
      const goals = sum('tore'), assists = sum('goalAssists'), xg = sum('xgoals');
      const pointValues = played.map(entry => number(entry.points));
      const pointsComplete = played.length > 0 && pointValues.every(value => value !== null);
      const pointTotal = pointsComplete ? pointValues.reduce((total, value) => total + value, 0) : null;
      const injury = state.sources.injuries?.injuriedAndBannedPlayer?.[id(player.id)];
      const current = number(player.data?.wert), previous = number(player.data?.lastWert);
      return {
        player, played, games: played.length, entries,
        points: number(player.data?.punkte),
        average: played.length >= 3 && pointTotal !== null ? pointTotal / played.length : null,
        bestDay: pointValues.filter(value => value !== null).length ? Math.max(...pointValues.filter(value => value !== null)) : null,
        worstDay: pointValues.filter(value => value !== null).length ? Math.min(...pointValues.filter(value => value !== null)) : null,
        minutes: played.length && times.every(value => value !== null && value >= 0) ? times.reduce((total, value) => total + value, 0) : null,
        starts: played.length && played.every(entry => ['FULL', 'SUBOUT', 'SUBIN'].includes(String(entry.status || '').toUpperCase())) ? played.filter(entry => ['FULL', 'SUBOUT'].includes(String(entry.status).toUpperCase())).length : null,
        goals, assists, scorers: goals !== null && assists !== null ? goals + assists : null, xg,
        xgDelta: goals !== null && xg !== null ? goals - xg : null,
        yellow: sum('gelbekarten'), yellowRed: sum('gelbrotekarten'), red: sum('rotekarten'), ownGoals: sum('ownGoals'), pensMissed: sum('pensMissed'),
        current, delta: current !== null && previous !== null ? current - previous : null,
        injury
      };
    });
  }

  function renderPlayers() {
    const container = $('playerLeaderboards');
    container.replaceChildren();
    const rows = playerRows();
    const lastDay = number(state.sources.points?.lastProcessedMatchday);
    $('playerStatsPeriod').textContent = `${fmt(rows.length)} Spieler · ${lastDay === null ? 'verfügbare Spieltagsdaten' : `Spieltagsdaten bis Spieltag ${fmt(lastDay)}`} · Datenstand Spielerdatenbank: ${state.sources.players.lastUpdate || 'unbekannt'}`;
    const groups = [
      ['Leistung & Einsatz', [
        ['Meiste Saisonpunkte', 'points', -1, 'Aktuelle Comunio-Punkte', value => `${fmt(value)} Pkt.`],
        ['Wenigste Saisonpunkte', 'points', 1, 'Aktuelle Comunio-Punkte', value => `${fmt(value)} Pkt.`],
        ['Beste Punkte pro Einsatz', 'average', -1, 'Mindestens drei Einsätze mit vollständigen Punkten', value => `${fmt(value)} Pkt.`],
        ['Schlechteste Punkte pro Einsatz', 'average', 1, 'Mindestens drei Einsätze mit vollständigen Punkten', value => `${fmt(value)} Pkt.`],
        ['Bester Spieltag', 'bestDay', -1, 'Höchste einzelne Spieltagspunktzahl', value => `${fmt(value)} Pkt.`],
        ['Schlechtester Spieltag', 'worstDay', 1, 'Niedrigste einzelne Spieltagspunktzahl', value => `${fmt(value)} Pkt.`],
        ['Meiste Einsätze', 'games', -1, 'Erfasste Bundesliga-Einsätze', value => `${fmt(value)} Spiele`],
        ['Meiste Einsatzminuten', 'minutes', -1, 'Erfasste Spielzeit', value => `${fmt(value)} Min.`],
        ['Meiste Startelfeinsätze', 'starts', -1, 'Bundesliga-Startelf laut Spieltagsstatus', value => `${fmt(value)} Starts`]
      ]],
      ['Offensive & xG', [
        ['Meiste Tore', 'goals', -1, 'Erfasste Spieltage', value => fmt(value)],
        ['Meiste Vorlagen', 'assists', -1, 'Erfasste Spieltage', value => fmt(value)],
        ['Meiste Scorerpunkte', 'scorers', -1, 'Tore + Vorlagen', value => fmt(value)],
        ['Höchster xG-Wert', 'xg', -1, 'Erwartete Tore aus den Spieltagsdaten', value => fmt(value)],
        ['Über xG', 'xgDelta', -1, 'Tore minus erwartete Tore', value => `${value > 0 ? '+' : ''}${fmt(value)}`, value => value > 0],
        ['Unter xG', 'xgDelta', 1, 'Tore minus erwartete Tore', value => fmt(value), value => value < 0]
      ]],
      ['Marktwert', [
        ['Höchster Marktwert', 'current', -1, 'Aktueller Comunio-Marktwert', money],
        ['Größte Marktwertsteigerung', 'delta', -1, 'Aktueller Wert minus Vorwert', signedMoney, value => value > 0],
        ['Größter Marktwertverlust', 'delta', 1, 'Aktueller Wert minus Vorwert', signedMoney, value => value < 0]
      ]],
      ['Disziplin & Verfügbarkeit', [
        ['Gelbe Karten', 'yellow', -1, 'Erfasste Spieltage', value => fmt(value), value => value > 0],
        ['Gelb-rote Karten', 'yellowRed', -1, 'Erfasste Spieltage', value => fmt(value), value => value > 0],
        ['Rote Karten', 'red', -1, 'Erfasste Spieltage', value => fmt(value), value => value > 0],
        ['Eigentore', 'ownGoals', -1, 'Erfasste Spieltage', value => fmt(value), value => value > 0],
        ['Verschossene Elfmeter', 'pensMissed', -1, 'Erfasste Spieltage', value => fmt(value), value => value > 0]
      ]]
    ];
    groups.forEach(([heading, definitions]) => {
      const section = document.createElement('section');
      section.className = 'statistics-group';
      const h2 = document.createElement('h2');
      h2.textContent = heading;
      const grid = document.createElement('div');
      grid.className = 'stat-grid stat-grid--lb';
      section.append(h2, grid);
      definitions.forEach(([title, field, direction, description, format, predicate]) => {
        const entries = rows.flatMap(row => {
          const value = row[field];
          if (value === null || value === undefined || (field === 'games' && !value) || (predicate && !predicate(value))) return [];
          const player = row.player, position = player.data?.position || '', club = state.clubsById.get(id(player.data?.verein));
          const status = state.sources.injuries ? getStatusDisplayName(row.injury?.status || 'AKTIV') : 'Status unbekannt';
          const meta = [club?.name || 'Verein unbekannt', position, status, field === 'average' ? `${row.games} Einsätze` : ''].filter(Boolean).join(' · ');
          const logo = `<span class="statistics-logos"><img src="logos/${esc(getLogoFileName(id(player.data?.verein)))}" alt=""><img src="logos/${esc(getLogoPositionFilename(position))}" alt=""></span>`;
          return [{ raw: value, value: format(value), name: playerLink(player.id, player.name || `Spieler ${player.id}`), meta, logo, sortName: player.name || '', sortId: player.id }];
        });
        makeLeaderboard(grid, title, description, sortEntries(entries, direction));
      });
      if (heading === 'Disziplin & Verfügbarkeit' && state.sources.injuries) {
        const injured = rows.filter(row => row.injury?.status === 'VERLETZT').map(row => {
          const player = row.player, position = player.data?.position || '', club = state.clubsById.get(id(player.data?.verein));
          return { raw: 0, value: 'Verletzt', name: playerLink(player.id, player.name || `Spieler ${player.id}`), meta: [club?.name || 'Verein unbekannt', position, row.injury.reason].filter(Boolean).join(' · '), logo: `<span class="statistics-logos"><img src="logos/${esc(getLogoFileName(id(player.data?.verein)))}" alt=""><img src="logos/${esc(getLogoPositionFilename(position))}" alt=""></span>`, sortName: player.name || '', sortId: player.id };
        });
        makeLeaderboard(grid, 'Aktuell verletzt', 'Alphabetisch · keine Aussage über Ausfalltage', sortEntries(injured, 1));
      }
      container.appendChild(section);
    });
  }

  function initTabs() {
    const tabs = [...$('statsTabs').querySelectorAll('[role="tab"]')];
    function select(tab) {
      tabs.forEach(item => {
        const active = item === tab;
        item.classList.toggle('active', active);
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        $(item.getAttribute('aria-controls')).hidden = !active;
      });
      if (tab.id === 'statsUserTab') chart?.resize?.();
    }
    tabs.forEach(tab => tab.addEventListener('click', () => select(tab)));
    $('statsTabs').addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const index = tabs.indexOf(document.activeElement);
      if (index < 0) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      select(tabs[next]);
      tabs[next].focus();
    });
  }

  initTabs();
  $('playerScope').addEventListener('change', renderPlayers);
  function start() {
    load().catch(error => {
      console.error('[Statistik] Unerwarteter Fehler:', error);
      $('loadingState').hidden = true;
      $('mainArea').hidden = true;
      $('errorMessage').textContent = 'Die Statistiken konnten nicht dargestellt werden. Bitte erneut versuchen.';
      $('errorState').hidden = false;
    });
  }
  $('retryBtn').addEventListener('click', start);
  new MutationObserver(() => {
    if (state && !$('mainArea').hidden) renderPointsChart();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  start();
})();
