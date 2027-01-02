import { $, el, dialog } from './ui.js';
import { isWorksheet, baseName } from './project.js';

const isPdf = bytes => bytes && String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-';

export function worksheets({ getProject, pickFile, add, remove, onOpen }) {
  const panel = $('sheetPanel');
  const select = $('sheetSelect');
  let url;

  function clear() {
    $('sheetDocument').replaceChildren();
    $('sheetOpen').removeAttribute('href');
    $('sheetDownload').removeAttribute('href');
    if (url) URL.revokeObjectURL(url);
    url = null;
  }

  function display() {
    clear();
    const path = select.value;
    $('sheetEmpty').hidden = !!path;
    $('sheetView').hidden = !path;
    select.hidden = !path;
    if (!path) return;
    const { bytes, preview } = getProject().files.get(path);
    const valid = isPdf(bytes);
    $('sheetOpen').hidden = $('sheetDownload').hidden = !valid;
    if (!valid) {
      $('sheetDocument').append(el('p', {}, 'Diese Datei hat keinen gültigen PDF-Kopf. Bitte prüfe die Vorlage.'));
      return;
    }
    url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    $('sheetOpen').href = $('sheetDownload').href = url;
    $('sheetDownload').download = baseName(path);
    const fallback = el('p', {}, 'Dieser Browser hat keine eingebettete PDF-Ansicht. Öffne das Blatt in einem neuen Tab oder speichere es als PDF.');
    const alternative = preview ? el('img', { src: preview, alt: 'Vorschau von ' + baseName(path), onerror: e => e.target.replaceWith(fallback) }) : fallback;
    $('sheetDocument').append(el('object', {
      data: url + '#view=FitH&navpanes=0', type: 'application/pdf', 'aria-label': baseName(path),
    }, alternative));
  }

  function refresh(preferred = select.value) {
    const paths = getProject()?.paths.filter(isWorksheet) || [];
    $('worksheets').textContent = 'Arbeitsblätter' + (paths.length ? ' (' + paths.length + ')' : '');
    select.replaceChildren(...paths.map(path => el('option', { value: path, selected: preferred === path }, path.replace(/^arbeitsblaetter\//i, ''))));
    if (!panel.hidden) display();
  }
  function toggle(open) {
    if (open) onOpen();
    panel.hidden = !open;
    $('worldPanel').inert = open;
    document.body.classList.toggle('reading', open);
    $('worksheets').setAttribute('aria-pressed', String(open));
    if (open) refresh();
    else clear();
  }
  $('worksheets').onclick = () => toggle(panel.hidden);
  $('closeSheet').onclick = () => { toggle(false); $('worksheets').focus(); };
  select.onchange = display;
  $('addSheet').onclick = async () => {
    const project = getProject();
    let preferred = select.value;
    for (const file of await pickFile('.pdf,application/pdf', true)) {
      if (project !== getProject()) return;
      if (!isWorksheet(file.name) || file.size > 25 * 1024 * 1024 || !isPdf(new Uint8Array(await file.slice(0, 5).arrayBuffer()))) {
        await dialog({ title: 'PDF prüfen', text: 'Wähle eine PDF-Datei mit höchstens 25 MB.', cancel: null });
        continue;
      }
      const path = 'arbeitsblaetter/' + file.name;
      if (await add(path, file)) preferred = path;
    }
    refresh(preferred);
  };
  $('removeSheet').onclick = async () => { await remove(select.value); refresh(); };
  return { refresh, close: () => toggle(false) };
}
