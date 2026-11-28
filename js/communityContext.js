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
        link.setAttribute('aria-hidden', 'true');
        link.tabIndex = -1;
      }
    });

    // Community-spezifische Bedienelemente auf ansonsten öffentlichen Seiten.
    ['#userFilter', '#owner', '#ownerSelect', '#financeTableSection', '#statsUserTab',
     '#ownerStatsList', '#selectionInfo', '#ownerStatsSection'].forEach(selector => {
      document.querySelectorAll(selector).forEach(element => {
        const wrapper = element.closest('.filter-field, .filter-bar__fields, .card, section, [data-community-section]') || element;
        wrapper.hidden = true;
      });
    });

    const userPanel = document.getElementById('statsUserPanel');
    const playerPanel = document.getElementById('statsPlayerPanel');
    if (userPanel) userPanel.hidden = true;
    if (playerPanel) playerPanel.hidden = false;
    const playerTab = document.getElementById('statsPlayerTab');
    if (playerTab) {
      playerTab.hidden = false;
      playerTab.classList.add('active');
      playerTab.setAttribute('aria-selected', 'true');
      playerTab.tabIndex = 0;
    }
    const ownedOption = document.querySelector('#playerScope option[value="owned"]');
    if (ownedOption) ownedOption.remove();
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
