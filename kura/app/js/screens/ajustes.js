// Ajustes: tu nombre, modo día/noche, app de escritorio, copia de seguridad, cómo se actualiza y lo que hay guardado.
import { h, icon } from '../dom.js';
import { num, aISO, hoy, fechaISO, corta } from '../format.js';
import { guardarAjustes, copia, mensajeError } from '../store.js';
import { toast, conBoton, opciones } from '../sheet.js';
import { titulo, firma, fila } from '../ui.js';
import { pasarDocumento } from '../avisos.js';
import { hayMercado, refrescar, puedeRefrescar } from '../market.js';
import { preferencia, elegir } from '../tema.js';
import { estadoEscritorio, instalar, abrirApp, puedeAbrir } from '../escritorio.js';

export function ajustes(est, ui, ctx) {
  const d = est.datos;
  const nombre = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', id: 'aj-nombre', 'aria-describedby': 'aj-nombre-a' });
  nombre.value = est.ajustes?.nombre || '';
  const guardar = h('button', { type: 'button', class: 'btn', onClick: async () => {
    try {
      await conBoton(guardar, 'Guardando…', () => guardarAjustes({ nombre: nombre.value.trim() || null }));
      toast('Guardado.');
    } catch (e) {
      toast(mensajeError(e));
    }
  } }, 'Guardar');
  const archivo = 'kura-copia-' + aISO(hoy()) + '.json';
  const migrado = est.meta?.migradoDe;
  const cuentas = [
    ['Suscripciones y gastos', d.suscripciones.length], ['Avisos', d.avisos.length], ['Nóminas', d.nominas.length],
    ['Inversiones', d.posiciones.length], ['Cargos de extractos', d.movimientos.length]
  ];
  return [
    titulo('Ajustes'),
    h('div', { class: 'cols' },
      h('div', { class: 'col' },
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Tu nombre')),
          h('div', { class: 'campo' }, h('label', { class: 'et', for: 'aj-nombre' }, 'Cómo te saluda la app'), nombre, h('span', { class: 'ayuda', id: 'aj-nombre-a' }, 'Sale en «Hola, …» de la Home.')),
          h('div', { class: 'hoja-pie', style: 'margin-top:0' }, guardar)),
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Aspecto')),
          opciones('Modo', { auto: 'Automático', claro: 'Día', oscuro: 'Noche' }, preferencia(), elegir),
          h('p', { class: 'nota' }, 'Automático sigue el modo de Claude. Día y Noche se quedan fijos en este dispositivo; también los cambias con el botón de la luna o el sol de arriba.')),
        escritorio(ui, ctx),
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Copia de seguridad')),
          h('p', { class: 'nota' }, 'Un archivo con todo lo que guarda la app (suscripciones, avisos, nóminas, inversiones y cargos). Sirve para tenerlo a mano o para volver a cargarlo si algún día hiciera falta.'),
          h('div', { class: 'acciones' },
            h('button', { type: 'button', class: 'btn', onClick: (e) => descargar(e.currentTarget, archivo) }, icon('descargar', 18, 2.2), 'Descargar'),
            h('button', { type: 'button', class: 'btn sec', onClick: copiar }, icon('copiar', 18, 2.2), 'Copiar'))),
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Cómo se actualiza')),
          h('p', { class: 'nota' }, 'Pásale a Claude tus facturas, extractos y nóminas en el chat del proyecto: él los lee y los apunta aquí, y la app cambia sola. Los cambios pequeños puedes hacerlos tú tocando cualquier fila.'),
          h('button', { type: 'button', class: 'btn sec', style: 'align-self:flex-start', onClick: pasarDocumento }, icon('extracto', 18, 2.2), 'Pasar una factura o un extracto'))),
      h('div', { class: 'col' },
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Precios en vivo')),
          h('p', { class: 'nota' }, hayMercado()
            ? (est.mercado.texto || (est.mercado.fase === 'vivo' ? 'Funcionando con Alpha Vantage.' : 'Conectado con Alpha Vantage.')) + ' Plan gratis: 25 consultas al día; cada precio se guarda 12 horas.'
            : 'Esta vista no tiene el conector de Alpha Vantage: se usan los últimos precios guardados.'),
          hayMercado() ? h('button', { type: 'button', class: 'btn sec', style: 'align-self:flex-start', disabled: !puedeRefrescar() || null, onClick: async () => { await refrescar(); ctx.repintar(); } }, icon('recargar', 18, 2.2), 'Pedir precios nuevos') : null),
        h('section', { class: 'card rise' },
          h('div', { class: 'card-h' }, h('h2', null, 'Lo que hay guardado')),
          h('div', { class: 'filas' }, cuentas.map(([k, v]) => fila({ titulo: k, valor: num(v, 0) }))),
          migrado ? h('p', { class: 'nota' }, 'Datos pasados desde «Mis finanzas»' + (fechaISO(migrado.fecha) ? ' el ' + corta(fechaISO(migrado.fecha)) + ' de ' + migrado.fecha.slice(0, 4) : '') + '. Versión de los datos: ' + (est.meta?.esquema ?? 1) + '.') : null))),
    firma()
  ];
}

/** Instalar KURA. como app de Windows o Mac. El estado llega aparte; mientras, sale cómo hacerlo a mano. */
function escritorio(ui, ctx) {
  if (ui.escritorio === undefined) {
    ui.escritorio = null;
    estadoEscritorio().then((e) => { ui.escritorio = e; ctx.repintar(); });
  }
  const e = ui.escritorio;
  const fallo = 'No se ha podido. Prueba con «Instalar como app» en el menú del artifact, en la app de Claude.';
  const textos = {
    app: 'Ya estás en la app de escritorio de KURA., con su ventana y su icono.',
    available: 'Instálala en este ordenador: tendrá su propia ventana y su icono, como cualquier app, y abre directa en KURA.',
    installed: 'Ya la tienes instalada en este ordenador.'
  };
  let boton = null;
  if (e === 'available') {
    boton = h('button', { type: 'button', class: 'btn', onClick: (ev) => {
      const b = ev.currentTarget;
      const pedido = instalar(); // en el mismo clic: sin él, Claude no deja instalar
      b.disabled = true;
      pedido.then((r) => {
        if (r === 'installed') { ui.escritorio = 'installed'; toast('Instalando KURA. como app. Si algo falla, Claude te avisa.'); }
        else if (r !== 'cancelled') toast(fallo);
      }, () => toast(fallo)).finally(() => { b.disabled = false; ctx.repintar(); });
    } }, icon('descargar', 18, 2.2), 'Instalar como app');
  } else if (e === 'installed' && puedeAbrir()) {
    boton = h('button', { type: 'button', class: 'btn sec', onClick: () => {
      abrirApp().then((r) => { if (r === 'failed' || r === 'unavailable') toast('No se ha podido abrir la app.'); }, () => toast('No se ha podido abrir la app.'));
    } }, icon('derecha', 18, 2.4), 'Abrir la app');
  }
  return h('section', { class: 'card rise', 'data-escritorio': e || 'comprobando' },
    h('div', { class: 'card-h' }, h('h2', null, 'App de escritorio')),
    h('p', { class: 'nota' }, textos[e] || 'Se instala desde la app de Claude para Windows o Mac: abre KURA. allí y pulsa «Instalar como app» aquí o en el menú del artifact. Tendrá su propia ventana y su icono.'),
    boton ? h('div', { class: 'acciones' }, boton) : null);
}

async function descargar(boton, archivo) {
  let dl = null;
  try {
    dl = window.claude?.use ? await window.claude.use('downloads') : null;
  } catch {
    dl = null;
  }
  if (!dl) return toast('Aquí no se pueden descargar archivos. Usa «Copiar».');
  try {
    await conBoton(boton, 'Preparando…', () => dl.save({ filename: archivo, data: JSON.stringify(copia(), null, 2) }));
    toast('Copia guardada.');
  } catch (e) {
    if (e?.code === 'declined') return;
    toast(e?.code === 'rate_limited' ? 'Espera un momento y vuelve a intentarlo.' : e?.code === 'host_unavailable' ? 'Esta app no puede guardar archivos: ábrela en el navegador o usa «Copiar».' : 'No se ha podido descargar. Usa «Copiar».');
  }
}

async function copiar() {
  try {
    await navigator.clipboard.writeText(JSON.stringify(copia(), null, 2));
    toast('Copiado: pégalo donde quieras guardarlo.');
  } catch {
    toast('El navegador no ha dejado copiar.');
  }
}

