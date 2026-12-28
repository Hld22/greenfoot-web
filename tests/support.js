// Starting Java takes several seconds, so every worker boots the IDE once and
// each test opens its own project in it.
import { test as base, expect } from '@playwright/test';
import JSZip from 'jszip';

export { expect };

/** Builds a project ZIP from { path: string | Buffer }. */
export async function zip(files, folder = 'Test') {
  const archive = new JSZip();
  for (const [path, content] of Object.entries(files)) archive.file(`${folder}/${path}`, content);
  return archive.generateAsync({ type: 'nodebuffer' });
}

export const world = (body = '', members = '') => `import greenfoot.*;
public class Welt extends World
{
    public Welt()
    {
        super(12, 8, 50);
        ${body}
    }
${members}
}
`;

export const figur = (act, members = '') => `import greenfoot.*;
public class Figur extends Actor
{
    public void act()
    {
        ${act}
    }
${members}
}
`;

export const WITH_FIGUR = 'addObject(new Figur(), 2, 5);';

class Ide {
  constructor(page) {
    this.page = page;
    this.crashes = [];
    this.loads = 0;
    page.on('pageerror', error => this.crashes.push(error.message));
    this.status = page.locator('#status');
    this.output = page.locator('#output');
    this.canvas = this.runtime.locator('#world');
  }

  get runtime() { return this.page.frameLocator('#runtime'); }
  get frame() { return this.page.frames().find(frame => frame.url().includes('/app/runtime/')); }

  async start() {
    await this.page.goto('/app/ide/');
    await expect(this.page.locator('dialog')).toBeVisible();
  }

  async chooseZip(buffer, name = 'Test.zip') {
    const { page } = this;
    if (!await page.locator('dialog').isVisible()) await page.click('#open');
    const chooser = page.waitForEvent('filechooser');
    await page.getByText('Greenfoot-Projekt öffnen').click();
    await (await chooser).setFiles({ name, mimeType: 'application/zip', buffer });
  }

  /** Opens a project; the world has to come up unless another status is expected. */
  async load(files, status = 'Bereit.') {
    const name = `Test${++this.loads}`;
    await this.chooseZip(await zip({ 'project.greenfoot': 'version=3.0.0\nproject.charset=UTF-8\nsimulation.speed=60\n', ...files }, name));
    await expect(this.page.locator('#projectName')).toHaveText(name);
    await expect(this.status).toHaveText(status, { timeout: 70_000 });
  }

  async setSource(name, text) {
    await this.page.locator('#classList').getByText(name, { exact: true }).click();
    await this.page.locator('.cm-content').click();
    await this.page.keyboard.press('ControlOrMeta+a');
    if (text) await this.page.keyboard.insertText(text);
    else await this.page.keyboard.press('Delete');
  }

  /** Clicks the middle of a cell of a 50 pixel grid. */
  async clickCell(x, y, options) {
    const { px, py } = await this.pixel(x, y);
    await this.page.mouse.click(px, py, options);
  }

  async pixel(x, y) {
    const box = await this.canvas.boundingBox();
    const [columns, rows] = await this.canvas.evaluate(canvas => [canvas.width / 50, canvas.height / 50]);
    return { px: box.x + (x + 0.5) * box.width / columns, py: box.y + (y + 0.5) * box.height / rows };
  }

  /** A number that changes when the picture changes. */
  picture() {
    return this.canvas.evaluate(canvas => {
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      let hash = 0;
      for (let i = 0; i < data.length; i += 4) hash = (hash * 31 + (data[i] << 16 | data[i + 1] << 8 | data[i + 2])) >>> 0;
      return hash;
    });
  }

  /** Opens the context menu of a cell and picks an entry. */
  async callOn(x, y, entry) {
    // No menu opens while a freshly placed object is still busy.
    await expect(async () => {
      await this.clickCell(x, y, { button: 'right' });
      await expect(this.page.locator('.menu')).toBeVisible({ timeout: 700 });
    }).toPass({ timeout: 15_000 });
    await this.page.locator('.menu').getByText(entry, { exact: true }).first().click();
  }

  async create(className, x, y) {
    await this.page.getByRole('button', { name: `Aktionen für ${className}`, exact: true }).click();
    await this.page.locator('.menu').getByText(`new ${className}()`).click();
    await expect(this.status).toContainText('In die Welt klicken');
    await this.clickCell(x, y);
  }

  source(path) {
    return this.page.evaluate(path => new Promise((resolve, reject) => {
      const request = indexedDB.open('greenfoot-web');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const all = request.result.transaction('projects').objectStore('projects').get(localStorage.getItem('greenfoot-web:last'));
        all.onsuccess = () => { request.result.close(); resolve(all.result.files.get(path)?.text); };
      };
    }), path);
  }
}

export const test = base.extend({
  sharedIde: [async ({ browser }, use) => {
    const context = await browser.newContext({ baseURL: 'http://127.0.0.1:8137', viewport: { width: 1400, height: 860 }, acceptDownloads: true });
    const ide = new Ide(await context.newPage());
    await ide.start();
    await use(ide);
    await context.close();
  }, { scope: 'worker', timeout: 40_000 }],

  ide: async ({ sharedIde }, use) => {
    sharedIde.crashes.length = 0;
    await use(sharedIde);
    expect(sharedIde.crashes).toEqual([]);
  },
});
