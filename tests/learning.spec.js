// The editor, worksheets and hints must also work if the school blocks the Java CDN.
import { test, expect } from '@playwright/test';
import { zip, world, figur } from './support.js';
import fs from 'node:fs';

const sheet = fs.readFileSync(new URL('../projects/examples/kaefergarten/Kaeferspur.pdf', import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route('https://cjrtnc.leaningtech.com/**', route => route.abort());
  await page.goto('/app/ide/');
  await page.getByText('Beispiel: Käfergarten').click();
  await expect(page.locator('#fileTitle')).toHaveText('Kaefer.java');
});

async function replace(page, code) {
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(code);
}

test('shades matched blocks, leaves unfinished ones open and folds at the gutter', async ({ page }) => {
  const code = 'class Test {\n void act() {\n  while (true) {\n   /* } */\n  }\n }\n}';
  await replace(page, code);
  await expect(page.locator('.cm-line.scope-class')).toHaveCount(2);
  await expect(page.locator('.scope-method.cm-line')).toHaveCount(2);
  await expect(page.locator('.scope-loop.cm-line')).toHaveCount(3);
  await page.locator('.cm-foldGutter span:visible').first().click();
  await expect(page.locator('.cm-foldPlaceholder')).toBeVisible();
  await page.locator('.cm-foldPlaceholder').click();
  await replace(page, code.slice(0, -1));
  await expect(page.locator('.cm-line.scope-class')).toHaveCount(0);
  await page.click('#clip');
  await expect(page.locator('#tips')).toContainText('Block noch offen');
  await page.click('#tipLine');
  await expect(page.locator('.cm-activeLine')).toContainText('class Test');
  await page.getByText('Garten', { exact: true }).click();
  await expect(page.locator('#tips')).toContainText('Die Welt Garten');
});

test('inserts a call with selected arguments, respects comments and offers block templates', async ({ page }) => {
  await replace(page, 'class Test {\n void laufe(int richtung) {}\n void act(){\n ');
  await page.keyboard.type('lauf');
  const menu = page.locator('.cm-tooltip-autocomplete');
  await menu.getByText('laufe(int richtung)', { exact: true }).click();
  await page.keyboard.type('90');
  await expect(page.locator('.cm-content')).toContainText('laufe(90)');
  await replace(page, 'Greenfoot.isKeyD');
  await page.click('#complete');
  await menu.getByText('Greenfoot.isKeyDown(String key)', { exact: true }).click();
  await page.keyboard.insertText('"left"');
  await expect(page.locator('.cm-content')).toHaveText('Greenfoot.isKeyDown("left")');
  await replace(page, '// Greenfoot.');
  await page.click('#complete');
  await expect(menu).toBeHidden();
  await replace(page, 'whi');
  await page.click('#complete');
  await menu.getByText('while', { exact: true }).click();
  await page.keyboard.type('true');
  await expect(page.locator('.cm-content')).toContainText('while (true)');
});

test('reads PDFs alongside code, adds a second sheet, saves and detaches it on project change', async ({ page }) => {
  await page.click('#worksheets');
  await expect(page.locator('#sheetDocument object')).toHaveAttribute('type', 'application/pdf');
  await expect(page.locator('#sheetDownload')).toHaveAttribute('download', 'Kaeferspur.pdf');
  const firstUrl = await page.locator('#sheetOpen').getAttribute('href');
  expect(await page.evaluate(async url => (await (await fetch(url)).text()).slice(0, 5), firstUrl)).toBe('%PDF-');
  await replace(page, 'class Kaefer {}');
  const chooser = page.waitForEvent('filechooser');
  await page.click('#addSheet');
  await (await chooser).setFiles({ name: 'Übung.pdf', mimeType: 'application/pdf', buffer: sheet });
  await expect(page.locator('#sheetSelect option')).toHaveCount(2);
  await expect(page.locator('#sheetDownload')).toHaveAttribute('download', 'Übung.pdf');
  await expect(page.locator('#saved')).toHaveText('Im Browser gespeichert');
  await page.reload();
  await page.click('#worksheets');
  await expect(page.locator('#sheetSelect option')).toHaveCount(2);
  await page.locator('[data-path="Kaefer.java"] .name').click();
  await expect(page.locator('.cm-content')).toContainText('class Kaefer {}');
  await page.click('#open');
  const choose = page.waitForEvent('filechooser');
  await page.getByText('Greenfoot-Projekt öffnen').click();
  await (await choose).setFiles({ name: 'Test.zip', mimeType: 'application/zip', buffer: await zip({ 'Figur.java': figur(''), 'Welt.java': world() }) });
  await expect(page.locator('#sheetPanel')).toBeHidden();
  await page.click('#worksheets');
  await expect(page.locator('#sheetEmpty')).toBeVisible();
  await expect(page.locator('#sheetOpen')).not.toHaveAttribute('href', /blob/);
});

test('keeps resources collapsed and rejects a duplicate class even with a lowercase initial', async ({ page }) => {
  await expect(page.locator('#fileList')).toBeHidden();
  await page.locator('#classList summary', { hasText: 'Actor' }).click();
  await expect(page.locator('[data-path="Kaefer.java"]')).toBeHidden();
  await page.click('#newClass');
  await page.fill('dialog input[name=name]', 'kaefer');
  await page.click('dialog .primary');
  await expect(page.locator('dialog .problem')).toContainText('schon');
  await expect(page.locator('.cm-content')).toContainText('laufe(0)');
});

test('worksheet and code stay reachable together at tablet and phone sizes', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 });
  await page.click('#worksheets');
  for (const [width, height] of [[820, 1100], [375, 750]]) {
    await page.setViewportSize({ width, height });
    for (const id of ['#code', '#sheetDocument']) {
      const box = await page.locator(id).boundingBox();
      expect(box.height).toBeGreaterThan(100);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(height + 1);
    }
  }
  await page.getByRole('tab', { name: 'Welt' }).click();
  await expect(page.locator('#sheetPanel')).toBeHidden();
});
