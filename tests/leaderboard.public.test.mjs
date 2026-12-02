import test from 'node:test';
import assert from 'node:assert/strict';

await test('leaderboard public page loads correctly', async () => {
  const { chromium } = await import(process.env.APEX_PLAYWRIGHT_URL);
  
  const browser = await chromium.launch({
    executablePath: process.env.APEX_CHROMIUM_PATH,
  });
  
  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    const response = await page.goto(new URL('/leaderboard', process.env.APEX_BASE_URL).href, {
      waitUntil: 'domcontentloaded',
    });
    
    assert.equal(response?.status(), 200);
    assert.equal(new URL(page.url()).pathname, '/leaderboard');
    
    await page.getByRole('heading', { name: 'TOP 50 MEDIA DROPS', exact: true }).waitFor({ state: 'visible' });
    await page.getByText('No media drops found on the leaderboard yet.', { exact: true }).waitFor({ state: 'visible' });
    
    assert.equal(new URL(page.url()).pathname, '/leaderboard');
  } finally {
    await browser.close();
  }
});
