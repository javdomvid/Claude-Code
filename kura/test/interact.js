// Interacciones de punta a punta: carrusel, avisos, editar y guardar, validación, hecho y deshacer,
// cargos sueltos, nómina nueva, buscador, tarjetas, Mes/Año, descarga y borrar con deshacer.
// Uso: node kura/test/interact.js   (mismos datos y variables que run.js). Sale con código 1 si algo falla.
const { chromium } = require('playwright');
const path = require('path');
const { abrir, esperarDatos, comprobador, euros, DATOS, OUT } = require('./run.js');

const P = { editar: 'Netflix', error: 'Filmin', borrar: 'YouTube', buscar: 'netf', nominaRepetida: '2026-11', nominaNueva: '2026-12', ...DATOS.pruebas };
const decimal = (n) => n.toFixed(2).replace('.', ',');

(async () => {
  const browser = await chromium.launch();
  const { page, errores } = await abrir(browser, { w: 390, h: 844 });
  const c = comprobador();
  await page.goto('http://kura.test/index.html');
  await esperarDatos(page);
  const escrituras = () => page.evaluate(() => window.__escrituras);
  const hayHoja = async () => !!(await page.$('.hoja'));

  // 1. Carrusel: el botón «siguiente» desliza y mueve el punto activo.
  await page.click('[aria-label="Aviso siguiente"]');
  await page.waitForTimeout(700);
  const [scroll, punto] = await page.evaluate(() => [document.querySelector('.avisos').scrollLeft, [...document.querySelectorAll('.puntos i')].findIndex((i) => i.classList.contains('on'))]);
  c.ok('carrusel avanza', scroll > 0 && punto === 1, 'scroll ' + Math.round(scroll) + ', punto ' + punto);
  await page.screenshot({ path: path.join(OUT, 'i-carrusel.png') });

  // 2. Aviso urgente: abre su hoja y se cierra con Escape.
  await page.click('[aria-label="Aviso anterior"]');
  await page.waitForTimeout(600);
  await page.click('.aviso.k-urgente');
  await page.waitForSelector('.hoja');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'i-aviso.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  c.ok('hoja del aviso se cierra con Escape', !(await hayHoja()));

  // 3. Editar una suscripción desde «Próximos»: subir 1 € el importe y guardar solo lo cambiado.
  const total0 = euros(await page.locator('.tarjeta.t-prox .am').innerText());
  await page.click(`.tarjeta.t-prox .fila:has-text("${P.editar}")`);
  await page.waitForSelector('.hoja');
  await page.screenshot({ path: path.join(OUT, 'i-editor.png') });
  const imp = page.locator('.hoja .campo:has(label:text("Importe")) input');
  const nuevo = euros(await imp.inputValue()) + 1;
  await imp.fill(decimal(nuevo));
  await page.click('.hoja-pie .btn:text("Guardar")');
  await page.waitForTimeout(700);
  const upd = (await escrituras()).find((e) => e[0] === 'update' && e[1].startsWith('suscripciones/'));
  c.ok('guarda solo los campos cambiados', !!upd && Object.keys(upd[2]).sort().join() === 'editado,importe' && upd[2].importe === Number(nuevo.toFixed(2)), JSON.stringify(upd));
  const total1 = euros(await page.locator('.tarjeta.t-prox .am').innerText());
  c.ok('el total de 30 días sube 1 €', Math.abs(total1 - total0 - 1) < 0.005, total0 + ' → ' + total1);

  // 4. Un importe mal escrito deja la hoja abierta con el error en el campo.
  await page.click(`.tarjeta.t-prox .fila:has-text("${P.error}")`);
  await page.waitForSelector('.hoja');
  await page.locator('.hoja .campo:has(label:text("Importe")) input').fill('abc');
  await page.click('.hoja-pie .btn:text("Guardar")');
  await page.waitForTimeout(200);
  const error = await page.locator('.hoja .campo.error .ayuda').innerText().catch(() => '');
  c.ok('error de importe visible', !!error && (await hayHoja()), error);
  await page.click('.hoja-pie .btn:text("Cancelar")');

  // 5. Marcar un aviso de ahorro como hecho y deshacerlo.
  const avisos0 = await page.locator('.aviso').count();
  await page.click('.aviso.k-ahorro');
  await page.waitForSelector('.hoja');
  await page.click('.hoja-pie .btn:has-text("Hecho")');
  await page.waitForTimeout(600);
  const avisos1 = await page.locator('.aviso').count();
  await page.click('.toast-btn');
  await page.waitForTimeout(600);
  const avisos2 = await page.locator('.aviso').count();
  c.ok('hecho quita el aviso y deshacer lo devuelve', avisos1 === avisos0 - 1 && avisos2 === avisos0, [avisos0, avisos1, avisos2].join(' → '));

  // 6. Cargos sueltos: marcar uno como revisado.
  await page.click('.tira .revisar');
  await page.waitForSelector('.hoja');
  await page.screenshot({ path: path.join(OUT, 'i-sueltos.png') });
  const filas0 = await page.locator('.hoja .filas .fila').count();
  await page.locator('.hoja .fila button:text("Revisado")').first().click();
  await page.waitForTimeout(500);
  const filas1 = await page.locator('.hoja .filas .fila').count();
  const rev = (await escrituras()).find((e) => e[0] === 'update' && e[1].startsWith('movimientos/'));
  c.ok('revisar un cargo suelto', filas1 === filas0 - 1 && rev?.[2]?.revisado === true, filas0 + ' → ' + filas1);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 7. Nómina desde el menú +: un mes repetido avisa; uno nuevo se guarda.
  await page.click('#fab');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, 'i-fab.png') });
  await page.click('[data-accion="nomina"]');
  await page.waitForSelector('.hoja');
  await page.locator('.hoja input[type=month]').fill(P.nominaRepetida);
  await page.locator('.hoja .campo:has(label:text("Neto")) input').fill('2000');
  await page.click('.hoja-pie .btn:text("Añadir")');
  await page.waitForTimeout(200);
  c.ok('nómina repetida avisa', !!(await page.locator('.hoja .campo.error .ayuda').innerText().catch(() => '')));
  await page.locator('.hoja input[type=month]').fill(P.nominaNueva);
  await page.click('.hoja-pie .btn:text("Añadir")');
  await page.waitForTimeout(700);
  const nom = (await escrituras()).find((e) => e[0] === 'set' && e[1] === 'nominas/' + P.nominaNueva);
  c.ok('nómina nueva guardada', !!nom && nom[2].neto === 2000 && !(await hayHoja()), JSON.stringify(nom?.[2]));

  // 8. Buscador en la barra de arriba: resultados en un panel flotante, sin hoja.
  await page.click('#q');
  await page.keyboard.type(P.buscar);
  await page.waitForTimeout(250);
  const resultado = (await page.locator('#resultados').innerText().catch(() => '')).replace(/\n/g, ' | ');
  c.ok('busca «' + P.buscar + '» desde la barra', (await page.isVisible('#resultados')) && resultado.includes(P.editar) && !(await hayHoja()), resultado.slice(0, 120));
  await page.screenshot({ path: path.join(OUT, 'i-buscar.png') });
  await page.locator('#resultados button.fila').first().click();
  await page.waitForSelector('.hoja');
  c.ok('un resultado abre su ficha', !(await page.isVisible('#resultados')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await page.click('#q');
  await page.waitForTimeout(150);
  const reabre = await page.isVisible('#resultados');
  await page.keyboard.press('Escape');
  const cierra = !(await page.isVisible('#resultados'));
  await page.keyboard.press('Escape');
  c.ok('Escape cierra el panel y luego borra', reabre && cierra && (await page.inputValue('#q')) === '');

  // 8b. Modo día/noche desde la barra: cambia los colores y se recuerda.
  const fondo = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const tema = () => page.evaluate(() => [document.documentElement.style.colorScheme, localStorage.getItem('kura.tema'), document.getElementById('tema').getAttribute('aria-pressed')].join(','));
  const f0 = await fondo();
  await page.click('#tema');
  await page.waitForTimeout(150);
  const t1 = await tema(), f1 = await fondo();
  c.ok('modo noche', t1 === 'dark,oscuro,true' && f1 !== f0, t1 + ' · ' + f0 + ' → ' + f1);
  await page.screenshot({ path: path.join(OUT, 'i-noche.png') });
  await page.click('#tema');
  await page.waitForTimeout(150);
  c.ok('vuelta al modo día', (await tema()) === 'light,claro,false' && (await fondo()) === f0);

  // 9. Tarjetas independientes: abrir Inversiones deja Próximos abierta.
  await page.click('.tarjeta.t-inv > button');
  await page.waitForTimeout(700);
  c.ok('dos tarjetas abiertas a la vez', (await page.locator('.tarjeta[data-open]').count()) === 2);
  await page.screenshot({ path: path.join(OUT, 'i-tarjetas.png'), fullPage: true });

  // 10. Mes / Año en el panel principal.
  const mes = euros(await page.locator('.hero-num .big').innerText());
  await page.click('.seg button:text("Año")');
  await page.waitForTimeout(300);
  const ano = euros(await page.locator('.hero-num .big').innerText());
  c.ok('el año multiplica por 12', Math.abs(ano - mes * 12) <= 12, mes + ' → ' + ano);

  // 11. Ajustes: descarga de la copia.
  await page.evaluate(() => { location.hash = 'ajustes'; });
  await page.waitForTimeout(700);
  await page.click('.acciones .btn:has-text("Descargar")');
  await page.waitForTimeout(500);
  const descarga = await page.evaluate(() => window.__descarga);
  c.ok('descarga la copia en JSON', !!descarga && /\.json$/.test(descarga.filename) && descarga.size > 100, JSON.stringify(descarga));
  await page.click('.opciones button[data-v="auto"]');
  await page.waitForTimeout(150);
  c.ok('Ajustes: modo automático', (await tema()) === ',,false');

  // 12. Borrar con doble toque y deshacer.
  await page.evaluate(() => { location.hash = 'plataformas'; });
  await page.waitForTimeout(700);
  // Solo las filas de suscripciones: los cargos del extracto (plegados en <details>) se quedan.
  const filaSub = page.locator('#vista .fila:not(details .fila)', { hasText: P.borrar });
  await filaSub.first().click();
  await page.waitForSelector('.hoja');
  await page.click('.hoja-pie .btn.peligro');
  const confirma = await page.locator('.hoja-pie .btn.peligro').innerText();
  await page.click('.hoja-pie .btn.peligro');
  await page.waitForTimeout(600);
  const tras = await filaSub.count();
  await page.click('.toast-btn');
  await page.waitForTimeout(600);
  const vuelta = await filaSub.count();
  c.ok('borrar pide confirmación y se puede deshacer', tras === 0 && vuelta > 0, '«' + confirma + '», ' + tras + ' → ' + vuelta);

  c.fin(errores);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
