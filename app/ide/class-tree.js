import { $, el } from './ui.js';

// Shared UML generalization arrow. Each child's line joins the stem from below.
function arrow() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 14');
  svg.setAttribute('aria-hidden', 'true');
  const head = document.createElementNS(ns, 'path');
  head.setAttribute('d', 'M8 1 L15 13 H1 Z');
  svg.append(head);
  return svg;
}

export function describeInheritance() {
  const row = $('classList').querySelector('.item.active');
  const text = row?.querySelector('.name').getAttribute('aria-description') || '';
  $('relation').textContent = text;
  $('relation').hidden = !text;
}

export function classTree(classes, makeRow) {
  const list = $('classList');
  const opened = new Map([...list.children].map(node => [node.dataset.group, node.open]));
  const byName = new Map(classes.map(c => [c.name, c]));
  const descendants = new Map([['World', []], ['Actor', []]]);
  // An incomplete or circular extends clause must never hide the source file
  // or draw a false inheritance arrow to an arbitrary class.
  const visited = new Set(), cycles = new Set();
  for (const c of classes) {
    const chain = [];
    let item = c;
    while (item && !visited.has(item.name)) {
      visited.add(item.name);
      chain.push(item.name);
      item = byName.get(item.parent);
    }
    const loop = item ? chain.indexOf(item.name) : -1;
    if (loop !== -1) for (const name of chain.slice(loop)) cycles.add(name);
  }
  for (const c of classes) {
    const parent = cycles.has(c.name) ? '' : c.parent;
    if (!descendants.has(parent)) descendants.set(parent, []);
    descendants.get(parent).push(c);
  }

  function children(parent) {
    const group = el('div', { className: parent ? 'children' : 'roots' });
    if (parent) group.append(arrow());
    for (const c of descendants.get(parent)) {
      const row = makeRow(c, byName);
      row.dataset.parent = c.parent;
      const relation = cycles.has(c.name) ? 'Kreis in der Vererbung. Prüfe extends.' :
        parent ? c.name + ' erbt von ' + parent + '.' : '';
      if (relation) row.querySelector('.name').setAttribute('aria-description', relation);
      row.querySelector('.name').title = relation || c.name;
      const node = el('div', { className: 'class-node' }, row);
      if (descendants.get(c.name)?.length) node.append(children(c.name));
      group.append(node);
    }
    return group;
  }

  const groups = [];
  for (const [base, items] of descendants) {
    if (byName.has(base)) continue;
    const label = base || 'Andere Klassen';
    const group = el('details', { open: opened.get(label) ?? true, dataset: { group: label } },
      el('summary', { title: base ? 'Oberklasse ' + base : label }, label));
    if (items.length) group.append(children(base));
    groups.push(group);
  }
  const top = list.scrollTop, left = list.scrollLeft;
  list.replaceChildren(...groups);
  list.scrollTop = top;
  list.scrollLeft = left;
  describeInheritance();
}
