"use strict";

/**
 * UI-State-Helfer – zentrale Steuerung von Lade-, Fehler- und Leerzuständen.
 * Alle Seiten nutzen dieselben IDs (#loadingState, #errorState, #emptyState),
 * damit die Logik nur einmal definiert werden muss.
 */
window.UI = (function () {

  /** Zeigt den Lade-Spinner an und versteckt Inhalt/Fehler/Leer. */
  function showLoading() {
    ['loadingState', 'errorState', 'emptyState'].forEach(hide);
    const el = document.getElementById('loadingState');
    if (el) {
      el.classList.remove('hidden');
      el.style.display = 'block';
    }
  }

  /** Versteckt den Lade-Spinner. */
  function hideLoading() {
    const el = document.getElementById('loadingState');
    if (el) {
      el.classList.add('hidden');
      el.style.display = 'none';
    }
  }

  /** Zeigt einen Fehler an und versteckt Lade/Inhalt/Leer. */
  function showError(message) {
    ['loadingState', 'emptyState'].forEach(hide);
    hideContent();
    const el = document.getElementById('errorState');
    const msg = document.getElementById('errorMessage');
    if (el) {
      el.classList.remove('hidden');
      el.style.display = 'block';
    }
    if (msg) msg.textContent = message || 'Unbekannter Fehler';
  }

  /** Zeigt den Hauptinhalt an (versteckt Lade/Fehler/Leer). */
  function showContent() {
    ['loadingState', 'errorState', 'emptyState'].forEach(hide);
    // Wieder sichtbar machen, was hideContent() versteckt hat
    const wrappers = [
      'content',
      'tableWrapper',
      'transfersTableWrapper',
      'playerGrid',
      'statsGrid',
      'tmGrid',
      'newsFeed',
      'lineupList',
      'playerDetailContainer',
      'clubNavContainer'
    ];
    wrappers.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove('hidden');
        el.style.display = '';
      }
    });
  }

  /** Zeigt den Leerzustand an (z.B. keine Daten vorhanden). */
  function showEmpty(message) {
    ['loadingState', 'errorState'].forEach(hide);
    hideContent();
    const el = document.getElementById('emptyState');
    const msg = document.getElementById('emptyMessage');
    if (el) {
      el.classList.remove('hidden');
      el.style.display = 'block';
    }
    if (msg) msg.textContent = message || 'Keine Daten verfügbar.';
  }

  /** Versteckt den Inhaltsbereich (z.B. Tabellen-Wrapper). */
  function hideContent() {
    const wrappers = [
      'content',
      'tableWrapper',
      'transfersTableWrapper',
      'playerGrid',
      'statsGrid',
      'tmGrid',
      'newsFeed',
      'lineupList',
      'playerDetailContainer',
      'clubNavContainer'
    ];
    wrappers.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.add('hidden');
        el.style.display = 'none';
      }
    });
  }

  /** Intern: versteckt ein Element nach ID. */
  function hide(id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('hidden');
      el.style.display = 'none';
    }
  }

  /** Intern: setzt den Text einer Fehlermeldung. */
  function setErrorMessage(message) {
    const msg = document.getElementById('errorMessage');
    if (msg) msg.textContent = message || '';
  }

  /** Gibt die aktuell sichtbare State-Box zurück: 'loading' | 'error' | 'empty' | null. */
  function activeState() {
    if (document.getElementById('loadingState')?.style.display === 'block') return 'loading';
    if (document.getElementById('errorState')?.style.display === 'block') return 'error';
    if (document.getElementById('emptyState')?.style.display === 'block') return 'empty';
    return null;
  }

  return {
    showLoading,
    hideLoading,
    showError,
    showContent,
    showEmpty,
    hideContent,
    setErrorMessage,
    activeState
  };
})();