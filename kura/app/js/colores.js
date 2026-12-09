// Paletas de los gráficos, cada color con su versión clara y oscura (light-dark), y el texto que va encima.
const ld = (claro, oscuro) => `light-dark(${claro},${oscuro})`;

/** Del tono más fuerte al más suave: el primero es la pieza más grande. */
export const LILAS = [ld('#2A1F7A', '#D9D3FF'), ld('#4D3FC0', '#B5A9FF'), ld('#7464E6', '#8F82F0'), ld('#9A8EF5', '#6C5FC7'), ld('#C4BBFF', '#4A3F8F')];
export const AZULES = [ld('#12336B', '#D6E8FF'), ld('#1F4D99', '#A8CBFF'), ld('#3468C2', '#7EA4E8'), ld('#5585DA', '#5585DA'), ld('#7EA4E8', '#35558A'), ld('#A9C4F2', '#25406E')];
export const MELOCOTON = [ld('#6B2A12', '#FFC9AE'), ld('#C4532A', '#F08A5D'), ld('#F08A5D', '#C4532A'), ld('#F7B08F', '#8A4A30'), ld('#FBD0BA', '#6B3420')];

/** Texto legible sobre el tramo i de una paleta (los tres primeros son fuertes en claro y suaves en oscuro). */
export const textoSobre = (i, oscuro) => (i < 3 ? ld('#FFFFFF', '#1C1B22') : ld(oscuro, '#FFFFFF'));

export const pick = (paleta, i) => paleta[Math.min(i, paleta.length - 1)];
