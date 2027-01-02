// Greenfoot Web: connects project, editor and runtime.
import { $, el, showMenu, dialog, confirmDialog } from './ui.js';
import { syntaxProblems } from './syntax.js';
import { tipsFor } from './learning.js';
import { showHistory } from './history.js';
import { ipadKeys } from './ipad.js';
import { showQuiz, methodMenu } from './practice.js';
import { worksheets } from './worksheets.js';
import { createEditor } from './editor.js';
import { Project, storage, isImage, isSound, isWorksheet } from './project.js';
import { classTemplate, explain, insertPrepare, maskJava, validClassName } from './java.js';

const EXAMPLES = '../../projects/examples/';
const frame = $('runtime');

let project = null;
let runtime = null;
let selected = null;             // path shown in the editor panel
let compiled = null;             // last "compiled" event of the current sources
let dirty = new Set();           // sources changed since the last compile
let problems = [];
let world = null;                // current world, or null
let simulation = 'paused';
let phase = 'idle';              // 'idle' | 'booting' | 'compiling' | 'ready' | 'failed'
let worldSteps = 0;

// ---- Status and buttons -----------------------------------------------------

function status(text, kind = '') {
  $('status').textContent = text;
  $('status').className = kind;
}

/** While a world is still being created there is nothing to pause yet. */
const isRunning = () => simulation === 'running' && !!world;

function refresh() {
  const loaded = !!project;
  const working = phase === 'booting' || phase === 'compiling';
  const running = isRunning();
  for (const id of ['export', 'newClass', 'addFile', 'worksheets', 'history']) $(id).disabled = !loaded;
  $('compile').disabled = !loaded || working;
  // With changed sources the buttons compile first, so they stay usable without a world.
  const usable = loaded && !working && (!!world || dirty.size > 0 || !compiled);
  $('run').disabled = !usable;
  $('run').textContent = running ? 'Pause' : 'Start';
  $('act').disabled = !usable || running;
  $('reset').disabled = !loaded || working && !world || !world && !dirty.size;
  $('saveWorld').disabled = !world || running || !worldSteps;
  $('projectName').textContent = project ? project.name : 'Kein Projekt';
  $('projectName').disabled = !loaded;
  $('worldTitle').textContent = world ? `Welt: ${world.name}` : 'Welt';
}

function selectTab(name) {
  if (name !== 'editor' && matchMedia('(max-width: 1000px)').matches) sheets.close();
  document.body.dataset.tab = name;
  for (const tab of document.querySelectorAll('#tabs button')) tab.setAttribute('aria-selected', tab.dataset.tab === name);
}
for (const tab of document.querySelectorAll('#tabs button')) tab.addEventListener('click', () => selectTab(tab.dataset.tab));

// ---- Saving in the browser --------------------------------------------------

let saveTimer = 0;
let revision = 0;
let pendingSave = null;
let failed = false;

function saveState(state, message, info = message) {
  $('storageInfo').hidden = false;
  $('storageInfo').dataset.state = state;
  $('saved').textContent = message;
  $('storageInfo').title = info;
  if ($('storageDialog')) {
    $('storageState').textContent = info;
    $('retrySave').hidden = state !== 'error';
  }
}

function scheduleSave() {
  revision++;
  saveState('pending', 'Speichert …');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 350);
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  const target = project;
  const version = ++revision;
  saveState('pending', 'Speichert …');
  const current = () => target === project && version === revision;
  pendingSave = storage.save(target).then(() => {
    if (!current()) return;
    failed = false;
    let info = 'Im Browser gespeichert. Unter „Projekte“ findest du deine lokalen Projekte.';
    try { localStorage.setItem('greenfoot-web:last', target.id); }
    catch { info = 'Gespeichert. Öffne das Projekt nach dem Neuladen über „Projekte“.'; }
    saveState('saved', 'Im Browser gespeichert', info);
  }, error => {
    if (!current()) return;
    const message = error?.name === 'QuotaExceededError'
      ? 'Der Browserspeicher ist voll. Sichere dein Projekt jetzt als ZIP.'
      : 'Der Browser konnte das Projekt nicht speichern. Sichere es jetzt als ZIP.';
    saveState('error', 'Nicht gespeichert!', message);
    if (!failed) print(message + '\n', 'error');
    failed = true;
  });
  return pendingSave;
}

// Do not silently drop edits on a project change if IndexedDB failed.
async function canSwitch() {
  if (!project) return true;
  let writing;
  do {
    writing = saveTimer ? save() : pendingSave;
    await writing;
  } while (writing !== pendingSave || saveTimer);
  return !failed || confirmDialog('Ungespeicherte Änderungen',
    'Der Browser konnte dein Projekt nicht sichern. Mit „Abbrechen“ kannst du zuerst eine ZIP-Kopie speichern.', 'Trotzdem wechseln');
}

addEventListener('pagehide', () => { if (saveTimer) save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) save(); });

$('history').onclick = () => showHistory(project, openProject);
$('storageInfo').onclick = () => {
  const box = $('storageTemplate').content.firstElementChild.cloneNode(true);
  document.body.append(box);
  box.onclose = () => box.remove();
  $('storageState').textContent = $('storageInfo').title;
  $('retrySave').hidden = !failed;
  $('retrySave').onclick = () => save();
  $('backup').onclick = () => { box.close(); $('export').click(); };
  $('openHistory').onclick = () => { box.close(); $('history').click(); };
  $('closeStorage').onclick = () => box.close();
  const persist = $('persist');
  const note = $('persistenceStatus');
  const report = granted => {
    persist.hidden = granted || !navigator.storage?.persist;
    note.textContent = granted ? 'Der Browser hat dauerhaften Speicher gewährt. Eine ZIP-Kopie bleibt sinnvoll.'
      : 'Bei Platzmangel kann der Browser gespeicherte Projekte entfernen.';
  };
  report(false);
  navigator.storage?.persisted?.().then(report).catch(() => report(false));
  persist.onclick = async () => {
    persist.disabled = true;
    try {
      if (await navigator.storage.persist()) return report(true);
    } catch { /* Storage API may be disabled in managed profiles. */ }
    note.textContent = 'Der Browser hat keinen dauerhaften Speicher gewährt. Nutze zusätzlich die ZIP-Sicherung.';
    persist.disabled = false;
  };
  box.showModal();
};

// ---- Output -----------------------------------------------------------------

const OUTPUT_LIMIT = 200000;

function print(text, kind = '') {
  const output = $('output');
  const atEnd = output.scrollTop + output.clientHeight > output.scrollHeight - 30;
  const line = el('span', { className: kind });
  // Source positions such as (Rover.java:12) become links.
  text.split(/\(([\p{L}\p{N}_$]+\.java):(\d+)\)/u).forEach((part, i, parts) => {
    if (i % 3 === 0) line.append(part);
    else if (i % 3 === 1) {
      const number = Number(parts[i + 1]);
      line.append('(', el('button', { className: 'link', onclick: () => goTo(part, number) }, `${part}:${number}`), ')');
    }
  });
  output.append(line);
  while (output.textContent.length > OUTPUT_LIMIT) output.firstChild.remove();
  if (atEnd) output.scrollTop = output.scrollHeight;
}

/** Hides notices of CheerpJ and, in stack traces, the frames of Greenfoot and Java itself. */
const withoutNotices = text => text.replace(/^CheerpJ: [^\n]*\n/gm, '');
const ownFrames = text => text.replace(/^\s*at (?:greenfoot|greenfootweb|java|jdk|sun)\.[^\n]*\n/gm, '');

$('clearOutput').addEventListener('click', () => { $('output').replaceChildren(); showProblems(); });

function goTo(path, line, column) {
  if (!project?.files.has(path)) return;
  select(path);
  selectTab('editor');
  editor.goTo(line, column);
}

let nextIssue = 0;
const checks = new Map();

function cancelCheck(path) {
  clearTimeout(checks.get(path));
  checks.delete(path);
}

function checkSoon(path) {
  cancelCheck(path);
  const target = project;
  checks.set(path, setTimeout(() => {
    checks.delete(path);
    if (project !== target || !target.files.has(path)) return;
    const source = target.text(path);
    const tree = editor.path === path ? editor.tree : null;
    const found = syntaxProblems(source, tree).map(p => ({ ...p, file: path }));
    const previous = problems.length;
    problems = problems.filter(p => p.file !== path);
    if (!found.length && previous === problems.length) return;
    problems.push(...found);
    showProblems();
    renderClasses();
    if (!$('tips').hidden && path === selected) showTips(true);
  }, 400));
}

function goToProblem(p) {
  if (!problems.includes(p)) return;
  goTo(p.file, p.line, p.column);
}

function showProblems() {
  const output = $('output');
  for (const entry of output.querySelectorAll('.problem-entry, .fix')) entry.remove();
  const entries = [];
  for (const p of problems) {
    const location = `${p.live ? 'Syntax · ' : ''}${p.file || 'Projekt'}${p.line > 0 ? `, Zeile ${p.line}` : ''}`;
    entries.push(el('button', { className: 'problem-entry', onclick: () => goToProblem(p) }, `${location}: ${p.text}`));
    if (p.semicolon !== undefined) {
      const original = project.text(p.file);
      entries.push(el('button', { className: 'small fix', onclick: () => {
        if (!problems.includes(p) || project.text(p.file) !== original) return;
        goToProblem(p);
        editor.insertSemicolon(p.semicolon);
      } }, 'Semikolon einsetzen'));
    }
  }
  output.prepend(...entries);
  if (entries.length) output.scrollTop = 0;
  nextIssue = 0;
  const count = problems.filter(p => p.severity === 'error').length;
  $('issueCount').hidden = !count;
  $('issueCount').textContent = `${count} Fehler`;
  markProblems();
}

$('issueCount').onclick = () => {
  const entries = problems.filter(p => p.severity === 'error');
  if (!entries.length) return;
  showTips(false);
  const p = entries[nextIssue++ % entries.length];
  goToProblem(p);
  $('output').querySelectorAll('.problem-entry')[problems.indexOf(p)]?.scrollIntoView({ block: 'nearest' });
};

const markProblems = () => editor.showProblems(problems.filter(p => p.file === selected));

// ---- Editor and lists -------------------------------------------------------

const editor = createEditor($('code'), {
  onChange(path, text) {
    if (!project || project.text(path) === text) return;
    project.setText(path, text);
    if (path.endsWith('.java')) {
      markDirty(path);
      checkSoon(path);
      if (!$('tips').hidden) {
        clearTimeout(tipTimer);
        tipTimer = setTimeout(() => showTips(true), 300);
      }
    }
    scheduleSave();
  },
  onSave: () => compile(),
  classNames: () => (project?.classes || []).map(c => c.name),
  methodNames(path) {
    const classes = new Map(project.classes.map(c => [c.name, c]));
    const signatures = new Set();
    let name = path.slice(0, -5);
    while (classes.has(name)) {
      const c = classes.get(name);
      classes.delete(name); // stop on cyclic inheritance
      const code = maskJava(project.text(c.path));
      for (const match of code.matchAll(/(?:^|[;{}])\s*((?:(?:public|protected|private|static|final|synchronized)\s+)*)(?:[\p{L}_$][\p{L}\p{N}_$.]*(?:<[^{};]+>)?(?:\[\])?)\s+([\p{L}_$][\p{L}\p{N}_$]*\s*\([^(){};]*\))\s*(?=\{)/gu)) {
        if (c.path === path || !match[1].includes('private')) signatures.add(match[2].replace(/\s+/g, ' ').replace(' (', '('));
      }
      name = c.parent;
    }
    return [...signatures];
  },
});

function applyTheme() {
  const theme = document.documentElement.dataset.theme;
  const dark = theme === 'dark';
  $('themeSwitch').setAttribute('aria-checked', String(dark));
  $('themeLabel').textContent = dark ? 'Dunkel' : 'Hell';
  editor.applyTheme();
  if (frame.contentDocument?.documentElement) frame.contentDocument.documentElement.dataset.theme = theme;
}
$('themeSwitch').onclick = () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('greenfoot-web:theme', root.dataset.theme); } catch { /* Session only. */ }
  applyTheme();
};
applyTheme();

let tipTimer;
function showTips(visible) {
  clearTimeout(tipTimer);
  const active = visible && !!selected?.endsWith('.java');
  $('clip').setAttribute('aria-pressed', String(active));
  $('showOutput').setAttribute('aria-pressed', String(!active));
  $('tips').hidden = !active;
  $('output').hidden = $('clearOutput').hidden = active;
  if (!active) return;
  const path = selected;
  const tips = tipsFor(project.text(path), problems.filter(d => d.file === path && (d.live || !dirty.has(path))), editor.line, editor.tree);
  function display(index) {
    const tip = tips[index];
    $('tipText').replaceChildren(el('strong', {}, tip.title), el('p', {}, tip.text));
    $('tipLine').hidden = !tip.line;
    $('tipLine').textContent = 'Zu Zeile ' + tip.line;
    $('tipLine').onclick = () => { selectTab('editor'); editor.goTo(tip.line); };
    $('tipNext').hidden = tips.length < 2;
    $('tipNext').textContent = `Weiter (${index + 1}/${tips.length})`;
    $('tipNext').onclick = () => display((index + 1) % tips.length);
    $('tips').scrollTop = 0;
  }
  display(0);
}
const showKeys = ipadKeys(editor);
function learningControls() {
  const java = !!selected?.endsWith('.java');
  $('clip').disabled = $('complete').disabled = $('fileTitle').disabled = !java;
  showKeys(java);
  showTips(!$('tips').hidden);
}
$('showOutput').onclick = () => showTips(false);
$('clip').onclick = () => showTips($('tips').hidden);
$('complete').onclick = () => editor.complete();
$('fileTitle').onclick = () => methodMenu(editor, project.text(selected));
$('quiz').onclick = () => showQuiz(editor, project.text(selected));

const sheets = worksheets({
  getProject: () => project, pickFile, add: addProjectFile, remove: deleteFile,
  onOpen() {
    if (isRunning()) runtime.pause();
    selectTab('editor');
  },
});

function markDirty(path) {
  const first = !dirty.has(path);
  dirty.add(path);
  if (first) {
    renderClasses();
    refresh();
    if (phase === 'ready' || phase === 'failed') status('Geändert. Start übersetzt das Projekt neu.');
  }
}

function select(path) {
  const file = project?.files.get(path);
  if (!file) return;
  selected = path;
  const text = file.text !== undefined;
  $('fileTitle').textContent = path;
  $('code').hidden = !text;
  $('preview').hidden = text;
  if (text) {
    editor.open(path, file.text);
    markProblems();
    if (path.endsWith('.java') && phase === 'failed' && !problems.some(p => p.file === path)) checkSoon(path);
  } else {
    showPreview(path, file.bytes);
  }
  learningControls();
  for (const item of document.querySelectorAll('.item[data-path]')) item.classList.toggle('active', item.dataset.path === path);
}

function deselect() {
  selected = null;
  learningControls();
  editor.clear();
  $('fileTitle').textContent = 'Quelltext';
  $('code').hidden = false;
  $('preview').hidden = true;
}

let urls = new Map();

function urlOf(path) {
  const bytes = project.files.get(path)?.bytes;
  if (!bytes) return '';
  if (urls.get(path)?.bytes !== bytes) {
    if (urls.has(path)) URL.revokeObjectURL(urls.get(path).url);
    urls.set(path, { bytes, url: URL.createObjectURL(new Blob([bytes])) });
  }
  return urls.get(path).url;
}

function showPreview(path, bytes) {
  const size = bytes.length < 1024 ? `${bytes.length} Bytes` : `${Math.round(bytes.length / 1024)} KB`;
  const media = isImage(path) ? el('img', { src: urlOf(path), alt: path }) : isSound(path) ? el('audio', { controls: true, src: urlOf(path) }) : null;
  $('preview').replaceChildren(...[media, el('p', { className: 'muted' }, `${path}, ${size}`)].filter(Boolean));
}

function renderClasses() {
  const list = $('classList');
  if (!project) {
    list.replaceChildren();
    return;
  }
  const classes = project.classes;
  const known = new Set(classes.map(c => c.name));
  const broken = new Set(problems.filter(p => p.severity === 'error').map(p => p.file));
  const shown = new Set();
  const groups = [];
  let rows;
  function group(label) {
    const old = [...list.children].find(entry => entry.dataset.group === label);
    rows = el('details', { open: old?.open ?? true, dataset: { group: label } }, el('summary', {}, label));
    groups.push(rows);
  }
  const add = (parent, depth) => {
    for (const c of classes.filter(c => c.parent === parent && !shown.has(c.name))) {
      shown.add(c.name);
      const image = project.imageOf(c.name);
      rows.append(el('div', { className: `item${c.path === selected ? ' active' : ''}${broken.has(c.path) ? ' broken' : ''}${dirty.has(c.path) ? ' dirty' : ''}`, dataset: { path: c.path }, style: `padding-left:${depth * 14}px`, oncontextmenu: event => { event.preventDefault(); classMenu(c, event.clientX, event.clientY); } },
        el('button', { className: 'name', onclick: () => { select(c.path); selectTab('editor'); } }, image ? el('img', { src: urlOf(image), alt: '' }) : null, el('span', {}, c.name)),
        el('button', { className: 'more', title: `Aktionen für ${c.name}`, 'aria-label': `Aktionen für ${c.name}`, onclick: event => {
          const box = event.currentTarget.getBoundingClientRect();
          classMenu(c, box.left, box.bottom);
        } }, '⋯')));
      add(c.name, depth + 1);
    }
  };
  for (const base of ['World', 'Actor']) {
    group(base);
    add(base, 1);
  }
  const others = classes.filter(c => !shown.has(c.name) && !known.has(c.parent));
  if (shown.size < classes.length) {
    group('Andere Klassen');
    for (const parent of new Set(others.map(c => c.parent))) add(parent, 1);
    // Cycles are compilation errors, but their sources must still be editable.
    for (const c of classes) if (!shown.has(c.name)) add(c.parent, 1);
  }
  const top = list.scrollTop;
  list.replaceChildren(...groups);
  list.scrollTop = top;
}

function renderFiles() {
  const paths = project ? project.paths.filter(p => !isWorksheet(p) && !/\.(?:class|ctxt|jar)$/i.test(p) && !p.startsWith('doc/') && !(p.endsWith('.java') && !p.includes('/')) && p !== 'project.greenfoot') : [];
  $('fileCount').textContent = paths.length ? '(' + paths.length + ')' : '';
  $('fileList').replaceChildren(...paths.map(path => el('div', { className: `item${path === selected ? ' active' : ''}`, dataset: { path } },
    el('button', { className: 'name', title: path, onclick: () => { select(path); selectTab('editor'); } }, isImage(path) ? el('img', { src: urlOf(path), alt: '' }) : null, el('span', {}, path)),
    el('button', { className: 'more', title: `Aktionen für ${path}`, 'aria-label': `Aktionen für ${path}`, onclick: event => {
      const box = event.currentTarget.getBoundingClientRect();
      showMenu(box.left, box.bottom, [{ label: 'Löschen …', action: () => deleteFile(path) }]);
    } }, '⋯'))));
}

function render() {
  renderClasses();
  renderFiles();
  refresh();
}

// ---- Runtime ----------------------------------------------------------------

let compiling = null;            // promise of the compile that is under way
let compileDone = null;
let worldShown = () => {};

function connectRuntime() {
  applyTheme();
  runtime = frame.contentWindow.greenfootRuntime;
  runtime.connect(onEvent);
  runtime.setZoom(Number($('zoom').value));
  runtime.showKeys($('keys').getAttribute('aria-pressed') === 'true');
}

function runtimeLoaded() {
  if (frame.contentWindow.greenfootRuntime) connectRuntime();
  else frame.contentWindow.addEventListener('greenfoot-runtime', connectRuntime, { once: true });
}

async function runtimeReady() {
  while (!runtime) await new Promise(resolve => setTimeout(resolve, 30));
}

/** Compiles the project and shows its world. Resolves with whether that worked. */
async function compile() {
  if (!project) return false;
  compiling ??= translate().finally(() => { compiling = null; });
  const { shown } = await compiling;
  return shown;
}

/** The part of compile() that must not overlap; creating the world may take forever. */
async function translate() {
  const target = project;
  const wanted = $('worldSelect').value || target.property('world.lastInstantiated') || '';
  phase = compiled || problems.length ? 'compiling' : 'booting';
  status(phase === 'booting' ? 'Java wird gestartet, das dauert einige Sekunden …' : 'Wird übersetzt …', 'busy');
  world = null;
  worldSteps = 0;
  worldShown(false);
  refresh();
  try {
    await runtimeReady();
    if (target !== project) return { shown: false };
    dirty.clear(); // forRuntime snapshots synchronously, then packs asynchronously
    const snapshot = target.snapshot();
    const { zip, files } = await target.forRuntime();
    const done = new Promise((resolve, reject) => { compileDone = { resolve, reject }; });
    const shown = new Promise(resolve => { worldShown = resolve; });
    await runtime.load(zip, files, { world: wanted, speed: Number($('speed').value) });
    const result = await done;
    if (target !== project) return { shown: false };
    compiled = result.ok ? result : null;
    if (result.ok) storage.checkpoint(target.id, snapshot).catch(() => {
      if (project === target) print('Der Verlauf konnte nicht gespeichert werden. Sichere dein Projekt als ZIP.\n', 'error');
    });
    // Only attach compiler results to the source version that javac received.
    for (const path of checks.keys()) if (!dirty.has(path)) cancelCheck(path);
    const edits = problems.filter(p => p.live && dirty.has(p.file));
    const fixes = new Map();
    const diagnostics = result.diagnostics.filter(d => !dirty.has(d.file)).map(d => {
      const message = { ...d, text: [explain(d), d.message].filter(Boolean).join('\n') };
      if (d.code === 'compiler.err.expected' && d.message.includes("';'") && project.files.has(d.file)) {
        if (!fixes.has(d.file)) fixes.set(d.file, syntaxProblems(project.text(d.file)));
        const fix = fixes.get(d.file).find(p => p.line === d.line && p.column === d.column && p.semicolon !== undefined);
        if (fix) message.semicolon = fix.semicolon;
      }
      return message;
    });
    problems = [...diagnostics, ...edits];
    phase = result.ok ? 'ready' : 'failed';
    showProblems();
    showTips(false);
    renderClasses();
    const worlds = result.classes.filter(c => c.kind === 'world' && c.constructors.some(params => !params.length));
    $('worldSelect').hidden = worlds.length < 2;
    if (result.ok) $('worldSelect').replaceChildren(...worlds.map(w => el('option', { value: w.name, selected: w.name === result.world }, w.name)));
    if (!result.ok) {
      const errors = diagnostics.filter(p => p.severity === 'error');
      if (!errors.length && dirty.size) {
        status('Geändert. Bitte erneut übersetzen.');
        return { shown: false };
      }
      status(errors.length === 1 ? 'Ein Fehler im Quelltext, siehe Ausgabe.' : `${errors.length} Fehler im Quelltext, siehe Ausgabe.`, 'error');
      if (errors[0]?.file && errors[0].file !== selected) select(errors[0].file);
      return { shown: false };
    }
    if (!result.world) {
      status('Übersetzt. Das Projekt hat noch keine Welt.');
      return { shown: false };
    }
    if (!world) status('Die Welt wird erzeugt …', 'busy');
    return { shown };
  } catch (error) {
    phase = 'failed';
    status(error.message || String(error), 'error');
    return { shown: false };
  } finally {
    refresh();
  }
}

/** Runs an action on an up-to-date world, compiling first if needed. */
async function withWorld(action) {
  if ((dirty.size || !world) && !await compile()) return;
  if (!dirty.size) action();
}

function onEvent(event) {
  switch (event.type) {
    case 'compiled':
      compileDone?.resolve(event);
      break;
    case 'world':
      world = event;
      worldSteps = 0;
      simulation = 'paused';
      status(dirty.size ? 'Geändert. Start übersetzt das Projekt neu.' : 'Bereit.');
      worldShown(true);
      break;
    case 'worldName': // the scenario called Greenfoot.setWorld()
      if (world) world.name = event.name;
      break;
    case 'noWorld':
      world = null;
      if (phase === 'ready') status('Keine Welt geladen.');
      worldShown(false);
      break;
    case 'state':
      if (event.state === simulation) break;
      simulation = event.state;
      // The reason for stopping stays readable.
      if (event.state === 'paused' && $('status').className === 'error') break;
      if (world) status({ running: 'Simulation läuft.', held: 'Angehalten, mitten in act().', paused: 'Pausiert.' }[event.state]);
      break;
    case 'speed':
      $('speed').value = event.speed;
      break;
    case 'output':
      print(withoutNotices(event.error ? ownFrames(event.text) : event.text), event.error ? 'error' : '');
      break;
    case 'error':
      status(event.message, 'error');
      break;
    case 'callError':
      dialog({ title: 'Das geht nicht', text: event.message, cancel: null });
      break;
    case 'menu':
      objectMenu(event);
      break;
    case 'result':
      print(event.void ? `${event.call}\n` : `${event.call} → ${event.value}\n`, 'note');
      if (!event.void) dialog({ title: event.call, text: `Ergebnis (${event.returns}): ${event.value}`, cancel: null });
      break;
    case 'inspect':
      showInspector(event);
      break;
    case 'worldChanged':
      worldSteps = event.steps;
      break;
    case 'worldCode':
      saveWorldCode(event);
      break;
    case 'placing':
      status(event.active ? `In die Welt klicken, um ein Objekt der Klasse ${event.className} zu platzieren. Umschalt: mehrere, Esc: abbrechen.` : 'Bereit.');
      break;
    case 'terminated':
      world = null;
      phase = 'failed';
      compiled = null;
      compileDone?.reject(new Error(event.message));
      status(`${event.message} Unten rechts „Java neu starten“ wählen.`, 'error');
      break;
  }
  refresh();
}

$('run').addEventListener('click', () => {
  if (isRunning()) runtime.pause();
  else withWorld(() => runtime.run());
});
$('act').addEventListener('click', () => withWorld(() => runtime.act()));
$('reset').addEventListener('click', () => dirty.size ? compile() : runtime.reset());
$('compile').addEventListener('click', compile);
$('zoom').addEventListener('input', () => {
  $('zoomValue').value = $('zoom').value + ' %';
  runtime?.setZoom(Number($('zoom').value));
});
$('speed').addEventListener('input', event => runtime?.setSpeed(event.target.value));
$('speed').addEventListener('change', event => {
  if (!project) return;
  project.setProperty('simulation.speed', event.target.value);
  scheduleSave();
});
$('worldSelect').addEventListener('change', event => {
  project.setProperty('world.lastInstantiated', event.target.value);
  scheduleSave();
  compile();
});
$('keys').addEventListener('click', event => {
  const on = event.currentTarget.getAttribute('aria-pressed') !== 'true';
  event.currentTarget.setAttribute('aria-pressed', on);
  runtime?.showKeys(on);
});
$('restart').addEventListener('click', restart);

function restart() {
  runtime = null;
  world = null;
  compiled = null;
  problems = [];
  showProblems();
  simulation = 'paused';
  phase = 'idle';
  compileDone?.reject(new Error('Java wird neu gestartet.'));
  frame.contentWindow.location.reload();
  if (project) setTimeout(compile, 0);
  refresh();
}
for (const type of ['click', 'keydown']) addEventListener(type, () => runtime?.unlockSound(), true);
frame.addEventListener('load', runtimeLoaded);
if (frame.contentDocument?.readyState === 'complete') runtimeLoaded();

// ---- Objects in the world ---------------------------------------------------

const parameters = params => params.map(p => `${p.type} ${p.name}`.trim()).join(', ');
const signature = m => `${m.returns} ${m.name}(${parameters(m.params)})`;

function objectMenu({ items }) {
  const box = frame.getBoundingClientRect();
  const at = runtime.menuPosition || { clientX: 0, clientY: 0 };
  const entry = object => method => ({
    label: signature(method),
    disabled: method.params.some(p => !p.supported),
    action: async () => {
      const args = await askParameters(`${method.name}()`, method.params);
      if (args) runtime.call(object.id, method.index, args);
    },
  });
  const menu = [];
  for (const object of items) {
    if (menu.length) menu.push('separator');
    menu.push({ header: object.class });
    menu.push(...object.methods.filter(m => m.own).map(entry(object)));
    menu.push({ group: `geerbt von ${object.actor ? 'Actor' : 'World'}`, items: object.methods.filter(m => !m.own).map(entry(object)) });
    if (object.actor) {
      menu.push({ label: 'Untersuchen', action: () => runtime.inspect(object.id) });
      menu.push({ label: 'Entfernen', action: () => runtime.remove(object.id) });
    } else {
      menu.push({ label: 'Untersuchen', action: () => runtime.inspect(object.id) });
      menu.push({ label: 'Welt speichern', disabled: !worldSteps, action: () => runtime.saveWorld() });
    }
  }
  showMenu(box.left + at.clientX, box.top + at.clientY, menu);
}

async function askParameters(title, params) {
  if (!params.length) return [];
  const hints = { String: 'Text, zum Beispiel "rechts"', boolean: 'true oder false', Class: 'Name einer Klasse' };
  const values = await dialog({ title, fields: params.map((p, i) => ({
    name: String(i), label: parameters([p]), hint: hints[p.type],
    ...(p.type === 'boolean' ? { type: 'select', options: ['true', 'false'], value: 'true' } : p.type === 'Class' ? { type: 'select', options: project.classes.map(c => c.name) } : {}),
  })) });
  return values && params.map((_, i) => values[i]);
}

function showInspector(event) {
  const rows = event.fields.map(f => [`${f.type} ${f.name}`, f.value]);
  if (event.x !== undefined) rows.push(['x', event.x], ['y', event.y], ['Drehung', event.rotation]);
  const shown = dialog({ title: `Objekt der Klasse ${event.class}`, cancel: null, ok: 'Schließen' });
  document.querySelector('dialog:last-of-type h2').after(rows.length
    ? el('table', {}, el('tbody', {}, ...rows.map(row => el('tr', {}, ...row.map(cell => el('td', {}, String(cell)))))))
    : el('p', {}, 'Keine Attribute.'));
  return shown;
}

$('saveWorld').addEventListener('click', () => runtime.saveWorld());

async function saveWorldCode({ class: name, lines, unsaved }) {
  const path = `${name}.java`;
  if (!lines.length || !project.files.has(path)) return;
  try {
    const text = insertPrepare(project.text(path), name, lines);
    select(path);
    editor.replace(text);
  } catch (error) {
    await dialog({ title: 'Welt speichern', text: error.message, cancel: null });
    return;
  }
  if (unsaved) print('Hinweis: Änderungen an Objekten, die der Quelltext selbst erzeugt, wurden nicht übernommen.\n', 'note');
  await compile();
}

// ---- Classes and files ------------------------------------------------------

function classMenu(c, x, y) {
  const info = compiled?.classes.find(k => k.name === c.name);
  const items = [];
  if (info?.kind === 'actor' && info.instantiable) {
    items.push(...info.constructors.map((params, i) => ({
      label: `new ${c.name}(${parameters(params)})`,
      disabled: params.some(p => !p.supported),
      action: async () => {
        const args = await askParameters(`new ${c.name}()`, params);
        if (args) withWorld(() => { sheets.close(); selectTab('world'); runtime.startPlacing(c.name, i, args); });
      },
    })), 'separator');
  } else if (info?.kind === 'world' && info.constructors.some(params => !params.length)) {
    items.push({ label: `new ${c.name}()`, action: () => {
      project.setProperty('world.lastInstantiated', c.name);
      $('worldSelect').value = c.name;
      sheets.close();
      selectTab('world');
      compile();
    } }, 'separator');
  }
  items.push({ label: 'Quelltext öffnen', action: () => { select(c.path); selectTab('editor'); editor.focus(); } });
  items.push({ label: 'Neue Unterklasse …', action: () => newClass(c.name) });
  items.push({ label: 'Bild wählen …', action: () => chooseImage(c.name) });
  items.push('separator', { label: 'Löschen …', action: () => deleteFile(c.path) });
  showMenu(x, y, items);
}

const imageOptions = () => [{ value: '', label: 'Kein eigenes Bild' }, ...project.paths.filter(p => p.startsWith('images/') && isImage(p)).map(p => ({ value: p.slice(7), label: p.slice(7) }))];

async function newClass(parent = 'Actor') {
  const parents = [{ value: 'Actor', label: 'Actor' }, { value: 'World', label: 'World' }, ...project.classes.map(c => c.name), { value: '', label: 'keine (normale Klasse)' }];
  const values = await dialog({
    title: 'Neue Klasse', ok: 'Anlegen',
    fields: [{ name: 'name', label: 'Name' }, { name: 'parent', label: 'Oberklasse', type: 'select', options: parents, value: parent }, { name: 'image', label: 'Bild', type: 'select', options: imageOptions(), value: '' }],
    validate: ({ name }) => !validClassName(name.trim()) ? 'Bitte einen gültigen Java-Namen ohne Leerzeichen eingeben.'
      : [...project.paths, 'Actor.java', 'World.java'].some(p => p.toLowerCase() === name.trim().toLowerCase() + '.java') ? 'Diese Klasse gibt es schon.' : '',
  });
  if (!values) return;
  const name = values.name.trim();
  const path = `${name[0].toUpperCase()}${name.slice(1)}.java`;
  project.setText(path, classTemplate(path.slice(0, -5), values.parent));
  if (values.image) project.setProperty(`class.${path.slice(0, -5)}.image`, values.image);
  dirty.add(path);
  scheduleSave();
  render();
  select(path);
  selectTab('editor');
}

async function chooseImage(className) {
  const values = await dialog({ title: `Bild für ${className}`, fields: [
    { name: 'image', label: 'Aus dem Projekt', type: 'select', options: imageOptions(), value: project.property(`class.${className}.image`) || '' },
    { name: 'file', label: 'oder neue Bilddatei', type: 'file', accept: 'image/*' }] });
  if (!values) return;
  let image = values.image;
  if (values.file) {
    image = values.file.name;
    if (!await addProjectFile('images/' + image, values.file)) return;
  }
  project.setProperty(`class.${className}.image`, image || null);
  dirty.add(`${className}.java`);
  scheduleSave();
  render();
}

async function deleteFile(path) {
  if (!await confirmDialog('Datei löschen', `„${path}“ wird aus dem Projekt gelöscht.`, 'Löschen')) return;
  cancelCheck(path);
  project.files.delete(path);
  editor.forget(path);
  if (selected === path) deselect();
  if (path.endsWith('.java')) project.setProperty(`class.${path.slice(0, -5)}.image`, null);
  problems = problems.filter(p => p.file !== path);
  dirty.delete(path);
  if (!isWorksheet(path)) dirty.add('project.greenfoot');
  scheduleSave();
  showProblems();
  render();
}

$('newClass').addEventListener('click', () => newClass());

function pickFile(accept, multiple = false) {
  return new Promise(resolve => {
    const input = $('fileInput');
    input.accept = accept;
    input.multiple = multiple;
    input.value = '';
    input.onchange = () => resolve([...input.files]);
    input.click();
  });
}

async function addProjectFile(path, file) {
  const target = project;
  if (target.files.has(path) && !await confirmDialog('Datei ersetzen', `„${path}“ ist bereits vorhanden. Die bisherige Datei wird überschrieben.`, 'Ersetzen')) return false;
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (target !== project) return false;
  target.addBytes(path, bytes);
  if (path.endsWith('.java')) checkSoon(path);
  if (!isWorksheet(path)) dirty.add(path);
  if (selected === path) select(path);
  scheduleSave();
  return true;
}

$('addFile').addEventListener('click', async () => {
  for (const file of await pickFile('image/*,audio/*,.java,.txt,.csv', true)) {
    const folder = isImage(file.name) ? 'images/' : isSound(file.name) ? 'sounds/' : '';
    await addProjectFile(folder + file.name, file);
  }
  sheets.refresh();
  render();
});

// ---- Projects ---------------------------------------------------------------

async function openProject(next) {
  if (!await canSwitch()) return;
  failed = false;
  sheets.close();
  for (const path of checks.keys()) cancelCheck(path);
  project = next;
  $('classList').replaceChildren();
  $('resources').open = false;
  sheets.refresh('');
  compiled = null;
  world = null;
  worldSteps = 0;
  problems = [];
  dirty = new Set();
  for (const { url } of urls.values()) URL.revokeObjectURL(url);
  urls = new Map();
  $('issueCount').hidden = true;
  $('output').replaceChildren();
  $('worldSelect').replaceChildren();
  $('worldSelect').hidden = true;
  $('speed').value = project.property('simulation.speed') || 50;
  status('Projekt wird geöffnet …', 'busy');
  deselect();
  const classes = project.classes;
  const first = classes.find(c => c.parent === 'Actor' && /\bvoid\s+act\b/.test(maskJava(project.text(c.path)))) || classes[0];
  if (first) { select(first.path); checkSoon(first.path); }
  render();
  await save();
  if (project.paths.some(p => p.endsWith('.stride'))) print('Hinweis: Stride-Klassen werden nicht unterstützt, nur Java.\n', 'error');
  await compiling; // of the previous project
  if (project === next) await compile();
}

async function openZip(file) {
  try {
    await openProject(await Project.fromZip(file));
  } catch (error) {
    await dialog({ title: 'Öffnen nicht möglich', text: error.message || String(error), cancel: null });
  }
}

async function openExample(example) {
  const files = new Map();
  const loaded = new Project(example.name, files);
  await Promise.all(example.files.map(async path => {
    const response = await fetch(`${EXAMPLES}${example.id}/${path}`);
    if (!response.ok) throw new Error(`Beispiel unvollständig: ${path}`);
    loaded.addBytes(path, new Uint8Array(await response.arrayBuffer()));
    const preview = example.previews?.[path];
    if (isWorksheet(path) && preview) loaded.files.get(path).preview = `${EXAMPLES}${example.id}/${preview}`;
  }));
  await openProject(loaded);
}

function emptyProject(name) {
  const created = new Project(name);
  created.setProperty('version', '3.0.0');
  created.setText('MeineWelt.java', classTemplate('MeineWelt', 'World'));
  return created;
}

async function projectDialog(first = false) {
  const [saved, examples] = await Promise.all([
    storage.list().catch(() => []),
    fetch(EXAMPLES + 'index.json').then(r => r.json()).catch(() => []),
  ]);
  const choices = el('div', { className: 'choices' });
  const done = dialog({ title: first ? 'Willkommen bei Greenfoot Web' : 'Projekte', ok: 'Schließen', cancel: null });
  const box = document.querySelector('dialog:last-of-type');
  const choose = action => async () => {
    box.close();
    try { await action(); }
    catch (error) { await dialog({ title: 'Projekt konnte nicht geöffnet werden', text: error.message, cancel: null }); }
  };
  choices.append(
    el('button', { className: 'primary', onclick: choose(async () => { const [file] = await pickFile('.zip,.gfar,application/zip,application/octet-stream'); if (file) await openZip(file); }) }, 'Greenfoot-Projekt öffnen (ZIP oder GFAR)', el('small', {}, 'Die Datei bleibt auf diesem Gerät und wird nicht hochgeladen.')),
    el('button', { onclick: choose(async () => { const values = await dialog({ title: 'Neues Projekt', fields: [{ name: 'name', label: 'Name', value: 'MeinProjekt' }], ok: 'Anlegen', validate: ({ name }) => name.trim() ? '' : 'Bitte einen Namen eingeben.' }); if (values) await openProject(emptyProject(values.name.trim())); }) }, 'Neues leeres Projekt'),
    ...examples.map(example => el('button', { onclick: choose(() => openExample(example)) }, `Beispiel: ${example.name}`, el('small', {}, example.description))));
  if (saved.length) {
    choices.append(el('h3', {}, 'Auf diesem Gerät gespeichert'));
    for (const entry of saved) {
      const row = el('div', { className: 'item' },
        el('button', { type: 'button', className: 'name', onclick: choose(async () => { if (entry.id === project?.id) return; const loaded = await storage.load(entry.id); if (loaded) await openProject(loaded); }) },
          el('span', {}, entry.name), el('small', { className: 'muted' }, new Date(entry.updated).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }))),
        el('button', { type: 'button', className: 'more', title: `${entry.name} löschen`, 'aria-label': `${entry.name} löschen`, disabled: entry.id === project?.id, onclick: async () => {
          if (!await confirmDialog('Projekt löschen', `„${entry.name}“ wird mit dem gesamten Verlauf von diesem Gerät gelöscht.`, 'Löschen')) return;
          await storage.remove(entry.id);
          row.remove();
        } }, '✕'));
      choices.append(row);
    }
  }
  box.querySelector('h2').after(choices);
  for (const button of choices.querySelectorAll('button')) button.type = 'button';
  await done;
}

$('open').addEventListener('click', () => projectDialog());

$('export').addEventListener('click', async () => {
  const target = project;
  let blob;
  try { blob = await target.toZip(); }
  catch {
    await dialog({ title: 'Sicherung fehlgeschlagen', text: 'Das ZIP konnte nicht erstellt werden. Lass das Projekt geöffnet und versuche es erneut.', cancel: null });
    return;
  }
  const link = el('a', { href: URL.createObjectURL(blob), download: `${target.name}.zip` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
});

$('projectName').addEventListener('click', async () => {
  const values = await dialog({ title: 'Projekt umbenennen', fields: [{ name: 'name', label: 'Name', value: project.name }], validate: ({ name }) => name.trim() ? '' : 'Bitte einen Namen eingeben.' });
  if (!values) return;
  project.name = values.name.trim();
  refresh();
  scheduleSave();
});

addEventListener('dragover', event => event.preventDefault());
addEventListener('drop', event => {
  event.preventDefault();
  const file = event.dataTransfer?.files[0];
  if (file && /\.(zip|gfar)$/i.test(file.name)) openZip(file);
});

// ---- Start ------------------------------------------------------------------

selectTab('world');
render();
let last;
try { last = localStorage.getItem('greenfoot-web:last'); } catch { /* Browser storage is disabled. */ }
const reopened = last && await storage.load(last).catch(() => null);
if (reopened) await openProject(reopened);
else await projectDialog(true);
