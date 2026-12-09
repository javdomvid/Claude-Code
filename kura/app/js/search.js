// Buscador: suscripciones, nóminas, inversiones, avisos y cargos, sin distinguir tildes ni mayúsculas.
import { h } from './dom.js';
import { estado } from './store.js';
import { abrirHoja } from './sheet.js';
import { eur, mesYAno, mayus } from './format.js';
import { cartera, avisosHome, SUFIJO, GRUPOS, ESTADOS } from './calc.js';
import { fila } from './ui.js';
import { editarSuscripcion, editarNomina, verPosicion } from './editors.js';
import { verAviso } from './avisos.js';
import { hoy } from './format.js';

const limpio = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function abrirBuscador() {
  const input = h('input', { type: 'search', placeholder: 'Netflix, alquiler, julio, ETF…', 'aria-label': 'Buscar en tus finanzas', autocomplete: 'off', enterkeyhint: 'search', 'data-autofocus': '' });
  const res = h('div', { class: 'resultado', 'aria-live': 'polite' });
  input.addEventListener('input', () => pintar(input.value));
  abrirHoja({ titulo: 'Buscar', cuerpo: [h('div', { class: 'buscador' }, input), res] });
  pintar('');

  function pintar(q) {
    const t = limpio(q.trim());
    res.replaceChildren();
    if (t.length < 2) {
      res.append(h('p', { class: 'vacio' }, 'Escribe al menos dos letras. Busca en plataformas, vida adulta, nóminas, inversiones, avisos y cargos.'));
      return;
    }
    const d = estado.datos;
    const casa = (...campos) => campos.some((c) => limpio(c).includes(t));
    const grupos = [];
    const subs = d.suscripciones.filter((s) => casa(s.nombre, s.categoria, s.canal, s.nota, s.tarjeta));
    if (subs.length) grupos.push(['Plataformas y vida adulta', subs.map((s) => fila({
      titulo: s.nombre, meta: [GRUPOS[s.grupo], ESTADOS[s.estado], s.canal].filter(Boolean).join(' · '),
      valor: s.importe ? eur(s.importe) : '—', sub: s.importe ? SUFIJO[s.ciclo] : null, clase: s.estado === 'activa' ? null : 'apagada', onClick: () => editarSuscripcion(s)
    }))]);
    const noms = d.nominas.filter((n) => casa(mesYAno(n.mes), n.mes, n.nota, n.banco, n.estado));
    if (noms.length) grupos.push(['Nóminas', noms.sort((a, b) => b.mes.localeCompare(a.mes)).map((n) => fila({
      titulo: mayus(mesYAno(n.mes)), meta: (n.estado === 'real' ? 'Real' : 'Estimada') + (n.nota ? ' · ' + n.nota : ''), valor: eur(n.neto), onClick: () => editarNomina(n)
    }))]);
    const c = cartera(d.posiciones, estado.quotes, estado.fx);
    const pos = c.filas.filter((f) => casa(f.nombre, f.ticker, f.tipo, f.broker, f.simbolo));
    if (pos.length) grupos.push(['Inversiones', pos.map((f) => fila({
      titulo: f.nombre, meta: [f.ticker, f.tipo, f.broker].filter(Boolean).join(' · '), valor: eur(f.valor), onClick: () => verPosicion(f)
    }))]);
    const items = avisosHome(d.suscripciones, d.avisos, hoy());
    const avs = d.avisos.filter((a) => casa(a.titulo, a.texto, a.corto));
    if (avs.length) grupos.push(['Avisos', avs.map((a) => {
      const it = items.find((x) => x.aviso?.id === a.id);
      return fila({ titulo: a.titulo, meta: a.estado === 'abierto' ? 'Abierto' : 'Resuelto', clase: a.estado === 'abierto' ? null : 'apagada', onClick: it ? () => verAviso(it) : null });
    })]);
    const movs = d.movimientos.filter((m) => casa(m.concepto, mesYAno(m.mes), m.cuenta));
    if (movs.length) grupos.push(['Cargos de extractos', movs.sort((a, b) => b.mes.localeCompare(a.mes)).slice(0, 30).map((m) => fila({
      titulo: m.concepto, meta: mayus(mesYAno(m.mes)) + ' · ' + (m.cuenta || ''), valor: eur(m.importe)
    }))]);
    if (!grupos.length) {
      res.append(h('p', { class: 'vacio' }, 'Nada con «' + q.trim() + '».'));
      return;
    }
    for (const [k, filas] of grupos) res.append(h('p', { class: 'grupo-h' }, k + ' · ' + filas.length), h('div', { class: 'filas' }, filas));
  }
}
