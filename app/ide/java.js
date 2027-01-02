// Small, tolerant helpers for Java source that may not compile yet.

/** Blanks out comments, strings and character literals; positions stay the same. */
export function maskJava(source) {
  return source.replace(/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?/g,
    match => match.replace(/[^\n]/g, ' '));
}

/** The first top-level type of a file: { name, parent, kind, abstract } or null. */
export function describeSource(source) {
  const match = /((?:\b(?:public|abstract|final)\s+)*)\b(class|interface|enum)\s+([\p{L}_$][\p{L}\p{N}_$]*)(?:\s*<[^{]*?>)?(?:\s+extends\s+([\p{L}\p{N}_$.]+))?/u.exec(maskJava(source));
  if (!match) return null;
  return { abstract: /abstract/.test(match[1]), kind: match[2], name: match[3], parent: (match[4] || '').split('.').pop() };
}

export const RESERVED = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum extends ' +
  'final finally float for goto if implements import instanceof int interface long native new package private protected public return short static ' +
  'strictfp super switch synchronized this throw throws transient try void volatile while true false null var').split(' '));

export function validClassName(name) {
  return /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(name) && !RESERVED.has(name);
}

function closingBrace(masked, open) {
  for (let i = open, depth = 0; i < masked.length; i++) {
    if (masked[i] === '{') depth++;
    else if (masked[i] === '}' && --depth === 0) return i;
  }
  return -1;
}

/** Inserts text on its own line before the closing brace at the given position. */
function beforeBrace(source, brace, text) {
  const lineStart = source.lastIndexOf('\n', brace - 1) + 1;
  const ownLine = !source.slice(lineStart, brace).trim();
  return ownLine ? source.slice(0, lineStart) + text + source.slice(lineStart) : source.slice(0, brace) + '\n' + text + source.slice(brace);
}

/**
 * "Save the world": appends the statements to prepare(), creating the method and
 * its call in the constructor if needed. Markers \u0002Type:n\u0002 become variable names.
 */
export function insertPrepare(source, className, lines) {
  const used = new Set(maskJava(source).match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) || []);
  const names = new Map();
  const code = lines.map(line => line.replace(/\u0002([^:]+):(\d+)\u0002/g, (marker, type) => {
    if (!names.has(marker)) {
      const base = type[0].toLowerCase() + type.slice(1);
      let name = base;
      for (let n = 2; used.has(name) || RESERVED.has(name); n++) name = base + n;
      used.add(name);
      names.set(marker, name);
    }
    return names.get(marker);
  })).map(line => '        ' + line + '\n').join('');

  let masked = maskJava(source);
  const existing = /\bvoid\s+prepare\s*\(\s*\)\s*\{/.exec(masked);
  if (existing) {
    const end = closingBrace(masked, existing.index + existing[0].length - 1);
    if (end < 0) throw new Error('Das Ende der Methode prepare() wurde nicht gefunden.');
    return beforeBrace(source, end, code);
  }

  const constructor = new RegExp(`(?<!new\\s+)(?<![\\p{L}\\p{N}_$.])${className.replace(/\$/g, '\\$')}\\s*\\(\\s*\\)\\s*\\{`, 'u').exec(masked);
  if (!constructor) throw new Error(`${className} hat keinen Konstruktor ohne Parameter.`);
  const constructorEnd = closingBrace(masked, constructor.index + constructor[0].length - 1);
  if (constructorEnd < 0) throw new Error('Das Ende des Konstruktors wurde nicht gefunden.');
  source = beforeBrace(source, constructorEnd, '        prepare();\n');

  masked = maskJava(source);
  const head = new RegExp(`\\bclass\\s+${className.replace(/\$/g, '\\$')}\\b[^{]*\\{`, 'u').exec(masked);
  const classEnd = head ? closingBrace(masked, head.index + head[0].length - 1) : -1;
  if (classEnd < 0) throw new Error('Das Ende der Klasse wurde nicht gefunden.');
  return beforeBrace(source, classEnd, `
    /**
     * Bereitet die Welt für den Programmstart vor: erzeugt die Anfangsobjekte
     * und fügt sie der Welt hinzu.
     */
    private void prepare()
    {
${code}    }
`);
}

export function classTemplate(name, parent) {
  if (parent === 'World') {
    return `import greenfoot.*;

public class ${name} extends World
{
    public ${name}()
    {
        // Eine Welt mit 12 x 8 Zellen, jede Zelle ist 50 x 50 Pixel groß.
        super(12, 8, 50);
    }
}
`;
  }
  const actor = parent && parent !== 'Object';
  return `import greenfoot.*;

public class ${name}${actor ? ` extends ${parent}` : ''}
{
${actor ? `    /**
     * Wird bei jedem Schritt der Simulation einmal ausgeführt.
     */
    public void act()
    {
        
    }
` : `    public ${name}()
    {
        
    }
`}}
`;
}

// German explanations for the compiler errors beginners meet most often.
const EXPLANATIONS = [
  [/^compiler\.err\.unclosed\.comment/, () => 'Am Ende des Kommentars fehlt */.'],
  [/^compiler\.err\.unclosed\.char\.lit/, () => 'Schließe das Zeichen mit einem einfachen Anführungszeichen. Für Text brauchst du doppelte Anführungszeichen.'],
  [/^compiler\.err\.empty\.char\.lit/, () => 'Zwischen den einfachen Anführungszeichen muss genau ein Zeichen stehen.'],
  [/^compiler\.err\.illegal\.escape\.char/, () => 'Nach dem umgekehrten Schrägstrich steht ein ungültiges Zeichen. Für einen Zeilenumbruch nutze \\n.'],
  [/^compiler\.err\.illegal\.char/, () => 'Dieses Zeichen ist in Java hier nicht erlaubt. Prüfe auch, ob die Tastatur gerade Anführungszeichen in typografische umgewandelt hat.'],
  [/^compiler\.err\.invalid\.meth\.decl\.ret\.type\.req/, () => 'Vor dem Methodennamen fehlt der Rückgabetyp, zum Beispiel void. Ein Konstruktor muss exakt wie die Klasse heißen.'],
  [/^compiler\.err\.break\.outside/, () => 'break braucht eine Schleife oder eine switch-Anweisung. Prüfe deine geschweiften Klammern.'],
  [/^compiler\.err\.continue\.outside/, () => 'continue kann nur innerhalb einer Schleife zum nächsten Durchlauf springen.'],
  [/^compiler\.err\.non-static\.cant\.be\.ref/, () => 'Für diesen Aufruf brauchst du ein Objekt. Prüfe, ob die umgebende Methode static sein soll.'],
  [/^compiler\.err\.cant\.assign\.val\.to\.final/, () => 'Dieser Wert ist mit final festgelegt und kann nicht erneut gesetzt werden.'],
  [/^compiler\.err\.expected/, m => /';'/.test(m) ? 'Hier fehlt ein Semikolon.' : /'\)'/.test(m) ? 'Hier fehlt eine schließende Klammer „)“.' : /'\('/.test(m) ? 'Hier fehlt eine öffnende Klammer „(“.' : /<identifier>/.test(m) ? 'Hier wird ein Name erwartet. Steht eine Anweisung außerhalb einer Methode?' : 'Hier fehlt ein Zeichen.'],
  [/^compiler\.err\.premature\.eof/, () => 'Am Ende der Datei fehlt mindestens eine schließende geschweifte Klammer „}“.'],
  [/^compiler\.err\.cant\.resolve/, m => {
    const symbol = /symbol:\s+(variable|method|class)\s+(\S+)/.exec(m);
    const kind = { variable: 'Die Variable', method: 'Die Methode', class: 'Die Klasse' }[symbol?.[1]];
    return kind ? `${kind} „${symbol[2]}“ ist nicht bekannt. Schreibweise prüfen, auch Groß- und Kleinschreibung.` : 'Dieser Name ist nicht bekannt.';
  }],
  [/^compiler\.err\.prob\.found\.req/, m => {
    const types = /incompatible types: (\S+) cannot be converted to (\S+)/.exec(m);
    const short = type => type.replace(/^java\.lang\./, '');
    return types ? `Der Datentyp passt nicht: ${short(types[1])} kann nicht als ${short(types[2])} verwendet werden.` : 'Der Datentyp passt nicht.';
  }],
  [/^compiler\.err\.missing\.ret\.stmt/, () => 'Diese Methode muss einen Wert zurückgeben, aber nicht jeder Weg endet mit return.'],
  [/^compiler\.err\.already\.defined/, () => 'Dieser Name ist hier schon vergeben.'],
  [/^compiler\.err\.var\.might\.not\.have\.been\.initialized/, () => 'Die Variable hat hier noch keinen Wert.'],
  [/^compiler\.err\.unreachable\.stmt/, () => 'Diese Anweisung kann nie erreicht werden.'],
  [/^compiler\.err\.unclosed\.str\.lit/, () => 'Der Text ist nicht mit Anführungszeichen abgeschlossen.'],
  [/^compiler\.err\.not\.stmt/, () => 'Das ist keine vollständige Anweisung.'],
  [/^compiler\.err\.illegal\.start\.of\.(expr|type)/, () => 'Hier darf dieser Ausdruck nicht stehen. Fehlt davor eine Klammer „}“?'],
  [/^compiler\.err\.cant\.apply\.symbol/, () => 'Anzahl oder Datentypen der Parameter passen nicht zu dieser Methode.'],
  [/^compiler\.err\.class\.public\.should\.be\.in\.file/, () => 'Der Klassenname muss mit dem Dateinamen übereinstimmen.'],
  [/^compiler\.err\.else\.without\.if/, () => 'Zu diesem else gibt es kein if.'],
  [/^compiler\.err\.operator\.cant\.be\.applied/, () => 'Dieser Operator passt nicht zu den Datentypen.'],
];

export function explain({ code, message }) {
  return EXPLANATIONS.find(([pattern]) => pattern.test(code))?.[1](message) || '';
}
