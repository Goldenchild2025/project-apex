import assert from 'node:assert/strict';
import test from 'node:test';

test('signed-out visitors see leaderboard drops in rank order', { timeout: 45_000 }, async () => {
  const { APEX_BASE_URL, APEX_PLAYWRIGHT_URL, APEX_CHROMIUM_PATH } = process.env;
  assert.ok(APEX_BASE_URL, 'The Apex verifier must supply APEX_BASE_URL.');
  assert.ok(APEX_PLAYWRIGHT_URL, 'The Apex verifier must supply APEX_PLAYWRIGHT_URL.');

  const { chromium } = await import(APEX_PLAYWRIGHT_URL);
  const browser = await chromium.launch(
    APEX_CHROMIUM_PATH ? { executablePath: APEX_CHROMIUM_PATH } : {},
  );

  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const response = await page.goto(new URL('/leaderboard', APEX_BASE_URL).href, {
      waitUntil: 'domcontentloaded',
    });
    assert.equal(response?.status(), 200);
    assert.equal(new URL(page.url()).pathname, '/leaderboard');

    const expected = ['Apex Fixture First Drop', 'Apex Fixture Second Drop'];
    const main = page.getByRole('main');
    for (const name of expected) {
      await main.getByRole('heading', { level: 3, name, exact: true })
        .waitFor({ state: 'visible', timeout: 15_000 });
    }

    const headings = main.getByRole('heading', {
      level: 3,
      name: /^Apex Fixture (First|Second) Drop$/,
    });
    assert.deepEqual(await headings.allTextContents(), expected, 'Drops must appear in rank order');
    assert.equal(new URL(page.url()).pathname, '/leaderboard');
  } finally {
    await browser.close();
  }
});
