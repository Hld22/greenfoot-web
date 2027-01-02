// Fast feedback for the open file. javac remains authoritative after a build.
import { java } from '../vendor/vendor.js';

const parser = java().language.parser;
const pairs = { '(': ')', '[': ']', '{': '}' };
const statements = new Set(['ExpressionStatement', 'LocalVariableDeclaration', 'FieldDeclaration',
  'ReturnStatement', 'BreakStatement', 'ContinueStatement', 'ThrowStatement', 'ImportDeclaration', 'PackageDeclaration']);

// Match javac's 8-column tab stops, including for diagnostics on an indented iPad line.
function position(source, at) {
  let line = 1, column = 1;
  for (let i = 0; i < at; i++) {
    if (source[i] === '\n') { line++; column = 1; }
    else column += source[i] === '\t' ? 8 - (column - 1) % 8 : 1;
  }
  return { line, column };
}

export function syntaxProblems(source, parsed) {
  const issues = [];
  const add = (at, text, extra = {}) => {
    const pos = position(source, at);
    if (!issues.some(d => d.line === pos.line)) {
      issues.push({ ...pos, text, length: 1, severity: 'error', live: true, ...extra });
    }
  };

  // Collect lexical problems first. A single missing quote can otherwise cause
  // a cascade of parser recovery errors on all the following lines.
  const stack = [];
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '/' && source[i + 1] === '/') {
      i = source.indexOf('\n', i + 2);
      if (i < 0) break;
    } else if (c === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      if (end < 0) { add(i, 'Der Kommentar braucht am Ende ein */.', { length: 2 }); return issues; }
      i = end + 1;
    } else if (c === '"' || c === "'") {
      const start = i;
      for (i++; i < source.length && source[i] !== '\n' && source[i] !== c; i++) {
        if (source[i] === '\\' && source[i + 1] !== '\n') i++;
      }
      if (source[i] !== c) {
        add(start, c === '"' ? 'Schließe den Text in dieser Zeile mit einem doppelten Anführungszeichen.' : 'Schließe das Zeichen mit einem einfachen Anführungszeichen.');
        return issues;
      }
    } else if (pairs[c]) stack.push({ at: i, close: pairs[c] });
    else if (')]}'.includes(c)) {
      const open = stack.pop();
      if (!open) { add(i, `Für „${c}“ fehlt die öffnende Klammer.`); return issues; }
      if (c !== open.close) {
        add(i, `Zur Klammer aus Zeile ${position(source, open.at).line} passt „${open.close}“. Prüfe die Reihenfolge.`);
        return issues;
      }
    }
  }
  if (stack.length) {
    const open = stack.at(-1);
    add(open.at, `Zu dieser Klammer fehlt „${open.close}“.`);
    return issues;
  }

  const tree = parsed?.length === source.length ? parsed : parser.parse(source);
  tree.iterate({ enter(ref) {
    if (issues.length >= 8) return false;
    if (!ref.type.isError) return;
    const node = ref.node;
    const parent = node.parent;
    let prev = node.prevSibling;
    while (prev && /Comment/.test(prev.name)) prev = prev.prevSibling;
    // The parser puts a zero-width missing token on the next line. Point at the
    // preceding statement instead, before any whitespace or trailing comment.
    if (statements.has(parent?.name) && ref.from === ref.to && prev && !node.nextSibling && prev.name !== ';') {
      if (prev.name === 'VariableDeclarator' && prev.lastChild?.type.isError) return;
      add(prev.to, 'Hier fehlt ein Semikolon.', { semicolon: prev.to });
    } else if (prev?.name === 'AssignOp') {
      add(prev.from, 'Rechts vom Zuweisungszeichen fehlt ein Wert.');
    } else if (prev?.name.endsWith('Op')) {
      add(prev.from, 'Hinter dem Operator fehlt ein Ausdruck.', { length: prev.to - prev.from });
    } else if (prev?.name === ',' && node.nextSibling?.name === ')') {
      add(prev.from, 'Nach dem Komma fehlt ein Argument. Ist das Komma zu viel?');
    } else if (prev && ['if', 'while', 'for'].includes(prev.name)) {
      add(prev.from, `Nach „${prev.name}“ gehören runde Klammern um die Bedingung.`, { length: prev.to - prev.from });
    } else if (parent?.parent?.name === 'ParenthesizedExpression' && parent.parent.parent?.name.match(/^(If|While)Statement$/)) {
      add(ref.from, 'Welche Bedingung soll hier geprüft werden?');
    } else if (ref.to > ref.from) {
      add(ref.from, 'Java kann diese Stelle nicht lesen. Prüfe das markierte Zeichen und die Anweisung davor.', { length: ref.to - ref.from });
    }
  } });
  return issues;
}
