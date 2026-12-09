// Cálculos puros, sin navegador: día de cobro de la nómina, barra del mes y ciclos de cobro.
// Uso: node kura/test/calc.js   Sale con código 1 si algo falla.
const path = require('path');
const { pathToFileURL } = require('url');

const modulo = (nombre) => import(pathToFileURL(path.join(__dirname, '..', 'app', 'js', nombre)).href);

(async () => {
  const { diaDeCobro, cuentaAtras, cuandoCobras, diaCobroTexto, sumarCiclo } = await modulo('calc.js');
  const { fechaISO, aISO, pct } = await modulo('format.js');
  let fallos = 0;
  const igual = (nombre, real, esperado) => {
    const ok = JSON.stringify(real) === JSON.stringify(esperado);
    console.log((ok ? '  ✓ ' : '  ✗ ') + nombre + (ok ? '' : ' · sale ' + JSON.stringify(real) + ', se esperaba ' + JSON.stringify(esperado)));
    if (!ok) fallos++;
  };
  const iso = (d) => (d ? aISO(d) : null);

  console.log('Día de cobro: el 30; en finde, el viernes de antes; en lunes, ese lunes o el viernes');
  const casos = [
    [2026, 4, '2026-05-29', null, '30 en sábado'],
    [2026, 7, '2026-08-28', null, '30 en domingo'],
    [2026, 10, '2026-11-30', '2026-11-27', '30 en lunes'],
    [2026, 11, '2026-12-30', null, '30 en miércoles'],
    [2027, 0, '2027-01-29', null, 'enero de 2027, 30 en sábado'],
    [2027, 1, '2027-02-26', null, 'febrero: el 28, en domingo'],
    [2028, 1, '2028-02-29', null, 'febrero bisiesto: el 29, en martes']
  ];
  for (const [y, m, fecha, antes, que] of casos) {
    const c = diaDeCobro(y, m);
    igual(que, [iso(c.fecha), iso(c.antes)], [fecha, antes]);
  }
  igual('otro día de cobro (25, en viernes)', iso(diaDeCobro(2026, 11, 25).fecha), '2026-12-25');

  console.log('Barra del mes');
  const barra = [
    // hoy, texto del día, cuándo, mes de la nómina, días a fin de mes, % hecho
    ['2026-12-09', 'mié 30', 'En 21 días', '2026-12', 22, '27 %'],
    ['2026-12-10', 'mié 30', 'En 20 días', '2026-12', 21, '31 %'],
    ['2026-12-29', 'mié 30', 'Mañana', '2026-12', 2, '92 %'],
    ['2026-12-30', 'mié 30', 'Hoy', '2026-12', 1, '95 %'],
    ['2026-12-31', 'vie 29 ene', 'En 29 días', '2027-01', 0, '98 %'],
    ['2026-11-20', 'vie 27 o lun 30', 'En 7–10 días', '2026-11', 10, '65 %'],
    ['2026-11-26', 'vie 27 o lun 30', 'Mañana o el lunes', '2026-11', 4, '85 %'],
    ['2026-11-27', 'vie 27 o lun 30', 'Hoy o el lunes', '2026-11', 3, '88 %'],
    ['2026-11-28', 'vie 27 o lun 30', 'En 2 días', '2026-11', 2, '92 %'],
    ['2026-08-29', 'mié 30 sep', 'En 32 días', '2026-09', 2, '92 %'],
    ['2026-12-01', 'mié 30', 'En 29 días', '2026-12', 30, '2 %']
  ];
  for (const [hoy, texto, cuando, mes, fin, hecho] of barra) {
    const d = fechaISO(hoy);
    const c = cuentaAtras(d);
    igual(hoy, [diaCobroTexto(c, d), cuandoCobras(c), c.mes, c.diasFin, pct(c.hecho * 100, 0).replace(/\s/g, ' ')], [texto, cuando, mes, fin, hecho]);
  }

  console.log('Ciclos de cobro');
  igual('mensual del 31: febrero y marzo', [iso(sumarCiclo(fechaISO('2027-01-31'), 'mes', 31)), iso(sumarCiclo(fechaISO('2027-02-28'), 'mes', 31))], ['2027-02-28', '2027-03-31']);
  igual('anual del 29 de febrero', iso(sumarCiclo(fechaISO('2028-02-29'), 'año', 29)), '2029-02-28');
  igual('trimestral', iso(sumarCiclo(fechaISO('2026-11-30'), 'trimestre', 30)), '2027-02-28');

  console.log(fallos ? fallos + ' fallos' : 'Todo bien');
  process.exitCode = fallos ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
