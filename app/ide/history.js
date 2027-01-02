// Local checkpoints are independent of autosave and never added to an exported ZIP.
import { el, confirmDialog } from './ui.js';
import { Project, storage } from './project.js';

export function showHistory(project, openProject) {
  const list = el('div', { id: 'checkpoints' });
  const note = el('p', { role: 'status' });
  const name = el('input', { placeholder: 'z. B. Vor dem Umbau', maxLength: 48, 'aria-label': 'Name des Stands', autocomplete: 'off' });
  const save = el('button', { className: 'primary', disabled: true }, 'Stand merken');
  const box = el('dialog', { id: 'historyDialog', 'aria-labelledby': 'historyTitle', onclose: () => box.remove() },
    el('h2', { id: 'historyTitle' }, 'Verlauf · ' + project.name),
    el('p', {}, 'Hier bleiben die letzten drei unterschiedlichen, erfolgreich übersetzten Stände und bis zu drei eigene Stände. Alles bleibt in diesem Browser.'),
    el('form', { className: 'bookmark' }, name, save), note, list,
    el('p', { className: 'muted' }, 'Eine Kopie öffnet ein neues Projekt mit allen Dateien. Dein aktuelles Projekt bleibt erhalten.'),
    el('div', { className: 'buttons' }, el('button', { autofocus: true, onclick: () => box.close() }, 'Schließen')));
  document.body.append(box);
  box.showModal();

  async function render(message = '') {
    const entries = await storage.history(project.id);
    const full = entries.filter(e => e.label).length >= 3;
    name.disabled = save.disabled = full;
    note.textContent = full ? 'Drei eigene Stände gespeichert. Lösche einen, um Platz zu schaffen.' :
      message || (entries.length ? '' : 'Noch kein Stand vorhanden.');
    list.replaceChildren(...entries.map(entry => {
      const label = entry.label || 'Erfolgreich übersetzt';
      const time = new Date(entry.time).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'medium' });
      return el('div', { className: 'checkpoint' },
        el('div', {}, el('strong', {}, label), el('small', {}, time)),
        el('button', { onclick: () => {
          box.close();
          openProject(new Project(project.name + ' (Kopie)', entry.files));
        } }, 'Als Kopie öffnen'),
        el('button', { className: 'quiet', 'aria-label': label + ' vom ' + time + ' löschen', onclick: async () => {
          if (!await confirmDialog('Stand löschen', '„' + label + '“ vom ' + time + ' endgültig löschen?', 'Löschen')) return;
          try {
            await storage.forget(project.id, entry.key);
            await render('Stand gelöscht.');
          } catch { note.textContent = 'Dieser Stand konnte nicht gelöscht werden.'; }
        } }, '✕'));
    }));
  }
  box.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    try {
      const saved = await storage.checkpoint(project.id, project.snapshot(), name.value.trim() || 'Eigener Stand');
      name.value = '';
      await render(saved ? 'Stand gespeichert.' : '');
    } catch {
      save.disabled = false;
      note.textContent = 'Speichern fehlgeschlagen. Sichere dein Projekt als ZIP.';
    }
  };
  render().catch(() => { note.textContent = 'Der lokale Verlauf ist nicht verfügbar. Sichere dein Projekt als ZIP.'; });
}
