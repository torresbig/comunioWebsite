/**
 * Playwright smoke/regression tests for the club overview and club detail page.
 * Starts a local static server so all relative website assets are tested as deployed.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml'
};

function startServer() {
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep) && file !== root) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    fs.readFile(file, (error, content) => {
      if (error) {
        response.writeHead(404).end('Not found');
        return;
      }
      response.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      response.end(content);
    });
  });
  return new Promise((resolve) => server.listen(4173, '127.0.0.1', () => resolve(server)));
}

(async () => {
  const server = await startServer();
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    desktop.on('pageerror', (error) => errors.push('Desktop: ' + error.message));
    await desktop.goto('http://127.0.0.1:4173/vereine.html', { waitUntil: 'domcontentloaded' });
    await desktop.waitForSelector('#clubCards .club-card', { timeout: 60000 });
    const clubCards = await desktop.locator('#clubCards .club-card').count();
    assert.ok(clubCards >= 15, 'Expected the current Bundesliga clubs to be listed; got ' + clubCards);
    const sidebarStates = await desktop.locator('#sidebar .snav__item').evaluateAll(items => items.map(item => ({ text: item.innerText.trim(), display: getComputedStyle(item).display, visibility: getComputedStyle(item).visibility, opacity: getComputedStyle(item).opacity, height: item.getBoundingClientRect().height })));
    const publicVisible = sidebarStates.filter(item => item.display !== 'none' && item.visibility !== 'hidden' && Number(item.opacity) > 0 && item.height > 0).map(item => item.text);
    assert.ok(publicVisible.includes('Vereine') && publicVisible.includes('Spielerdatenbank') && publicVisible.includes('Statistik'), 'Public navigation must show the public pages and Vereine');
    assert.ok(!publicVisible.includes('Userübersicht') && !publicVisible.includes('Transferübersicht'), 'Community-only navigation must remain hidden without a community ID');

    const communityNav = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await communityNav.goto('http://127.0.0.1:4173/vereine.html?communityId=12345', { waitUntil: 'domcontentloaded' });
    await communityNav.waitForSelector('#clubCards .club-card', { timeout: 60000 });
    const communityLabels = await communityNav.locator('#sidebar .snav__item').allInnerTexts();
    assert.ok(communityLabels.includes('Userübersicht') && communityLabels.includes('Transferübersicht'), 'Community navigation must return when a community ID is present');
    await communityNav.close();
    const desktopOverflow = await desktop.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(desktopOverflow, false, 'Club overview must not overflow horizontally on desktop');

    const firstClub = desktop.locator('#clubCards .club-card').first();
    const detailHref = await firstClub.getAttribute('href');
    await firstClub.click();
    await desktop.waitForSelector('#clubDetail:not([hidden])', { timeout: 15000 });
    const clubName = (await desktop.locator('#clubHeroName').innerText()).trim();
    assert.ok(clubName.length > 1, 'Club detail must show a club name');
    await desktop.waitForFunction(() => document.querySelectorAll('#clubPlayerRows tr').length > 0, null, { timeout: 30000 });
    const playerCount = await desktop.locator('#clubPlayerRows tr').count();
    assert.ok(playerCount > 0, 'Club detail must show its squad');
    await desktop.screenshot({ path: '/tmp/vereine-desktop.png', fullPage: true });

    const firstPlayerHref = await desktop.locator('#clubPlayerRows tr a.club-player-link').first().getAttribute('href');
    const firstPlayerName = (await desktop.locator('#clubPlayerRows tr a.club-player-link').first().innerText()).trim();
    await desktop.locator('#playerSearch').fill(firstPlayerName);
    assert.ok(await desktop.locator('#clubPlayerRows tr').count() >= 1, 'Player search must retain the matching player');

    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    mobile.on('pageerror', (error) => errors.push('Mobile: ' + error.message));
    const mobileTarget = new URL(detailHref, 'http://127.0.0.1:4173/').href;
    console.log('Mobile detail target:', mobileTarget);
    mobile.on('console', (message) => { if (message.type() === 'error') console.log('Mobile console error:', message.text()); });
    mobile.on('requestfailed', (request) => console.log('Mobile request failed:', request.url(), request.failure()?.errorText));
    await mobile.goto(mobileTarget, { waitUntil: 'domcontentloaded' });
    await mobile.waitForFunction(() => document.querySelector('#clubDetail:not([hidden])') || document.querySelector('#clubsError:not([hidden])'), null, { timeout: 60000 });
    const mobileError = await mobile.locator('#clubsError').isVisible();
    if (mobileError) {
      await mobile.screenshot({ path: '/tmp/vereine-mobile-error.png', fullPage: true });
      throw new Error('Mobile club data error: ' + await mobile.locator('#clubsErrorText').innerText());
    }
    const mobileOverflow = await mobile.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(mobileOverflow, false, 'Club detail must not overflow horizontally on mobile');
    await mobile.screenshot({ path: '/tmp/vereine-mobile.png', fullPage: true });

    await mobile.goto('http://127.0.0.1:4173/vereine.html', { waitUntil: 'domcontentloaded' });
    await mobile.waitForSelector('#clubCards .club-card', { timeout: 60000 });
    await mobile.locator('#mobileMenuBtn').click();
    assert.ok(await mobile.locator('#sidebar.open').count(), 'Mobile menu button must open the sidebar');
    assert.ok(await mobile.locator('#sidebar [data-club-navigation]').count(), 'Vereine must be available in the sidebar');

    const profileTarget = new URL(firstPlayerHref, 'http://127.0.0.1:4173/');
    const playerProfile = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    playerProfile.on('pageerror', (error) => errors.push('Player profile: ' + error.message));
    await playerProfile.goto('http://127.0.0.1:4173' + profileTarget.pathname + profileTarget.search, { waitUntil: 'domcontentloaded' });
    await playerProfile.waitForSelector('#playerLogo[data-club-link="true"]', { timeout: 60000 });
    await playerProfile.locator('#playerLogo').click();
    await playerProfile.waitForURL(/vereine\.html\?clubId=/, { timeout: 15000 });

    const playerDb = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    playerDb.on('pageerror', (error) => errors.push('Player DB: ' + error.message));
    await playerDb.goto('http://127.0.0.1:4173/playerDb.html', { waitUntil: 'domcontentloaded' });
    await playerDb.waitForSelector('img.club-logo[data-club-link="true"]', { timeout: 60000 });
    await playerDb.locator('img.club-logo[data-club-link="true"]').first().click();
    await playerDb.waitForURL(/vereine\.html\?clubId=/, { timeout: 15000 });

    const overlayDb = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    overlayDb.on('pageerror', (error) => errors.push('Player overlay: ' + error.message));
    await overlayDb.goto('http://127.0.0.1:4173/playerDb.html', { waitUntil: 'domcontentloaded' });
    await overlayDb.waitForSelector('#spielerdb-playerTable tbody tr', { timeout: 60000 });
    await overlayDb.locator('#spielerdb-playerTable tbody tr').first().click();
    await overlayDb.waitForSelector('img.pd-logo[data-club-link="true"]', { timeout: 30000 });
    await overlayDb.locator('img.pd-logo[data-club-link="true"]').click();
    await overlayDb.waitForURL(/vereine\.html\?clubId=/, { timeout: 15000 });

    // Owner-Statistik der voraussichtlichen Aufstellungen: breite Verlaufsbalken,
    // Spieleranzahl in der Kopfzeile und kein Marktwert mehr in dieser kompakten Übersicht.
    const lineup = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    lineup.on('pageerror', (error) => errors.push('Lineup desktop: ' + error.message));
    await lineup.goto('http://127.0.0.1:4173/voraussichtlicheAufstellung.html?communityId=884691', { waitUntil: 'domcontentloaded' });
    await lineup.waitForSelector('#ownerStatsList .owner-stat-item', { timeout: 60000 });
    const ownerRows = await lineup.locator('#ownerStatsList .owner-stat-item').count();
    assert.ok(ownerRows > 0, 'Lineup owner statistics must render');
    assert.equal(await lineup.locator('#ownerStatsList .owner-value').count(), 0, 'Market value must not be shown in the owner chart');
    assert.ok(await lineup.locator('#ownerStatsList .owner-bar-label').first().innerText().then(value => value.includes('Spieler')), 'Player count must be shown beside the owner name');
    const barStyle = await lineup.locator('#ownerStatsList .owner-stat-bar-fill').first().evaluate(element => getComputedStyle(element).backgroundImage);
    assert.ok(barStyle.includes('linear-gradient'), 'Owner bars must use the cyan gradient');
    const barLayout = await lineup.locator('#ownerStatsList .owner-stat-item').first().evaluate(item => {
      const bar = item.querySelector('.owner-stat-bar').getBoundingClientRect();
      const head = item.querySelector('.owner-stat-head').getBoundingClientRect();
      return { barWidth: bar.width, itemWidth: item.getBoundingClientRect().width, headBottom: head.bottom, barTop: bar.top };
    });
    assert.ok(barLayout.barWidth > 100 && barLayout.barWidth > barLayout.itemWidth * 0.25, 'Desktop owner bar must have useful width beside the name');
    assert.ok(barLayout.barTop < barLayout.headBottom, 'Desktop owner bar must sit in the same row as the owner name and count');
    const desktopPillStyle = await lineup.locator('#ownerStatsList .owner-stat-item').first().evaluate(element => ({ radius: getComputedStyle(element).borderRadius, border: getComputedStyle(element).borderTopWidth, margin: getComputedStyle(element).marginBottom }));
    assert.notEqual(desktopPillStyle.radius, '0px', 'Each owner row must have rounded corners');
    assert.equal(desktopPillStyle.border, '1px', 'Each owner row must have its own subtle border');
    assert.ok(parseFloat(desktopPillStyle.margin) >= 5, 'Owner rows must be visually separated');
    const darkBarColors = await lineup.evaluate(() => ({ start: getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-start').trim(), end: getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-end').trim() }));
    assert.equal(darkBarColors.start, '#3d9bff', 'Dark mode must use the blue gradient start');
    assert.equal(darkBarColors.end, '#30d1a0', 'Dark mode must use the turquoise gradient end');
    const desktopFill = await lineup.locator('#ownerStatsList .owner-stat-bar-fill').first().evaluate(element => getComputedStyle(element).backgroundImage);
    assert.ok(desktopFill.includes('linear-gradient'), 'Desktop owner bar must use the shared gradient');
    await lineup.screenshot({ path: '/tmp/aufstellungen-owner-desktop.png', fullPage: true });
    await lineup.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
    const desktopLightGradient = await lineup.locator('#ownerStatsList .owner-stat-bar-fill').first().evaluate(element => ({ image: getComputedStyle(element).backgroundImage, start: getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-start').trim(), end: getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-end').trim() }));
    assert.ok(desktopLightGradient.image.includes('linear-gradient'), 'Desktop light theme must retain the gradient');
    assert.equal(desktopLightGradient.start, '#1769d2');
    assert.equal(desktopLightGradient.end, '#087a59');
    await lineup.screenshot({ path: '/tmp/aufstellungen-owner-desktop-light.png', fullPage: true });

    const lineupTablet = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    lineupTablet.on('pageerror', (error) => errors.push('Lineup tablet landscape: ' + error.message));
    await lineupTablet.goto('http://127.0.0.1:4173/voraussichtlicheAufstellung.html?communityId=884691', { waitUntil: 'domcontentloaded' });
    await lineupTablet.waitForSelector('#ownerStatsList .owner-stat-item', { timeout: 60000 });
    const tabletLayout = await lineupTablet.locator('#ownerStatsList .owner-stat-item').first().evaluate(item => {
      const head = item.querySelector('.owner-stat-head').getBoundingClientRect();
      const bar = item.querySelector('.owner-stat-bar').getBoundingClientRect();
      return { headTop: head.top, headBottom: head.bottom, barTop: bar.top, barBottom: bar.bottom, item: item.getBoundingClientRect().toJSON() };
    });
    assert.ok(tabletLayout.barTop < tabletLayout.headBottom && tabletLayout.barBottom > tabletLayout.headTop, 'Tablet landscape owner bar must share the name row');
    await lineupTablet.screenshot({ path: '/tmp/aufstellungen-owner-tablet-landscape.png', fullPage: true });
    await lineupTablet.close();

    const lineupMobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    lineupMobile.on('pageerror', (error) => errors.push('Lineup mobile: ' + error.message));
    await lineupMobile.goto('http://127.0.0.1:4173/voraussichtlicheAufstellung.html?communityId=884691', { waitUntil: 'domcontentloaded' });
    await lineupMobile.waitForSelector('#ownerStatsList .owner-stat-item', { timeout: 60000 });
    const mobileDarkGradient = await lineupMobile.locator('#ownerStatsList .owner-stat-bar-fill').first().evaluate(element => getComputedStyle(element).backgroundImage);
    assert.ok(mobileDarkGradient.includes('linear-gradient'), 'Mobile dark theme must retain the gradient');
    await lineupMobile.evaluate(() => { document.documentElement.setAttribute('data-theme', 'light'); });
    const lightBarColors = await lineupMobile.evaluate(() => ({ start: getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-start').trim(), end: getComputedStyle(document.documentElement).getPropertyValue('--chart-bar-end').trim(), fill: getComputedStyle(document.querySelector('#ownerStatsList .owner-stat-bar-fill')).backgroundImage }));
    assert.equal(lightBarColors.start, '#1769d2', 'Light mode must use the darker blue gradient start');
    assert.equal(lightBarColors.end, '#087a59', 'Light mode must use the darker teal gradient end');
    assert.ok(lightBarColors.fill.includes('linear-gradient'), 'Light mode owner bars must retain the gradient');
    const lineupMobileOverflow = await lineupMobile.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(lineupMobileOverflow, false, 'Lineup owner stats must not overflow horizontally on mobile');
    const mobileBarWidth = await lineupMobile.locator('#ownerStatsList .owner-stat-bar').first().evaluate(element => element.getBoundingClientRect().width);
    assert.ok(mobileBarWidth > 180, 'Owner bars must remain wide on mobile');
    await lineupMobile.screenshot({ path: '/tmp/aufstellungen-owner-mobile.png', fullPage: true });

    assert.deepEqual(errors, [], 'No uncaught JavaScript errors expected');
    console.log(JSON.stringify({ status: 'passed', clubCards, clubName, playerCount, ownerRows, desktopOwnerBarWidth: Math.round(barLayout.barWidth), mobileOwnerBarWidth: Math.round(mobileBarWidth), mobileWidth: 390, desktopWidth: 1440 }, null, 2));
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});