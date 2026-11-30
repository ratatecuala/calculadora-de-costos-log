/**
 * Adaptador de HOST para comprobar, antes del teléfono, que el módulo de ensayo
 * (`src/ensayo-android/a89.ts`) reproduce las mismas observaciones que el adaptador de Codex.
 * Carga el módulo por Vite SSR con la misma instrumentación de conteo que el build de ensayo.
 * Uso: python docs/casos-dorados-a89/aceptar.py scripts/android-a1/adaptador-host.mjs
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const firmas = new Map([['/engine/measures.ts', 'computeMeasures'], ['/engine/modalidad.ts', 'calcularModalidad']]);
const vite = await createServer({ logLevel: 'error', server: { middlewareMode: true, watch: null, hmr: false },
  plugins: [{ name: 'contar', enforce: 'pre', transform(code, id) {
    const e = [...firmas].find(([r]) => id.endsWith(r)); if (!e) return;
    const patron = new RegExp('(export function ' + e[1] + '\\([^)]*\\)[^{]*\\{)');
    if (!patron.test(code)) throw Error('Falta instrumentación de ' + e[1]);
    return code.replace(patron, '$1\nif(globalThis.__observadorA89?.activa) globalThis.__observadorA89.llamadas++;');
  } }] });
let m;
try { m = await vite.ssrLoadModule('/src/ensayo-android/a89.ts'); } finally { await vite.close(); }

export const evaluar = (caso, comunes) => m.evaluar(caso, comunes);
export const abrirHistorico = (archivo) => m.abrirHistorico(readFileSync(archivo, 'utf8'));
export function iniciarSesion(inicial, caso, comunes) {
  const id = m.iniciarSesion(inicial, caso, comunes);
  return { elegirModalidad: (x) => m.accionSesion(id, 'elegirModalidad', x), confirmarPrecio: () => m.accionSesion(id, 'confirmarPrecio'), observar: () => m.accionSesion(id, 'observar') };
}
