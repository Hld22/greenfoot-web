// Runs one Greenfoot scenario with CheerpJ. The embedding page talks to
// window.greenfootRuntime; events arrive through the callback given to connect().
const SEP = '\u0001';
const JAR = '/str/greenfoot-web-runtime.jar';
const $ = id => document.getElementById(id);
const canvas = $('world');
const context = canvas.getContext('2d');

let listener = () => {};
let bootPromise = null;
let files = new Map();       // current project: path -> Uint8Array
let loads = 0;
let state = 'paused';        // 'paused' | 'running' | 'held'
let placing = null;          // { className, constructor, args } while an object waits for a click

// Only resize the display. Pixel data and pointer coordinates stay in world units.
let zoom = 1;
const stage = $('stage');
function fitWorld() {
  const fit = Math.min(1, (stage.offsetWidth - 16) / canvas.width, (stage.offsetHeight - 16) / canvas.height);
  if (fit > 0) canvas.style.width = (canvas.width * fit * zoom) + 'px';
}
new ResizeObserver(fitWorld).observe(stage);

// ---- Commands to Java -------------------------------------------------------

const queue = [];
let waiter = null;

function send(...parts) {
  const command = parts.join(SEP);
  if (waiter) {
    const resolve = waiter;
    waiter = null;
    resolve(command);
    return;
  }
  // Only the latest pointer position matters while Java is busy.
  const last = queue.length - 1;
  if (/^(mouseMove|mouseDrag|dragMove)$/.test(parts[0]) && queue[last]?.startsWith(parts[0] + SEP)) queue[last] = command;
  else queue.push(command);
}

// ---- Natives called from Java -----------------------------------------------

let frame = null;
let frameWords = null;

const natives = {
  async Java_greenfootweb_Bridge_nextCommand() {
    if (queue.length) return queue.shift();
    return new Promise(resolve => { waiter = resolve; });
  },
  async Java_greenfootweb_Bridge_event(_lib, json) { handle(JSON.parse(String(json))); },
  async Java_greenfootweb_Bridge_frame(_lib, pixels, width, height) {
    if (!frame || frame.width !== width || frame.height !== height) {
      canvas.width = width;
      canvas.height = height;
      fitWorld();
      frame = context.createImageData(width, height);
      frameWords = new Uint32Array(frame.data.buffer);
    }
    const offset = pixels.length - frameWords.length;
    for (let i = 0; i < frameWords.length; i++) {
      const rgb = pixels[i + offset];
      frameWords[i] = 0xff000000 | (rgb & 0xff) << 16 | rgb & 0xff00 | rgb >>> 16 & 0xff;
    }
    context.putImageData(frame, 0, 0);
    if (canvas.hidden) showPlaceholder('');
  },
  async Java_greenfootweb_Bridge_ask(_lib, prompt) { return ask(String(prompt)); },
  async Java_greenfootweb_Bridge_sound(_lib, id, action, path, volume) { sound(id, String(action), String(path), volume); },
};

function handle(event) {
  switch (event.type) {
    case 'state':
      state = event.state;
      break;
    case 'world':
      stopSounds();
      showPlaceholder('');
      break;
    case 'noWorld':
      stopSounds();
      cancelPlacing();
      showPlaceholder('Keine Welt geladen.');
      break;
    case 'cancelAsk':
      closeAsk('');
      return;
  }
  listener(event);
}

function showPlaceholder(text) {
  $('placeholder').textContent = text;
  $('placeholder').hidden = !text;
  canvas.hidden = !!text;
}

// ---- Greenfoot.ask() --------------------------------------------------------

let answerAsk = null;

function ask(prompt) {
  $('question').textContent = prompt || 'Eingabe:';
  $('answer').value = '';
  $('ask').hidden = false;
  $('answer').focus();
  return new Promise(resolve => { answerAsk = resolve; });
}

function closeAsk(text) {
  if (!answerAsk) return;
  const resolve = answerAsk;
  answerAsk = null;
  $('ask').hidden = true;
  resolve(text);
  canvas.focus();
}

$('ask').addEventListener('submit', event => {
  event.preventDefault();
  closeAsk($('answer').value);
});

// ---- Sound ------------------------------------------------------------------

// Web Audio needs only one tap to be allowed to play, also in Safari on iPads.
let audio = null;
const sounds = new Map();    // id -> { gain, source, playing, loop, offset, startedAt }
const decoded = new Map();   // path -> promise of an AudioBuffer

/** Has to be called while the browser handles a click, tap or key press. */
function unlockSound() {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}

function sound(id, action, path, volume) {
  if (action === 'stop') {
    dropSound(id);
    return;
  }
  const start = action === 'play' || action === 'loop';
  if (!sounds.has(id)) {
    if (!start || !files.has(path)) return;
    unlockSound();
    const gain = audio.createGain();
    gain.connect(audio.destination);
    sounds.set(id, { gain, source: null, playing: false, loop: false, offset: 0, startedAt: 0 });
  }
  const entry = sounds.get(id);
  entry.gain.gain.value = volume / 100;
  if (start) {
    entry.loop = action === 'loop';
    playSound(id, entry, path);
  } else if (action === 'pause') {
    pauseSound(entry);
  }
}

async function playSound(id, entry, path) {
  entry.playing = true;
  if (entry.source) {
    entry.source.loop = entry.loop;
    return;
  }
  if (!decoded.has(path)) decoded.set(path, audio.decodeAudioData(files.get(path).slice().buffer));
  let buffer;
  try {
    buffer = await decoded.get(path);
  } catch {
    listener({ type: 'output', error: true, text: `Der Browser kann „${path}“ nicht abspielen.\n` });
    endSound(id);
    return;
  }
  if (!entry.playing || entry.source || sounds.get(id) !== entry) return; // paused or stopped meanwhile
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = entry.loop;
  source.connect(entry.gain);
  source.onended = () => { if (entry.source === source) endSound(id); };
  source.start(0, entry.offset % buffer.duration);
  entry.source = source;
  entry.startedAt = audio.currentTime - entry.offset;
}

function pauseSound(entry) {
  entry.playing = false;
  const { source } = entry;
  if (!source) return;
  entry.offset = audio.currentTime - entry.startedAt;
  entry.source = null;
  source.stop();
}

function dropSound(id) {
  const entry = sounds.get(id);
  if (!entry) return;
  sounds.delete(id);
  pauseSound(entry);
  entry.gain.disconnect();
}

function endSound(id) {
  if (!sounds.has(id)) return;
  dropSound(id);
  send('soundEnded', id);
}

function stopSounds() {
  for (const id of [...sounds.keys()]) endSound(id);
}

for (const type of ['pointerup', 'keydown']) addEventListener(type, unlockSound, true);

// ---- Keyboard ---------------------------------------------------------------

const KEY_CODES = {
  Enter: ['ENTER', '\n'], Backspace: ['BACK_SPACE', ''], Tab: ['TAB', '\t'], Shift: ['SHIFT', ''],
  Control: ['CONTROL', ''], Alt: ['ALT', ''], AltGraph: ['ALT', ''], Pause: ['PAUSE', ''], CapsLock: ['CAPS', ''],
  Escape: ['ESCAPE', ''], ' ': ['SPACE', ' '], PageUp: ['PAGE_UP', ''], PageDown: ['PAGE_DOWN', ''],
  End: ['END', ''], Home: ['HOME', ''], ArrowLeft: ['LEFT', ''], ArrowUp: ['UP', ''], ArrowRight: ['RIGHT', ''],
  ArrowDown: ['DOWN', ''], Delete: ['DELETE', ''], Insert: ['INSERT', ''], Meta: ['META', ''],
};
for (let i = 1; i <= 12; i++) KEY_CODES['F' + i] = ['F' + i, ''];

const pressed = new Map(); // physical key -> what Java was told, so releases always match

function keyDown(id, key) {
  if (!pressed.has(id)) pressed.set(id, KEY_CODES[key] || (key.length === 1 ? ['UNDEFINED', key] : null));
  const names = pressed.get(id);
  if (names) send('key', 'down', ...names);
  return !!names;
}

function keyUp(id) {
  const names = pressed.get(id);
  pressed.delete(id);
  if (names) send('key', 'up', ...names);
}

canvas.addEventListener('keydown', event => {
  if (event.key === 'Escape' && placing) {
    cancelPlacing();
    return;
  }
  // Leave shortcuts such as Ctrl+R to the browser.
  if ((event.ctrlKey || event.metaKey) && event.key.length === 1) return;
  if (keyDown(event.code || event.key, event.key) && event.key !== 'F5' && event.key !== 'F12') event.preventDefault();
});
canvas.addEventListener('keyup', event => keyUp(event.code || event.key));
canvas.addEventListener('blur', () => {
  pressed.clear();
  send('blur');
});

for (const button of document.querySelectorAll('#pad button')) {
  const id = 'pad:' + button.dataset.key;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keyDown(id, button.dataset.key);
  });
  for (const type of ['pointerup', 'pointercancel']) button.addEventListener(type, () => keyUp(id));
  button.addEventListener('contextmenu', event => event.preventDefault());
}

// ---- Mouse and touch --------------------------------------------------------

const BUTTONS = ['PRIMARY', 'MIDDLE', 'SECONDARY'];
const LONG_PRESS_MS = 500;
let down = null; // pointer that is currently pressed

function position(event) {
  const box = canvas.getBoundingClientRect();
  const scale = (value, size, pixels) => Math.max(0, Math.min(pixels - 1, Math.floor(value / size * pixels)));
  return [scale(event.clientX - box.left, box.width, canvas.width), scale(event.clientY - box.top, box.height, canvas.height)];
}

canvas.addEventListener('pointerdown', event => {
  canvas.focus();
  if (down) return;
  const [x, y] = position(event);
  if (placing && event.button === 0) {
    send('place', placing.className, placing.constructor, x, y, ...placing.args);
    if (!event.shiftKey) cancelPlacing();
    return;
  }
  if (event.button === 2 && state !== 'running') return; // context menu
  canvas.setPointerCapture(event.pointerId);
  const drag = state !== 'running' && event.button === 0;
  down = { id: event.pointerId, button: BUTTONS[event.button] || 'PRIMARY', x, y, drag, moved: false };
  if (event.pointerType !== 'mouse' && drag) {
    down.timer = setTimeout(() => {
      down = null;
      send('dragEnd');
      openMenu(x, y, event.clientX, event.clientY);
    }, LONG_PRESS_MS);
  }
  if (drag) send('dragStart', x, y);
  send('mouseDown', x, y, down.button);
});

canvas.addEventListener('pointermove', event => {
  const [x, y] = position(event);
  if (!down) {
    if (event.pointerType === 'mouse') send('mouseMove', x, y);
    return;
  }
  if (event.pointerId !== down.id) return;
  if (!down.moved && Math.hypot(x - down.x, y - down.y) < 4) return;
  down.moved = true;
  clearTimeout(down.timer);
  if (down.drag) send('dragMove', x, y);
  send('mouseDrag', x, y, down.button);
});

function release(event) {
  if (!down || event.pointerId !== down.id) return;
  const { button, drag, moved, timer } = down;
  down = null;
  clearTimeout(timer);
  const [x, y] = position(event);
  if (drag) send('dragEnd');
  send('mouseUp', x, y, button);
  if (!moved && event.type === 'pointerup') send('mouseClick', x, y, button, event.detail || 1);
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => { if (!down) send('mouseExit'); });

canvas.addEventListener('contextmenu', event => {
  event.preventDefault();
  if (state === 'running' || down) return;
  const [x, y] = position(event);
  openMenu(x, y, event.clientX, event.clientY);
});

let menuAt = null;

function openMenu(x, y, clientX, clientY) {
  menuAt = { clientX, clientY };
  send('menu', x, y);
}

function cancelPlacing() {
  if (!placing) return;
  placing = null;
  canvas.classList.remove('placing');
  listener({ type: 'placing', active: false });
}

// ---- Start-up ---------------------------------------------------------------

async function boot() {
  const started = performance.now();
  if (typeof cheerpjInit !== 'function') {
    throw new Error('CheerpJ konnte nicht geladen werden. Bitte Internetverbindung prüfen.');
  }
  showPlaceholder('Java wird gestartet …');
  const jar = fetch('greenfoot-web-runtime.jar').then(response => {
    if (!response.ok) throw new Error(`Laufzeit nicht gefunden (HTTP ${response.status}).`);
    return response.arrayBuffer();
  });
  await cheerpjInit({ version: 11, status: 'none', natives });
  cheerpOSAddStringFile(JAR, new Uint8Array(await jar));
  await new Promise((resolve, reject) => {
    const outer = listener;
    listener = event => {
      if (event.type === 'booted') {
        listener = outer;
        resolve();
      }
      outer(event);
    };
    cheerpjRunMain('greenfootweb.Main', JAR, JAR).then(code => {
      const message = `Java wurde beendet (Code ${code}).`;
      showPlaceholder(message);
      listener({ type: 'terminated', message });
      reject(new Error(message));
    }, reject);
  });
  listener({ type: 'timing', step: 'boot', ms: Math.round(performance.now() - started) });
}

window.greenfootRuntime = {
  connect(callback) { listener = callback; },
  boot() { return bootPromise ??= boot(); },
  /**
   * Compiles and shows a project. zip: Uint8Array with sources in UTF-8,
   * projectFiles: the same content as a Map for playing sounds.
   */
  async load(zip, projectFiles, { world = '', speed = 50 } = {}) {
    await this.boot();
    files = projectFiles;
    decoded.clear();
    cancelPlacing();
    const path = `/str/project-${++loads}.zip`;
    // The array comes from the embedding page; CheerpJ only accepts one from this window.
    cheerpOSAddStringFile(path, new Uint8Array(zip));
    send('load', path, world, speed);
  },
  run() { send('run'); canvas.focus(); },
  pause() { send('pause'); },
  act() { send('act'); canvas.focus(); },
  reset() { send('reset'); },
  setSpeed(speed) { send('speed', speed); },
  startPlacing(className, constructor, args = []) {
    placing = { className, constructor, args };
    canvas.classList.add('placing');
    canvas.focus();
    listener({ type: 'placing', active: true, className });
  },
  cancelPlacing,
  unlockSound,
  call(id, method, args = []) { send('call', id, method, ...args); },
  remove(id) { send('remove', id); },
  inspect(id) { send('inspect', id); },
  saveWorld() { send('saveWorld'); },
  setZoom(percent) { zoom = Math.max(.5, Math.min(1.5, percent / 100)); fitWorld(); },
  showKeys(visible) { $('pad').hidden = !visible; },
  get menuPosition() { return menuAt; },
  get state() { return state; },
};
window.dispatchEvent(new Event('greenfoot-runtime'));
showPlaceholder('Noch kein Projekt gestartet.');
