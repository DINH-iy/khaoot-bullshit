import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { closeRoundsByHand } from './helpers.js';

const token = process.env['LOCAL_OWNER_TOKEN'];
if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

// The owner's Cocktail ronde (review of 13 Dec 2026): a team challenge whose long text ran over the team boxes and the
// title. On the shared screen the challenge's text keeps to its own room: never over the head line (the round's chip,
// the team chips, the clock), never over the slim chips at the bottom (points, categories), never off the screen;
// while the challenge runs and once it is closed.
const TEXT = 'Cocktail ronde\n\nMaak met je team de lekkerste cocktail van wat er op tafel staat. Geef hem een naam, presenteer hem aan de jury en laat iedereen proeven. '
  + 'Let op: de jury let op de naam, de presentatie en de smaak. Jullie hebben tien minuten, daarna gaan de glazen naar voren.\n\n'
  // Long enough that it only fits smaller than the author's size: the screen shrinks it, never lets it run over.
  + 'Regels: alleen wat op tafel staat, geen telefoons, en elk team proeft zijn eigen cocktail eerst. Wie morst, ruimt op. '
  + 'De winnaar kiest de muziek voor de volgende ronde en mag het recept voorlezen aan de hele zaal, met gevoel en met pauzes.';
const criteria = { Naam: 3, Presentatie: 5, Smaak: 10 };

/** Where the challenge's text overlaps another part of the screen, or leaves it; empty when it keeps to its room. */
async function clashes(screen: Page): Promise<string[]> {
  return screen.evaluate(wanted => {
    const box = (rect: DOMRect) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom });
    const meets = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    // The text as drawn: every line of every text node of the challenge's words.
    const lines: ReturnType<typeof box>[] = [];
    const walker = document.createTreeWalker(document.querySelector('main.room')!, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement!;
      if (!node.textContent?.trim() || !wanted.some(word => node!.textContent!.includes(word)) || element.closest('.visually-hidden, [aria-hidden="true"]')) continue;
      if (getComputedStyle(element).visibility === 'hidden') continue;
      const range = document.createRange(); range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 2 && rect.height > 2) lines.push(box(rect));
    }
    if (!lines.length) return ['the challenge text is not on the screen'];
    const parts = [...document.querySelectorAll('.q-screen-head > *, .q-screen-head > * > *, .q-challenge-strip > *')].filter(element => {
      const style = getComputedStyle(element); return style.display !== 'none' && style.visibility !== 'hidden' && element.getBoundingClientRect().width > 0;
    });
    const found: string[] = [];
    for (const line of lines) {
      if (line.top < 0 || line.left < 0 || line.bottom > innerHeight + 1 || line.right > innerWidth + 1) found.push(`a line leaves the screen at ${JSON.stringify(line)}`);
      for (const part of parts) if (meets(line, box(part.getBoundingClientRect()))) found.push(`a line runs over ${part.className || part.tagName}`);
    }
    return [...new Set(found)];
  }, ['Cocktail ronde', 'lekkerste cocktail', 'glazen naar voren']);
}

test('a long team challenge keeps its text clear of the head line and the chips on the shared screen', async ({ page: host, browser, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'Host, shared screen and phones are separate contexts.');
  test.setTimeout(120_000);
  await host.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(host.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const roomId = randomUUID();
  const games = `${baseURL}/api/host/games`; const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Cocktail ronde ${Date.now()}`, scenes: [
    { id: 'teams', type: 'pick-teams', title: 'Pick your teams', teams: 2, how: 'random', follow: true },
    { id: 'mix', type: 'challenge', question: TEXT, criteria }] });
  expect((await host.request.post(`${games}/import`, { headers, data: { gameId, text } })).ok()).toBe(true);
  const draft = (await (await host.request.get(`${games}/${gameId}`, { headers })).json()).data;
  expect((await host.request.post(`${games}/${gameId}/publish`, { headers, data: { expectedRevision: draft.revision } })).ok()).toBe(true);
  expect((await host.request.post(`${baseURL}/api/host/rooms`, { headers, data: { gameId, sessionId: roomId, commandId: randomUUID() } })).ok()).toBe(true);
  await host.goto(`${baseURL}/?room=${roomId}`);
  const code = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
  await closeRoundsByHand(host);

  const contexts = [];
  try {
    const screenContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' }); contexts.push(screenContext);
    const screen = await screenContext.newPage();
    const display = (await (await host.request.post(`${baseURL}/api/rooms/${roomId}/display`, { headers, data: {} })).json()).data.token;
    await screen.goto(`${baseURL}/?room=${roomId}&display=1#access=${display}`);
    for (const name of ['Ada', 'Bo', 'Cas', 'Dewi']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }); contexts.push(context);
      const phone = await context.newPage();
      await phone.goto(`${baseURL}/?code=${code}`);
      await phone.getByLabel('Your name').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeVisible();
    }
    await host.getByRole('button', { name: 'Start the game' }).click();
    // Through Pick teams (start with the teams, then on) to the challenge.
    const step = host.locator('.hr-primary:visible').first();
    for (let move = 0; move < 6 && !(await screen.getByText('lekkerste cocktail', { exact: false }).first().isVisible()); move++) {
      await step.click(); await screen.waitForTimeout(800);
    }
    await expect(screen.getByRole('list', { name: 'Judging categories' }).first()).toContainText('Smaak');
    await expect(screen.getByRole('list', { name: 'Teams' }).first()).toBeVisible();
    await screen.waitForTimeout(600);
    await screen.screenshot({ path: test.info().outputPath('challenge-open.png') });
    expect(await clashes(screen)).toEqual([]);

    await host.getByRole('button', { name: 'Close answers' }).click();
    await screen.waitForTimeout(800);
    await screen.screenshot({ path: test.info().outputPath('challenge-closed.png') });
    expect(await clashes(screen)).toEqual([]);
  } finally {
    for (const context of contexts) await context.close();
  }
});
