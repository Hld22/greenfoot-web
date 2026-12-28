// Uses the Planet textbook material, which is not part of this repository.
// Without a local copy in projects/planet these tests are skipped.
import fs from 'node:fs';
import { test, expect, zip } from './support.js';

const DIR = new URL('../projects/planet/', import.meta.url);
test.skip(!fs.existsSync(new URL('Planet.java', DIR)), 'Planet material is only available locally');

const read = path => fs.readFileSync(new URL(path, DIR));

function planet() {
  const files = { 'project.greenfoot': read('project.greenfoot') };
  for (const name of ['Planet', 'Rover', 'Marke', 'Huegel', 'Gestein']) files[`${name}.java`] = read(`${name}.java`);
  for (const image of fs.readdirSync(new URL('images', DIR))) if (/\.png$/i.test(image)) files[`images/${image}`] = read(`images/${image}`);
  return files;
}

test('Rover drives, turns and answers questions', async ({ ide }) => {
  await ide.chooseZip(await zip(planet(), 'Planet'));
  await expect(ide.page.locator('#worldTitle')).toHaveText('Welt: Planet', { timeout: 35_000 });
  await ide.create('Rover', 4, 4);
  await ide.callOn(4, 4, 'void fahre()');
  await expect(ide.output).toContainText('fahre()');
  await ide.callOn(5, 4, 'void drehe(String richtung)');
  await ide.page.fill('dialog input', 'rechts');
  await ide.page.click('dialog .primary');
  await expect(ide.output).toContainText('drehe("rechts")');
  await ide.callOn(5, 4, 'boolean huegelVorhanden(String richtung)');
  await ide.page.fill('dialog input', 'vorne');
  await ide.page.click('dialog .primary');
  await expect(ide.page.locator('dialog')).toContainText('Ergebnis (boolean): false');
  await ide.page.click('dialog .primary');
});

test('a program in act() runs, resets and runs again', async ({ ide }) => {
  const files = planet();
  const rover = new TextDecoder('windows-1252').decode(files['Rover.java']);
  files['Rover.java'] = Buffer.from(rover.replace(/public void act\(\)\s*\{\s*\}/, 'public void act()\n    {\n        while (getX() < 8) { setzeMarke(); fahre(); }\n        System.out.println("angekommen");\n        Greenfoot.stop();\n    }'), 'latin1');
  files['Planet.java'] = Buffer.from(new TextDecoder('windows-1252').decode(files['Planet.java']).replace(/setSpeed\(20\);/, 'setSpeed(60); addObject(new Rover(), 2, 5);'), 'latin1');
  await ide.chooseZip(await zip(files, 'Planet'));
  await expect(ide.status).toHaveText('Bereit.', { timeout: 35_000 });
  await expect(ide.page.locator('#worldTitle')).toHaveText('Welt: Planet');
  const start = await ide.picture();
  await ide.page.click('#run');
  await expect(ide.output).toContainText('angekommen');
  await ide.page.click('#reset');
  await expect.poll(() => ide.picture()).toBe(start);
  await ide.page.click('#run');
  await expect.poll(async () => (await ide.output.textContent()).match(/angekommen/g).length).toBe(2);
});
