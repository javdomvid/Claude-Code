// App de escritorio (Windows y Mac): con la capacidad desktop, KURA. se instala desde la app de Claude y tiene su
// propia ventana y su icono. Fuera de esa ventana, claude.use('desktop') solo trae `install`, que usa el botón de
// Ajustes; dentro trae también `window` y `app.dock`, con los que se pone el icono y el tamaño. No pide permisos.

const VENTANA = { width: 1100, height: 820, minWidth: 360, minHeight: 480 };
let desk = null;
let pedido = null;

function escritorio() {
  pedido ||= (window.claude?.use ? window.claude.use('desktop') : Promise.resolve(null))
    .then((d) => (desk = d || null), () => null);
  return pedido;
}

/** En la ventana de la app instalada: su icono y su tamaño. En cualquier otro sitio no hace nada. */
export async function iniciarEscritorio() {
  const d = await escritorio();
  if (!d?.app?.dock) return;
  d.app.dock.setIcon(icono()).catch(() => {});
  // Siempre las mismas opciones: si cambiaran en cada carga, la ventana se rehace y recarga sin fin.
  d.window?.setOptions(VENTANA).catch(() => {});
}

/** 'app' (ya estás en la app instalada), 'available', 'installed' o 'unavailable'. */
export async function estadoEscritorio() {
  const d = await escritorio();
  if (d?.app?.dock) return 'app';
  try {
    return (await d?.install?.state()) || 'unavailable';
  } catch {
    return 'unavailable';
  }
}

// Hay que llamarlas en el mismo clic, sin esperar antes a nada: sin un clic, Claude no deja instalar ni abrir.
export const instalar = () => (desk?.install ? desk.install.request() : Promise.resolve('unavailable'));
export const abrirApp = () => (desk?.install?.open ? desk.install.open() : Promise.resolve('unavailable'));
export const puedeAbrir = () => !!desk?.install?.open;

/** El icono: la K de KURA. en blanco y su punto en lima, sobre el índigo nocturno del panel principal. */
export function icono() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.beginPath();
  if (g.roundRect) g.roundRect(8, 8, 240, 240, 60); else g.rect(8, 8, 240, 240);
  g.fillStyle = '#17142B';
  g.fill();
  const brillo = g.createRadialGradient(236, 20, 0, 236, 20, 250);
  brillo.addColorStop(0, 'rgba(55,48,200,.8)');
  brillo.addColorStop(1, 'rgba(55,48,200,0)');
  g.fillStyle = brillo;
  g.fill();
  g.strokeStyle = '#FFFFFF';
  g.lineWidth = 32;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(76, 66); g.lineTo(76, 190);
  g.moveTo(160, 66); g.lineTo(84, 138);
  g.moveTo(108, 116); g.lineTo(160, 190);
  g.stroke();
  g.fillStyle = '#D6F56B';
  g.beginPath();
  g.arc(200, 186, 19, 0, Math.PI * 2);
  g.fill();
  return c.toDataURL('image/png');
}
