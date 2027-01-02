// Local learning aids. All positions are in the original document, including comments.
import { maskJava, describeSource, explain } from './java.js';

export function blockKind(node) {
  switch (node.name) {
    case 'ClassBody': case 'InterfaceBody': case 'EnumBody': return 'class';
    case 'ConstructorBody': return 'method';
    case 'SwitchBlock': return 'branch';
    case 'Block':
      if (node.parent?.name === 'MethodDeclaration') return 'method';
      if (/^(While|For|EnhancedFor|Do)Statement$/.test(node.parent?.name)) return 'loop';
      return 'branch';
    default: return '';
  }
}

// Collect real brace tokens from Lezer. Missing delimiters are recovery nodes,
// and braces inside comments and literal strings are not Java blocks.
export function blockLines(tree, doc, { from, to }) {
  const lines = new Map();
  tree.iterate({ from, to, enter(ref) {
    const node = ref.node;
    const kind = blockKind(node);
    if (!kind || node.firstChild?.name !== '{' || node.lastChild?.name !== '}') return;
    const first = doc.lineAt(node.from).number;
    const last = doc.lineAt(node.to).number;
    const firstVisible = Math.max(first, doc.lineAt(from).number);
    const lastVisible = Math.min(last, doc.lineAt(to).number);
    // Children replace their parent's tint. A single decoration per line keeps
    // foreground colors, lint marks, selection and folded text intact.
    for (let i = firstVisible; i <= lastVisible; i++) {
      lines.set(doc.line(i).from, 'scope-' + kind + (i === first ? ' scope-open' : '') + (i === last ? ' scope-close' : ''));
    }
  } });
  return lines;
}

export function tipsFor(source, diagnostics = [], cursorLine = 1) {
  const tips = [];
  const add = (line, title, text) => tips.push({ line, title, text });
  for (const d of diagnostics.filter(d => d.severity === 'error')) {
    add(d.line, 'Beim Übersetzen', explain(d) || d.message || d.text);
  }
  const masked = maskJava(source);
  const stack = [];
  const lines = masked.split('\n');
  for (const [index, code] of lines.entries()) {
    const line = index + 1;
    for (const brace of code.match(/[{}]/g) || []) {
      if (brace === '{') stack.push(line);
      else if (!stack.pop()) add(line, 'Klammer ohne Anfang', 'Zu dieser } finde ich keine öffnende Klammer. Prüfe, wo dein Block beginnt.');
    }
    if (/\b(if|while|for)\s*\(.*\)\s*;\s*(?:\{|$)/.test(code) && !/^\s*}\s*while/.test(code))
      add(line, 'Leere Anweisung', 'Das Semikolon hinter der Bedingung beendet die Anweisung sofort. Soll der folgende Block dazugehören?');
    if (/\b(if|while)\s*\([^)]*[^=!<>+\-*/%&|^]=(?!=)/.test(code))
      add(line, 'Zuweisung oder Vergleich?', 'Ein einzelnes = speichert einen Wert. Möchtest du zwei Zahlen mit == vergleichen?');
    if (/\bwhile\s*\(\s*true\s*\)/.test(code))
      add(line, 'Schleife ohne Bedingung zum Beenden', 'Wie kommst du aus der Schleife heraus? Greenfoot ruft act() in jedem Schritt erneut auf.');
    if (/\b(?:move|turn|setLocation|setRotation|addObject|removeObject|showText)\s*\([^;]*\)\s*$/.test(code))
      add(line, 'Anweisung abschließen', 'Prüfe, ob nach diesem Methodenaufruf ein Semikolon fehlt.');
  }
  if (stack.length) tips.unshift({ line: stack.at(-1), title: 'Block noch offen', text: 'Hier steht eine öffnende {. Wo soll dieser Block mit } enden?' });
  const type = describeSource(source);
  const locate = pattern => lines.findIndex(line => pattern.test(line)) + 1;
  const act = locate(/\bvoid\s+act\s*\(/);
  const key = locate(/\bGreenfoot\.isKeyDown\s*\(/);
  const contact = locate(/\b(isTouching|removeTouching|getOneObjectAtOffset)\s*\(/);
  const focus = [];
  if (key) focus.push([key, 'Tastatur testen', 'Starte die Welt und halte eine der Tasten aus ' + typeName() + ' gedrückt. Welcher Methodenaufruf wird in jedem Schritt ausgeführt?']);
  if (contact) focus.push([contact, 'Berührung prüfen', 'Was liefert die Abfrage, wenn das gesuchte Objekt fehlt? Teste beide Fälle einzeln mit „Act“.']);
  if (act) focus.push([act, typeName() + ' in Aktion', /\bvoid\s+act\s*\(\s*\)\s*\{\s*\}/.test(masked) && type?.parent === 'Actor'
    ? 'Deine Methode act() ist leer. Probiere move(1); darin aus und klicke einmal auf „Act“. Ist ein Objekt dieser Klasse in der Welt?'
    : 'Lies act() von oben nach unten. Sage erst voraus, was ein einzelner Schritt tut. Vergleiche dann mit „Act“.']);
  if (type?.parent === 'World') {
    const placement = locate(/\baddObject\s*\(/);
    focus.push([placement || locate(/\bsuper\s*\(/), 'Die Welt ' + typeName(), placement
      ? 'Die letzten beiden Werte von addObject bestimmen Spalte und Zeile. Wo landet das Objekt, wenn du die Spalte um eins erhöhst?'
      : 'Bei super stehen die Spalten und Zeilen vor der Zellgröße. Platziere eine Figur über ihr Klassenmenü und speichere die Welt.']);
  }
  function typeName() { return type?.name || 'deiner Klasse'; }
  focus.sort(([a], [b]) => Math.abs(a - cursorLine) - Math.abs(b - cursorLine));
  for (const tip of focus) add(...tip);
  if (!tips.length) add(0, 'Nächster Schritt', 'Schreibe einen Methodennamen an und drücke Strg + Leertaste für Vorschläge. Mit „Übersetzen“ prüfst du dein Projekt.');
  return tips;
}
