// Buscador de la barra de arriba: busca mientras escribes en suscripciones, nóminas, inversiones, avisos y cargos,
// sin distinguir tildes ni mayúsculas, y enseña los resultados en un panel flotante justo debajo.
// Teclado: ↓ entra en los resultados, ↑ ↓ se mueven, Escape cierra el panel y, otra vez, borra la búsqueda.
import { h } from './dom.js';
import { estado, alCambiar } from './store.js';
import { eur, mesYAno, mayus, hoy } from './format.js';
import { cartera, avisosHome, SUFIJO, GRUPOS, ESTADOS } from './calc.js';
import { fila } from './ui.js';
import { editarSuscripcion, editarNomina, verPosicion } from './editors.js';
import { verAviso } from './avisos.js';

const limpio = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function montarBuscador() {
  const top = document.getElementById('top');
  const caja = document.getElementById('busca');
  const input = document.getElementById('q');
  const panel = document.getElementById('resultados');
  const borrar = document.getElementById('q-limpiar');
  const anuncio = document.getElementById('q-estado');

  const abierto = () => !panel.hidden;
  const botones = () => [...panel.querySelectorAll('button')];

  function abrir() {
    if (!input.value.trim()) return cerrar();
    pintar(input.value);
    panel.hidden = false;
    panel.scrollTop = 0;
    input.setAttribute('aria-expanded', 'true');
  }
  function cerrar() {
    if (panel.hidden) return;
    panel.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  }
  function vaciar() {
    input.value = '';
    borrar.hidden = true;
    anuncio.textContent = '';
    cerrar();
  }
  // Al elegir un resultado se cierra el panel y se abre su ficha.
  const elegir = (accion) => () => {
    cerrar();
    input.blur();
    accion();
  };

  caja.addEventListener('click', (e) => { if (!e.target.closest('button')) input.focus(); });
  input.addEventListener('input', () => { borrar.hidden = !input.value; abrir(); });
  input.addEventListener('focus', () => { top.classList.add('buscando'); abrir(); });
  input.addEventListener('blur', () => top.classList.remove('buscando'));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (abierto()) cerrar();
      else { vaciar(); input.blur(); }
    } else if (e.key === 'ArrowDown' && abierto()) {
      e.preventDefault();
      botones()[0]?.focus();
    } else if (e.key === 'Enter') {
      // En el móvil, «buscar» solo esconde el teclado: los resultados se quedan a la vista.
      e.preventDefault();
      input.blur();
    }
  });
  panel.addEventListener('keydown', (e) => {
    const bs = botones();
    const i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); bs[Math.min(i + 1, bs.length - 1)]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (i <= 0 ? input : bs[i - 1]).focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); cerrar(); input.focus(); }
  });
  borrar.addEventListener('click', () => { vaciar(); input.focus(); });
  document.addEventListener('pointerdown', (e) => { if (abierto() && !top.contains(e.target)) cerrar(); });
  window.addEventListener('hashchange', cerrar);
  // Si cambian los datos con el panel abierto, se rehace sin quitarte el foco.
  alCambiar(() => { if (abierto() && !panel.contains(document.activeElement)) pintar(input.value); });

  function pintar(q) {
    const t = limpio(q.trim());
    panel.replaceChildren();
    const nota = (texto) => { panel.append(h('p', { class: 'vacio' }, texto)); anuncio.textContent = texto; };
    if (!estado.recibido) return nota('Aún no han llegado tus datos.');
    if (t.length < 2) return nota('Escribe al menos dos letras: busca en plataformas, vida adulta, nóminas, inversiones, avisos y cargos.');
    const d = estado.datos;
    const casa = (...campos) => campos.some((c) => limpio(c).includes(t));
    const grupos = [];
    const subs = d.suscripciones.filter((s) => casa(s.nombre, s.categoria, s.canal, s.nota, s.tarjeta));
    if (subs.length) grupos.push(['Plataformas y vida adulta', subs.map((s) => fila({
      titulo: s.nombre, meta: [GRUPOS[s.grupo], ESTADOS[s.estado], s.canal].filter(Boolean).join(' · '),
      valor: s.importe ? eur(s.importe) : '—', sub: s.importe ? SUFIJO[s.ciclo] : null, clase: s.estado === 'activa' ? null : 'apagada', onClick: elegir(() => editarSuscripcion(s))
    }))]);
    const noms = d.nominas.filter((n) => casa(mesYAno(n.mes), n.mes, n.nota, n.banco, n.estado));
    if (noms.length) grupos.push(['Nóminas', [...noms].sort((a, b) => b.mes.localeCompare(a.mes)).map((n) => fila({
      titulo: mayus(mesYAno(n.mes)), meta: (n.estado === 'real' ? 'Real' : 'Estimada') + (n.nota ? ' · ' + n.nota : ''), valor: eur(n.neto), onClick: elegir(() => editarNomina(n))
    }))]);
    const pos = cartera(d.posiciones, estado.quotes, estado.fx).filas.filter((f) => casa(f.nombre, f.ticker, f.tipo, f.broker, f.simbolo));
    if (pos.length) grupos.push(['Inversiones', pos.map((f) => fila({
      titulo: f.nombre, meta: [f.ticker, f.tipo, f.broker].filter(Boolean).join(' · '), valor: eur(f.valor), onClick: elegir(() => verPosicion(f))
    }))]);
    const items = avisosHome(d.suscripciones, d.avisos, hoy());
    const avs = d.avisos.filter((a) => casa(a.titulo, a.texto, a.corto));
    if (avs.length) grupos.push(['Avisos', avs.map((a) => {
      const it = items.find((x) => x.aviso?.id === a.id);
      return fila({ titulo: a.titulo, meta: a.estado === 'abierto' ? 'Abierto' : 'Resuelto', clase: a.estado === 'abierto' ? null : 'apagada', onClick: it ? elegir(() => verAviso(it)) : null });
    })]);
    const movs = d.movimientos.filter((m) => casa(m.concepto, mesYAno(m.mes), m.cuenta));
    if (movs.length) grupos.push(['Cargos de extractos', [...movs].sort((a, b) => b.mes.localeCompare(a.mes)).slice(0, 30).map((m) => fila({
      titulo: m.concepto, meta: mayus(mesYAno(m.mes)) + (m.cuenta ? ' · ' + m.cuenta : ''), valor: eur(m.importe)
    }))]);
    if (!grupos.length) return nota('Nada con «' + q.trim() + '».');
    const total = grupos.reduce((n, [, filas]) => n + filas.length, 0);
    anuncio.textContent = total === 1 ? '1 resultado' : total + ' resultados';
    for (const [k, filas] of grupos) panel.append(h('p', { class: 'grupo-h' }, k + ' · ' + filas.length), h('div', { class: 'filas' }, filas));
  }
}
