// Cálculos puros: no tocan el DOM ni la base de datos, así se pueden probar solos.
import { fechaISO, aISO, masDias, diasEntre, corta, diaSemana, relativo, eurRedondo } from './format.js';

export const CICLOS = { mes: 'Cada mes', 'año': 'Cada año', '4 semanas': 'Cada 4 semanas', trimestre: 'Cada trimestre', semana: 'Cada semana' };
export const SUFIJO = { mes: '/mes', 'año': '/año', '4 semanas': '/4 sem.', trimestre: '/trim.', semana: '/sem.' };
const FACTOR = { mes: 1, 'año': 1 / 12, '4 semanas': 13 / 12, trimestre: 1 / 3, semana: 52 / 12 };
export const GRUPOS = { plataformas: 'Plataformas', vida: 'Vida adulta' };
export const ESTADOS = { activa: 'Activa', pausada: 'Pausada', cancelada: 'Cancelada', bloqueada: 'Bloqueada' };

const suma = (xs) => xs.reduce((a, b) => a + (Number(b) || 0), 0);
export const mensual = (s) => (Number(s.importe) || 0) * (FACTOR[s.ciclo] ?? 1);
export const activas = (subs, grupo) => subs.filter((s) => s.estado === 'activa' && (!grupo || s.grupo === grupo));
const porMes = (a, b) => String(a.mes).localeCompare(String(b.mes));

/** Lo libre al mes: nómina media menos vida adulta y plataformas (en su equivalente mensual). */
export function resumen(subs, nominas) {
  const vida = suma(activas(subs, 'vida').map(mensual));
  const plat = suma(activas(subs, 'plataformas').map(mensual));
  const ns = nominas.filter((n) => Number(n.neto) > 0);
  const media = ns.length ? suma(ns.map((n) => n.neto)) / ns.length : 0;
  const libre = media - vida - plat;
  return { vida, plat, media, libre, nNominas: ns.length, nEstimadas: ns.filter((n) => n.estado !== 'real').length, peso: (v) => (media ? v / media : 0) };
}

/** Suma un ciclo a una fecha. En los mensuales se respeta el día original (31 → último día del mes). */
export function sumarCiclo(d, ciclo, dia) {
  if (ciclo === 'año') return new Date(d.getFullYear() + 1, d.getMonth(), Math.min(dia, finDeMes(d.getFullYear() + 1, d.getMonth())));
  if (ciclo === '4 semanas') return masDias(d, 28);
  if (ciclo === 'semana') return masDias(d, 7);
  const salto = ciclo === 'trimestre' ? 3 : 1;
  const y = d.getFullYear(), m = d.getMonth() + salto;
  return new Date(y, m, Math.min(dia, finDeMes(y, m)));
}
const finDeMes = (y, m) => new Date(y, m + 1, 0).getDate();

/**
 * Día en que llega la nómina del mes m (0-11; vale fuera de rango, como en Date): el día `dia`, el 30 por
 * defecto (en febrero, el último). Si cae en sábado o domingo, llega el viernes de antes. Si cae en lunes
 * puede adelantarse al viernes: ese viernes va en `antes`.
 */
export function diaDeCobro(y, m, dia = 30) {
  const d = new Date(y, m, Math.min(dia, finDeMes(y, m)));
  const semana = d.getDay();
  if (semana === 6) return { fecha: masDias(d, -1), antes: null };
  if (semana === 0) return { fecha: masDias(d, -2), antes: null };
  return { fecha: d, antes: semana === 1 ? masDias(d, -3) : null };
}

/**
 * La barra del mes: cuánto falta para la próxima nómina (si la de este mes ya llegó, la del siguiente) y
 * cuánto mes llevas. hecho va de 0 a 1 y cuenta hoy a medias, igual que la marca de hoy en la barra.
 * dia: el de app/ajustes.diaCobro si lo hay; si no, el 30.
 */
export function cuentaAtras(hoyD, dia) {
  dia = Number(dia) || 30;
  const y = hoyD.getFullYear(), m = hoyD.getMonth();
  const deEste = diaDeCobro(y, m, dia);
  const siguiente = deEste.fecha < hoyD;
  const c = siguiente ? diaDeCobro(y, m + 1, dia) : deEste;
  const largo = finDeMes(y, m);
  return {
    fecha: c.fecha, antes: c.antes, dias: diasEntre(hoyD, c.fecha),
    // El viernes que ya pasó no cuenta: si la nómina no llegó entonces, llega el lunes.
    diasAntes: c.antes && c.antes >= hoyD ? diasEntre(hoyD, c.antes) : null,
    mes: aISO(new Date(y, m + (siguiente ? 1 : 0), 1)).slice(0, 7),
    deEste, largo, diasFin: largo - hoyD.getDate(), hecho: (hoyD.getDate() - 0.5) / largo
  };
}

/** «Hoy», «Mañana», «En 21 días»; con viernes posible, «En 17–20 días» o «Mañana o el lunes». */
export function cuandoCobras(c) {
  if (c.diasAntes == null) return relativo(c.dias);
  if (c.diasAntes >= 2) return 'En ' + c.diasAntes + '–' + c.dias + ' días';
  return relativo(c.diasAntes) + ' o el lunes';
}

/** «mié 30», «vie 27 o lun 30» o, si es el mes que viene, «vie 29 ene». */
export function diaCobroTexto(c, hoyD) {
  const otroMes = c.fecha.getMonth() !== hoyD.getMonth();
  return (c.antes ? diaSemana(c.antes) + ' o ' : '') + diaSemana(c.fecha, otroMes);
}

/** Cobros entre hoy y hoy + dias, adelantando por su ciclo las fechas que ya pasaron. */
export function proximos(subs, hoy, dias) {
  const fin = masDias(hoy, dias);
  const out = [];
  for (const s of activas(subs)) {
    let f = fechaISO(s.proximo);
    if (!f) continue;
    const dia = f.getDate();
    for (let i = 0; f < hoy && i < 600; i++) f = sumarCiclo(f, s.ciclo, dia);
    for (let i = 0; f <= fin && i < 60; i++) {
      out.push({ s, fecha: f, dias: diasEntre(hoy, f), urgente: s.prioridad === 'alta' });
      f = sumarCiclo(f, s.ciclo, dia);
    }
  }
  return out.sort((a, b) => a.fecha - b.fecha || (b.s.importe || 0) - (a.s.importe || 0));
}

/** Gasto en plataformas de cada mes según los extractos (la vida adulta va aparte). */
export function gastoPorMes(movs) {
  const g = {};
  for (const m of movs) if (m.grupo !== 'vida') g[m.mes] = (g[m.mes] || 0) + (Number(m.importe) || 0);
  return g;
}

/** Los últimos n meses con extracto, del más antiguo al más reciente. */
export function ultimosMeses(movs, n = 12) {
  return [...new Set(movs.map((m) => m.mes))].sort().slice(-n);
}

/** Libre de cada mes con nómina: neto − vida adulta − lo pagado en plataformas ese mes. */
export function libresPorMes(nominas, movs, vidaMensual, n = 12) {
  const g = gastoPorMes(movs);
  return nominas.filter((x) => Number(x.neto) > 0).sort(porMes).slice(-n).map((x) => ({
    mes: x.mes, neto: x.neto, gasto: g[x.mes] || 0, libre: x.neto - vidaMensual - (g[x.mes] || 0), estimada: x.estado !== 'real'
  }));
}

/** Cargos del extracto que no encajan con ninguna suscripción y que aún no has revisado. */
export function sueltos(movs, meses) {
  const lista = movs.filter((m) => !m.suscripcion && !m.revisado && meses.includes(m.mes));
  const porMesTotal = meses.map((mes) => suma(lista.filter((m) => m.mes === mes).map((m) => m.importe)));
  return { lista: lista.sort((a, b) => String(b.mes).localeCompare(String(a.mes))), total: suma(lista.map((m) => m.importe)), porMes: porMesTotal };
}

/** Ideas de ahorro abiertas, de más a menos ahorro. */
export function ideas(avisos) {
  const xs = avisos.filter((a) => a.tipo === 'ahorro' && a.estado === 'abierto' && Number(a.ahorroAnual) > 0)
    .sort((a, b) => b.ahorroAnual - a.ahorroAnual);
  return { lista: xs, total: suma(xs.map((a) => a.ahorroAnual)) };
}

/** Lo urgente: una suscripción activa con prioridad alta y su aviso abierto, si lo hay. */
export function urgente(subs, avisos) {
  const s = activas(subs).find((x) => x.prioridad === 'alta');
  if (!s) return null;
  const aviso = avisos.find((a) => a.suscripcion === s.id && a.estado === 'abierto') || null;
  return { s, aviso };
}

/**
 * Tarjetas del carrusel de la Home, en orden: lo urgente, las ideas de ahorro (de más a menos),
 * los avisos y preguntas, los consejos sin cifra y las tareas pendientes de cada suscripción.
 * tipo: urgente | ahorro | aviso (decide el color).
 */
export function avisosHome(subs, avisos, hoyD) {
  const abiertos = avisos.filter((a) => a.estado === 'abierto');
  const porId = Object.fromEntries(subs.map((s) => [s.id, s]));
  const usados = new Set();
  const out = [];
  for (const s of activas(subs).filter((x) => x.prioridad === 'alta')) {
    const a = abiertos.find((x) => x.suscripcion === s.id) || null;
    if (a) usados.add(a.id);
    const f = fechaISO(s.proximo);
    const limite = f && f >= hoyD ? 'antes del ' + corta(masDias(f, -1)) : '';
    out.push({ id: 'u-' + s.id, tipo: 'urgente', kick: ['Urgente', limite].filter(Boolean).join(' · '), titulo: a?.titulo || s.alerta || s.nombre,
      texto: a?.texto || s.accion || '', ahorro: Number(a?.ahorroAnual) || 0, sub: s, aviso: a });
  }
  const orden = (a) => (a.tipo === 'ahorro' && a.ahorroAnual > 0 ? 0 : a.tipo === 'aviso' ? 1 : a.tipo === 'pregunta' ? 2 : 3);
  const resto = abiertos.filter((a) => !usados.has(a.id)).sort((a, b) => orden(a) - orden(b) || (b.ahorroAnual || 0) - (a.ahorroAnual || 0));
  for (const a of resto) {
    const conCifra = a.tipo === 'ahorro' && a.ahorroAnual > 0;
    const kick = conCifra ? 'Ahorro · unos ' + eurRedondo(Math.round(a.ahorroAnual)) + '/año' : a.tipo === 'aviso' ? 'Por revisar' : a.tipo === 'pregunta' ? 'Pregunta' : 'Consejo';
    out.push({ id: 'a-' + a.id, tipo: conCifra ? 'ahorro' : 'aviso', kick, titulo: a.titulo, texto: a.texto || '', ahorro: Number(a.ahorroAnual) || 0, sub: porId[a.suscripcion] || null, aviso: a });
  }
  for (const s of activas(subs).filter((x) => x.accion && x.prioridad !== 'alta' && !abiertos.some((a) => a.suscripcion === x.id))) {
    out.push({ id: 't-' + s.id, tipo: 'aviso', kick: 'Por hacer · ' + s.nombre, titulo: s.accion, texto: s.nota || '', ahorro: 0, sub: s, aviso: null, tarea: true });
  }
  return out;
}

/** Pasa «Pasos: 1) … 2) …» a una lista; si no hay pasos, devuelve el texto como único paso. */
export function pasos(texto) {
  const t = String(texto || '').replace(/^\s*Pasos:\s*/i, '');
  const partes = t.split(/\s*\d\)\s+/).map((x) => x.trim()).filter(Boolean);
  return partes.length ? partes : [];
}

/**
 * Cartera con precios en vivo cuando los hay. quotes: {simbolo: {precio}}; fx: {usdEur}.
 * Sin precio de hoy se usa el último valor guardado.
 */
export function cartera(posiciones, quotes = {}, fx = null) {
  const filas = posiciones.map((p) => {
    const q = quotes[p.simbolo];
    const tasa = p.moneda === 'USD' ? fx?.usdEur : 1;
    const vivo = !!(q && q.precio > 0 && tasa && Number(p.unidades) > 0);
    const valor = vivo ? p.unidades * q.precio * tasa : Number(p.valor) || 0;
    const invertido = Number(p.invertido) || 0;
    const gan = valor - invertido;
    return { ...p, valor, guardado: Number(p.valor) || 0, vivo, q: q || null, gan, pct: invertido ? gan / invertido * 100 : 0 };
  }).sort((a, b) => b.valor - a.valor);
  const valor = suma(filas.map((f) => f.valor));
  const invertido = suma(filas.map((f) => f.invertido));
  return { filas, valor, invertido, gan: valor - invertido, pct: invertido ? (valor - invertido) / invertido * 100 : 0, enVivo: filas.some((f) => f.vivo) };
}
