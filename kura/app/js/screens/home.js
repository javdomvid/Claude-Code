// Inicio: la barra del mes, el panel de lo libre, la tira de ahorro y por revisar, avisos deslizables y la cartera de tarjetas.
import { h, s, icon, forma, burbuja } from '../dom.js';
import { eur, eurRedondo, pct, signo, partes, hoy, larga, corta, relativo, mesNombre, masDias, fechaISO, aISO } from '../format.js';
import { resumen, libresPorMes, gastoPorMes, ultimosMeses, sueltos, ideas, avisosHome, proximos, activas, mensual, pasos, cartera, cuentaAtras, cuandoCobras, diaCobroTexto, CICLOS, SUFIJO } from '../calc.js';
import { barritas, alturas, divergente, pila, reparto, barraFila, ola } from '../charts.js';
import { fila, tarjeta, ver, firma } from '../ui.js';
import { LILAS, AZULES, MELOCOTON, textoSobre, pick } from '../colores.js';
import { verAviso, verAhorro, verSueltos } from '../avisos.js';
import { editarSuscripcion, editarNomina, verPosicion } from '../editors.js';

const suma = (xs) => xs.reduce((a, b) => a + b, 0);
const RAYADO_CLARO = 'repeating-linear-gradient(135deg,rgba(255,255,255,.6) 0 2.5px,rgba(255,255,255,.16) 2.5px 5px)';
const RAYADO_NOM = 'repeating-linear-gradient(135deg,var(--nom-bar) 0 2.5px,color-mix(in srgb,var(--nom-bar) 28%,transparent) 2.5px 5px)';

export function inicio(est, ui, ctx) {
  const d = est.datos;
  const hoyD = hoy();
  const r = resumen(d.suscripciones, d.nominas);
  const nombre = est.ajustes?.nombre;
  return [
    h('div', { class: 'saludo' }, h('h1', null, nombre ? 'Hola, ' + nombre : 'Hola'), h('span', null, larga(hoyD))),
    barraMes(est, hoyD),
    h('div', { class: 'cols' },
      h('div', { class: 'col' }, panel(est, r, ui, ctx), tira(d), carrusel(d, hoyD, ui)),
      h('div', { class: 'col' }, cartera_(est, r, hoyD, ui, ctx))),
    firma()
  ];
}

/* Barra del mes: a un lado, cuánto falta para la nómina; al otro, cuánto mes llevas hecho. */
function barraMes(est, hoyD) {
  const c = cuentaAtras(hoyD, est.ajustes?.diaCobro);
  const deEsteMes = (f) => f && f.getMonth() === hoyD.getMonth() && f.getFullYear() === hoyD.getFullYear();
  const en = (f) => 'left:' + ((f.getDate() - 0.5) / c.largo * 100).toFixed(2) + '%';
  const hecho = (c.hecho * 100).toFixed(2) + '%';
  const pasado = c.deEste.fecha < hoyD ? ' mb-pasado' : '';
  const cobroHoy = c.dias === 0 || c.diasAntes === 0;
  const fin = c.diasFin === 0 ? 'hoy' : c.diasFin === 1 ? '1 día' : c.diasFin + ' días';
  return h('section', { class: 'mesbar rise', 'aria-label': 'Tu mes' },
    h('div', { class: 'mesbar-h' },
      h('div', { class: 'mb-lado' },
        h('small', null, h('i', { class: 'mb-pt mb-pt-nom' }), 'Nómina · ' + diaCobroTexto(c, hoyD)),
        h('b', null, cuandoCobras(c))),
      h('div', { class: 'mb-lado mb-fin' },
        h('small', null, h('i', { class: 'mb-pt mb-pt-mes' }), 'Fin de mes · ' + fin),
        h('b', { class: 'num' }, pct(c.hecho * 100, 0), h('small', null, ' hecho')))),
    h('div', { class: 'mb-pista', role: 'img', 'aria-label': 'Día ' + hoyD.getDate() + ' de ' + c.largo + ': llevas el ' + pct(c.hecho * 100, 0) + ' de ' +
        mesNombre(aISO(hoyD).slice(0, 7)) + '. La nómina llega el ' + diaCobroTexto(c, hoyD) + ' (' + cuandoCobras(c).toLowerCase() + ').' },
      h('span', { class: 'mb-hecho', style: 'width:' + hecho }),
      deEsteMes(c.deEste.antes) ? h('i', { class: 'mb-dia mb-alt' + pasado, style: en(c.deEste.antes) }) : null,
      deEsteMes(c.deEste.fecha) ? h('i', { class: 'mb-dia' + pasado, style: en(c.deEste.fecha) }) : null,
      h('i', { class: 'mb-hoy' + (cobroHoy ? ' mb-cobro' : ''), style: 'left:' + hecho })));
}

/* Panel principal: lo libre al mes (o al año), con minibarras de cada mes y datos reales. */
function panel(est, r, ui, ctx) {
  const d = est.datos;
  const f = ui.anual ? 12 : 1;
  const [ent, dec] = partes(r.libre * f);
  const libres = libresPorMes(d.nominas, d.movimientos, r.vida, 12);
  const vals = libres.map((x) => x.libre);
  const minV = Math.min(...vals), maxV = Math.max(...vals);
  const iMin = vals.indexOf(minV);
  const hs = alturas(vals, { alto: 40, min: 4 });
  const meses12 = ultimosMeses(d.movimientos, 12);
  const g = gastoPorMes(d.movimientos);
  const pagado12 = suma(meses12.map((m) => g[m] || 0));
  const peso = r.peso(r.libre) * 100;
  const seg = (k, t) => h('button', { type: 'button', 'aria-pressed': String(!!ui.anual === (k === 'año')), 'data-fk': 'seg-' + k,
    onClick: () => { ui.anual = k === 'año'; ctx.repintar(); } }, t);
  const leyenda = [['Vida adulta', r.vida, '#FFFFFF'], ['Plataformas', r.plat, 'var(--peach)'], ['Libre', r.libre, 'var(--lime)']];
  return h('section', { class: 'hero rise', 'aria-label': 'Lo libre de tu nómina' },
    s('svg', { class: 'deco', width: 190, height: 190, viewBox: '0 0 48 48', 'aria-hidden': 'true' }, s('path', { d: forma(12, 21, 1.8), fill: '#fff' })),
    h('div', { class: 'hero-top' }, h('span', null, ui.anual ? 'Libre al año' : 'Libre cada mes'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Periodo' }, seg('mes', 'Mes'), seg('año', 'Año'))),
    h('div', { class: 'hero-mid' },
      h('div', { class: 'hero-num' },
        h('span', { class: 'big num' }, ent, h('small', null, dec)),
        r.libre >= 0 ? h('span', { class: 'pill' }, pct(peso, 0) + ' de tu nómina') : h('span', { class: 'pill mal' }, 'Gastas más de lo que entra')),
      libres.length > 1 ? h('div', { class: 'hero-bars', role: 'img', 'aria-label': 'Libre de cada mes: ' + libres.map((x) => mesNombre(x.mes) + ' ' + eurRedondo(x.libre)).join(', ') },
        barritas(libres.map((x, i) => ({ h: hs[i], c: i === iMin ? 'var(--peach)' : x.estimada ? RAYADO_CLARO : 'rgba(255,255,255,.5)' })), { alto: 40, hueco: 3, radio: 3 }),
        h('div', { class: 'letras' }, libres.map((x, i) => h('span', { class: i === iMin ? 'bajo' : null }, mesNombre(x.mes, 'letra'))))) : null),
    h('p', { class: 'cap' }, 'De una nómina media de ', h('b', { class: 'num' }, eur(r.media)),
      r.nEstimadas ? ' · ' + r.nEstimadas + ' de ' + r.nNominas + ' estimadas' : ''),
    ola(r.vida, r.plat, r.libre, 'Reparto de tu nómina: vida adulta ' + pct(r.peso(r.vida) * 100, 0) + ', plataformas ' + pct(r.peso(r.plat) * 100, 0) + ', libre ' + pct(peso, 0)),
    h('div', { class: 'leyenda' }, leyenda.map(([k, v, c]) => h('div', null,
      h('span', null, h('i', { style: 'background:' + c }), k, h('em', null, pct(r.peso(v) * 100, 0))),
      h('b', { class: 'num' }, eur(v * f))))),
    libres.length ? h('div', { class: 'kpis' },
      h('div', null, h('span', null, 'Libre real'), h('b', { class: 'num' }, eurRedondo(Math.round(suma(vals) / vals.length)), h('small', null, '/mes'))),
      h('div', null, h('span', null, 'Mes más justo'), h('b', { class: 'num' }, mesNombre(libres[iMin].mes, 'corta') + ' · ' + eurRedondo(Math.round(minV)))),
      h('div', null, h('span', null, 'Plataformas 12 m'), h('b', { class: 'num' }, eurRedondo(Math.round(pagado12))))) : null);
}

/* Tira fina: lo que podrías ahorrar y los cargos sueltos por revisar. */
function tira(d) {
  const id = ideas(d.avisos);
  const su = sueltos(d.movimientos, ultimosMeses(d.movimientos, 12));
  return h('div', { class: 'tira rise' },
    h('button', { type: 'button', class: 'ahorro' + (id.total ? '' : ' ok'), onClick: verAhorro },
      h('i', { class: 'ico' }, icon('bajada', 16, 2.4)),
      h('span', { class: 'tx' }, h('small', null, 'Podrías ahorrar'),
        id.total ? h('b', { class: 'num' }, eur(id.total), h('small', null, '/año')) : h('b', null, 'Nada pendiente'))),
    h('button', { type: 'button', class: 'revisar' + (su.total ? '' : ' ok'), onClick: verSueltos },
      h('i', { class: 'ico' }, icon('alerta', 16, 2.6)),
      h('span', { class: 'tx' }, h('small', null, 'Por revisar'),
        su.total ? h('b', { class: 'num' }, eurRedondo(Math.round(su.total)), h('small', null, ' · ' + su.lista.length + ' sueltos')) : h('b', null, 'Todo revisado'))));
}

/* Carrusel de avisos y consejos: tarjetas de color que se deslizan de lado. */
function carrusel(d, hoyD, ui) {
  const items = avisosHome(d.suscripciones, d.avisos, hoyD);
  if (!items.length) return null;
  const pista = h('div', { class: 'avisos', tabindex: '0', role: 'region', 'aria-label': 'Avisos y consejos', 'data-keep': 'avisos' },
    items.map((it, i) => {
      const lista = pasos(it.texto);
      const resumenTxt = lista.length > 1 ? lista.map((p, n) => (n + 1) + ') ' + p).join(' ') : it.texto;
      return h('button', { type: 'button', class: 'aviso k-' + it.tipo, 'aria-label': it.kick + '. ' + it.titulo + ' (' + (i + 1) + ' de ' + items.length + ')', onClick: () => verAviso(it) },
        h('span', { class: 'aviso-h' }, burbuja(it.tipo), h('span', null, h('span', { class: 'kick' }, it.kick), h('span', { class: 'tit' }, it.titulo))),
        resumenTxt ? h('span', { class: 'txt' }, resumenTxt) : null,
        h('span', { class: 'pie' },
          h('b', null, it.tipo === 'urgente' && it.ahorro ? 'Ahorras ' + eurRedondo(Math.round(it.ahorro)) + '/año' : it.sub ? it.sub.nombre : ''),
          h('span', null, lista.length > 1 ? 'Ver pasos' : 'Ver más', icon('derecha', 15, 2.6))));
    }));
  const puntos = h('div', { class: 'puntos', 'aria-hidden': 'true' }, items.map(() => h('i')));
  const atras = h('button', { type: 'button', 'aria-label': 'Aviso anterior', onClick: () => mover(-1) }, icon('izquierda', 18, 2.4));
  const alante = h('button', { type: 'button', 'aria-label': 'Aviso siguiente', onClick: () => mover(1) }, icon('derecha', 18, 2.4));
  const paso = () => (pista.firstElementChild?.getBoundingClientRect().width || 300) + 10;
  const indice = () => Math.round(pista.scrollLeft / paso());
  const suave = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  function mover(dir) {
    const i = Math.max(0, Math.min(items.length - 1, indice() + dir));
    pista.scrollTo({ left: i * paso(), behavior: suave });
  }
  function marcar() {
    const i = indice();
    ui.aviso = i;
    puntos.childNodes.forEach((p, n) => p.classList.toggle('on', n === i));
    atras.disabled = pista.scrollLeft < 4;
    alante.disabled = pista.scrollLeft + pista.clientWidth > pista.scrollWidth - 4;
  }
  let pendiente = false;
  pista.addEventListener('scroll', () => { if (!pendiente) { pendiente = true; requestAnimationFrame(() => { pendiente = false; marcar(); }); } }, { passive: true });
  pista.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); mover(e.key === 'ArrowRight' ? 1 : -1); }
  });
  requestAnimationFrame(marcar);
  return h('section', { class: 'rise', style: 'display:flex;flex-direction:column;gap:8px', 'aria-label': 'Avisos y consejos' },
    h('div', { class: 'sec-h' }, h('h2', null, 'Avisos y consejos', h('span', null, String(items.length))), h('div', { class: 'flechas' }, atras, alante)),
    pista, puntos);
}

/* Cartera: próximos 30 días y los cuatro apartados, cada uno se abre por su cuenta. */
function cartera_(est, r, hoyD, ui, ctx) {
  const d = est.datos;
  const abrir = (id) => () => {
    if (ui.abiertas.has(id)) ui.abiertas.delete(id); else { ui.abiertas.add(id); ui.recien = id; }
    ctx.recordar();
    ctx.repintar();
  };
  const comun = (id) => ({ id, abierta: ui.abiertas.has(id), recien: ui.recien === id, onToggle: abrir(id) });
  const cards = [
    tProximos(d, hoyD, comun('prox')),
    tPlataformas(d, r, comun('plat')),
    tVida(d, r, comun('vida')),
    tNominas(d, r, comun('nom')),
    tInversiones(est, comun('inv'))
  ];
  ui.recien = null;
  return h('section', { class: 'rise', style: 'display:flex;flex-direction:column;gap:10px', 'aria-label': 'Tus apartados' },
    h('div', { class: 'sec-h' }, h('h2', null, 'Tus apartados'), h('span', null, 'Toca una tarjeta')),
    h('div', { class: 'cartera' }, cards));
}

const TIPO = (s, urgente) => (urgente ? 'tp-urg' : s.grupo === 'vida' ? 'tp-vida' : 'tp-plat');

function tProximos(d, hoyD, o) {
  const DIAS = 30;
  const lista = proximos(d.suscripciones, hoyD, DIAS);
  const total = suma(lista.map((p) => Number(p.s.importe) || 0));
  const porGrupo = (g) => suma(lista.filter((p) => p.s.grupo === g).map((p) => Number(p.s.importe) || 0));
  const plat = porGrupo('plataformas'), vida = porGrupo('vida');
  const sinDia = activas(d.suscripciones).filter((s) => !s.proximo && Number(s.importe) > 0);
  return tarjeta({
    ...o, tono: 't-prox', icono: 'calendario', forma: [6, 19.5, 3.2], nombre: 'Próximos ' + DIAS + ' días',
    importe: eur(total),
    meta: lista.length ? [lista.length + (lista.length === 1 ? ' cobro' : ' cobros'), h('span', { class: 'ancho' }, ' · próximo ' + relativo(lista[0].dias).toLowerCase())] : 'Nada en ' + DIAS + ' días',
    miniClase: 'tipos',
    mini: [plat ? h('span', { class: 'tp-plat' }, h('span', { class: 'ancho' }, 'Plataformas '), h('b', { class: 'num' }, eur(plat))) : null,
      vida ? h('span', { class: 'tp-vida' }, h('span', { class: 'ancho' }, 'Vida adulta '), h('b', { class: 'num' }, eur(vida))) : null],
    cuerpo: () => {
      // Una barrita por día: alto según el importe y color según el tipo.
      const dias = Array.from({ length: DIAS + 1 }, () => ({ v: 0, g: null, u: false }));
      for (const p of lista) {
        const x = dias[p.dias];
        x.v += Number(p.s.importe) || 0;
        if (!x.g || p.s.importe > (x.max || 0)) { x.g = p.s.grupo; x.max = p.s.importe; }
        x.u ||= p.urgente;
      }
      const tope = Math.sqrt(Math.max(...dias.map((x) => x.v), 1));
      const marcas = [[0, 'hoy'], ...lista.filter((p) => p.urgente).slice(0, 1).map((p) => [p.dias, corta(p.fecha)]), [DIAS, corta(masDias(hoyD, DIAS))]];
      return [
        h('div', { class: 'bc', role: 'img', 'aria-label': 'Cobros de los próximos ' + DIAS + ' días por día' },
          dias.map((x) => h('span', { class: x.u ? 'u' : null, style: x.v ? `height:${Math.max(6, Math.round(Math.sqrt(x.v) / tope * 40))}px;background:var(--bar-${x.u ? 'urg' : x.g === 'vida' ? 'vida' : 'plat'})` : 'height:3px' }))),
        h('div', { class: 'bc-m', 'aria-hidden': 'true' }, marcas.map(([n, t]) => h('span', { style: `left:${(n / DIAS * 100).toFixed(2)}%` }, t))),
        h('div', { class: 'filas' }, lista.map((p) => fila({
          izq: h('span', { class: 'dia' }, h('b', null, String(p.fecha.getDate())), h('small', null, corta(p.fecha).split(' ')[1])),
          titulo: p.s.nombre, tc: TIPO(p.s, p.urgente),
          meta: [relativo(p.dias), p.s.grupo === 'vida' ? 'vida adulta' : 'plataforma', p.s.temporal ? 'a plazos' : null].filter(Boolean).join(' · '),
          em: p.urgente ? sinPendiente(p.s.alerta) || 'Urgente' : null,
          valor: eur(p.s.importe), vc: TIPO(p.s, p.urgente),
          onClick: () => editarSuscripcion(p.s)
        }))),
        sinDia.length ? h('p', { class: 'sin' }, h('b', null, 'Sin día de cobro: '),
          sinDia.map((s) => s.nombre + ' ' + eur(s.importe) + (SUFIJO[s.ciclo] || '')).join(' · '), '. No suman en el total.') : null
      ];
    }
  });
}

function tPlataformas(d, r, o) {
  const act = activas(d.suscripciones, 'plataformas').map((s) => ({ s, m: mensual(s) })).sort((a, b) => b.m - a.m);
  const meses = ultimosMeses(d.movimientos, 12);
  const g = gastoPorMes(d.movimientos);
  const vals = meses.map((m) => g[m] || 0);
  const hs = alturas(vals, { alto: 36, min: 3 });
  const top = act.slice(0, 4), resto = act.slice(4);
  return tarjeta({
    ...o, tono: 't-plat', icono: 'plataformas', forma: [9, 20, 2.6], nombre: 'Plataformas',
    importe: eur(r.plat), sufijo: '/mes',
    meta: [act.length + ' activas', h('span', { class: 'ancho' }, ' · ' + eurRedondo(Math.round(suma(vals))) + ' en 12 m')],
    mini: barritas(vals.map((v, i) => ({ h: hs[i], c: i === vals.length - 1 ? 'var(--c-hi)' : 'var(--c-bar)' })), { alto: 36, hueco: 3 }),
    cuerpo: () => [
      h('span', { class: 'sub' }, 'Lo que pesa cada una al mes'),
      reparto([...top.map((x, i) => ({ k: x.s.nombre.split(/[ ·(]/)[0], v: x.m, c: pick(LILAS, i), tc: textoSobre(i, '#2A1F7A') })),
        ...(resto.length ? [{ k: resto.length + ' más', v: suma(resto.map((x) => x.m)), c: pick(LILAS, 4), tc: textoSobre(4, '#2A1F7A') }] : [])]),
      h('div', { class: 'filas' }, act.slice(0, 5).map((x, i) => fila({
        dot: pick(LILAS, i), titulo: x.s.nombre, meta: detalleCobro(x.s), em: x.s.prioridad === 'alta' ? sinPendiente(x.s.alerta) : null,
        valor: eur(x.m), sub: x.s.ciclo !== 'mes' ? eur(x.s.importe) + (SUFIJO[x.s.ciclo] || '') : null, onClick: () => editarSuscripcion(x.s)
      }))),
      ver('Ver las ' + act.length, 'plataformas')
    ]
  });
}

/** Quita el «Pendiente: » del principio de una alerta (la fila ya lo dice en rojo). */
export const sinPendiente = (t) => (t ? t.replace(/^pendiente:\s*/i, '') : t);

/** «Cada día 6 · Google Play» */
export function detalleCobro(s) {
  const f = fechaISO(s.proximo);
  const cuando = s.ciclo === 'mes' && f ? 'Cada día ' + f.getDate() : CICLOS[s.ciclo] + (f ? ' · ' + corta(f) : '');
  return [cuando, s.canal].filter(Boolean).join(' · ');
}

function tVida(d, r, o) {
  const act = activas(d.suscripciones, 'vida').map((s) => ({ s, m: mensual(s) })).sort((a, b) => b.m - a.m);
  const mayor = act[0];
  return tarjeta({
    ...o, tono: 't-vida', icono: 'vida', forma: [4, 19, 4.2], nombre: 'Vida adulta',
    importe: eur(r.vida), sufijo: '/mes', meta: pct(r.peso(r.vida) * 100, 0) + ' de tu nómina',
    mini: act.length ? pila(act.map((x, i) => ({ v: x.m, c: pick(MELOCOTON, i) })), mayor ? mayor.s.nombre.split(/[ ,+(]/)[0] + ': ' + pct(mayor.m / (r.vida || 1) * 100, 0) : '') : null,
    cuerpo: () => [
      h('span', { class: 'sub' }, act.length + (act.length === 1 ? ' gasto fijo' : ' gastos fijos') + ' cada mes'),
      h('div', { class: 'filas' }, act.map((x, i) => fila({
        dot: pick(MELOCOTON, i), titulo: x.s.nombre, meta: [x.s.temporal ? 'A plazos' : null, detalleCobro(x.s) || 'Sin día de cobro'].filter(Boolean).join(' · '),
        valor: eur(x.m), onClick: () => editarSuscripcion(x.s)
      }))),
      ver('Ver vida adulta', 'vida')
    ]
  });
}

function tNominas(d, r, o) {
  const ns = d.nominas.filter((n) => Number(n.neto) > 0).sort((a, b) => a.mes.localeCompare(b.mes)).slice(-12);
  const vals = ns.map((n) => n.neto);
  const minV = Math.min(...vals);
  const hs = alturas(vals, { alto: 36, min: 4 });
  const est = ns.filter((n) => n.estado !== 'real');
  return tarjeta({
    ...o, tono: 't-nom', icono: 'nominas', forma: [8, 20, 3], nombre: 'Nómina media',
    importe: eur(r.media), meta: [ns.length + ' meses', est.length ? h('span', { class: 'ancho' }, ' · ' + est.length + ' estimadas') : null],
    mini: barritas(ns.map((n, i) => ({ h: hs[i], c: n.estado !== 'real' ? RAYADO_NOM : 'var(--c-bar)' })), { alto: 36, hueco: 4 }),
    cuerpo: () => [
      h('span', { class: 'sub' }, ns.length ? 'De ' + mesNombre(ns[0].mes) + ' a ' + mesNombre(ns[ns.length - 1].mes) : 'Sin nóminas'),
      h('div', { class: 'rejilla' }, ns.map((n) => h('button', { type: 'button', class: 'mes' + (n.estado !== 'real' ? ' est' : ''), onClick: () => editarNomina(n) },
        h('span', null, h('span', null, mesNombre(n.mes, 'corta')), h('span', null, n.estado !== 'real' ? 'est.' : n.nota ? n.nota.split(' ').slice(0, 2).join(' ') : '')),
        h('b', { class: 'num' }, eur(n.neto))))),
      est.length ? h('p', { class: 'nota', style: 'color:inherit;opacity:.8' }, est.map((n) => mesNombre(n.mes, 'corta')).join(', ').replace(/, ([^,]*)$/, ' y $1') + (est.length === 1 ? ' es estimada' : ' son estimadas') + (est[0].nota ? ': ' + est[0].nota.toLowerCase() + '.' : '.')) : null,
      ver('Ver nóminas', 'nominas')
    ]
  });
}

function tInversiones(est, o) {
  const c = cartera(est.datos.posiciones, est.quotes, est.fx);
  return tarjeta({
    ...o, tono: 't-inv', icono: 'inversiones', forma: [12, 21, 1.8], nombre: 'Inversiones',
    importe: eur(c.valor), meta: signo(c.gan) + ' € · ' + pct(c.pct, 1, true), metaClase: c.gan >= 0 ? 'gain' : 'loss',
    mini: divergente(c.filas.map((f) => f.pct), { alto: 36, hueco: 4 }),
    cuerpo: () => [
      h('span', { class: 'sub' }, 'Peso de cada una · invertiste ' + eur(c.invertido) + (c.enVivo ? ' · precios en vivo' : ' · últimos precios guardados')),
      reparto(c.filas.map((f, i) => ({ k: (f.ticker || f.nombre) + (f.valor / c.valor > 0.2 ? ' ' + pct(f.valor / c.valor * 100, 0) : ''), v: f.valor, c: pick(AZULES, i), tc: textoSobre(i, '#12336B') }))),
      h('div', { class: 'filas' }, c.filas.map((f) => fila({
        titulo: f.nombre, meta: [f.ticker, f.tipo].filter(Boolean).join(' · ') + ' · ' + signo(f.gan) + ' €',
        extra: barraFila(f.pct), valor: eur(f.valor), sub: pct(f.pct, 1, true), sc: f.pct >= 0 ? 'gain' : 'loss', onClick: () => verPosicion(f)
      }))),
      ver('Ver inversiones', 'inversiones')
    ]
  });
}
