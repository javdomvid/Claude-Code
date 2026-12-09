// Minigráficos de la app (estilo bento): barras finas, barras que divergen, pilas y repartos.
// Son HTML con colores de variables CSS, así cambian solos con el tema claro u oscuro.
import { h } from './dom.js';

/** Barras verticales. items: [{h: alto en px, c: color}] */
export function barritas(items, { alto = 36, hueco = 3, radio = 3, paso = 30 } = {}) {
  return h('div', { class: 'mb', style: `height:${alto}px;gap:${hueco}px`, 'aria-hidden': 'true' },
    items.map((it, i) => h('span', { class: 'grow', style: `height:${it.h}px;background:${it.c};border-radius:${radio}px;animation-delay:${i * paso}ms` })));
}

/** Escala valores a alturas entre min y alto (con base opcional para que se vean las diferencias). */
export function alturas(vals, { alto = 36, min = 3, base = 0 } = {}) {
  const tope = Math.max(...vals.map((v) => v - base), 1e-9);
  return vals.map((v) => Math.max(min, Math.round((v - base) / tope * alto)));
}

/** Barras que suben (ganancia) o bajan (pérdida) desde una línea. vals en %. */
export function divergente(vals, { alto = 36, hueco = 4, tope = 40 } = {}) {
  const mitad = alto / 2;
  const t = Math.max(tope, ...vals.map(Math.abs));
  const px = (v) => Math.max(2, Math.round(Math.abs(v) / t * mitad));
  return h('div', { class: 'md', style: `height:${alto}px;gap:${hueco}px`, 'aria-hidden': 'true' },
    vals.map((v) => h('span', null,
      h('span', { class: 'up', style: `height:${mitad}px` }, h('i', { style: `height:${v > 0 ? px(v) : 0}px` })),
      h('span', { class: 'dn', style: `height:${mitad}px` }, h('i', { style: `height:${v < 0 ? px(v) : 0}px` })))));
}

/** Barra horizontal partida en tramos. segs: [{v, c}] */
export function pila(segs, pie) {
  return h('div', { class: 'ms', 'aria-hidden': 'true' },
    h('div', null, segs.map((g) => h('span', { class: 'gx', style: `flex:${g.v};background:${g.c}` }))),
    pie ? h('small', null, pie) : null);
}

/** Barra de reparto con el nombre dentro de cada tramo cuando cabe. items: [{k, v, c, tc}] */
export function reparto(items, ancho = 320) {
  const total = items.reduce((a, b) => a + b.v, 0) || 1;
  const util = ancho - 2 * (items.length - 1);
  return h('div', { class: 'rep', 'aria-hidden': 'true' },
    items.map((it, i) => h('span', { class: 'gx', style: `flex:${it.v};background:${it.c};color:${it.tc};animation-delay:${i * 60}ms` },
      it.k && it.k.length * 6 + 8 <= it.v / total * util ? it.k : '')));
}

/** Barrita de la fila de una inversión: tramo verde a la derecha o rojo a la izquierda. */
export function barraFila(v, tope = 40) {
  const w = Math.max(3, Math.round(Math.min(Math.abs(v), tope) / tope * 35));
  return h('span', { class: 'dv', 'aria-hidden': 'true' },
    h('i', { class: 'tr' }), h('i', { class: 'ax' }),
    h('i', { class: 'br', style: `left:${v >= 0 ? 37 : 36 - w}px;width:${w}px;background:${v >= 0 ? 'var(--gain-bar)' : 'var(--loss-bar)'}` }));
}

/** La ola del panel: vida adulta (blanco), plataformas (melocotón) y lo libre (lima ondulada que avanza). */
export function ola(vida, plat, libre, etiqueta) {
  const total = vida + plat + Math.max(libre, 0) || 1;
  const tramo = (clase, v) => (v > 0 ? h('span', { class: clase, style: `flex:${(v / total * 100).toFixed(2)} 1 0` }) : null);
  return h('div', { class: 'ola', role: 'img', 'aria-label': etiqueta || 'Reparto de la nómina entre vida adulta, plataformas y lo libre' },
    tramo('ola-v', vida), tramo('ola-p', plat), tramo('ola-l', Math.max(libre, 0)));
}
