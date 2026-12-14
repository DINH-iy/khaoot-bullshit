import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { chooseOption, closeHostFold, openHostFold, removeForkedStyles, yourGames } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];

// The host's music controls: inline behind *Change* on the lobby's music check, and in the Music tab during the game (no dialog).
const lobbyMusic = (page: Page) => page.getByRole('listitem').filter({ hasText: /^Music (plays|is off)/ }).getByRole('button', { name: 'Change' });
async function openHostMusic(page: Page) {
  if (await lobbyMusic(page).isVisible()) {
    if (await lobbyMusic(page).getAttribute('aria-expanded') !== 'true') await lobbyMusic(page).click();
  } else await page.getByRole('tab', { name: 'Music', exact: true }).click();
  const panel = page.locator('.host-music-panel');
  await expect(panel).toBeVisible();
  return panel;
}
async function closeHostMusic(page: Page) {
  // Only in the lobby (in a game the Music tab stays as it is); isVisible does not wait for it.
  if (await lobbyMusic(page).isVisible() && await lobbyMusic(page).getAttribute('aria-expanded') === 'true') await lobbyMusic(page).click();
}
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
// A real 1 × 1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

test('scene translations, background motion and a YouTube clip work from editor to room', async ({ browser, page, context, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'This test sets up the game in the desktop editor.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.route('https://www.youtube-nocookie.com/embed/**', route => route.fulfill({ body: `<html lang="en"><title>Clip test</title><script>
    window.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.event === 'listening') {
        event.source.postMessage(JSON.stringify({event: 'initialDelivery', info: {playerState: 1}}), event.origin);
      }
      if (message.event === 'command') document.documentElement.dataset.playback = message.func;
    });
  </script></html>`, contentType: 'text/html' }));
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  expect((await page.request.post(`${baseURL}/api/host/games`, { headers, data: { gameId, title: 'Translated clip', startFrom: 'timed-quiz' } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const chrome = page.locator('.editor-header');
  const sidebar = page.locator('.scene-props');
  const headerColor = await chrome.evaluate(el => getComputedStyle(el).backgroundColor);
  const sidebarColor = await sidebar.evaluate(el => getComputedStyle(el).backgroundColor);
  await page.locator('.scene-props').getByRole('tab', { name: 'Notes' }).click();
  // Translations: the Languages dialog, a language added from its list, every text of the game next to its field.
  await page.locator('.scene-props').getByRole('button', { name: 'Add a language' }).click();
  const languages = page.getByRole('dialog', { name: 'Languages' });
  await languages.getByRole('dialog', { name: 'Add a language' }).getByRole('button', { name: 'Nederlands' }).click();
  await languages.locator('.tr-row').filter({ hasText: 'Which planet has the most known moons?' }).getByRole('textbox').fill('Welke planeet heeft de meeste bekende manen?');
  await languages.locator('.tr-row').filter({ has: page.getByText('Saturn', { exact: true }) }).getByRole('textbox').fill('Saturnus');
  await languages.getByRole('button', { name: 'Close' }).first().click();
  await page.locator('.scene-props').getByRole('tab', { name: 'Media', exact: true }).click();
  const field = page.getByRole('group', { name: 'Picture, video or song' });
  await field.getByRole('button', { name: /^Add (media|a picture)/ }).click();
  await page.getByRole('dialog', { name: 'Media library' }).getByRole('button', { name: 'Add YouTube video' }).click();
  const clip = page.getByRole('dialog', { name: 'Add YouTube video' });
  await clip.getByLabel('YouTube video link').fill('https://youtu.be/M7lc1UVf-VE');
  await clip.getByLabel('Start time (seconds)').fill('5');
  await clip.getByLabel('End time (seconds)').fill('3');
  await clip.getByRole('button', { name: 'Use this clip' }).click();
  await expect(clip.getByRole('alert')).toContainText('The end must be after the start.');
  await clip.getByLabel('End time (seconds)').fill('15');
  await clip.getByRole('button', { name: 'Use this clip' }).click();
  await expect(field.getByRole('link', { name: 'Open on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=M7lc1UVf-VE&t=5');
  await page.getByRole('tab', { name: 'Look & feel' }).click();
  await page.getByLabel('Change the look of').click();
  await page.getByRole('option', { name: 'The whole game' }).click();
  await page.getByRole('button', { name: 'ASCII Terminal' }).click();
  await page.getByRole('group', { name: 'Show this moment' }).getByRole('button', { name: 'Question', exact: true }).click();
  await page.getByRole('tab', { name: 'Shapes & background', exact: true }).click();
  await page.getByRole('button', { name: 'Starlight' }).click();
  await expect(page.getByRole('status').filter({ hasText: /made a new style: My ASCII Terminal/ })).toBeVisible();
  await removeForkedStyles(page, test.info().project.use.baseURL!, 'ASCII Terminal');
  await expect(page.locator('.room-preview.motion-starlight')).toHaveCount(1); // one device at a time in the preview
  await page.getByRole('tab', { name: 'Texts', exact: true }).click();
  await chooseOption(page.getByLabel('Text language'), 'nl');
  await page.getByRole('searchbox', { name: 'Find a text' }).fill('Join');
  await page.getByLabel('Join', { exact: true }).fill('Speel deze quiz');
  await page.getByRole('button', { name: 'Joining', exact: true }).click();
  await page.getByRole('group', { name: 'Device shown' }).getByRole('button', { name: 'Phone', exact: true }).click(); // one device at a time
  await expect(page.locator('.room-preview').getByRole('button', { name: 'Speel deze quiz' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  await expect(chrome).toHaveCSS('background-color', headerColor);
  await expect(sidebar).toHaveCSS('background-color', sidebarColor);
  await expect(page.locator('.scene-canvas .tv-screen')).toHaveCSS('color', 'rgb(219, 255, 230)');
  const devices = page.getByRole('group', { name: 'Preview device' });
  await devices.getByRole('button', { name: 'Phone', exact: true }).click();
  const themedPreview = page.getByRole('region', { name: 'Preview' }).locator('.phone-screen');
  await expect(themedPreview).toHaveCSS('color', 'rgb(219, 255, 230)');
  await expect(themedPreview.locator('.q-head-time')).toContainText('0:20');
  const game = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${baseURL}/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: game.revision } })).ok()).toBe(true);
  const sessionId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  const response = await page.goto(`${baseURL}/?room=${sessionId}`);
  expect(response?.headers()['content-security-policy']).toContain('https://www.youtube-nocookie.com');
  const code = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'nl-NL' });
  const phone = await phoneContext.newPage();
  try {
    await phone.goto(`${baseURL}/?code=${code}`);
    const background = phone.locator('.room-join.motion-starlight');
    await expect(background).toBeVisible();
    expect(await background.evaluate(el => getComputedStyle(el, '::before').animationName)).toBe('none');
    await phone.getByLabel('Je naam').fill('Clip fan');
    await phone.getByRole('button', { name: 'Speel deze quiz', exact: true }).click();
    await expect(page.getByText('Clip fan · connected', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Start the game' }).click();
    const player = (screen: typeof page) => screen.locator('.stage-media.youtube iframe');
    await expect(player(page)).toHaveAttribute('src', /\/M7lc1UVf-VE\?autoplay=1&playsinline=1&start=5&end=15&enablejsapi=1&origin=/);
    expect(await player(page).contentFrame().locator('html').evaluate(el => el.ownerDocument.title)).toBe('Clip test');
    // The host's screen preview is scaled to fit; the clip's own height counts.
    expect(await player(page).evaluate(frame => (frame as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(200);
    await expect(player(phone)).toHaveCount(0);
    await expect(phone.getByText('Welke planeet heeft de meeste bekende manen?', { exact: true })).toBeVisible();
    await expect(phone.getByRole('radio', { name: 'Jupiter', exact: true })).toBeVisible();
    await phone.getByRole('radio', { name: 'Saturnus', exact: true }).check();
    await phone.getByRole('button', { name: 'Antwoord opslaan', exact: true }).click();
    await expect(page.locator('.hr-answered')).toContainText('1 of 1 answered');
    await openHostFold(page, 'Shared screen & invite');
    await page.getByRole('button', { name: 'Create display link' }).click();
    const href = await page.getByRole('link', { name: 'Open shared display' }).getAttribute('href');
    await closeHostFold(page);
    const display = await context.newPage();
    await display.goto(href!);
    await expect(player(display)).toBeVisible();
    await expect(player(page)).toHaveCount(0);
    const embedded = player(display).contentFrame().locator('html');
    await expect(embedded).toBeAttached();
    await page.locator('.hr-bar').getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(embedded).toHaveAttribute('data-playback', 'pauseVideo');
    await page.locator('.hr-bar').getByRole('button', { name: 'Resume', exact: true }).click();
    await expect(embedded).toHaveAttribute('data-playback', 'playVideo');
  } finally { await phoneContext.close(); }
});

test('an author puts a picture in a quiz question, and the room shows it with the question', async ({ browser, page, baseURL }, testInfo) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first; the phone view is checked below.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const mine = (await yourGames(page));
  const name = `Picture quiz ${randomUUID().slice(0, 4)}`;
  await mine.getByRole('button', { name: 'New game', exact: true }).click();
  await mine.getByLabel('Name of your new game').fill(name);
  await mine.getByRole('radiogroup', { name: 'Start from' }).getByRole('radio', { name: 'A copy of Timed quiz', exact: true }).click();
  await mine.getByRole('button', { name: 'Create and open' }).click();
  await page.waitForURL(/[?&]edit=/);
  const gameId = new URL(page.url()).searchParams.get('edit')!;

  // The Scene editor, first scene: upload a picture in the media library and use it.
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const field = page.getByRole('group', { name: 'Picture, video or song' });
  const canvas = page.locator('.scene-canvas');
  await canvas.getByRole('button', { name: /^Add (media|an image, GIF or video)$/ }).click();
  const library = page.getByRole('dialog', { name: 'Media library' });
  await expect(library.getByRole('tab', { name: 'All', exact: true })).toBeVisible();
  const uploadAction = await library.getByRole('button', { name: 'Upload a file' }).boundingBox();
  const youtubeAction = await library.getByRole('button', { name: 'Add YouTube video' }).boundingBox();
  expect(Math.abs(uploadAction!.y - youtubeAction!.y)).toBeLessThan(3);
  await library.locator('input[type=file]').setInputFiles({ name: 'Eiffel tower.png', mimeType: 'image/png', buffer: PNG });
  await expect(library).toHaveCount(0);
  await expect(field.getByRole('img', { name: 'Eiffel tower.png' })).toBeVisible();
  await expect(canvas.locator('.stage-media.image img')).toBeVisible();
  await field.getByRole('button', { name: 'Remove from this scene' }).click();
  const confirmation = page.getByRole('alertdialog', { name: 'Remove this media from the scene?' });
  await confirmation.getByRole('button', { name: 'Keep', exact: true }).click();
  await expect(canvas.locator('.stage-media.image img')).toBeVisible();
  await field.getByRole('button', { name: 'Remove from this scene' }).click();
  await confirmation.getByRole('button', { name: 'Remove from this scene' }).click();
  await expect(canvas.locator('.stage-media.image img')).toHaveCount(0);
  await canvas.getByRole('button', { name: /^Add (media|an image, GIF or video)$/ }).click();
  // A file is a tile; the chosen one's details and actions are in the pane next to the tiles.
  await library.getByRole('listitem').filter({ hasText: 'Eiffel tower.png' }).getByRole('button').click();
  await library.getByRole('button', { name: 'Use this', exact: true }).click();
  await expect(canvas.locator('.stage-media.image img')).toBeVisible();
  // A picture's settings are in its own panel, as for a text (owner, 13 Dec 2026); the media field leads there.
  await field.getByRole('button', { name: 'Picture settings' }).click();
  const settings = page.locator('.scene-props .item-panel');
  await expect(settings.getByRole('heading', { name: 'Picture' })).toBeVisible();
  await expect(field).toHaveCount(0);
  await page.setViewportSize({ width: 1180, height: 900 });
  const position = () => canvas.locator('.scene-composition-body').evaluate(node => {
    const copy = node.querySelector('.composition-copy')!.getBoundingClientRect();
    const media = node.querySelector('.composition-media')!.getBoundingClientRect();
    return { copyLeft: copy.left, copyRight: copy.right, mediaLeft: media.left, mediaRight: media.right };
  });
  await settings.getByRole('button', { name: 'Right of the text' }).click();
  await expect.poll(async () => { const result = await position(); return result.mediaLeft - result.copyRight; }).toBeGreaterThan(0);
  await settings.getByRole('button', { name: 'Left of the text' }).click();
  await expect.poll(async () => { const result = await position(); return result.copyLeft - result.mediaRight; }).toBeGreaterThan(0);
  const sizes = [];
  for (const size of ['compact', 'standard', 'wide']) {
    await chooseOption(settings.getByLabel('Media size'), size);
    sizes.push((await canvas.locator(`.media-${size} .composition-media`).boundingBox())!.width);
  }
  expect(sizes[0]).toBeLessThan(sizes[1]!);
  expect(sizes[1]).toBeLessThan(sizes[2]!);
  await page.setViewportSize({ width: 1440, height: 900 });
  await settings.getByRole('button', { name: 'Above the text' }).click();
  await chooseOption(settings.getByLabel('Media size'), 'wide');
  await expect(canvas.locator('.media-above.media-wide .composition-media')).toBeVisible();
  expect((await canvas.locator('.stage-media.image img').boundingBox())!.width).toBeGreaterThan(100);
  const devices = page.getByRole('group', { name: 'Preview device' });
  await devices.getByRole('button', { name: 'Phone', exact: true }).click();
  await expect(page.locator('.scene-stage .phone-screen .media-above.media-wide .stage-media img')).toBeVisible();
  await devices.getByRole('button', { name: 'Shared screen', exact: true }).click();
  await settings.getByRole('button', { name: /^Back to / }).click();
  await expect(field).toContainText('Shows on the shared screen and the phones.');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  // The library lists it; a file a game uses cannot be removed.
  await canvas.getByRole('button', { name: 'Media settings' }).click();
  const crop = page.getByRole('dialog', { name: 'Crop picture' });
  await chooseOption(crop.getByLabel('Crop shape'), 'landscape');
  await expect(crop.locator('.stage-media.cropped')).toBeVisible();
  await crop.getByRole('button', { name: 'Use this', exact: true }).click();
  await expect(canvas.locator('.stage-media.cropped')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  const object = canvas.locator('.canvas-image-frame');
  await object.click();
  const move = object.getByRole('button', { name: 'Move picture' });
  const resize = object.getByRole('button', { name: 'Resize picture' });
  const rotate = object.getByRole('button', { name: 'Rotate picture' });
  const drag = async (handle: typeof move, to: (x: number, y: number) => [number, number]) => {
    await expect(handle).toBeVisible();
    const bounds = (await handle.boundingBox())!;
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(...to(x, y), { steps: 8 });
    await page.mouse.up();
  };
  const copy = (await canvas.locator('.composition-copy').boundingBox())!;
  const frame = (await object.boundingBox())!;
  await drag(move, (x, y) => [x, y + copy.y + copy.height - frame.y + frame.height]);
  await expect(settings.getByRole('button', { name: 'Below the text' })).toHaveAttribute('aria-pressed', 'true');
  await move.press('ArrowUp');
  await expect(settings.getByRole('button', { name: 'Above the text' })).toHaveAttribute('aria-pressed', 'true');
  await object.click();
  await drag(resize, (x, y) => [x - 105, y - 60]);
  // Its width and turn as numbers: in the Position menu above the canvas.
  await page.getByRole('button', { name: 'Position', exact: true }).click();
  const placement = page.getByRole('dialog', { name: 'Position' });
  await expect(placement.getByRole('combobox', { name: 'Item' })).toContainText('Picture');
  const width = placement.getByRole('spinbutton', { name: 'Picture width (%)' });
  await expect(width).toHaveValue(/^\d+$/);
  await width.fill('56');
  await width.press('Enter');
  await expect(canvas.locator('.scene-composition')).toHaveCSS('--image-width', '56%');
  await page.getByRole('button', { name: 'Position', exact: true }).click();
  await object.click();
  const box = (await object.boundingBox())!;
  await drag(rotate, (x, y) => {
    const radius = box.y + box.height / 2 - y;
    return [x + radius * Math.sin(Math.PI / 12), box.y + box.height / 2 - radius * Math.cos(Math.PI / 12)];
  });
  await page.getByRole('button', { name: 'Position', exact: true }).click();
  const rotation = placement.getByRole('spinbutton', { name: 'Rotation (degrees)' });
  await expect(rotation).toHaveValue('15');
  await page.getByRole('button', { name: 'Position', exact: true }).click();
  await expect(object).toHaveCSS('rotate', '15deg');
  await page.screenshot({ path: testInfo.outputPath('picture-handles.png') });
  // Words with the picture: what it shows (for screen readers) and a caption under it on every screen.
  await page.getByLabel('Describe the picture (for screen readers)').fill('The Eiffel tower at night');
  await page.getByLabel('Caption (shown under it on every screen)').fill('Paris, 1889');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  await settings.getByRole('button', { name: /^Back to / }).click();
  await field.getByRole('button', { name: /^Add (media|a picture)/ }).click();
  await expect(library.getByText('In this scene', { exact: true })).toBeVisible();
  await expect(library.getByRole('complementary', { name: 'Details' }).getByLabel('Credit', { exact: true })).toBeVisible();
  expect((await new AxeBuilder({ page }).include('.media-library').analyze()).violations).toEqual([]);
  page.once('dialog', dialog => void dialog.accept());
  await library.getByRole('button', { name: 'Remove from the library: Eiffel tower.png' }).click();
  await expect(library.getByRole('alert')).toContainText('A game still uses this file');
  await library.getByRole('button', { name: 'Close' }).click();
  await page.locator('.bar-publish').click(); await page.getByRole('button', { name: /^Publish v\d+$/ }).click();
  await expect(page.getByRole('button', { name: /^Play v\d+$/ })).toBeEnabled(); await page.keyboard.press('Escape');

  // A room of the published game: the host's screen (no shared screen connected) and a phone show the picture.
  const sessionId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers: { 'x-party-request': '1', origin: baseURL! }, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const roomCode = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await phoneContext.newPage();
  try {
    await phone.goto(`${baseURL}/?code=${roomCode}`);
    await phone.getByLabel('Your name').fill('Picture fan');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    // The host starts once the player shows up (as a host would); a start sent while the room changes is refused.
    await expect(page.getByText('Picture fan · connected', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Start the game' }).click();
    for (const screen of [page, phone]) {
      const picture = screen.locator('.media-above.media-wide .stage-media.image.cropped img');
      await expect(picture).toBeVisible();
      await expect(screen.locator('.stage-media.image.cropped')).toHaveCSS('rotate', screen === phone ? 'none' : '15deg');
      await expect(screen.locator('.scene-composition')).toHaveCSS('--image-width', '56%');
      await expect(screen.locator('.canvas-box-handle')).toHaveCount(0);
      expect(await picture.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(1);
      await expect(picture).toHaveAttribute('alt', 'The Eiffel tower at night');
      await expect(screen.locator('.stage-media-caption')).toHaveText('Paris, 1889');
    }
  } finally { await phoneContext.close(); }
});

/** A tenth of a second of silence as a real WAV file. */
function silentWav(seconds = 0.1): Buffer {
  const samples = Math.round(44100 * seconds); const data = Buffer.alloc(samples * 2); const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVE', 8); header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(44100, 24); header.writeUInt32LE(88200, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

test('the Game menu opens the shared media library from the Flow editor', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID();
  const games = `${baseURL}/api/host/games`;
  expect((await page.request.post(games, {
    headers, data: { gameId, title: `Standalone library ${gameId.slice(0, 4)}`, startFrom: 'timed-quiz' },
  })).ok()).toBe(true);

  // The video header is enough for listing and filtering. This test doesn't play it.
  for (const [name, data] of [['Library song.wav', silentWav()], ['Library clip.mp4', Buffer.from('0000ftypisom')]] as const) {
    expect((await page.request.post(`${baseURL}/api/host/media?name=${encodeURIComponent(name)}`, {
      headers: { ...headers, 'content-type': 'application/octet-stream' }, data,
    })).ok()).toBe(true);
  }

  await page.goto(`${baseURL}/?edit=${gameId}&view=flow`);
  await page.getByRole('button', { name: /^Game menu/ }).click();
  await page.getByRole('menuitem', { name: 'Media library' }).click();
  const library = page.getByRole('dialog', { name: 'Media library' });
  await expect(library.getByRole('tab', { name: 'All', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(library.getByRole('listitem').filter({ hasText: 'Library clip.mp4' })).toBeVisible();
  await expect(library.getByRole('listitem').filter({ hasText: 'Library song.wav' })).toBeVisible();
  await library.locator('input[type=file]').setInputFiles({ name: 'Library photo.png', mimeType: 'image/png', buffer: PNG });
  await expect(library.getByRole('img', { name: 'Library photo.png' })).toBeVisible();
  await expect(library.getByRole('button', { name: 'Use this' })).toHaveCount(0);
  // A dropdown in the (animated) dialog opens right under its button, not shifted by the dialog's frame.
  const filter = library.locator('.media-game-filter');
  await filter.click();
  const list = page.locator(`[id=${JSON.stringify(await filter.getAttribute('aria-controls'))}]`);
  await expect(list).toBeVisible();
  const [field, opened] = [(await filter.boundingBox())!, (await list.boundingBox())!];
  expect(Math.abs(opened.y - (field.y + field.height + 4))).toBeLessThan(2);
  expect(Math.abs(opened.x - field.x)).toBeLessThan(2);
  await page.keyboard.press('Escape');
  await library.getByRole('tab', { name: 'Pictures' }).click();
  await expect(library.getByRole('listitem').filter({ hasText: 'Library song.wav' })).toHaveCount(0);
  await expect(library.getByRole('listitem').filter({ hasText: 'Library clip.mp4' })).toHaveCount(0);
  await library.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Flow editor' })).toHaveAttribute('aria-selected', 'true');
  const draft = (await (await page.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect(draft.revision).toBe(0);
  await page.getByRole('button', { name: /^Game menu/ }).click(); await page.getByRole('menuitemcheckbox', { name: 'View only' }).click();
  await page.getByRole('button', { name: /^Game menu/ }).click();
  await page.getByRole('menuitem', { name: 'Media library' }).click();
  await expect(library.getByRole('img', { name: 'Library photo.png' })).toBeVisible();
  await expect(library.getByRole('button', { name: 'Upload a file' })).toHaveCount(0);
  await expect(library.getByRole('button', { name: /^Remove / })).toHaveCount(0);
});

test('a song plays in one place only: the host screen when no shared screen is connected, and the phones are told to listen', async ({ browser, page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Set up from the desktop; the phone view is checked below.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const samples = silentWav(15);
  for (let offset = 44; offset < samples.length; offset += 2) {
    const index = (offset - 44) / 2;
    const amplitude = index < 44100 * 3.5 ? 4000 : 16000;
    samples.writeInt16LE(Math.round(amplitude * Math.sin(index / 12)), offset);
  }
  const song = (await (await page.request.post(`${baseURL}/api/host/media?name=Thinking%20music.wav`, { headers: { ...headers, 'content-type': 'application/octet-stream' }, data: samples })).json()).data;
  expect(song).toMatchObject({ kind: 'audio', contentType: 'audio/wav' });
  const gameId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/games`, { headers, data: { gameId, title: `Song quiz ${gameId.slice(0, 4)}`, startFrom: 'timed-quiz' } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await page.locator('.scene-canvas').getByRole('button', { name: /^Add (media|an image, GIF or video)$/ }).click();
  const item = page.getByRole('dialog', { name: 'Media library' }).getByRole('listitem').filter({ hasText: 'Thinking music.wav' });
  const details = page.getByRole('dialog', { name: 'Media library' }).getByRole('complementary', { name: 'Details' });
  await item.getByRole('button').click();
  await details.getByRole('button', { name: 'Cut clip' }).click();
  const cut = page.getByRole('dialog', { name: 'Cut clip' });
  await cut.getByLabel('Start time (seconds)').fill('2');
  await cut.getByLabel('End time (seconds)').fill('5');
  await cut.getByRole('button', { name: /Audio player.*Thinking music/ }).click();
  const preview = page.getByRole('dialog', { name: 'Thinking music.wav' });
  const waveform = preview.locator('.audio-waveform');
  await expect(waveform).toBeVisible();
  const path = (await waveform.locator('path').getAttribute('d'))!;
  expect(new Set([...path.matchAll(/v([\d.]+)h-/g)].map(point => point[1])).size).toBeGreaterThan(2);
  await page.keyboard.press('Escape');
  await expect(cut).toBeVisible();
  await cut.getByLabel('Show waveform').uncheck();
  await cut.getByLabel('Show waveform').check();
  await cut.getByRole('button', { name: 'Use this', exact: true }).click();
  const canvasAudio = page.locator('.scene-canvas .scene-audio-player');
  const sidebar = page.getByRole('group', { name: 'Picture, video or song' });
  await expect(canvasAudio).toBeVisible();
  const openPlayer = sidebar.getByRole('button', { name: /Audio player.*Thinking music/ });
  await openPlayer.click();
  await preview.getByRole('button', { name: 'Play track' }).click();
  await preview.getByRole('button', { name: 'Pause track' }).click();
  await expect(preview.getByRole('button', { name: 'Play track' })).toBeVisible();
  await preview.getByRole('button', { name: 'Close', exact: true }).click();
  const size = (await sidebar.getByRole('combobox', { name: 'Media size' }).boundingBox())!;
  const checkbox = (await sidebar.getByLabel('Show waveform').boundingBox())!;
  expect(checkbox.y + checkbox.height / 2).toBeCloseTo(size.y + size.height / 2, 0);
  await sidebar.getByLabel('Show waveform').uncheck();
  await expect(canvasAudio.locator('.audio-waveform')).toHaveCount(0);
  await sidebar.getByLabel('Show waveform').check();
  await expect(canvasAudio.locator('.audio-waveform')).toBeVisible();
  await page.locator('.scene-canvas').getByRole('button', { name: 'Media settings' }).click();
  await page.getByRole('button', { name: 'Back to library' }).click();
  await expect(item).toContainText('In this scene');
  const actions = await details.locator('.media-details-tools button').evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().y));
  expect(new Set(actions).size).toBe(1);
  await page.getByRole('dialog', { name: 'Media library' }).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  const saved = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data;
  expect((await page.request.post(`${baseURL}/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: saved.revision } })).ok()).toBe(true);
  const sessionId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  const roomCode = (await page.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } }); const phone = await phoneContext.newPage();
  try {
    await phone.goto(`${baseURL}/?code=${roomCode}`);
    await phone.getByLabel('Your name').fill('Listener');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    // The host starts once the player shows up (as a host would); a start sent while the room changes is refused.
    await expect(page.getByText('Listener · connected', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Start the game' }).click();
    const audio = page.locator('.stage-media.audio audio');
    await expect(audio).toHaveAttribute('src', `/api/media/${song.id}`);
    await expect(audio).toHaveJSProperty('paused', false);
    // The host stands in for the shared screen: the song shows as the screen's music view, not a player.
    await expect(page.locator('.stage-media.audio .screen-audio :is(.screen-music, .screen-sound)')).toBeVisible();
    await expect.poll(() => audio.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(2);
    await page.locator('.hr-bar').getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(audio).toHaveJSProperty('paused', true);
    await page.locator('.hr-bar').getByRole('button', { name: 'Resume', exact: true }).click();
    await expect(audio).toHaveJSProperty('paused', false);
    await expect(audio).toHaveJSProperty('paused', true, { timeout: 7_000 });
    await expect.poll(() => audio.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeCloseTo(5, 1);
    // Without a shared screen the song plays in the host's preview; the host runs it from the clip controls under it (board MHost).
    const clip = page.getByRole('region', { name: 'On the screen now' });
    await expect(clip).toContainText('/ 0:03');
    await clip.getByRole('button', { name: 'Replay' }).click();
    await expect.poll(() => audio.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeLessThan(4);
    await expect(audio).toHaveJSProperty('paused', false);
    // The phone: “Playing on the screen” over the answers, or “Listen closely” when there is nothing to answer (boards MPhone_music, MPhone_listen).
    await expect(phone.locator('.media-strip, .media-eyes')).toHaveText(/Playing on the screen|Listen closely/);
    await expect(phone.locator('audio')).toHaveCount(0);
  } finally { await phoneContext.close(); }
});

test('authors can import audio, trim it, and add the clip to the playlist from the editor', async ({ page, baseURL }, testInfo) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const gameId = randomUUID();
  const creation = await page.request.post(`${baseURL}/api/host/games`, { headers, data: { gameId, title: `Audio clip ${gameId.slice(0, 4)}`, startFrom: 'timed-quiz' } });
  expect(creation.ok()).toBe(true);

  // Replace external audio processing with playable fixtures. Library reads and game saves use the real API.
  async function storeFixture(name: string, seconds: number) {
    const saved = await page.request.post(`${baseURL}/api/host/media?name=${encodeURIComponent(name)}`, {
      headers: { ...headers, 'content-type': 'application/octet-stream' }, data: silentWav(seconds),
    });
    expect(saved.ok()).toBe(true);
    return saved.json();
  }
  let sourceStored = false;
  await page.route('**/api/host/media/youtube', async route => {
    expect(route.request().postDataJSON()).toEqual({ url: 'https://youtu.be/a1_bc-DEF23', name: 'Sound source' });
    if (sourceStored) {
      await route.fulfill({ status: 409, json: { ok: false, error: { code: 'AUDIO_ALREADY_PRESENT', existingName: 'Sound source' } } });
      return;
    }
    sourceStored = true;
    await route.fulfill({ json: await storeFixture('Sound source', 3) });
  });
  let clipId: string | undefined;
  await page.route('**/api/host/media/*/trim', async route => {
    expect(route.request().postDataJSON()).toEqual({ name: 'Sound source clip', start: 0.5, end: 2 });
    const clip = await storeFixture('Sound source clip', 1.5);
    clipId = clip.data.id;
    await route.fulfill({ json: clip });
  });

  await page.goto(`${baseURL}/?edit=${gameId}`);
  await page.getByRole('button', { name: 'Game menu' }).click();
  await page.getByRole('menuitem', { name: 'Game settings' }).click();
  const settings = page.locator('.game-settings-panel');
  await settings.getByRole('tab', { name: 'Music' }).click();
  // Add songs from the library opens a list of the library's songs; Upload a song… opens the full library.
  await settings.getByRole('button', { name: 'Add songs from the library' }).click();
  await page.getByRole('dialog', { name: 'Add songs' }).getByRole('button', { name: 'Upload a song…' }).click();
  const library = page.locator('.media-library');
  await library.getByRole('tab', { name: 'From YouTube' }).click();
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 360, height: 440 });
  const box = await library.boundingBox();
  expect(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 360 && box.y + box.height <= 440).toBe(true);
  await expect(library.getByRole('button', { name: 'Import MP3' })).toBeInViewport({ ratio: 1 });
  await library.getByLabel('YouTube video link').fill('https://youtu.be/a1_bc-DEF23');
  await library.getByLabel('Track name').fill('Sound source');
  await expect(library.getByRole('checkbox')).toHaveCount(0);
  await library.getByRole('button', { name: 'Import MP3' }).click();
  if (desktop) await page.setViewportSize(desktop);
  await expect(library.getByRole('listitem').filter({ hasText: 'Sound source' })).toHaveCount(1);
  await library.getByRole('tab', { name: 'From YouTube' }).click();
  await library.getByLabel('YouTube video link').fill('https://youtu.be/a1_bc-DEF23');
  await library.getByLabel('Track name').fill('Sound source');
  await library.getByRole('button', { name: 'Import MP3' }).click();
  await expect(library.getByRole('alert')).toHaveText('This audio is already in the media library as “Sound source”. Use the existing track.');
  await library.screenshot({ path: testInfo.outputPath('duplicate-youtube-import.png') });
  await library.getByRole('button', { name: 'Back to library' }).click();
  await expect(library.getByRole('listitem').filter({ hasText: 'Sound source' })).toHaveCount(1);
  await library.getByRole('listitem').filter({ hasText: 'Sound source' }).getByRole('button').click();
  await library.getByRole('button', { name: 'Trim', exact: true }).click();
  await expect(library.getByLabel('End (seconds)')).toHaveValue('3');
  await library.getByLabel('Start (seconds)').fill('0.5');
  await library.getByLabel('End (seconds)').fill('2');
  // Save as new song asks for a name and a quality; opened to add a song, the new song goes on the playlist at once.
  await library.getByRole('button', { name: 'Save as new song…' }).click();
  const saving = page.getByRole('dialog', { name: 'Save as a new song' });
  await expect(saving.getByLabel('Track name')).toHaveValue('Sound source clip');
  await expect(saving.getByRole('switch', { name: /Use it here/ })).toBeChecked();
  // The foot says what the new song takes from what is left of the library (board SceneMediaSave).
  await expect(saving.getByText(/^Uses 0\.1 MB of your [\d.]+ (GB|MB) left$/)).toBeVisible();
  await saving.getByRole('button', { name: /^Save song/ }).click();
  await expect(settings.locator('.music-list')).toContainText('Sound source clip');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  const draft = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data;
  expect(draft.definition.music.tracks).toEqual([{ kind: 'audio', id: clipId }]);
});

test('background playlist advances in order, repeats, and follows the scene and host volume', async ({ page, baseURL }) => {
  test.skip(test.info().project.name === 'android-chrome', 'Set up from the desktop.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const upload = async (name: string, duration: number) => (await (await page.request.post(`${baseURL}/api/host/media?name=${encodeURIComponent(name)}`,
    { headers: { ...headers, 'content-type': 'application/octet-stream' }, data: silentWav(duration) })).json()).data;
  const song = await upload('Lobby loop.wav', 1.8);
  const next = await upload('Second song.wav', 1.8);
  const gameId = randomUUID();
  const draft = (await (await page.request.post(`${baseURL}/api/host/games`, { headers, data: { gameId, title: `Music quiz ${gameId.slice(0, 4)}`, startFrom: 'timed-quiz' } })).json()).data;
  // The playlist, and the first question plays it quieter.
  const definition = { ...draft.definition, music: { tracks: [{ id: song.id, kind: 'audio' }, { id: next.id, kind: 'audio' }] }, nodes: draft.definition.nodes.map((node: { key: string; stages: object[] }) => node.key === draft.definition.startNodeKey ? { ...node, stages: [{ ...node.stages[0], music: { mode: 'quiet' } }, ...node.stages.slice(1)] } : node) };
  const saved = (await (await page.request.put(`${baseURL}/api/host/games/${gameId}/draft`, { headers, data: { expectedRevision: draft.revision, definition } })).json()).data;
  expect((await page.request.post(`${baseURL}/api/host/games/${gameId}/publish`, { headers, data: { expectedRevision: saved.revision } })).ok()).toBe(true);
  const sessionId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);

  // In the lobby, on the host's screen (no shared screen): the playlist at the standard volume (60%).
  const music = page.locator('audio[aria-hidden=true]');
  await expect(music).toHaveAttribute('src', `/api/media/${song.id}`);
  const start = page.getByRole('button', { name: 'Start the music' });
  await expect.poll(async () => await start.isVisible() || await music.evaluate(element => !(element as HTMLAudioElement).paused)).toBe(true);
  if (await start.isVisible()) await start.click();
  const volume = () => music.evaluate(element => Math.round((element as HTMLAudioElement).volume * 100));
  await expect.poll(volume).toBe(60);
  await openHostFold(page, 'Room settings', 'Sounds & music');
  const lobbyAutoplay = page.getByRole('dialog', { name: 'Room settings' }).getByLabel('Autoplay lobby music');
  await expect(lobbyAutoplay).toBeChecked();
  await lobbyAutoplay.uncheck();
  await expect(music).toHaveJSProperty('paused', true);
  await lobbyAutoplay.check();
  await expect(music).toHaveJSProperty('paused', false);
  await closeHostFold(page);
  const controls = await openHostMusic(page);
  await expect(controls).toContainText('on this screen');
  await expect(controls.getByRole('slider', { name: 'Track position' })).toBeVisible();
  await controls.getByRole('button', { name: 'Pause music' }).click();
  await expect(music).toHaveJSProperty('paused', true);
  await controls.getByRole('button', { name: 'Next track' }).click();
  await expect(music).toHaveAttribute('src', `/api/media/${next.id}`);
  await controls.getByRole('button', { name: 'Previous track' }).click();
  await expect(music).toHaveAttribute('src', `/api/media/${song.id}`);
  // The game playlist under it: the song playing says so, any other plays with *Play now*.
  await expect(controls.getByRole('listitem').filter({ hasText: 'Playing now' })).toHaveCount(1);
  await controls.getByRole('button', { name: 'Play now' }).click();
  await expect(music).toHaveAttribute('src', `/api/media/${next.id}`);
  await controls.getByRole('button', { name: 'Previous track' }).click();
  await expect(music).toHaveAttribute('src', `/api/media/${song.id}`);
  await controls.getByRole('button', { name: 'Pause music' }).click();
  await expect(music).toHaveJSProperty('paused', true);
  await controls.getByText('Exact position', { exact: true }).click();
  await controls.getByRole('spinbutton', { name: 'Seconds' }).fill('0.5');
  await controls.getByRole('button', { name: 'Seek to' }).click();
  await expect.poll(() => music.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeCloseTo(0.5);
  await controls.getByRole('button', { name: 'Restart track' }).click();
  await expect(music).toHaveJSProperty('paused', false);
  await closeHostMusic(page);
  // The song is named as it starts (its file name without the extension; no credit set).
  await expect(page.locator('.music-caption')).toContainText('Lobby loop');
  await expect(music).toHaveJSProperty('loop', false);
  await expect(music).toHaveAttribute('src', `/api/media/${next.id}`);
  await expect(page.locator('.music-caption')).toContainText('Second song');
  await expect(music).toHaveAttribute('src', `/api/media/${song.id}`);
  await page.getByRole('button', { name: 'Start the game' }).click();
  await expect.poll(volume).toBe(18);
  // The host turns it up for the room, then switches it off.
  expect((await page.request.post(`${baseURL}/api/rooms/${sessionId}/settings`, { headers, data: { musicVolume: 100 } })).ok()).toBe(true);
  await expect.poll(volume).toBe(30);
  expect((await page.request.post(`${baseURL}/api/rooms/${sessionId}/settings`, { headers, data: { music: false } })).ok()).toBe(true);
  // Switched off, the music fades out and pauses (owner, 13 Dec 2026) instead of stopping dead.
  await expect(music).toHaveJSProperty('paused', true);
});

test('in the editor, a song goes on the game’s playlist and a scene chooses its music', async ({ page, baseURL }, testInfo) => {
  test.skip(test.info().project.name === 'android-chrome', 'The editor is desktop first.');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  const mine = (await yourGames(page));
  const name = `Music editor ${randomUUID().slice(0, 4)}`;
  await mine.getByRole('button', { name: 'New game', exact: true }).click();
  await mine.getByLabel('Name of your new game').fill(name);
  await mine.getByRole('radiogroup', { name: 'Start from' }).getByRole('radio', { name: 'A copy of Timed quiz', exact: true }).click();
  await mine.getByRole('button', { name: 'Create and open' }).click();
  await page.waitForURL(/[?&]edit=/);
  const gameId = new URL(page.url()).searchParams.get('edit')!;

  const advanced = page.getByRole('dialog', { name: 'Advanced mix' });
  const openSceneMusic = async () => {
    const music = page.getByRole('group', { name: 'Music during this scene' }).first();
    if (!(await music.isVisible())) await page.locator('.scene-props').getByRole('tab', { name: 'Music' }).click();
    return music;
  };
  await page.getByRole('tab', { name: 'Scene editor' }).click();
  await openSceneMusic();
  await page.getByRole('button', { name: 'Advanced mix', exact: true }).first().click();
  await expect(advanced).toContainText('The game playlist is empty.');
  await advanced.screenshot({ path: testInfo.outputPath('empty-advanced-mix.png') });
  await advanced.getByRole('button', { name: 'Add background song' }).click();
  await page.getByRole('dialog', { name: 'Add background song' }).getByRole('button', { name: 'Close', exact: true }).click();
  await advanced.getByRole('button', { name: 'Close', exact: true }).click();

  await page.getByRole('button', { name: 'Game menu' }).click(); await page.getByRole('menuitem', { name: 'Game settings' }).click();
  const settings = page.locator('.game-settings-panel');
  await settings.getByRole('tab', { name: 'Music' }).click();
  const autoplay = settings.getByLabel('Autoplay lobby music');
  await expect(autoplay).toBeChecked();
  await autoplay.uncheck();
  // Add songs from the library opens a list of the library's songs; Upload a song… opens the full library.
  await settings.getByRole('button', { name: 'Add songs from the library' }).click();
  await page.getByRole('dialog', { name: 'Add songs' }).getByRole('button', { name: 'Upload a song…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a song' });
  const waveformFixture = audibleWav(20);
  await dialog.locator('input[type=file]').setInputFiles({ name: 'Quiz loop.wav', mimeType: 'audio/wav', buffer: waveformFixture });
  await expect(dialog).toHaveCount(0);
  await expect(settings.locator('.music-list')).toContainText('Quiz loop.wav');
  await expect(settings.getByRole('tab', { name: 'Music' }).locator('.settings-nav-count')).toHaveText('1');
  await settings.getByRole('button', { name: /Advanced mix.*Quiz loop/ }).click();
  const playlistAudio = page.getByRole('dialog', { name: 'Quiz loop.wav' });
  await expect(playlistAudio.locator('.audio-waveform path')).toBeVisible();
  await playlistAudio.getByRole('spinbutton', { name: 'Fade out (seconds)' }).fill('0.4');
  await playlistAudio.getByRole('spinbutton', { name: 'Fade out (seconds)' }).press('Enter');
  await playlistAudio.getByRole('button', { name: 'Arrange playlist' }).click();
  const gameTimeline = page.getByRole('dialog', { name: 'Playlist timeline' });
  await expect(gameTimeline.locator('.sequence-strip button[data-tone]')).toContainText('Quiz loop.wav');
  await gameTimeline.getByRole('button', { name: 'Add timeline lane' }).click();
  await expect(gameTimeline.getByRole('region', { name: 'Media library' }).getByRole('button', { name: 'Quiz loop.wav' })).toBeVisible();
  await gameTimeline.screenshot({ path: testInfo.outputPath('add-timeline-lane.png') });
  const dropLane = gameTimeline.locator('.sequence-drop-lane');
  const dropBounds = (await dropLane.boundingBox())!;
  await gameTimeline.getByRole('region', { name: 'Media library' }).getByRole('button', { name: 'Quiz loop.wav' })
    .dragTo(gameTimeline.locator('.sequence-strip'), { targetPosition: { x: dropBounds.width * .25, y: dropBounds.height + 25 } });
  await expect.poll(async () => Number(await gameTimeline.getByRole('slider', { name: 'Clip starts at', exact: true }).inputValue())).toBeCloseTo(5, 1);
  await expect(gameTimeline.locator('.sequence-strip button[data-tone]')).toHaveCount(2);
  await expect.poll(async () => {
    const saved = await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers: { 'x-party-request': '1' } });
    return (await saved.json()).data.definition.music?.tracks[1]?.timelineStart ?? -1;
  }).toBeCloseTo(5, 1);
  await gameTimeline.screenshot({ path: testInfo.outputPath('library-song-placed.png') });
  await gameTimeline.getByRole('button', { name: 'Remove clip' }).click();
  await expect(gameTimeline.locator('.sequence-strip button[data-tone]')).toHaveCount(1);
  await gameTimeline.getByRole('button', { name: 'Close', exact: true }).click();
  await playlistAudio.screenshot({ path: testInfo.outputPath('playlist-audio-player.png') });
  await page.keyboard.press('Escape');
  await expect(playlistAudio).toHaveCount(0);
  await expect(settings).toBeVisible();
  await settings.getByRole('tab', { name: 'Room', exact: true }).click();
  const authorCue = settings.getByRole('combobox', { name: 'Round end sound' });
  const authorUpload = page.waitForEvent('filechooser');
  await authorCue.selectOption('upload');
  await (await authorUpload).setFiles({ name: 'Round bell.wav', mimeType: 'audio/wav', buffer: audibleWav(.4) });
  await expect(authorCue.locator('option:checked')).toHaveText('Round bell');
  const winnerCue = settings.getByRole('combobox', { name: 'Winner sound' });
  await winnerCue.selectOption('library');
  await page.getByRole('dialog', { name: 'Media library' }).getByRole('button', { name: 'Quiz loop.wav' }).click();
  const cueRow = settings.locator('.round-sound-field').filter({ hasText: 'Winner sound' });
  await cueRow.locator('summary').click();
  await cueRow.getByLabel('Start (s)').fill('2');
  await cueRow.getByLabel('Length (s)').fill('0.5');
  await cueRow.getByLabel('Length (s)').press('Tab');
  await settings.locator('.round-sound-fields').screenshot({ path: testInfo.outputPath('library-cue.png') });
  await settings.getByRole('button', { name: 'Close' }).first().click();

  await page.getByRole('tab', { name: 'Scene editor' }).click();
  const sceneMusic = await openSceneMusic();
  const group = page.locator('.scene-props .panel-summary').first();
  await page.getByRole('button', { name: 'Advanced mix', exact: true }).first().click();
  await expect(advanced.getByRole('combobox', { name: 'Playlist track' })).toContainText('Quiz loop.wav');
  await expect(advanced.getByRole('spinbutton', { name: 'Fade out (seconds)' })).toHaveValue('0.4');
  await advanced.getByRole('slider', { name: 'Fade-out curve' }).press('End');
  await advanced.screenshot({ path: testInfo.outputPath('scene-playlist-mix.png') });
  await advanced.getByRole('button', { name: 'Close', exact: true }).click();
  await sceneMusic.getByRole('button', { name: 'Its own song', exact: true }).click();
  const songPicker = page.getByRole('dialog', { name: 'Song for this scene' });
  await songPicker.locator('input[type=file]').setInputFiles({
    name: 'Scene theme.wav', mimeType: 'audio/wav', buffer: audibleWav(4, 1.1),
  });
  await expect(page.locator('.scene-props')).not.toContainText('Fade out');
  await page.getByRole('button', { name: /Advanced mix.*Scene theme/ }).click();
  await advanced.getByLabel('Start scene song').selectOption('question');
  await advanced.getByLabel('End scene song').selectOption('reveal');
  for (const [label, seconds] of [['Song in (seconds)', '0.5'], ['Song out (seconds)', '3'], ['Fade in (seconds)', '1'], ['Fade out (seconds)', '0.7']] as const) {
    const input = advanced.getByRole('spinbutton', { name: label });
    await input.fill(seconds);
    await input.press('Enter');
  }
  const preview = advanced.locator('.audio-preview-source');
  const backgroundPreview = advanced.locator('.audio-preview-backing');
  await expect(advanced.locator('.audio-mix-waveforms > .audio-timeline .audio-waveform path')).toBeVisible();
  await expect(advanced.locator('.audio-mix-backing .audio-waveform path')).toBeVisible();
  expect(await preview.getAttribute('src')).not.toEqual(await backgroundPreview.getAttribute('src'));
  const previewMode = advanced.getByRole('combobox', { name: 'Preview mode' });
  const playTrack = advanced.getByRole('button', { name: 'Play track' });
  await previewMode.selectOption('preview');
  await playTrack.click();
  await expect.poll(async () => preview.evaluate(media => (media as HTMLAudioElement).volume)).toBeGreaterThan(0);
  expect(await preview.evaluate(media => (media as HTMLAudioElement).volume)).toBeLessThan(1);
  await expect(playTrack).toBeEnabled({ timeout: 5_000 });
  expect(await preview.evaluate(media => (media as HTMLAudioElement).currentTime)).toBeCloseTo(3, 1);
  const track = advanced.locator('.audio-mix-waveforms > .audio-timeline .audio-timeline-track');
  const trackWidth = (await track.boundingBox())!.width;
  const scale = trackWidth / Number(await track.getByRole('slider', { name: 'Track position' }).getAttribute('max'));
  const scroller = advanced.getByRole('region', { name: 'Audio timeline' });
  expect(await scroller.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
  const outPoint = advanced.getByRole('slider', { name: 'Song out (seconds)', exact: true });
  const trimHandle = (await outPoint.boundingBox())!;
  await page.mouse.move(trimHandle.x + trimHandle.width / 2, trimHandle.y + trimHandle.height / 2);
  await page.mouse.down();
  await page.mouse.move(trimHandle.x + trimHandle.width / 2 - scale * .5, trimHandle.y + trimHandle.height / 2, { steps: 5 });
  await page.mouse.up();
  const editedEnd = Number(await advanced.getByRole('spinbutton', { name: 'Song out (seconds)' }).inputValue());
  expect(editedEnd).toBeCloseTo(2.5, 1);
  const backingTrack = advanced.locator('.audio-mix-backing .audio-timeline-track');
  expect((await backingTrack.boundingBox())!.x).toBeCloseTo((await track.boundingBox())!.x);
  expect((await backingTrack.boundingBox())!.width).toBeCloseTo(trackWidth);
  expect((await backingTrack.boundingBox())!.height).toBeCloseTo((await track.boundingBox())!.height);
  expect(await backingTrack.locator('.audio-timeline-selection').getAttribute('style')).toEqual(
    await track.locator('.audio-timeline-selection').getAttribute('style'),
  );
  await expect(advanced.locator('.audio-mix-waveforms .audio-timeline-ruler')).toHaveCount(1);
  const scrollbar = advanced.getByRole('slider', { name: 'Scroll timeline' });
  await scrollbar.press('End');
  await expect.poll(() => scroller.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  expect((await backingTrack.boundingBox())!.x).toBeCloseTo((await track.boundingBox())!.x);
  await scroller.evaluate(element => { element.scrollLeft = 0; });
  await expect(scrollbar).toHaveValue('0');
  const backingWave = backingTrack.locator('.audio-waveform path');
  const initialWave = (await backingWave.getAttribute('d'))!;
  const inPoint = advanced.getByRole('slider', { name: 'Song in (seconds)', exact: true });
  await inPoint.press('ArrowRight');
  await expect(advanced.getByRole('spinbutton', { name: 'Song in (seconds)' })).toHaveValue('0.6');
  await expect(backingWave).toHaveAttribute('d', initialWave);
  await inPoint.press('ArrowLeft');
  const playlistCue = advanced.getByRole('spinbutton', { name: /Playlist position at 0:00/ });
  await playlistCue.fill('0.3');
  await playlistCue.press('Enter');
  await expect(backingWave).not.toHaveAttribute('d', initialWave);
  await track.scrollIntoViewIfNeeded();
  const fadePoint = advanced.getByRole('slider', { name: 'Fade in (seconds)', exact: true });
  const fadeHandle = (await fadePoint.boundingBox())!;
  await page.mouse.move(fadeHandle.x + fadeHandle.width / 2, fadeHandle.y + fadeHandle.height / 2);
  await page.mouse.down();
  await page.mouse.move(fadeHandle.x + fadeHandle.width / 2 - scale * .25, fadeHandle.y + fadeHandle.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(Number(await advanced.getByRole('spinbutton', { name: 'Fade in (seconds)' }).inputValue())).toBeCloseTo(0.75, 1);
  const curve = advanced.getByRole('slider', { name: 'Fade-in curve' });
  const envelope = track.locator('polyline');
  const straight = await envelope.getAttribute('points');
  await curve.press('End');
  await expect(envelope).not.toHaveAttribute('points', straight!);
  await advanced.getByLabel('Loop the clip').check();
  await preview.evaluate(element => {
    element.addEventListener('seeked', () => {
      element.dataset.seekCount = String(Number(element.dataset.seekCount ?? 0) + 1);
    });
  });
  await advanced.getByLabel('Crossfade with the playlist').check();
  await previewMode.selectOption('mixPreview');
  await playTrack.click();
  await expect(backgroundPreview).toHaveJSProperty('paused', false);
  await expect.poll(() => backgroundPreview.evaluate(element => (element as HTMLAudioElement).volume)).toBeLessThan(.6);
  await expect(preview).toHaveAttribute('data-seek-count', '2', { timeout: 5_000 });
  await expect(preview).toHaveJSProperty('paused', false);
  await advanced.getByRole('button', { name: 'Pause track' }).click();
  await expect(backgroundPreview).toHaveJSProperty('paused', true);
  const wide = page.viewportSize()!;
  await page.setViewportSize({ ...wide, height: 1440 });
  await advanced.evaluate(dialog => { dialog.scrollTop = 0; });
  const captureTimeline = async (name: string) => {
    const dialog = (await advanced.boundingBox())!;
    const transport = (await advanced.locator('.audio-preview-bar').boundingBox())!;
    await page.screenshot({ path: testInfo.outputPath(name), clip: { x: dialog.x, y: dialog.y, width: dialog.width,
      height: transport.y + transport.height - dialog.y + 12 } });
  };
  await captureTimeline('scene-song-timing.png');
  const overlay = advanced.getByRole('button', { name: 'Overlay tracks' });
  await overlay.click();
  await expect(overlay).toHaveAttribute('aria-pressed', 'true');
  await expect(track.locator('.audio-waveform[data-layer]')).toHaveCount(2);
  const colors = await track.locator('.audio-waveform .wave-played').evaluateAll(stops => stops.map(stop => getComputedStyle(stop).stopColor));
  expect(new Set(colors).size).toBe(2);
  await captureTimeline('overlaid-audio-tracks.png');
  await page.setViewportSize({ width: 375, height: 740 });
  expect(await advanced.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  await expect(advanced.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
  await page.setViewportSize(wide);
  await advanced.getByText('Arrange tracks on a timeline', { exact: true }).click();
  const sequence = advanced.getByRole('region', { name: 'Track sequence' });
  await sequence.locator('.sequence-strip button[data-tone]').first().click();
  await sequence.getByRole('button', { name: 'Split at playhead' }).click();
  await expect(sequence.locator('.sequence-strip button[data-tone]')).toHaveCount(3);
  await sequence.getByRole('button', { name: 'Join next' }).click();
  await expect(sequence.locator('.sequence-strip button[data-tone]')).toHaveCount(2);
  await sequence.locator('.sequence-strip button[data-tone]').last().dragTo(sequence.locator('.sequence-strip button[data-tone]').first());
  await expect(sequence.locator('.sequence-strip button[data-tone]').first()).toContainText('Quiz loop');
  await sequence.getByRole('slider', { name: 'Gap before selected clip (seconds)' }).press('ArrowRight');
  await expect(sequence.getByRole('slider', { name: 'Gap before selected clip (seconds)' })).toHaveValue('0.1');
  await sequence.screenshot({ path: testInfo.outputPath('track-sequence.png') });
  const clips = sequence.locator('.sequence-strip button[data-tone]');
  const grip = (await clips.last().locator('.sequence-position-grip').boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x - 34, grip.y + grip.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(sequence).toContainText('Overlap');
  expect((await clips.last().boundingBox())!.y).toBeGreaterThan((await clips.first().boundingBox())!.y);
  const point = clips.last().getByRole('slider', { name: 'Fade-in point' });
  const before = await point.getAttribute('aria-valuenow');
  const handle = (await point.boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + 15, handle.y + handle.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(point).not.toHaveAttribute('aria-valuenow', before!);
  await sequence.getByLabel('Timeline zoom').selectOption('4');
  await sequence.locator('.sequence-surface').screenshot({ path: testInfo.outputPath('crossfade-timeline.png') });
  await page.emulateMedia({ colorScheme: 'dark' });
  await sequence.screenshot({ path: testInfo.outputPath('crossfade-dark.png') });
  await page.setViewportSize({ width: 1920, height: 1200 });
  await expect.poll(async () => (await advanced.boundingBox())!.width).toBeGreaterThan(1300);
  await page.screenshot({ path: testInfo.outputPath('full-editor.png') });
  await sequence.locator('.sequence-tools').screenshot({ path: testInfo.outputPath('clip-toolbar.png') });
  await page.emulateMedia({ colorScheme: 'light' });
  await advanced.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible();
  const withTiming = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers: { 'x-party-request': '1' } })).json()).data;
  expect(withTiming.definition.room.eventCues.winner).toMatchObject({ label: 'Quiz loop.wav', start: 2, length: 0.5 });
  expect(withTiming.definition.nodes.flatMap((node: { stages: { music?: object }[] }) => node.stages.map(stage => stage.music))).toContainEqual(expect.objectContaining({
    sequence: [expect.objectContaining({ gapBefore: 0.1 }), expect.objectContaining({ kind: 'audio' })],
  }));
  expect(withTiming.definition.nodes.some((node: { stages: { music?: { timing?: { start: string; end: string } } }[] }) =>
    node.stages.some(stage => stage.music?.timing?.start === 'question' && stage.music.timing.end === 'reveal'))).toBe(true);
  expect(withTiming.definition.nodes.flatMap((node: { stages: { music?: object }[] }) => node.stages.map(stage => stage.music))).toContainEqual(expect.objectContaining({
    clip: expect.objectContaining({ start: 0.5, end: editedEnd, fadeOut: 0.7, fadeInCurve: 100, loop: true }),
  }));
  await page.getByRole('group', { name: 'Music during this scene' }).first().getByRole('button', { name: 'Silence', exact: true }).click();
  await expect(group).toContainText('Silence');
  await expect(page.getByRole('status').filter({ hasText: 'All changes saved' })).toBeVisible({ timeout: 10_000 });
  const draft = (await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers: { 'x-party-request': '1' } })).json()).data;
  expect(draft.definition.room).toMatchObject({ lobbyMusicAutoplay: false, eventCues: { end: { kind: 'media', label: 'Round bell' } } });
  expect(draft.definition.music.tracks).toEqual([expect.objectContaining({ clip: { start: 0, fadeOut: 0.4, fadeOutCurve: 100 } })]);
  expect(draft.definition.nodes.some((node: { stages: { music?: { mode: string } }[] }) => node.stages.some(stage => stage.music?.mode === 'stop'))).toBe(true);
});

function audibleWav(seconds: number, beatRate = 2.4) {
  const wave = silentWav(seconds);
  for (let byte = 44; byte < wave.length; byte += 2) {
    const time = (byte - 44) / 88200;
    const beat = Math.pow(Math.cos(time * Math.PI * beatRate), 4);
    const envelope = (0.15 + 0.85 * beat) * (0.55 + 0.45 * Math.sin(time * 3.7) ** 2);
    wave.writeInt16LE(Math.round(Math.sin(time * 440 * Math.PI) * envelope * 18000), byte);
  }
  return wave;
}

test('the host mixes scene music on the shared display and the scene song stops at reveal', async ({ page, browser, baseURL }, testInfo) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The host and display open side by side.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const headers = { 'x-party-request': '1', origin: baseURL! };
  const addSong = async (name: string, seconds: number) => (await (await page.request.post(`${baseURL}/api/host/media?name=${name}`, {
    headers: { ...headers, 'content-type': 'application/octet-stream' }, data: audibleWav(seconds),
  })).json()).data.id as string;
  const background = await addSong('Background', 10);
  const sceneSong = await addSong('Scene song', 30);
  const gameId = randomUUID();
  const gameRoute = `${baseURL}/api/host/games`;
  const created = (await (await page.request.post(gameRoute, { headers, data: { gameId, title: 'Mix test', startFrom: 'timed-quiz' } })).json()).data;
  const song = (id: string) => ({ id, kind: 'audio' });
  const definition = { formatVersion: 2, title: 'Mix test', startNodeKey: 'quiz', edges: [{ key: 'to-scores', from: 'quiz', to: 'scores' }],
    music: { tracks: [song(background)] }, room: { revealSound: 'percussion' }, nodes: [
      { key: 'quiz', stages: [{ key: 'main', kind: 'collect', prompt: 'Which sound?', durationMs: null,
        input: { kind: 'choice', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] },
        scoring: { kind: 'correct-choice', correctChoiceKey: 'a', awardMilli: '10000' },
        explain: { text: 'Listen when the round starts.' },
        music: { mode: 'play', track: song(sceneSong), mix: { background: 40, scene: 80 }, timing: { start: 'question', end: 'reveal' }, crossfade: true,
          clip: { start: 2, end: 27, fadeIn: 1, fadeOut: 2 } } }] },
      { key: 'scores', stages: [{ key: 'main', kind: 'scoreboard', prompt: 'Leaderboard', show: 'players', durationMs: null,
        music: { mode: 'play', track: song(sceneSong), sequence: [
          { ...song(sceneSong), clip: { start: 12, end: 13.4 } },
          { ...song(background), timelineStart: 0.4, lane: 1, clip: { start: 7, end: 9 } },
        ] } }] },
    ] };
  const saved = await page.request.put(`${gameRoute}/${gameId}/draft`, { headers, data: { expectedRevision: created.revision, definition } });
  expect(saved.ok()).toBe(true);
  const revision = (await saved.json()).data.revision;
  expect((await page.request.post(`${gameRoute}/${gameId}/publish`, { headers, data: { expectedRevision: revision } })).ok()).toBe(true);
  const sessionId = randomUUID();
  expect((await page.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId, commandId: randomUUID() } })).ok()).toBe(true);
  await page.goto(`${baseURL}/?room=${sessionId}`);
  await openHostFold(page, 'Shared screen & invite');
  await page.getByRole('button', { name: 'Create display link' }).click();
  const displayHref = await page.getByRole('link', { name: 'Open shared display' }).getAttribute('href');
  await closeHostFold(page);
  const screenContext = await browser.newContext();
  try {
    const display = await screenContext.newPage();
    await display.goto(displayHref!);
    const track = (id: string) => display.locator(`audio[src="/api/media/${id}"]`);
    const volume = (id: string) => track(id).evaluate(element => Math.round((element as HTMLAudioElement).volume * 100));
    await expect(track(background)).toHaveCount(1);
    await expect(track(sceneSong)).toHaveCount(0);
    const start = display.getByRole('button', { name: 'Start the music' });
    await expect.poll(async () => await start.isVisible() || await track(background).evaluate(element => !(element as HTMLAudioElement).paused)).toBe(true);
    if (await start.isVisible()) await start.click();
    let controls = await openHostMusic(page);
    await expect(controls).toContainText('on the shared screen');
    await expect(controls.getByRole('slider', { name: 'Track position' })).toBeVisible();
    await expect.poll(async () => Number(await controls.getByRole('slider', { name: 'Track position' }).inputValue())).toBeGreaterThan(1);
    await controls.screenshot({ path: testInfo.outputPath('host-music-controls.png') });
    const desktop = page.viewportSize()!;
    await page.setViewportSize({ width: 375, height: 750 });
    expect(await controls.evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
    await controls.screenshot({ path: testInfo.outputPath('host-music-controls-narrow.png') });
    await page.setViewportSize(desktop);
    await closeHostMusic(page);
    await expect(page.locator('audio[aria-hidden=true]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Start the game' }).click();
    await expect(page.getByRole('button', { name: 'Start the round' })).toBeVisible();
    await expect(track(sceneSong)).toHaveCount(0);
    await page.getByRole('button', { name: 'Start the round' }).click();
    await expect.poll(async () => {
      const backgroundLevel = await volume(background);
      return backgroundLevel > 31 && backgroundLevel < 57;
    }, { intervals: [50, 50, 100] }).toBe(true);
    await expect.poll(() => volume(background)).toBe(24);
    await expect.poll(() => volume(sceneSong)).toBe(48);
    expect(await track(sceneSong).evaluate(element => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(2);

    const settingsPath = `${baseURL}/api/rooms/${sessionId}/settings`;
    await openHostFold(page, 'Room settings', 'Sounds & music');
    const settings = page.getByRole('dialog', { name: 'Room settings' });
    const revealSound = settings.getByRole('combobox', { name: /Reveal sound/ });
    await expect(revealSound).toHaveValue('percussion');
    await settings.getByRole('combobox', { name: /Round end sound/ }).selectOption('ding');
    await settings.getByRole('button', { name: 'Preview Round end sound' }).click();
    await revealSound.selectOption('off');
    await expect(revealSound).toHaveValue('off');
    await expect(settings.getByRole('button', { name: 'Preview Reveal sound' })).toBeDisabled();
    const roundSounds = settings.getByRole('group', { name: 'Round sounds' });
    const winnerSound = roundSounds.getByRole('combobox', { name: 'Winner sound' });
    const savedCue = page.waitForResponse(response => response.url() === settingsPath && response.request().method() === 'POST' && response.ok());
    const uploadCue = page.waitForEvent('filechooser');
    await winnerSound.selectOption('upload');
    await (await uploadCue).setFiles({ name: 'Final bell.wav', mimeType: 'audio/wav', buffer: audibleWav(.4) });
    await savedCue;
    await expect(winnerSound.locator('option:checked')).toHaveText('Final bell');
    const winnerSoundId = await winnerSound.inputValue();
    const previewDownload = page.waitForResponse(response => response.url().endsWith(`/api/media/${winnerSoundId}`) && response.ok());
    await roundSounds.getByRole('button', { name: 'Preview Winner sound' }).click();
    await previewDownload;
    const removal = await page.request.post(`${baseURL}/api/host/media/${winnerSoundId}/remove`, { headers });
    expect(await removal.json()).toMatchObject({ ok: false, error: { code: 'MEDIA_IN_USE' } });
    const revealLabel = roundSounds.locator('label').filter({ hasText: 'Reveal sound' });
    expect((await revealLabel.boundingBox())!.x).toBeLessThan((await revealSound.boundingBox())!.x);
    await roundSounds.screenshot({ path: testInfo.outputPath('round-sounds.png') });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 375, height: 760 });
    expect(await roundSounds.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    await roundSounds.screenshot({ path: testInfo.outputPath('round-sounds-dark.png') });
    await page.setViewportSize(desktop);
    await page.emulateMedia({ colorScheme: 'light' });
    await settings.getByText('Advanced mix', { exact: true }).click();
    await settings.locator('.audio-advanced').screenshot({ path: testInfo.outputPath('advanced-scene-mix.png') });
    const sceneVolume = settings.getByRole('slider', { name: /Scene song/ });
    await sceneVolume.focus();
    await sceneVolume.press('Home');
    await sceneVolume.press('ArrowRight');
    await settings.getByRole('button', { name: 'Apply mix' }).click();
    await expect.poll(() => volume(sceneSong)).toBe(1);
    await expect.poll(() => volume(background)).toBe(24);
    await closeHostFold(page);
    const rejected = await page.request.post(settingsPath, { headers, data: { musicMix: { stageRunId: randomUUID(), mix: null } } });
    expect(rejected.ok()).toBe(false);

    controls = await openHostMusic(page);
    await expect(controls.locator('.hmp-title')).toHaveText('Scene song');
    await controls.getByRole('button', { name: 'Pause music' }).click();
    await expect(track(background)).toHaveJSProperty('paused', true);
    await expect(track(sceneSong)).toHaveJSProperty('paused', true);
    await controls.getByRole('button', { name: 'Play music' }).click();
    await expect(track(sceneSong)).toHaveJSProperty('paused', false);
    await controls.getByText('Exact position', { exact: true }).click();
    await controls.getByRole('spinbutton', { name: 'Seconds' }).fill('24.75');
    await controls.getByRole('button', { name: 'Seek to' }).click();
    await expect(track(sceneSong)).toHaveCount(0);
    await expect.poll(() => volume(background)).toBe(60);
    await controls.getByRole('button', { name: 'Restart track' }).click();
    await expect(track(sceneSong)).toHaveJSProperty('paused', false);
    await closeHostMusic(page);
    await page.getByRole('button', { name: 'Close answers' }).click();
    await expect(track(sceneSong)).toHaveCount(1);
    await page.getByRole('button', { name: 'Reveal results' }).click();
    await expect(track(sceneSong)).toHaveCount(0);
    await expect.poll(() => volume(background)).toBe(60);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect.poll(() => track(sceneSong).evaluateAll(elements => (elements[0] as HTMLAudioElement | undefined)?.currentTime ?? 0)).toBeGreaterThanOrEqual(12);
    await expect(track(background)).toHaveCount(1);
    await expect.poll(() => track(background).evaluate(element => (element as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(7);
    await expect.poll(() => display.locator('audio').evaluateAll(elements => elements.filter(el => !el.paused && el.volume > 0).length), { intervals: [30, 50] }).toBe(2);
  } finally { await screenContext.close(); }
});
