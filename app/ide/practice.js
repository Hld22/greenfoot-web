import { java } from '../vendor/vendor.js';
import { maskJava, describeSource } from './java.js';
import { $, el, showMenu } from './ui.js';

const lineAt = (source, offset) => source.slice(0, offset).split('\n').length;

export function methodMenu(editor, source) {
  const { left, bottom } = $('fileTitle').getBoundingClientRect();
  const items = [{ header: 'Springe zur Definition' }, { label: 'Klassenanfang', action: () => editor.goTo(1) }];
  // Parse on demand. CodeMirror may have parsed only the visible page.
  java().language.parser.parse(source).iterate({ enter(ref) {
    if (!['MethodDeclaration', 'ConstructorDeclaration'].includes(ref.name)) return;
    const name = ref.node.getChild('Definition');
    const params = ref.node.getChild('FormalParameters');
    if (!name || !params) return;
    const line = editor.lineAt(name.from);
    const signature = source.slice(name.from, params.to).replace(/\s+/g, ' ');
    items.push({ label: line + ' · ' + signature, action: () => editor.goTo(line) });
  } });
  showMenu(left, bottom, items);
}

// Ask about a single, isolated statement under explicit starting conditions.
// Do not execute student code or guess the state of a running world.
function projectQuestion(source) {
  const code = maskJava(source);
  const parent = describeSource(source)?.parent;
  if (parent === 'Actor') {
    const turn = /\bturn\s*\(\s*(-?(?:0|[1-9]\d{0,3}))\s*\)\s*;/g;
    for (const match of code.matchAll(turn)) {
      if (match.index && /[\p{L}\p{N}_$.]/u.test(code[match.index - 1])) continue;
      const angle = Number(match[1]);
      if (angle % 90 !== 0) continue;
      const answers = ['Nach rechts', 'Nach unten', 'Nach links', 'Nach oben'];
      const index = ((angle / 90) % 4 + 4) % 4;
      return {
        line: lineAt(source, match.index), code: 'turn(' + angle + ');',
        prompt: 'Die Figur schaut nach rechts. Wohin schaut sie nach diesem einen Aufruf?',
        answers, index, hint: 'Zeichne einen Pfeil. Jede Vierteldrehung entspricht 90°. Positive Winkel drehen im Uhrzeigersinn.',
        why: 'Greenfoot zählt ab rechts im Uhrzeigersinn. Die neue Richtung ist ' + index * 90 + '°. Eine volle Drehung hat 360°.',
      };
    }
    const move = /\bmove\s*\(\s*([1-9]\d?)\s*\)\s*;/.exec(code);
    if (move) {
      const steps = Number(move[1]);
      return {
        line: lineAt(source, move.index), code: 'move(' + steps + ');',
        prompt: 'Die Figur startet bei (2, 3) und schaut nach rechts. Der Weg ist frei und lang genug. Wo steht sie danach?',
        answers: [`(2, ${3 + steps})`, `(${2 + steps}, 3)`, '(2, 3)'], index: 1,
        hint: 'Die erste Zahl gibt die Spalte an. Welcher Wert wächst bei einer Bewegung nach rechts?',
        why: 'Die Spalte erhöht sich von 2 auf ' + (2 + steps) + '. Die Zeile bleibt 3.',
      };
    }
  }
  if (parent === 'World') {
    const size = /\bsuper\s*\(\s*([1-9]\d{0,4})\s*,\s*([1-9]\d{0,4})\s*,\s*([1-9]\d{0,4})\s*\)\s*;/.exec(code);
    if (size) {
      const [, width, height, cell] = size;
      return {
        line: lineAt(source, size.index), code: `super(${width}, ${height}, ${cell});`,
        prompt: 'Welche Koordinaten hat das Feld ganz unten rechts?',
        answers: [`(${width}, ${height})`, `(${width - 1}, ${height - 1})`, `(${width}, ${height - 1})`], index: 1,
        hint: 'Oben links liegt (0, 0). Zähle die Spalten und Zeilen jeweils ab 0.',
        why: 'Die letzte Spalte hat die Nummer ' + (width - 1) + ', die letzte Zeile ' + (height - 1) + '. Der dritte Wert ist die Zellgröße in Pixeln.',
      };
    }
  }
}

const examples = [
  {
    code: 'int punkte = 2;\nif (punkte < 3) {\n    punkte = punkte + 2;\n}',
    prompt: 'Welchen Wert hat punkte am Ende?', answers: ['2', '3', '4'], index: 2,
    hint: 'Prüfe zuerst, ob 2 kleiner als 3 ist. Wie oft wird der Block ausgeführt?',
    why: 'Die Bedingung ist wahr. Der Block läuft einmal und addiert 2 zum Startwert 2.',
  },
  {
    code: 'int summe = 0;\nfor (int i = 1; i < 4; i++) {\n    summe += i;\n}',
    prompt: 'Welchen Wert hat summe nach der Schleife?', answers: ['6', '10', '3'], index: 0,
    hint: 'Schreibe für jeden Durchlauf die Werte von i und summe auf. Darf i gleich 4 sein?',
    why: 'Die Schleife addiert 1, 2 und 3. Bei i = 4 ist die Bedingung falsch. Die Summe ist 6.',
  },
  {
    code: 'boolean frei = false;\nif (!frei) {\n    turn(90);\n} else {\n    move(1);\n}',
    prompt: 'Welche Methode wird aufgerufen?', answers: ['move(1)', 'turn(90)', 'Beide'], index: 1,
    hint: 'Das Ausrufezeichen kehrt einen Wahrheitswert um. Welchen Wert hat !frei?',
    why: 'Aus false wird true. Die Figur dreht sich. Der else-Zweig wird übersprungen.',
  },
  {
    code: 'private int schritte = 0;\n\npublic void act() {\n    schritte++;\n}',
    prompt: 'Eine neue Figur bekommt drei Act-Aufrufe. Welchen Wert hat schritte danach?', answers: ['1', '0', '3'], index: 2,
    hint: 'Liegt die Variable in der Methode oder gehört sie zum Objekt?',
    why: 'Das Objekt behält sein Attribut zwischen den Aufrufen. Jedes ++ erhöht es um eins. Eine lokale Variable in act() würde bei jedem Aufruf neu angelegt.',
  },
];

export function showQuiz(editor, source) {
  const questions = [projectQuestion(source), ...examples].filter(Boolean);
  const box = el('dialog', { id: 'quizDialog', 'aria-labelledby': 'quizTitle', onclose: () => box.remove() });
  function show(i) {
    const q = questions[i];
    const feedback = el('p', { role: 'status' });
    const hint = el('button', { onclick: () => { feedback.textContent = q.hint; } }, 'Hinweis');
    const last = i === questions.length - 1;
    const next = el('button', { className: 'primary', hidden: true, onclick: () => last ? box.close() : show(i + 1) }, last ? 'Fertig' : 'Weiter');
    const answers = q.answers.map((answer, j) => el('button', { onclick: () => {
      if (j !== q.index) {
        feedback.textContent = 'Versuche es noch einmal. ' + q.hint;
        return;
      }
      feedback.textContent = 'Richtig! ' + q.why;
      for (const option of answers) option.disabled = true;
      answers[j].classList.add('correct');
      hint.hidden = true;
      next.hidden = false;
      next.focus();
    } }, answer));
    box.replaceChildren(
      el('h2', { id: 'quizTitle' }, `Lerncheck · ${i + 1} von ${questions.length}`),
      q.line ? el('button', { className: 'small quiet', onclick: () => {
        box.close();
        editor.goTo(q.line);
      } }, editor.path + ' · Zu Zeile ' + q.line) : el('small', {}, 'Übungsbeispiel'),
      el('p', {}, q.prompt), el('pre', {}, q.code),
      el('div', { className: 'answers' }, ...answers), feedback,
      el('div', { className: 'buttons' }, el('button', { onclick: () => box.close() }, 'Schließen'), hint, next));
    if (box.open) answers[0].focus();
    else answers[0].autofocus = true;
  }
  show(0);
  document.body.append(box);
  box.showModal();
}
