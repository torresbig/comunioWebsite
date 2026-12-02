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
    await communityNav.goto('http://127.0.0.1:4173/vereine.html?communityId=884691', { waitUntil: 'domcontentloaded' });
    await communityNav.waitForSelector('#clubCards .club-card', { timeout: 60000 });
    const communityLabels = await communityNav.locator('#sidebar .snav__item').allInnerTexts();
    assert.ok(communityLabels.includes('Userübersicht') && communityLabels.includes('Transferübersicht'), 'Community navigation must return when a community ID is present');
    await communityNav.locator('#clubCards .club-card').first().click();
    await communityNav.waitForSelector('#clubDetail:not([hidden])', { timeout: 15000 });
    await communityNav.waitForFunction(() => document.querySelectorAll('#clubPlayerRows tr').length > 0, null, { timeout: 30000 });
    const ownerMapping = await communityNav.evaluate(() => ({
      mappedOwners: window.globalOwnersMap instanceof Map ? window.globalOwnersMap.size : 0,
      ownerCells: document.querySelectorAll('#clubPlayerRows td[data-label="Besitzer"]').length,
      playerRows: document.querySelectorAll('#clubPlayerRows tr').length
    }));
    assert.ok(ownerMapping.mappedOwners > 0, 'Community owner mapping must load on the club detail page');
    assert.equal(ownerMapping.ownerCells, ownerMapping.playerRows, 'Every club player must have an owner cell');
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
    assert.equal(await desktop.locator('#clubPlayerRows tr').first().locator('td').first().locator('.status-dot').count(), 1,
      'The first club table column must show the same colored status dot as the player database');
    assert.equal((await desktop.locator('.club-roster-table thead th').first().innerText()).trim(), 'Status',
      'Status must be the first column');
    assert.equal((await desktop.locator('.club-roster-table thead th').last().innerText()).trim(), 'Besitzer',
      'Owner must be the final club table column');
    const cardSeparation = await desktop.evaluate(() => ({
      filterCard: document.querySelector('.club-roster-controls-card')?.classList.contains('card'),
      tableCard: document.querySelector('.club-roster-card')?.classList.contains('card'),
      sameParent: document.querySelector('.club-roster-controls-card')?.parentElement === document.querySelector('.club-roster-card')?.parentElement
    }));
    assert.ok(cardSeparation.filterCard && cardSeparation.tableCard && cardSeparation.sameParent,
      'Roster filters and roster table must be separate sibling cards on the page background');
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
    assert.match((await lineup.locator('#ownerStatsList .owner-bar-label').first().innerText()).trim(), /^\d+$/, 'Owner chart must show only the numeric player count');
    assert.equal((await lineup.locator('.owner-stats-heading').innerText()).trim(), 'Spieler in den voraussichtlichen Aufstellungen', 'Owner chart must have a descriptive heading');
    const barStyle = await lineup.locator('#ownerStatsList .owner-stat-bar-fill').first().evaluate(element => getComputedStyle(element).backgroundImage);
    assert.ok(barStyle.includes('linear-gradient'), 'Owner bars must use the cyan gradient');
    const barLayout = await lineup.locator('#ownerStatsList .owner-stat-item').first().evaluate(item => {
      const bar = item.querySelector('.owner-stat-bar').getBoundingClientRect();
      const head = item.querySelector('.owner-stat-head').getBoundingClientRect();
      return { barWidth: bar.width, itemWidth: item.getBoundingClientRect().width, headBottom: head.bottom, barTop: bar.top };
    });
    assert.ok(barLayout.barWidth > 100 && barLayout.barWidth > barLayout.itemWidth * 0.25, 'Desktop owner bar must have useful width beside the name');
    assert.ok(barLayout.barTop < barLayout.headBottom, 'Desktop owner bar must sit in the same row as the owner name and count');
    const desktopCompactStyle = await lineup.evaluate(() => {
      const card = document.querySelectorAll('.lineup-disclosure-card')[1];
      const notice = document.getElementById('matchdayNotice');
      const noticeWasHidden = notice.hidden;
      notice.hidden = false;
      const firstOwner = document.querySelector('#ownerStatsList .owner-stat-item');
      const prefix = firstOwner.querySelector('.owner-prefix').getBoundingClientRect();
      const count = firstOwner.querySelector('.owner-bar-label').getBoundingClientRect();
      const styles = {
        columns: getComputedStyle(document.getElementById('ownerStatsList')).gridTemplateColumns,
        cardRadius: getComputedStyle(card).borderRadius,
        cardBackground: getComputedStyle(card).backgroundColor,
        cardBlur: getComputedStyle(card).backdropFilter,
        noticeRadius: getComputedStyle(notice).borderRadius,
        noticeBackground: getComputedStyle(notice).backgroundColor,
        noticeBlur: getComputedStyle(notice).backdropFilter,
        nameCountGap: count.left - prefix.right
      };
      notice.hidden = noticeWasHidden;
      return styles;
    });
    assert.ok(desktopCompactStyle.columns.split(' ').length >= 2, 'Desktop owner stats should use a compact multi-column layout');
    assert.notEqual(desktopCompactStyle.cardRadius, '0px', 'Owner statistics wrapper must retain the rounded Cirrel glass shape');
    assert.notEqual(desktopCompactStyle.cardBackground, 'rgba(0, 0, 0, 0)', 'Owner statistics wrapper must have a glass background');
    assert.notEqual(desktopCompactStyle.cardBlur, 'none', 'Owner statistics wrapper must retain the glass blur');
    assert.ok(desktopCompactStyle.nameCountGap >= -1, 'Owner name and numeric count must not overlap');
    assert.notEqual(desktopCompactStyle.noticeRadius, '0px', 'Matchday notice must use rounded glass styling');
    assert.notEqual(desktopCompactStyle.noticeBackground, 'rgba(0, 0, 0, 0)', 'Matchday notice must have a glass background');
    assert.notEqual(desktopCompactStyle.noticeBlur, 'none', 'Matchday notice must retain the glass blur');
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
    const tabletStatsLayout = await lineupTablet.evaluate(() => {
      const card = document.querySelectorAll('.lineup-disclosure-card')[1];
      const item = document.querySelector('#ownerStatsList .owner-stat-item');
      const prefix = item.querySelector('.owner-prefix').getBoundingClientRect();
      const count = item.querySelector('.owner-bar-label').getBoundingClientRect();
      return {
        columns: getComputedStyle(document.getElementById('ownerStatsList')).gridTemplateColumns,
        ownerRowHeight: item.getBoundingClientRect().height,
        cardRadius: getComputedStyle(card).borderRadius,
        cardBackground: getComputedStyle(card).backgroundColor,
        nameCountGap: count.left - prefix.right
      };
    });
    assert.ok(tabletStatsLayout.columns.split(' ').length >= 2, 'Tablet owner stats should use two compact columns');
    assert.ok(tabletStatsLayout.ownerRowHeight <= 36, 'Tablet owner rows should remain compact');
    assert.notEqual(tabletStatsLayout.cardRadius, '0px', 'Tablet owner statistics must retain rounded glass corners');
    assert.notEqual(tabletStatsLayout.cardBackground, 'rgba(0, 0, 0, 0)', 'Tablet owner statistics must retain the glass background');
    assert.ok(tabletStatsLayout.nameCountGap >= -1, 'Tablet owner name and count must not overlap');
    await lineupTablet.waitForTimeout(1200);
    const matchdayNotice = await lineupTablet.locator('#matchdayNotice').evaluate(element => ({ visible: !element.hidden, text: element.textContent, matchday: element.dataset.matchday, nextMatchday: element.dataset.nextMatchday }));
    if (matchdayNotice.visible) {
      assert.ok(matchdayNotice.text.includes(`Spieltag ${matchdayNotice.matchday}`) && matchdayNotice.text.includes('Nächster:'), 'Completed matchday notice must identify the displayed round and next round');
      assert.equal(Number(matchdayNotice.nextMatchday), Number(matchdayNotice.matchday) + 1, 'Notice must identify the next matchday');
    }
    await lineupTablet.screenshot({ path: '/tmp/aufstellungen-owner-tablet-landscape.png', fullPage: true });
    await lineupTablet.close();

    const lineupMobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    lineupMobile.on('pageerror', (error) => errors.push('Lineup mobile: ' + error.message));
    await lineupMobile.goto('http://127.0.0.1:4173/voraussichtlicheAufstellung.html?communityId=884691', { waitUntil: 'domcontentloaded' });
    await lineupMobile.waitForSelector('#ownerStatsList .owner-stat-item', { timeout: 60000 });
    const mobileDisclosure = await lineupMobile.evaluate(() => ({
      toggleCount: document.querySelectorAll('.lineup-disclosure-card .mobile-disclosure-toggle').length,
      headingVisible: getComputedStyle(document.querySelector('.owner-stats-heading')).display !== 'none',
      ownerRows: Array.from(document.querySelectorAll('#ownerStatsList .owner-stat-item')).slice(0, 3).map(item => {
        const head = item.querySelector('.owner-stat-head').getBoundingClientRect();
        const bar = item.querySelector('.owner-stat-bar').getBoundingClientRect();
        const name = item.querySelector('.owner-name').getBoundingClientRect();
        const count = item.querySelector('.owner-bar-label').getBoundingClientRect();
        return {
          rowHeight: item.getBoundingClientRect().height,
          headInsideBar: bar.top <= head.top && bar.bottom >= head.bottom,
          nameCountGap: count.left - name.right
        };
      })
    }));
    assert.equal(mobileDisclosure.toggleCount, 1, 'Owner statistic must have exactly one mobile disclosure title');
    assert.equal(mobileDisclosure.headingVisible, false, 'The duplicate inner owner heading must be hidden on mobile');
    assert.ok(mobileDisclosure.ownerRows.every(row => row.rowHeight <= 36), 'Mobile owner rows must be compact single-line rows');
    assert.ok(mobileDisclosure.ownerRows.every(row => row.headInsideBar), 'Mobile gradient bar must sit behind the username and count');
    assert.ok(mobileDisclosure.ownerRows.every(row => row.nameCountGap >= 0), 'Mobile owner names and counts must not overlap');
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

    // Transfermarkt: proportionale Spalten, Logo vor Spielername und keine
    // abgeschnittene Restzeit auf einem Tablet im Querformat.
    const transferTablet = await browser.newPage({ viewport: { width: 1024, height: 768 } });
    transferTablet.on('pageerror', (error) => errors.push('Transfermarkt tablet: ' + error.message));
    await transferTablet.goto('http://127.0.0.1:4173/transfermarktComunio.html?communityId=884691', { waitUntil: 'domcontentloaded' });
    await transferTablet.waitForSelector('#transferTable tbody tr', { timeout: 60000 });
    const transferLayout = await transferTablet.evaluate(() => {
      const table = document.querySelector('#transferTable');
      const row = table.querySelector('tbody tr');
      const cells = Array.from(row.cells);
      const identity = row.querySelector('.transfer-player-identity');
      const logo = identity?.querySelector('.club-logo')?.getBoundingClientRect();
      const player = identity?.querySelector('.transfer-player-text > a')?.getBoundingClientRect();
      const time = cells[7].getBoundingClientRect();
      const ownerRow = Array.from(table.querySelectorAll('tbody tr')).find(candidate => candidate.querySelector('td:nth-child(7) .username-full'));
      const ownerFull = ownerRow?.querySelector('td:nth-child(7) .username-full');
      const ownerShort = ownerRow?.querySelector('td:nth-child(7) .username-short');
      return {
        tableWidth: table.getBoundingClientRect().width,
        viewportWidth: window.innerWidth,
        widths: cells.map(cell => cell.getBoundingClientRect().width),
        timeClientWidth: cells[7].clientWidth,
        timeScrollWidth: cells[7].scrollWidth,
        logoRight: logo?.right ?? null,
        playerLeft: player?.left ?? null,
        playerTop: player?.top ?? null,
        logoTop: logo?.top ?? null,
        ownerFullDisplay: ownerFull ? getComputedStyle(ownerFull).display : null,
        ownerShortDisplay: ownerShort ? getComputedStyle(ownerShort).display : null
      };
    });
    assert.ok(transferLayout.tableWidth <= transferLayout.viewportWidth, 'Transfermarkt table must fit the tablet content width without a fixed minimum width');
    assert.ok(transferLayout.widths[7] >= transferLayout.tableWidth * 0.14, 'Restzeit column must receive a useful proportional width');
    assert.ok(transferLayout.timeScrollWidth <= transferLayout.timeClientWidth + 1, 'Restzeit must not be clipped on tablet');
    assert.ok(transferLayout.logoRight <= transferLayout.playerLeft + 2, 'Club logo must appear before the player name');
    assert.ok(Math.abs(transferLayout.logoTop - transferLayout.playerTop) < 10, 'Club logo and player name must share one horizontal line');
    assert.equal(transferLayout.ownerFullDisplay, 'none', 'Tablet should use the abbreviated owner name');
    assert.notEqual(transferLayout.ownerShortDisplay, 'none', 'Tablet should show the abbreviated owner name');
    await transferTablet.screenshot({ path: '/tmp/transfermarkt-tablet-landscape.png', fullPage: true });

    const transferDesktop = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    transferDesktop.on('pageerror', (error) => errors.push('Transfermarkt desktop: ' + error.message));
    await transferDesktop.goto('http://127.0.0.1:4173/transfermarktComunio.html?communityId=884691', { waitUntil: 'domcontentloaded' });
    await transferDesktop.waitForSelector('#transferTable tbody tr', { timeout: 60000 });
    const desktopTransferWidths = await transferDesktop.locator('#transferTable tbody tr').first().locator('td').evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().width));
    assert.ok(desktopTransferWidths[7] > 100, 'Desktop Restzeit column must remain readable');
    await transferDesktop.screenshot({ path: '/tmp/transfermarkt-desktop.png', fullPage: true });
    await transferDesktop.close();
    await transferTablet.close();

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