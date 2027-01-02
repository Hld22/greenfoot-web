// Java editor based on CodeMirror 6, with one undo history per file.
import {
  EditorState, EditorView, ViewPlugin, Decoration, syntaxTree, foldGutter, foldKeymap, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, highlightSpecialChars,
  defaultKeymap, history, historyKeymap, indentWithTab, indentUnit, bracketMatching, indentOnInput, syntaxHighlighting, defaultHighlightStyle,
  autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, startCompletion, snippetCompletion, search, searchKeymap, highlightSelectionMatches,
  setDiagnostics, lintGutter, java, oneDark, Compartment,
} from '../vendor/vendor.js';
import { RESERVED, maskJava } from './java.js';
import { blockLines } from './learning.js';

const blocks = ViewPlugin.fromClass(class {
  constructor(view) { this.draw(view); }
  update(update) {
    if (update.docChanged || update.viewportChanged || syntaxTree(update.state) !== syntaxTree(update.startState)) this.draw(update.view);
  }
  draw(view) {
    const ranges = blockLines(syntaxTree(view.state), view.state.doc, view.viewport);
    this.decorations = Decoration.set(Array.from(ranges, ([at, css]) => Decoration.line({ class: css }).range(at)), true);
  }
}, { decorations: plugin => plugin.decorations });

function method(label, detail, info) {
  const name = label.slice(0, label.indexOf('('));
  const signature = label.slice(label.indexOf('(') + 1, -1).trim();
  const params = signature ? signature.split(',').map(p => '#{' + p.trim().split(/\s+/).pop() + '}') : [];
  const call = snippetCompletion(name + '(' + params.join(', ') + ')#{}', { label, detail, info, type: 'method' });
  const insert = call.apply;
  call.apply = (view, completion, from, to) => {
    if (view.state.sliceDoc(to, to + 1) === '(') {
      view.dispatch({ changes: { from, to, insert: name }, selection: { anchor: from + name.length + 1 }, userEvent: 'input.complete' });
    } else insert(view, completion, from, to);
  };
  return call;
}

const templates = [
  ['if', 'if (#{Bedingung}) {\n\t#{}\n}', 'Wenn die Bedingung wahr ist'],
  ['while', 'while (#{Bedingung}) {\n\t#{}\n}', 'Solange die Bedingung wahr ist'],
  ['for', 'for (int i = 0; i < #{Anzahl}; i++) {\n\t#{}\n}', 'Eine feste Anzahl an Wiederholungen'],
].map(([label, code, info]) => snippetCompletion(code, { label, detail: 'Block', info, type: 'keyword', boost: 2 }));

const API = [
  method('move(int distance)', 'void', 'Bewegt den Akteur in seine Blickrichtung.'),
  method('turn(int amount)', 'void', 'Dreht den Akteur um den Winkel.'),
  method('turnTowards(int x, int y)', 'void', 'Dreht den Akteur zu einer Position.'),
  method('setLocation(int x, int y)', 'void', 'Setzt den Akteur auf eine Position.'),
  method('setRotation(int rotation)', 'void', 'Setzt die Blickrichtung in Grad.'),
  method('getX()', 'int', 'Spalte des Akteurs.'), method('getY()', 'int', 'Zeile des Akteurs.'), method('getRotation()', 'int', 'Blickrichtung in Grad.'),
  method('isAtEdge()', 'boolean', 'Steht der Akteur am Rand der Welt?'), method('getWorld()', 'World', 'Die Welt des Akteurs.'),
  method('getImage()', 'GreenfootImage', 'Das Bild des Akteurs.'), method('setImage(String filename)', 'void', 'Setzt das Bild.'),
  method('isTouching(Class cls)', 'boolean', 'Berührt der Akteur ein Objekt dieser Klasse?'), method('removeTouching(Class cls)', 'void', 'Entfernt ein berührtes Objekt.'),
  method('getOneIntersectingObject(Class cls)', 'Actor', 'Ein berührtes Objekt oder null.'),
  method('getOneObjectAtOffset(int dx, int dy, Class cls)', 'Actor', 'Ein Objekt an einer relativen Position oder null.'),
  method('getIntersectingObjects(Class cls)', 'List', 'Alle berührten Objekte.'), method('getObjectsInRange(int radius, Class cls)', 'List', 'Alle Objekte im Umkreis.'),
  method('addObject(Actor object, int x, int y)', 'void', 'Fügt der Welt ein Objekt hinzu.'), method('removeObject(Actor object)', 'void', 'Entfernt ein Objekt aus der Welt.'),
  method('getObjects(Class cls)', 'List', 'Alle Objekte einer Klasse.'), method('getWidth()', 'int', 'Breite.'), method('getHeight()', 'int', 'Höhe.'),
  method('setBackground(String filename)', 'void', 'Setzt das Hintergrundbild.'), method('setPaintOrder(Class... classes)', 'void', 'Legt fest, was oben gezeichnet wird.'),
  method('showText(String text, int x, int y)', 'void', 'Zeigt Text in der Welt.'),
  method('Greenfoot.isKeyDown(String key)', 'boolean', 'Ist die Taste gedrückt? Zum Beispiel "left" oder "space".'), method('Greenfoot.getKey()', 'String', 'Zuletzt gedrückte Taste oder null.'),
  method('Greenfoot.mouseClicked(Object obj)', 'boolean', 'Wurde das Objekt angeklickt?'), method('Greenfoot.getMouseInfo()', 'MouseInfo', 'Angaben zur Maus.'),
  method('Greenfoot.getRandomNumber(int limit)', 'int', 'Zufallszahl von 0 bis limit - 1.'), method('Greenfoot.delay(int time)', 'void', 'Wartet einige Schritte.'),
  method('Greenfoot.playSound(String file)', 'void', 'Spielt einen Klang.'), method('Greenfoot.ask(String prompt)', 'String', 'Fragt nach einer Eingabe.'),
  method('Greenfoot.setSpeed(int speed)', 'void', 'Setzt das Tempo (1 bis 100).'), method('Greenfoot.setWorld(World world)', 'void', 'Wechselt die Welt.'),
  method('Greenfoot.start()', 'void', 'Startet die Simulation.'), method('Greenfoot.stop()', 'void', 'Hält die Simulation an.'),
  method('System.out.println(String text)', 'void', 'Schreibt in die Ausgabe.'),
];

const KEYWORDS = [...RESERVED].filter(word => !templates.some(t => t.label === word)).map(label => ({ label, type: 'keyword', boost: -1 }));
const TYPES = ['Actor', 'World', 'Greenfoot', 'GreenfootImage', 'GreenfootSound', 'MouseInfo', 'Color', 'Font', 'String', 'Math', 'List', 'ArrayList', 'System']
  .map(label => ({ label, type: 'class' }));

const look = () => document.documentElement.dataset.theme === 'dark' ? oneDark : syntaxHighlighting(defaultHighlightStyle);

export function createEditor(parent, { onChange, onSave, methodNames, classNames }) {
  const theme = new Compartment();
  const writable = new Compartment();
  const shading = new Compartment();
  const wrapping = new Compartment();
  let wrap = false;
  const lines = () => wrap ? EditorView.lineWrapping : [];
  const states = new Map();
  let current = null;

  const complete = context => {
    if (!current?.endsWith('.java')) return null;
    const token = syntaxTree(context.state).resolveInner(context.pos, -1);
    if (/Comment|StringLiteral|CharacterLiteral|TextBlock/.test(token.name)) return null;
    const word = context.matchBefore(/(?:Greenfoot|System\.out)\.[\p{L}\p{N}_$]*|[\p{L}_$][\p{L}\p{N}_$]*/u);
    const from = word?.from ?? context.pos;
    const prefix = context.state.sliceDoc(Math.max(0, from - 30), from);
    const member = /(?:this|getWorld\(\))\.$/.test(prefix);
    if (!word && !context.explicit && !member) return null;
    const qualified = word?.text.includes('.');
    const world = prefix.endsWith('getWorld().');
    const own = methodNames(current).map(signature => ({ ...method(signature, 'Projekt', 'Methode aus deiner Klasse oder einer Oberklasse.'), boost: 4 }));
    const classes = classNames().map(label => ({ label, type: 'class', detail: 'Projekt', boost: 2 }));
    const variables = new Set();
    const before = maskJava(context.state.sliceDoc(0, from));
    for (const match of before.matchAll(/(?:\b(?:boolean|byte|short|int|long|float|double|char|var)|\b[A-ZÄÖÜ]\w*)\s+([\p{L}_$][\p{L}\p{N}_$]*)\s*(?=[=;,)])/gu)) variables.add(match[1]);
    const locals = [...variables].map(label => ({ label, type: 'variable', detail: 'Variable', boost: 2 }));
    const api = qualified ? API.filter(item => item.label.startsWith(word.text.split('.')[0] + '.'))
      : world ? API.filter(item => /^(?:addObject|removeObject|getObjects|getWidth|getHeight|setBackground|setPaintOrder|showText)\(/.test(item.label))
      : API;
    const options = qualified || world ? api : [...own, ...locals, ...classes, ...templates, ...api, ...TYPES, ...KEYWORDS];
    return { from, options, validFor: /^[\p{L}\p{N}_$]*$/u };
  };

  const extensions = [
    lineNumbers(), foldGutter(), lintGutter(), highlightActiveLineGutter(), highlightSpecialChars(), history(), drawSelection(), indentOnInput(), bracketMatching(),
    closeBrackets(), highlightActiveLine(), highlightSelectionMatches(), search({ top: true }), java(), indentUnit.of('    '), EditorState.tabSize.of(4),
    autocompletion({ override: [complete], activateOnTypingDelay: 140 }),
    keymap.of([{ key: 'Mod-s', preventDefault: true, run: () => (onSave(), true) }, ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...completionKeymap, ...foldKeymap, indentWithTab]),
    theme.of(look()),
    writable.of([]), shading.of([]), wrapping.of(lines()),
    EditorView.contentAttributes.of({ 'aria-label': 'Quelltext', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
    EditorView.updateListener.of(update => { if (update.docChanged && current) onChange(current, update.state.doc.toString()); }),
  ];
  const fresh = text => EditorState.create({ doc: text, extensions });
  const view = new EditorView({ parent, state: fresh('') });

  return {
    get path() { return current; },
    wrapLines(enabled) {
      wrap = enabled;
      view.dispatch({ effects: wrapping.reconfigure(lines()) });
    },
    applyTheme() { view.dispatch({ effects: theme.reconfigure(look()) }); },
    insertKey(key) {
      if (view.state.readOnly) return;
      view.dispatch({ ...view.state.replaceSelection(key), scrollIntoView: true, userEvent: 'input.type' });
      view.focus();
    },
    insertSemicolon(at) {
      view.dispatch({ changes: { from: at, insert: ';' }, selection: { anchor: at + 1 }, scrollIntoView: true, userEvent: 'input.fix' });
      view.focus();
    },
    open(path, text, readOnly = false) {
      if (current) states.set(current, view.state);
      current = null; // replacing the state is not an edit
      const saved = states.get(path);
      view.setState(saved && saved.doc.toString() === text ? saved : fresh(text));
      view.dispatch({ effects: [theme.reconfigure(look()), wrapping.reconfigure(lines()), shading.reconfigure(path.endsWith('.java') ? blocks : []), writable.reconfigure(EditorState.readOnly.of(readOnly))] });
      current = path;
    },
    /** Replaces the text as an undoable edit. */
    replace(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); },
    clear() {
      states.clear();
      current = null;
      view.setState(fresh(''));
      view.dispatch({ effects: theme.reconfigure(look()) });
    },
    forget(path) {
      states.delete(path);
      if (current === path) current = null;
    },
    showProblems(problems) {
      const doc = view.state.doc;
      view.dispatch(setDiagnostics(view.state, problems.filter(p => p.line >= 1 && p.line <= doc.lines).map(p => {
        const line = doc.line(p.line);
        const from = Math.min(line.from + Math.max(0, column(line.text, p.column)), line.to);
        const to = Math.min(from + p.length, line.to);
        return { from: from === to && from > line.from ? from - 1 : from, to, severity: p.severity, message: p.text };
      })));
    },
    goTo(line, col = 1) {
      const target = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines)));
      view.dispatch({ selection: { anchor: Math.min(target.from + Math.max(0, column(target.text, col)), target.to) }, effects: EditorView.scrollIntoView(target.from, { y: 'center' }) });
      view.focus();
    },
    focus() { view.focus(); },
    complete() { view.focus(); startCompletion(view); },
    get tree() { return syntaxTree(view.state); },
    lineAt(offset) { return view.state.doc.lineAt(offset).number; },
    get line() { return this.lineAt(view.state.selection.main.head); },
  };
}

/** javac counts a tab as advancing to the next multiple of eight. */
function column(text, wanted) {
  let col = 1;
  let i = 0;
  while (i < text.length && col < wanted) col += text[i++] === '\t' ? 8 - (col - 1) % 8 : 1;
  return i;
}
