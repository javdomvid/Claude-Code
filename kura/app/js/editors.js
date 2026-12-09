// Edición dentro de la app: suscripciones y gastos de vida adulta, nóminas y posiciones.
import { h } from './dom.js';
import { estado, crear, cambiar, borrar, restaurar, mensajeError } from './store.js';
import { abrirHoja, cerrarHoja, toast, campo, entrada, area, selector, opciones, casilla, botonBorrar, conBoton } from './sheet.js';
import { CICLOS, GRUPOS, ESTADOS, mensual } from './calc.js';
import { num, eur, pct, signo, leerNumero, slug, mesYAno, aISO, hoy, fechaISO, corta, mayus } from './format.js';

/** Solo los campos que cambian, para no pisar lo que haya escrito otro (p. ej. Claude). */
function diferencias(antes, despues) {
  const c = {};
  for (const [k, v] of Object.entries(despues)) {
    if (JSON.stringify(antes[k] ?? null) !== JSON.stringify(v ?? null)) c[k] = v ?? null;
  }
  return c;
}

/** Id libre en una colección a partir de un texto. */
function idLibre(col, base) {
  const usados = new Set(estado.datos[col].map((d) => d.id));
  let id = slug(base), i = 2;
  while (usados.has(id)) id = slug(base) + '-' + i++;
  return id;
}

const sinId = ({ id, ...resto }) => resto;
const texto = (el) => el.value.trim() || null;
const decimal = (v) => (v == null || v === '' ? '' : num(v, 2));

/** Guarda (crea o cambia) con el botón bloqueado; cierra la hoja si sale bien. */
async function guardar(boton, col, id, nuevo, datos, previo, aviso) {
  try {
    await conBoton(boton, 'Guardando…', async () => {
      if (nuevo) await crear(col, id, datos);
      else {
        const c = diferencias(previo, datos);
        if (Object.keys(c).length) await cambiar(col, id, c);
      }
    });
    cerrarHoja();
    toast(aviso);
  } catch (e) {
    toast(mensajeError(e));
  }
}

function borrarCon(col, previo, nombre) {
  return botonBorrar('Borrar', async () => {
    try {
      await borrar(col, previo.id);
      cerrarHoja();
      toast(nombre + ' borrado.', { texto: 'Deshacer', fn: () => restaurar(col, previo.id, sinId(previo)).catch((e) => toast(mensajeError(e))) });
    } catch (e) {
      toast(mensajeError(e));
    }
  });
}

const cancelar = () => h('button', { type: 'button', class: 'btn sec', onClick: () => cerrarHoja() }, 'Cancelar');

/** Plataformas y gastos de vida adulta comparten ficha (colección «suscripciones»). */
export function editarSuscripcion(sub, grupoInicial = 'plataformas') {
  const nuevo = !sub;
  const v = sub || { grupo: grupoInicial, ciclo: 'mes', estado: 'activa', prioridad: 'baja' };
  const categorias = [...new Set(estado.datos.suscripciones.map((s) => s.categoria).filter(Boolean))].sort();
  const lista = 'kura-categorias';

  const fNombre = campo('Nombre', entrada('text', v.nombre, { autocomplete: 'off', maxlength: 80 }));
  const fGrupo = opciones('Tipo', GRUPOS, v.grupo || 'plataformas');
  const fImporte = campo('Importe', entrada('text', decimal(v.importe), { inputmode: 'decimal', placeholder: '0,00', autocomplete: 'off' }), 'En euros');
  const fCiclo = campo('Se cobra', selector(CICLOS, v.ciclo || 'mes'));
  const fProximo = campo('Próximo cobro', entrada('date', v.proximo || ''), 'Vacío si no tiene día fijo');
  const fEstado = opciones('Estado', ESTADOS, v.estado || 'activa');
  const fCategoria = campo('Categoría', entrada('text', v.categoria || '', { list: lista, autocomplete: 'off', maxlength: 60 }));
  const fCanal = campo('Dónde se paga', entrada('text', v.canal || '', { autocomplete: 'off', maxlength: 80 }), 'Por ejemplo: Google Play, la web, el banco');
  const fTarjeta = campo('Tarjeta o cuenta', entrada('text', v.tarjeta || '', { autocomplete: 'off', maxlength: 60 }));
  const fAccion = campo('Algo por hacer', entrada('text', v.accion || '', { autocomplete: 'off', maxlength: 200 }), 'Sale en los avisos de la Home');
  const fNota = campo('Nota', area(v.nota || '', { maxlength: 1000 }));
  const fUrg = casilla('Urgente: ponerla la primera en los avisos', v.prioridad === 'alta');

  const boton = h('button', { type: 'button', class: 'btn', onClick: enviar }, nuevo ? 'Añadir' : 'Guardar');
  const nombreVisible = () => (fGrupo.grupo.valor === 'vida' ? 'gasto de vida adulta' : 'plataforma');

  abrirHoja({
    titulo: nuevo ? 'Nueva ' + (grupoInicial === 'vida' ? 'cosa de vida adulta' : 'plataforma') : v.nombre,
    sub: nuevo ? 'Lo que pongas aquí cuenta en tus totales al momento.' : (GRUPOS[v.grupo] || '') + (v.importe ? ' · ' + eur(mensual(v)) + ' al mes' : ''),
    cuerpo: [
      fNombre, fGrupo, h('div', { class: 'dos' }, fImporte, fCiclo), fProximo, fEstado, fCategoria,
      h('datalist', { id: lista }, categorias.map((c) => h('option', { value: c }))),
      fCanal, fTarjeta, fAccion, fNota, fUrg
    ],
    pie: [nuevo ? null : borrarCon('suscripciones', sub, 'Gasto'), cancelar(), boton]
  });

  function enviar() {
    const nombre = fNombre.querySelector('input').value.trim();
    const tImporte = fImporte.querySelector('input').value;
    const importe = tImporte.trim() ? leerNumero(tImporte) : null;
    const est = fEstado.grupo.valor;
    let mal = null;
    fNombre.error(nombre ? '' : 'Ponle un nombre.');
    if (!nombre) mal = mal || fNombre;
    const malImporte = (tImporte.trim() && !(importe >= 0)) || (est === 'activa' && !(importe > 0));
    fImporte.error(malImporte ? 'Escribe un importe, por ejemplo 11,99.' : '');
    if (malImporte) mal = mal || fImporte;
    if (mal) return mal.querySelector('input').focus();
    const datos = {
      nombre, grupo: fGrupo.grupo.valor, importe, ciclo: fCiclo.querySelector('select').value,
      proximo: fProximo.querySelector('input').value || null, estado: est,
      categoria: texto(fCategoria.querySelector('input')), canal: texto(fCanal.querySelector('input')),
      tarjeta: texto(fTarjeta.querySelector('input')), accion: texto(fAccion.querySelector('input')),
      nota: texto(fNota.querySelector('textarea')), prioridad: fUrg.input.checked ? 'alta' : 'baja'
    };
    if (nuevo) Object.assign(datos, { renueva: true, temporal: false, alerta: null, etiquetaCobro: 'Cobro' });
    const id = nuevo ? idLibre('suscripciones', nombre) : sub.id;
    guardar(boton, 'suscripciones', id, nuevo, datos, v, nuevo ? mayus(nombreVisible()) + ' añadida.' : 'Guardado.');
  }
}

/** Nómina de un mes (el id es el mes: «2026-07»). */
export function editarNomina(nom) {
  const nuevo = !nom;
  const ajustes = estado.ajustes || {};
  const d = hoy();
  // Una nómina nueva parte del banco de la última que hay apuntada.
  const ultima = [...estado.datos.nominas].sort((a, b) => String(b.mes).localeCompare(String(a.mes)))[0];
  const v = nom || { mes: aISO(d).slice(0, 7), neto: ajustes.nominaPorDefecto ?? null, estado: 'real', banco: ultima?.banco || '' };
  const fMes = campo('Mes', entrada('month', v.mes, { max: aISO(d).slice(0, 7) }));
  const fNeto = campo('Neto que te llegó', entrada('text', decimal(v.neto), { inputmode: 'decimal', placeholder: '0,00', autocomplete: 'off' }), 'En euros, ya con impuestos descontados');
  const fEstado = opciones('Cifra', { real: 'Real', estimada: 'Estimada' }, v.estado === 'estimada' ? 'estimada' : 'real');
  const fBanco = campo('Banco', entrada('text', v.banco || '', { autocomplete: 'off', maxlength: 40 }));
  const fNota = campo('Nota', entrada('text', v.nota || '', { autocomplete: 'off', maxlength: 200 }), 'Por ejemplo: 23 días cobrados');
  const boton = h('button', { type: 'button', class: 'btn', onClick: enviar }, nuevo ? 'Añadir' : 'Guardar');

  abrirHoja({
    titulo: nuevo ? 'Nueva nómina' : 'Nómina de ' + mesYAno(v.mes),
    sub: nuevo ? 'Si aún no sabes la cifra exacta, márcala como estimada.' : (v.estado === 'estimada' ? 'Estimada: cámbiala por la real cuando la tengas.' : 'Cifra real.'),
    cuerpo: [nuevo ? fMes : null, fNeto, fEstado, fBanco, fNota],
    pie: [nuevo ? null : borrarCon('nominas', nom, 'Nómina'), cancelar(), boton]
  });

  function enviar() {
    const mes = nuevo ? fMes.querySelector('input').value : v.mes;
    const neto = leerNumero(fNeto.querySelector('input').value);
    let mal = null;
    const repetida = nuevo && estado.datos.nominas.some((n) => n.id === mes);
    if (nuevo) fMes.error(!mes ? 'Elige el mes.' : repetida ? 'Ya hay una nómina de ese mes: ábrela para cambiarla.' : '');
    if (nuevo && (!mes || repetida)) mal = fMes;
    fNeto.error(neto > 0 ? '' : 'Escribe la cifra, por ejemplo 1.977,50.');
    if (!(neto > 0)) mal = mal || fNeto;
    if (mal) return mal.querySelector('input').focus();
    const datos = { mes, neto, estado: fEstado.grupo.valor, banco: texto(fBanco.querySelector('input')), nota: texto(fNota.querySelector('input')) };
    guardar(boton, 'nominas', mes, nuevo, datos, v, nuevo ? 'Nómina añadida.' : 'Guardado.');
  }
}

const TIPOS = { ETF: 'ETF', 'Acción': 'Acción', Fondo: 'Fondo', Cripto: 'Cripto', Otro: 'Otro' };

export function editarPosicion(pos) {
  const nuevo = !pos;
  // Una posición nueva parte del bróker de las que ya hay.
  const v = pos || { tipo: 'ETF', broker: estado.datos.posiciones.find((p) => p.broker)?.broker || '', moneda: 'EUR' };
  const fNombre = campo('Nombre', entrada('text', v.nombre, { autocomplete: 'off', maxlength: 80 }));
  const fTicker = campo('Ticker', entrada('text', v.ticker || '', { autocomplete: 'off', maxlength: 16, autocapitalize: 'characters' }));
  const fTipo = campo('Tipo', selector(TIPOS, TIPOS[v.tipo] ? v.tipo : 'Otro'));
  const fBroker = campo('Dónde la tienes', entrada('text', v.broker || '', { autocomplete: 'off', maxlength: 40 }));
  const fSimbolo = campo('Símbolo para el precio', entrada('text', v.simbolo || '', { autocomplete: 'off', maxlength: 24, autocapitalize: 'characters' }), 'Como en Alpha Vantage: VWCE.DEX, AAPL…');
  const fMoneda = opciones('Cotiza en', { EUR: 'Euros', USD: 'Dólares' }, v.moneda === 'USD' ? 'USD' : 'EUR');
  const fUnidades = campo('Unidades', entrada('text', v.unidades != null ? String(v.unidades).replace('.', ',') : '', { inputmode: 'decimal', autocomplete: 'off' }));
  const fInvertido = campo('Invertido', entrada('text', decimal(v.invertido), { inputmode: 'decimal', autocomplete: 'off' }), 'En euros');
  const fValor = campo('Último valor guardado', entrada('text', decimal(v.valor), { inputmode: 'decimal', autocomplete: 'off' }), 'Se usa cuando no hay precio en vivo');
  const boton = h('button', { type: 'button', class: 'btn', onClick: enviar }, nuevo ? 'Añadir' : 'Guardar');

  abrirHoja({
    titulo: nuevo ? 'Nueva inversión' : v.nombre,
    sub: nuevo ? 'Con el símbolo, la app busca su precio en vivo.' : [v.ticker, v.tipo, v.broker].filter(Boolean).join(' · '),
    cuerpo: [fNombre, h('div', { class: 'dos' }, fTicker, fTipo), fBroker, fSimbolo, fMoneda, h('div', { class: 'dos' }, fUnidades, fInvertido), fValor],
    pie: [nuevo ? null : borrarCon('posiciones', pos, 'Inversión'), cancelar(), boton]
  });

  function enviar() {
    const nombre = fNombre.querySelector('input').value.trim();
    const leer = (f) => { const t = f.querySelector('input').value; return t.trim() ? leerNumero(t) : null; };
    const unidades = leer(fUnidades), invertido = leer(fInvertido), valor = leer(fValor);
    let mal = null;
    const comprobar = (f, ok, msg) => { f.error(ok ? '' : msg); if (!ok) mal = mal || f; };
    comprobar(fNombre, !!nombre, 'Ponle un nombre.');
    comprobar(fUnidades, unidades == null || unidades >= 0, 'Escribe un número, por ejemplo 7,7.');
    comprobar(fInvertido, invertido != null && invertido >= 0, 'Escribe lo que invertiste, por ejemplo 500.');
    comprobar(fValor, valor == null || valor >= 0, 'Escribe un número.');
    if (mal) return mal.querySelector('input').focus();
    const datos = {
      nombre, ticker: texto(fTicker.querySelector('input'))?.toUpperCase() ?? null, tipo: fTipo.querySelector('select').value,
      broker: texto(fBroker.querySelector('input')), simbolo: texto(fSimbolo.querySelector('input'))?.toUpperCase() ?? null,
      moneda: fMoneda.grupo.valor, unidades, invertido, valor: valor ?? invertido
    };
    if (nuevo || valor !== v.valor) datos.actualizado = aISO(hoy());
    const id = nuevo ? idLibre('posiciones', datos.ticker || nombre) : pos.id;
    guardar(boton, 'posiciones', id, nuevo, datos, v, nuevo ? 'Inversión añadida.' : 'Guardado.');
  }
}

/** Ficha de una inversión con su precio en vivo. f: fila calculada por cartera(). */
export function verPosicion(f) {
  const q = f.q;
  const datos = [
    ['Valor', eur(f.valor) + (f.vivo ? '' : ' (guardado)')],
    ['Invertido', eur(f.invertido)],
    ['Ganancia', signo(f.gan) + ' € · ' + pct(f.pct, 1, true), f.gan >= 0 ? 'gain' : 'loss'],
    ['Unidades', f.unidades != null ? num(f.unidades, String(f.unidades).split('.')[1]?.length || 0) : '—'],
    q ? ['Precio', num(q.precio, 2) + ' ' + (f.moneda === 'USD' ? '$' : '€') + (q.dia ? ' · ' + corta(fechaISO(q.dia) || hoy()) : '') + ' · ' + pct(q.cambio, 2, true) + ' en el día'] : null,
    f.vivo ? ['Último valor guardado', eur(f.guardado) + (fechaISO(f.actualizado) ? ' · ' + corta(fechaISO(f.actualizado)) : '')] : null
  ].filter(Boolean);
  abrirHoja({
    titulo: f.nombre,
    sub: [f.ticker, f.tipo, f.broker].filter(Boolean).join(' · '),
    cuerpo: h('div', { class: 'bloque' }, datos.map(([k, val, c]) => h('div', { class: 'fila', style: 'min-height:38px' },
      h('span', { class: 'tx' }, h('span', { style: 'opacity:1;font-size:13.5px' }, k)),
      h('span', { class: 'vl' }, h('b', { class: 'num' + (c ? ' ' + c : '') }, val))))),
    pie: [h('button', { type: 'button', class: 'btn sec', onClick: () => cerrarHoja() }, 'Cerrar'),
      h('button', { type: 'button', class: 'btn', onClick: () => editarPosicion(estado.datos.posiciones.find((p) => p.id === f.id)) }, 'Editar')]
  });
}
