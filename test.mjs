// Smoke test: node test.mjs [baseUrl]. Needs the playwright package: a local install, or
// PLAYWRIGHT_MODULE=<path to playwright/index.mjs> (e.g. from keeper-review-frontend's node_modules).
// CHROME=<path to a Chromium> when Playwright's own browser isn't installed.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = (process.argv[2] || 'http://localhost:8719').replace(/\/$/, '');
const PASSWORD = 'LabPass-2026!';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let failed = 0;
const check = async (name, fn) => {
  try { await fn(); console.log('PASS', name); }
  catch (e) { failed++; console.log('FAIL', name, '-', e.message.split('\n')[0]); }
};
const logHas = async (text) => {
  await page.locator('lab-log').getByText(text).first().waitFor({ timeout: 3000 });
};
const signedIn = async (scenario) => {
  await page.waitForURL(/welcome\.html/);
  await page.getByText(scenario).first().waitFor();
};

await check('controls: light + shadow clicks', async () => {
  await page.goto(`${base}/controls.html`);
  await page.getByRole('button', { name: 'Preview pay run' }).click();
  await page.getByRole('button', { name: 'Approve pay run' }).click();
  await page.getByRole('button', { name: 'Submit timesheets' }).click();
  await page.getByRole('button', { name: 'Put pay run on hold' }).click();
  await page.getByRole('button', { name: 'Export CSV' }).click();
  for (const t of ['Preview opened', 'Approved', 'Timesheets submitted', 'On hold', 'CSV exported']) await page.getByText(t, { exact: true }).waitFor();
  await logHas('"Export CSV" (shadow depth 3');
});
await check('controls: menu + disabled', async () => {
  await page.getByRole('button', { name: 'Reports ▾' }).click();
  await page.getByRole('menuitem', { name: 'Tax forms' }).click();
  await logHas('chose menu item "Tax forms"');
  await page.getByRole('button', { name: 'Void pay run' }).click({ force: true, timeout: 1000 }).catch(() => {});
  if (await page.locator('lab-log').getByText('Void pay run').count()) throw new Error('disabled button clicked');
});
await check('controls: refresh rebuilds Download summary', async () => {
  const xp = await page.evaluate(() => {
    const before = document.getElementById('download').shadowRoot.querySelector('button');
    window.__old = before;
    return true;
  });
  await page.getByRole('button', { name: 'Refresh data' }).click();
  const replaced = await page.evaluate(() => !window.__old.isConnected);
  if (!replaced) throw new Error('old button still connected');
  await page.getByRole('button', { name: 'Download summary' }).click();
  await page.getByText('Downloaded with button render 2').waitFor();
});
await check('controls: shadow link navigates', async () => {
  await page.getByRole('link', { name: 'Forgot User ID?' }).click();
  await page.waitForURL(/forgot\.html/);
});
await check('controls: PR-style shadow-hop xpath resolves', async () => {
  await page.goto(`${base}/signin-sdf.html`);
  const n = await page.evaluate(() => {
    const host = document.evaluate('/html[1]/body[1]/div[1]/main[1]/div[1]/form[1]/sdf-input[1]', document, null, 9, null).singleNodeValue;
    return host && host.shadowRoot.children[2].children[1].querySelector('input') ? 1 : 0;
  });
  if (n !== 1) throw new Error('sdf-input//div[2]/div[2]/input[1] not found');
});
await check('sdf: Next disabled until typed, then two steps', async () => {
  await page.getByRole('button', { name: 'Next' }).click({ timeout: 1000 }).catch(() => {});
  await page.getByLabel('User ID').fill('qa.user@lab.test');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('sdf (ADP-style)');
});
await check('banno: two steps', async () => {
  await page.goto(`${base}/signin-banno.html`);
  await page.getByLabel('Username').fill('qa.user');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('jha (Banno-style)');
});
await check('nested: wrong then right password', async () => {
  await page.goto(`${base}/signin-nested.html`);
  await page.getByLabel('Email').fill('qa@lab.test');
  await page.getByLabel('Password').fill('nope');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await logHas('password rejected');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('nested shadow');
});
await check('remembered: read-only user', async () => {
  await page.goto(`${base}/signin-remembered.html`);
  if (!(await page.getByLabel('User ID').evaluate((i) => i.readOnly && i.value === 'qa.user@lab.test'))) throw new Error('not read-only');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('remembered read-only user');
});
await check('eye: eye logs WRONG CONTROL, sign in works', async () => {
  await page.goto(`${base}/signin-eye.html`);
  await page.getByRole('button', { name: 'Show password' }).click();
  await logHas('WRONG CONTROL');
  await page.getByLabel('Email').fill('qa@lab.test');
  await page.locator('lab-signin').locator('#p').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('eye toggle');
});
await check('plain', async () => {
  await page.goto(`${base}/signin-plain.html`);
  await page.getByLabel('Email').fill('qa@lab.test');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('plain (no web components)');
});
await check('iframe works for a person', async () => {
  await page.goto(`${base}/signin-iframe.html`);
  const f = page.frameLocator('#frame');
  await f.getByLabel('Email').fill('qa@lab.test');
  await f.getByLabel('Password').fill(PASSWORD);
  await f.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('iframe (expected to fail)');
});
await check('closed shadow is unreachable from page script', async () => {
  await page.goto(`${base}/signin-closed.html`);
  const open = await page.evaluate(() => document.querySelector('lab-closed').shadowRoot);
  if (open !== null) throw new Error('shadow root is open');
});
await check('totp: password then authenticator code', async () => {
  await page.goto(`${base}/signin-totp.html`);
  await page.getByLabel('User ID').fill('qa.user@lab.test');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Verification code').fill('000000');
  await page.getByRole('button', { name: 'Verify' }).click();
  await logHas('code rejected');
  const code = await page.evaluate(async () => (await import('./lab.js')).totp(Math.floor(Date.now() / 30000)));
  await page.getByLabel('Verification code').fill(code);
  await page.getByRole('button', { name: 'Verify' }).click();
  await signedIn('authenticator code (TOTP)');
});
await check('navigate: first key reloads, landed copy signs in', async () => {
  await page.goto(`${base}/signin-navigate.html`);
  await page.getByLabel('User ID').pressSequentially('qa', { delay: 60 });
  await page.waitForURL(/landed=1/);
  await logHas('PAGE MOVED: first key typed into User ID');
  await page.getByLabel('User ID').fill('qa.user@lab.test');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await signedIn('navigates mid-fill');
});
await check('navigate: submit-delay mode', async () => {
  await page.goto(`${base}/signin-navigate.html?on=submit-delay`);
  await page.getByLabel('User ID').fill('qa');
  await page.getByLabel('Password').fill('x');
  await page.waitForURL(/landed=1/);
});
await check('plain two-step: hidden and removed first step', async () => {
  for (const q of ['', '?step=remove']) {
    await page.goto(`${base}/signin-plain-2step.html${q}`);
    await page.getByLabel('User ID').fill('qa.user@lab.test');
    await page.getByRole('button', { name: 'Next' }).click();
    const stillThere = await page.locator('#u').count();
    if (stillThere !== (q ? 0 : 1)) throw new Error(`first step ${q ? 'not removed' : 'not kept hidden'}`);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await signedIn('plain two-step');
  }
});
await check('text Next: span, div and new-page modes keep the username and sign in', async () => {
  for (const q of ['', '?next=div', '?next=button', '?next=role', '?look=wrapper', '?step=page']) {
    await page.goto(`${base}/signin-textnext.html${q}`);
    if (await page.locator('#p').isVisible()) throw new Error(`${q}: password shown too early`);
    await page.getByLabel('Username').fill('qa.user@lab.test');
    await page.getByText('Next', { exact: true }).click();
    await page.getByLabel('Password').waitFor();
    if ((await page.getByLabel('Username').inputValue()) !== 'qa.user@lab.test') throw new Error(`${q}: username lost`);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await signedIn('text Next');
  }
});
await check('text Next: an emptied username is refused at the password step', async () => {
  await page.goto(`${base}/signin-textnext.html`);
  await page.getByLabel('Username').fill('qa');
  await page.getByText('Next', { exact: true }).click();
  await page.getByLabel('Username').fill('');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await logHas('username EMPTY');
});
await check('text Next: lookalikes log WRONG CONTROL, the button signs in', async () => {
  for (const look of ['heading', 'label']) {
    await page.goto(`${base}/signin-textnext.html?look=${look}`);
    await page.locator('#lookalike > *').click();
    await logHas(`WRONG CONTROL: clicked the "Sign in" ${look}`);
    await page.locator('#u').fill('qa');
    await page.locator('#p').fill(PASSWORD);
    await page.locator('button[type=submit]').click();
    await signedIn(`look=${look}`);
  }
});
await check('text Next: outside the form, and a page that refuses the password', async () => {
  await page.goto(`${base}/signin-textnext.html?look=outside`);
  if (await page.locator('form #next').count()) throw new Error('Next is inside the form');
  await page.goto(`${base}/signin-textnext.html?pass=reject`);
  await page.locator('#u').fill('qa');
  await page.getByText('Next', { exact: true }).click();
  await page.locator('#p').fill(PASSWORD);
  await page.locator('button[type=submit]').click();
  await logHas('password refused by this page');
});
await check('no page errors', async () => { if (errors.length) throw new Error(errors.join(' | ')); });
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
