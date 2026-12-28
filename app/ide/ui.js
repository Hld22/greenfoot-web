// Menus, dialogs and element helpers.
export const $ = id => document.getElementById(id);

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key in node && key !== 'list') node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
}

let openMenu = null;

export function closeMenu() {
  openMenu?.remove();
  openMenu = null;
}

/** items: { label, action, disabled } | { header } | { group, items } (collapsed) | 'separator' */
export function showMenu(x, y, items) {
  closeMenu();
  const build = item => {
    if (item === 'separator') return el('hr');
    if (item.header) return el('div', { className: 'menu-header' }, item.header);
    if (item.group) return el('details', {}, el('summary', {}, item.group), ...item.items.map(build));
    return el('button', { type: 'button', role: 'menuitem', disabled: !!item.disabled, onclick: () => { closeMenu(); item.action(); } }, item.label);
  };
  const menu = el('div', { className: 'menu', role: 'menu' }, ...items.map(build));
  document.body.append(menu);
  const fit = () => {
    const box = menu.getBoundingClientRect();
    menu.style.left = Math.max(6, Math.min(x, innerWidth - box.width - 6)) + 'px';
    menu.style.top = Math.max(6, Math.min(y, innerHeight - box.height - 6)) + 'px';
  };
  fit();
  menu.addEventListener('toggle', fit, true);
  menu.addEventListener('keydown', event => {
    const buttons = [...menu.querySelectorAll('button:not(:disabled), summary')].filter(b => b.offsetParent);
    const at = buttons.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') buttons[(at + 1) % buttons.length]?.focus();
    else if (event.key === 'ArrowUp') buttons[(at - 1 + buttons.length) % buttons.length]?.focus();
    else if (event.key === 'Escape') closeMenu();
    else return;
    event.preventDefault();
  });
  openMenu = menu;
  menu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}

addEventListener('pointerdown', event => { if (openMenu && !openMenu.contains(event.target)) closeMenu(); }, true);
addEventListener('blur', closeMenu);
addEventListener('resize', closeMenu);

/**
 * Modal dialog. fields: { name, label, value, type, options, hint }.
 * Resolves with the field values, or null when cancelled.
 */
export function dialog({ title, text, fields = [], ok = 'OK', cancel = 'Abbrechen', validate = () => '' }) {
  return new Promise(resolve => {
    const problem = el('p', { className: 'problem', role: 'alert' });
    const inputs = fields.map(field => {
      const input = field.type === 'select'
        ? el('select', { name: field.name }, ...field.options.map(o => el('option', { value: o.value ?? o, selected: (o.value ?? o) === field.value }, o.label ?? o)))
        : el('input', { name: field.name, type: field.type || 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, ...(field.type === 'file' ? { accept: field.accept || '' } : { value: field.value ?? '' }) });
      return { field, input };
    });
    const values = () => Object.fromEntries(inputs.map(({ field, input }) => [field.name, field.type === 'file' ? input.files[0] : input.value]));
    let result = null;
    const form = el('form', { method: 'dialog', onsubmit: event => {
      const error = validate(values());
      if (error) {
        event.preventDefault();
        problem.textContent = error;
        return;
      }
      result = values();
    } },
    el('h2', {}, title), text ? el('p', {}, text) : null,
    ...inputs.map(({ field, input }) => el('label', {}, el('span', {}, field.label), input, field.hint ? el('small', {}, field.hint) : null)),
    problem,
    el('div', { className: 'buttons' }, cancel ? el('button', { type: 'button', onclick: () => box.close() }, cancel) : null, el('button', { className: 'primary' }, ok)));
    const box = el('dialog', { onclose: () => { box.remove(); resolve(result); } }, form);
    document.body.append(box);
    box.showModal();
    const first = inputs[0]?.input;
    first?.focus();
    first?.select?.();
  });
}

export const confirmDialog = (title, text, ok) => dialog({ title, text, ok }).then(result => result !== null);
