// Helpers and renderer for the user info card

// Einmalig cachen, damit sich dynamische URL-Änderungen nicht auswirken.
const FINANCE_ACCESS = typeof window.hasFinanceAccess === 'function' ? window.hasFinanceAccess() : false;

// Zählt Spieltagssiege einmalig aus den bereits geladenen USERPOINTS-News.
// Bei Punktgleichheit erhalten alle punktgleichen Manager den Spieltagssieg.
let spieltagssiegerCountsCache = null;
function getSpieltagssiegerCount(userId) {
  const days = Array.isArray(newsData?.newsDB) ? newsData.newsDB : (Array.isArray(newsData) ? newsData : []);
  if (spieltagssiegerCountsCache === null) {
    spieltagssiegerCountsCache = new Map();
    days.forEach(day => {
      const results = (day.news || []).filter(item => item.art === 'USERPOINTS').map(item => {
        try {
          const value = JSON.parse(item.text);
          return { userId: String(value.userID), points: Number(value.gamedayPoints) || 0 };
        } catch (error) { return null; }
      }).filter(Boolean);
      if (!results.length) return;
      const bestPoints = Math.max(...results.map(result => result.points));
      results.filter(result => result.points === bestPoints).forEach(winner => {
        spieltagssiegerCountsCache.set(winner.userId, (spieltagssiegerCountsCache.get(winner.userId) || 0) + 1);
      });
    });
  }
  return spieltagssiegerCountsCache.get(String(userId)) || 0;
}

function formatCurrencyEUR(value) {
  if (value === null || value === undefined || isNaN(Number(value))) return '—';
  return '€' + Number(value).toLocaleString('de-DE');
}

// Form-Trend: Letzte Punkte vs. Durchschnitt der letzten 3 Runden.
// Gibt {dir: 'up'|'down'|'flat', diff, avg} oder null zurück.
function computeFormTrend(punkteHistorie, lastPoints) {
    if (!punkteHistorie || typeof punkteHistorie !== 'object') return null;
    const keys = Object.keys(punkteHistorie)
        .map(k => Number(k))
        .filter(n => !isNaN(n))
        .sort((a, b) => a - b);
    if (keys.length === 0) return null;
    const last3 = keys.slice(-3).map(k => Number(punkteHistorie[k]) || 0);
    if (last3.length === 0) return null;
    const avg = last3.reduce((s, v) => s + v, 0) / last3.length;
    const lp = Number(lastPoints);
    if (isNaN(lp)) return null;
    const diff = lp - avg;
    let dir = 'flat';
    if (diff > 0.5) dir = 'up';
    else if (diff < -0.5) dir = 'down';
    return { dir, diff: Math.round(diff * 10) / 10, avg: Math.round(avg * 10) / 10, last: lp };
}

function buildPointsSparkline(punkteHistorie) {
  if (!punkteHistorie || typeof punkteHistorie !== 'object') return '';
  const keys = Object.keys(punkteHistorie).sort((a, b) => Number(a) - Number(b));
  const vals = keys.map(k => Number(punkteHistorie[k]) || 0);
  if (vals.length === 0) return '';
  const w = 1000, h = 70, pad = 20;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = Math.max(1, max - min);
  const step = (w - pad * 2) / Math.max(1, vals.length - 1);
  const pointsArr = vals.map((v, i) => {
    const x = Math.round(pad + i * step);
    const y = Math.round(pad + (1 - (v - min) / range) * (h - pad * 2));
    return { x, y, v, round: keys[i] };
  });
  const points = pointsArr.map(p => `${p.x},${p.y}`).join(' ');
  const areaPath = `M ${pad} ${h-pad} ` + pointsArr.map(p => `L ${p.x} ${p.y}`).join(' ') + ` L ${w-pad} ${h-pad} Z`;
  const title = vals.join(', ');

  const circles = pointsArr.map((p, idx) => `<circle data-idx="${idx}" data-value="${p.v}" data-round="${p.round}" cx="${p.x}" cy="${p.y}" r="2.5" fill="#1f6feb" opacity="0.95"></circle>`).join('');
  const labels = pointsArr.map((p, idx) => `<text class="sparkline-point-label" x="${p.x}" y="${p.y - 6}" text-anchor="middle">${p.v}</text>`).join('');

  const svg = `<svg class="user-sparkline" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Punkteentwicklung: ${title}">
    <path d="${areaPath}" fill="rgba(31,111,235,0.08)" stroke="none" />
    <polyline points="${points}" fill="none" stroke="#1f6feb" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />
    ${circles}
    ${labels}
    <title>Punkteentwicklung: ${title}</title>
  </svg>`;
  return svg;
}

function attachSparklineInteractions(container) {
  const svg = container.querySelector('.user-sparkline');
  if (!svg) return;
  let tooltip = container.querySelector('.user-sparkline-tooltip');
  if (!tooltip) {
    tooltip = document.createElement('div');
    tooltip.className = 'user-sparkline-tooltip';
    container.querySelector('.user-sparkline-container')?.appendChild(tooltip);
  }

  const circles = Array.from(svg.querySelectorAll('circle'));
  circles.forEach(c => {
    c.addEventListener('mouseenter', (ev) => {
      const v = c.getAttribute('data-value');
      const r = c.getAttribute('data-round');
      tooltip.textContent = `Runde ${r}: ${v}`;
      tooltip.style.display = 'block';
      c.setAttribute('r', 4);
    });
    c.addEventListener('mousemove', (ev) => {
      const rect = container.querySelector('.user-sparkline-container').getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      tooltip.style.left = x + 'px';
      tooltip.style.top = (y - 30) + 'px';
    });
    c.addEventListener('mouseleave', (ev) => {
      tooltip.style.display = 'none';
      c.setAttribute('r', 2.5);
    });
  });
}

function avatarGradient(seed) {
  const palette = ['#1f6feb', '#7cc3ff', '#ff7a7a', '#ffb86b', '#a78bfa', '#34d399', '#f97316', '#06b6d4'];
  const s = String(seed || 'x');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const c1 = palette[h % palette.length];
  const c2 = palette[(h + 3) % palette.length];
  return `background: linear-gradient(135deg, ${c1}, ${c2});`;
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"'`]/g, function (s) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' })[s];
  });
}

function renderUserInfo(userId, transfersCount) {
  const container = document.getElementById('userInfo');
  if (!container) return;
  if (!usersData || !Array.isArray(usersData)) {
    container.style.display = 'none';
    return;
  }
  const entry = usersData.find(u => u.user && String(u.user.id) === String(userId));
  if (!entry) {
    container.style.display = 'none';
    return;
  }

  const u = entry.user || {};
  const name = u.firstName ? (u.firstName + (u.lastName ? (' ' + u.lastName) : '')) : (u.name || u.loginName || 'Unbekannt');
  const login = u.loginName || '';
  const initials = ((u.firstName ? u.firstName[0] : '') + (u.lastName ? u.lastName[0] : '')).toUpperCase() || (login[0] || 'U').toUpperCase();

  const punkte = entry.punkte ?? '—';
  const rank = entry.rank ?? '—';
  const mitgliedSeit = entry.mitgliedSeit ?? '—';
  const guthaben = entry.guthaben ?? null;
  const teamValue = entry.teamValue ?? null;
  const sellValue = entry.sellValue ?? null;
  const buyValue = entry.buyValue ?? null;
  const punkteGeld = entry.punkteGeld ?? null;
  const lastPoints = entry.lastPoints ?? '—';
  const tactic = entry.tactic || entry.formation?.tactic || "—";
  const totalValue = teamValue !== null ? teamValue + (guthaben ?? 0) : null;

  const spark = buildPointsSparkline(entry.punkteHistorie);
  const avatarStyle = avatarGradient(u.id || u.loginName || name);
  const formTrend = computeFormTrend(entry.punkteHistorie, lastPoints);

  const showFinance = FINANCE_ACCESS;

  // Form-Trend Badge
  let formBadge = '';
  if (formTrend) {
    const arrow = formTrend.dir === 'up' ? '▲' : (formTrend.dir === 'down' ? '▼' : '•');
    const cls = formTrend.dir === 'up' ? 'form-trend-up' : (formTrend.dir === 'down' ? 'form-trend-down' : 'form-trend-flat');
    const sign = formTrend.diff > 0 ? '+' : '';
    formBadge = `<div class="user-badge ${cls}">${arrow} Form: ${sign}${formTrend.diff} vs. Ø ${formTrend.avg}</div>`;
  }

  container.innerHTML = `
    <div class="user-info-card">
      <div class="user-info-header">
        <div class="user-info-avatar" style="${avatarStyle}">${escapeHtml(initials)}</div>
        <div class="user-info-identity">
          <div class="user-info-name">${escapeHtml(name)}</div>
          ${ login ? `<div class="user-info-login">@${escapeHtml(login)}</div>` : '' }
          <div class="user-badges">
            <div class="user-badge">Rang: ${escapeHtml(rank)}</div>
            <div class="user-badge">Taktik: ${escapeHtml(tactic)}</div>
            ${formBadge}
          </div>
        </div>
      </div>

      <div class="user-kpi-area" data-mobile-disclosure="Kennzahlen" data-mobile-open="false">
        <section class="user-kpi-section user-kpi-performance" aria-label="Mannschaft und Leistung">
          <div class="user-kpi-section-title">Mannschaft &amp; Leistung</div>
          <div class="user-kpi-grid">
            ${teamValue !== null ? `
            <div class="user-tile">
              <div class="user-tile-label">Teamwert</div>
              <div class="user-tile-value">${formatCurrencyEUR(teamValue)}</div>
            </div>` : ''}
            <div class="user-tile user-tile-points-standalone">
              <div class="user-tile-label">Punkte</div>
              <div class="user-tile-value">${escapeHtml(punkte)}</div>
              ${lastPoints !== '—' ? `<div class="user-tile-sub">Letzter Spieltag: ${escapeHtml(lastPoints)}</div>` : ''}
            </div>
            <div class="user-tile user-tile-transfers">
              <div class="user-tile-label">Transfers</div>
              <div class="user-tile-value">${typeof transfersCount === 'number' ? transfersCount.toLocaleString('de-DE') : '—'}</div>
            </div>
            <div class="user-tile user-tile-wins">
              <div class="user-tile-label">Spieltagssieger</div>
              <div class="user-tile-value">${getSpieltagssiegerCount(userId).toLocaleString('de-DE')}</div>
            </div>
          </div>
        </section>

        ${showFinance && [sellValue, buyValue, guthaben, punkteGeld, totalValue].some(value => value !== null) ? `
        <section class="user-kpi-section user-kpi-finance" aria-label="Finanzübersicht">
          <div class="user-kpi-section-title">Finanzübersicht</div>
          <div class="user-kpi-grid">
            ${sellValue !== null ? `
            <div class="user-tile">
              <div class="user-tile-label">Verkaufswert</div>
              <div class="user-tile-value">${formatCurrencyEUR(sellValue)}</div>
            </div>` : ''}
            ${buyValue !== null ? `
            <div class="user-tile">
              <div class="user-tile-label">Kaufwert</div>
              <div class="user-tile-value">${formatCurrencyEUR(buyValue)}</div>
            </div>` : ''}
            ${guthaben !== null ? `
            <div class="user-tile">
              <div class="user-tile-label">Guthaben</div>
              <div class="user-tile-value">${formatCurrencyEUR(guthaben)}</div>
            </div>` : ''}
            ${punkteGeld !== null ? `
            <div class="user-tile">
              <div class="user-tile-label">Punkte-Geld</div>
              <div class="user-tile-value">${formatCurrencyEUR(punkteGeld)}</div>
            </div>` : ''}
            ${totalValue !== null ? `
            <div class="user-tile user-tile-total">
              <div class="user-tile-label">Gesamtwert</div>
              <div class="user-tile-value">${formatCurrencyEUR(totalValue)}</div>
            </div>` : ''}
          </div>
        </section>` : ''}

        <div class="user-sparkline-section">
          <div class="user-info-section-label">Punkteverlauf</div>
          <div class="user-sparkline-container">${spark}<div class="user-sparkline-tooltip"></div></div>
        </div>
      </div>
    </div>
  `;
  container.style.display = '';
  window.initMobileDisclosures?.(container);

  try { attachSparklineInteractions(container); } catch (e) { console.warn('sparkline attach error', e); }
}
