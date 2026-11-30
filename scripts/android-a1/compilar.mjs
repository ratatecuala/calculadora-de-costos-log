#!/usr/bin/env node
/**
 * Compila la APK DEBUG de ensayo de la etapa A1 (A-97) en Windows, macOS o Linux, sin servicios externos
 * ni cuentas. Uso (desde la raíz del repositorio, después de `npm ci`):
 *
 *     npm run android:apk
 *
 * Pasos: 1) build de la herramienta de medición con la entrada de ensayo (VITE_FF_MEDICION=1,
 * VITE_ENSAYO_A89=1); 2) `cap sync android`; 3) Gradle `assembleDebug`; 4) copia la APK a
 * `salida-android/` con su SHA-256 y el commit del árbol (criterio A1-01).
 *
 * Busca el SDK de Android y el Java que trae Android Studio en sus lugares habituales; también respeta
 * ANDROID_HOME / ANDROID_SDK_ROOT y JAVA_HOME si ya están definidos.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..', '..');
const win = platform() === 'win32';
const paso = (t) => console.log(`\n▶ ${t}`);
function correr(cmd, args, opciones = {}) {
  const r = spawnSync(cmd, args, { cwd: raiz, stdio: 'inherit', shell: win, ...opciones });
  if (r.status !== 0) {
    console.error(`\n✖ Falló: ${cmd} ${args.join(' ')}`);
    process.exit(r.status ?? 1);
  }
}
function salida(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: raiz, encoding: 'utf8', shell: win });
  return r.status === 0 ? r.stdout.trim() : '';
}

function buscarSdk() {
  const candidatos = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT,
    win ? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk') : null,
    platform() === 'darwin' ? join(homedir(), 'Library', 'Android', 'sdk') : join(homedir(), 'Android', 'Sdk')];
  return candidatos.find((c) => c && existsSync(join(c, 'platform-tools'))) ?? null;
}
function buscarJava() {
  const candidatos = [process.env.JAVA_HOME,
    win ? 'C:\\Program Files\\Android\\Android Studio\\jbr' : null,
    platform() === 'darwin' ? '/Applications/Android Studio.app/Contents/jbr/Contents/Home' : null,
    platform() === 'linux' ? '/opt/android-studio/jbr' : null, join(homedir(), 'android-studio', 'jbr')];
  return candidatos.find((c) => c && existsSync(join(c, 'bin', win ? 'java.exe' : 'java'))) ?? null;
}

const sdk = buscarSdk();
const java = buscarJava();
if (!sdk) {
  console.error('✖ No encontré el SDK de Android. Abre Android Studio una vez (instala el SDK por defecto) o define ANDROID_HOME.');
  process.exit(1);
}
if (!java) {
  console.error('✖ No encontré Java. Instala Android Studio (trae Java incluido) o define JAVA_HOME.');
  process.exit(1);
}
console.log(`SDK de Android: ${sdk}\nJava: ${java}`);

paso('1/4 · Compilando la herramienta de medición (con la entrada de ensayo, solo datos ficticios)');
const env = { ...process.env, VITE_FF_MEDICION: '1', VITE_ENSAYO_A89: '1' };
correr('npx', ['tsc', '-p', 'tsconfig.json', '--noEmit']);
correr('npx', ['vite', 'build', '--config', 'vite.medicion.config.ts'], { env });

paso('2/4 · Copiando los archivos a la app Android (cap sync)');
correr('npx', ['cap', 'sync', 'android']);

paso('3/4 · Compilando la APK debug con Gradle (la primera vez descarga herramientas; puede tardar)');
writeFileSync(join(raiz, 'android', 'local.properties'), `sdk.dir=${sdk.replace(/\\/g, '\\\\').replace(/:/g, '\\:')}\n`);
const gradle = { ...process.env, JAVA_HOME: java, ANDROID_HOME: sdk };
correr(win ? 'gradlew.bat' : './gradlew', ['assembleDebug', '--no-daemon'], { cwd: join(raiz, 'android'), env: gradle });

paso('4/4 · Guardando la APK y su huella');
const apk = join(raiz, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
if (!existsSync(apk)) {
  console.error('✖ Gradle terminó pero no encontré la APK en ' + apk);
  process.exit(1);
}
const dir = join(raiz, 'salida-android');
mkdirSync(dir, { recursive: true });
const destino = join(dir, 'medicion-a1-debug.apk');
copyFileSync(apk, destino);
const sha = createHash('sha256').update(readFileSync(destino)).digest('hex');
const commit = salida('git', ['rev-parse', 'HEAD']);
const sucio = salida('git', ['status', '--porcelain']) !== '';
const huellas = existsSync(join(raiz, 'dist-medicion', 'ensayo-huellas.json')) ? JSON.parse(readFileSync(join(raiz, 'dist-medicion', 'ensayo-huellas.json'), 'utf8')) : null;
const registro = { apk: 'medicion-a1-debug.apk', sha256: sha, commit, arbolConCambiosLocales: sucio, applicationId: 'app.medicion.privada', fecha: new Date().toISOString(), node: process.version, java, sdk: '(ruta local omitida)', bundle: huellas };
writeFileSync(join(dir, 'medicion-a1-debug.json'), JSON.stringify(registro, null, 2) + '\n');
console.log(`\n✔ Listo: ${destino}\n  SHA-256: ${sha}\n  Commit: ${commit}${sucio ? ' (con cambios locales: no sirve como evidencia A1-01)' : ''}`);
console.log('\nSiguiente: copia esa APK a tu teléfono e instálala (docs/36 §3).');
