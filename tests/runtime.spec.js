// How scenarios behave while they run.
import fs from 'node:fs';
import { test, expect, world, figur, WITH_FIGUR } from './support.js';

const project = (act, members, worldBody = WITH_FIGUR) => ({ 'Welt.java': world(worldBody), 'Figur.java': figur(act, members) });

async function changes(ide, ms = 1200) {
  const seen = new Set();
  for (const end = Date.now() + ms; Date.now() < end;) seen.add(await ide.picture());
  return seen.size;
}

test('Start, Pause, Act and Reset', async ({ ide }) => {
  await ide.load(project('move(1); if (isAtEdge()) turn(180);'));
  const start = await ide.picture();
  await ide.page.click('#act');
  await expect.poll(() => ide.picture()).not.toBe(start);
  await ide.page.click('#run');
  await expect(ide.page.locator('#run')).toHaveText('Pause');
  expect(await changes(ide)).toBeGreaterThan(3);
  await ide.page.click('#run');
  await expect(ide.status).toHaveText('Pausiert.');
  expect(await changes(ide, 500)).toBe(1);
  await ide.page.click('#reset');
  await expect.poll(() => ide.picture()).toBe(start);
});

test('an endless loop in act() keeps the page usable and Reset ends it', async ({ ide }) => {
  await ide.load(project('System.out.println("los"); while (true) { }'));
  await ide.page.click('#run');
  await expect(ide.output).toContainText('los');
  const longest = await ide.page.evaluate(() => new Promise(resolve => {
    let last = performance.now(), gap = 0;
    const timer = setInterval(() => { const now = performance.now(); gap = Math.max(gap, now - last); last = now; }, 10);
    setTimeout(() => { clearInterval(timer); resolve(gap); }, 1500);
  }));
  expect(longest).toBeLessThan(500);
  await ide.page.click('#run');
  await expect(ide.status).toHaveText('Angehalten, mitten in act().');
  await ide.page.click('#reset');
  await expect(ide.status).toHaveText('Bereit.');
  await ide.page.click('#act');
  await expect.poll(async () => (await ide.output.textContent()).match(/los/g).length).toBe(2);
  await ide.page.click('#reset');
  await expect(ide.status).toHaveText('Bereit.');
});

test('Pause holds inside a long act() and Start continues it', async ({ ide }) => {
  await ide.load(project('while (true) { move(1); if (isAtEdge()) turn(180); Greenfoot.delay(2); }'));
  const start = await ide.picture();
  await ide.page.click('#run');
  expect(await changes(ide)).toBeGreaterThan(2);
  await ide.page.click('#run');
  await expect(ide.status).toHaveText('Angehalten, mitten in act().');
  expect(await changes(ide, 500)).toBe(1);
  await ide.page.click('#run');
  expect(await changes(ide)).toBeGreaterThan(2);
  await ide.page.click('#reset');
  await expect.poll(() => ide.picture()).toBe(start);
});

test('an endless loop in the constructor can be repaired', async ({ ide }) => {
  await ide.load({ 'Welt.java': world('while (true) { }') }, 'Die Welt wird erzeugt …');
  await ide.setSource('Welt', world('System.out.println("repariert");'));
  await ide.page.click('#run');
  await expect(ide.output).toContainText('repariert');
  await expect(ide.status).toHaveText('Simulation läuft.');
});

test('exceptions name the line and stop the simulation', async ({ ide }) => {
  await ide.load(project('hilf(0);', '    void hilf(int n)\n    {\n        n = 1 / n;\n    }'));
  await ide.page.click('#run');
  await expect(ide.status).toHaveText('Fehler im Programm, siehe Ausgabe.');
  await expect(ide.output).toContainText('ArithmeticException');
  await expect(ide.output).not.toContainText('greenfoot.core');
  await ide.output.getByRole('button', { name: 'Figur.java:10' }).click();
  await expect(ide.page.locator('.cm-activeLine')).toHaveText('        n = 1 / n;');
});

test('System.exit() and endless recursion leave the page alive', async ({ ide }) => {
  await ide.load(project('System.exit(1);'));
  await ide.page.click('#act');
  await expect(ide.output).toContainText('System.exit(1)');
  await ide.setSource('Figur', figur('act();'));
  await ide.page.click('#act');
  await expect(ide.output).toContainText('StackOverflowError');
  await expect(ide.output).toContainText('weitere gleiche Aufrufe');
  await ide.page.click('#reset');
  await expect(ide.status).toHaveText('Bereit.');
});

test('keyboard and mouse', async ({ ide }) => {
  await ide.load(project(`
    if (Greenfoot.isKeyDown("right")) System.out.println("rechts");
    String k = Greenfoot.getKey();
    if (k != null) System.out.println("Taste " + k);
    if (Greenfoot.mouseClicked(this)) System.out.println("auf Figur");
    else if (Greenfoot.mouseClicked(null)) System.out.println("Feld " + Greenfoot.getMouseInfo().getX() + "," + Greenfoot.getMouseInfo().getY());`));
  await ide.page.click('#run');
  await expect(ide.status).toHaveText('Simulation läuft.');
  for (const [key, name] of [['ArrowRight', 'right'], ['a', 'a'], ['Space', 'space'], ['Enter', 'enter']]) {
    await ide.page.keyboard.press(key, { delay: 120 });
    await expect(ide.output).toContainText(`Taste ${name}`);
  }
  await expect(ide.output).toContainText('rechts');
  await ide.clickCell(2, 5);
  await expect(ide.output).toContainText('auf Figur');
  await ide.clickCell(7, 3);
  await expect(ide.output).toContainText('Feld 7,3');
});

test('ask(), setWorld() and Reset while a question is open', async ({ ide }) => {
  await ide.load({
    'Welt.java': world('', '    public void act() { String s = Greenfoot.ask("Wie heißt du?"); System.out.println("Hallo " + s); Greenfoot.setWorld(new Zwei()); }'),
    'Zwei.java': 'import greenfoot.*;\npublic class Zwei extends World { public Zwei() { super(300, 200, 1); } }',
  });
  await ide.page.click('#act');
  await expect(ide.runtime.locator('#question')).toHaveText('Wie heißt du?');
  await ide.page.click('#reset');
  await expect(ide.runtime.locator('#ask')).toBeHidden();
  await expect(ide.status).toHaveText('Bereit.');
  await ide.page.click('#act');
  await ide.runtime.locator('#answer').fill('Jörg');
  await ide.runtime.locator('#answer').press('Enter');
  await expect(ide.output).toContainText('Hallo Jörg');
  await expect(ide.page.locator('#worldTitle')).toHaveText('Welt: Zwei');
  expect(await ide.canvas.evaluate(canvas => canvas.width)).toBe(300);
});

test('plays sounds and stops them on Reset', async ({ ide }) => {
  const samples = 8000 * 20;
  const wav = Buffer.alloc(44 + samples, 128);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + samples, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(samples, 40);
  await ide.frame.evaluate(() => {
    window.played = [];
    for (const action of ['start', 'stop']) {
      const original = AudioBufferSourceNode.prototype[action];
      AudioBufferSourceNode.prototype[action] = function (...args) { played.push(`${action} ${Math.round(this.buffer.duration)}`); return original.apply(this, args); };
    }
  });
  await ide.load({ ...project('if (!ton.isPlaying()) { ton.play(); System.out.println("spielt " + ton.isPlaying()); }', '    GreenfootSound ton = new GreenfootSound("ton.wav");'), 'sounds/ton.wav': wav });
  await ide.page.click('#run');
  await expect(ide.output).toContainText('spielt true');
  await expect.poll(() => ide.frame.evaluate(() => played)).toEqual(['start 20']);
  expect(await ide.output.textContent()).toBe('spielt true\n');
  await ide.page.click('#reset');
  await expect(ide.status).toHaveText('Bereit.');
  expect(await ide.frame.evaluate(() => played)).toEqual(['start 20', 'stop 20']);
});

test('images and text', async ({ ide }) => {
  await ide.load({
    'Welt.java': world('setBackground("feld.png"); showText("Ä", 3, 3); GreenfootImage b = new GreenfootImage("feld.png"); System.out.println("Bild " + b.getWidth() + "x" + b.getHeight()); addObject(new Figur(), 1, 1);'),
    'Figur.java': figur('GreenfootImage i = new GreenfootImage("Hallo", 20, Color.RED, null); setImage(i); System.out.println("Text breit: " + (i.getWidth() > 20));'),
    'images/feld.png': fs.readFileSync(new URL('../projects/examples/kaefergarten/images/stein.png', import.meta.url)),
  });
  await expect(ide.output).toContainText('Bild 46x46');
  await ide.page.click('#act');
  await expect(ide.output).toContainText('Text breit: true');
});

test('less common parts of the Greenfoot API', async ({ ide }) => {
  await ide.load({
    'Welt.java': `import greenfoot.*;
import java.util.List;
public class Welt extends World
{
    public Welt()
    {
        super(400, 300, 1, false);
        setPaintOrder(Figur.class);
        setActOrder(Figur.class);
        GreenfootImage b = getBackground();
        b.setColor(new Color(20, 120, 60));
        b.fill();
        b.setColor(Color.YELLOW);
        b.setFont(new Font("Arial", true, false, 24));
        b.drawString("Punkte", 20, 40);
        b.fillOval(50, 60, 40, 40);
        b.drawPolygon(new int[] {10, 60, 30}, new int[] {200, 200, 250}, 3);
        b.setTransparency(200);
        System.out.println("Farbe " + b.getColorAt(300, 200).getGreen());
        addObject(new Figur(), 100, 100);
        addObject(new Figur(), 104, 100);
        List<Figur> alle = getObjects(Figur.class);
        System.out.println("Objekte " + alle.size() + " " + getObjectsAt(100, 100, Figur.class).size() + " " + numberOfObjects());
    }
}
`,
    'Figur.java': figur(`
        GreenfootImage i = new GreenfootImage(getImage());
        i.scale(30, 30); i.rotate(45); i.mirrorHorizontally(); i.drawImage(getImage(), 0, 0);
        setImage(i);
        turnTowards(200, 100);
        System.out.println("Nachbarn " + getNeighbours(20, true, Figur.class).size() + " " + getObjectsInRange(50, Figur.class).size() + " " + isTouching(Figur.class) + " " + intersects(this));
        System.out.println("Zufall " + (Greenfoot.getRandomNumber(5) < 5) + " Mikro " + (Greenfoot.getMicLevel() >= 0));
        System.out.println("Nutzer " + UserInfo.isStorageAvailable() + " " + UserInfo.getMyInfo());
        getWorld().showText("fertig", 100, 50);
        Greenfoot.stop();`),
  });
  for (const text of ['Farbe 120', 'Objekte 2 2 2']) await expect(ide.output).toContainText(text);
  await ide.page.click('#act');
  for (const text of ['Nachbarn 1 1 true', 'Zufall true Mikro true', 'Nutzer ']) await expect(ide.output).toContainText(text);
  await expect(ide.status).toHaveText('Pausiert.');
  await expect(ide.output).not.toContainText(/Error|CheerpJ/);
});
