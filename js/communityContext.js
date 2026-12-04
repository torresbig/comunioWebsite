/**
 * Zentraler Community-Kontext für alle Seiten.
 * Ohne ?communityId=<numerische ID> bleibt die Website im öffentlichen Modus.
 * Der Parameter wird bei internen Links automatisch mitgeführt.
 */
(function () {
  'use strict';

  const communityId = window.COMMUNITY_ID || null;
  const isCommunityMode = Boolean(communityId);
  window.CommunityContext = Object.freeze({
    id: communityId,
    enabled: isCommunityMode,
    withCommunityParam(url) {
      if (!url) return url;
      try {
        const parsed = new URL(url, window.location.href);
        if (parsed.origin !== window.location.origin) return url;
        if (isCommunityMode) parsed.searchParams.set('communityId', communityId);
        else parsed.searchParams.delete('communityId');
        return parsed.href;
      } catch (_) {
        return url;
      }
    },
    isCommunityPage(path) {
      return /(?:useruebersicht|transfers|transfermarktComunio)\.html$/i.test(path || '');
    }
  });

  // Navigation und statische Community-Bereiche ausblenden, bevor die Seite bedient wird.
  function applyMode() {
    document.documentElement.dataset.communityMode = isCommunityMode ? 'on' : 'off';
    if (isCommunityMode) return;

    const communityPages = ['useruebersicht.html', 'transfers.html', 'transfermarktComunio.html'];
    document.querySelectorAll('a[href]').forEach(link => {
      const href = link.getAttribute('href') || '';
      const path = href.split('?')[0].split('#')[0].split('/').pop();
      if (communityPages.includes(path)) {
        link.hidden = true;
        link.style.display = 'none';
        link.setAttribute('aria-hidden', 'true');
        link.tabIndex = -1;
      }
    });

    // Community-spezifische Bedienelemente auf ansonsten öffentlichen Seiten.
    const hideCommunityElement = (selector, wrapperSelector = null) => {
      document.querySelectorAll(selector).forEach(element => {
        const wrapper = wrapperSelector ? element.closest(wrapperSelector) : element;
        const target = wrapper || element;
        target.hidden = true;
        target.style.display = 'none';
      });
    };
    hideCommunityElement('#userFilter');
    hideCommunityElement('#owner', '.filter-field');
    hideCommunityElement('#ownerSelect', '.flex-1');
    hideCommunityElement('#hideComputerInput', '.switch-field');
    hideCommunityElement('#nonStarterSection');
    const lineupSearch = document.getElementById('searchInput');
    if (lineupSearch) lineupSearch.placeholder = 'Spieler suchen';
    hideCommunityElement('#financeTableSection');
    hideCommunityElement('#kpiTransfers', '.card');
    hideCommunityElement('#statsUserTab');
    hideCommunityElement('#ownerStatsList', '.card');
    hideCommunityElement('#selectionInfo');

    const userPanel = document.getElementById('statsUserPanel');
    const playerPanel = document.getElementById('statsPlayerPanel');
    if (userPanel) { userPanel.hidden = true; userPanel.style.display = 'none'; }
    if (playerPanel) { playerPanel.hidden = false; playerPanel.style.display = ''; }
    const playerTab = document.getElementById('statsPlayerTab');
    if (playerTab) {
      playerTab.hidden = false;
      playerTab.style.display = '';
      playerTab.classList.add('active');
      playerTab.setAttribute('aria-selected', 'true');
      playerTab.tabIndex = 0;
    }
    const ownedOption = document.querySelector('#playerScope option[value="owned"]');
    if (ownedOption) ownedOption.remove();
    document.querySelectorAll('#spielerdb-playerTable th:last-child, #spielerdb-playerTable td:last-child, .player-history-transfers, .elfdestages-player__owner').forEach(element => { element.hidden = true; element.style.display = 'none'; });
    const scope = document.getElementById('playerScope');
    if (scope) scope.value = 'all';

    const page = window.location.pathname.split('/').pop();
    if (communityPages.includes(page)) {
      const main = document.querySelector('.content, main.content, main');
      if (main) {
        main.replaceChildren();
        const notice = document.createElement('section');
        notice.className = 'card';
        notice.style.padding = 'var(--space-4)';
        notice.innerHTML = '<h2>Community-Funktion nicht verfügbar</h2><p class="muted">Diese Seite benötigt eine Community-ID. Öffne die Website mit <code>?communityId=DEINE_ID</code>, um die Community-Funktionen zu nutzen.</p><a class="btn btn--primary" href="index.html">Zur öffentlichen Übersicht</a>';
        main.appendChild(notice);
      }
    }
  }

  // Community-Bestandteile in öffentlichen Ansichten ausblenden, auch wenn sie dynamisch gerendert werden.
  const publicStyle = document.createElement('style');
  publicStyle.textContent = 'html[data-community-mode="off"] .elfdestages-player__owner, html[data-community-mode="off"] .player-history-transfers, html[data-community-mode="off"] .pd-club-owner, html[data-community-mode="off"] .mobile-player-owner, html[data-community-mode="off"] .gs-owner, html[data-community-mode="off"] #lineupList th:last-child, html[data-community-mode="off"] .lineup-desktop-cell[data-label="Owner"], html[data-community-mode="off"] .lineup-mobile-owner, html[data-community-mode="off"] .owner-player-bar, html[data-community-mode="off"] #spielerdb-playerTable th:last-child, html[data-community-mode="off"] #spielerdb-playerTable td:last-child, html[data-community-mode="off"] #kpiTransfers, html[data-community-mode="off"] a[href*="useruebersicht.html"], html[data-community-mode="off"] a[href*="transfers.html"], html[data-community-mode="off"] a[href*="transfermarktComunio.html"] { display:none !important; }';
  document.head.appendChild(publicStyle);

  // Alle internen HTML-Links behalten die aktuelle Community-ID.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || event.defaultPrevented) return;
    const raw = link.getAttribute('href');
    if (!raw || raw.startsWith('#') || /^(?:mailto:|tel:|javascript:)/i.test(raw)) return;
    const next = window.CommunityContext.withCommunityParam(raw);
    if (next !== raw) link.setAttribute('href', next);
  }, true);

  // Bereits vorhandene Links und per Script erzeugte Links vor Navigation aktualisieren.
  function updateLinks(root = document) {
    root.querySelectorAll?.('a[href]').forEach(link => {
      const raw = link.getAttribute('href');
      if (raw && !raw.startsWith('#')) {
        const next = window.CommunityContext.withCommunityParam(raw);
        if (next !== raw) link.setAttribute('href', next);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { applyMode(); updateLinks(); });
  } else {
    applyMode();
    updateLinks();
  }
  new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType === 1) {
      if (node.matches?.('a[href]')) {
        const raw = node.getAttribute('href');
        const next = window.CommunityContext.withCommunityParam(raw);
        if (next !== raw) node.setAttribute('href', next);
      }
      updateLinks(node);
    }
  }))).observe(document.documentElement, { childList: true, subtree: true });
})();
