import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { closeHostFold, closeRoundsByHand, openHostFold, openPhoneMenu, dashedCode, openRoomFor } from './helpers.js';

const ownerToken = process.env['LOCAL_OWNER_TOKEN'];
if (!ownerToken || process.env['NODE_ENV'] !== 'test') throw new Error('Dedicated E2E owner key required');

test('a player whose phone dies continues on a new phone, after the host approves', async ({ browser, baseURL }) => {
  const hostContext = await browser.newContext(); const host = await hostContext.newPage();
  const oldContext = await browser.newContext(); const oldPhone = await oldContext.newPage();
  const newContext = await browser.newContext({ viewport: { width: 390, height: 844 } }); const newPhone = await newContext.newPage();
  try {
    await host.goto(`${baseURL}/?host=1#owner=${ownerToken}`);
    await openRoomFor(host, 'First reliable game');
    const roomCode = (await host.getByRole('heading', { name: /^Room [A-Z2-9]{3}-[A-Z2-9]{3}$/ }).textContent())!.slice(5).replace('-', '');
    await closeRoundsByHand(host);
    await openHostFold(host, 'Room settings', 'Joining & invite');
    const ask = host.getByRole('switch', { name: 'Ask me before a new phone takes over a seat' });
    await expect(ask).not.toBeChecked();
    // The box reflects the saved room setting, so it ticks once the server has stored it.
    await ask.click();
    await expect(ask).toBeChecked();
    await closeHostFold(host);

    await oldPhone.goto(`${baseURL}/?code=${roomCode}`);
    await oldPhone.getByLabel('Your name').fill('Sam');
    await oldPhone.getByRole('button', { name: 'Join', exact: true }).click();
    await host.getByRole('button', { name: 'Start the game' }).click();
    await oldPhone.getByRole('radio', { name: 'Canberra', exact: true }).check();
    await oldPhone.getByRole('button', { name: 'Save answer', exact: true }).click();
    await expect(oldPhone.getByText('Your answer is in!')).toBeVisible();

    // While the old phone is connected, its seat is not offered.
    await newPhone.goto(`${baseURL}/?code=${roomCode}`);
    const signIn = newPhone.getByRole('button', { name: 'Have a personal key? Sign in' });
    // The personal key has its own page; “I don’t have a key” comes back to the link that opened it.
    await signIn.click();
    await expect(newPhone.getByRole('heading', { name: 'Sign in with your key' })).toBeVisible();
    await expect(newPhone.getByLabel('Personal key')).toBeFocused();
    expect(await newPhone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await newPhone.getByRole('button', { name: 'I don’t have a key' }).click();
    await expect(signIn).toBeFocused();
    await newPhone.getByRole('button', { name: 'Take over my seat' }).click();
    await expect(newPhone.getByRole('heading', { name: 'Which seat is yours?' })).toBeVisible();
    await expect(newPhone.getByText('No seat is free right now')).toBeVisible();
    // The battery dies.
    await oldContext.close();
    await openHostFold(host, 'Players');
    await expect(host.getByText('Sam · disconnected', { exact: false })).toBeVisible();
    await closeHostFold(host);
    await newPhone.getByRole('button', { name: 'Refresh seats' }).click();
    // The only free seat is picked already; the row says how long ago its phone left.
    await expect(newPhone.getByRole('radio', { name: /I am Sam/ })).toBeChecked();
    await expect(newPhone.getByText(/left (just now|\d+ min ago)/)).toBeVisible();
    await newPhone.getByRole('button', { name: 'Take over this seat' }).click();
    await expect(newPhone.getByText('Waiting for the host to approve taking over Sam’s seat…')).toBeVisible();
    expect((await new AxeBuilder({ page: newPhone }).analyze()).violations).toEqual([]);

    const requests = host.getByRole('region', { name: 'Seat requests' });
    await expect(requests).toContainText('A new phone wants Sam’s seat');
    expect((await new AxeBuilder({ page: host }).analyze()).violations).toEqual([]);
    await requests.getByRole('button', { name: 'Approve for Sam' }).click();
    await expect(requests).toHaveCount(0);

    await expect(newPhone.getByRole('heading', { name: `Room ${dashedCode(roomCode)}` })).toBeVisible();
    // The player list is behind the phone's bottom bar now.
    await (await openPhoneMenu(newPhone)).getByRole('button', { name: /^Players/ }).click();
    await expect(newPhone.getByRole('dialog', { name: /^Players/ })).toContainText('Sam (you)');
    await newPhone.keyboard.press('Escape');
    await expect(newPhone.getByText('Your answer is in!')).toBeVisible();
    await openHostFold(host, 'Players');
    await expect(host.getByText('Sam · connected', { exact: false })).toBeVisible();
    await newPhone.reload();
    await expect(newPhone.getByText('Your answer is in!')).toBeVisible();
    expect(await newPhone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { for (const context of [hostContext, newContext, oldContext]) await context.close().catch(() => undefined); }
});
