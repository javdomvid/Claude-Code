// Simulación local del runtime de Claude para probar la app: db en memoria, mcp con precios fijos y descargas.
// Se inyecta con addInitScript. window.__DOCS trae los documentos ({path, data}) y window.__PRECIOS los precios por símbolo.
// Interruptores para los estados raros: __SIN_DB (sin base de datos), __LIMITE (Alpha Vantage sin cupo), __ERROR_MCP = 'código',
// __ESCRITORIO = 'unavailable' (por defecto, como en el navegador) | 'available' | 'installed' | 'app' (dentro de la app) | 'null'.
// Deja rastro en __escrituras, __llamadas, __descarga, __instalada, __abierta, __icono y __ventana para comprobarlo desde las pruebas.
(() => {
  const docs = new Map();
  for (const d of window.__DOCS || []) docs.set(d.path, JSON.parse(JSON.stringify(d.data)));
  const colL = new Map(); // colección -> Set(fn)
  const docL = new Map(); // ruta -> Set(fn)
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const congelar = (o) => JSON.parse(JSON.stringify(o));
  const snapDoc = (ruta) => {
    const id = ruta.split('/').pop();
    const v = docs.get(ruta);
    return { id, exists: v !== undefined, data: () => (v === undefined ? undefined : congelar(v)), metadata: { fromCache: false, hasPendingWrites: false } };
  };
  const snapCol = (c) => {
    const ds = [...docs.keys()].filter((p) => p.startsWith(c + '/') && p.split('/').length === 2).map(snapDoc);
    return { docs: ds, size: ds.length, empty: !ds.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] };
  };
  const emitir = (ruta) => {
    const c = ruta.split('/')[0];
    setTimeout(() => {
      for (const fn of colL.get(c) || []) fn(snapCol(c));
      for (const fn of docL.get(ruta) || []) fn(snapDoc(ruta));
    }, 30);
  };
  window.__escrituras = [];
  const db = {
    collection: (c) => ({
      onSnapshot(next) {
        if (!colL.has(c)) colL.set(c, new Set());
        colL.get(c).add(next);
        setTimeout(() => next(snapCol(c)), 80 + Math.random() * 60);
        return () => colL.get(c).delete(next);
      }
    }),
    doc: (ruta) => ({
      onSnapshot(next) {
        if (!docL.has(ruta)) docL.set(ruta, new Set());
        docL.get(ruta).add(next);
        setTimeout(() => next(snapDoc(ruta)), 80 + Math.random() * 60);
        return () => docL.get(ruta).delete(next);
      },
      async get() { await espera(20); return snapDoc(ruta); },
      async set(data) { await espera(60); window.__escrituras.push(['set', ruta, data]); docs.set(ruta, congelar(data)); emitir(ruta); },
      async update(data) {
        await espera(60);
        if (!docs.has(ruta)) throw { code: 'not_found', message: 'no existe' };
        window.__escrituras.push(['update', ruta, data]);
        docs.set(ruta, { ...docs.get(ruta), ...congelar(data) });
        emitir(ruta);
      },
      async delete() { await espera(60); window.__escrituras.push(['delete', ruta]); docs.delete(ruta); emitir(ruta); }
    })
  };
  const PRECIOS = window.__PRECIOS || {};
  const respuesta = (tool, input) => {
    if (window.__LIMITE) return { payload: { Information: 'Thank you for using Alpha Vantage! Our standard API rate limit is 25 requests per day.' } };
    if (tool === 'GLOBAL_QUOTE') {
      const p = PRECIOS[input.symbol];
      // Alpha Vantage contesta con un objeto vacío cuando no conoce el símbolo.
      if (p == null) return { payload: { 'Global Quote': {} }, cache: { storedAt: Date.now() } };
      return { payload: { 'Global Quote': { '01. symbol': input.symbol, '05. price': String(p), '07. latest trading day': '2026-12-09', '10. change percent': '0.8421%' } }, cache: { storedAt: Date.now() - 3600e3 } };
    }
    return { payload: { 'Realtime Currency Exchange Rate': { '5. Exchange Rate': '0.9210' } }, cache: { storedAt: Date.now() - 3600e3 } };
  };
  window.__llamadas = [];
  const mcp = {
    watchTool(server, tool, input, handler) {
      window.__llamadas.push(['watch', tool, input.symbol || input.from_currency]);
      const t = setTimeout(() => handler(window.__ERROR_MCP ? { type: 'error', error: { code: window.__ERROR_MCP, retryable: false } } : { type: 'data', result: respuesta(tool, input) }), 150);
      return () => clearTimeout(t);
    },
    async callTool(server, tool, input) {
      window.__llamadas.push(['call', tool, input.symbol || input.from_currency]);
      await espera(40);
      return respuesta(tool, input);
    },
    invalidate() {}
  };
  const downloads = { async save({ filename, data }) { await espera(30); window.__descarga = { filename, size: String(data).length }; return { status: 'saved' }; } };
  // Como la app de Claude: instalar y abrir solo valen dentro de un clic.
  const conClic = (r) => (navigator.userActivation?.isActive ? r : Promise.reject(new Error('EPERM: hace falta un clic')));
  let instalacion = window.__ESCRITORIO === 'app' ? 'installed' : window.__ESCRITORIO || 'unavailable';
  const install = {
    async state() { await espera(30); return instalacion; },
    request() { return conClic(espera(50).then(() => { window.__instalada = true; instalacion = 'installed'; return 'installed'; })); },
    open() { return conClic(espera(30).then(() => { window.__abierta = true; return 'opened'; })); }
  };
  const desktop = window.__ESCRITORIO === 'app' ? {
    install,
    window: { async setOptions(o) { window.__ventana = o; return { applied: 'now', reloading: false, options: o }; } },
    app: { dock: { async setIcon(u) { window.__icono = u; return { written: true }; } } }
  } : { install };
  window.claude = {
    use: async (name) => {
      await espera(40);
      if (window.__SIN_DB && name === 'db') return null;
      if (name === 'desktop' && window.__ESCRITORIO === 'null') return null;
      return { db, mcp, downloads, desktop }[name] ?? null;
    }
  };
})();
