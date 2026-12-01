const { chromium } = require('playwright');
const B = process.env.BASE || 'http://localhost:4173';
const ok = (name, cond, extra='') => console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`);
(async () => {
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { args: ['--proxy-server=' + process.env.HTTPS_PROXY] } : {});
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));

  // 1. Global search → country page
  await p.goto(B + '/'); await p.waitForTimeout(1500);
  await p.fill('input[aria-label="Search countries and landmarks"] >> nth=0', 'Ghan');
  await p.waitForTimeout(500);
  await p.locator('[role=option]', { hasText: 'Ghana' }).first().click();
  await p.waitForURL('**/country/gh'); ok('search navigates to Ghana', p.url().endsWith('/country/gh'));

  // 2. Favourite + saved page persistence
  await p.locator('button[aria-label="Add Ghana to favourites"]').first().click();
  await p.goto(B + '/saved'); await p.waitForTimeout(1500);
  ok('favourite persisted (LocalStorage)', await p.locator('h3', { hasText: 'Ghana' }).count() > 0);

  // 3. Currency: $10,000 USD → NGN
  await p.goto(B + '/currency'); await p.waitForTimeout(2500);
  const out = await p.locator('p.font-display.text-4xl').innerText();
  ok('currency converts $10,000 USD → NGN', /NGN|₦/.test(out) && /\d/.test(out), out);

  // 4. Budget calculator with Ghana
  await p.goto(B + '/budget?dest=gh'); await p.waitForTimeout(2500);
  const total = await p.locator('text=Estimated total').locator('..').innerText().catch(() => '');
  ok('budget produces an estimated total', /\d/.test(total), total.replace(/\n/g, ' '));
  ok('budget shows estimate disclaimer', await p.locator('text=These are estimates, not market prices.').count() > 0);

  // 5. Visa explorer: open Kenya detail
  await p.goto(B + '/visa'); await p.waitForTimeout(2000);
  await p.fill('input[aria-label="Find a destination"]', 'Kenya');
  await p.locator('button', { hasText: 'Kenya' }).first().click(); await p.waitForTimeout(800);
  const dlg = await p.locator('[role=dialog]').innerText();
  ok('visa detail dialog shows type & official sources', /Electronic travel authorisation|e-Visa|Visa-free|Embassy/.test(dlg) && /Official sources/.test(dlg));
  ok('visa dialog shows last verification date', /last verified by its maintainer/i.test(dlg), dlg.match(/maintainer: [^\n]+/)?.[0]);

  // 6. Change passport to UK → Visa score changes
  const before = await p.locator('[aria-label^="Score"]').first().getAttribute('aria-label');
  await p.keyboard.press('Escape'); await p.goto(B + '/visa'); await p.waitForTimeout(1000);
  await p.locator('button[aria-haspopup=listbox]').first().click();
  await p.fill('input[aria-label="Search countries"]', 'United Kingdom'); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
  const after = await p.locator('[aria-label^="Score"]').first().getAttribute('aria-label');
  ok('changing passport updates visa score', before !== after, `${before} → ${after}`);

  // 7. Should I travel there?
  await p.goto(B + '/should-i-travel?dest=ng'); await p.waitForTimeout(2500);
  const verdict = await p.locator('h2').first().innerText();
  ok('assessment verdict rendered', verdict.length > 5, verdict);
  ok('assessment lists regional differences', await p.locator('text=Regional security differences').count() > 0);

  // 8. Compare
  await p.goto(B + '/compare?c=NG,GH,KE'); await p.waitForTimeout(2000);
  ok('comparison table rows', (await p.locator('tbody tr').count()) >= 10);

  // 9. Guides
  await p.goto(B + '/guides/accessible-visa'); await p.waitForTimeout(2500);
  ok('accessible visa guide lists destinations', (await p.locator('ol li').count()) > 5, `${await p.locator('ol li').count()} entries`);

  // 10. Landmark filters
  await p.goto(B + '/landmarks?category=waterfalls'); await p.waitForTimeout(2000);
  ok('landmark category filter', /landmarks, most documented/.test(await p.locator('main').innerText()));

  // 11. Country weather tab (live Open-Meteo)
  await p.goto(B + '/country/ke/weather'); await p.waitForTimeout(4000);
  ok('live weather + climate chart', await p.locator('text=Best time to visit').count() > 0 && await p.locator('text=Current weather').count() > 0);

  // 12. Offline/failed live API → graceful fallback (block Frankfurter)
  await p.route('**/api.frankfurter.dev/**', r => r.abort());
  await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('et:cache:fx')).forEach(k => localStorage.removeItem(k)));
  await p.goto(B + '/currency'); await p.waitForTimeout(3000);
  ok('currency falls back to saved rates with notice', await p.locator('text=Live rates are temporarily unavailable').count() > 0);

  ok('no uncaught page errors', errors.length === 0, errors.join(' | '));
  await b.close();
})();
