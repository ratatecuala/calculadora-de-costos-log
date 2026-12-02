#!/usr/bin/env node
/**
 * A1-01/A1-06 (A-97): prueba que el árbol de la APK conserva sin cambios el código congelado.
 * Compara el blob de git de cada archivo con su original en:
 *   - #65 `3dfd932`: motor, sesión, lectores históricos, snapshot, casos dorados de #59 y adaptador de host;
 *   - #57 `751b718`: herramienta de medición y contrato de campo (salvo los archivos de plataforma de A1).
 * Uso: node scripts/android-a1/verificar-bases.mjs   (código de salida 0 = todo idéntico)
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const A89 = '3dfd932835c6b91c370b389254e3375b48c1516b';
const MEDICION = '751b7184fcc7b1690514963ca3ff4d79a4cb3e6c';
/** Archivos de medición que A1 cambia a propósito (plataforma nativa); todo lo demás debe ser idéntico. */
const CAMBIOS_A1 = new Set(['src/medicion/main.tsx', 'src/medicion/ui.tsx', 'src/medicion/App.tsx', 'src/medicion/pantallas/Alta.tsx', 'src/medicion/medicion.css', 'src/medicion/plataforma.ts', 'src/medicion/atras.ts']);
/** Correcciones posteriores a las APK de A1 (hallazgos de Codex, encargo del propietario del 01-12-2026):
 *  importación de respaldo con almacenamiento insuficiente. Atrás nativo ya estaba en CAMBIOS_A1. */
const CORRECCIONES_A1 = new Set(['src/medicion/almacen.ts', 'src/medicion/pantallas/Respaldo.tsx']);

/** A-98: única excepción en #57. `src/shared/campo/huella.js` puede diferir SOLO en el SHA-256 de
 *  `VERSION_MOTOR`, que debe ser la identidad real del motor calculada como la CLI de #55
 *  (`scripts/campo/archivo.js#versionMotor`). La etiqueta y todo el resto del archivo, idénticos. */
const HUELLA = 'src/shared/campo/huella.js';
const ARCHIVOS_MOTOR = ['engine/inputs.ts', 'engine/measures.ts', 'engine/rounding.ts', 'engine/types.ts'];
/** A-99: segunda excepción en #57, por Zod 4. `src/medicion/repositorio.ts` puede diferir SOLO en estas dos
 *  líneas (`z.record` con clave explícita); el resto del archivo debe ser idéntico byte a byte. */
const REPOSITORIO = 'src/medicion/repositorio.ts';
const CAMBIOS_ZOD4 = [
  ['    datos: z.record(z.unknown()),', '    datos: z.record(z.string(), z.unknown()),'],
  ['        procedencia: z.record(procedenciaSchema),', '        procedencia: z.record(z.string(), procedenciaSchema),'],
];

function git(...args) {
  const resultado = spawnSync('git', args, { encoding: 'utf8' });
  if (resultado.error || resultado.status !== 0) {
    throw new Error(`Git no pudo comprobar la referencia o archivo (${args.join(' ')}): ${resultado.error?.message ?? resultado.stderr.trim()}`);
  }
  return resultado;
}
const archivos = (rev, ...rutas) => git('ls-tree', '-r', '--name-only', rev, '--', ...rutas).stdout.split('\n').filter(Boolean);
const blob = (rev, ruta) => git('rev-parse', `${rev}:${ruta}`).stdout.trim();
const local = (ruta) => git('hash-object', ruta).stdout.trim();

let fallas = 0;
function cotejar(rev, rutas, excluir = new Set()) {
  let n = 0;
  for (const ruta of archivos(rev, ...rutas)) {
    if (excluir.has(ruta)) continue;
    n++;
    if (blob(rev, ruta) !== local(ruta)) { fallas++; console.log(`✖ distinto de ${rev.slice(0, 7)}: ${ruta}`); }
  }
  if (!n) throw new Error(`Sin archivos cotejados para la base ${rev}`);
  return n;
}
const nA89 = cotejar(A89, ['src/engine', 'src/web/session.ts', 'src/web/storage.ts', 'src/shared/snapshot.ts', 'src/shared/modalidad.ts', 'docs/casos-dorados-a89', 'scripts/aceptacion-a89']);
const nMed = cotejar(MEDICION, ['src/medicion', 'src/shared/campo'], new Set([...CAMBIOS_A1, ...CORRECCIONES_A1, HUELLA, REPOSITORIO]));

// Excepción A-98, comprobada línea a línea.
{
  const fuente = (p) => readFileSync(`src/${p}`, 'utf8').replace(/\r\n/g, '\n');
  const real = createHash('sha256').update(JSON.stringify(ARCHIVOS_MOTOR.map((p) => [p, fuente(p)]))).digest('hex');
  const etiqueta = fuente('web/jobs.ts').match(/^export const ENGINE_VERSION = '([^']+)';/m)?.[1];
  const original = git('show', `${MEDICION}:${HUELLA}`).stdout.replace(/\r\n/g, '\n');
  const actual = readFileSync(HUELLA, 'utf8').replace(/\r\n/g, '\n');
  const patron = /^export const VERSION_MOTOR=Object\.freeze\(\{etiqueta:'([^']+)',sha256:'([0-9a-f]{64})'\}\);$/m;
  const [lo, la] = [original.match(patron), actual.match(patron)];
  const ok = lo && la && la[1] === lo[1] && la[1] === etiqueta && la[2] === real
    && actual.replace(patron, '') === original.replace(patron, '');
  if (!ok) { fallas++; console.log(`✖ ${HUELLA}: solo se admite cambiar el SHA-256 de VERSION_MOTOR a la identidad real (${real})`); }
  else console.log(`✔ ${HUELLA}: única diferencia con #57 = SHA-256 de VERSION_MOTOR → identidad real del motor (${etiqueta}, ${real.slice(0, 12)}…)`);
}
// Excepción A-99, comprobada sustituyendo exactamente las dos líneas autorizadas sobre el original de #57.
{
  const original = git('show', `${MEDICION}:${REPOSITORIO}`).stdout.replace(/\r\n/g, '\n');
  const actual = readFileSync(REPOSITORIO, 'utf8').replace(/\r\n/g, '\n');
  let esperado = original;
  let ok = true;
  for (const [antes, despues] of CAMBIOS_ZOD4) {
    if (original.split('\n').filter((l) => l === antes).length !== 1) ok = false;
    esperado = esperado.replace(`\n${antes}\n`, `\n${despues}\n`);
  }
  if (!ok || actual !== esperado) { fallas++; console.log(`✖ ${REPOSITORIO}: solo se admiten las dos líneas de z.record de A-99`); }
  else console.log(`✔ ${REPOSITORIO}: única diferencia con #57 = las dos líneas de z.record de A-99 (Zod 4)`);
}
console.log(`${fallas === 0 ? '✔' : '✖'} ${nA89} archivos de #65 y ${nMed} de #57 cotejados; ${fallas} diferencia(s).`);
console.log(`  Cambios intencionales de A1 en medición (no cotejados): ${[...CAMBIOS_A1].join(', ')}`);
console.log(`  Correcciones posteriores a las APK de A1 (no cotejadas): ${[...CORRECCIONES_A1].join(', ')}`);
process.exit(fallas === 0 ? 0 : 1);
