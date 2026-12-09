// Modo día y noche. Por defecto sigue el de Claude (data-theme en <html>) o, sin él, el del sistema.
// Si eliges uno, se guarda en este dispositivo y manda sobre los demás: todos los colores son light-dark(),
// así que basta con fijar color-scheme en la raíz.
const CLAVE = 'kura.tema'; // 'claro' | 'oscuro'; sin valor, automático
const raiz = document.documentElement;
const sistema = matchMedia('(prefers-color-scheme: dark)');
const oyentes = new Set();
let pref = leer();

function leer() {
  try {
    const v = localStorage.getItem(CLAVE);
    return v === 'claro' || v === 'oscuro' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/** 'auto', 'claro' u 'oscuro'. */
export const preferencia = () => pref;

/** El modo que se ve ahora: 'claro' u 'oscuro'. */
export function efectivo() {
  if (pref !== 'auto') return pref;
  if (raiz.dataset.theme === 'dark') return 'oscuro';
  if (raiz.dataset.theme === 'light') return 'claro';
  return sistema.matches ? 'oscuro' : 'claro';
}

export function elegir(p) {
  pref = p === 'claro' || p === 'oscuro' ? p : 'auto';
  try {
    if (pref === 'auto') localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, pref);
  } catch { /* sin almacenamiento: dura hasta cerrar la app */ }
  aplicar();
}

export const alternar = () => elegir(efectivo() === 'oscuro' ? 'claro' : 'oscuro');

export function alCambiarTema(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

function aplicar() {
  raiz.style.colorScheme = pref === 'oscuro' ? 'dark' : pref === 'claro' ? 'light' : '';
  const ef = efectivo();
  if (raiz.dataset.temaEf === ef) return;
  raiz.dataset.temaEf = ef;
  for (const fn of oyentes) fn(ef);
}

/** Aplica el modo guardado y sigue los cambios del tema de Claude y del sistema. */
export function iniciarTema() {
  aplicar();
  new MutationObserver(aplicar).observe(raiz, { attributes: true, attributeFilter: ['data-theme'] });
  sistema.addEventListener?.('change', aplicar);
}
