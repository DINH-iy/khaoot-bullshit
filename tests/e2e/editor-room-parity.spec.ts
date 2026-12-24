import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The editor's preview is the game's screen (owner, 13 Dec 2026): every scene is drawn the same in the editor's canvas
// and in a room, on the shared screen and on a phone. Each scene below is opened in both; the main text must sit in the
// same place at the same size (relative to the screen), and the room may show nothing the editor leaves out.
// PARITY_SHOTS=<folder> also saves editor | room pictures of each scene to look at.
const scenes = [
  { id: 'story', type: 'cutscene', title: 'The map', text: 'Long ago, three friends found a map under the floor of an old bakery.' },
  { id: 'spin', type: 'cutscene', title: 'Spin for a forfeit', text: 'The wheel decides.', spin: 'Forfeits' },
  { id: 'wrap', type: 'challenge', question: 'Wrap a present with one hand!\n\nSixty seconds, one hand each.', places: [3, 2, 1] },
  { id: 'draw', type: 'drawing', question: 'Draw the character.', phones: 'nothing' },
  { id: 'quiz', type: 'quiz', question: 'Capital of Australia?', answers: ['Canberra', 'Sydney', 'Perth'], correct: 'Canberra' },
  { id: 'slogan', type: 'writing', question: 'Write a slogan for socks.' },
  { id: 'pets', type: 'upload', question: 'Show us your pet', accept: ['pictures'] },
  { id: 'best', type: 'vote', votesOn: 'slogan', question: 'Best slogan?' },
  { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 2, how: 'random' },
  { id: 'race', type: 'minigame', question: 'Tap as fast as you can', game: 'tap-race' },
  { id: 'scores', type: 'scoreboard', title: 'Scores so far', show: 'players' },
] as const;
/** The scene's own text, as the editor's scene list names it. */
const sceneText = (scene: typeof scenes[number]) => 'text' in scene ? scene.text : 'question' in scene ? scene.question.split('\n')[0]! : scene.title;
/** The scene's main text: on the shared screen, and the one a phone may show. A minigame opens on the game kit's Ready
 * moment, which names the game; the scene's own text shows while playing (owner, 14 Dec 2026). */
const mainText = (scene: typeof scenes[number]) => scene.type === 'minigame' ? 'Tap race' : sceneText(scene);
const phoneText = (scene: typeof scenes[number]) => scene.type === 'cutscene' ? scene.title : mainText(scene);

interface Box { x: number; y: number; width: number; height: number; fontSize: number }
/** Where a text sits and how big it is, as shares of its screen's width (so a scaled canvas and a full screen compare). */
async function placed(screen: Locator, text: string): Promise<Box | null> {
  return screen.evaluate((root, wanted) => {
    const frame = root.getBoundingClientRect();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let best: Box | null = null; let area = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.includes(wanted)) continue;
      const element = node.parentElement!; const style = getComputedStyle(element);
      // The editor's canvas types in a textarea over a copy of the text laid out the same way (.canvas-text-anchor): that copy is measured.
      const mirror = element.closest('.canvas-text-anchor');
      // The canvas's top line is a drawn copy of the room's, hidden from screen readers there but on the screen (owner, 17 Dec 2026).
      const drawnHead = element.closest('.canvas-question-head');
      if (!mirror && (style.visibility === 'hidden' || element.closest('.visually-hidden') || (!drawnHead && element.closest('[aria-hidden="true"]')))) continue;
      // The text itself (not its element's box, which may be as wide as its column); the biggest one shown wins.
      const range = document.createRange(); range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter(rect => rect.width > 4 && rect.height > 4); if (!rects.length) continue;
      const left = Math.min(...rects.map(rect => rect.left)); const top = Math.min(...rects.map(rect => rect.top));
      const width = Math.max(...rects.map(rect => rect.right)) - left; const height = Math.max(...rects.map(rect => rect.bottom)) - top;
      if (width * height <= area) continue; area = width * height;
      best = { x: (left - frame.left) / frame.width, y: (top - frame.top) / frame.width, width: width / frame.width, height: height / frame.width,
        fontSize: parseFloat(style.fontSize) / frame.width };
    }
    return best;
  }, text);
}
const near = (a: number, b: number, share: number) => Math.abs(a - b) <= share;

test('the editor draws each scene as the room does, on the shared screen and on a phone', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'The shared screen and phone are separate contexts.');
  test.setTimeout(120_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Parity ${Date.now()}`, wheels: [{ title: 'Forfeits', entries: ['Sing a song', 'Tell a joke', 'Do a dance', 'Swap seats'], spinSeconds: 2 }], scenes });
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  const phoneContext = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const editorContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const shots = process.env['PARITY_SHOTS'];
  const problems: string[] = [];
  try {
    const screen = await screenContext.newPage(); const phone = await phoneContext.newPage(); const editor = await editorContext.newPage();
    const display = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${display}`);
    await phone.goto(`${baseURL}/?code=${code}`);
    await phone.getByLabel('Your name').fill('Ada');
    await phone.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(host.getByText('Ada · connected', { exact: false })).toBeVisible();
    await editor.goto(`${baseURL}/?host=1#owner=${token}`);
    await editor.goto(`${baseURL}/?edit=${gameId}&view=scene`);
    await host.getByRole('button', { name: 'Start the game' }).click();

    // The host's one step button (its shortcut key is a <kbd> inside, so its text starts with the step).
    const step = host.locator('.hr-primary:visible').first();
    for (const [at, scene] of scenes.entries()) {
      const main = mainText(scene);
      // Step the room on (close, reveal, next) until the shared screen shows this scene.
      for (let move = 0; at > 0 && move < 8 && !(await screen.getByText(main).first().isVisible()); move++) {
        await step.click(); await screen.waitForTimeout(700);
      }
      // A writing round gets an answer, for the vote to show it.
      if (scene.type === 'writing') { await phone.getByRole('textbox').first().fill('Socks: never alone.'); await phone.getByRole('button', { name: /^(Save|Send)$/ }).click(); }
      await expect(screen.getByText(main).first()).toBeVisible();
      await editor.locator('.scene-list').getByText('title' in scene ? scene.title : sceneText(scene), { exact: false }).first().click();
      const canvas = editor.locator('.tv-screen').first();
      await expect(canvas).toContainText(main);
      const roomScreen = screen.locator('.room-main').first();
      if (shots) {
        await canvas.screenshot({ path: `${shots}/${scene.id}-editor-screen.png` }); await screen.screenshot({ path: `${shots}/${scene.id}-room-screen.png` });
        const { writeFileSync } = await import('node:fs');
        writeFileSync(`${shots}/${scene.id}-room-screen.html`, await screen.evaluate(() => `${document.querySelector('main.room')?.className}\n${document.querySelector('main.room .room-grid')?.outerHTML ?? ''}`));
        writeFileSync(`${shots}/${scene.id}-room-phone.html`, await phone.evaluate(() => `${document.querySelector('main.room')?.className}\n${document.querySelector('main.room .room-grid')?.outerHTML ?? ''}`));
      }
      const [inEditor, inRoom] = [await placed(canvas, main), await placed(screen.locator('body'), main)];
      if (!inEditor || !inRoom) problems.push(`${scene.id}: the text is missing on the ${inEditor ? 'room' : 'editor'}'s shared screen`);
      else if (!near(inEditor.fontSize, inRoom.fontSize, 0.004) || !near(inEditor.y, inRoom.y, 0.04) || !near(inEditor.x, inRoom.x, 0.04))
        problems.push(`${scene.id}: shared screen text differs: editor ${JSON.stringify(inEditor)} room ${JSON.stringify(inRoom)}`);
      // A quiz's answers (owner, 14 Dec 2026: they were bigger and wider in the room): the same size and place.
      if (scene.type === 'quiz') for (const answer of scene.answers) {
        const [tileEditor, tileRoom] = [await placed(canvas, answer), await placed(screen.locator('body'), answer)];
        if (!tileEditor || !tileRoom) problems.push(`${scene.id}: answer “${answer}” is missing on the ${tileEditor ? 'room' : 'editor'}'s shared screen`);
        else if (!near(tileEditor.fontSize, tileRoom.fontSize, 0.003) || !near(tileEditor.y, tileRoom.y, 0.03) || !near(tileEditor.x, tileRoom.x, 0.03))
          problems.push(`${scene.id}: answer “${answer}” differs: editor ${JSON.stringify(tileEditor)} room ${JSON.stringify(tileRoom)}`);
      }
      // A scene that spins a wheel: before the spin, the wheel stands still under the title, the same size and place.
      if ('spin' in scene) {
        const wheelOf = (root: Locator) => root.evaluate(frame => {
          const box = frame.getBoundingClientRect(); const disc = frame.querySelector('.wheel-disc')?.getBoundingClientRect();
          return disc ? { x: (disc.left - box.left) / box.width, y: (disc.top - box.top) / box.width, size: disc.width / box.width } : null;
        });
        const [wheelEditor, wheelRoom] = [await wheelOf(canvas), await wheelOf(screen.locator('body'))];
        if (!wheelEditor || !wheelRoom) problems.push(`${scene.id}: the wheel is missing on the ${wheelEditor ? 'room' : 'editor'}'s shared screen`);
        else if (!near(wheelEditor.size, wheelRoom.size, 0.02) || !near(wheelEditor.x, wheelRoom.x, 0.03) || !near(wheelEditor.y, wheelRoom.y, 0.03))
          problems.push(`${scene.id}: the wheel differs: editor ${JSON.stringify(wheelEditor)} room ${JSON.stringify(wheelRoom)}`);
      }
      void roomScreen;

      await editor.getByRole('button', { name: 'Phone', exact: true }).first().click();
      const editorPhone = editor.locator('.phone-screen').first();
      await expect(editorPhone).toBeVisible();
      if (shots) { await editorPhone.screenshot({ path: `${shots}/${scene.id}-editor-phone.png` }); await phone.screenshot({ path: `${shots}/${scene.id}-room-phone.png` }); }
      const phoneMain = phoneText(scene);
      const onEditorPhone = await placed(editorPhone, phoneMain);
      // The room's phone can be a moment behind the shared screen (it failed once in three runs, 17 Dec 2026): when the
      // editor's phone shows the text, give the phone a few seconds to catch up before calling it missing.
      let onPhone = await placed(phone.locator('body'), phoneMain);
      for (let wait = 0; onEditorPhone && !onPhone && wait < 10; wait++) { await phone.waitForTimeout(500); onPhone = await placed(phone.locator('body'), phoneMain); }
      if (Boolean(onEditorPhone) !== Boolean(onPhone)) problems.push(`${scene.id}: the phone ${onPhone ? 'shows' : 'hides'} “${phoneMain}”, the editor's phone ${onEditorPhone ? 'shows' : 'hides'} it`);
      for (const note of ['Look at the screen']) {
        const [inE, inR] = [await editorPhone.getByText(note).count(), await phone.getByText(note).count()];
        if (Boolean(inE) !== Boolean(inR)) problems.push(`${scene.id}: “${note}” on ${inR ? 'the phone only' : "the editor's phone only"}`);
      }
      // A drawing round: the square to draw on fills the room left, and nothing covers its tools. (Its size is not compared:
      // the editor's phone keeps the model's notch and home bar, which the test's phone has not.)
      if (scene.type === 'drawing') {
        const overlap = await editorPhone.evaluate(root => { const tools = root.querySelector('.drawing-tools')?.getBoundingClientRect(); const send = root.querySelector('.drawing-send')?.getBoundingClientRect();
          return Boolean(tools && send && send.top < tools.bottom - 1); });
        if (overlap) problems.push(`${scene.id}: Send drawing covers the drawing tools on the editor's phone`);
      }
      await editor.getByRole('button', { name: 'Shared screen', exact: true }).first().click();
    }
  } finally {
    await screenContext.close(); await phoneContext.close(); await editorContext.close();
  }
  expect(problems).toEqual([]);
});
