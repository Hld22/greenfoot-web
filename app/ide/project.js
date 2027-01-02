// Project model: files in memory, ZIP import/export, storage in the browser.
import { JSZip } from '../vendor/vendor.js';
import { describeSource } from './java.js';

const MAX_ZIP = 25 * 1024 * 1024;
const MAX_CONTENT = 50 * 1024 * 1024;
const MAX_FILES = 1500;

const isText = path => /\.(java|greenfoot|txt|md|csv|json|xml|properties|html|css)$/i.test(path);
const isJunk = path => /(^|\/)(__MACOSX\/|\._|\.DS_Store$|Thumbs\.db$)/i.test(path) || /\.ctxt$/i.test(path);
export const isWorksheet = path => /[.]pdf$/i.test(path);
export const isImage = path => /\.(png|jpe?g|gif|bmp)$/i.test(path);
export const isSound = path => /\.(wav|mp3|ogg|m4a|aac|au|aiff?|mid|midi)$/i.test(path);
export const baseName = path => path.slice(path.lastIndexOf('/') + 1);

// ---- Text encodings: older Greenfoot projects are windows-1252 -------------

const cp1252 = new Map([...new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 256 }, (_, i) => i))].map((c, i) => [c, i]));

function decode(bytes) {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8' };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'windows-1252' };
  }
}

function encode(text, encoding) {
  if (encoding === 'windows-1252') {
    const codes = [...text].map(c => cp1252.get(c));
    if (!codes.includes(undefined)) return Uint8Array.from(codes);
  }
  return new TextEncoder().encode(text);
}

function textFile(bytes) {
  const { text, encoding } = decode(bytes);
  return { text: text.replace(/\r\n?/g, '\n'), encoding, eol: text.includes('\r\n') ? '\r\n' : '\n' };
}

const fileBytes = file => file.bytes || encode(file.text.replace(/\n/g, file.eol || '\n'), file.encoding);

// ---- project.greenfoot -------------------------------------------------------

const unescape = value => value.replace(/\\u([0-9a-fA-F]{4})|\\(.)/g, (_, hex, c) => hex ? String.fromCharCode(parseInt(hex, 16)) : ({ t: '\t', n: '\n', r: '\r' })[c] || c);
const escape = value => value.replace(/[\\:=#!]/g, '\\$&').replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

export class Project {
  constructor(name, files = new Map(), id = crypto.randomUUID()) {
    this.id = id;
    this.name = name;
    this.files = files; // path -> { bytes } or { text, encoding, eol }
  }

  /** Capture the exact sources given to javac. Binary files are replaced, never edited in place. */
  snapshot() {
    return new Map([...this.files].map(([path, file]) => [path, { ...file }]));
  }

  // ---- Files

  get paths() { return [...this.files.keys()].sort((a, b) => a.localeCompare(b, 'de')); }
  text(path) { return this.files.get(path)?.text; }

  setText(path, text) {
    const file = this.files.get(path);
    if (file) file.text = text;
    else this.files.set(path, { text, encoding: 'utf-8', eol: '\n' });
  }

  addBytes(path, bytes) { this.files.set(path, isText(path) ? textFile(bytes) : { bytes }); }

  /** Class descriptions read from the sources, so the list works before compiling. */
  get classes() {
    return this.paths.filter(path => path.endsWith('.java') && !path.includes('/')).map(path => {
      const name = path.slice(0, -5);
      return { path, name, parent: '', abstract: false, kind: 'class', ...describeSource(this.text(path)), name };
    });
  }

  // ---- Settings

  property(key) {
    for (const line of (this.text('project.greenfoot') || '').split('\n')) {
      const match = /^\s*((?:\\.|[^\\:=\s])+)\s*[:=]?\s*(.*)$/.exec(line);
      if (match && !line.startsWith('#') && unescape(match[1]) === key) return unescape(match[2]);
    }
    return undefined;
  }

  setProperty(key, value) {
    const lines = (this.text('project.greenfoot') ?? '#Greenfoot project file\nversion=3.0.0').split('\n').filter(line => {
      const match = /^\s*((?:\\.|[^\\:=\s])+)\s*[:=]/.exec(line);
      return line.trim() && !(match && unescape(match[1]) === key);
    });
    if (value !== null) lines.push(`${escape(key)}=${escape(String(value))}`);
    this.setText('project.greenfoot', lines.join('\n') + '\n');
  }

  imageOf(className) {
    const seen = new Set();
    const classes = new Map(this.classes.map(c => [c.name, c]));
    for (let name = className; name && !seen.has(name); name = classes.get(name)?.parent) {
      seen.add(name);
      const image = this.property(`class.${name}.image`);
      if (image && this.files.has('images/' + image)) return 'images/' + image;
    }
    return null;
  }

  // ---- ZIP

  static async fromZip(file) {
    if (file.size > MAX_ZIP) throw new Error('Die Datei ist größer als 25 MB.');
    let zip;
    try {
      zip = await JSZip.loadAsync(await file.arrayBuffer());
    } catch {
      throw new Error('Die Datei ist kein lesbares ZIP-Archiv.');
    }
    const entries = Object.values(zip.files).filter(entry => !entry.dir && !isJunk(entry.name));
    if (entries.length > MAX_FILES) throw new Error(`Das Archiv enthält mehr als ${MAX_FILES} Dateien.`);
    const depth = path => path.split('/').length;
    const shallowest = list => list.sort((a, b) => depth(a.name) - depth(b.name))[0];
    const marker = shallowest(entries.filter(entry => baseName(entry.name) === 'project.greenfoot'))
      || shallowest(entries.filter(entry => entry.name.endsWith('.java')));
    if (!marker) throw new Error('Das Archiv enthält kein Greenfoot-Szenario (keine Datei project.greenfoot).');
    const root = marker.name.slice(0, marker.name.length - baseName(marker.name).length);

    const files = new Map();
    let total = 0;
    for (const entry of entries) {
      if (!entry.name.startsWith(root)) continue;
      const path = entry.name.slice(root.length);
      if (path.split('/').includes('..')) throw new Error(`Unzulässiger Dateipfad im Archiv: ${entry.name}`);
      const bytes = await entry.async('uint8array');
      total += bytes.length;
      if (total > MAX_CONTENT) throw new Error('Das entpackte Projekt ist größer als 50 MB.');
      files.set(path, isText(path) ? textFile(bytes) : { bytes });
    }
    for (const path of files.keys()) {
      if (path.endsWith('.class') && files.has(path.replace(/(\$.*)?\.class$/, '.java'))) files.delete(path);
    }
    const name = baseName(root.replace(/\/$/, '')) || file.name.replace(/\.(zip|gfar)$/i, '');
    return new Project(name, files);
  }

  /** ZIP that desktop Greenfoot can open: original encodings, everything in one folder. */
  async toZip() {
    if (!this.files.has('project.greenfoot')) this.setProperty('version', '3.0.0');
    const sources = [...this.files].filter(([path]) => path.endsWith('.java')).map(([, file]) => file);
    const legacy = sources.some(file => file.encoding === 'windows-1252') && sources.every(file => [...file.text].every(c => cp1252.has(c)));
    const charset = legacy ? 'windows-1252' : 'UTF-8';
    this.setProperty('project.charset', charset);
    const zip = new JSZip();
    const folder = zip.folder(this.name.replace(/[\\/:*?"<>|]/g, '_'));
    for (const [path, file] of this.files) {
      folder.file(path, path.endsWith('.java') ? encode(file.text.replace(/\n/g, file.eol || '\n'), charset.toLowerCase()) : fileBytes(file));
    }
    return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  }

  /** What the Java side needs: sources in UTF-8, no documentation. */
  async forRuntime() {
    const zip = new JSZip();
    const files = new Map();
    for (const [path, file] of this.files) {
      if (path.startsWith('doc/') || isWorksheet(path)) continue;
      const bytes = path.endsWith('.java') ? new TextEncoder().encode(file.text) : fileBytes(file);
      files.set(path, bytes);
      zip.file(path, bytes);
    }
    return { zip: await zip.generateAsync({ type: 'uint8array', compression: 'STORE' }), files };
  }
}

// ---- Storage in the browser -------------------------------------------------

let database;

function open() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('greenfoot-web', 2);
    request.onupgradeneeded = event => {
      if (event.oldVersion < 1) request.result.createObjectStore('projects', { keyPath: 'id' });
      request.result.createObjectStore('history');
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); database = null; };
      db.onclose = () => { database = null; };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = null;
    throw error;
  });
}

async function transact(mode, action, stores = ['projects']) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(stores, mode);
    const request = action(...stores.map(name => transaction.objectStore(name)));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
  });
}

export const storage = {
  save: project => transact('readwrite', store => store.put({ id: project.id, name: project.name, updated: Date.now(), files: project.files })),
  async load(id) {
    const saved = await transact('readonly', store => store.get(id));
    return saved && new Project(saved.name, saved.files, saved.id);
  },
  async list() {
    const all = await transact('readonly', store => store.getAll());
    return all.map(({ id, name, updated }) => ({ id, name, updated })).sort((a, b) => b.updated - a.updated);
  },
  remove: id => transact('readwrite', (projects, history) => {
    history.delete(id);
    return projects.delete(id);
  }, ['projects', 'history']),
  async history(id) {
    return await transact('readonly', store => store.get(id), ['history']) || [];
  },
  forget(id, key) {
    return updateHistory(id, entries => entries.filter(entry => entry.key !== key));
  },
  checkpoint(id, files, label = '') {
    return updateHistory(id, entries => {
      const manual = entries.filter(entry => entry.label);
      if (label && manual.length >= 3) return null;
      // Structured cloning preserves shared references within one record.
      // Keep just one copy of unchanged images, sounds and PDFs in the history.
      for (const [path, file] of files) {
        if (!file.bytes) continue;
        const old = entries.map(e => e.files.get(path)).find(f => sameBytes(f?.bytes, file.bytes));
        if (old) files.set(path, old);
      }
      if (!label) {
        const previous = entries.find(e => !e.label);
        if (previous && sameFiles(previous.files, files)) return null;
        entries = entries.filter(e => e.label || !sameFiles(e.files, files));
      }
      const entry = { key: crypto.randomUUID(), time: Date.now(), label, files };
      let automatic = 0;
      return [entry, ...entries].filter(e => e.label || ++automatic <= 3);
    });
  },
};

function sameBytes(a, b) {
  if (a?.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function sameFiles(a, b) {
  return a.size === b.size && [...a].every(([path, file]) => {
    const other = b.get(path);
    return other && (file.bytes ? file === other :
      file.text === other.text && file.encoding === other.encoding && file.eol === other.eol);
  });
}

// Read, cap and replace in a single transaction, including concurrent tabs.
async function updateHistory(id, update) {
  let changed = false;
  await transact('readwrite', store => {
    const request = store.get(id);
    request.onsuccess = () => {
      const entries = update(request.result || []);
      if (!entries) return;
      if (entries.length) store.put(entries, id);
      else store.delete(id);
      changed = true;
    };
    return request;
  }, ['history']);
  return changed;
}
