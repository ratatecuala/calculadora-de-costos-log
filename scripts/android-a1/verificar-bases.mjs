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
import { existsSync, readFileSync } from 'node:fs';

const A89 = '3dfd932835c6b91c370b389254e3375b48c1516b';
const MEDICION = '751b7184fcc7b1690514963ca3ff4d79a4cb3e6c';
/** Archivos de medición que A1 cambia a propósito (plataforma nativa); todo lo demás debe ser idéntico. */
const CAMBIOS_A1 = new Set(['src/medicion/main.tsx', 'src/medicion/ui.tsx', 'src/medicion/App.tsx', 'src/medicion/pantallas/Alta.tsx', 'src/medicion/medicion.css', 'src/medicion/plataforma.ts', 'src/medicion/atras.ts']);
/**
 * Correcciones posteriores a las APK de A1 (hallazgos de Codex, encargo del propietario del 01-12-2026;
 * auditoría de GPT sobre e8f6db3). LISTA EXACTA contra el candidato aprobado: cada archivo agregado,
 * modificado o eliminado respecto de 1a4ea72 debe figurar aquí con su blob de git exacto (null = eliminado);
 * cualquier otro cambio, o un blob distinto, es una falla. Este verificador es el único sin blob fijo
 * (no puede contener su propio hash): su diff se revisa a mano.
 * Además, los archivos de #57 que estas correcciones tocan (almacen.ts, Respaldo.tsx) se siguen cotejando
 * con #57: solo se aceptan si su blob es el de esta lista.
 */
const CANDIDATO = '1a4ea72deb2a621ad0f6069bdbf91c503818b55f';
const ESTE = 'scripts/android-a1/verificar-bases.mjs';
const CORRECCIONES_A1 = {
  'README.md': 'afc4e691fd867c5f61ef8f4603732bd355643f25',
  'android/app/src/main/java/app/medicion/privada/ControlAtras.java': '8ba488ed13578c4b5a65cc9e5f4e15e854f1f51b',
  'android/app/src/main/java/app/medicion/privada/MainActivity.java': 'ffbc7259069685df03e04c96f0a46dd1f2772e3a',
  'docs/36-android-a1.md': '6afde98c7d8e24f46a85ce46c6550c3ac943e8f2',
  'scripts/android-a1/atras-importacion.mjs': '003baf29fbb3f3aad8bbdf14d2d4ec19013d274d',
  'scripts/android-a1/atras-jvm/PruebaAtras.java': 'eb229b9c3ffc840647dc74d9db270e0c8c3b5181',
  'scripts/android-a1/atras-jvm/ejecutar.sh': '8f98edbf3ce221b31aa9e2b8de68df01465330a2',
  'scripts/android-a1/atras-jvm/stubs/android/os/Bundle.java': 'd610e3542828b934992af63fdf6e42ba3cc1a8f9',
  'scripts/android-a1/atras-jvm/stubs/android/webkit/ValueCallback.java': 'b057c92ffa69590a2009dc6b049cd71061b2b865',
  'scripts/android-a1/atras-jvm/stubs/android/webkit/WebView.java': '5b4341c896f287204a47dbae52bd172d99b8a063',
  'scripts/android-a1/atras-jvm/stubs/androidx/activity/OnBackPressedCallback.java': '277366dee3981d4bcaf1126c74d8250a5f2c1864',
  'scripts/android-a1/atras-jvm/stubs/androidx/activity/OnBackPressedDispatcher.java': 'f797966bd66fd263881e72efe61533a0e86329d3',
  'scripts/android-a1/atras-jvm/stubs/com/getcapacitor/Bridge.java': '80fb0d4d5fbb556ab45b9828b36b4844046b7977',
  'scripts/android-a1/atras-jvm/stubs/com/getcapacitor/BridgeActivity.java': 'b0ba6738581ff688daffd2f335ef36bad2d38f8d',
  'src/medicion/App.tsx': '3c3fb0816f8b121a5e914af33ffa92e22421f038',
  'src/medicion/almacen.ts': 'd9bdfa1bd62616042dad6ac7e4049dbdefa3339f',
  'src/medicion/atras.ts': '3f63b904c6fd4f8af592b253060cdd9b79c28e93',
  'src/medicion/importacion.ts': '11757b6442ec266da4abe48c05cb53124b03b535',
  'src/medicion/pantallas/Alta.tsx': '672395eff05b138e22b753ea5bafc719ceab9483',
  'src/medicion/pantallas/Respaldo.tsx': 'df56694aabdda291e591bbe5272268a6fb088461',
  'tests/medicion-a1-atras-respaldo.test.ts': 'bde4aafc2a5605f7d4f94812bf4fb53b65982f8a',
  'tests/medicion-a1-importacion.test.ts': 'b47648044c0a514c69b7c47dfdea3c76e6ece148',
};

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
    const actual = local(ruta);
    if (blob(rev, ruta) === actual) continue;
    if (CORRECCIONES_A1[ruta] === actual) { console.log(`✔ ${ruta}: distinto de ${rev.slice(0, 7)} solo por la corrección autorizada (blob ${actual.slice(0, 12)}…)`); continue; }
    fallas++;
    console.log(`✖ distinto de ${rev.slice(0, 7)}: ${ruta}`);
  }
  if (!n) throw new Error(`Sin archivos cotejados para la base ${rev}`);
  return n;
}
const nA89 = cotejar(A89, ['src/engine', 'src/web/session.ts', 'src/web/storage.ts', 'src/shared/snapshot.ts', 'src/shared/modalidad.ts', 'docs/casos-dorados-a89', 'scripts/aceptacion-a89']);
const nMed = cotejar(MEDICION, ['src/medicion', 'src/shared/campo'], new Set([...CAMBIOS_A1, HUELLA, REPOSITORIO]));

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
// Lista exacta contra el candidato aprobado: inventario completo del árbol (versionados y nuevos no ignorados).
let nCand = 0;
{
  const base = new Map(git('ls-tree', '-r', CANDIDATO).stdout.split('\n').filter(Boolean).map((l) => {
    const [meta, ruta] = l.split('\t');
    return [ruta, meta.split(' ')[2]];
  }));
  // Solo lo que existe en disco: un archivo borrado del árbol cuenta como eliminado.
  const rutas = [...new Set(git('ls-files', '-co', '--exclude-standard').stdout.split('\n').filter(Boolean))].filter((r) => existsSync(r));
  const blobs = spawnSync('git', ['hash-object', '--stdin-paths'], { input: rutas.join('\n') + '\n', encoding: 'utf8' });
  if (blobs.status !== 0) throw new Error(`git hash-object falló: ${blobs.stderr}`);
  const actuales = new Map(rutas.map((r, i) => [r, blobs.stdout.split('\n')[i]]));
  const cambiadas = new Set();
  for (const [ruta, b] of actuales) if (base.get(ruta) !== b) cambiadas.add(ruta);
  for (const ruta of base.keys()) if (!actuales.has(ruta)) cambiadas.add(ruta);
  for (const ruta of cambiadas) {
    if (ruta === ESTE) continue;
    const esperado = CORRECCIONES_A1[ruta];
    const actual = actuales.get(ruta) ?? null;
    if (esperado === undefined) { fallas++; console.log(`✖ cambio fuera de la lista exacta respecto de ${CANDIDATO.slice(0, 7)}: ${ruta}${actual === null ? ' (eliminado)' : base.has(ruta) ? '' : ' (nuevo)'}`); }
    else if (esperado !== actual) { fallas++; console.log(`✖ ${ruta}: blob ${actual ?? 'eliminado'} distinto del autorizado ${esperado ?? 'eliminado'}`); }
    else nCand++;
  }
  for (const ruta of Object.keys(CORRECCIONES_A1)) {
    if (!cambiadas.has(ruta)) { fallas++; console.log(`✖ ${ruta}: figura en la lista exacta pero no difiere de ${CANDIDATO.slice(0, 7)} (falta o no se aplicó)`); }
  }
  console.log(`${nCand === Object.keys(CORRECCIONES_A1).length ? '✔' : '✖'} candidato ${CANDIDATO.slice(0, 7)}: ${nCand} cambio(s) autorizado(s) con blob exacto; ${rutas.length} archivos inventariados`);
}
console.log(`${fallas === 0 ? '✔' : '✖'} ${nA89} archivos de #65 y ${nMed} de #57 cotejados; ${fallas} diferencia(s).`);
console.log(`  Cambios intencionales de A1 en medición (no cotejados): ${[...CAMBIOS_A1].join(', ')}`);
console.log(`  Correcciones posteriores a las APK de A1 (lista exacta con blobs): ${Object.keys(CORRECCIONES_A1).length} archivos; este verificador se revisa por diff`);
process.exit(fallas === 0 ? 0 : 1);
