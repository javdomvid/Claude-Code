// Arranque: conecta los datos, enruta por #pantalla, pinta y gestiona las barras flotantes (buscador, modo día/noche,
// secciones) y el botón de añadir.
import { estado, alCambiar, conectar } from './store.js';
import { iniciarMercado, sincronizar } from './market.js';
import { cerrarHoja, hayHoja } from './sheet.js';
import { estadoCarga } from './ui.js';
import { inicio } from './screens/home.js';
import { plataformas, vida } from './screens/gastos.js';
import { nominas } from './screens/nominas.js';
import { inversiones } from './screens/inversiones.js';
import { ajustes } from './screens/ajustes.js';
import { montarBuscador } from './search.js';
import { iniciarTema, alCambiarTema, alternar, efectivo } from './tema.js';
import { pasarDocumento } from './avisos.js';
import { hoy } from './format.js';
import { iniciarEscritorio } from './escritorio.js';
import { editarSuscripcion, editarNomina, editarPosicion } from './editors.js';

const PANTALLAS = { inicio, plataformas, vida, nominas, inversiones, ajustes };
const CLAVE_ABIERTAS = 'kura.abiertas';
const vista = document.getElementById('vista');

// Estado de la interfaz de cada pantalla (no se guarda en la base de datos).
const ui = {
  inicio: { anual: false, abiertas: new Set(leerAbiertas()), recien: null, aviso: 0 },
  plataformas: {}, vida: {}, nominas: {}, inversiones: {}, ajustes: {}
};

const ctx = {
  repintar: () => pintar(false),
  recordar: () => { try { localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify([...ui.inicio.abiertas])); } catch { /* sin almacenamiento */ } }
};

function leerAbiertas() {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_ABIERTAS));
    if (Array.isArray(v)) return v;
  } catch { /* sin almacenamiento */ }
  return ['prox'];
}

const rutaActual = () => (PANTALLAS[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio');

let habiaDatos = false;
let aplazado = false;

/** Pinta la pantalla actual. Conserva el desplazamiento de los carruseles y el foco. */
function pintar(animar) {
  const activo = document.activeElement;
  // No se repinta debajo de alguien que está escribiendo: se espera a que salga del campo.
  if (!animar && vista.contains(activo) && activo.matches('input, textarea, select')) {
    if (!aplazado) {
      aplazado = true;
      activo.addEventListener('blur', () => { aplazado = false; pintar(false); }, { once: true });
    }
    return;
  }
  const r = rutaActual();
  const guardado = {};
  for (const el of vista.querySelectorAll('[data-keep]')) guardado[el.dataset.keep] = el.scrollLeft;
  const foco = activo?.closest?.('[data-fk]')?.dataset.fk;
  const hayDatos = estado.recibido;
  const nodos = hayDatos ? PANTALLAS[r](estado, ui[r], ctx) : [estadoCarga(estado)];
  vista.classList.toggle('anim', !!animar || (hayDatos && !habiaDatos));
  habiaDatos = hayDatos;
  vista.replaceChildren(...[nodos].flat(Infinity).filter(Boolean));
  for (const el of vista.querySelectorAll('[data-keep]')) {
    if (guardado[el.dataset.keep] != null) el.scrollLeft = guardado[el.dataset.keep];
  }
  if (foco) vista.querySelector('[data-fk="' + CSS.escape(foco) + '"]')?.focus({ preventScroll: true });
  for (const b of document.querySelectorAll('.nav [data-ruta]')) {
    if (b.dataset.ruta === r) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  // El botón de ajustes lleva tu inicial cuando la app sabe tu nombre.
  const inicial = estado.ajustes?.nombre?.trim()?.[0]?.toUpperCase();
  const perfil = document.getElementById('perfil');
  if (inicial && perfil.dataset.inicial !== inicial) {
    perfil.dataset.inicial = inicial;
    perfil.textContent = inicial;
  }
}

let mercadoListo = false;
alCambiar(() => {
  if (estado.recibido && !mercadoListo) {
    mercadoListo = true;
    iniciarMercado();
  } else if (mercadoListo) sincronizar();
  pintar(false);
});

window.addEventListener('hashchange', () => {
  cerrarMenu();
  if (hayHoja()) cerrarHoja(true);
  window.scrollTo(0, 0);
  pintar(true);
  vista.focus({ preventScroll: true });
});

// Barra de abajo: secciones
for (const b of document.querySelectorAll('.nav [data-ruta]')) {
  b.addEventListener('click', () => {
    const r = b.dataset.ruta;
    if (rutaActual() === r) window.scrollTo({ top: 0, behavior: 'smooth' });
    else location.hash = r;
  });
}
document.getElementById('perfil').addEventListener('click', () => { location.hash = 'ajustes'; });

// Barra de arriba: buscador en línea y modo día/noche
montarBuscador();
const tema = document.getElementById('tema');
const marcarTema = () => tema.setAttribute('aria-pressed', String(efectivo() === 'oscuro'));
tema.addEventListener('click', alternar);
iniciarTema();
marcarTema();
alCambiarTema(() => { marcarTema(); pintar(false); });

// Botón de añadir con su menú
const fab = document.getElementById('fab');
const menu = document.getElementById('fab-menu');
const ACCIONES = {
  plataforma: () => editarSuscripcion(null, 'plataformas'),
  vida: () => editarSuscripcion(null, 'vida'),
  nomina: () => editarNomina(null),
  inversion: () => editarPosicion(null),
  documento: () => pasarDocumento()
};
function cerrarMenu() {
  if (menu.hidden) return;
  menu.hidden = true;
  fab.setAttribute('aria-expanded', 'false');
}
fab.addEventListener('click', (e) => {
  e.stopPropagation();
  const abrir = menu.hidden;
  menu.hidden = !abrir;
  fab.setAttribute('aria-expanded', String(abrir));
  if (abrir) menu.querySelector('button')?.focus();
});
for (const b of menu.querySelectorAll('[data-accion]')) {
  b.addEventListener('click', () => { cerrarMenu(); ACCIONES[b.dataset.accion](); });
}
document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) cerrarMenu(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !menu.hidden) { cerrarMenu(); fab.focus(); }
});

// Al cambiar de día se repinta (cuenta atrás de la nómina, próximos cobros, «hoy»), con la app abierta a
// medianoche o al volver a ella.
let dia = hoy().getTime();
function mirarDia() {
  const d = hoy().getTime();
  if (d !== dia) { dia = d; pintar(false); }
}
function esperarMedianoche() {
  const ahora = new Date();
  setTimeout(() => { mirarDia(); esperarMedianoche(); }, new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 0, 0, 5) - ahora);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) mirarDia(); });
esperarMedianoche();

pintar(true);
conectar();
iniciarEscritorio();
