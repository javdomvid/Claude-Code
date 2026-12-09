// Hojas de los avisos y consejos, del ahorro posible, de los cargos sueltos y de cómo pasar documentos.
import { h, icon, burbuja } from './dom.js';
import { estado, cambiar, mensajeError } from './store.js';
import { abrirHoja, cerrarHoja, toast, conBoton } from './sheet.js';
import { ideas, sueltos, ultimosMeses, pasos, avisosHome, SUFIJO } from './calc.js';
import { eur, eurRedondo, num, mesYAno, aISO, hoy } from './format.js';
import { fila } from './ui.js';
import { editarSuscripcion } from './editors.js';

/** Ficha de un aviso del carrusel: texto o pasos, su suscripción y «Hecho». */
export function verAviso(item) {
  const lista = pasos(item.texto);
  const s = item.sub;
  const cuerpo = [
    h('div', { class: 'bloque tono k-' + item.tipo },
      h('div', { class: 'aviso-h' }, burbuja(item.tipo, 34), h('b', { style: 'font-size:13px' }, item.kick)),
      lista.length > 1
        ? h('ol', { class: 'pasos' }, lista.map((p, i) => h('li', null, h('span', { class: 'n' }, String(i + 1)), h('span', null, p))))
        : h('span', null, item.texto || 'Sin más detalle.'),
      item.ahorro > 0 ? h('b', null, 'Ahorro estimado: ' + eur(item.ahorro) + ' al año') : null),
    s ? h('div', { class: 'filas' }, fila({
      titulo: s.nombre, meta: 'Abrir su ficha', valor: s.importe ? eur(s.importe) : '—', sub: s.importe ? SUFIJO[s.ciclo] || '' : '',
      onClick: () => editarSuscripcion(estado.datos.suscripciones.find((x) => x.id === s.id))
    })) : null,
    item.aviso?.enlace === 'sueltos' ? h('button', { type: 'button', class: 'btn sec', onClick: verSueltos }, 'Ver los cargos sueltos') : null
  ];
  const hecho = h('button', { type: 'button', class: 'btn', onClick: () => marcarHecho(item, hecho) }, icon('hecho', 18, 2.4), 'Hecho');
  abrirHoja({ titulo: item.titulo, sub: item.tarea ? 'Pendiente en ' + s.nombre : null, cuerpo, pie: [h('button', { type: 'button', class: 'btn sec', onClick: () => cerrarHoja() }, 'Cerrar'), hecho] });
}

/** Cierra un aviso. En lo urgente también baja la prioridad de la suscripción; se puede deshacer. */
async function marcarHecho(item, boton) {
  const pasosHechos = [];
  try {
    await conBoton(boton, 'Guardando…', async () => {
      if (item.aviso) {
        await cambiar('avisos', item.aviso.id, { estado: 'resuelto', resuelto: aISO(hoy()) });
        pasosHechos.push(['avisos', item.aviso.id, { estado: 'abierto', resuelto: null }]);
      }
      if (item.tipo === 'urgente' && item.sub) {
        const s = item.sub;
        await cambiar('suscripciones', s.id, { prioridad: 'baja', accion: null });
        pasosHechos.push(['suscripciones', s.id, { prioridad: s.prioridad, accion: s.accion ?? null }]);
      } else if (item.tarea && item.sub) {
        await cambiar('suscripciones', item.sub.id, { accion: null });
        pasosHechos.push(['suscripciones', item.sub.id, { accion: item.sub.accion }]);
      }
    });
    cerrarHoja();
    toast('Hecho. Lo quito de tus avisos.', { texto: 'Deshacer', fn: deshacer });
  } catch (e) {
    toast(mensajeError(e));
  }
  async function deshacer() {
    try {
      for (const [col, id, datos] of pasosHechos) await cambiar(col, id, datos);
    } catch (e) {
      toast(mensajeError(e));
    }
  }
}

/** Lo que podrías ahorrar: las ideas de ahorro abiertas. */
export function verAhorro() {
  const { lista, total } = ideas(estado.datos.avisos);
  const items = avisosHome(estado.datos.suscripciones, estado.datos.avisos, hoy());
  abrirHoja({
    titulo: 'Podrías ahorrar ' + eur(total) + ' al año',
    sub: lista.length ? 'Son estimaciones. Toca una idea para ver cómo.' : 'No hay ideas de ahorro abiertas.',
    cuerpo: h('div', { class: 'filas' }, lista.map((a) => fila({
      titulo: a.corto || a.titulo, meta: a.texto, valor: eurRedondo(Math.round(a.ahorroAnual)), sub: 'al año', vc: 'gain',
      onClick: () => { const it = items.find((x) => x.aviso?.id === a.id); if (it) verAviso(it); }
    })))
  });
}

/** Cargos del extracto sin suscripción: se marcan como revisados uno a uno o todos. */
export function verSueltos() {
  const meses = ultimosMeses(estado.datos.movimientos, 12);
  const { lista, total } = sueltos(estado.datos.movimientos, meses);
  const aviso = estado.datos.avisos.find((a) => a.enlace === 'sueltos' && a.estado === 'abierto');
  const filas = lista.map((m) => {
    const b = h('button', { type: 'button', class: 'btn sec peq', onClick: () => revisar([m], b) }, 'Revisado');
    return fila({ titulo: m.concepto, meta: mesYAno(m.mes) + ' · ' + (m.cuenta || 'extracto'), valor: eur(m.importe), extra: b });
  });
  const todos = h('button', { type: 'button', class: 'btn', onClick: () => revisar(lista, todos) }, 'Marcar todos como revisados');
  abrirHoja({
    titulo: lista.length ? 'Por revisar: ' + eur(total) : 'Nada por revisar',
    sub: lista.length ? lista.length + ' cargos de los últimos 12 meses que no encajan con ninguna suscripción.' : 'Todos los cargos sueltos están revisados.',
    cuerpo: [aviso ? h('p', { class: 'nota' }, aviso.texto) : null, h('div', { class: 'filas' }, filas)],
    pie: lista.length > 1 ? [h('button', { type: 'button', class: 'btn sec', onClick: () => cerrarHoja() }, 'Cerrar'), todos] : null
  });

  async function revisar(movs, boton) {
    try {
      await conBoton(boton, 'Guardando…', async () => {
        for (const m of movs) await cambiar('movimientos', m.id, { revisado: true });
        const quedan = sueltos(estado.datos.movimientos.filter((x) => !movs.some((m) => m.id === x.id)), meses).lista.length;
        if (!quedan && aviso) await cambiar('avisos', aviso.id, { estado: 'resuelto', resuelto: aISO(hoy()) });
      });
      const filaHecha = movs.length === 1 ? boton.closest('.fila') : null;
      const resto = filaHecha?.parentElement;
      const hoja = filaHecha?.closest('.hoja');
      filaHecha?.remove();
      hoja?.focus({ preventScroll: true });
      if (!filaHecha || !resto?.children.length) { cerrarHoja(); toast(movs.length > 1 || !filaHecha ? 'Marcados como revisados.' : 'Todo revisado.'); }
    } catch (e) {
      toast(mensajeError(e));
    }
  }
}

/** Cómo llegan facturas y extractos: se los pasas a Claude en el chat y él actualiza la app. */
export function pasarDocumento() {
  const n = estado.datos.movimientos.length;
  const ultimo = ultimosMeses(estado.datos.movimientos, 1)[0];
  abrirHoja({
    titulo: 'Pasar una factura o un extracto',
    sub: 'Lo lee Claude y lo apunta aquí por ti.',
    cuerpo: [
      h('ol', { class: 'pasos' },
        h('li', null, h('span', { class: 'n' }, '1'), h('span', null, 'En el chat del proyecto con Claude, adjunta el PDF, la captura o el CSV (extracto del banco, factura, nómina o movimiento del broker).')),
        h('li', null, h('span', { class: 'n' }, '2'), h('span', null, 'Dile qué es, por ejemplo: «extracto del banco de diciembre» o «nómina de diciembre».')),
        h('li', null, h('span', { class: 'n' }, '3'), h('span', null, 'Claude lo apunta en tu base de datos y la app se actualiza sola, sin recargar.'))),
      h('p', { class: 'nota' }, n ? 'Ahora mismo hay ' + num(n, 0) + ' cargos de extractos apuntados; el último mes es ' + mesYAno(ultimo) + '.' : 'Aún no hay extractos apuntados.'),
      h('p', { class: 'nota' }, 'Los cambios pequeños (un precio, una fecha, una nómina) también puedes hacerlos tú aquí, tocando cualquier fila.')
    ],
    pie: [h('button', { type: 'button', class: 'btn', onClick: () => cerrarHoja() }, 'Entendido')]
  });
}

