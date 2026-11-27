"use strict";

class ThemeManager {
  constructor() {
    this.currentTheme = 'auto';
    this.systemTheme = this.detectSystemTheme();
    this.themeButton = null;
    this.sidebarToggle = null;
    this.pageTitleElement = null;
    this.mobileMenuButton = null;
    this.sidebarElement = null;
    this.sidebarBackdrop = null;
    this.navItems = [];
    this.userSelectBtn = null;
    this.init();
  }

  init() {
    this.cacheDOMElements();
    this.attachEventListeners();
    this.applyTheme();
    this.updateThemeUI();
    this.initActivePill();
  }

  // Blaue Aktiv-Pille hinter den aktuellen Menüpunkt schieben (wie auf der Masterseite)
  initActivePill() {
    const pill = document.querySelector('.snav__pill');
    let activeItem = document.querySelector('.snav__item[aria-current="page"]');
    if (activeItem) {
      sessionStorage.setItem('navigationContext', new URL(activeItem.href).pathname);
    } else if (document.body.classList.contains('player-page')) {
      const previous = sessionStorage.getItem('navigationContext');
      activeItem = [...document.querySelectorAll('.snav__item')].find(item => new URL(item.href).pathname === previous);
      activeItem?.setAttribute('data-active-context', '');
    }
    if (pill && activeItem) {
      activeItem.appendChild(pill);
      pill.style.opacity = '1';
    }
  }

  cacheDOMElements() {
    this.themeSwitch = document.querySelector('.side__switch');
    this.themeIcons = document.querySelectorAll('.side__theme .ico--sun, .side__theme .ico--moon');
    this.sidebarToggle = document.getElementById('sidebarToggle');
    this.pageTitleElement = document.querySelector('.page-title') || document.querySelector('.eyebrow');
    this.mobileMenuButton = document.getElementById('mobileMenuBtn');
    this.sidebarElement = document.getElementById('sidebar');
    this.sidebarBackdrop = document.querySelector('.sidebar-backdrop');
    this.navItems = document.querySelectorAll('.snav__item');
    this.userSelectBtn = document.querySelector('.user-select-trigger');
    const savedTheme = localStorage.getItem('theme') || 'dark';
    this.currentTheme = savedTheme;
    this.updateSystemPreference();
  }

  detectSystemTheme() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  updateSystemPreference() {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      this.systemTheme = this.detectSystemTheme();
      if (this.currentTheme === 'auto') this.applyTheme();
    });
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      this.systemTheme = this.detectSystemTheme();
      if (this.currentTheme === 'auto') this.applyTheme();
    });
  }

  attachEventListeners() {
    this.themeSwitch?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleTheme(); });
    this.sidebarToggle?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleSidebar(); });
    this.mobileMenuButton?.addEventListener('click', (e) => { e.stopPropagation(); this.toggleMobileSidebar(); });
    this.sidebarBackdrop?.addEventListener('click', () => { this.closeMobileSidebar(); this.mobileMenuButton?.focus(); });
    this.navItems?.forEach(item => {
      if (typeof appendAccessParam === 'function') item.setAttribute('href', appendAccessParam(item.getAttribute('href')));
      item.addEventListener('click', () => { this.closeMobileSidebar(); });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.sidebarElement?.classList.contains('open')) {
        this.closeMobileSidebar();
        this.mobileMenuButton?.focus();
      }
    });
    window.matchMedia('(min-width: 761px)').addEventListener('change', (event) => {
      if (event.matches) this.closeMobileSidebar();
    });
    if (this.userSelectBtn) {
      this.userSelectBtn.addEventListener('click', (e) => { e.stopPropagation(); });
    }
  }

  toggleTheme() {
    const newTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
    this.currentTheme = newTheme;
    localStorage.setItem('theme', newTheme);
    this.updateThemeUI();
    this.applyTheme();
    window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme: newTheme } }));
  }

  updateThemeUI() {
    const isDark = this.currentTheme === 'dark';
    this.themeSwitch?.setAttribute('aria-checked', String(isDark));
    this.themeSwitch?.setAttribute('aria-label', isDark ? 'Dark mode' : 'Light mode');
    this.themeIcons?.forEach(icon => {
      if (icon.classList.contains('ico--sun')) icon.style.opacity = isDark ? '0' : '1';
      if (icon.classList.contains('ico--moon')) icon.style.opacity = isDark ? '1' : '0';
    });
    this.updateSidebarColors(isDark ? 'dark' : 'light');
  }

  updateSidebarColors(theme) {
    if (this.sidebarElement) {
      const isDark = theme === 'dark' || (theme === 'auto' && this.systemTheme === 'dark');
      this.sidebarElement.classList.toggle('dark-mode', isDark);
      this.sidebarElement.classList.toggle('light-mode', !isDark);
    }
  }

  applyTheme() {
    const htmlElement = document.documentElement;
    htmlElement.removeAttribute('data-theme');
    let effectiveTheme = this.currentTheme;
    if (this.currentTheme === 'auto') effectiveTheme = this.systemTheme;
    if (effectiveTheme === 'dark') {
      htmlElement.setAttribute('data-theme', 'dark');
      htmlElement.classList.remove('theme-light');
      htmlElement.classList.add('theme-dark');
    } else {
      htmlElement.setAttribute('data-theme', 'light');
      htmlElement.classList.remove('theme-dark');
      htmlElement.classList.add('theme-light');
    }
  }

  setTheme(theme) { this.currentTheme = theme; localStorage.setItem('theme', theme); this.updateThemeUI(); this.applyTheme(); }
  toggleSidebar() { if (this.sidebarElement) { this.sidebarElement.classList.toggle('folded'); localStorage.setItem('sidebar-folded', this.sidebarElement.classList.contains('folded') ? 'true' : 'false'); } }
  toggleMobileSidebar() {
    if (!this.sidebarElement || !this.sidebarBackdrop) return;
    if (this.sidebarElement.classList.contains('open')) {
      this.closeMobileSidebar();
      return;
    }
    this.mobileSidebarWasCollapsed = this.sidebarElement.classList.contains('collapsed');
    this.sidebarElement.classList.remove('collapsed');
    this.sidebarElement.classList.add('open');
    this.sidebarBackdrop.classList.add('visible');
    this.mobileMenuButton?.setAttribute('aria-expanded', 'true');
    this.sidebarElement.querySelector('.snav__item')?.focus();
  }
  closeMobileSidebar() {
    if (!this.sidebarElement || !this.sidebarBackdrop || !this.sidebarElement.classList.contains('open')) return;
    this.sidebarElement.classList.remove('open');
    if (this.mobileSidebarWasCollapsed) this.sidebarElement.classList.add('collapsed');
    this.sidebarBackdrop.classList.remove('visible');
    this.mobileMenuButton?.setAttribute('aria-expanded', 'false');
  }
  static init() { return window.themeManager || new ThemeManager(); }
  static toggle() { if (window.themeManager) window.themeManager.toggleTheme(); }
  static set(theme) { if (window.themeManager) window.themeManager.setTheme(theme); }
  static updateSystemTheme() { if (window.themeManager) window.themeManager.updateSystemPreference(); }
}

document.addEventListener('DOMContentLoaded', () => { if (!window.themeManager) window.themeManager = ThemeManager.init(); });
window.ThemeManager = ThemeManager;
