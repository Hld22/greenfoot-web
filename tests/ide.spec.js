// Working on a project: editing, objects, classes, files and storage.
import fs from 'node:fs';
import JSZip from 'jszip';
import { test, expect, world, figur, WITH_FIGUR } from './support.js';

test('marks compiler errors and links to the line', async ({ ide }) => {
  await ide.load({ 'Welt.java': world(WITH_FIGUR), 'Figur.java': figur('move(1)\n        turn(90);') }, 'Ein Fehler im Quelltext, siehe Ausgabe.');
  const problem = ide.page.locator('.problem-entry');
  await expect(problem).toContainText('Figur.java, Zeile 6: Hier fehlt ein Semikolon.');
  await expect(ide.page.locator('.cm-lintRange-error')).toHaveCount(1);
  await expect(ide.page.locator('.item.broken')).toContainText('Figur');
  await problem.click();
  await ide.page.keyboard.press('End');
  await ide.page.keyboard.type(';');
  await ide.page.keyboard.press('ControlOrMeta+s');
  await expect(ide.status).toHaveText('Bereit.');
  await expect(problem).toHaveCount(0);
});

test('places, calls, drags, inspects and removes objects, then saves the world', async ({ ide }) => {
  await ide.load({ 'Welt.java': world(), 'Figur.java': figur('', '    private int punkte = 7;\n    public int summe(int a, int b) { return a + b; }\n    public void sage(String wort) { System.out.println(wort == "ja"); }') });
  const empty = await ide.picture();
  await ide.create('Figur', 3, 2);
  await expect.poll(() => ide.picture()).not.toBe(empty);

  await ide.callOn(3, 2, 'int summe(int a, int b)');
  await ide.page.fill('dialog input[name="0"]', '20');
  await ide.page.fill('dialog input[name="1"]', '22');
  await ide.page.click('dialog .primary');
  await expect(ide.page.locator('dialog')).toContainText('Ergebnis (int): 42');
  await ide.page.click('dialog .primary');

  await ide.callOn(3, 2, 'void sage(String wort)');
  await ide.page.fill('dialog input', 'ja');
  await ide.page.click('dialog .primary');
  await expect(ide.output).toContainText('true'); // textbook code compares strings with ==

  await ide.callOn(3, 2, 'Untersuchen');
  await expect(ide.page.locator('dialog tr', { hasText: 'int punkte' })).toContainText('7');
  await ide.page.click('dialog .primary');

  const from = await ide.pixel(3, 2);
  const to = await ide.pixel(8, 5);
  await ide.page.mouse.move(from.px, from.py);
  await ide.page.mouse.down();
  await ide.page.mouse.move(to.px, to.py, { steps: 5 });
  await ide.page.mouse.up();

  await ide.create('Figur', 1, 1);
  await ide.callOn(1, 1, 'Entfernen');
  await ide.page.click('#saveWorld');
  await expect.poll(() => ide.source('Welt.java')).toContain('Figur figur = new Figur();\n        addObject(figur, 3, 2);\n        figur.sage("ja");\n        figur.setLocation(8, 5);');
  await expect(ide.status).toHaveText('Bereit.');
  const source = await ide.source('Welt.java');
  expect(source).not.toContain('1, 1)');
  await ide.clickCell(8, 5, { button: 'right' });
  await expect(ide.page.locator('.menu-header').first()).toHaveText('Figur');
  await ide.page.keyboard.press('Escape');
});

test('creates a class with a subclass and deletes a file', async ({ ide }) => {
  await ide.load({ 'Welt.java': world(), 'Figur.java': figur('') });
  await ide.page.click('#newClass');
  await ide.page.fill('dialog input[name=name]', '2x');
  await ide.page.click('dialog .primary');
  await expect(ide.page.locator('dialog .problem')).toContainText('gültigen Java-Namen');
  await ide.page.fill('dialog input[name=name]', 'Hund');
  await ide.page.selectOption('dialog select[name=parent]', 'Figur');
  await ide.page.click('dialog .primary');
  await expect(ide.page.locator('.cm-content')).toContainText('public class Hund extends Figur');
  await ide.page.click('#compile');
  await expect(ide.status).toHaveText('Bereit.');
  await ide.create('Hund', 2, 2);
  await ide.page.getByRole('button', { name: 'Aktionen für Hund' }).click();
  await ide.page.locator('.menu').getByText('Löschen …').click();
  await ide.page.click('dialog .primary');
  await expect(ide.page.locator('#classList')).not.toContainText('Hund');
});

test('highlights Java and suggests classes, methods and keywords', async ({ ide }) => {
  await ide.load({ 'Welt.java': world(), 'Figur.java': figur('', '    public void huepfe() { }') });
  await expect(ide.page.locator('.cm-line span', { hasText: /^class$/ })).toBeVisible();
  await ide.setSource('Figur', '');
  const suggestion = text => ide.page.locator('.cm-tooltip-autocomplete li', { hasText: text }).first();
  for (const [typed, expected] of [['Wel', 'Welt'], ['isKeyD', 'Greenfoot.isKeyDown'], ['whi', 'while']]) {
    await ide.page.keyboard.type(typed);
    await expect(suggestion(expected)).toBeVisible();
    await ide.page.keyboard.press('Escape');
    await ide.page.keyboard.press('Enter');
  }
});

test('switches between several worlds', async ({ ide }) => {
  await ide.load({ 'Welt.java': world(), 'Mond.java': world().replaceAll('Welt', 'Mond') });
  await ide.page.selectOption('#worldSelect', 'Welt');
  await expect(ide.page.locator('#worldTitle')).toHaveText('Welt: Welt');
  await ide.page.selectOption('#worldSelect', 'Mond');
  await expect(ide.page.locator('#worldTitle')).toHaveText('Welt: Mond');
});

test('saves as ZIP', async ({ ide }) => {
  await ide.load({ 'Welt.java': world('// Größe'), 'images/x.bin': Buffer.from([0, 255, 1]) });
  const download = ide.page.waitForEvent('download');
  await ide.page.click('#export');
  const archive = await JSZip.loadAsync(fs.readFileSync(await (await download).path()));
  expect(await archive.file(/Welt\.java$/)[0].async('string')).toBe(world('// Größe'));
  expect([...await archive.file(/x\.bin$/)[0].async('uint8array')]).toEqual([0, 255, 1]);
});

test('keeps the project over a reload', async ({ ide }) => {
  await ide.load({ 'Welt.java': world() });
  await ide.setSource('Welt', world('System.out.println("noch da");'));
  await expect(ide.page.locator('#saved')).toHaveText('Im Browser gespeichert');
  await ide.page.reload();
  await expect(ide.output).toContainText('noch da', { timeout: 70_000 });
});

test('reports broken archives', async ({ ide }) => {
  await ide.chooseZip(Buffer.from('kein zip'));
  await expect(ide.page.locator('dialog')).toContainText('kein lesbares ZIP-Archiv');
  await ide.page.click('dialog .primary');
});

test('runs the example, also with on-screen keys on a tablet', async ({ ide }) => {
  await ide.page.setViewportSize({ width: 820, height: 1100 });
  try {
    if (!await ide.page.locator('dialog').isVisible()) await ide.page.click('#open');
    await ide.page.getByText('Beispiel: Käfergarten').click();
    await expect(ide.page.locator('#worldTitle')).toHaveText('Welt: Garten', { timeout: 70_000 });
    await ide.page.getByRole('tab', { name: 'Welt' }).click();
    await ide.page.click('#keys');
    await ide.page.click('#run');
    await expect(ide.status).toHaveText('Simulation läuft.');
    const before = await ide.picture();
    const right = await ide.runtime.locator('#pad [data-key=ArrowRight]').boundingBox();
    await ide.page.mouse.move(right.x + 9, right.y + 9);
    await ide.page.mouse.down();
    await expect.poll(() => ide.picture()).not.toBe(before);
    await ide.page.mouse.up();
  } finally {
    await ide.page.click('#keys');
    await ide.page.setViewportSize({ width: 1400, height: 860 });
  }
});

test('scales the world independently of tempo and still addresses the right cell', async ({ ide }) => {
  await ide.load({ 'Welt.java': world(WITH_FIGUR), 'Figur.java': figur('') });
  const original = await ide.canvas.boundingBox();
  const zoom = ide.page.locator('#zoom');
  try {
    await zoom.press('Home');
    await expect.poll(async () => (await ide.canvas.boundingBox()).width).toBeCloseTo(original.width / 2, 0);
    await ide.callOn(2, 5, 'Untersuchen');
    await expect(ide.page.locator('dialog')).toContainText('Figur');
    await ide.page.click('dialog .primary');
    await zoom.press('End');
    await expect.poll(async () => (await ide.canvas.boundingBox()).width).toBeCloseTo(original.width * 1.5, 0);
    await expect(ide.page.locator('#speed')).toHaveValue('60');
  } finally {
    await zoom.evaluate(range => { range.value = '100'; range.dispatchEvent(new Event('input')); });
  }
});

test('automatic checkpoints only capture sources that javac accepted', async ({ ide }) => {
  const { page } = ide;
  await ide.load({ 'Welt.java': world(), 'Figur.java': figur('move(1);') });
  await ide.setSource('Figur', figur('move(2)'));
  await page.click('#compile');
  await expect(ide.status).toContainText('Ein Fehler');
  await page.click('#history');
  await expect(page.locator('.checkpoint')).toHaveCount(1);
  await page.getByText('Als Kopie öffnen').click();
  await expect(page.locator('#projectName')).toContainText('(Kopie)');
  await expect(ide.status).toHaveText('Bereit.');
  await expect(page.locator('.cm-content')).toContainText('move(1);');
});

test('resizing the stage preserves simulation state, hit testing and the zoom setting', async ({ ide }) => {
  await ide.load({ 'Welt.java': world(WITH_FIGUR), 'Figur.java': figur('') });
  const canvas = ide.canvas;
  const before = (await canvas.boundingBox()).width;
  const divider = ide.page.locator('#stageDivider');
  try {
    await divider.press('Home');
    await expect.poll(async () => (await canvas.boundingBox()).width).toBeGreaterThan(before + 60);
    await ide.callOn(2, 5, 'Untersuchen');
    await expect(ide.page.locator('dialog')).toContainText('Figur');
    await ide.page.click('dialog .primary');
    await divider.press('End');
    await expect.poll(async () => (await canvas.boundingBox()).width).toBeLessThan(before - 60);
    await expect(ide.page.locator('#zoom')).toHaveValue('100');
  } finally { await divider.press('Enter'); }
});
