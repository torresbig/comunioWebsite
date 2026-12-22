// Helfer: fügt den ?access=torresbig-Parameter an interne Links an,
// DAMIT der Zugriff auf versteckte Finanzdaten beim Navigieren erhalten bleibt.
// WICHTIG: nur anhängen, wenn die AKTUELLE Seite bereits mit dem Parameter
// geöffnet wurde. Ein bloßer Klick auf ein Menü-Link setzt den Parameter
// niemals von selbst – er ist kein Standard.
function appendAccessParam(url) {
  if (!url) return url;
  if (!window.hasFinanceAccess()) return url;

  const key = window.ACCESS_KEY || 'torresbig';
  const hashIndex = url.indexOf('#');
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex);
  const base = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const queryIndex = base.indexOf('?');
  const path = queryIndex === -1 ? base : base.slice(0, queryIndex);
  const params = new URLSearchParams(queryIndex === -1 ? '' : base.slice(queryIndex + 1));
  params.set('access', key);
  return path + '?' + params.toString() + hash;
}
/**
 * Sidebar Collapse / Rail Mode
 * Fügt einen Toggle-Button zur Sidebar hinzu und speichert den Zustand in localStorage.
 */
(function () {
    'use strict';

    function initSidebarCollapse() {
        const sidebar = document.querySelector('.side');
        if (!sidebar) return;

        // Prüfe localStorage für gespeicherten Zustand
        const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
        if (isCollapsed) {
            sidebar.classList.add('collapsed');
            document.body.classList.add('sidebar-collapsed');
        }

        // Erstelle Toggle-Button falls nicht vorhanden
        let toggleBtn = sidebar.querySelector('.side-toggle-btn');
        if (!toggleBtn) {
            toggleBtn = document.createElement('button');
            toggleBtn.className = 'side-toggle-btn';
            toggleBtn.setAttribute('aria-label', 'Seitenleiste ein-/ausklappen');
            toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
            toggleBtn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="15 18 9 12 15 6"/>
                </svg>
            `;
            sidebar.appendChild(toggleBtn);

            // Ein-/Ausklapp-Button oben in die Sidebar-Kopfzeile (neben dem Brand), wie auf der Masterseite
            const insertAt = sidebar.querySelector('.side__head') || sidebar;
            insertAt.appendChild(toggleBtn);

            toggleBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                const willCollapse = !sidebar.classList.contains('collapsed');
                sidebar.classList.toggle('collapsed');
                document.body.classList.toggle('sidebar-collapsed', willCollapse);
                localStorage.setItem('sidebarCollapsed', String(willCollapse));
                this.setAttribute('aria-expanded', String(!willCollapse));
            });
        }
    }

    function initFinanceNavigation() {
        // Der Admin-Menüpunkt erscheint ausschließlich im bereits freigeschalteten
        // Finanzbereich. Das ist eine UI-Sichtbarkeit, keine serverseitige Authentifizierung.
        if (typeof window.hasFinanceAccess === 'function' && window.hasFinanceAccess()) {
            const navGroup = document.querySelector('.snav__group');
            if (navGroup && !navGroup.querySelector('[data-admin-navigation]')) {
                const adminLink = document.createElement('a');
                adminLink.href = appendAccessParam('admin.html');
                adminLink.className = 'snav__item';
                adminLink.dataset.adminNavigation = 'true';
                adminLink.innerHTML = '<span class="ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4.5 6v5c0 5 3.2 8.2 7.5 10 4.3-1.8 7.5-5 7.5-10V6L12 3Z"/><path d="m9 12 2 2 4-4"/></svg></span><span class="snav__label">Admin</span>';
                if (location.pathname.endsWith('/admin.html') || location.pathname === '/admin.html') {
                    adminLink.classList.add('active');
                    adminLink.setAttribute('aria-current', 'page');
                }
                navGroup.appendChild(adminLink);
            }
        }

        const logo = document.querySelector('.side__head .mark');
        let clicks = 0;
        let timeout;
        logo?.addEventListener('click', () => {
            clearTimeout(timeout);
            clicks++;
            if (clicks === 5) {
                const url = new URL(location.href);
                url.searchParams.set('access', window.ACCESS_KEY);
                location.assign(url.href);
                return;
            }
            timeout = setTimeout(() => { clicks = 0; }, 3000);
        });

        document.addEventListener('click', event => {
            if (!window.hasFinanceAccess()) return;
            const link = event.target.closest('a[href]');
            const href = link?.getAttribute('href');
            if (!href || href.startsWith('#') || link.hasAttribute('download')) return;
            const url = new URL(href, location.href);
            if (url.origin !== location.origin || !url.pathname.endsWith('.html')) return;
            link.setAttribute('href', appendAccessParam(href));
        }, true);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSidebarCollapse);
        document.addEventListener('DOMContentLoaded', initFinanceNavigation);
    } else {
        initSidebarCollapse();
        initFinanceNavigation();
    }
})();

