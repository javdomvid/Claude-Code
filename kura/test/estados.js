// Estados raros: sin base de datos, Alpha Vantage sin cupo diario y conector que pide volver a conectar.
// Uso: node kura/test/estados.js   (mismos datos y variables que run.js). Sale con código 1 si algo falla.
const { chromium } = require('playwright');
const path = require('path');
const { abrir, comprobador, OUT } = require('./run.js');

const CASOS = [
  { nombre: 'sin-db', extra: 'window.__SIN_DB = true;', zona: '#vista', espera: /no llegan tus datos/i },
  { nombre: 'limite', extra: 'window.__LIMITE = true;', zona: '.mercado', espera: /límite/i },
  { nombre: 'reauth', extra: 'window.__ERROR_MCP = "needs_reauth";', zona: '.mercado', espera: /vuelve a conectar/i }
];

(async () => {
  const browser = await chromium.launch();
  const c = comprobador();
  const todos = [];
  for (const { nombre, extra, zona, espera } of CASOS) {
    const { page, errores } = await abrir(browser, { extra });
    await page.goto('http://kura.test/index.html#inversiones');
    await page.waitForTimeout(1800);
    const texto = (await page.locator(zona).innerText().catch(() => '')).replace(/\n/g, ' | ');
    c.ok(nombre, espera.test(texto), texto.slice(0, 140));
    await page.screenshot({ path: path.join(OUT, 'e-' + nombre + '.png') });
    todos.push(...errores);
    await page.context().close();
  }
  c.fin(todos);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
