// Pure functions, no browser needed.
import { test, expect } from '@playwright/test';
import JSZip from 'jszip';
import { describeSource, explain, insertPrepare, validClassName } from '../app/ide/java.js';
import { Project } from '../app/ide/project.js';
import { tipsFor } from '../app/ide/learning.js';
import { syntaxProblems } from '../app/ide/syntax.js';

test('reads class name and parent, ignoring comments and strings', () => {
  expect(describeSource('// class Falsch extends World\n/* class X */ public abstract class Käfer extends Actor {')).toEqual({ abstract: true, kind: 'class', name: 'Käfer', parent: 'Actor' });
  expect(describeSource('String s = "class A extends B";')).toBeNull();
});

test('checks class names', () => {
  expect(['Rover', 'Käfer', '_x1'].every(validClassName)).toBe(true);
  expect(['2x', 'a b', 'class', '', 'a-b'].some(validClassName)).toBe(false);
});

const LINES = ['Rover \u0002Rover:1\u0002 = new Rover();', 'addObject(\u0002Rover:1\u0002, 4, 4);'];

test('saving the world creates prepare() and its call', () => {
  const result = insertPrepare('public class Planet extends World\n{\n    // Planet() { }\n    public Planet()\n    {\n        super(16, 12, 50);\n    }\n}\n', 'Planet', LINES);
  expect(result).toContain('super(16, 12, 50);\n        prepare();\n    }');
  expect(result).toContain('    private void prepare()\n    {\n        Rover rover = new Rover();\n        addObject(rover, 4, 4);\n    }\n}\n');
});

test('saving the world again extends prepare() with free names', () => {
  const once = insertPrepare('class Planet extends World {\n    Planet() {\n        super(1, 1, 1);\n    }\n}\n', 'Planet', LINES);
  const twice = insertPrepare(once, 'Planet', LINES);
  expect(twice.match(/void prepare\(\)/g)).toHaveLength(1);
  expect(twice.match(/ prepare\(\);/g)).toHaveLength(1);
  expect(twice).toContain('Rover rover2 = new Rover();\n        addObject(rover2, 4, 4);');
});

test('explains common compiler errors in German', () => {
  expect(explain({ code: 'compiler.err.expected', message: "';' expected" })).toBe('Hier fehlt ein Semikolon.');
  expect(explain({ code: 'compiler.err.cant.resolve.location.args', message: 'cannot find symbol\n  symbol:   method fahr()\n  location: class Rover' })).toContain('Die Methode „fahr()“ ist nicht bekannt');
  expect(explain({ code: 'compiler.err.something.else', message: '' })).toBe('');
});

const archive = async files => {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return new File([await zip.generateAsync({ type: 'uint8array' })], 'Paket.zip');
};

test('keeps old windows-1252 projects in their encoding', async () => {
  const source = Buffer.from('class Hügel {}\r\n', 'latin1');
  const project = await Project.fromZip(await archive({ 'P/project.greenfoot': 'project.charset=windows-1252\n', 'P/Hügel.java': source, 'P/Rein.java': 'class Rein {}\r\n', '__MACOSX/P/._project.greenfoot': 'x' }));
  expect(project.name).toBe('P');
  expect(project.text('Hügel.java')).toBe('class Hügel {}\n');
  const saved = await JSZip.loadAsync(await (await project.toZip()).arrayBuffer());
  expect((await saved.file('P/Hügel.java').async('nodebuffer')).equals(source)).toBe(true);
  expect(await saved.file('P/project.greenfoot').async('string')).toContain('project.charset=windows-1252');

  project.setText('Rein.java', 'class Rein { String s = "→"; }\n');
  const unicode = await JSZip.loadAsync(await (await project.toZip()).arrayBuffer());
  expect(await unicode.file('P/Hügel.java').async('string')).toBe('class Hügel {}\r\n');
  expect(await unicode.file('P/project.greenfoot').async('string')).toContain('project.charset=UTF-8');
});

test('imports broken sources and binary files, but nothing outside the scenario', async () => {
  const project = await Project.fromZip(await archive({ 'a/P/project.greenfoot': '', 'a/P/Kaputt.java': 'public class Kaputt extends Actor { void x( }', 'a/P/images/x.png': Buffer.from([137, 80, 0, 255]), 'draussen/fremd.txt': 'x' }));
  expect(project.paths).toEqual(['images/x.png', 'Kaputt.java', 'project.greenfoot']);
  expect(project.classes[0]).toMatchObject({ name: 'Kaputt', parent: 'Actor' });
  expect([...project.files.get('images/x.png').bytes]).toEqual([137, 80, 0, 255]);
});

test('reads and writes project settings', () => {
  const project = new Project('P');
  project.setProperty('class.Käfer.image', 'käfer:1.png');
  expect(project.text('project.greenfoot')).toContain('class.K\\u00e4fer.image=k\\u00e4fer\\:1.png');
  expect(project.property('class.Käfer.image')).toBe('käfer:1.png');
  project.setProperty('class.Käfer.image', null);
  expect(project.property('class.Käfer.image')).toBeUndefined();
});

test('rejects archives that are not scenarios', async () => {
  await expect(Project.fromZip(new File(['kein zip'], 'x.zip'))).rejects.toThrow('kein lesbares ZIP');
  await expect(Project.fromZip(await archive({ 'a.txt': 'x' }))).rejects.toThrow('kein Greenfoot-Szenario');
});

test('clip finds open braces and likely mistakes without reading comments as code', () => {
  const tips = tipsFor('class Käfer {\n  // }\n  void act() {\n    if (x = 2) { move(1); }\n    String s = "}";\n  }');
  expect(tips[0]).toMatchObject({ title: 'Block noch offen', line: 1 });
  expect(tips.some(t => t.line === 4 && t.title.includes('Vergleich'))).toBeTruthy();
  expect(tipsFor('class A { void act(){ if (x == 2) {} } }').some(t => t.title.includes('Vergleich'))).toBeFalsy();
  expect(tipsFor('class A {}', [{ severity: 'error', line: 2, code: 'compiler.err.expected', message: "';' expected" }])[0].text).toContain('Semikolon');
});

test('worksheets survive ZIP export, but are never sent to Java', async () => {
  const pdf = Buffer.from('%PDF-1.6\nabc\n%%EOF');
  const project = await Project.fromZip(await archive({ 'P/A.java': 'class A {}', 'P/Arbeitsblätter/Ä.PDF': pdf }));
  const { files, zip } = await project.forRuntime();
  expect(files.has('Arbeitsblätter/Ä.PDF')).toBe(false);
  expect((await JSZip.loadAsync(zip)).file(/\.pdf$/i)).toHaveLength(0);
  const reopened = await Project.fromZip(await project.toZip());
  expect(Buffer.from(reopened.files.get('Arbeitsblätter/Ä.PDF').bytes)).toEqual(pdf);
});

test('clip distinguishes an empty body from a valid nested call and do-while', () => {
  const hints = tipsFor('class A {\n void act() {\n  if (Greenfoot.isKeyDown("right")) laufe(0);\n  do { move(1); } while (x);\n  if (ok());\n }\n}');
  expect(hints.filter(t => t.title === 'Leere Anweisung').map(t => t.line)).toEqual([5]);
});

test('syntax handles escapes, brackets, comments, incomplete expressions and tabs', () => {
  const check = body => syntaxProblems('class A {\n void act(){\n' + body + '\n }\n}');
  expect(check('\tmove(1) // test')[0]).toMatchObject({ line: 3, column: 16 });
  expect(check('foo(1) /* comment */\nturn(90)')).toHaveLength(2);
  expect(check('if (x > ) { move(1); }')[0].text).toContain('Operator');
  expect(check('if () {}')[0].text).toContain('Bedingung');
  expect(check('int x = ;')[0].text).toContain('Wert');
  expect(check('String s = "foo;')[0].text).toContain('Anführungszeichen');
  expect(check('/* unclosed')[0].text).toContain('Kommentar');
  expect(check('move(1];')[0].text).toContain('„)“');
  expect(check('String message = "\\"}"; /* ( */\nchar c = \'[\'; // )\nfoo()\n.bar();')).toEqual([]);
  expect(check('for (int i=0; i<10; i++) { if (i==1) continue; move(i); }')).toEqual([]);
});
