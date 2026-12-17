/* Browser end-to-end workflow + screenshot capture.
 *
 * Prerequisites: MongoDB running, `npm run seed`, API on :5000 and client on :5173 (see README).
 * Run: BASE_URL=http://localhost:5173 node e2e/workflow.cjs
 * Requires Playwright with a Chromium browser:  npm i -D playwright && npx playwright install chromium
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
const steps = [];
fs.mkdirSync(OUT, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}
async function step(name, fn) {
  await fn();
  steps.push(name);
  console.log(`  ✔ ${name}`);
}
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, `${name}.png`), ...opts });

async function login(page, email, password = 'Demo@12345') {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/dashboard');
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page.on('pageerror', (e) => consoleErrors.push(String(e)));

  await step('unauthenticated visit redirects to login', async () => {
    await page.goto(`${BASE}/dashboard`);
    await page.waitForURL('**/login');
    await shot(page, '01-login');
  });

  await step('clean dashboard screenshot (seed data only)', async () => {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    const p = await c.newPage();
    await login(p, 'admin@cloudops.demo');
    await p.getByRole('img', { name: /last 14 days/ }).waitFor();
    await p.waitForTimeout(500);
    await shot(p, '03-dashboard', { fullPage: true });
    await c.close();
  });

  await step('invalid login shows an error', async () => {
    await page.getByLabel('Email').fill('admin@cloudops.demo');
    await page.getByLabel('Password').fill('WrongPassword1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('alert').getByText('Invalid email or password').waitFor();
  });

  await step('registration validates, then creates an engineer account', async () => {
    await page.getByRole('link', { name: 'Create an account' }).click();
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.getByText('Name must be at least 2 characters').waitFor();
    await page.getByText('Email is required').waitFor();
    await shot(page, '02-register-validation');
    const email = `e2e_${Date.now()}@cloudops.demo`;
    await page.getByLabel('Full name').fill('E2E Engineer');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Passw0rdE2E');
    await page.getByLabel('Confirm password').fill('Passw0rdE2E');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('**/dashboard');
    await page.getByText('E2E Engineer').first().waitFor();
    await page.getByText('Engineer', { exact: true }).first().waitFor();
  });

  const before = Number(await page.getByTestId('stat-Total incidents').innerText());
  await step('dashboard renders live statistics and charts', async () => {
    assert(before >= 1, 'dashboard shows seeded incidents');
    await page.getByRole('img', { name: /Severity distribution/ }).waitFor();
    await page.getByRole('img', { name: /last 14 days/ }).waitFor();
    await page.waitForTimeout(900); // chart animation
  });

  let incidentUrl;
  await step('create-incident form validates and then creates an incident', async () => {
    await page.getByRole('link', { name: 'Report incident' }).first().click();
    await page.getByRole('button', { name: 'Report incident' }).click();
    await page.getByText('Title must be at least 5 characters').waitFor();
    await shot(page, '06-create-incident-validation');
    await page.getByLabel('Title').fill('E2E: payment webhooks failing with 500');
    await page.getByLabel('Description').fill('Webhook deliveries to the payment provider fail with HTTP 500 since the 14:00 deploy.');
    await page.getByLabel('Affected service').fill('payments-webhooks');
    await page.getByLabel('Environment').selectOption('Production');
    await page.getByLabel('Severity').selectOption('Critical');
    await page.getByRole('button', { name: 'Report incident' }).click();
    await page.waitForURL(/\/incidents\/[0-9a-f]{24}$/);
    incidentUrl = page.url();
    await page.getByRole('heading', { name: /payment webhooks failing/ }).waitFor();
    await page.getByText('Unassigned').first().waitFor();
  });

  await step('engineer assigns the incident to themselves', async () => {
    await page.getByLabel('Engineer').selectOption({ label: 'E2E Engineer' });
    await page.getByRole('button', { name: 'Assign', exact: true }).click();
    await page.getByText('Assignment updated').waitFor();
    await page.getByText('Engineer assigned').waitFor();
  });

  await step('status moves Open → In Progress', async () => {
    await page.getByRole('button', { name: 'Start work' }).click();
    await page.getByText('Status changed to In Progress').waitFor();
    await page.getByText('Status changed', { exact: true }).waitFor();
  });

  await step('resolving requires notes, then resolves', async () => {
    await page.getByRole('button', { name: 'Resolve', exact: true }).click();
    await page.getByRole('button', { name: 'Resolve incident' }).click();
    await page.getByText('Resolution notes must be at least 10 characters').waitFor();
    await shot(page, '07-resolve-dialog');
    await page.getByLabel('Resolution notes').fill('Rolled back the 14:00 deploy and added a regression test for the webhook signer.');
    await page.getByRole('button', { name: 'Resolve incident' }).click();
    await page.getByText('Incident resolved', { exact: true }).first().waitFor();
    await page.getByRole('heading', { name: 'Resolution' }).waitFor();
    await page.getByRole('button', { name: 'Reopen' }).waitFor();
  });

  await step('activity timeline shows the full history in order', async () => {
    const items = await page.getByRole('list', { name: 'Activity timeline' }).locator('> li').allInnerTexts();
    const heads = items.map((t) => t.split('\n')[0]);
    assert(JSON.stringify(heads) === JSON.stringify(['Incident created', 'Engineer assigned', 'Status changed', 'Incident resolved']), `timeline order was ${heads}`);
    await shot(page, '05-incident-details', { fullPage: true });
  });

  await step('edit incident changes severity and records history', async () => {
    await page.getByRole('link', { name: 'Edit' }).click();
    await page.getByLabel('Severity').selectOption('High');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.getByText('Severity changed').waitFor();
  });

  await step('dashboard statistics reflect the new resolved incident', async () => {
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await page.waitForURL('**/dashboard');
    await page.getByText('Recently resolved').waitFor();
    const after = Number(await page.getByTestId('stat-Total incidents').innerText());
    assert(after === before + 1, `total incidents ${before} → ${after}`);
    await page.getByText('E2E: payment webhooks failing with 500').first().waitFor();
  });

  await step('My incidents lists the assigned incident', async () => {
    await page.getByRole('link', { name: 'My incidents' }).click();
    await page.getByRole('link', { name: 'E2E: payment webhooks failing with 500' }).first().waitFor();
    await shot(page, '08-my-incidents');
  });

  await step('non-admin cannot delete (no delete control)', async () => {
    await page.goto(incidentUrl);
    await page.getByRole('heading', { name: /payment webhooks/ }).waitFor();
    assert((await page.getByRole('button', { name: 'Delete' }).count()) === 0, 'engineer sees no Delete button');
  });

  await step('profile page updates the display name', async () => {
    await page.getByRole('link', { name: 'Account' }).first().click();
    await page.getByLabel('Full name').fill('E2E Engineer Renamed');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await page.getByText('Profile updated').waitFor();
    await shot(page, '09-profile');
  });

  await step('logout returns to login and protects routes', async () => {
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
    await page.goto(`${BASE}/incidents`);
    await page.waitForURL('**/login');
  });

  await step('admin: filtering, search, sorting and pagination', async () => {
    await login(page, 'admin@cloudops.demo');
    await page.waitForTimeout(900);
    await page.getByRole('link', { name: 'All incidents' }).click();
    await page.waitForURL('**/incidents');
    await page.getByRole('table').first().waitFor();
    await page.getByText(/Showing 1–10 of \d+/).waitFor();
    await page.getByLabel('Severity').selectOption('Critical');
    await page.getByLabel('Sort by').selectOption('priority');
    await page.waitForFunction(() => location.search.includes('severity=Critical'));
    await page.waitForFunction(() => {
      const cells = [...document.querySelectorAll('tbody tr td:nth-child(3)')];
      return cells.length > 0 && cells.every((c) => c.textContent.trim() === 'Critical');
    });
    await shot(page, '04-incidents-list');
    await page.getByRole('button', { name: 'Reset filters' }).first().click();
    await page.getByLabel('Search').fill('INC-0007');
    await page.getByText('Showing 1–1 of 1').waitFor();
    await page.getByLabel('Search').fill('zzzz-no-such-incident');
    await page.getByText('No incidents match your filters').waitFor();
    await page.getByRole('button', { name: 'Reset filters' }).last().click();
    await page.getByLabel('Search').fill('');
    await page.getByRole('button', { name: 'Next page' }).click();
    await page.getByText(/Page 2 of/).waitFor();
  });

  await step('admin deletes the E2E incident after confirming', async () => {
    await page.getByLabel('Search').fill('E2E: payment');
    await page.getByRole('link', { name: /E2E: payment webhooks/ }).first().click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('dialog').getByText(/cannot be undone/).waitFor();
    await page.getByRole('button', { name: 'Cancel' }).click(); // cancel keeps it
    await page.getByRole('heading', { name: /payment webhooks/ }).waitFor();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete incident' }).click();
    await page.waitForFunction(() => location.pathname === '/incidents');
    await page.getByText(/deleted/).first().waitFor();
  });

  await step('unknown route shows the 404 page', async () => {
    await page.goto(`${BASE}/definitely-not-a-page`);
    await page.getByRole('heading', { name: 'Page not found' }).waitFor();
    await shot(page, '10-not-found');
  });

  await step('mobile layout: navigation drawer and stacked cards', async () => {
    const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mp = await m.newPage();
    await login(mp, 'ravi@cloudops.demo');
    await mp.getByRole('button', { name: 'Open menu' }).click();
    await mp.getByRole('navigation', { name: 'Main' }).waitFor();
    await shot(mp, '11-mobile-menu');
    await mp.getByRole('link', { name: 'All incidents' }).click();
    await mp.getByRole('list').filter({ has: mp.getByRole('link', { name: /.+/ }) }).first().waitFor();
    await shot(mp, '12-mobile-incidents');
    await m.close();
  });

  assert(consoleErrors.filter((e) => !/401|Failed to load resource/.test(e)).length === 0, `browser console errors: ${consoleErrors.join(' | ')}`);
  await browser.close();
  console.log(`\nE2E PASSED: ${steps.length} steps`);
})().catch((e) => {
  console.error('\nE2E FAILED:', e.message);
  process.exit(1);
});
