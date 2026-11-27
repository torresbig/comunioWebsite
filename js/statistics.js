console.log("[Statistics] File loaded");
// ============================================================================
// STATISTIK.JS — Master Design (Cirrel Dashboard Style)
// KPI Figures, Charts, Transfer Split, Recent Transfers, User Table, Top Performers
console.log("[Statistics] File loaded");
// ============================================================================

// --- Chart.js Defaults ---
const CHART_COLORS = {
  accent: '#0a84ff',
  accentFill: 'rgba(10,132,255,0.15)',
  good: '#30d158',
  goodFill: 'rgba(48,209,88,0.15)',
  bad: '#ff6f66',
  badFill: 'rgba(255,111,102,0.15)',
  warn: '#ffb340',
  warnFill: 'rgba(255,179,64,0.15)',
  muted: '#b6bfcd',
  lines: 'rgba(255,255,255,0.05)',
  text: '#4c5566',
  userPalette: [
    '#0a84ff', '#30d158', '#ffb340', '#ff6f66', '#a8d05a',
    '#64d2ff', '#ff7b55', '#a3b0c6', '#0a50aa', '#96481e'
  ]
};

Chart.defaults.set('color', CHART_COLORS.text);
Chart.defaults.font = { family: 'Urbanist', size: 11, weight: 500 };
Chart.defaults.plugins.legend.labels.color = CHART_COLORS.muted;
Chart.defaults.plugins.legend.labels.font = { size: 11, weight: 500, family: 'Urbanist' };
Chart.defaults.plugins.legend.labels.padding = 16;
Chart.defaults.plugins.legend.position = 'bottom';
Chart.defaults.animation.duration = 400;
Chart.defaults.animation.easing = 'easeOutQuart';
Chart.defaults.responsive = true;
Chart.defaults.maintainAspectRatio = false;

const chartRegistry = new Map();
function createChart(canvasId, config, chartKey) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (chartRegistry.has(chartKey)) chartRegistry.get(chartKey).destroy();
  const chart = new Chart(ctx, config);
  chartRegistry.set(chartKey, chart);
  return chart;
}
window.addEventListener('beforeunload', () => {
  chartRegistry.forEach(c => c.destroy());
  chartRegistry.clear();
});

// --- Format Helpers ---
function fmtNum(n) { return Number(n || 0).toLocaleString('de-DE'); }
function fmtEur(n) { return '€' + fmtNum(n); }
function fmtMio(n) { return '€' + (Number(n || 0) / 1e6).toFixed(1) + 'M'; }
function fmtK(n) { return '€' + (Number(n || 0) / 1e3).toFixed(0) + 'k'; }
function pct(n) { return (n >= 0 ? '+' : '') + n.toFixed(1) + '%'; }

// --- Main Module ---
const Statistics = {
  state: {
    users: [],
    playersById: {},
    marktwerteByPlayer: {},
    pointsByPlayer: {},
    injuriesCurrent: {},
    injuriesHistory: {},
    playerToUser: {},
    clubsById: {},
    transfers: [],
    pointsHistory: [],
    lineups: {},
    hasFinanceAccess: false
  },

  async init() {
    this.state.hasFinanceAccess = window.hasFinanceAccess();

    // Apply to all finance-hidden elements
    document.querySelectorAll('.finance-hidden').forEach(el => {
      const shouldShow = this.state.hasFinanceAccess;
      el.classList.toggle('show', shouldShow);
    });

    await this.loadAllData();
    this.buildLookupMaps();
    this.renderKPIs();
    this.initCharts();
    this.renderTransferSplit();
    this.renderRecentTransfers();
    this.renderFinanceTable();
    this.renderTopPerformers();
    this.renderBestPerformers();

    document.getElementById('loadingState')?.classList.add('hidden');
  },

  async loadAllData() {
    document.getElementById('loadingState')?.classList.remove('hidden');

    const [
      usersRes,
      newsRes,
      playersRes,
      marktwerteRes,
      pointsDBRes,
      injuriesRes,
      lineupsRes,
      playerToUserRes
    ] = await Promise.all([
      fetch(DATA_URLS.users).then(r => r.json()).catch(() => []),
      fetch(DATA_URLS.news).then(r => r.json()).catch(() => ({ newsDB: [] })),
      fetch(DATA_URLS.players).then(r => r.json()).catch(() => ({ playerDB: [] })),
      fetch(DATA_URLS.marktwerte).then(r => r.json()).catch(() => []),
      fetch(DATA_URLS.points).then(r => r.json()).catch(() => ({ pointsMap: {} })),
      fetch(DATA_URLS.injuries).then(r => r.json()).catch(() => ({ injuriedAndBannedPlayer: {}, history: {} })),
      fetch(DATA_URLS.lineups).then(r => r.json()).catch(() => ({})),
      fetch(DATA_URLS.playerToUser).then(r => r.json()).catch(() => [])
    ]);

    this.state.users = usersRes || [];
    this.state.transfers = this.extractTransfers(newsRes);
    this.state.pointsHistory = this.buildPointsHistory(usersRes);

    const playerDB = playersRes?.playerDB || [];
    this.state.playersById = Object.fromEntries(playerDB.map(p => [p.id, p]));
    this.state.marktwerteByPlayer = Object.fromEntries(marktwerteRes.map(e => [e.id, e]));
    this.state.pointsByPlayer = pointsDBRes?.pointsMap || {};
    this.state.injuriesCurrent = injuriesRes?.injuriedAndBannedPlayer || {};
    this.state.injuriesHistory = injuriesRes?.history || {};
    this.state.lineups = lineupsRes || {};
    this.state.playerToUser = Object.assign({}, ...playerToUserRes.map(o => o));

    const clubsRes = await fetch(DATA_URLS.clubs).then(r => r.json()).catch(() => []);
    this.state.clubsById = Object.fromEntries(clubsRes.map(c => [c.id, c]));
  },

  extractTransfers(newsData) {
    const transfers = [];
    if (newsData?.newsDB && Array.isArray(newsData.newsDB)) {
      newsData.newsDB.forEach(day => {
        if (day.news && Array.isArray(day.news)) {
          day.news.forEach(n => {
            if (n.art === 'TRANSFER' || n.art === 'TRANSFER_STORNO') {
              try {
                const t = JSON.parse(n.text);
                t.date = n.date;
                t.id = n.id;
                t.art = n.art;
                t.playerId = n.playerId;
                transfers.push(t);
              } catch (e) {}
            }
          });
        }
      });
    }
    return transfers;
  },

  buildPointsHistory(users) {
    const points = [];
    users.forEach(user => {
      if (user.punkteHistorie && user.user) {
        Object.entries(user.punkteHistorie).forEach(([spieltag, punkte]) => {
          points.push({ userId: user.user.id, userName: user.user.name, spieltag, punkte });
        });
      }
    });
    return points;
  },

  buildLookupMaps() {}
  ,

  // --- KPI Rendering ---
  renderKPIs() {
    const usersArr = this.state.users.filter(u => u.user && u.user.id !== '1' && u.user.id !== '0');
    const totalUsers = usersArr.length;
    const totalTeamValue = usersArr.reduce((s, u) => s + (u.teamValue || 0), 0);
    const avgTeamValue = totalUsers > 0 ? totalTeamValue / totalUsers : 0;
    const totalPoints = usersArr.reduce((s, u) => s + (u.punkte || 0), 0);
    const totalTransfers = usersArr.reduce((s, u) => s + Math.abs(u.transfers || 0), 0);

    let kaufVol = 0, verkaufVol = 0;
    this.state.transfers.forEach(t => {
      const price = Number(t.price) || 0;
      if (t.art === 'TRANSFER') {
        if (this.isRealUser(t.buyerId)) kaufVol += price;
        if (this.isRealUser(t.sellerId)) verkaufVol += price;
      }
    });
    const transferVolume = kaufVol + verkaufVol;

    // Values
    document.getElementById('kpiTotalUsers').textContent = totalUsers;
    document.getElementById('kpiTotalTeamValue').textContent = fmtMio(totalTeamValue);
    document.getElementById('kpiAvgTeamValue').textContent = fmtMio(avgTeamValue);
    document.getElementById('kpiTotalPoints').textContent = fmtNum(totalPoints);
    document.getElementById('kpiTotalTransfers').textContent = totalTransfers;
    document.getElementById('kpiTransferVolume').textContent = fmtMio(transferVolume);

    // Period text
    const maxSpieltag = Math.max(...this.state.pointsHistory.map(p => parseInt(p.spieltag) || 0), 1);
    document.getElementById('statsPeriod').textContent = `Spieltag 1–${maxSpieltag} • ${totalUsers} Manager`;
    document.getElementById('goalPeriod').textContent = `Spieltag 1–${maxSpieltag}`;
    document.getElementById('transferPeriod').textContent = `Spieltag 1–${maxSpieltag}`;

    // Deltas (simplified - vs previous period)
    document.getElementById('kpiUsersDelta').textContent = '+0%'; // Placeholder
    document.getElementById('kpiTeamValueDelta').textContent = '+0%'; // Placeholder
    document.getElementById('kpiAvgDelta').textContent = '+0%'; // Placeholder
    document.getElementById('kpiPointsDelta').textContent = '+0%'; // Placeholder
    document.getElementById('kpiTransfersDelta').textContent = '+0%'; // Placeholder
    document.getElementById('kpiVolumeDelta').textContent = '+0%'; // Placeholder
  },

  // --- Charts ---
  initCharts() {
    this.initTeamwertChart();
  },

  initTeamwertChart() {
    const usersArr = this.state.users.filter(u => u.user && u.user.id !== '1' && u.user.id !== '0');
    const topUsers = usersArr
      .sort((a, b) => (b.teamValue || 0) - (a.teamValue || 0))
      .slice(0, 5);

    const datasets = topUsers.map((user, i) => {
      const playerIds = Object.keys(this.state.playerToUser).filter(pid => this.state.playerToUser[pid] === user.user.id);
      const historyMap = {};
      playerIds.forEach(pid => {
        const mv = this.state.marktwerteByPlayer[pid];
        if (mv?.data?.normal) {
          mv.data.normal.forEach(d => {
            const dateKey = d.date;
            if (!historyMap[dateKey]) historyMap[dateKey] = 0;
            historyMap[dateKey] += d.wert;
          });
        }
      });
      const sortedDates = Object.keys(historyMap).sort((a, b) => new Date(a.split('.').reverse().join('-')) - new Date(b.split('.').reverse().join('-')));
      return {
        label: user.user.name,
        data: sortedDates.map(d => ({ x: d, y: historyMap[d] })),
        borderColor: CHART_COLORS.userPalette[i % CHART_COLORS.userPalette.length],
        backgroundColor: CHART_COLORS.userPalette[i % CHART_COLORS.userPalette.length].replace(')', ',0.15)').replace('rgb', 'rgba'),
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        pointHoverRadius: 5,
        borderWidth: 2.5
      };
    });

    const allDates = [...new Set(datasets.flatMap(d => d.data.map(p => p.x)))].sort((a, b) => new Date(a.split('.').reverse().join('-')) - new Date(b.split('.').reverse().join('-')));
    const tableBody = document.getElementById('teamwertChartData');
    const rows = datasets.flatMap(dataset => dataset.data.map(point => {
      const row = document.createElement('tr');
      [point.x, dataset.label, fmtEur(point.y)].forEach(value => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      });
      return row;
    }));
    tableBody.replaceChildren(...rows);
    document.getElementById('teamwertChartEmpty').hidden = rows.length > 0;
    const formattedLabels = allDates.map(d => { const p = d.split('.'); return p[0] + '.' + p[1] + '.'; });
    const indexedDatasets = datasets.map(ds => ({
      ...ds,
      data: ds.data.map(p => ({ x: allDates.indexOf(p.x), y: p.y }))
    }));

    // Chart.js Scale Config - explicit grid objects
    // Chart.js 3.9.1 - create chart
    createChart('chartTeamwertVerlauf', {
      type: 'line',
      data: { labels: formattedLabels, datasets: indexedDatasets },
      options: {
        plugins: {
          tooltip: { mode: 'index', intersect: false, callbacks: { label: ctx => ctx.dataset.label + ': ' + fmtMio(ctx.parsed.y) } },
          legend: { display: true }
        },
        scales: {
          x: { type: 'category' },
          y: { beginAtZero: false }
        },
        interaction: { mode: 'nearest', axis: 'x', intersect: false }
      }
    }, 'teamwertVerlauf');

    // Update Y-axis labels
    const maxVal = Math.max(...indexedDatasets.flatMap(d => d.data.map(p => p.y)));
    document.getElementById('chartYMax').textContent = fmtMio(maxVal);
    document.getElementById('chartYMid').textContent = fmtMio(maxVal / 2);
    document.getElementById('chartYMin').textContent = '€0';
  },

  // --- Transfer Split (Donut-style horizontal bar) ---
  renderTransferSplit() {
    let kaufVol = 0, verkaufVol = 0, stornoVol = 0;
    this.state.transfers.forEach(t => {
      const price = Number(t.price) || 0;
      if (t.art === 'TRANSFER') {
        if (this.isRealUser(t.buyerId)) kaufVol += price;
        if (this.isRealUser(t.sellerId)) verkaufVol += price;
      } else if (t.art === 'TRANSFER_STORNO') {
        stornoVol += price;
      }
    });
    const total = kaufVol + verkaufVol + stornoVol || 1;

    const splitEl = document.getElementById('transferSplit');
    if (!splitEl) return;

    splitEl.innerHTML = '';
    const segments = [
      { key: 'kauf', val: kaufVol, color: CHART_COLORS.good, label: 'Käufe' },
      { key: 'verkauf', val: verkaufVol, color: CHART_COLORS.bad, label: 'Verkäufe' },
      { key: 'storno', val: stornoVol, color: CHART_COLORS.warn, label: 'Stornos' }
    ].filter(s => s.val > 0);

    segments.forEach(s => {
      const seg = document.createElement('div');
      seg.className = 'split__seg';
      seg.style.height = (s.val / total * 100) + '%';
      seg.style.background = s.color;
      seg.style.flexGrow = (s.val / total).toFixed(4);
      seg.title = `${s.label}: ${fmtEur(s.val)} (${(s.val/total*100).toFixed(1)}%)`;
      splitEl.appendChild(seg);
    });

    // Legend
    const legendEl = document.getElementById('transferLegend');
    if (legendEl) {
      legendEl.innerHTML = segments.map(s => `
        <span class="db-ch__legend-item">
          <span class="db-ch__legend-dot" style="background: ${s.color};"></span>
          ${s.label}: ${fmtEur(s.val)} (${(s.val/total*100).toFixed(1)}%)
        </span>
      `).join('');
    }
  },

  // --- Recent Transfers ---
  renderRecentTransfers() {
    const listEl = document.getElementById('recentTransfers');
    const countEl = document.getElementById('transfersCount');
    if (!listEl) return;

    const realTransfers = this.state.transfers.filter(t => t.art === 'TRANSFER' && this.isRealUser(t.buyerId) && this.isRealUser(t.sellerId));
    const sorted = realTransfers
      .sort((a, b) => new Date(b.date.split('.').reverse().join('-')) - new Date(a.date.split('.').reverse().join('-')))
      .slice(0, 5);

    if (countEl) countEl.textContent = `${realTransfers.length} Transfers in dieser Saison`;

    if (sorted.length === 0) {
      listEl.innerHTML = '<div style="padding: 16px; color: var(--muted); text-align: center;">Keine Transfers gefunden</div>';
      return;
    }

    listEl.innerHTML = sorted.map(t => {
      const player = this.state.playersById[t.playerId];
      const buyer = this.state.users.find(u => u.user.id === t.buyerId);
      const seller = this.state.users.find(u => u.user.id === t.sellerId);
      const price = Number(t.price) || 0;
      const isOutgoing = seller && seller.user.id === this.getCurrentUserId();
      return `
        <div class="db-queue__row">
          <div class="db-queue__avatar">${player?.name?.charAt(0) || '?'}</div>
          <div class="db-queue__info">
            <div class="db-queue__name">${player?.name || 'Unbekannt'}</div>
            <div class="db-queue__meta">${seller?.user?.name || '?'} → ${buyer?.user?.name || '?'} • ${t.date}</div>
          </div>
          <div class="db-queue__value ${isOutgoing ? 'loss' : 'profit'}">${isOutgoing ? '-' : '+'}${fmtEur(price)}</div>
        </div>
      `;
    }).join('');
  },

  getCurrentUserId() {
    // Try to get current user from URL or localStorage
    return null;
  },

  // --- Finance Table ---
  renderFinanceTable() {
    if (!this.state.hasFinanceAccess) return;

    const tableBody = document.getElementById('userTableBody');
    if (!tableBody) return;

    const usersArr = this.state.users.filter(u => u.user && u.user.id !== '1' && u.user.id !== '0');
    const START_GUTHABEN = 20000000;

    tableBody.innerHTML = usersArr.map(user => {
      const expectedKontostand = START_GUTHABEN + (user.eingenommen || 0) - (user.ausgegeben || 0) + (user.punkteEinnahmen || 0);
      const tooltip = expectedKontostand !== user.guthaben ? `Erwarteter Kontostand: ${fmtEur(expectedKontostand)}` : '';
      const ausgegebenSign = user.ausgegeben > 0 ? '-' : (user.ausgegeben < 0 ? '+' : '');
      const eingenommenSign = user.eingenommen > 0 ? '+' : (user.eingenommen < 0 ? '-' : '');
      return `
        <tr>
          <td><a class="user-name" href="useruebersicht.html?id=${user.user.id}">${user.user.name}</a></td>
          <td class="currency${user.guthaben < 0 ? ' negative' : ' positive'}"${tooltip ? ` title="${tooltip}"` : ''}>${fmtEur(user.guthaben)}</td>
          <td class="currency">${fmtEur(user.teamValue)}</td>
          <td class="currency">${fmtEur((user.teamValue || 0) + (user.guthaben || 0))}</td>
          <td class="r">${user.transfers || 0}</td>
          <td class="r">${user.punkte || 0}</td>
          <td class="currency positive">+${fmtEur(user.punkteEinnahmen)}</td>
          <td class="currency">${ausgegebenSign}${fmtEur(Math.abs(user.ausgegeben || 0))}</td>
          <td class="currency">${eingenommenSign}${fmtEur(Math.abs(user.eingenommen || 0))}</td>
          <td class="currency profit">${fmtEur((user.eingenommen || 0) - (user.ausgegeben || 0) + (user.punkteEinnahmen || 0))}</td>
        </tr>
      `;
    }).join('');

    this.bindSortableTable('userTable');
  },

  // --- Top Performers (Goal Card) ---
  renderTopPerformers() {
    const listEl = document.getElementById('topPerformers');
    const fillEl = document.getElementById('goalFill');
    const currentEl = document.getElementById('goalCurrent');
    const targetEl = document.getElementById('goalTarget');
    if (!listEl) return;

    const usersArr = this.state.users.filter(u => u.user && u.user.id !== '1' && u.user.id !== '0');
    const top = usersArr
      .sort((a, b) => (b.punkte || 0) - (a.punkte || 0))
      .slice(0, 5);

    if (top.length > 0 && fillEl) {
      const maxPunkte = top[0].punkte || 1;
      top.forEach((user, i) => {
        const pct = (user.punkte / maxPunkte) * 100;
        const item = document.createElement('div');
        item.className = 'db-goal__item';
        item.innerHTML = `
          <span class="db-goal__item-rank">${i + 1}.</span>
          <span class="db-goal__item-name">${user.user.name}</span>
          <span class="db-goal__item-value">${fmtNum(user.punkte)} Pkt</span>
        `;
        listEl.appendChild(item);
        if (i === 0 && fillEl) fillEl.style.width = '100%';
      });
      if (currentEl) currentEl.textContent = fmtNum(top[0].punkte);
      if (targetEl) targetEl.textContent = fmtNum(maxPunkte);
    }
  },

  // --- Best Performers Detail (db-top) ---
  renderBestPerformers() {
    const listEl = document.getElementById('bestPerformers');
    if (!listEl) return;

    const usersArr = this.state.users.filter(u => u.user && u.user.id !== '1' && u.user.id !== '0');

    // Best Teamwert
    const bestTeamwert = [...usersArr].sort((a, b) => (b.teamValue || 0) - (a.teamValue || 0))[0];
    // Meiste Punkte
    const mostPoints = [...usersArr].sort((a, b) => (b.punkte || 0) - (a.punkte || 0))[0];
    // Meiste Transfers
    const mostTransfers = [...usersArr].sort((a, b) => Math.abs(b.transfers || 0) - Math.abs(a.transfers || 0))[0];
    // Bester Kontostand
    const bestBalance = [...usersArr].sort((a, b) => (b.guthaben || 0) - (a.guthaben || 0))[0];
    // Effizienz (Teamwert / Punkte)
    const bestEfficiency = [...usersArr]
      .filter(u => u.punkte >= 50)
      .sort((a, b) => (a.teamValue / a.punkte) - (b.teamValue / b.punkte))[0];

    const items = [
      { label: 'Höchster Teamwert', name: bestTeamwert?.user?.name, value: fmtMio(bestTeamwert?.teamValue), meta: `${bestTeamwert?.punkte || 0} Pkt` },
      { label: 'Meiste Punkte', name: mostPoints?.user?.name, value: fmtNum(mostPoints?.punkte), meta: fmtMio(mostPoints?.teamValue) },
      { label: 'Meiste Transfers', name: mostTransfers?.user?.name, value: Math.abs(mostTransfers?.transfers || 0), meta: `${mostTransfers?.punkte || 0} Pkt` },
      ...(this.state.hasFinanceAccess ? [{ label: 'Bester Kontostand', name: bestBalance?.user?.name, value: fmtEur(bestBalance?.guthaben), meta: fmtMio(bestBalance?.teamValue) }] : []),
      { label: 'Beste Effizienz', name: bestEfficiency?.user?.name, value: fmtK(bestEfficiency?.teamValue / (bestEfficiency?.punkte || 1)), meta: `${bestEfficiency?.punkte || 0} Pkt` }
    ];

    listEl.innerHTML = items.map((item, i) => `
      <a class="db-top__row" href="useruebersicht.html?id=${this.state.users.find(u => u.user?.name === item.name)?.user?.id || ''}">
        <span class="db-top__rank">${i + 1}</span>
        <span class="db-top__thumb"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg></span>
        <div class="db-top__info">
          <div class="db-top__name">${item.name || '—'}</div>
          <div class="db-top__meta"><span>${item.label}</span></div>
        </div>
        <div class="db-top__value">${item.value}</div>
      </a>
    `).join('');
  },

  // --- Helpers ---
  isRealUser(userId) {
    return userId && userId !== '1' && userId !== '0' && userId !== 1 && userId !== 0;
  },

  bindSortableTable(tableId) {
    const table = document.getElementById(tableId);
    if (!table) return;
    table.querySelectorAll('th').forEach((header, index) => {
      header.style.cursor = 'pointer';
      header.addEventListener('click', () => {
        const rows = Array.from(table.querySelectorAll('tbody tr'));
        const isAsc = header.getAttribute('data-sort') === 'asc';
        rows.sort((a, b) => {
          const cellA = a.cells[index];
          const cellB = b.cells[index];
          let valA = cellA.textContent.trim();
          let valB = cellB.textContent.trim();
          if (index >= 1 && index <= 9) {
            valA = parseFloat(valA.replace(/[^\d.-]/g, '')) || 0;
            valB = parseFloat(valB.replace(/[^\d.-]/g, '')) || 0;
            return isAsc ? valB - valA : valA - valB;
          } else {
            return isAsc ? valB.localeCompare(valA) : valA.localeCompare(valB);
          }
        });
        table.querySelector('tbody').innerHTML = '';
        rows.forEach(row => table.querySelector('tbody').appendChild(row));
        header.setAttribute('data-sort', isAsc ? 'desc' : 'asc');
        table.querySelectorAll('th').forEach(h => { if (h !== header) h.removeAttribute('data-sort'); });
      });
    });
  }
};

Statistics.init().catch(console.error);
