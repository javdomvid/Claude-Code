// Formatos en español: 1.004,50 €, −12,1 %, «16 dic». Agrupa también los miles de 4 cifras.
export const NB = ' ';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export function num(v, dec = 2) {
  const n = Number(v) || 0;
  const [i, d] = Math.abs(n).toFixed(dec).split('.');
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 && Number(Math.abs(n).toFixed(dec)) !== 0 ? '−' : '') + g + (dec ? ',' + d : '');
}
export const eur = (v, dec = 2) => num(v, dec) + NB + '€';
export const eurRedondo = (v) => eur(v, Math.abs(v) >= 100 || Number.isInteger(v) ? 0 : 2);
export const signo = (v, dec = 2) => (v > 0 ? '+' : '') + num(v, dec);
export const pct = (v, dec = 1, conSigno = false) => (conSigno && v > 0 ? '+' : '') + num(v, dec) + NB + '%';

/** «1.234,56 €» → ['1.234', ',56 €'] para el número grande del panel. */
export function partes(v) {
  const t = eur(v);
  const i = t.lastIndexOf(',');
  return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i)];
}

// Fechas siempre locales: «2026-12-16» se lee como medianoche de aquí, no como UTC.
export function fechaISO(s) {
  if (!s || typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
export function aISO(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function hoy() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
export const masDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const diasEntre = (a, b) => Math.round((b - a) / 864e5);
export const corta = (d) => d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3);
export const larga = (d) => DIAS[d.getDay()][0].toUpperCase() + DIAS[d.getDay()].slice(1) + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
/** «mié 30» o, con el mes, «mié 30 dic». */
export const diaSemana = (d, conMes = false) => DIAS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + (conMes ? ' ' + MESES[d.getMonth()].slice(0, 3) : '');

/** «2026-07» → «julio», «jul» o «j». */
export function mesNombre(ym, forma = 'larga') {
  const m = Number(String(ym).slice(5, 7)) - 1;
  const n = MESES[m] || ym;
  return forma === 'corta' ? n.slice(0, 3) : forma === 'letra' ? n[0] : n;
}
export const mesYAno = (ym) => mesNombre(ym) + ' ' + String(ym).slice(0, 4);
export const mayus = (t) => t ? t[0].toUpperCase() + t.slice(1) : t;

export function relativo(dias) {
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return 'En ' + dias + ' días';
}

/** Lee «12,5», «12.5» o «1.234,56» como número; NaN si no es un número. */
export function leerNumero(t) {
  let x = String(t ?? '').trim().replace(/\s|€/g, '');
  if (!x) return NaN;
  if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : NaN;
}

export function slug(t) {
  return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
}
