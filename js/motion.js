/**
 * Cirrel Motion Design
 * Initialisiert einmalige Einblendungen und Zahlenanimationen.
 * Dynamisch gerenderte Inhalte werden automatisch berücksichtigt.
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealSelector = [
    '.content > .card',
    '.content > section',
    '.content > div > .card',
    '.content > div > section.card',
    '.content .db-kpi-group',
    '.content .statistics-pair',
    '.content .stat-grid > .stat-card',
    '.content .news-card',
    '.content .news-item',
    '.content .news-card-collapsible',
    '.content .em-item',
    '.content .mobile-news-day',
    '.content .news-art-card',
    '.content .elfdestages-group',
    '.content .userpoints-list-item',
    '.content .statistics-bars > *',
    '.content .leaderboard-list > .lb-item',
    '.content .db-top__list > *'
  ].join(',');

  const counterSelector = [
    '.db-kpi-value',
    '.db-fig__v',
    '.missed-points-kpi strong',
    '.kpi__value',
    '[data-motion-counter]'
  ].join(',');

  let observer = null;
  let barObserver = null;
  let mutationObserver = null;
  let revealSequence = 0;

  /**
   * Wandelt eine deutsch formatierte Zahl in einen numerischen Wert um.
   * Präfix, Suffix und Nachkommastellen bleiben für die Ausgabe erhalten.
   */
  function parseFormattedNumber(text) {
    const match = String(text || '').trim().match(/^([^0-9+\-]*)([+\-]?\d[\d.\s]*(?:,\d+)?)(.*)$/);
    if (!match) return null;

    const raw = match[2].replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
    const value = Number(raw);
    if (!Number.isFinite(value)) return null;

    const decimals = (match[2].split(',')[1] || '').length;
    return { prefix: match[1], suffix: match[3], value, decimals };
  }

  /** Formatiert einen Zwischenstand entsprechend der ursprünglichen Zahl. */
  function formatCounter(value, parsed) {
    const formatted = value.toLocaleString('de-DE', {
      minimumFractionDigits: parsed.decimals,
      maximumFractionDigits: parsed.decimals
    });
    return parsed.prefix + formatted + parsed.suffix;
  }

  /** Animiert einen Zahlenwert genau einmal von null zum Zielwert. */
  function animateCounter(element) {
    if (reducedMotion || element.dataset.motionCounted === 'true') return;

    const targetText = element.textContent.trim();
    const parsed = parseFormattedNumber(targetText);
    if (!parsed || parsed.value === 0) return;

    element.dataset.motionCounted = 'true';
    element.classList.add('motion-counter');

    const duration = 950;
    const start = performance.now();
    const target = parsed.value;

    function frame(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      element.textContent = formatCounter(target * eased, parsed);

      if (progress < 1) {
        window.requestAnimationFrame(frame);
      } else {
        element.textContent = targetText;
      }
    }

    element.textContent = formatCounter(0, parsed);
    window.requestAnimationFrame(frame);
  }

  /** Markiert neue Inhaltsbereiche für eine einmalige Einblendung. */
  function prepareReveal(root) {
    if (!root || reducedMotion) return;
    const candidates = [];

    if (root.nodeType === 1 && root.matches && root.matches(revealSelector)) {
      candidates.push(root);
    }
    if (root.querySelectorAll) candidates.push(...root.querySelectorAll(revealSelector));

    candidates.forEach(element => {
      if (element.dataset.motionReveal === 'true') return;
      element.dataset.motionReveal = 'true';
      element.classList.add('motion-reveal');
      const delay = Math.min(revealSequence % 5, 4) * 65;
      element.style.setProperty('--motion-delay', delay + 'ms');
      revealSequence++;

      if (observer) observer.observe(element);
      else element.classList.add('is-motion-visible');
    });
  }

  /** Sucht Zahlen in neu gerenderten Bereichen und startet ihre Animation. */
  function prepareCounters(root) {
    if (!root || reducedMotion) return;
    if (root.nodeType === 1 && root.matches && root.matches(counterSelector)) {
      animateCounter(root);
    }
    if (root.querySelectorAll) {
      root.querySelectorAll(counterSelector).forEach(animateCounter);
    }
  }

  /**
   * Bereitet horizontale Statistikbalken vor und animiert sie beim Sichtbarwerden.
   * Der ursprüngliche Inline-Zielwert bleibt als CSS-Variable erhalten.
   */
  function prepareBars(root) {
    if (!root || reducedMotion) return;
    const selector = '.statistics-bar__fill, .missed-rank-track > span, .owner-stat-bar-fill, .owner-player-bar-fill, .club-position-track > i';
    const verticalSelector = '.table-trend-chart';
    const bars = [];
    const trendCharts = [];
    if (root.nodeType === 1 && root.matches) {
      if (root.matches(selector)) bars.push(root);
      if (root.matches(verticalSelector)) trendCharts.push(root);
    }
    if (root.querySelectorAll) {
      bars.push(...root.querySelectorAll(selector));
      trendCharts.push(...root.querySelectorAll(verticalSelector));
    }

    trendCharts.forEach(chart => {
      if (chart.dataset.motionBarReady === 'true') return;
      chart.dataset.motionBarReady = 'true';
      chart.classList.add('motion-trend-reveal');
      if (barObserver) barObserver.observe(chart);
      else chart.classList.add('is-motion-bar-visible');
    });

    bars.forEach(bar => {
      if (bar.dataset.motionBarReady === 'true') return;
      const targetWidth = bar.style.width;
      if (!targetWidth) return;
      bar.dataset.motionBarReady = 'true';
      bar.style.setProperty('--motion-target-width', targetWidth);
      bar.classList.add('motion-bar-reveal');
      bar.style.width = '0%';
      const target = bar.parentElement;
      if (barObserver && target) barObserver.observe(target);
      else bar.classList.add('is-motion-bar-visible');
    });
  }

  /** Öffentliche Schnittstelle für Seitenmodule mit dynamischen Render-Vorgängen. */
  function refresh(root = document) {
    prepareReveal(root);
    prepareCounters(root);
    prepareBars(root);
  }

  function init() {
    if (reducedMotion) return;

    document.documentElement.classList.add('motion-enabled');

    if ('IntersectionObserver' in window) {
      barObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-motion-bar-visible');
          entry.target.querySelectorAll('.motion-bar-reveal').forEach(bar => bar.classList.add('is-motion-bar-visible'));
          barObserver.unobserve(entry.target);
        });
      }, { threshold: 0.05 });

      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-motion-visible');
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    }

    refresh(document);

    mutationObserver = new MutationObserver(records => {
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node.nodeType === 1) refresh(node);
          else if (node.nodeType === 3 && node.parentElement) prepareCounters(node.parentElement);
        });
        if (record.type === 'characterData' && record.target.parentElement) {
          prepareCounters(record.target.parentElement);
        }
      });
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  window.CirrelMotion = { refresh };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
