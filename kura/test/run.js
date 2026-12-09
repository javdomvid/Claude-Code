// Abre KURA. en Chromium con el runtime de Claude simulado (mock.js) y revisa cada pantalla:
// que salgan las cifras esperadas, que nada se salga de la pantalla y que no haya errores.
//
// Uso:   node kura/test/run.js
// Datos: KURA_DATOS=ruta.json (por defecto datos-demo.json, inventados). Acepta {docs, cifras, pruebas, precios, hoy}
//        o una lista simple de documentos {path, data}.
// Más:   W=360 (ancho), DARK=1 (modo oscuro), BLOCK=1 (sin la fuente propia), SHOTS=1 (capturas en shots/),
//        RUTAS=inicio,plataformas (pantallas a revisar).
// Sale con código 1 si falta una cifra, algo desborda o hay errores en la consola.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', 'app');
const RUTA_DATOS = process.env.KURA_DATOS || path.join(__dirname, 'datos-demo.json');
const crudo = JSON.parse(fs.readFileSync(RUTA_DATOS, 'utf8'));
const DATOS = Array.isArray(crudo) ? { docs: crudo } : crudo;
DATOS.cifras ||= [];
DATOS.pruebas ||= {};
DATOS.precios ||= {};
const HOY = DATOS.hoy || '2026-12-09T23:30:00';
const MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
const OUT = path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const TIPOS = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };

/** Abre una pestaña con la app servida desde kura/app y el runtime simulado. `extra` es JS que va antes del mock. */
async function abrir(browser, { w = 390, h = 844, dark = false, block = false, extra = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' });
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    // Con BLOCK=1 la fuente falla a propósito.
    if (block && /ERR_FAILED|woff2/.test(m.text())) return;
    errores.push(m.type() + ': ' + m.text());
  });
  await page.route('http://kura.test/**', (route) => {
    const u = new URL(route.request().url());
    const f = path.join(RAIZ, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(RAIZ)) return route.fulfill({ status: 403, body: 'no' });
    if (block && f.endsWith('.woff2')) return route.abort();
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'no' });
    route.fulfill({ status: 200, contentType: TIPOS[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.clock.setFixedTime(new Date(HOY));
  await page.addInitScript('window.__DOCS = ' + JSON.stringify(DATOS.docs) + ';window.__PRECIOS = ' + JSON.stringify(DATOS.precios) + ';' + extra + '\n' + MOCK);
  return { page, ctx, errores };
}

async function esperarDatos(page) {
  await page.waitForSelector('.saludo, .titulo', { timeout: 8000 });
  await page.waitForTimeout(900);
}

/** Mide desbordes horizontales y textos cortados con puntos suspensivos en la vista actual y en las barras flotantes. */
async function revisar(page, etiqueta) {
  return page.evaluate((etiqueta) => {
    const out = { etiqueta, ancho: document.documentElement.scrollWidth, vista: innerWidth, cortados: [], desbordes: [] };
    // No cuenta lo que recorta o desliza un contenedor (dibujos decorativos, el carrusel de avisos).
    const recortado = (el) => {
      for (let p = el.parentElement; p && p.id !== 'vista' && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true;
      return false;
    };
    for (const el of document.querySelectorAll('#vista *, .top *, .dock *')) {
      const cs = getComputedStyle(el);
      if (el.children.length === 0 && el.textContent.trim() && cs.overflow === 'hidden' && cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) out.cortados.push(el.textContent.trim().slice(0, 60));
      const r = el.getBoundingClientRect();
      if (!r.width || (r.right <= innerWidth + 0.5 && r.left >= -0.5) || recortado(el)) continue;
      out.desbordes.push((el.className.baseVal ?? el.className) + ' «' + el.textContent.trim().slice(0, 30) + '» ' + Math.round(r.left) + '–' + Math.round(r.right));
    }
    out.desbordes = out.desbordes.slice(0, 12);
    // Los nombres de la barra de abajo no se pisan entre sí.
    const lbs = [...document.querySelectorAll('.nav .lb')].map((e) => e.getBoundingClientRect());
    out.pisados = lbs.slice(1).filter((r, i) => r.left < lbs[i].right - 0.5).length;
    return out;
  }, etiqueta);
}

/** Lleva la cuenta de comprobaciones y fija el código de salida. */
function comprobador() {
  const fallos = [];
  return {
    ok(nombre, cumple, detalle = '') {
      console.log((cumple ? '  ✓ ' : '  ✗ ') + nombre + (detalle ? ' · ' + detalle : ''));
      if (!cumple) fallos.push(nombre);
    },
    fin(errores = []) {
      if (errores.length) { console.log('  ✗ errores en la consola:', errores); fallos.push('errores'); }
      console.log(fallos.length ? fallos.length + ' fallos' : 'Todo bien');
      process.exitCode = fallos.length ? 1 : 0;
    }
  };
}

/** Convierte «1.006,07 €» en 1006.07. */
const euros = (t) => Number(String(t).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));

module.exports = { abrir, esperarDatos, revisar, comprobador, euros, DATOS, OUT };

if (require.main === module) {
  (async () => {
    const browser = await chromium.launch();
    const W = Number(process.env.W || 390);
    const dark = !!process.env.DARK, block = !!process.env.BLOCK;
    const sufijo = (dark ? '-dark' : '') + (block ? '-fb' : '') + '-' + W;
    const c = comprobador();
    const { page, errores } = await abrir(browser, { w: W, dark, block });
    await page.goto('http://kura.test/index.html');
    await esperarDatos(page);
    const textos = (await page.evaluate(() => document.getElementById('vista').innerText)).replace(/ | /g, ' ');
    const faltan = DATOS.cifras.filter((t) => !textos.includes(t.replace(/ | /g, ' ')));
    c.ok('cifras de la Home (' + DATOS.cifras.length + ')', !faltan.length, faltan.length ? 'faltan ' + faltan.join(', ') : '');
    const rutas = (process.env.RUTAS || 'inicio,plataformas,vida,nominas,inversiones,ajustes').split(',');
    for (const r of rutas) {
      await page.evaluate((r) => { location.hash = r; }, r);
      await page.waitForTimeout(1100);
      const rev = await revisar(page, r);
      c.ok(r + ' sin desbordes', rev.ancho <= rev.vista && !rev.desbordes.length && !rev.pisados, rev.desbordes.join(' | ') + (rev.pisados ? ' · ' + rev.pisados + ' nombres de la barra pisados' : ''));
      if (rev.cortados.length) console.log('    cortados con «…»:', rev.cortados.join(' | '));
      if (process.env.SHOTS) await page.screenshot({ path: path.join(OUT, r + sufijo + '.png'), fullPage: true });
    }
    c.fin(errores);
    await browser.close();
  })().catch((e) => { console.error(e); process.exit(1); });
}
