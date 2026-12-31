import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeRoundsByHand, expectPhoneScores, openRoomFor, confirmTeams, openSceneSetting } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('the host adjusts proposed teams, a captain answers for the team, and team rounds alternate with solo and re-picked teams', async ({ browser, baseURL }) => {
  const contexts = await Promise.all(Array.from({ length: 4 }, () => browser.newContext()));
  const [host, ada, ben, cleo] = await Promise.all(contexts.map(context => context.newPage())) as [Page, Page, Page, Page];
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await openRoomFor(host, 'Team party');
    const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);
    for (const [phone, name] of [[ada, 'Ada'], [ben, 'Ben'], [cleo, 'Cleo']] as const) {
      await phone.goto(`${baseURL}/?code=${roomCode}`);
      await phone.getByLabel('Your name').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(host.getByText(`${name} · connected`, { exact: false })).toBeAttached(); // attached: a phone-sized host keeps the list behind the Players button
    }
    await host.getByRole('button', { name: 'Start the game' }).click();

    // A random proposal appears everywhere; nobody can answer yet.
    await expect(ada.getByRole('region', { name: 'Team forming' })).toContainText('The teams were drawn');
    await expect(ada.getByText('Answers open once the host starts the round')).toBeVisible();
    // The Pick teams scene: a coloured column per team. The host taps a player, then the team to put them in.
    const forming = host.getByRole('region', { name: 'Team forming' });
    for (const [name, team] of [['Ada', 'Red'], ['Ben', 'Red'], ['Cleo', 'Blue']] as const) {
      await forming.getByRole('button', { name: new RegExp(`^${name}`) }).click();
      const put = forming.getByRole('button', { name: `Put ${name} in ${team}` });
      if (await put.count()) await put.click(); else await forming.getByRole('button', { name: new RegExp(`^${name}`) }).click();
      await expect(forming.locator('.team-column').filter({ has: host.getByRole('textbox', { name: `Name of team ${team}` }) })).toContainText(name);
    }
    // Captains can be elected instead: the host switches, and teammates vote on their phones.
    await forming.getByRole('button', { name: 'Elected', exact: true }).click();
    await expect(ben.getByText('Vote for your captain: tap a teammate.')).toBeVisible();
    // A captain vote reads what it shows: the teammate's name and their votes (no own vote for yourself).
    await expect(ben.locator('.tp-vote').filter({ hasText: 'Ben' })).toHaveCount(0);
    await ben.locator('.tp-vote').filter({ hasText: 'Ada' }).click();
    await expect(ben.getByText('You vote for Ada.', { exact: false })).toBeVisible();
    await expect(forming).toContainText('captain: Ada');
    await expect(forming.getByLabel('1 votes')).toBeVisible();
    if (process.env['TEAM_SHOTS']) { await ben.setViewportSize({ width: 390, height: 844 }); await ben.screenshot({ path: `${process.env['TEAM_SHOTS']}/phone-vote.png` }); await forming.screenshot({ path: `${process.env['TEAM_SHOTS']}/host-elected.png` }); }
    // Back to assigned: the votes are gone and the host names the captain.
    await forming.getByRole('button', { name: 'Assigned', exact: true }).click();
    await expect(ben.getByText('Vote for your captain: tap a teammate.')).toHaveCount(0);
    await forming.getByRole('button', { name: /^Ada/ }).click();
    await forming.getByRole('button', { name: 'Make Ada captain' }).click();
    await expect(forming).toContainText('captain: Ada');
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
    expect((await new AxeBuilder({ page: ada }).analyze()).violations).toEqual([]);
    // Red picks its winning celebration on a phone.
    // On a small phone the whole sheet fits one screen.
    await ben.setViewportSize({ width: 375, height: 667 });
    await ben.getByRole('button', { name: 'Our celebration' }).click();
    const sheet = ben.getByRole('dialog', { name: 'Our celebration' });
    await sheet.getByRole('radio', { name: '🚀' }).click();
    await sheet.getByLabel('Cheer', { exact: true }).fill('GO RED');
    // One "+" tile for an own emoji: typed once, it shows on the tile and is chosen.
    await sheet.getByRole('radio', { name: 'Our own emoji' }).click();
    await sheet.getByLabel('Type or paste an emoji').fill('🦖');
    await sheet.getByRole('button', { name: 'OK' }).click();
    await expect(sheet.getByRole('radio', { name: 'Our own emoji: 🦖' })).toHaveAttribute('aria-checked', 'true');
    await sheet.getByRole('radio', { name: '🚀' }).click();
    // A team can also upload its own sound (a short recording); it then plays instead of the game's sounds.
    await sheet.locator('input[type=file]').setInputFiles({ name: 'cheer.mp3', mimeType: 'audio/mpeg', buffer: Buffer.concat([Buffer.from('ID3'), Buffer.alloc(400, 1)]) });
    await expect(sheet.getByRole('radio', { name: 'Our own sound' })).toHaveAttribute('aria-checked', 'true');
    const fits = await sheet.evaluate(element => { const box = element.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight + 1 && [element, ...element.querySelectorAll('*')].every(node => node.scrollHeight <= node.clientHeight + 1 || getComputedStyle(node).overflowY === 'visible' || getComputedStyle(node).overflowY === 'hidden'); });
    expect(fits).toBe(true);
    if (process.env['TEAM_SHOTS']) await ben.screenshot({ path: `${process.env['TEAM_SHOTS']}/own-sound.png` });
    await sheet.getByRole('radio', { name: 'Air horn' }).click();
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(host.getByRole('region', { name: 'Team forming' }).locator('.team-celebration-summary')).toContainText('🚀 GO RED');
    await ben.setViewportSize({ width: 1280, height: 720 });
    await confirmTeams(host);

    // A player's team is in the line at the top (page 50): its letter (or celebration) in its colour and its name; the (i) says who is in it.
    // Red picked 🚀 as its celebration above, so that takes the letter's place.
    await expect(ada.locator('.phone-line .phone-line-mark.is-team')).toHaveText('🚀');
    // The rounds are played by captains: Ada's line says she answers for the team.
    await expect(ada.locator('.phone-line .phone-line-sub')).toHaveText('You answer');
    await ada.getByRole('button', { name: 'About this round' }).click();
    await expect(ada.getByRole('dialog', { name: 'About this round' })).toContainText('You are in Red with Ben. Captain: you.');
    await ada.keyboard.press('Escape');
    // The teams are set: the host moves on to the first round, played in them.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(ben.getByRole('status', { name: 'Ada is choosing for Red' })).toBeVisible();
    await expect(ben.getByRole('button', { name: /^(Save|Send)$/ })).toHaveCount(0);
    await expect(ada.getByRole('timer', { name: 'Time left' })).toHaveText(/^\d+:\d\d$/);
    // The captain's line says so; a teammate's line names the captain.
    await expect(ada.locator('.phone-line-sub')).toHaveText('You answer');
    await expect(ben.locator('.phone-line-sub')).toHaveText('Ada answers');
    await ada.getByRole('radio', { name: 'Nile', exact: true }).check();
    await ada.getByRole('button', { name: /^(Save|Send)$/ }).click();
    // The teammate sees who answered what for the team (board QPhone_memberIn).
    await expect(ben.getByText(/Ada answered (Nile )?for Red/)).toBeVisible();
    await cleo.getByRole('radio', { name: 'Amazon', exact: true }).check();
    await cleo.getByRole('button', { name: /^(Save|Send)$/ }).click();
    await host.getByRole('button', { name: 'Close answers' }).click();
    await host.getByRole('button', { name: 'Reveal results' }).click();
    await expect(ben.getByRole('region', { name: 'Round results' })).toContainText('Red got it');
    // Red won the round: its celebration shows on the host's screen (no shared screen here) and on Red's phones.
    await expect(host.locator('.team-celebration')).toContainText('Red wins!');
    await expect(host.locator('.team-celebration')).toContainText('GO RED');
    await expect(ben.locator('.team-celebration')).toContainText('Red win the round!');
    await expect(cleo.locator('.team-celebration')).toHaveCount(0);
    if (process.env['TEAM_SHOTS']) await host.screenshot({ path: `${process.env['TEAM_SHOTS']}/celebration.png` });
    // "both": Red gets 10 and so do Ada and Ben.
    await expectPhoneScores(ben, 'Red10', 'Teams');
    await expectPhoneScores(ben, 'Ben (you)10');
    expect((await new AxeBuilder({ page: ben }).analyze()).violations).toEqual([]);

    // Solo override: no teams, everybody answers for themselves.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(ben.getByRole('radio', { name: '8', exact: true })).toBeVisible();
    await expect(ben.locator('.phone-line-mark.is-team')).toHaveCount(0);
    await host.getByRole('button', { name: 'Close answers' }).click();
    // The host's one button goes close → reveal → next.
    await host.getByRole('button', { name: 'Reveal results' }).click();

    // One against the rest, for this round only, judged per side.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    const oneVsRest = host.getByRole('region', { name: 'Team forming' });
    await expect(oneVsRest).toContainText('Teams for this round');
    await expect(oneVsRest.getByRole('textbox', { name: 'Name of team Soloist' })).toBeVisible();
    await expect(oneVsRest).toContainText('1 of 1');
    await confirmTeams(host);
    await host.getByRole('button', { name: 'Close answers' }).click();
    // The Round tab's judging tool (page 40): open Soloist's row, type the points, Give.
    const judging = host.getByRole('region', { name: 'Give points' });
    const soloist = judging.locator('.rt-row', { hasText: 'Soloist' });
    await soloist.locator('.rt-row-who').click();
    await judging.getByLabel('Points for Soloist').fill('30');
    await soloist.getByRole('button', { name: 'Give', exact: true }).click();
    await expect(soloist.locator('.rt-chip-ok')).toContainText('+30');
    await host.getByRole('button', { name: 'Reveal results' }).click();

    // Players pick new teams themselves.
    await host.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(cleo.getByRole('region', { name: 'Team forming' })).toContainText('Join a team');
    await cleo.getByRole('button', { name: 'Join Red' }).click();
    await expect(cleo.getByRole('button', { name: 'You are in Red' })).toBeVisible();
    await ada.getByRole('button', { name: 'Join Blue' }).click();
    await ben.getByRole('button', { name: 'Join Blue' }).click();
    const blue = host.getByRole('region', { name: 'Team forming' }).locator('.team-column').filter({ has: host.getByRole('textbox', { name: 'Name of team Blue' }) });
    await expect(blue).toContainText('Ada'); await expect(blue).toContainText('Ben');
    await confirmTeams(host);
    // Cleo is Red on her own, so she is its captain: her line says she answers.
    await expect(cleo.locator('.phone-line-sub')).toHaveText('You answer');
    for (const page of [host, ada]) expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { for (const context of contexts) await context.close().catch(() => undefined); }
});

// The owner (31 Dec 2026): the setting was hidden on a game's only Pick teams scene, so its teams always started from zero.
test('the first Pick teams scene can add up its members’ own scores', async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== 'desktop-chrome', 'A desktop editor.');
  await page.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
  await expect(page.getByRole('heading', { name: 'Built-in games' })).toBeVisible();
  const gameId = randomUUID(); const headers = { 'x-party-request': '1', origin: baseURL! };
  const text = JSON.stringify({ title: `Team scores ${Date.now()}`, scenes: [{ id: 'teams', type: 'pick-teams', title: 'Pick', teams: 2, follow: true }, { id: 'board', type: 'scoreboard', title: 'Scores', show: 'teams' }] });
  const made = await page.request.post(`${baseURL}/api/host/games/import`, { headers, data: { gameId, text } }); expect(made.ok(), await made.text()).toBe(true);
  await page.goto(`${baseURL}/?edit=${gameId}&view=scene`);
  await openSceneSetting(page, 'carryover');
  const scores = page.locator('.scene-props').getByRole('radiogroup', { name: 'Team scores' });
  // Nothing to keep or share out yet: these are the first teams.
  await expect(scores.getByRole('radio')).toHaveCount(3);
  await expect(scores.getByRole('radio', { name: 'Start from zero' })).toBeChecked();
  await scores.getByRole('radio', { name: 'Add up the members’ scores' }).click();
  await expect.poll(async () => JSON.stringify((await (await page.request.get(`${baseURL}/api/host/games/${gameId}`, { headers })).json()).data)).toContain('"carryover":"members"');
});
