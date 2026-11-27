"use strict";

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
});

async function initDashboard() {
  try {
    const res = await fetch(DATA_URLS.news);
    const raw = await res.json();
    const { news } = DataParser.news(raw);
    
    renderNewsFeed(news);
    renderKpis(news);
  } catch (e) {
    console.error('Fehler beim Laden der Dashboard-Daten:', e);
  }
}

function renderNewsFeed(news) {
  const feed = document.getElementById('newsFeed');
  
  feed.innerHTML = '';
  const recent = news.slice(0, 10);
  
  if (recent.length === 0) {
    feed.innerHTML = '<div class="card">Keine News verfügbar.</div>';
    return;
  }
  
  recent.forEach(item => {
    // Rename types
    let displayArt = item.art;
    if (item.art === 'ELFDESTAGES') displayArt = 'ELF DES TAGES';
    if (item.art === 'NEW_PLAYER') displayArt = 'NEUER SPIELER';

    feed.insertAdjacentHTML('beforeend', `
      <div class="card news-card-collapsible">
        <div class="news-card-header flex justify-between items-start cursor-pointer">
          <div><b style="color:var(--accent);">${displayArt}</b></div>
          <div class="fs-xs muted">${item.date}</div>
        </div>
        <div class="fs-sm mt-2 news-card-body">${item.text}</div>
      </div>
    `);
  });

  // Click-Handler für collapsible News-Karten (Standard offen)
  document.querySelectorAll('.news-card-collapsible').forEach(card => {
    const header = card.querySelector('.news-card-header');
    const body = card.querySelector('.news-card-body');
    if (header && body) {
      header.addEventListener('click', () => {
        body.classList.toggle('collapsed');
        header.style.color = body.classList.contains('collapsed') ? 'var(--muted)' : '';
      });
    }
  });
}

function renderKpis(news) {
  const kpiGrid = document.getElementById('kpiGrid');
  
  const totalNews = news.length;
  const transfers = news.filter(n => n.art === 'Transfer' || n.art === 'Kauf' || n.art === 'Verkauf').length;
  
  kpiGrid.innerHTML = `
    <div class="kpi kpi--1">
      <div class="kpi__label">Gesamt News</div>
      <div class="kpi__value">${totalNews}</div>
    </div>
    <div class="kpi kpi--2">
      <div class="kpi__label">Transfers</div>
      <div class="kpi__value">${transfers}</div>
    </div>
  `;
}
