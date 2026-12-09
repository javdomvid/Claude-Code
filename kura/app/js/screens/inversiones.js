// Inversiones: valor con precios en vivo (Alpha Vantage) cuando los hay, ganancia de cada posición y su peso.
import { h, icon } from '../dom.js';
import { eur, pct, signo } from '../format.js';
import { cartera } from '../calc.js';
import { divergente, reparto, barraFila } from '../charts.js';
import { fila, cabecera, titulo, botonAnadir, firma } from '../ui.js';
import { editarPosicion, verPosicion } from '../editors.js';
import { refrescar, puedeRefrescar, hayMercado } from '../market.js';
import { AZULES, textoSobre, pick } from '../colores.js';


export function inversiones(est, ui, ctx) {
  const c = cartera(est.datos.posiciones, est.quotes, est.fx);
  const mejor = c.filas.reduce((a, b) => (!a || b.pct > a.pct ? b : a), null);
  const peor = c.filas.reduce((a, b) => (!a || b.pct < a.pct ? b : a), null);
  const nombreCorto = (f) => f.ticker || f.nombre.split(' ')[0];
  return [
    titulo('Inversiones', botonAnadir('Añadir', () => editarPosicion(null))),
    h('div', { class: 'cols' },
      h('div', { class: 'col' },
        cabecera({
          tono: 't-inv', etiqueta: 'Valor de tu cartera', icono: 'inversiones', forma: [12, 21, 1.8],
          grande: eur(c.valor),
          lineas: [[h('span', { class: c.gan >= 0 ? 'gain' : 'loss', style: 'font-weight:800' }, signo(c.gan) + ' € · ' + pct(c.pct, 1, true)), ' sobre ' + eur(c.invertido) + ' invertidos']],
          extra: mercado(est, c, ctx),
          grafico: c.filas.length ? [divergente(c.filas.map((f) => f.pct), { alto: 56, hueco: 8 }),
            h('div', { class: 'letras', 'aria-hidden': 'true', style: 'gap:8px;font-weight:700' }, c.filas.map((f) => h('span', { class: 'cut' }, nombreCorto(f))))] : null,
          datos: c.filas.length ? [['Mejor', nombreCorto(mejor) + ' ' + pct(mejor.pct, 1, true), mejor.pct >= 0 ? 'gain' : 'loss'], ['Peor', nombreCorto(peor) + ' ' + pct(peor.pct, 1, true), peor.pct >= 0 ? 'gain' : 'loss'], ['Posiciones', String(c.filas.length)]] : null
        })),
      h('div', { class: 'col' },
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Peso de cada una'), h('span', null, c.enVivo ? 'Con precios en vivo' : 'Con los últimos precios guardados')),
          c.filas.length ? reparto(c.filas.map((f, i) => ({ k: nombreCorto(f) + (f.valor / c.valor > 0.2 ? ' ' + pct(f.valor / c.valor * 100, 0) : ''), v: f.valor, c: pick(AZULES, i), tc: textoSobre(i, '#12336B') })), 330) : null,
          c.filas.length ? h('div', { class: 'filas' }, c.filas.map((f) => fila({
            titulo: f.nombre, meta: [f.ticker, f.tipo].filter(Boolean).join(' · ') + ' · ' + signo(f.gan) + ' €',
            extra: barraFila(f.pct), valor: eur(f.valor), sub: pct(f.pct, 1, true), sc: f.pct >= 0 ? 'gain' : 'loss', onClick: () => verPosicion(f)
          }))) : h('p', { class: 'vacio' }, 'Aún no hay inversiones apuntadas.'),
          h('p', { class: 'nota' }, 'Precios de Alpha Vantage con su plan gratis (25 consultas al día): cada precio se guarda 12 horas. Las de Estados Unidos se pasan a euros con el cambio del día.')))),
    firma()
  ];
}

/** Línea de estado de los precios con el botón para pedir precios nuevos. */
function mercado(est, c, ctx) {
  const m = est.mercado;
  const vivo = m.fase === 'vivo' && c.enVivo;
  const hora = m.desde ? new Date(m.desde).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
  const dia = m.desde && new Date(m.desde).toDateString() !== new Date().toDateString() ? new Date(m.desde).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ' ' : '';
  const texto = vivo ? 'Precios en vivo · de las ' + dia + hora : m.texto || 'Últimos precios guardados';
  const puede = hayMercado() && puedeRefrescar() && m.fase !== 'cargando';
  const boton = hayMercado() ? h('button', { type: 'button', class: 'btn peq', disabled: !puede || null, title: puede ? null : 'Podrás volver a pedir precios en un rato',
    onClick: async () => { await refrescar(); ctx.repintar(); } }, icon('recargar', 16, 2.4), m.fase === 'cargando' ? 'Buscando…' : 'Actualizar') : null;
  return h('div', { class: 'mercado' }, h('span', null, h('i', { class: vivo ? 'vivo' : null }), texto), boton);
}
