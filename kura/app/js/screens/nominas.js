// Nóminas: la media, cuándo llega la próxima, cada mes (real o estimada) y lo que te quedó libre en cada uno.
import { h } from '../dom.js';
import { eur, eurRedondo, mesNombre, mesYAno, mayus, hoy } from '../format.js';
import { resumen, libresPorMes, cuentaAtras, cuandoCobras, diaCobroTexto } from '../calc.js';
import { barritas, alturas } from '../charts.js';
import { fila, cabecera, titulo, botonAnadir, firma, letras } from '../ui.js';
import { editarNomina } from '../editors.js';

const RAYADO = 'repeating-linear-gradient(135deg,var(--nom-bar) 0 2.5px,color-mix(in srgb,var(--nom-bar) 28%,transparent) 2.5px 5px)';
const RAYADO_LIBRE = 'repeating-linear-gradient(135deg,light-dark(#B9B0FF,#6C5FC7) 0 3px,light-dark(#E5E0FF,#2C2838) 3px 6px)';

export function nominas(est, ui, ctx) {
  const d = est.datos;
  const ns = d.nominas.filter((n) => Number(n.neto) > 0).sort((a, b) => a.mes.localeCompare(b.mes));
  const r = resumen(d.suscripciones, d.nominas);
  const ult = ns.slice(-12);
  const vals = ult.map((n) => n.neto);
  const hs = alturas(vals, { alto: 46, min: 4 });
  const est_ = ns.filter((n) => n.estado !== 'real');
  const ultima = ns[ns.length - 1];
  const bancos = [...new Set(ns.map((n) => n.banco).filter(Boolean))];
  const maxN = ns.reduce((a, b) => (b.neto > a.neto ? b : a), ns[0]);
  const minN = ns.reduce((a, b) => (b.neto < a.neto ? b : a), ns[0]);
  const hoyD = hoy();
  const c = cuentaAtras(hoyD, est.ajustes?.diaCobro);

  return [
    titulo('Nóminas', botonAnadir('Añadir', () => editarNomina(null))),
    h('div', { class: 'cols' },
      h('div', { class: 'col' },
        cabecera({
          tono: 't-nom', etiqueta: 'Nómina media', icono: 'nominas', forma: [8, 20, 3],
          grande: eur(r.media),
          lineas: [ns.length + ' nóminas' + (est_.length ? ' · ' + est_.length + ' estimadas' : '') + (bancos.length ? ' · llegan a ' + bancos.join(' y ') : ''),
            'Próxima: ' + diaCobroTexto(c, hoyD) + ' · ' + cuandoCobras(c).toLowerCase()],
          grafico: ult.length ? [barritas(ult.map((n, i) => ({ h: hs[i], c: n.estado !== 'real' ? RAYADO : 'var(--c-bar)' })), { alto: 46, hueco: 5 }), letras(ult.map((n) => n.mes))] : null,
          datos: ns.length ? [
            ['Última · ' + mesNombre(ultima.mes, 'corta'), eurRedondo(Math.round(ultima.neto)) + (ultima.estado !== 'real' ? ' est.' : '')],
            ['Más alta · ' + mesNombre(maxN.mes, 'corta'), eurRedondo(Math.round(maxN.neto))],
            ['Más baja · ' + mesNombre(minN.mes, 'corta'), eurRedondo(Math.round(minN.neto))]
          ] : null
        }),
        libres(d, r)),
      h('div', { class: 'col' },
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Mes a mes'), h('span', null, 'Toca para cambiarla')),
          ns.length ? h('div', { class: 'filas' }, [...ns].reverse().map((n) => fila({
            dot: n.estado !== 'real' ? 'transparent' : 'var(--nom-bar)', titulo: mayus(mesYAno(n.mes)),
            meta: [n.estado !== 'real' ? 'Estimada' : 'Real', n.banco, n.nota].filter(Boolean).join(' · '),
            valor: eur(n.neto), clase: n.estado !== 'real' ? 'estimada' : null, onClick: () => editarNomina(n)
          }))) : h('p', { class: 'vacio' }, 'Aún no hay nóminas. Añade la primera o pásale el PDF a Claude.'),
          est_.length ? h('p', { class: 'nota' }, 'Las estimadas cuentan con ' + eur(est_[0].neto) + (est_[0].nota ? ' (' + est_[0].nota.toLowerCase() + ')' : '') + '. Cuando tengas la cifra real, cámbiala aquí o pásasela a Claude.') : null)),
      ),
    firma()
  ];
}

/** «Julio fue tu mes más justo»: lo libre de cada mes, nómina menos vida adulta y lo pagado en plataformas. */
function libres(d, r) {
  const ls = libresPorMes(d.nominas, d.movimientos, r.vida, 12);
  if (ls.length < 2) return null;
  const vals = ls.map((x) => x.libre);
  const maxV = Math.max(...vals), minV = Math.min(...vals);
  const iMin = vals.indexOf(minV);
  const cols = 'grid-template-columns:repeat(' + ls.length + ',minmax(0,1fr))';
  return h('section', { class: 'card rise' },
    h('div', { class: 'card-h' }, h('h2', null, mayus(mesNombre(ls[iMin].mes)) + ' fue tu mes más justo'), h('span', null, 'Libre cada mes')),
    h('div', { class: 'barras', style: cols + ';height:96px', role: 'img', 'aria-label': 'Libre de cada mes: ' + ls.map((x) => mesNombre(x.mes) + ' ' + eurRedondo(Math.round(x.libre))).join(', ') },
      ls.map((x, i) => h('div', null,
        i === iMin ? h('span', { class: 'lab num' }, eurRedondo(Math.round(x.libre))) : null,
        h('span', { class: 'b grow', style: `height:${Math.max(4, Math.round(Math.max(x.libre, 0) / maxV * 74))}px;background:${i === iMin ? 'var(--accent-ink)' : x.estimada ? RAYADO_LIBRE : 'light-dark(#C9C2FF,#4A3F8F)'};animation-delay:${i * 45}ms` })))),
    h('div', { class: 'meses', style: cols, 'aria-hidden': 'true' }, ls.map((x, i) => h('span', { class: i === iMin ? 'on' : null }, mesNombre(x.mes, 'corta')))),
    h('div', { class: 'leg' }, h('span', null, h('i', { style: 'background:' + RAYADO_LIBRE }), 'Rayadas: nómina estimada'), h('span', null, 'Libre = nómina − vida adulta − lo pagado en plataformas ese mes')));
}
