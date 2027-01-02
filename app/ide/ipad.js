import { $, el } from './ui.js';

// Safari on modern iPads can request a desktop site and identify as a Mac.
// Screen width and touch support alone also match laptops and Android tablets.
export function isIPad({ userAgent, platform, maxTouchPoints }) {
  return !/Android|iPhone|iPod/i.test(userAgent) && (/\biPad\b/i.test(userAgent) ||
    (platform === 'MacIntel' || /\bMacintosh\b/.test(userAgent)) && maxTouchPoints > 1);
}

export function ipadKeys(editor) {
  if (!isIPad(navigator)) return () => {};
  const row = el('div', { id: 'ipadKeys', role: 'group', 'aria-label': 'Java-Zeichen', hidden: true });
  for (const key of ['{', '}', '(', ')', ';', '"', '[', ']', '=', '!', '<', '>', '    ']) {
    const button = el('button', {
      onmousedown: event => event.preventDefault(),
      onclick: () => editor.insertKey(key),
    }, key.trim() || '⇥');
    if (!key.trim()) button.setAttribute('aria-label', 'Vier Leerzeichen');
    row.append(button);
  }
  $('code').after(row);
  const preference = 'greenfoot-web:ipadKeys';
  const option = $('storageTemplate').content.querySelector('#showKeys');
  option.parentElement.hidden = false;
  try { option.checked = localStorage.getItem(preference) !== 'off'; } catch { /* Session only. */ }
  let java = false;
  const viewport = window.visualViewport;
  function fit() {
    // The soft keyboard can cover the bottom of the layout viewport in Safari.
    const typing = !row.hidden && viewport && viewport.scale === 1 && innerHeight - viewport.height > 125
      && $('editor').contains(document.activeElement);
    document.body.classList.toggle('ipad-typing', !!typing);
    document.body.style.height = typing ? viewport.height + 'px' : '';
  }
  viewport?.addEventListener('resize', fit);
  $('editor').addEventListener('focusin', fit);
  $('editor').addEventListener('focusout', () => requestAnimationFrame(fit));
  function refresh() {
    row.hidden = !java || !option.checked;
    fit();
  }
  document.addEventListener('change', event => {
    if (event.target.id !== 'showKeys') return;
    option.checked = event.target.checked;
    try { localStorage.setItem(preference, option.checked ? 'on' : 'off'); } catch { /* Session only. */ }
    refresh();
  });
  return active => { java = active; refresh(); };
}
