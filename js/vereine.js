/**
 * Vereinsübersicht und Vereinsdetailansicht.
 * Datenquellen bleiben die zentralen Comunio-JSON-Dateien aus config.js.
 */
(function () {
  'use strict';

  const state = { clubs: [], players: [], visiblePlayers: [], selectedClub: null };

  const byId = (id) => document.getElementById(id);
  const number = (value) => {
    if (typeof value === 'string') value = value.replace(/\./g, '').replace(',', '.');
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const formatInt = (value) => Math.round(number(value)).toLocaleString('de-DE');
  const formatValue = (value) => {
    const amount = number(value);
    if (amount >= 1000000) return (amount / 1000000).toFixed(2).replace('.', ',') + ' Mio. €';
    if (amount >= 1000) return Math.round(amount / 1000).toLocaleString('de-DE') + ' Tsd. €';
    return formatInt(amount) + ' €';
  };
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const clubUrl = (clubId) => {
    const params = new URLSearchParams();
    const current = new URLSearchParams(location.search);
    ['communityId', 'access'].forEach((key) => { if (current.has(key)) params.set(key, current.get(key)); });
    params.set('clubId', String(clubId));
    return 'vereine.html?' + params.toString();
  };
  const playerUrl = (playerId) => {
    if (typeof getPlayerUrl === 'function') return getPlayerUrl(playerId);
    return 'player.html?id=' + encodeURIComponent(playerId);
  };
  const logoUrl = (clubId) => 'logos/' + (typeof getLogoFileName === 'function' ? getLogoFileName(String(clubId)) : 'unbestimmt.png');
  const getStatus = (player) => typeof window.getPlayerStatus === 'function'
    ? window.getPlayerStatus(player.id, { unknown: player.unknown === true })
    : 'AKTIV';
  /** Ordnet den zentralen Spielerstatus den gleichen farbigen Punkten wie der Spielerdatenbank zu. */
  const getStatusDotClass = (status) => {
    const value = String(status || '').toUpperCase().trim();
    if (!value || value === 'UNBEKANNT') return 'status-dot--unbekannt';
    if (value === 'AKTIV') return 'status-dot--aktiv';
    if (value === 'AUFBAUTRAINING' || value === 'AUFBAU' || value.includes('REHA')) return 'status-dot--aufbau';
    return 'status-dot--verletzt';
  };
  const positionLogo = (position) => {
    const file = typeof getLogoPositionFilename === 'function' ? getLogoPositionFilename(position) : 'unbestimmt.png';
    return '<img class="pos-logo" src="logos/' + escapeHtml(file) + '" alt="' + escapeHtml(position || 'Unbekannt') + '" title="' + escapeHtml(position || 'Unbekannt') + '">';
  };

  async function loadData() {
    showLoading();
    try {
      const [clubsData, playerDb, injuriesData] = await Promise.all([
        fetchJSON(DATA_URLS.clubs),
        window.getPlayerDb(),
        fetchJSON(DATA_URLS.injuries).catch(() => ({}))
      ]);
      // Die bestehende Statuslogik liest aus window.injuriesMap.
      // Hier wird derselbe aktive InjuriesDB-Zweig geladen, ohne die Statusregeln zu duplizieren.
      const injuryEntries = injuriesData?.injuriedAndBannedPlayer || injuriesData?.injuredAndBannedPlayer || {};
      window.injuriesMap = new Map(Object.entries(injuryEntries).map(([id, entry]) => [String(id), entry]));
      // Besitzer sind communityabhängig; dieselbe zentrale Zuordnung wie in der Spielerdatenbank nutzen.
      if (typeof window.loadOwnersData === 'function') await window.loadOwnersData();
      state.clubs = (Array.isArray(clubsData) ? clubsData : []).filter((club) => club && club.inLiga === true && String(club.id) !== '0');
      state.players = (Array.isArray(playerDb) ? playerDb : []).filter((player) => player && player.id !== undefined && !player.data?.retired);
      state.clubs.sort((a, b) => String(a.name).localeCompare(String(b.name), 'de'));
      const params = new URLSearchParams(location.search);
      const clubId = params.get('clubId');
      if (clubId) {
        state.selectedClub = state.clubs.find((club) => String(club.id) === String(clubId)) || null;
        if (!state.selectedClub) throw new Error('Der ausgewählte Verein wurde in der aktuellen Vereinsdatenbank nicht gefunden.');
        renderClubDetail();
      } else {
        renderClubIndex();
      }
      hideLoading();
    } catch (error) {
      console.error('[Vereine] Laden fehlgeschlagen:', error);
      byId('clubsLoading').hidden = true;
      byId('clubsError').hidden = false;
      byId('clubsErrorText').textContent = error.message || 'Die Daten konnten nicht geladen werden.';
    }
  }

  function showLoading() {
    byId('clubsLoading').hidden = false;
    byId('clubsError').hidden = true;
    byId('clubsIndex').hidden = true;
    byId('clubDetail').hidden = true;
  }
  function hideLoading() { byId('clubsLoading').hidden = true; }

  function getClubPlayers(clubId) {
    return state.players.filter((player) => String(player.data?.verein ?? '') === String(clubId));
  }
  function getClubStats(club) {
    const players = getClubPlayers(club.id);
    return {
      players,
      count: players.length,
      value: players.reduce((sum, player) => sum + number(player.data?.wert), 0),
      points: players.reduce((sum, player) => sum + number(player.data?.punkte), 0)
    };
  }

  function renderClubIndex() {
    byId('clubsIndex').hidden = false;
    byId('clubDetail').hidden = true;
    const allStats = state.clubs.map((club) => ({ club, stats: getClubStats(club) }));
    const totalPlayers = allStats.reduce((sum, item) => sum + item.stats.count, 0);
    const totalValue = allStats.reduce((sum, item) => sum + item.stats.value, 0);
    const totalPoints = allStats.reduce((sum, item) => sum + item.stats.points, 0);
    byId('clubsCount').textContent = state.clubs.length;
    byId('clubsPlayersCount').textContent = formatInt(totalPlayers);
    byId('clubsTotalValue').textContent = formatValue(totalValue);
    byId('clubsTotalPoints').textContent = formatInt(totalPoints);
    byId('clubSearch').addEventListener('input', renderClubCards);
    byId('clubSort').addEventListener('change', renderClubCards);
    renderClubCards();
  }

  function renderClubCards() {
    const term = byId('clubSearch').value.trim().toLocaleLowerCase('de');
    const sort = byId('clubSort').value;
    const items = state.clubs.map((club) => ({ club, stats: getClubStats(club) }))
      .filter((item) => String(item.club.name).toLocaleLowerCase('de').includes(term));
    items.sort((a, b) => {
      if (sort === 'points') return b.stats.points - a.stats.points;
      if (sort === 'value') return b.stats.value - a.stats.value;
      if (sort === 'players') return b.stats.count - a.stats.count;
      return String(a.club.name).localeCompare(String(b.club.name), 'de');
    });
    byId('clubCards').innerHTML = items.map(({ club, stats }) =>
      '<a class="club-card card" href="' + escapeHtml(clubUrl(club.id)) + '">' +
        '<div class="club-card-top"><img src="' + escapeHtml(logoUrl(club.id)) + '" alt="" loading="lazy"><span class="club-card-arrow">↗</span></div>' +
        '<h3>' + escapeHtml(club.name) + '</h3>' +
        '<div class="club-card-stats"><span><b>' + formatInt(stats.count) + '</b><small>Spieler</small></span><span><b>' + formatValue(stats.value) + '</b><small>Kaderwert</small></span><span><b>' + formatInt(stats.points) + '</b><small>Punkte</small></span></div>' +
        '<div class="club-card-footer"><span>Kader ansehen</span><span>→</span></div>' +
      '</a>'
    ).join('');
    byId('clubEmpty').hidden = items.length > 0;
  }

  function renderClubDetail() {
    const club = state.selectedClub;
    const stats = getClubStats(club);
    const players = stats.players.slice();
    byId('clubsIndex').hidden = true;
    byId('clubDetail').hidden = false;
    byId('clubHeroLogo').src = logoUrl(club.id);
    byId('clubHeroLogo').alt = club.name;
    byId('clubHeroName').textContent = club.name;
    byId('clubHeroMeta').textContent = stats.count + ' Spieler im aktuellen Comunio-Kader';
    byId('clubPlayerCount').textContent = formatInt(stats.count);
    byId('clubTotalValue').textContent = formatValue(stats.value);
    byId('clubTotalPoints').textContent = formatInt(stats.points);
    byId('clubAveragePoints').textContent = stats.count ? (stats.points / stats.count).toLocaleString('de-DE', { maximumFractionDigits: 1 }) : '0';
    renderPositionBars(players);
    renderHighlights(players);
    byId('clubRosterMeta').textContent = 'Aktuelle Spieler · nach Comunio-Punkten sortiert';
    byId('playerSearch').addEventListener('input', renderPlayerRows);
    byId('positionFilter').addEventListener('change', renderPlayerRows);
    byId('playerSort').addEventListener('change', renderPlayerRows);
    renderPlayerRows();
  }

  function renderPositionBars(players) {
    const groups = [
      { key: 'TORHÜTER', label: 'Torwart' }, { key: 'ABWEHR', label: 'Abwehr' },
      { key: 'MITTELFELD', label: 'Mittelfeld' }, { key: 'STURM', label: 'Sturm' }
    ];
    const max = Math.max(players.length, 1);
    byId('clubPositionBars').innerHTML = groups.map((group) => {
      const count = players.filter((player) => String(player.data?.position || '').toUpperCase() === group.key).length;
      return '<div class="club-position-row"><span>' + group.label + '</span><div class="club-position-track"><i style="width:' + (count / max * 100) + '%"></i></div><b>' + count + '</b></div>';
    }).join('');
  }

  function renderHighlights(players) {
    const topPoints = players.slice().sort((a, b) => number(b.data?.punkte) - number(a.data?.punkte))[0];
    const topValue = players.slice().sort((a, b) => number(b.data?.wert) - number(a.data?.wert))[0];
    const topGoals = players.slice().sort((a, b) => number(b.data?.stats?.tore) - number(a.data?.stats?.tore))[0];
    const highlight = (label, player, value) => '<div class="club-highlight"><span>' + label + '</span><div><b>' + (player ? escapeHtml(player.name) : '—') + '</b><small>' + (player ? value : 'Keine Daten') + '</small></div></div>';
    byId('clubHighlights').innerHTML =
      highlight('Punktebester', topPoints, formatInt(topPoints?.data?.punkte) + ' Pkt.') +
      highlight('Marktwertstärkster', topValue, formatValue(topValue?.data?.wert)) +
      highlight('Torgefährlichster', topGoals, formatInt(topGoals?.data?.stats?.tore) + ' Tore');
  }

  function renderPlayerRows() {
    const term = byId('playerSearch').value.trim().toLocaleLowerCase('de');
    const position = byId('positionFilter').value;
    const sort = byId('playerSort').value;
    const players = getClubPlayers(state.selectedClub.id).filter((player) => {
      const nameMatch = String(player.name || '').toLocaleLowerCase('de').includes(term);
      const posMatch = !position || String(player.data?.position || '').toUpperCase() === position;
      return nameMatch && posMatch;
    });
    players.sort((a, b) => {
      if (sort === 'value') return number(b.data?.wert) - number(a.data?.wert);
      if (sort === 'goals') return number(b.data?.stats?.tore) - number(a.data?.stats?.tore);
      if (sort === 'name') return String(a.name).localeCompare(String(b.name), 'de');
      return number(b.data?.punkte) - number(a.data?.punkte);
    });
    state.visiblePlayers = players;
    byId('clubRosterCount').textContent = players.length + (players.length === 1 ? ' Spieler' : ' Spieler');
    byId('clubPlayerRows').innerHTML = players.map((player) => {
      const status = getStatus(player);
      const statusDotClass = getStatusDotClass(status);
      const pos = String(player.data?.position || '').toUpperCase();
      const points = number(player.data?.punkte);
      const value = number(player.data?.wert);
      const goals = number(player.data?.stats?.tore);
      const appearances = number(player.data?.stats?.playedGames);
      const ownerMap = window.globalOwnersMap instanceof Map ? window.globalOwnersMap : new Map();
      const owner = window.IS_COMMUNITY_MODE
        ? (ownerMap.get(String(player.id)) || ownerMap.get(player.id) || 'Computer')
        : '—';
      const statusTitle = typeof getStatusDisplayName === 'function' ? getStatusDisplayName(status) : status;
      return '<tr>' +
        '<td data-label="Status" class="club-status-cell" title="' + escapeHtml(statusTitle) + '">' +
          '<span class="status-dot ' + statusDotClass + '" role="img" aria-label="' + escapeHtml(statusTitle) + '" title="' + escapeHtml(statusTitle) + '"></span>' +
        '</td>' +
        '<td data-label="Spieler"><a class="club-player-link" href="' + escapeHtml(playerUrl(player.id)) + '">' + escapeHtml(player.name || 'Unbekannt') + '</a></td>' +
        '<td data-label="Position">' + positionLogo(pos) + '</td>' +
        '<td data-label="Punkte" class="text-right club-number club-points">' + formatInt(points) + '</td>' +
        '<td data-label="Marktwert" class="text-right club-number">' + formatValue(value) + '</td>' +
        '<td data-label="Tore" class="text-right club-number">' + formatInt(goals) + '</td>' +
        '<td data-label="Einsätze" class="text-right club-number">' + formatInt(appearances) + '</td>' +
        '<td data-label="Besitzer" class="club-owner-cell">' + escapeHtml(owner) + '</td>' +
      '</tr>';
    }).join('');
    byId('clubPlayerEmpty').hidden = players.length > 0;
  }

  document.addEventListener('DOMContentLoaded', function () {
    byId('clubsRetry').addEventListener('click', loadData);
    loadData();
  });
})();