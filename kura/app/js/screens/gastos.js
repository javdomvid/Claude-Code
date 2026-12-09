// Plataformas y Vida adulta: la misma colección («suscripciones»), cada una con su color y sus gráficos.
import { h, icon } from '../dom.js';
import { eur, eurRedondo, pct, hoy, relativo, mesYAno, mesNombre } from '../format.js';
import { resumen, activas, mensual, proximos, gastoPorMes, ultimosMeses, sueltos, ESTADOS, SUFIJO } from '../calc.js';
import { barritas, alturas, pila, reparto } from '../charts.js';
import { fila, cabecera, titulo, botonAnadir, firma, letras } from '../ui.js';
import { editarSuscripcion } from '../editors.js';
import { LILAS, MELOCOTON, textoSobre, pick } from '../colores.js';
import { verSueltos } from '../avisos.js';
import { detalleCobro, sinPendiente } from './home.js';

const suma = (xs) => xs.reduce((a, b) => a + b, 0);

export const plataformas = (est, ui, ctx) => pantalla(est, ui, ctx, 'plataformas');
export const vida = (est, ui, ctx) => pantalla(est, ui, ctx, 'vida');

function pantalla(est, ui, ctx, grupo) {
  const d = est.datos;
  const esPlat = grupo === 'plataformas';
  const todas = d.suscripciones.filter((s) => s.grupo === grupo);
  const act = activas(todas).map((s) => ({ s, m: mensual(s) })).sort((a, b) => b.m - a.m);
  const mes = suma(act.map((x) => x.m));
  const r = resumen(d.suscripciones, d.nominas);
  const prox = proximos(todas, hoy(), 60)[0];
  const colores = esPlat ? LILAS : MELOCOTON;

  // Cabecera de color con su gráfico: pagado cada mes (plataformas) o reparto de los fijos (vida adulta).
  let grafico, datos;
  if (esPlat) {
    const meses = ultimosMeses(d.movimientos, 12);
    const g = gastoPorMes(d.movimientos);
    const vals = meses.map((m) => g[m] || 0);
    const hs = alturas(vals, { alto: 46, min: 3 });
    const su = sueltos(d.movimientos, meses);
    grafico = [
      barritas(vals.map((v, i) => ({ h: hs[i], c: i === vals.length - 1 ? 'var(--c-hi)' : 'var(--c-bar)' })), { alto: 46, hueco: 4 }),
      letras(meses),
      h('span', { class: 'lin' }, 'Pagado cada mes según tus extractos: ' + eur(suma(vals)) + ' en 12 meses.')
    ];
    datos = [['Al año', eurRedondo(Math.round(mes * 12))], [prox ? 'Próximo · ' + relativo(prox.dias).toLowerCase() : 'Próximo', prox ? eur(prox.s.importe) : '—'], ['Sueltos', su.total ? eurRedondo(Math.round(su.total)) : 'Nada']];
  } else {
    const mayor = act[0];
    grafico = act.length ? pila(act.map((x, i) => ({ v: x.m, c: pick(colores, i) })), mayor ? mayor.s.nombre + ': ' + pct(mayor.m / (mes || 1) * 100, 0) + ' del total' : '') : null;
    datos = [['Al año', eurRedondo(Math.round(mes * 12))], ['De tu nómina', pct(r.peso(mes) * 100, 0)], [prox ? 'Próximo · ' + relativo(prox.dias).toLowerCase() : 'Próximo', prox ? eur(prox.s.importe) : '—']];
  }

  // Filtro por estado, con su cuenta.
  const cuentas = Object.fromEntries(Object.keys(ESTADOS).map((k) => [k, todas.filter((s) => s.estado === k).length]));
  const filtro = ui.filtro && (ui.filtro === 'todas' || cuentas[ui.filtro]) ? ui.filtro : 'activa';
  const etiquetas = { activa: 'Activas', pausada: 'Pausadas', cancelada: 'Canceladas', bloqueada: 'Bloqueadas' };
  const grupos = Object.keys(ESTADOS).filter((k) => cuentas[k]);
  const botones = grupos.length > 1 ? [...grupos.map((k) => [k, etiquetas[k] + ' ' + cuentas[k]]), ['todas', 'Todas']] : [];
  const visibles = todas.filter((s) => filtro === 'todas' || s.estado === filtro)
    .sort((a, b) => (a.estado === 'activa') !== (b.estado === 'activa') ? (a.estado === 'activa' ? -1 : 1) : mensual(b) - mensual(a) || a.nombre.localeCompare(b.nombre));
  const color = new Map(act.map((x, i) => [x.s.id, pick(colores, i)]));

  return [
    titulo(esPlat ? 'Plataformas' : 'Vida adulta', botonAnadir('Añadir', () => editarSuscripcion(null, grupo))),
    h('div', { class: 'cols' },
      h('div', { class: 'col' },
        cabecera({
          tono: esPlat ? 't-plat' : 't-vida', etiqueta: esPlat ? 'Activas, en su equivalente al mes' : 'Gastos fijos de cada mes',
          icono: esPlat ? 'plataformas' : 'vida', forma: esPlat ? [9, 20, 2.6] : [4, 19, 4.2],
          grande: eur(mes), sufijo: '/mes',
          lineas: [esPlat ? act.length + ' activas de ' + todas.length + ' que has tenido' : act.length + (act.length === 1 ? ' gasto activo' : ' gastos activos') + ' · ' + pct(r.peso(mes) * 100, 1) + ' de tu nómina media'],
          grafico, datos
        }),
        esPlat && act.length > 1 ? h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Lo que pesa cada una'), h('span', null, 'al mes')),
          reparto(act.slice(0, 5).map((x, i) => ({ k: x.s.nombre.split(/[ ·(]/)[0], v: x.m, c: pick(colores, i), tc: textoSobre(i, '#2A1F7A') }))
            .concat(act.length > 5 ? [{ k: (act.length - 5) + ' más', v: suma(act.slice(5).map((x) => x.m)), c: 'var(--chip)', tc: 'var(--muted)' }] : []), 330),
          h('p', { class: 'nota' }, 'Las anuales cuentan por su parte de cada mes: ' + act.filter((x) => x.s.ciclo !== 'mes').map((x) => x.s.nombre.split(' (')[0] + ' ' + eur(x.m)).join(', ') + '.')) : null),
      h('div', { class: 'col' },
        h('section', { class: 'card rise' },
          botones.length ? h('div', { class: 'filtro', role: 'group', 'aria-label': 'Mostrar' }, botones.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === filtro), 'data-fk': 'filtro-' + k, onClick: () => { ui.filtro = k; ctx.repintar(); } }, t))) : null,
          visibles.length ? h('div', { class: 'filas' }, visibles.map((s) => {
            const activa = s.estado === 'activa';
            return fila({
              dot: activa ? color.get(s.id) : 'var(--chip)', titulo: s.nombre,
              meta: activa ? detalleCobro(s) || (s.canal || 'Sin día de cobro') : [ESTADOS[s.estado], s.canal].filter(Boolean).join(' · '),
              em: s.prioridad === 'alta' && activa ? sinPendiente(s.alerta) || 'Urgente' : s.accion && activa ? s.accion : null,
              valor: s.importe ? eur(s.importe) : '—', sub: s.importe ? (SUFIJO[s.ciclo] || '') + (s.ciclo !== 'mes' && activa ? ' · ' + eur(mensual(s)) + '/mes' : '') : null,
              clase: activa ? null : 'apagada', onClick: () => editarSuscripcion(s)
            });
          })) : h('p', { class: 'vacio' }, 'No hay nada aquí todavía.')),
        esPlat ? extracto(d) : h('p', { class: 'nota', style: 'padding:0 4px' }, 'Aquí van los gastos fijos de vivir: alquiler y suministros, transporte, seguros, cuotas a plazos… Las plataformas y apps van aparte.'))),
    firma()
  ];
}

/** Cargos de los extractos, por meses (plegado). */
function extracto(d) {
  const movs = [...d.movimientos].sort((a, b) => b.mes.localeCompare(a.mes) || b.importe - a.importe);
  if (!movs.length) return null;
  const porMes = new Map();
  for (const m of movs) (porMes.get(m.mes) || porMes.set(m.mes, []).get(m.mes)).push(m);
  const subs = new Map(d.suscripciones.map((s) => [s.id, s]));
  const nSueltos = movs.filter((m) => !m.suscripcion && !m.revisado).length;
  return h('details', { class: 'card plegable rise' },
    h('summary', null, h('span', null, 'Cargos de tus extractos', h('span', { class: 'muted', style: 'font-weight:600' }, ' · ' + movs.length)), icon('abajo', 20, 2.2)),
    h('div', { class: 'plegable-b' },
      nSueltos ? h('button', { type: 'button', class: 'btn sec peq', style: 'align-self:flex-start', onClick: verSueltos }, nSueltos + ' sueltos por revisar') : null,
      [...porMes].map(([mes, lista]) => [
        h('div', { class: 'mes-h' }, mesYAno(mes) + ' · ' + eur(suma(lista.map((m) => m.importe)))),
        h('div', { class: 'filas' }, lista.map((m) => fila({
          titulo: m.concepto, meta: m.suscripcion ? 'De ' + (subs.get(m.suscripcion)?.nombre || m.suscripcion) : m.revisado ? 'Suelto · revisado' : 'Suelto · sin suscripción',
          valor: eur(m.importe), clase: m.suscripcion ? null : 'suelto'
        })))
      ])));
}
