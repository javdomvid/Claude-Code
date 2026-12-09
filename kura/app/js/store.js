// Estado de la app y conexión con la base de datos del artifact (capability db).
import { aISO, hoy } from './format.js';

const COLECCIONES = ['suscripciones', 'avisos', 'nominas', 'posiciones', 'historial', 'movimientos'];
const DOCS = { meta: 'app/meta', ajustes: 'app/ajustes' };

export const estado = {
  fase: 'cargando', // cargando | lento | listo | sin-db | error
  error: '',
  datos: Object.fromEntries(COLECCIONES.map((c) => [c, []])),
  meta: null,
  ajustes: null,
  recibido: false, // ya llegó cada colección al menos una vez, aunque sea de la caché
  quotes: {},
  fx: null,
  mercado: { fase: 'parado', texto: '', desde: 0 }
};

let db = null;
const oyentes = new Set();
let pendiente = false;

export function alCambiar(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

/** Agrupa los cambios de un mismo fotograma en un solo repintado. */
export function avisar() {
  if (pendiente) return;
  pendiente = true;
  requestAnimationFrame(() => {
    pendiente = false;
    for (const fn of oyentes) fn(estado);
  });
}

export async function conectar() {
  const confirmados = new Set();
  const llegados = new Set();
  const total = COLECCIONES.length + Object.keys(DOCS).length;
  // Si en 10 s no contesta la base de datos, se dice; la suscripción sigue esperando.
  const reloj = setTimeout(() => {
    if (estado.fase === 'cargando') { estado.fase = 'lento'; avisar(); }
  }, 10000);
  const llega = (clave, meta) => {
    // Se pinta cuando ha llegado todo al menos una vez (aunque sea de la caché), para no enseñar cuentas a medias.
    llegados.add(clave);
    estado.recibido = llegados.size === total;
    if (!meta?.fromCache) confirmados.add(clave);
    if (confirmados.size === total && estado.fase !== 'listo') {
      clearTimeout(reloj);
      estado.fase = 'listo';
    }
    avisar();
  };
  const fallo = (e) => {
    clearTimeout(reloj);
    estado.fase = 'error';
    estado.error = e?.code || 'unavailable';
    avisar();
  };
  try {
    db = window.claude?.use ? await window.claude.use('db') : null;
  } catch {
    db = null;
  }
  if (!db) {
    clearTimeout(reloj);
    estado.fase = 'sin-db';
    avisar();
    return;
  }
  for (const c of COLECCIONES) {
    db.collection(c).onSnapshot((snap) => {
      estado.datos[c] = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      llega(c, snap.metadata);
    }, fallo);
  }
  for (const [k, ruta] of Object.entries(DOCS)) {
    db.doc(ruta).onSnapshot((snap) => {
      estado[k] = snap.exists ? snap.data() : null;
      llega(k, snap.metadata);
    }, fallo);
  }
}

const sello = () => ({ fuente: 'app', fecha: aISO(hoy()) });

/** Crea un documento nuevo (falla si no hay base de datos). */
export async function crear(col, id, datos) {
  if (!db) throw { code: 'sin-db' };
  await db.doc(col + '/' + id).set({ ...datos, origen: sello() });
}

/** Cambia solo los campos dados de un documento que ya existe. */
export async function cambiar(col, id, cambios) {
  if (!db) throw { code: 'sin-db' };
  await db.doc(col + '/' + id).update({ ...cambios, editado: sello() });
}

/** Vuelve a dejar un documento tal y como estaba (para deshacer un borrado). */
export async function restaurar(col, id, datos) {
  if (!db) throw { code: 'sin-db' };
  await db.doc(col + '/' + id).set(datos);
}

export async function borrar(col, id) {
  if (!db) throw { code: 'sin-db' };
  await db.doc(col + '/' + id).delete();
}

/** Ajustes de la app: se crean la primera vez que se guardan. */
export async function guardarAjustes(cambios) {
  if (!db) throw { code: 'sin-db' };
  const ref = db.doc(DOCS.ajustes);
  if (estado.ajustes) await ref.update(cambios);
  else await ref.set({ ...cambios });
}

export function mensajeError(e) {
  const c = e?.code;
  if (c === 'sin-db') return 'No hay conexión con tus datos en esta vista.';
  if (c === 'invalid_argument') return 'No se ha podido guardar: puede que no tengas permiso para cambiar estos datos.';
  if (c === 'quota_exceeded') return 'La base de datos está llena; no se ha guardado.';
  if (c === 'resource_exhausted') return 'Demasiados cambios seguidos. Espera un momento y vuelve a intentarlo.';
  return 'No se ha podido guardar. Vuelve a intentarlo en un momento.';
}

/** Todo lo guardado, para la copia de seguridad. */
export function copia() {
  return { app: 'KURA.', esquema: estado.meta?.esquema ?? 1, fecha: aISO(hoy()), meta: estado.meta, ajustes: estado.ajustes, ...estado.datos };
}
