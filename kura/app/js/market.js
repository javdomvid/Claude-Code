// Precios en vivo con el conector de Alpha Vantage (capability mcp).
// Plan gratis: 25 consultas al día y 1 por segundo, así que cada precio se guarda 12 h
// y las consultas salen escalonadas.
import { estado, avisar } from './store.js';

const SERVIDOR = 'Alpha Vantage MCP Server';
const CACHE = { staleTime: 12 * 36e5, gcTime: 7 * 864e5 };
const PASO = 1300;
const ESPERA_REFRESCO = 30 * 6e4;
const CLAVE_REFRESCO = 'kura.refresco';

let mcp = null;
const vigilados = new Map();

const TEXTO = {
  'sin-mcp': 'Los precios en vivo no están disponibles aquí: uso los últimos valores guardados.',
  'sin-conector': 'Añade Alpha Vantage en claude.ai › Ajustes › Conectores para ver precios en vivo.',
  reconectar: 'Vuelve a conectar Alpha Vantage en claude.ai › Ajustes › Conectores.',
  permiso: 'Los precios en vivo necesitan tu permiso.',
  limite: 'Alpha Vantage ha llegado a su límite gratis de hoy. Muestro los últimos precios.',
  fallo: 'No he podido actualizar los precios ahora; muestro los últimos.'
};

function fijar(fase, texto) {
  estado.mercado = { ...estado.mercado, fase, texto: texto ?? TEXTO[fase] ?? '' };
  avisar();
}

/** Quita los precios en vivo (p. ej. si se pierde el permiso) y vuelve a los guardados. */
function retirar() {
  estado.quotes = {};
  estado.fx = null;
}

function peticiones() {
  const pos = estado.datos.posiciones;
  const m = new Map();
  for (const p of pos) {
    if (p.simbolo) m.set('q:' + p.simbolo, { tool: 'GLOBAL_QUOTE', input: { symbol: p.simbolo, datatype: 'json' }, simbolo: p.simbolo });
  }
  if (pos.some((p) => p.moneda === 'USD')) {
    m.set('fx:USD', { tool: 'CURRENCY_EXCHANGE_RATE', input: { from_currency: 'USD', to_currency: 'EUR', datatype: 'json' } });
  }
  return m;
}

export async function iniciarMercado() {
  try {
    mcp = window.claude?.use ? await window.claude.use('mcp') : null;
  } catch {
    mcp = null;
  }
  if (!mcp) return fijar('sin-mcp');
  sincronizar();
}

/** Abre una vigilancia por cada símbolo que haga falta y cierra las que sobran. */
export function sincronizar() {
  if (!mcp) return;
  const quiero = peticiones();
  for (const [k, v] of vigilados) {
    if (!quiero.has(k)) {
      v.off?.();
      vigilados.delete(k);
    }
  }
  let i = 0;
  for (const [k, it] of quiero) {
    if (vigilados.has(k)) continue;
    const reg = { off: null };
    vigilados.set(k, reg);
    setTimeout(() => {
      if (vigilados.get(k) !== reg) return;
      reg.off = mcp.watchTool(SERVIDOR, it.tool, it.input, (ev) => recibir(it, ev), { cache: CACHE });
    }, i++ * PASO);
  }
  if (quiero.size && estado.mercado.fase === 'parado') fijar('cargando', 'Buscando precios…');
}

function recibir(it, ev) {
  if (ev.type === 'data') return leer(it, ev.result);
  const c = ev.error?.code;
  if (c === 'needs_reauth') { retirar(); return fijar('reconectar'); }
  if (c === 'server_not_connected' || c === 'selection_required' || c === 'server_not_found') { retirar(); return fijar('sin-conector'); }
  if (c === 'approval_required') { retirar(); return fijar('permiso'); }
  if (c === 'held_export' && ev.error?.message) { retirar(); return fijar('sin-mcp', ev.error.message); }
  if (['not_in_manifest', 'blocked_by_policy', 'not_granted', 'capability_disabled', 'capability_removed', 'held_export'].includes(c)) { retirar(); return fijar('sin-mcp'); }
  fijar('fallo'); // transitorio: se quedan los últimos precios
}

function leer(it, result) {
  const p = result?.payload;
  const cuando = result?.cache?.storedAt || Date.now();
  if (p && typeof p === 'object' && (p.Information || p.Note)) return fijar('limite');
  if (it.tool === 'GLOBAL_QUOTE') {
    const g = p?.['Global Quote'];
    const precio = Number(g?.['05. price']);
    if (!(precio > 0)) return;
    estado.quotes = { ...estado.quotes, [it.simbolo]: { precio, dia: g['07. latest trading day'] || '', cambio: parseFloat(g['10. change percent']) || 0, desde: cuando } };
  } else {
    const tasa = Number(p?.['Realtime Currency Exchange Rate']?.['5. Exchange Rate']);
    if (tasa > 0) estado.fx = { usdEur: tasa, desde: cuando };
  }
  const desdes = Object.values(estado.quotes).map((q) => q.desde);
  estado.mercado = { fase: 'vivo', texto: '', desde: desdes.length ? Math.min(...desdes) : cuando };
  avisar();
}

/** Hay conector de precios en esta vista. */
export const hayMercado = () => !!mcp;

export function puedeRefrescar() {
  try {
    return Date.now() - Number(localStorage.getItem(CLAVE_REFRESCO) || 0) > ESPERA_REFRESCO;
  } catch {
    return true;
  }
}

/** Pide precios nuevos uno a uno (también sirve para dar el permiso). Solo desde un toque. */
export async function refrescar() {
  if (!mcp) return;
  try { localStorage.setItem(CLAVE_REFRESCO, String(Date.now())); } catch { /* sin almacenamiento local */ }
  fijar('cargando', 'Actualizando precios…');
  for (const it of peticiones().values()) {
    try {
      const r = await mcp.callTool(SERVIDOR, it.tool, it.input, { cache: { ...CACHE, refresh: true } });
      leer(it, r);
      if (estado.mercado.fase === 'limite') break;
    } catch (e) {
      recibir(it, { type: 'error', error: e });
      if (estado.mercado.fase !== 'fallo') break;
    }
    await new Promise((r) => setTimeout(r, PASO));
  }
  if (estado.mercado.fase === 'cargando') fijar(Object.keys(estado.quotes).length ? 'vivo' : 'fallo');
}
