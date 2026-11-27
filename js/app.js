"use strict";

/**
 * app.js – Zentraler App-Bootstrapper für alle Cirrel-Seiten.
 * Initialisiert Theme, Hamburger-Menü, UI-Zustände und DataParser.
 * Wird am Ende der Body-Tag-Scripte aufgerufen.
 */
(function () {
  'use strict';

  // --- Theme initialisieren (einmalig pro Seite) ---
  if (typeof ThemeManager !== 'function') {
    console.warn('[app.js] ThemeManager nicht definiert – Theme wird nicht initialisiert.');
  } else if (!window.themeManager) {
    window.themeManager = ThemeManager.init();
  }

  // --- Hamburger-Menü initialisieren (aus config.js) ---
  // Nur initialisieren wenn die erwarteten Elemente existieren (hamburgerButton + hamburgerDropdown)
  // Unser Design nutzt mobileMenuBtn für Mobile und feste Sidebar auf Desktop
  if (typeof initHamburgerMenu === 'function' && document.getElementById('hamburgerButton') && document.getElementById('hamburgerDropdown')) {
    initHamburgerMenu();
  }

  // --- DataParser global verfügbar machen ---
  if (typeof DataParser !== 'undefined' && !window.DataParser) {
    window.DataParser = DataParser;
  }

  // --- UI-States global verfügbar machen ---
  if (typeof UI !== 'undefined' && !window.UI) {
    window.UI = UI;
  }

  // --- Debug-Panel initialisieren (falls vorhanden) ---
  if (typeof initDebugPanel === 'function') {
    initDebugPanel();
  }

  console.log('[app.js] Cirrel-App initialisiert.');
})();

/**
 * Hamburger-Menü initialisierung – generiert das Menü aus HAMBURGER_MENU_CONFIG.
 * Wird von app.js aufgerufen, sobald DOM geladen ist.
 */
function initHamburgerMenu() {
  document.addEventListener('DOMContentLoaded', function () {
    const hamburgerButton = document.getElementById('hamburgerButton');
    const hamburgerDropdown = document.getElementById('hamburgerDropdown');
    if (!hamburgerButton || !hamburgerDropdown) return;

    hamburgerButton.addEventListener('click', function (e) {
      e.stopPropagation();
      this.classList.toggle('active');
      hamburgerDropdown.classList.toggle('show');
    });

    const menuConfig = (typeof HAMBURGER_MENU_CONFIG !== 'undefined')
      ? HAMBURGER_MENU_CONFIG
      : (window.HAMBURGER_MENU_CONFIG || {});
    const menuItems = menuConfig.items || [];
    const tarnItemConfig = menuConfig.tarnItem || {};

    let menuHTML = '';
    menuItems.forEach(function (item) {
      var href = item.href || '#';
      if (item.activePage) {
        href = getLokalOderGitURL(item.href, item.activePage);
        if (typeof appendAccessParam === 'function') href = appendAccessParam(href);
      }
      var targetAttr = item.target ? ' target="' + item.target + '"' : '';
      var idAttr = item.id ? ' id="' + item.id + '"' : '';
      menuHTML += '<a href="' + href + '" class="menu-item"' + idAttr + targetAttr + '>' + item.label + '</a>\n';
    });

    var tarnId = tarnItemConfig.id || 'menuTarnItem';
    var tarnLabel = tarnItemConfig.label || 'erstellt von comunioFanApp';
    menuHTML += '<div class="menu-item menu-tarn" id="' + tarnId + '" style="font-size:0.95em; color:#888; cursor:pointer;">\n    ' + tarnLabel + '</div>';

    hamburgerDropdown.innerHTML = menuHTML;

    var menuTarnItem = document.getElementById(tarnId);
    var currentPage = window.location.pathname.split('/').pop() || 'index.html';
    menuItems.forEach(function (item) {
      if (item.activePage && item.activePage === currentPage) {
        var link = document.getElementById(item.id);
        if (link) {
          link.classList.add('active');
          link.setAttribute('aria-current', 'page');
        }
      }
    });

    var tarnClick = 0;
    var tarnTimeout = null;
    if (menuTarnItem) {
      var tarnHref = getLokalOderGitURL(tarnItemConfig.href, tarnItemConfig.localPath);
      if (typeof appendAccessParam === 'function') tarnHref = appendAccessParam(tarnHref);
      var tarnClicks = tarnItemConfig.clicksToActivate || 5;
      var tarnTimeoutMs = tarnItemConfig.timeoutMs || 3000;

      menuTarnItem.addEventListener('click', function (e) {
        tarnClick++;
        if (tarnTimeout) clearTimeout(tarnTimeout);
        tarnTimeout = setTimeout(function () { tarnClick = 0; }, tarnTimeoutMs);
        if (tarnClick === tarnClicks) {
          window.location.href = tarnHref;
        }
      });
    }

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.hamburger-menu')) {
        hamburgerButton.classList.remove('active');
        hamburgerDropdown.classList.remove('show');
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        hamburgerButton.classList.remove('active');
        hamburgerDropdown.classList.remove('show');
      }
    });
  });
}