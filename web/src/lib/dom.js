// h('button.btn.is-primary', { type: 'button', onclick }, children) → HTMLElement
export function h(tagSpec, props = {}, children = []) {
  const [tag, ...classes] = tagSpec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');

  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.classList.add(...String(value).split(' ').filter(Boolean));
    else if (key === 'dataset') Object.assign(el.dataset, value);
    // Biến CSS (--v…) không gán được qua Object.assign: dùng setProperty
    else if (key === 'style') for (const [k, v] of Object.entries(value)) { if (k.startsWith('--')) el.style.setProperty(k, v); else el.style[k] = v; }
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }

  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

let uid = 0;
export const nextId = (prefix = 'dc') => `${prefix}-${++uid}`;
