import { $, showMenu } from './ui.js';

const key = 'greenfoot-web:layout';
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Store proportions, not pixels, so the same layout fits after rotation or resizing.
export function setupLayout(editor, prepareFocus) {
  const main = document.querySelector('main');
  const body = document.body;
  const left = $('classDivider'), right = $('stageDivider');
  const options = $('viewOptions');
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* Optional. */ }
  if (typeof prefs !== 'object' || Array.isArray(prefs)) prefs = {};
  const save = () => {
    try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* Session only. */ }
  };
  editor.wrapLines(prefs.wrap === true);

  const tablet = () => matchMedia('(min-width: 760px) and (max-width: 1000px)').matches;
  const multi = () => matchMedia('(min-width: 1001px)').matches || (tablet() && prefs.columns);
  const focus = () => body.classList.contains('code-focus');
  let drag = null;

  function layout() {
    const split = !!multi();
    body.classList.toggle('columns', split);
    const pair = !split && body.classList.contains('reading') && main.clientWidth > 720;
    body.classList.toggle('paired', pair);
    if (focus() || !(split || pair)) return;
    const available = main.clientWidth - right.offsetWidth - left.offsetWidth;
    const minLeft = split ? 150 : 0;
    const minCode = 300, minStage = 250;
    const ratio = (value, fallback) => Number.isFinite(value) ? Math.round(value * available) : fallback;
    let classes = split ? clamp(ratio(prefs.left, Math.min(232, Math.round(available * .23))), minLeft, available - minCode - minStage) : 0;
    let edge = clamp(ratio(pair ? prefs.pair : prefs.edge, classes + Math.round((available - classes) * .47)), classes + minCode, available - minStage);
    if (drag) {
      if (drag.divider === left) classes = clamp(drag.value, minLeft, edge - minCode);
      else edge = clamp(drag.value, classes + minCode, available - minStage);
    }
    const code = edge - classes;
    main.style.setProperty('--classes', classes + 'px');
    main.style.setProperty('--editor', code + 'px');
    function describe(divider, min, max, value) {
      divider.setAttribute('aria-valuemin', min);
      divider.setAttribute('aria-valuemax', max);
      divider.setAttribute('aria-valuenow', value);
      divider.setAttribute('aria-valuetext', value + ' Pixel');
    }
    describe(left, minLeft, edge - minCode, classes);
    describe(right, minCode, available - minStage - classes, code);
    return { available, classes, edge, pair };
  }

  function remember({ available, classes, edge, pair }) {
    if (pair) prefs.pair = edge / available;
    else {
      prefs.left = classes / available;
      prefs.edge = edge / available;
    }
    save();
  }
  function reset() {
    delete prefs.left;
    delete prefs.edge;
    delete prefs.pair;
    save();
    layout();
  }
  for (const divider of [left, right]) {
    divider.title = 'Ziehen oder Pfeiltasten verwenden. Doppelklick setzt die Breiten zurück.';
    divider.ondblclick = reset;
    divider.onpointerdown = event => {
      if (event.button !== 0 || !event.isPrimary || drag) return;
      const sizes = layout();
      if (!sizes) return;
      event.preventDefault();
      divider.focus({ preventScroll: true });
      divider.setPointerCapture(event.pointerId);
      const value = divider === left ? sizes.classes : sizes.edge;
      drag = { divider, pointer: event.pointerId, offset: event.clientX - value, value };
      body.classList.add('resizing');
    };
    divider.onpointermove = event => {
      if (drag?.pointer !== event.pointerId) return;
      drag.value = Math.round(event.clientX - drag.offset);
      layout();
    };
    divider.onpointerup = divider.onpointercancel = divider.onlostpointercapture = event => {
      if (drag?.pointer !== event.pointerId) return;
      const sizes = layout();
      drag = null;
      body.classList.remove('resizing');
      if (sizes && event.type === 'pointerup') remember(sizes);
      layout();
    };
    divider.onkeydown = event => {
      if (event.key === 'Enter') { reset(); return; }
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const sizes = layout();
      const start = divider === left ? sizes.classes : sizes.edge;
      const step = event.shiftKey ? 40 : 10;
      const value = { ArrowLeft: start - step, ArrowRight: start + step, Home: 0, End: sizes.available }[event.key];
      drag = { divider, value };
      remember(layout());
      drag = null;
    };
  }

  function exitFocus() {
    body.classList.remove('code-focus');
    layout();
  }
  function toggleFocus() {
    if (focus()) exitFocus();
    else {
      prepareFocus();
      body.classList.add('code-focus');
    }
    editor.focus();
  }
  $('endFocus').onclick = toggleFocus;
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && focus() && !event.defaultPrevented && !document.querySelector('dialog[open], .menu')) toggleFocus();
  });
  options.onclick = () => {
    const box = options.getBoundingClientRect();
    const items = [
      { label: focus() ? 'Fokus beenden' : 'Quelltext im Fokus', action: toggleFocus },
      { label: prefs.wrap ? 'Zeilenumbruch ausschalten' : 'Zeilenumbruch einschalten', action: () => {
        prefs.wrap = !prefs.wrap;
        editor.wrapLines(prefs.wrap);
        save();
      } },
    ];
    if (tablet() && !focus()) items.push({
      label: multi() ? 'Zurück zu den Tabs' : 'Drei Bereiche nebeneinander',
      action: () => { prefs.columns = !prefs.columns; save(); layout(); },
    });
    if (!focus() && (multi() || body.classList.contains('paired'))) {
      items.push('separator', { label: 'Breiten zurücksetzen', action: reset });
    }
    showMenu(box.left, box.bottom + 5, items);
  };
  // Only the viewport determines the available width. Observing main itself
  // would also react to the height change when tabs are shown or hidden.
  window.addEventListener('resize', layout);
  new MutationObserver(layout).observe($('sheetPanel'), { attributes: true, attributeFilter: ['hidden'] });
  layout();
  return { exitFocus };
}
