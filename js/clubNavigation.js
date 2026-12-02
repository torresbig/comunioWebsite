/**
 * Einheitliche Vereinsnavigation: Sidebar-Eintrag und klickbare Vereinslogos.
 * Die Verknüpfung erfolgt über die zentrale Vereinsdatenbank und die vorhandenen Logodateien.
 */
(function () {
  'use strict';

  const pageUrl = (clubId) => {
    const params = new URLSearchParams();
    const current = new URLSearchParams(location.search);
    ['communityId', 'access'].forEach((key) => { if (current.has(key)) params.set(key, current.get(key)); });
    params.set('clubId', String(clubId));
    return 'vereine.html?' + params.toString();
  };

  function addSidebarLink() {
    const group = document.querySelector('.snav__group');
    if (!group || group.querySelector('[data-club-navigation]')) return;
    const link = document.createElement('a');
    link.href = 'vereine.html';
    link.className = 'snav__item';
    link.dataset.clubNavigation = 'true';
    link.addEventListener('click', () => window.themeManager?.closeMobileSidebar?.());
    link.innerHTML = '<span class="ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 9h.01M15 9h.01"/></svg></span><span class="snav__label">Vereine</span>';
    const userLink = group.querySelector('a[href*="useruebersicht.html"]');
    if (userLink && userLink.nextSibling) group.insertBefore(link, userLink.nextSibling);
    else group.appendChild(link);
    if (location.pathname.toLowerCase().endsWith('/vereine.html')) {
      link.setAttribute('aria-current', 'page');
      window.themeManager?.initActivePill?.();
    }
  }

  async function initClubLogoLinks() {
    if (typeof DATA_URLS === 'undefined' || typeof fetchJSON !== 'function' || typeof getLogoFileName !== 'function') return;
    let filenameToId = new Map();
    try {
      const clubs = await fetchJSON(DATA_URLS.clubs);
      (Array.isArray(clubs) ? clubs : []).forEach((club) => {
        const filename = getLogoFileName(String(club.id)).toLowerCase();
        if (filename && filename !== 'unbestimmt.png') filenameToId.set(filename, String(club.id));
      });
    } catch (error) {
      console.warn('[ClubNavigation] Vereinsdaten konnten nicht geladen werden:', error);
      return;
    }

    const logoSelector = '.club-logo, .gs-logo, .elfdestages-player__club-logo, .lineup-club-logo, .player-club-logo, .pd-logo, #clubLogo, #playerLogo';
    const makeClickable = (root) => {
      const images = [];
      if (root instanceof HTMLImageElement && root.matches(logoSelector)) images.push(root);
      if (root.querySelectorAll) images.push(...root.querySelectorAll(logoSelector));
      images.forEach((image) => {
        if (image.dataset.clubLink === 'true') return;
        const filename = (image.getAttribute('src') || '').split('/').pop().split('?')[0].toLowerCase();
        const clubId = filenameToId.get(filename);
        if (!clubId || filename === 'unbestimmt.png') return;
        image.dataset.clubLink = 'true';
        image.style.cursor = 'pointer';
        image.tabIndex = 0;
        image.setAttribute('role', 'link');
        image.setAttribute('aria-label', 'Vereinsseite: ' + (image.getAttribute('alt') || image.getAttribute('title') || 'Verein'));
        image.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          location.assign(pageUrl(clubId));
        });
        image.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          event.stopPropagation();
          location.assign(pageUrl(clubId));
        });
      });
    };

    makeClickable(document);
    const observer = new MutationObserver((mutations) => mutations.forEach((mutation) => {
      if (mutation.type === 'attributes' && mutation.target instanceof HTMLImageElement) makeClickable(mutation.target);
      mutation.addedNodes.forEach((node) => { if (node.nodeType === 1) makeClickable(node); });
    }));
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  }

  document.addEventListener('DOMContentLoaded', function () {
    addSidebarLink();
    initClubLogoLinks();
  });
})();