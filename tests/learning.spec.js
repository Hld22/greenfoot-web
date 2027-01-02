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

test('starts light on dark devices and remembers the switch including editor and world', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await expect(page.locator('#saved')).toHaveText('Im Browser gespeichert');
  const toggle = page.getByRole('switch', { name: 'Dunkelmodus' });
  const world = page.frameLocator('#runtime').locator('html');
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('.cm-editor')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(world).toHaveCSS('color-scheme', 'light');
  await toggle.click();
  await expect(page.locator('.cm-editor')).toHaveCSS('background-color', 'rgb(40, 44, 52)');
  await expect(world).toHaveCSS('color-scheme', 'dark');
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await page.locator('[data-path="Garten.java"] .name').click();
  await expect(page.locator('.cm-editor')).toHaveCSS('background-color', 'rgb(40, 44, 52)');
  await toggle.click();
  await expect(page.locator('.cm-editor')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('flags errors while typing without Java, fixes only on request, and supports undo', async ({ page }) => {
  await replace(page, figur('move(1) // Kommentar'));
  await expect(page.locator('.problem-entry')).toContainText('Syntax · Kaefer.java, Zeile 6: Hier fehlt ein Semikolon.');
  await expect(page.locator('.cm-lintRange-error')).toHaveCount(1);
  await page.click('#issueCount');
  await expect(page.locator('.cm-activeLine')).toContainText('move(1) // Kommentar');
  await page.click('button.fix');
  await expect(page.locator('.cm-content')).toContainText('move(1); // Kommentar');
  await expect(page.locator('#issueCount')).toBeHidden();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('.problem-entry')).toContainText('Semikolon');
  await replace(page, figur('if (x > ) { move(2); }'));
  await expect(page.locator('.problem-entry')).toContainText('Operator');
  await expect(page.locator('button.fix')).toHaveCount(0);
  await replace(page, figur('move(2);'));
  await expect(page.locator('.problem-entry')).toHaveCount(0);
  await expect(page.locator('.cm-lintRange-error')).toHaveCount(0);
});

test('tablet autosave stays on device, has an explicit backup and keeps the last edit on reload', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 });
  const requests = [];
  page.on('request', request => {
    if (request.method() !== 'GET' || request.url().includes('SchuelerNotiz')) requests.push(request.url());
  });
  await page.getByRole('tab', { name: 'Quelltext' }).click();
  await replace(page, 'class SchuelerNotiz {}');
  await expect(page.locator('#saved')).toBeVisible();
  await expect(page.locator('#saved')).toHaveText('Im Browser gespeichert');
  await page.click('#storageInfo');
  await expect(page.locator('#storageDialog')).toContainText('Auf meinem iPad');
  const download = page.waitForEvent('download');
  await page.click('#backup');
  expect((await download).suggestedFilename()).toBe('Käfergarten.zip');
  await page.reload();
  await page.getByRole('tab', { name: 'Klassen' }).click();
  await page.locator('[data-path="Kaefer.java"] .name').click();
  await expect(page.locator('.cm-content')).toContainText('SchuelerNotiz');
  expect(requests).toEqual([]);
});

test('a failed local save stays visible, protects changes and supports retry', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 });
  await page.getByRole('tab', { name: 'Quelltext' }).click();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    window.enableSaving = () => { IDBObjectStore.prototype.put = original; };
    IDBObjectStore.prototype.put = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  await replace(page, 'class WichtigeArbeit {}');
  await expect(page.locator('#saved')).toHaveText('Nicht gespeichert!');
  await page.click('#open');
  await page.getByText('Beispiel: Käfergarten').click();
  await expect(page.locator('dialog')).toContainText('Ungespeicherte Änderungen');
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(page.locator('.cm-content')).toContainText('WichtigeArbeit');
  await page.click('#storageInfo');
  await expect(page.locator('#storageState')).toContainText('voll');
  await page.evaluate(() => window.enableSaving());
  await page.click('#retrySave');
  await expect(page.locator('#storageState')).toContainText('Im Browser gespeichert');
});

test('Java keys only appear for an iPad, even if Safari requests a desktop site', async ({ page }) => {
  await expect(page.locator('#saved')).toHaveText('Im Browser gespeichert');
  await expect(page.locator('#ipadKeys')).toHaveCount(0);
  await page.setViewportSize({ width: 820, height: 1100 });
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      platform: { value: 'MacIntel' }, maxTouchPoints: { value: 5 }, userAgent: { value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' },
    });
  });
  await page.reload();
  await page.getByRole('tab', { name: 'Quelltext' }).click();
  await expect(page.locator('#ipadKeys')).toBeVisible();
  await page.locator('.cm-content').click();
  await page.keyboard.insertText('move(921)');
  await page.locator('#ipadKeys').getByText(';', { exact: true }).click();
  await expect(page.locator('.cm-content')).toContainText('move(921);');
  await expect(page.locator('.cm-content')).toBeFocused();
  await page.click('#storageInfo');
  await page.uncheck('#showKeys');
  await page.click('#closeStorage');
  await expect(page.locator('#ipadKeys')).toBeHidden();
  await page.reload();
  await page.getByRole('tab', { name: 'Quelltext' }).click();
  await page.click('#storageInfo');
  await expect(page.locator('#showKeys')).not.toBeChecked();
  await page.check('#showKeys');
  await page.click('#closeStorage');
  await expect(page.locator('#ipadKeys')).toBeVisible();
  expect(await page.evaluate(async () => {
    const { isIPad } = await import('./ipad.js');
    return [['iPad', 'iPad', 5], ['Macintosh', 'MacIntel', 0], ['Windows', 'Win32', 10],
      ['Android', 'Linux', 10], ['iPhone', 'iPhone', 5]].map(([userAgent, platform, maxTouchPoints]) => isIPad({ userAgent, platform, maxTouchPoints }));
  })).toEqual([true, false, false, false, false]);
});

test('method navigation and classroom questions use the open class without editing it', async ({ page }) => {
  await page.click('#fileTitle');
  await page.getByRole('menuitem', { name: /laufe\(int richtung\)/ }).click();
  await expect(page.locator('.cm-activeLine')).toContainText('private void laufe');
  await page.click('#clip');
  await page.click('#quiz');
  const box = page.locator('#quizDialog');
  await expect(box.locator('pre')).toHaveText('turn(90);');
  await box.getByText('Nach oben').click();
  await expect(box.locator('[role=status]')).toContainText('Vierteldrehung');
  await expect(box.getByText('Weiter')).toBeHidden();
  await box.getByText('Nach unten').click();
  await expect(box.locator('[role=status]')).toContainText('Richtig');
  await box.getByText('Weiter').click();
  await expect(box).toContainText('Übungsbeispiel');
  await box.getByText('Schließen').click();
  await page.getByText('Garten', { exact: true }).click();
  await page.click('#quiz');
  await expect(box.locator('pre')).toHaveText('super(12, 8, 50);');
  await box.getByText('(11, 7)').click();
  await box.getByText(/Zu Zeile/).click();
  await expect(page.locator('.cm-activeLine')).toContainText('super(12, 8, 50);');
  await expect(page.locator('.item.dirty')).toHaveCount(0);
});

test('a named checkpoint survives reload and restores all files into a separate project', async ({ page }) => {
  await page.click('#history');
  await page.fill('#historyDialog input', 'Vor der Änderung');
  await page.click('#historyDialog .primary');
  await expect(page.locator('.checkpoint')).toContainText('Vor der Änderung');
  await page.getByText('Schließen', { exact: true }).click();
  await replace(page, 'class Kaefer extends Actor { void act(){ /* später */ } }');
  await expect(page.locator('#saved')).toHaveText('Im Browser gespeichert');
  await page.reload();
  await page.click('#storageInfo');
  await page.click('#openHistory');
  await page.getByText('Als Kopie öffnen').click();
  await expect(page.locator('#projectName')).toHaveText('Käfergarten (Kopie)');
  await expect(page.locator('.cm-content')).toContainText('Greenfoot.isKeyDown');
  await expect(page.locator('#saved')).toHaveText('Im Browser gespeichert');
  expect(await page.evaluate(async () => {
    const { storage } = await import('./project.js');
    const all = await storage.list();
    const [original, copy] = await Promise.all(['Käfergarten', 'Käfergarten (Kopie)'].map(n => storage.load(all.find(p => p.name === n).id)));
    const same = original.paths.filter(path => original.files.get(path).bytes).every(path =>
      copy.files.get(path).bytes.every((byte, i) => original.files.get(path).bytes[i] === byte));
    return [original.text('Kaefer.java').includes('später'), copy.paths.some(p => p.endsWith('.pdf')), same, (await storage.history(copy.id)).length];
  })).toEqual([true, true, true, 0]);
});

test('checkpoint retention is per project and repeated translations leave space for older versions', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { storage, Project } = await import('./project.js');
    const p = new Project('Übung');
    p.addBytes('datei.png', new Uint8Array([0, 1, 2]));
    for (let i = 0; i < 4; i++) {
      p.setText('A.java', 'class A' + i + ' {}');
      await storage.checkpoint(p.id, p.snapshot(), 'Test ' + i);
      await storage.checkpoint(p.id, p.snapshot());
    }
    const duplicate = await storage.checkpoint(p.id, p.snapshot());
    p.addBytes('datei.png', new Uint8Array([0, 1, 3]));
    await storage.checkpoint(p.id, p.snapshot());
    const all = await storage.history(p.id);
    await storage.forget(p.id, all[0].key);
    const count = (await storage.history(p.id)).length;
    await storage.remove(p.id);
    return [duplicate, all.filter(e => e.label).map(e => e.label), all.filter(e => !e.label).map(e => e.files.get('A.java').text),
      all[1].files.get('datei.png').bytes[2], count, (await storage.history(p.id)).length];
  });
  expect(result).toEqual([false, ['Test 2', 'Test 1', 'Test 0'], ['class A3 {}', 'class A3 {}', 'class A2 {}'], 2, 5, 0]);
});

test('existing projects from the first database version keep their files and last project link', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL });
  try {
    await page.route('https://cjrtnc.leaningtech.com/**', route => route.abort());
    await page.goto('/app/ide/icon.svg');
    await page.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open('greenfoot-web', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('projects', { keyPath: 'id' }).put({
          id: 'vorher', name: 'Altes Projekt', updated: 1,
          files: new Map([['Alt.java', { text: 'class Alt {}', encoding: 'utf-8', eol: '\n' }]]),
        });
      };
      request.onsuccess = () => {
        request.result.close();
        localStorage.setItem('greenfoot-web:last', 'vorher');
        resolve();
      };
      request.onerror = () => reject(request.error);
    }));
    await page.goto('/app/ide/');
    await expect(page.locator('#projectName')).toHaveText('Altes Projekt');
    await expect(page.locator('.cm-content')).toContainText('class Alt {}');
    await page.click('#history');
    await page.click('#historyDialog .primary');
    await expect(page.locator('.checkpoint')).toHaveCount(1);
  } finally { await page.close(); }
});

async function viewOption(page, label) {
  await page.getByRole('button', { name: 'Ansicht', exact: true }).click();
  await page.getByRole('menuitem', { name: label, exact: true }).click();
}

const widths = page => page.evaluate(() => ['classes', 'editor', 'worldPanel'].map(id => document.getElementById(id).offsetWidth));

test('dragging a separator changes only its neighbours, remembers widths and resets', async ({ page }) => {
  const initial = await widths(page);
  const left = page.locator('#classDivider');
  const right = page.locator('#stageDivider');
  async function drag(divider, dx) {
    const box = await divider.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 4 });
    await page.mouse.up();
  }
  await drag(left, -50);
  expect(await widths(page)).toEqual([initial[0] - 50, initial[1] + 50, initial[2]]);
  await drag(right, 80);
  const moved = [initial[0] - 50, initial[1] + 130, initial[2] - 80];
  expect(await widths(page)).toEqual(moved);
  await page.reload();
  await expect(page.locator('#fileTitle')).toHaveText('Kaefer.java');
  expect(await widths(page)).toEqual(moved);
  await right.press('ArrowLeft');
  expect(await widths(page)).toEqual([moved[0], moved[1] - 10, moved[2] + 10]);
  await right.press('End');
  expect((await widths(page))[2]).toBe(250);
  await left.press('End');
  expect((await widths(page))[1]).toBe(300);
  await left.dblclick();
  expect(await widths(page)).toEqual(initial);
  await page.click('#worksheets');
  const sheet = page.locator('#sheetPanel');
  const before = (await sheet.boundingBox()).width;
  await drag(right, -60);
  expect((await sheet.boundingBox()).width).toBe(before + 60);
  await viewOption(page, 'Breiten zurücksetzen');
  expect((await sheet.boundingBox()).width).toBe(before);
});

test('tablet users can choose columns or tabs, and resize the worksheet separately', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 });
  await expect(page.getByRole('separator')).toHaveCount(0);
  await viewOption(page, 'Drei Bereiche nebeneinander');
  await expect(page.getByRole('separator')).toHaveCount(2);
  for (const id of ['#classes', '#editor', '#worldPanel']) await expect(page.locator(id)).toBeInViewport();
  await page.locator('#classDivider').press('Home');
  await page.locator('#stageDivider').press('End');
  expect((await widths(page))[0]).toBe(150);
  await page.click('#worksheets');
  await expect(page.locator('#sheetPanel')).toBeInViewport();
  await viewOption(page, 'Zurück zu den Tabs');
  await expect(page.getByRole('separator')).toHaveCount(1);
  const sheet = page.locator('#sheetPanel');
  const before = (await sheet.boundingBox()).width;
  await page.locator('#stageDivider').press('Shift+ArrowLeft');
  expect((await sheet.boundingBox()).width).toBe(before + 40);
  await page.setViewportSize({ width: 375, height: 750 });
  await expect(page.getByRole('separator')).toHaveCount(0);
  await expect(page.locator('#code')).toBeInViewport();
  await expect(sheet).toBeInViewport();
  await page.getByRole('tab', { name: 'Welt' }).click();
  await expect(page.locator('#runtime')).toBeInViewport();
});

test('focus and soft wrapping preserve the source, layout and line numbers across files', async ({ page }) => {
  const initial = await widths(page);
  const line = '// ' + 'eine lange Zeile '.repeat(19) + 'Ende';
  await replace(page, 'class Kaefer extends Actor {\n' + line + '\n}');
  const content = page.locator('.cm-content');
  const second = page.locator('.cm-line').nth(1);
  const height = (await second.boundingBox()).height;
  await viewOption(page, 'Zeilenumbruch einschalten');
  await expect.poll(async () => (await second.boundingBox()).height).toBeGreaterThan(height * 2);
  await expect(page.locator('.cm-line')).toHaveCount(3);
  await expect(second).toHaveText(line);
  await viewOption(page, 'Quelltext im Fokus');
  await expect(page.locator('#classes')).toBeHidden();
  await expect(page.locator('#runtime')).not.toBeInViewport();
  expect((await widths(page))[1]).toBe(page.viewportSize().width);
  await page.keyboard.press('Escape');
  await expect(page.locator('#classes')).toBeVisible();
  expect(await widths(page)).toEqual(initial);
  await page.locator('#classList').getByText('Garten', { exact: true }).click();
  await page.locator('#classList').getByText('Kaefer', { exact: true }).click();
  await expect(content).toHaveClass(/cm-lineWrapping/);
  await expect(page.locator('.cm-line')).toHaveCount(3);
  await viewOption(page, 'Zeilenumbruch ausschalten');
  await expect(content).not.toHaveClass(/cm-lineWrapping/);
  await expect(second).toHaveText(line);
});

test('inheritance arrows point to immediate parents and update even before compilation', async ({ page }) => {
  const tree = page.locator('#classList');
  await expect(page.locator('#relation')).toHaveText('Kaefer erbt von Actor.');
  await expect(tree.locator('[data-group="Actor"] > .children > svg path')).toHaveAttribute('d', /^M8 1/);
  await page.click('#newClass');
  await page.fill('dialog input[name=name]', 'Marienkaefer');
  await page.selectOption('dialog select[name=parent]', 'Kaefer');
  await page.click('dialog .primary');
  await expect(page.locator('#relation')).toHaveText('Marienkaefer erbt von Kaefer.');
  const children = tree.locator('[data-path="Kaefer.java"] + .children');
  await expect(children.locator('svg')).toBeVisible();
  await expect(children.locator('[data-path="Marienkaefer.java"]')).toBeVisible();
  await replace(page, 'class Marienkaefer extends Blatt {}');
  await expect(page.locator('#relation')).toHaveText('Marienkaefer erbt von Blatt.');
  await expect(children).toHaveCount(0);
  await expect(tree.locator('[data-path="Blatt.java"] + .children')).toContainText('Marienkaefer');
  await page.locator('#classList').getByText('Blatt', { exact: true }).click();
  await replace(page, 'class Blatt extends Marienkaefer {}');
  await expect(page.locator('#relation')).toContainText('Kreis');
  await expect(tree.locator('.item')).toHaveCount(5);
  await page.locator('#classList').getByText('Marienkaefer', { exact: true }).click();
  await expect(page.locator('#fileTitle')).toHaveText('Marienkaefer.java');
});
