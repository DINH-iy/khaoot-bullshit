import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('a tester points at a button and reports it; the owner finds it with its file in the admin menu', async ({ browser, page, baseURL }) => {
  // Both browser projects share one database: each sends its own report.
  const title = `Join button feels slow (${test.info().project.name})`;
  if (test.info().project.name === 'android-chrome') await page.setViewportSize({ width: 320, height: 670 });
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Arcade/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Feedback' }).click();
  // “Send feedback” while writing, “Feedback” once sent (boards FbPanel, FbSent).
  const panel = page.getByRole('dialog', { name: /feedback/i });
  await expect(panel).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.feedback-panel').analyze()).violations).toEqual([]);
  await panel.getByRole('radio', { name: 'Broken' }).check();
  // Send stays off until the title says something.
  await expect(panel.getByRole('button', { name: /^Send/ })).toBeDisabled();
  await panel.getByLabel('What went wrong?').fill(title);
  await panel.getByLabel('Details').fill('Took a while after tapping.');

  // Pointing picks the element instead of pressing it: the Arcade link is not followed. (Join stays disabled
  // until a real room code is typed, so the link is the join screen's control to point at.)
  await panel.getByRole('button', { name: 'Point at something on the screen' }).click();
  await expect(page.getByRole('status').filter({ hasText: /what it’s about/ })).toBeVisible();
  const before = page.url();
  await page.getByRole('link', { name: 'Arcade', exact: true }).filter({ visible: true }).click();
  await expect(panel).toBeVisible();
  expect(page.url()).toBe(before);
  // The pointed thing in words (board FbPanel's About row); its file and line go with the report.
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(panel.locator('.fbk-about')).toContainText('Arcade link · join screen');
  const remove = panel.getByRole('button', { name: 'Remove pointed thing 1' });
  expect((await remove.boundingBox())!.width).toBeLessThan(120);
  await panel.getByLabel('Add a screenshot or video').setInputFiles({
    name: 'join-issue.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'),
  });
  await expect(panel.getByText('join-issue.png')).toBeVisible();
  await panel.getByLabel(/Your name/).fill('Tester Tess');
  await panel.getByRole('button', { name: /^Send/ }).click();
  await expect(panel.getByRole('status')).toContainText('Thanks! It’s in the inbox.');
  const receipt = panel.getByRole('status').locator('code');
  await expect(receipt).toHaveText(/^[a-f0-9-]{36}$/i);
  const reportId = (await receipt.innerText()).trim();
  await panel.getByRole('button', { name: 'Send another' }).click();
  const clipTitle = `Another report (${test.info().project.name})`;
  await panel.getByLabel('What went wrong?').fill(clipTitle);
  const video = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const context = canvas.getContext('2d')!;
    const stream = canvas.captureStream(20);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const pieces: Blob[] = [];
    recorder.ondataavailable = event => pieces.push(event.data);
    const stopped = new Promise<void>(resolve => recorder.addEventListener('stop', () => resolve(), { once: true }));
    recorder.start();
    const frames = window.setInterval(() => {
      context.fillStyle = context.fillStyle === '#ff0000' ? '#000000' : '#ff0000';
      context.fillRect(0, 0, 32, 32);
    }, 50);
    await new Promise(resolve => setTimeout(resolve, 400));
    recorder.stop();
    window.clearInterval(frames);
    await stopped;
    for (const track of stream.getTracks()) track.stop();
    return [...new Uint8Array(await new Blob(pieces).arrayBuffer())];
  });
  await panel.getByLabel('Add a screenshot or video').setInputFiles({ name: 'issue.webm', mimeType: 'video/webm', buffer: Buffer.from(video) });
  await panel.getByRole('button', { name: 'Send' }).click();
  await expect(receipt).toHaveText(/^[a-f0-9-]{36}$/i);
  await expect(receipt).not.toHaveText(reportId);

  // Players and strangers cannot read reports.
  await page.goto('/?admin');
  await expect(page).toHaveURL('/');
  await expect(page.locator('.admin-page')).toHaveCount(0);

  const ownerContext = await browser.newContext(); const owner = await ownerContext.newPage();
  try {
    const claim = await owner.request.post(`${baseURL}/api/host/claim`, {
      headers: { origin: baseURL!, 'x-party-request': '1' },
      data: { token: ownerToken },
    });
    expect(claim.ok()).toBe(true);
    await owner.goto(`${baseURL}/?admin`);
    await owner.getByRole('searchbox', { name: 'Search reports' }).fill(reportId.toUpperCase());
    const list = owner.getByRole('region', { name: 'Reports' });
    await expect(list.getByRole('listitem')).toHaveCount(1);
    // A laptop shows the first report beside the list (board Adm_feedback); a phone opens it from the list.
    await list.getByRole('button', { name: new RegExp(title.replace(/[()]/g, '\\$&')) }).click();
    const detail = owner.getByRole('region', { name: title });
    await expect(detail.getByRole('heading', { name: title })).toBeVisible();
    await expect(detail.locator('.fb-id code')).toHaveText(reportId);
    await expect(detail).toContainText('Tester Tess');
    await expect(detail).toContainText('join screen');
    await expect(detail).toContainText(/JoinScreen in apps\/web\/src\/room\/join-screen\.tsx:\d+/);
    // The phone sent its last two minutes with the report: the button opens them in Device logs.
    await expect(detail.getByRole('button', { name: 'Open the 2 min before' })).toBeVisible();
    await owner.waitForFunction(() => document.getAnimations().every(animation => animation.playState !== 'running'));
    expect((await new AxeBuilder({ page: owner }).include('.admin-shell').analyze()).violations).toEqual([]);
    await detail.getByRole('button', { name: /View attachment/ }).click();
    const preview = detail.getByRole('img', { name: 'Picture' });
    await expect.poll(() => preview.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(1);
    await ownerContext.grantPermissions(['clipboard-read', 'clipboard-write']);
    await detail.getByRole('button', { name: 'Copy as text' }).click();
    await expect(detail.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await owner.evaluate(() => navigator.clipboard.readText())).toContain(`Report ID: ${reportId}`);
    await detail.getByRole('group', { name: `Status of ${title}` }).getByRole('button', { name: 'Done', exact: true }).click();
    // Done leaves the Open list; Done shows it again, with its status.
    await expect(list.getByRole('listitem')).toHaveCount(0);
    await owner.reload();
    await owner.getByRole('group', { name: 'Which reports' }).getByRole('button', { name: 'Done', exact: true }).click();
    await owner.getByRole('searchbox', { name: 'Search reports' }).fill(reportId);
    await list.getByRole('button', { name: new RegExp(title.replace(/[()]/g, '\\$&')) }).click();
    await expect(owner.getByRole('group', { name: `Status of ${title}` }).getByRole('button', { name: 'Done', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await owner.getByRole('button', { name: 'Open the 2 min before' }).click();
    await expect(owner).toHaveURL(new RegExp(`admin=logs&log=${reportId}`));
    // That one log, opened: a report with feedback is a warning line.
    await expect(owner.locator('.sy-log[aria-expanded=true]')).toContainText('WARN');
    await owner.goto(`${baseURL}/?admin`);
    await owner.getByRole('searchbox', { name: 'Search reports' }).fill(clipTitle);
    await list.getByRole('button', { name: new RegExp(clipTitle.replace(/[()]/g, '\\$&')) }).click();
    await owner.getByRole('button', { name: /View attachment/ }).click();
    await expect.poll(() => owner.locator('video[aria-label="Video"]').evaluate(video => (video as HTMLVideoElement).videoWidth)).toBe(32);
  } finally { await ownerContext.close(); }
});
