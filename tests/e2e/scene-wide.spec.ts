import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('desktop scene fits the stage with steps and edited swamp titles', async ({page, baseURL}) => {
  test.skip(test.info().project.name !== 'desktop-chrome');
  const token = process.env['LOCAL_OWNER_TOKEN'];
  if (!token || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');
  await page.goto(`${baseURL}/?host=1#owner=${token}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  for (const scene of [
    { type: 'info', title: 'Rad van fortuin!', text: 'Wie moet er drinken?', spin: 'Wheel' },
    { type: 'challenge', question: 'Cocktail ronde!\n\nJullie worden beoordeeld op naam, presentatie, smaak en het geheel.', criteria: { Naam: 3, Presentatie: 3, Smaak: 3, Geheel: 3 } },
    { type: 'round', graphic: 'swamp', number: false, name: 'De finale', text: 'Beantwoord de vragen!' },
  ]) {
    const gameId = randomUUID();
    const wheels = scene.type === 'info' ? [{ title: 'Wheel', entries: [
      'Iedereen drinkt 3 slokken', 'Team dat als laatste staat mag 5 slokken uitdelen',
      'Host mag 3 shots uitdelen', 'Iedereen die zwart draagt neemt 2 slokken',
      'Iedereen mag kiezen met iemand die een beurt overslaat', '{player} neemt een shot!',
    ] }] : undefined;
    const text = JSON.stringify({ wheels, title: 'Wide ' + gameId.slice(0,8), scenes: [{ id: 'start', ...scene }] });
    expect((await page.request.post(`${baseURL}/api/host/games/import`, {headers: {'x-party-request':'1',origin:baseURL!},data:{gameId,text}})).ok()).toBe(true);
    await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
    const board = page.locator('.scene-stage > .preview > .tv > .tv-screen');
    await expect(board).toBeVisible();
    for (const [width,height] of [[3440,1440],[3840,2160],[2560,1080],[1920,920],[1440,900],[1280,720]] as const) {
      await page.setViewportSize({width,height});
      await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
      const result = await board.evaluate(el => {
        const stage = el.closest<HTMLElement>('.scene-stage')!;
        const r = el.getBoundingClientRect();
        const field = el.querySelector('.round-intro-words textarea');
        return {overflow: stage.scrollHeight-stage.clientHeight, width:r.width, height:r.height,
          top:r.top, bottom:r.bottom, steps:stage.querySelector('.step-strip')?.getBoundingClientRect().bottom,
          fill:field && getComputedStyle(field).webkitTextFillColor, spacing:field && getComputedStyle(field).letterSpacing};
      });
      if (scene.type === 'info') {
        const wheel = board.locator('.canvas-wheel');
        await expect(wheel).toBeVisible();
        const rect = await wheel.boundingBox();
        expect.soft(rect!.y + rect!.height).toBeLessThanOrEqual(result.bottom + 1);
        const sizes = await wheel.locator('.wheel-label i').evaluateAll(nodes => nodes.map(node => parseFloat(getComputedStyle(node).fontSize)));
        expect.soft(Math.min(...sizes)).toBeGreaterThan(rect!.width * .03);
      }
      if (scene.type === 'challenge') {
        const input = board.locator('textarea').first();
        await expect(input).toBeAttached();
        expect.soft(await input.evaluate(field => field.scrollHeight - field.clientHeight), 'text height at ' + width).toBeLessThanOrEqual(1);
      }
      if (process.env['WIDE_OUT'] && width === 2560) {
        await board.screenshot({ path: process.env['WIDE_OUT'] + '/' + scene.type + '.png' });
        await page.screenshot({ path: process.env['WIDE_OUT'] + '/' + scene.type + '-full.png' });
      }
      expect.soft(result.overflow).toBeLessThanOrEqual(1);
      expect.soft(result.top).toBeGreaterThanOrEqual(0);
      expect.soft(result.steps ?? result.bottom).toBeLessThanOrEqual(height);
      expect.soft(Math.abs(result.height-result.width*9/16)).toBeLessThan(2);
      if (scene.type==='round') {
        expect.soft(result.fill).toBe('rgba(0, 0, 0, 0)');
        expect.soft(parseFloat(result.spacing!)).toBeGreaterThan(0);
      }
    }
  }
});
