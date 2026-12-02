import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The shared components (apps/web/src/ui/) on their page, as on canvas page 00.
test('the shared components work by keyboard, close back to their opener, undo, and pass the accessibility scan', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chrome', 'One run is enough; the phone sheet is checked below.');
  await page.goto('/?components');
  const light = page.getByRole('region', { name: 'Light' });
  await expect(light.getByRole('heading', { name: 'Light' })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Segmented: arrow keys move the choice, one tab stop.
  const cards = light.getByRole('radiogroup', { name: 'Result cards' });
  await cards.getByRole('radio', { name: 'I advance' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(cards.getByRole('radio', { name: 'Timed' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Home');
  await expect(cards.getByRole('radio', { name: 'All at once' })).toBeFocused();

  // Switch and a locked switch.
  const scores = light.getByRole('switch', { name: 'Players see the scores' });
  await scores.click(); await expect(scores).toHaveAttribute('aria-checked', 'false');
  await expect(light.getByRole('switch', { name: 'End round soon after everyone answered' })).toBeDisabled();

  // Stepper: limits and typing.
  const quick = light.getByRole('textbox', { name: 'Quick time button adds' });
  await quick.fill('999'); await quick.press('Enter');
  await expect(quick).toHaveValue('300');
  await expect(light.getByRole('button', { name: 'More', exact: true })).toBeDisabled();

  // Dialog: Esc closes it and focus goes back to the button that opened it.
  const open = light.getByRole('button', { name: 'Open dialog' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Room settings' });
  await expect(dialog.getByRole('heading', { name: 'Room settings' })).toBeFocused();
  await dialog.getByRole('tab', { name: 'Host tools' }).click();
  await expect(dialog.getByRole('tab', { name: 'Host tools' })).toHaveAttribute('aria-selected', 'true');
  // Scanned once its fade-in has finished (half-faded colours would fail the contrast check).
  await page.locator('.ui-scrim').evaluate(scrim => Promise.all(scrim.getAnimations({ subtree: true }).map(animation => animation.finished)));
  expect((await new AxeBuilder({ page }).include('.ui-dialog').analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();

  // Undo toast: Undo takes the action back.
  await light.getByRole('button', { name: 'Show an Undo toast' }).click();
  const toast = page.locator('.ui-toast-stack').getByRole('status').filter({ hasText: 'Noor removed from the room' });
  await toast.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.ui-toast-stack').getByRole('status').filter({ hasText: 'Noor is back' })).toBeVisible();
});

test('on a phone the dialog is a bottom sheet with full-width actions and the page never scrolls sideways', async ({ page }, info) => {
  test.skip(info.project.name !== 'android-chrome', 'Phone layout.');
  await page.goto('/?components');
  await page.getByRole('region', { name: 'Light' }).getByRole('button', { name: 'Open phone sheet' }).click();
  const sheet = page.getByRole('dialog', { name: 'Room settings' });
  const box = (await sheet.boundingBox())!; const viewport = page.viewportSize()!;
  expect(Math.round(box.x)).toBe(0); expect(Math.round(box.width)).toBe(viewport.width);
  expect(Math.round(box.y + box.height)).toBe(viewport.height);
  const done = (await sheet.getByRole('button', { name: 'Done' }).boundingBox())!;
  expect(done.width).toBeGreaterThan(viewport.width * .8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('motion: dropdowns grow from their button, copy turns into a check, numbers count up', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'desktop-chrome', 'Desktop pointer.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/?components');
  const light = page.getByRole('region', { name: 'Light' });
  const dropdown = light.getByRole('combobox', { name: 'Result cards' }).last();
  await dropdown.click();
  const list = page.getByRole('listbox');
  await expect(list).toHaveClass(/ui-pop-in/);
  await expect(list).toHaveCSS('transform-origin', /^\d+px 0px$/);
  await expect(dropdown.locator('svg')).toHaveCSS('rotate', '180deg');
  await page.keyboard.press('Escape');

  await light.getByRole('button', { name: 'Copy room code' }).click();
  await expect(light.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('KX7Q2M');
  await expect(light.getByRole('button', { name: 'Copy room code' })).toBeVisible();

  await light.getByRole('button', { name: '+850 points' }).click();
  await expect(light.locator('.components-points')).toHaveText('2050');
});

test('motion: a phone sheet follows a drag down and closes past a third', async ({ page }, info) => {
  test.skip(info.project.name !== 'android-chrome', 'Touch sheet.');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?components');
  const open = page.getByRole('region', { name: 'Light' }).getByRole('button', { name: 'Open phone sheet' });
  const sheet = page.getByRole('dialog', { name: 'Room settings' });
  const dragHeader = async (distance: number) => {
    const head = (await sheet.locator('.ui-dialog-head').boundingBox())!;
    await page.mouse.move(head.x + 20, head.y + 10); await page.mouse.down();
    await page.mouse.move(head.x + 20, head.y + 10 + distance, { steps: 8 }); await page.mouse.up();
  };
  await open.click(); await expect(sheet).toBeVisible();
  await dragHeader(60);
  await expect(sheet).toBeVisible();
  await dragHeader(400);
  await expect(sheet).toHaveCount(0);
});
