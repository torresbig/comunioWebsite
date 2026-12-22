/**
 * Admin Panel – lädt und wertet die zentralen Fehler- und Aktualisierungsdaten aus.
 * Die Datenquellen liegen aktuell öffentlich im comunioFanApp-Repository.
 */
(() => {
  'use strict';

  const PAGE_SIZE = 40;
  const $ = id => document.getElementById(id);
  const state = { errors: [], filtered: [], visible: PAGE_SIZE, updates: null, runs: [] };

  const UPDATE_LABELS = {
    news: 'News',
    comAnalystics: 'Comunio-Analysen',
    matchdayInfo: 'Spieltagsinformationen',
    ligainsider: 'LigaInsider',
    playerDbFull: 'Spielerdatenbank (vollständig)',
    seasonStart: 'Saisonstart',
    notInLigaDb: 'Nicht-in-Liga-Datenbank',
    transfermarktDe: 'Transfermarkt',
    clubDb: 'Vereinsdatenbank',
    users: 'Benutzerdaten',
    playerDbShort: 'Spielerdatenbank (kurz)',
    transfermarktList: 'Transfermarkt-Liste',
    lastUsersUpdateMatchday: 'Letzter User-Update-Spieltag',
    comAnalysticsTopFlop: 'Comunio Top/Flop',
    lastEspnMatchday: 'Letzter ESPN-Spieltag',
    playerStatus: 'Spielerstatus',
    comstatsSpieltagsdaten: 'Comstats-Spieltagsdaten'
  };

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function parseTimestamp(value) {
    if (value === null || value === undefined || value === '') return NaN;
    if (typeof value === 'number') return value > 1e12 ? value : value * 1000;
    const normalized = String(value).replace(/\.(\d{3})\d+(?=Z|[+-]\d{2}:?\d{2}$)/, '.$1');
    return Date.parse(normalized);
  }

  function localDateKey(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function formatDateTime(value) {
    const time = parseTimestamp(value);
    if (!Number.isFinite(time)) return 'Zeitpunkt unbekannt';
    return new Date(time).toLocaleString('de-DE', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }

  function flattenErrorDb(database) {
    if (!database || typeof database !== 'object' || Array.isArray(database)) {
      throw new Error('Die Error DB hat ein unerwartetes Datenformat.');
    }
    return Object.entries(database).flatMap(([date, records]) => {
      if (!Array.isArray(records)) return [];
      return records.map((record, index) => ({
        ...record,
        date,
        _id: date + '-' + index,
        _time: parseTimestamp(record.timestamp || date)
      }));
    }).sort((a, b) => {
      const diff = (Number.isFinite(b._time) ? b._time : 0) - (Number.isFinite(a._time) ? a._time : 0);
      return diff || String(b.date).localeCompare(String(a.date));
    });
  }

  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  function renderKpis() {
    const today = localDateKey(Date.now());
    const todayCount = state.errors.filter(error => localDateKey(error._time) === today).length;
    const types = new Set(state.errors.map(error => error.errorType || 'UNBEKANNT'));
    setText('adminTotalErrors', state.errors.length.toLocaleString('de-DE'));
    setText('adminTodayErrors', todayCount.toLocaleString('de-DE'));
    setText('adminErrorTypes', types.size.toLocaleString('de-DE'));
    setText('adminLastError', state.errors.length ? formatDateTime(state.errors[0].timestamp || state.errors[0].date) : '—');
  }

  function renderChart() {
    const container = $('adminErrorChart');
    if (!container) return;
    const counts = new Map();
    const today = new Date();
    for (let offset = 13; offset >= 0; offset--) {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      counts.set(localDateKey(date), 0);
    }
    state.errors.forEach(error => {
      const key = localDateKey(error._time);
      if (counts.has(key)) counts.set(key, counts.get(key) + 1);
    });
    const max = Math.max(1, ...counts.values());
    const total = [...counts.values()].reduce((sum, value) => sum + value, 0);
    container.innerHTML = [...counts.entries()].map(([date, count]) => {
      const height = count ? Math.max(5, Math.round(count / max * 100)) : 0;
      const label = new Date(date + 'T12:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
      return `<div class="admin-chart-column" title="${escapeHtml(label)}: ${count} Fehler">
        <div class="admin-chart-track"><span class="admin-chart-bar" style="height:${height}%"></span></div>
        <span class="admin-chart-value">${count || ''}</span><span class="admin-chart-label">${escapeHtml(label)}</span>
      </div>`;
    }).join('');
    setText('adminChartTotal', total.toLocaleString('de-DE') + ' Fehler');
  }

  function populateTypeFilter() {
    const select = $('adminTypeFilter');
    if (!select) return;
    const types = [...new Set(state.errors.map(error => error.errorType || 'UNBEKANNT'))].sort((a, b) => a.localeCompare(b, 'de'));
    select.innerHTML = '<option value="">Alle Fehlertypen</option>' +
      types.map(type => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
  }

  function applyFilters() {
    const query = ($('adminSearch')?.value || '').trim().toLocaleLowerCase('de');
    const type = $('adminTypeFilter')?.value || '';
    const from = $('adminDateFrom')?.value || '';
    const to = $('adminDateTo')?.value || '';

    state.filtered = state.errors.filter(error => {
      if (type && (error.errorType || 'UNBEKANNT') !== type) return false;
      const date = localDateKey(error._time);
      if (from && date < from) return false;
      if (to && date > to) return false;
      if (!query) return true;
      const haystack = [error.errorType, error.message, error.methode, error.acception, error.url, error.date]
        .filter(Boolean).join(' ').toLocaleLowerCase('de');
      return haystack.includes(query);
    });
    state.visible = PAGE_SIZE;
    renderErrorList();
  }

  /**
   * Ordnet einen Error-DB-Eintrag anhand seines ErrorType einer fachlichen
   * Gruppe im Admin Panel zu.
   *
   * <p>Die Reihenfolge wird über {@code order} festgelegt. Bekannte
   * Quellbereiche (z. B. LigaInsider, ESPN und Transfermarkt), Datenqualität,
   * GitHub sowie Programmfehler erhalten eigene Gruppen. Unbekannte Typen
   * werden bewusst einer neutralen Auffanggruppe zugeordnet.</p>
   *
   * <p><b>Änderungsvermerk – ChatGPT, 22.12.2026:</b> Diese Funktion wurde
   * ergänzt, um die zuvor ungegliederte Fehlerliste nach fachlichen Bereichen
   * zu sortieren.</p>
   *
   * @param {Object} error einzelner Fehlerdatensatz aus der Error DB
   * @returns {{id: string, label: string, order: number}} Gruppen-ID,
   *          sichtbare Bezeichnung und Sortierreihenfolge
   */
  function getErrorCategory(error) {
    const type = String(error.errorType || 'UNBEKANNT').toUpperCase();
    if (type.startsWith('LIGAINSIDER')) {
      return { id: 'ligainsider', label: 'LigaInsider · Status & Spielerzuordnung', order: 1 };
    }
    if (type.startsWith('ESPN_') || type.startsWith('COMANALYSTICS') ||
        type.startsWith('TRANSERMARKT') || type.startsWith('TRANSFERMARKT')) {
      return { id: 'sources', label: 'Externe Datenquellen', order: 2 };
    }
    if (['NICHTINLIGA', 'DELETE_ATTRIBUT_ARRAY_NOT_EMPTY'].includes(type)) {
      return { id: 'data', label: 'Datenqualität & Spielerzuordnung', order: 3 };
    }
    if (type.startsWith('GITHUB_')) {
      return { id: 'github', label: 'GitHub & Datenabruf', order: 4 };
    }
    if (type === 'NONE' || type === 'UNBEKANNT') {
      return { id: 'other', label: 'Sonstige / nicht klassifizierte Einträge', order: 5 };
    }
    return { id: 'program', label: 'Programm- und Verarbeitungsfehler', order: 6 };
  }

  /**
   * Rendert die aktuell gefilterten Fehler gruppiert im Admin Panel.
   *
   * <p>Die Funktion berücksichtigt die bereits angewendeten Such-, Typ- und
   * Datumsfilter sowie die Begrenzung der sichtbaren Einträge. Anschließend
   * werden die Treffer über {@link getErrorCategory} gruppiert und innerhalb
   * der Gruppen als aufklappbare Detailkarten ausgegeben. Die vorhandenen
   * Angaben zu Datum, Zeitstempel, Methode, Aufruf und URL bleiben erhalten.</p>
   *
   * <p><b>Änderungsvermerk – ChatGPT, 22.12.2026:</b> Die bisher flache Liste
   * wurde durch gruppierte Abschnitte mit Trefferanzahl ersetzt. Filterung,
   * Pagination und Detailfelder wurden dabei beibehalten; die Gruppen-
   * bezeichnung wird zusätzlich in den Fehlerdetails angezeigt.</p>
   */
  function renderErrorList() {
    const container = $('adminErrorList');
    if (!container) return;
    const shown = state.filtered.slice(0, state.visible);
    setText('adminVisibleCount', state.filtered.length.toLocaleString('de-DE') + ' Treffer');
    setText('adminListSummary', shown.length.toLocaleString('de-DE') + ' von ' + state.filtered.length.toLocaleString('de-DE') + ' Einträgen angezeigt');
    $('adminLoadMore').hidden = shown.length >= state.filtered.length;

    if (!shown.length) {
      container.innerHTML = '<div class="admin-empty"><strong>Keine passenden Fehler gefunden.</strong><span>Ändere deine Suche oder setze die Filter zurück.</span></div>';
      return;
    }

    const groups = new Map();
    shown.forEach(error => {
      const category = getErrorCategory(error);
      if (!groups.has(category.id)) groups.set(category.id, { ...category, errors: [] });
      groups.get(category.id).errors.push(error);
    });

    container.innerHTML = [...groups.values()]
      .sort((a, b) => a.order - b.order)
      .map(group => {
        const entries = group.errors.map(error => {
          const type = error.errorType || 'UNBEKANNT';
          const timestamp = formatDateTime(error.timestamp || error.date);
          const message = error.message || 'Keine Fehlermeldung hinterlegt.';
          const details = [
            ['Methode', error.methode],
            ['Aufruf', error.acception],
            ['URL', error.url]
          ].filter(([, value]) => value);
          return `<details class="admin-error-entry">
            <summary>
              <span class="admin-error-marker" aria-hidden="true"></span>
              <span class="admin-error-main">
                <span class="admin-error-meta"><strong class="admin-error-type">${escapeHtml(type)}</strong><time>${escapeHtml(timestamp)}</time></span>
                <span class="admin-error-message">${escapeHtml(message)}</span>
              </span>
              <span class="admin-error-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div class="admin-error-details">
              <div class="admin-detail-row"><span>Bereich</span><strong>${escapeHtml(group.label)}</strong></div>
              <div class="admin-detail-row"><span>Datum</span><strong>${escapeHtml(error.date || '—')}</strong></div>
              <div class="admin-detail-row"><span>Zeitstempel</span><strong>${escapeHtml(error.timestamp || '—')}</strong></div>
              ${details.map(([label, value]) => `<div class="admin-detail-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('')}
            </div>
          </details>`;
        }).join('');
        return `<section class="admin-error-group">
          <div class="admin-error-group-head">
            <strong>${escapeHtml(group.label)}</strong>
            <span>${group.errors.length.toLocaleString('de-DE')}</span>
          </div>
          <div class="admin-error-group-list">${entries}</div>
        </section>`;
      }).join('');
  }

  function renderUpdates(data) {
    const container = $('adminUpdatesList');
    if (!container) return;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      container.innerHTML = '<div class="admin-empty">Keine Aktualisierungsdaten verfügbar.</div>';
      return;
    }
    const entries = Object.entries(data).sort((a, b) => {
      const aTime = typeof a[1] === 'number' && a[1] > 1000000000000 ? a[1] : 0;
      const bTime = typeof b[1] === 'number' && b[1] > 1000000000000 ? b[1] : 0;
      return bTime - aTime || a[0].localeCompare(b[0], 'de');
    });
    setText('adminUpdateCount', entries.length.toLocaleString('de-DE') + ' Werte');
    container.innerHTML = entries.map(([key, value]) => {
      const isTimestamp = typeof value === 'number' && value > 1000000000000;
      const isMatchday = /matchday/i.test(key) && typeof value === 'number' && !isTimestamp;
      const display = isTimestamp ? formatDateTime(value) : isMatchday ? ('Spieltag ' + value) : value === 0 ? 'Nicht vorhanden' : String(value);
      const stateClass = isTimestamp ? 'is-current' : value === 0 ? 'is-empty' : 'is-neutral';
      return `<div class="admin-update-item">
        <span class="admin-update-dot ${stateClass}"></span>
        <span class="admin-update-copy"><strong>${escapeHtml(UPDATE_LABELS[key] || key)}</strong><small>${escapeHtml(key)}</small></span>
        <span class="admin-update-value">${escapeHtml(display)}</span>
      </div>`;
    }).join('');
  }


  /** Formatiert eine Laufzeit kompakt für die Admin-Übersicht. */
  function formatDuration(milliseconds) {
    const ms = Math.max(0, Number(milliseconds) || 0);
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return seconds + ' s';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + ' min ' + (seconds % 60) + ' s';
    const hours = Math.floor(minutes / 60);
    return hours + ' h ' + (minutes % 60) + ' min';
  }

  /** Ordnet Error-DB-Einträge anhand ihrer Zeitstempel einem NAS-Lauf zu. */
  function getErrorsForRun(run) {
    const start = parseTimestamp(run.startedAt);
    const end = parseTimestamp(run.finishedAt) || Date.now();
    if (!Number.isFinite(start)) return [];
    return state.errors.filter(error => Number.isFinite(error._time) && error._time >= start && error._time <= end);
  }

  /** Rendert Laufstatus, Laufzeiten, Verarbeitungsschritte und zeitlich passende Fehler. */
  function renderNasRuns(data) {
    const summary = $('adminRunSummary');
    const list = $('adminRunList');
    if (!summary || !list) return;

    const rawRuns = data && Array.isArray(data.runs) ? data.runs : [];
    state.runs = rawRuns.slice().sort((a, b) => parseTimestamp(b.startedAt) - parseTimestamp(a.startedAt));
    setText('adminRunCount', state.runs.length.toLocaleString('de-DE') + ' Läufe');

    if (!state.runs.length) {
      summary.innerHTML = '<div class="admin-empty"><strong>Noch keine NAS-Läufe protokolliert.</strong><span>Die Übersicht füllt sich automatisch, sobald die aktualisierte Java-Anwendung auf der NAS gestartet wurde.</span></div>';
      list.innerHTML = '';
      return;
    }

    const successful = state.runs.filter(run => run.status === 'SUCCESS').length;
    const failed = state.runs.filter(run => run.status === 'FAILED' || run.status === 'INTERRUPTED').length;
    const latest = state.runs[0];
    const latestStatus = latest.status || 'UNKNOWN';
    const latestStatusLabel = latestStatus === 'SUCCESS' ? 'Erfolgreich' :
      latestStatus === 'FAILED' ? 'Fehlgeschlagen' :
      latestStatus === 'INTERRUPTED' ? 'Abgebrochen' :
      latestStatus === 'RUNNING' ? 'Läuft gerade' : 'Unbekannt';

    summary.innerHTML =
      '<div class="admin-run-kpi"><span>Letzter Lauf</span><strong>' + escapeHtml(latestStatusLabel) + '</strong><small>' + escapeHtml(formatDateTime(latest.startedAt)) + '</small></div>' +
      '<div class="admin-run-kpi"><span>Erfolgreich</span><strong>' + successful.toLocaleString('de-DE') + '</strong><small>von ' + state.runs.length.toLocaleString('de-DE') + ' protokollierten Läufen</small></div>' +
      '<div class="admin-run-kpi"><span>Fehlgeschlagen / abgebrochen</span><strong>' + failed.toLocaleString('de-DE') + '</strong><small>inklusive unerwartet beendeter Prozesse</small></div>';

    list.innerHTML = state.runs.map(run => {
      const status = run.status || 'UNKNOWN';
      const statusLabels = { SUCCESS: 'Erfolgreich', FAILED: 'Fehlgeschlagen', INTERRUPTED: 'Abgebrochen', RUNNING: 'Läuft gerade' };
      const statusClass = status === 'SUCCESS' ? 'success' : status === 'RUNNING' ? 'running' : 'failed';
      const start = parseTimestamp(run.startedAt);
      const end = parseTimestamp(run.finishedAt) || (status === 'RUNNING' ? Date.now() : start);
      const duration = Number.isFinite(Number(run.durationMs)) ? Number(run.durationMs) : (Number.isFinite(start) && Number.isFinite(end) ? end - start : 0);
      const matchedErrors = getErrorsForRun(run);
      const steps = Array.isArray(run.steps) ? run.steps : [];
      const stepHtml = steps.map(step => {
        const stepStatus = step.status || 'UNKNOWN';
        const stepClass = stepStatus === 'SUCCESS' ? 'success' : stepStatus === 'RUNNING' ? 'running' : 'failed';
        const stepLabel = stepStatus === 'SUCCESS' ? 'OK' : stepStatus === 'RUNNING' ? 'Läuft' : stepStatus === 'ERROR' ? 'Fehler' : stepStatus === 'INTERRUPTED' ? 'Abgebrochen' : '—';
        const stepDuration = step.durationMs == null ? '' : formatDuration(step.durationMs);
        return '<div class="admin-run-step">' +
          '<span class="admin-run-step-dot is-' + stepClass + '"></span>' +
          '<span class="admin-run-step-name">' + escapeHtml(step.name || 'Unbekannter Schritt') + '</span>' +
          '<span class="admin-run-step-duration">' + escapeHtml(stepDuration) + '</span>' +
          '<span class="admin-run-step-status is-' + stepClass + '">' + escapeHtml(stepLabel) + '</span>' +
          (step.message ? '<small class="admin-run-step-message">' + escapeHtml(step.message) + '</small>' : '') +
        '</div>';
      }).join('');

      const errorHtml = matchedErrors.length ? '<div class="admin-run-errors"><strong>' + matchedErrors.length + ' passende Error-DB-Einträge</strong>' +
        matchedErrors.slice(0, 8).map(error => '<div class="admin-run-error"><span>' + escapeHtml(error.errorType || 'UNBEKANNT') + '</span><small>' + escapeHtml(formatDateTime(error.timestamp || error.date)) + '</small><p>' + escapeHtml(error.message || 'Keine Fehlermeldung') + '</p></div>').join('') +
        (matchedErrors.length > 8 ? '<small>Weitere ' + (matchedErrors.length - 8) + ' Fehler sind in der Error DB aufgeführt.</small>' : '') +
        '</div>' : '<p class="admin-run-no-errors">Keine zeitlich zugeordneten Error-DB-Einträge.</p>';

      return '<details class="admin-run-entry">' +
        '<summary>' +
          '<span class="admin-run-status-dot is-' + statusClass + '"></span>' +
          '<span class="admin-run-main">' +
            '<span class="admin-run-title-row"><strong>' + escapeHtml(statusLabels[status] || status) + '</strong><time>' + escapeHtml(formatDateTime(run.startedAt)) + '</time></span>' +
            '<span class="admin-run-meta">' + (run.matchday != null ? 'Spieltag ' + escapeHtml(run.matchday) + ' · ' : '') + escapeHtml(formatDuration(duration)) + ' · ' + steps.length + ' Schritte · ' + matchedErrors.length + ' Fehler im Zeitraum</span>' +
          '</span>' +
          '<span class="admin-run-chevron" aria-hidden="true">⌄</span>' +
        '</summary>' +
        '<div class="admin-run-details">' +
          '<div class="admin-run-times"><span>Start: ' + escapeHtml(formatDateTime(run.startedAt)) + '</span><span>Ende: ' + escapeHtml(run.finishedAt ? formatDateTime(run.finishedAt) : 'Noch nicht beendet') + '</span></div>' +
          (run.failureMessage ? '<div class="admin-run-failure"><strong>' + escapeHtml(run.failureType || 'Fehler') + '</strong><span>' + escapeHtml(run.failureMessage) + '</span></div>' : '') +
          '<h4>Verarbeitungsschritte</h4>' + (stepHtml || '<p class="admin-run-no-errors">Keine Schrittdetails vorhanden.</p>') +
          '<h4>Fehler während dieses Laufs</h4>' + errorHtml +
        '</div>' +
      '</details>';
    }).join('');
  }

  async function loadData() {
    const refresh = $('adminRefresh');
    if (refresh) {
      refresh.disabled = true;
      refresh.classList.add('is-loading');
    }
    setText('adminLastLoaded', 'Daten werden aktualisiert …');
    try {
      const [errorResponse, updateResponse, runResponse] = await Promise.all([
        fetch(DATA_URLS.errorDb + '?t=' + Date.now(), { cache: 'no-store' }),
        fetch(DATA_URLS.lastUpdates + '?t=' + Date.now(), { cache: 'no-store' }),
        fetch(DATA_URLS.nasRunHistory + '?t=' + Date.now(), { cache: 'no-store' })
      ]);
      if (!errorResponse.ok) throw new Error('Error DB konnte nicht geladen werden (HTTP ' + errorResponse.status + ').');
      const errorData = await errorResponse.json();
      state.errors = flattenErrorDb(errorData);
      renderKpis();
      renderChart();
      populateTypeFilter();
      applyFilters();

      if (updateResponse.ok) {
        state.updates = await updateResponse.json();
        renderUpdates(state.updates);
      } else {
        $('adminUpdatesList').innerHTML = '<div class="admin-empty">Aktualisierungsdaten konnten nicht geladen werden.</div>';
      }

      if (runResponse.ok) {
        renderNasRuns(await runResponse.json());
      } else if (runResponse.status === 404) {
        renderNasRuns({ runs: [] });
      } else {
        $('adminRunSummary').innerHTML = '<div class="admin-empty">NAS-Laufhistorie konnte nicht geladen werden (HTTP ' + runResponse.status + ').</div>';
        $('adminRunList').innerHTML = '';
      }
      setText('adminLastLoaded', 'Zuletzt geladen: ' + new Date().toLocaleString('de-DE'));
    } catch (error) {
      $('adminErrorList').innerHTML = '<div class="admin-load-error"><strong>Fehler beim Laden der Daten</strong><span>' + escapeHtml(error.message) + '</span><button type="button" class="btn btn--ghost btn--sm" id="adminRetryInline">Erneut versuchen</button></div>';
      $('adminRetryInline')?.addEventListener('click', loadData);
      setText('adminLastLoaded', 'Daten konnten nicht geladen werden.');
    } finally {
      if (refresh) {
        refresh.disabled = false;
        refresh.classList.remove('is-loading');
      }
    }
  }

  function init() {
    const allowed = typeof window.hasFinanceAccess === 'function' && window.hasFinanceAccess();
    $('adminAccessDenied').hidden = allowed;
    $('adminDashboard').hidden = !allowed;
    if (!allowed) return;

    $('adminRefresh').addEventListener('click', loadData);
    $('adminSearch').addEventListener('input', applyFilters);
    ['adminTypeFilter', 'adminDateFrom', 'adminDateTo'].forEach(id => $(id).addEventListener('change', applyFilters));
    $('adminResetFilters').addEventListener('click', () => {
      $('adminSearch').value = '';
      $('adminTypeFilter').value = '';
      $('adminDateFrom').value = '';
      $('adminDateTo').value = '';
      applyFilters();
    });
    $('adminLoadMore').addEventListener('click', () => {
      state.visible += PAGE_SIZE;
      renderErrorList();
    });

    if (typeof ThemeManager === 'function') window.themeManager = ThemeManager.init();
    loadData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
