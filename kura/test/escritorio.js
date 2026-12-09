// App de escritorio: el botón de Ajustes según el estado de la instalación, y el icono y la ventana dentro de la app.
// Uso: node kura/test/escritorio.js   (mismos datos y variables que run.js). Sale con código 1 si algo falla.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { abrir, comprobador, OUT } = require('./run.js');

const CASOS = [
  { estado: 'null', marca: 'unavailable', texto: /app de Claude para Windows o Mac/, botones: [] },
  { estado: 'unavailable', marca: 'unavailable', texto: /app de Claude para Windows o Mac/, botones: [] },
  { estado: 'available', marca: 'available', texto: /Instálala en este ordenador/, botones: ['Instalar como app'] },
  { estado: 'installed', marca: 'installed', texto: /Ya la tienes instalada/, botones: ['Abrir la app'] },
  { estado: 'app', marca: 'app', texto: /Ya estás en la app de escritorio/, botones: [] }
];

(async () => {
  const browser = await chromium.launch();
  const c = comprobador();
  const todos = [];
  for (const { estado, marca, texto, botones } of CASOS) {
    const { page, errores } = await abrir(browser, { extra: 'window.__ESCRITORIO = ' + JSON.stringify(estado) + ';' });
    await page.goto('http://kura.test/index.html#ajustes');
    const card = page.locator('[data-escritorio="' + marca + '"]');
    await card.waitFor({ timeout: 8000 }).catch(() => {});
    const t = (await card.innerText().catch(() => '')).replace(/\n/g, ' | ');
    const bs = await card.locator('button').allInnerTexts().catch(() => []);
    c.ok(estado + ': texto y botones', texto.test(t) && JSON.stringify(bs.map((b) => b.trim())) === JSON.stringify(botones), t.slice(0, 120) + ' · botones ' + JSON.stringify(bs));

    if (estado === 'available') {
      await card.getByRole('button', { name: 'Instalar como app' }).click();
      const instalada = page.locator('[data-escritorio="installed"]');
      await instalada.waitFor({ timeout: 4000 }).catch(() => {});
      c.ok('instalar desde el clic', await page.evaluate(() => window.__instalada === true) && await instalada.count() === 1);
      await instalada.getByRole('button', { name: 'Abrir la app' }).click().catch(() => {});
      await page.waitForTimeout(200);
      c.ok('abrir la app instalada', await page.evaluate(() => window.__abierta === true));
    }
    if (estado === 'app') {
      const r = await page.evaluate(async () => {
        const u = window.__icono || '';
        const img = new Image();
        await new Promise((ok) => { img.onload = ok; img.onerror = ok; img.src = u; });
        return { tipo: u.slice(0, 22), bytes: Math.round(u.length * 0.75), ancho: img.naturalWidth, alto: img.naturalHeight, ventana: window.__ventana, url: u };
      });
      c.ok('icono propio de 256 px', r.tipo === 'data:image/png;base64,' && r.ancho === 256 && r.alto === 256 && r.bytes < 256 * 1024, r.ancho + '×' + r.alto + ' · ' + r.bytes + ' bytes');
      c.ok('tamaño de la ventana', JSON.stringify(r.ventana) === JSON.stringify({ width: 1100, height: 820, minWidth: 360, minHeight: 480 }), JSON.stringify(r.ventana));
      if (r.url) fs.writeFileSync(path.join(OUT, 'icono-app.png'), Buffer.from(r.url.split(',')[1], 'base64'));
    }
    await page.screenshot({ path: path.join(OUT, 'd-' + estado + '.png'), fullPage: true });
    todos.push(...errores);
    await page.context().close();
  }
  c.fin(todos);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
