// Piezas de interfaz que comparten las pantallas: filas, tarjetas de la cartera, cabeceras y estados.
import { h, icon, sello } from './dom.js';
import { mesNombre } from './format.js';

export const firma = () => h('p', { class: 'firma' }, '@javdomvid');

export const titulo = (texto, boton) => h('div', { class: 'titulo' }, h('h1', null, texto), boton || null);

export const botonAnadir = (texto, onClick) =>
  h('button', { type: 'button', class: 'btn', onClick }, icon('mas', 18, 2.4), texto);

/**
 * Fila de lista. o: { izq, dot, titulo, tc, meta, em, extra, valor, vc, sub, sc, clase, onClick, fk }
 * Si lleva onClick es un botón entero.
 */
export function fila(o) {
  const boton = !!o.onClick;
  return h(boton ? 'button' : 'div', { type: boton ? 'button' : null, class: 'fila' + (o.clase ? ' ' + o.clase : ''), onClick: o.onClick, 'data-fk': o.fk },
    o.izq || (o.dot ? h('i', { class: 'dot', style: 'background:' + o.dot }) : null),
    h('span', { class: 'tx' },
      h('b', { class: 'cut' + (o.tc ? ' ' + o.tc : '') }, o.titulo),
      o.meta ? h('span', { class: 'cut' }, o.meta) : null,
      o.em ? h('em', { class: 'cut' }, o.em) : null),
    o.extra || null,
    o.valor != null || o.sub ? h('span', { class: 'vl' },
      o.valor != null ? h('b', { class: 'num' + (o.vc ? ' ' + o.vc : '') }, o.valor) : null,
      o.sub ? h('span', { class: 'num' + (o.sc ? ' ' + o.sc : '') }, o.sub) : null) : null);
}

/**
 * Tarjeta de la cartera (se abre y se cierra). recien: se acaba de abrir, así que se anima.
 * o: { id, tono, icono, forma: [lóbulos, R, amplitud], nombre, importe, sufijo, meta, metaClase, mini, abierta, recien, cuerpo(), onToggle }
 */
export function tarjeta(o) {
  const [lob, R, a] = o.forma;
  return h('div', { class: 'tarjeta tone ' + o.tono + (o.recien && o.abierta ? ' lift' : ''), 'data-open': o.abierta || null },
    h('button', { type: 'button', 'aria-expanded': String(!!o.abierta), onClick: o.onToggle, 'data-fk': 'tarjeta-' + o.id },
      sello(o.icono, lob, R, a),
      h('span', { class: 'tx' },
        h('span', { class: 'nm cut' }, o.nombre),
        h('span', { class: 'am num' }, o.importe, o.sufijo ? h('small', null, o.sufijo) : null),
        h('span', { class: 'mt cut' + (o.metaClase ? ' ' + o.metaClase : '') }, o.meta)),
      h('span', { class: 'mini' + (o.miniClase ? ' ' + o.miniClase : ''), 'aria-hidden': o.miniClase ? null : 'true' }, o.mini)),
    o.abierta ? h('div', { class: 'cuerpo' + (o.recien ? ' entra' : '') }, o.cuerpo()) : null);
}

/** Botón «Ver todo» del cuerpo de una tarjeta. */
export const ver = (texto, ruta) => h('a', { class: 'ver', href: '#' + ruta }, texto, icon('derecha', 16, 2.4));

/** Cabecera de color de cada apartado. o: { tono, etiqueta, icono, forma, grande, sufijo, lineas[], grafico, datos: [[k, v]], extra } */
export function cabecera(o) {
  const [lob, R, a] = o.forma;
  return h('section', { class: 'cab tone rise ' + o.tono },
    h('div', { class: 'cab-top' }, h('span', null, o.etiqueta), sello(o.icono, lob, R, a, 40)),
    h('span', { class: 'big num' }, o.grande, o.sufijo ? h('small', null, o.sufijo) : null),
    (o.lineas || []).filter(Boolean).map((l) => h('span', { class: 'lin' }, l)),
    o.extra || null,
    o.grafico ? h('div', { class: 'cab-graf' }, o.grafico) : null,
    o.datos?.length ? h('div', { class: 'datos' }, o.datos.map(([k, v, c]) => h('div', null, h('span', null, k), h('b', { class: 'num' + (c ? ' ' + c : '') }, v)))) : null);
}

/** Iniciales de los meses debajo de unas minibarras. */
export const letras = (meses, resaltar = -1) =>
  h('div', { class: 'letras', 'aria-hidden': 'true' }, meses.map((m, i) => h('span', { class: i === resaltar ? 'bajo' : null }, mesNombre(m, 'letra'))));

/** Pantalla de espera o de error mientras no hay datos. */
export function estadoCarga(est) {
  const textos = {
    cargando: ['Abriendo tus datos…', 'Un momento.'],
    lento: ['Tarda más de lo normal', 'Sigo esperando a la base de datos; no hace falta recargar.'],
    'sin-db': ['Aquí no llegan tus datos', 'Esta vista de la app no tiene acceso a la base de datos. Ábrela desde tu cuenta de Claude.'],
    error: ['No he podido abrir tus datos', mensajeCarga(est.error)]
  };
  const [t, d] = textos[est.fase] || textos.cargando;
  return h('div', { class: 'estado', role: 'status' }, h('b', null, t), d);
}

function mensajeCarga(code) {
  if (code === 'not_granted' || code === 'revoked') return 'La app no tiene permiso para leer tus datos. Ábrela desde tu cuenta, donde se le da ese permiso.';
  if (code === 'capability_disabled' || code === 'capability_removed') return 'La base de datos de esta app está desactivada.';
  if (code === 'invalid_argument') return 'Solo tú puedes ver estos datos.';
  return 'Ha fallado la conexión. Vuelve a abrir la app en un rato.';
}
