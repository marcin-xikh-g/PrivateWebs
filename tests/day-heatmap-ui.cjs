'use strict';
// Optional browser integration test: npm install playwright (or set PLAYWRIGHT_MODULE).
// Set CHROME_PATH if using a system Chromium rather than Playwright's browser.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.join(__dirname, '../docs/day-heatmap');
const fixture = { days: [
  { date: 'x261213', note: 'Pierwsza notatka', hours: '1h' },
  { date: 'x261214', note: '5 godzin', hours: '5h' },
  { date: 'x261215', note: '8 godzin', hours: '8h' },
  { date: 'x270101', note: 'Nowy miesiąc', hours: '3h30m' }
] };
const mime = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html' };
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  if (name === 'days.higz') {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(fixture));
    return;
  }
  if (!['index.html', 'core.js', 'app.js', 'style.css'].includes(name)) { res.writeHead(404); res.end(); return; }
  res.setHeader('content-type', mime[path.extname(name)]);
  res.end(await fs.readFile(path.join(root, name)));
});
(async () => {
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true });
    const page = await browser.newPage({ viewport: { width: 439, height: 329 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:' + server.address().port);
    const first = page.locator('.day').first();
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.day')).backgroundColor === 'rgb(255, 182, 193)');
    assert.equal(await first.getAttribute('data-date'), '2026-12-13');
    assert.equal(await page.locator('.day').count(), 1200);
    const bounds = await first.boundingBox();
    assert.equal(bounds.width, 10);
    assert.equal(bounds.height, 10);
    assert.deepEqual(await page.locator('.month-group[data-month="2026-12"] .day').count(), 19);
    const lastDecember = await page.locator('[data-date="2026-12-31"]').boundingBox();
    const firstJanuary = await page.locator('[data-date="2027-01-01"]').boundingBox();
    assert.equal(firstJanuary.x - lastDecember.x, 11);
    assert.equal(firstJanuary.y, lastDecember.y);
    assert.equal(await page.locator('[data-date="2026-12-14"]').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(255, 0, 0)');
    assert.equal(await page.locator('[data-date="2026-12-15"]').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(38, 0, 0)');
    await first.hover();
    await page.locator('#tooltip').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#note').textContent(), 'Pierwsza notatka');
    assert.equal(await page.locator('#hours').textContent(), '1h');
    assert.equal(await page.locator('#month').textContent(), 'grudzień 2026');
    await page.locator('[data-date="2027-01-01"]').hover();
    assert.equal(await page.locator('#hours').textContent(), '3h 30m');
    assert.equal(await page.locator('#month').textContent(), 'styczeń 2027');
    await page.locator('.day').last().hover();
    const tooltip = await page.locator('#tooltip').boundingBox();
    assert(tooltip.x >= 0 && tooltip.y >= 0 && tooltip.x + tooltip.width <= 439 && tooltip.y + tooltip.height <= 329);
    await first.focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator(':focus').getAttribute('data-date'), '2026-12-14');
    await page.keyboard.press('Escape');
    assert(await page.locator('#tooltip').isHidden());
    await page.setViewportSize({ width: 219, height: 219 });
    await page.waitForFunction(() => document.querySelectorAll('.day').length === 400);
    await page.locator('.day').first().hover();
    assert.equal(await page.locator('#note').textContent(), 'Pierwsza notatka');
    const dataTransfer = await page.evaluateHandle(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['x261213\nLokalne dane\n5h'], 'local.higz', { type: 'text/plain' }));
      return dt;
    });
    await page.locator('#calendar').dispatchEvent('drop', { dataTransfer });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.day')).backgroundColor === 'rgb(255, 0, 0)');
    await page.locator('.day').nth(1).hover();
    await page.locator('.day').first().hover();
    assert.equal(await page.locator('#note').textContent(), 'Lokalne dane');
    assert.deepEqual(errors, []);
    console.log('Day Heatmap UI: OK');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
