// Construcción de DOM segura: todo texto entra como nodo de texto, nunca como HTML.
const NS = 'http://www.w3.org/2000/svg';

function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false || k === '') continue;
    el.append(k instanceof Node ? k : String(k));
  }
}

/** h('div', {class, style, onClick, ...atributos}, ...hijos) */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, kids);
  return el;
}

/** Igual que h() pero para SVG. */
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, String(v));
  append(el, kids);
  return el;
}

export const ICON = {
  inicio: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  plataformas: 'M3 5h18v12H3z M8 21h8 M10.5 8.5l4 2.5-4 2.5z',
  vida: 'M3 11l9-7 9 7 M5 10v10h14V10',
  nominas: 'M3 6h18v13H3z M3 10h18 M7 15h4',
  inversiones: 'M3 17l6-6 4 4 8-8 M15 7h6v6',
  buscar: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z M20 20l-3.5-3.5',
  mas: 'M12 5v14M5 12h14',
  cerrar: 'M6 6l12 12M18 6 6 18',
  abajo: 'm6 9 6 6 6-6',
  extracto: 'M14 3H6v18h12V7z M14 3v4h4 M9 13h6 M9 17h6',
  factura: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  recargar: 'M20 11a8 8 0 1 0-2.3 5.7 M20 4v7h-7',
  descargar: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  copiar: 'M9 9h11v11H9z M5 15H4V4h11v1',
  calendario: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5',
  derecha: 'm9 6 6 6-6 6',
  izquierda: 'm15 6-6 6 6 6',
  bajada: 'M3 7l6 6 4-4 8 8 M21 11v6h-6',
  alerta: 'M12 6v8 M12 18v.5',
  hecho: 'M5 12.5l4.5 4.5L19 7.5',
  ajustes: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4',
  lapiz: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4'
};

// Símbolo dentro de la «flor» de cada tipo de aviso, en una caja de 48.
const SIMBOLO = {
  urgente: 'M24 14.5v11 M24 31.5v.5',
  ahorro: 'M30.5 18.6a8 8 0 1 0 0 10.8 M15.5 22h10 M15.5 26h10',
  aviso: 'M24 22.5v9 M24 16.5v.5'
};

/** La forma ondulada de los avisos con su símbolo; toma los colores de la tarjeta (--a-burst, --a-on). */
export function burbuja(tipo, size = 38) {
  return s('svg', { width: size, height: size, viewBox: '0 0 48 48', 'aria-hidden': 'true' },
    s('path', { d: forma(10, 20.5, 2.4), fill: 'var(--a-burst)' }),
    s('path', { d: SIMBOLO[tipo] || SIMBOLO.aviso, fill: 'none', stroke: 'var(--a-on)', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
}

export function icon(name, size = 22, sw = 2) {
  return s('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': sw, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    s('path', { d: ICON[name] || name }));
}

/** Forma de Material 3 Expressive: círculo ondulado de n lóbulos, en una caja de 48. */
export function forma(n, R, a) {
  const p = [];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160 * Math.PI * 2;
    const r = R + a * Math.cos(n * t);
    p.push((24 + r * Math.cos(t)).toFixed(2) + ' ' + (24 + r * Math.sin(t)).toFixed(2));
  }
  return 'M' + p.join(' L') + ' Z';
}

/** Icono dentro de una forma ondulada (las tarjetas de apartado). */
export function sello(nombreIcono, lobulos, R, a, size = 36) {
  return s('svg', { width: size, height: size, viewBox: '0 0 48 48', 'aria-hidden': 'true' },
    s('path', { d: forma(lobulos, R, a), fill: 'var(--c-fill)' }),
    s('g', { transform: 'translate(12 12)' }, s('path', { d: ICON[nombreIcono], fill: 'none', stroke: 'var(--c-on)', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
}

export function vaciar(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}
