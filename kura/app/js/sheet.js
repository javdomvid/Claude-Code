// Hojas flotantes (diálogos que suben desde abajo), avisos breves y piezas de formulario.
import { h, icon, vaciar } from './dom.js';

let actual = null;

/** Abre una hoja. cuerpo y pie son nodos o listas de nodos. Devuelve { hoja, cerrar }. */
export function abrirHoja({ titulo, sub, cuerpo, pie, alCerrar }) {
  cerrarHoja(true);
  const opener = document.activeElement;
  const hoja = h('div', { class: 'hoja', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'hoja-t', tabindex: '-1' },
    h('div', { class: 'hoja-h' },
      h('div', null, h('h2', { id: 'hoja-t' }, titulo), sub ? h('p', null, sub) : null),
      h('button', { type: 'button', class: 'round', 'aria-label': 'Cerrar', onClick: () => cerrarHoja() }, icon('cerrar', 20))),
    h('div', { class: 'hoja-b' }, cuerpo),
    pie ? h('div', { class: 'hoja-pie' }, pie) : null);
  const capa = h('div', { class: 'capa' }, h('div', { class: 'fondo', onClick: () => cerrarHoja() }), hoja);
  document.body.append(capa);
  document.body.classList.add('quieto');
  for (const el of document.querySelectorAll('.app, .dock')) el.inert = true;
  actual = { capa, opener, alCerrar };
  const foco = hoja.querySelector('[data-autofocus]') || hoja;
  foco.focus({ preventScroll: true });
  return { hoja, cerrar: cerrarHoja };
}

export function cerrarHoja(sinFoco = false) {
  if (!actual) return;
  const { capa, opener, alCerrar } = actual;
  actual = null;
  capa.remove();
  document.body.classList.remove('quieto');
  for (const el of document.querySelectorAll('.app, .dock')) el.inert = false;
  if (!sinFoco) (opener?.isConnected ? opener : document.getElementById('vista'))?.focus({ preventScroll: true });
  alCerrar?.();
}

export const hayHoja = () => !!actual;

// Escape cierra la hoja aunque el foco se haya quedado fuera (p. ej. tras quitar una fila).
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && actual) { e.preventDefault(); cerrarHoja(); }
});

let reloj = 0;
/** Mensaje breve abajo. accion: { texto, fn } añade un botón (p. ej. Deshacer). */
export function toast(texto, accion) {
  const el = document.querySelector('.toast');
  if (!el) return;
  vaciar(el).append(texto);
  if (accion) el.append(h('button', { type: 'button', class: 'toast-btn', onClick: () => { ocultar(); accion.fn(); } }, accion.texto));
  el.classList.add('on');
  el.classList.toggle('activo', !!accion);
  clearTimeout(reloj);
  reloj = setTimeout(ocultar, accion ? 6500 : 3200);
  function ocultar() { el.classList.remove('on', 'activo'); }
}

// Formularios
let n = 0;

/** Campo con etiqueta y texto de ayuda; .error(texto) lo marca en rojo y explica el fallo. */
export function campo(etiqueta, control, ayuda = '') {
  const id = 'k' + (++n);
  control.id = id;
  const ay = h('span', { class: 'ayuda', id: id + '-a' }, ayuda);
  control.setAttribute('aria-describedby', id + '-a');
  const el = h('div', { class: 'campo' }, h('label', { class: 'et', for: id }, etiqueta), control, ay);
  el.error = (t) => {
    el.classList.toggle('error', !!t);
    ay.textContent = t || ayuda;
    control.setAttribute('aria-invalid', t ? 'true' : 'false');
  };
  return el;
}

export function entrada(tipo, valor, attrs = {}) {
  const el = h('input', { type: tipo, ...attrs });
  el.value = valor ?? '';
  return el;
}

export function area(valor, attrs = {}) {
  const el = h('textarea', { rows: 3, ...attrs });
  el.value = valor ?? '';
  return el;
}

export function selector(opciones, valor) {
  const el = h('select', null, Object.entries(opciones).map(([k, t]) => h('option', { value: k }, t)));
  el.value = valor;
  return el;
}

/** Botones de opción única; el grupo lleva .valor con la elegida. */
export function opciones(etiqueta, opcs, valor, alCambiar) {
  const id = 'k' + (++n);
  const grupo = h('div', { class: 'opciones', role: 'group', 'aria-labelledby': id });
  grupo.valor = valor;
  const pintar = () => { for (const b of grupo.children) b.setAttribute('aria-pressed', String(b.dataset.v === grupo.valor)); };
  for (const [k, t] of Object.entries(opcs)) {
    grupo.append(h('button', { type: 'button', 'data-v': k, onClick: () => { grupo.valor = k; pintar(); alCambiar?.(k); } }, t));
  }
  pintar();
  const el = h('div', { class: 'campo' }, h('span', { class: 'et', id }, etiqueta), grupo);
  el.grupo = grupo;
  return el;
}

export function casilla(texto, marcada) {
  const input = h('input', { type: 'checkbox' });
  input.checked = !!marcada;
  const el = h('label', { class: 'marca' }, input, texto);
  el.input = input;
  return el;
}

/** Botón de borrar en dos pasos: el primer toque pide confirmación durante 4 s. */
export function botonBorrar(texto, fn) {
  let armado = false, t = 0;
  const b = h('button', { type: 'button', class: 'btn peligro izq', onClick: async () => {
    if (!armado) {
      armado = true;
      b.textContent = '¿Seguro? Toca otra vez';
      b.classList.add('seguro');
      t = setTimeout(() => { armado = false; b.textContent = texto; b.classList.remove('seguro'); }, 4000);
      return;
    }
    clearTimeout(t);
    b.disabled = true;
    await fn();
  } }, texto);
  return b;
}

/** Ejecuta un guardado con el botón bloqueado y devuelve si fue bien. */
export async function conBoton(boton, textoOcupado, fn) {
  const antes = boton.textContent;
  boton.disabled = true;
  boton.textContent = textoOcupado;
  try {
    await fn();
    return true;
  } finally {
    if (boton.isConnected) { boton.disabled = false; boton.textContent = antes; }
  }
}
