const { chromium } = require('playwright');
const OUT = process.env.OUT || '.';
const routes = (process.env.ROUTES || '/|/countries|/country/ng|/country/ng/intelligence|/country/fr/weather|/country/ng/visa|/country/ng/costs|/security|/security/ng|/visa|/landmarks|/landmark/Q243|/news|/currency|/budget?dest=gh|/compare?c=NG,GH,KE|/guides|/guides/cheapest-countries|/should-i-travel?dest=ke|/saved|/about|/map|/nope').split('|');
(async () => {
  const browser = await chromium.launch(process.env.HTTPS_PROXY ? { args: ['--proxy-server=' + process.env.HTTPS_PROXY] } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
  for (const r of routes) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)); });
    await page.goto((process.env.BASE || 'http://localhost:4173') + r, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(Number(process.env.WAIT || 4000));
    const h1 = await page.locator('h1').first().textContent().catch(() => '(no h1)');
    const name = r.replace(/[^a-z0-9]+/gi, '_') || 'home';
    if (process.env.SHOT) await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
    console.log(`${r} | h1="${(h1||'').trim().slice(0,60)}" | ${errs.length ? errs.slice(0,4).join(' || ') : 'no errors'}`);
    await page.close();
  }
  await browser.close();
})();
