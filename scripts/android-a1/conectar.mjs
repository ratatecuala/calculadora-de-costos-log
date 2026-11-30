#!/usr/bin/env node
/**
 * Ensayo A1-06/A1-07 (A-97): reenvía, por USB y sin red, el socket de depuración de la WebView de la APK
 * de ensayo al puerto local 9222 del computador, para `adaptador-webview.mjs`.
 * Requisitos: teléfono o emulador con la APK debug abierta y depuración USB activada.
 *   node scripts/android-a1/conectar.mjs [puerto]
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';

const puerto = process.argv[2] ?? '9222';
const win = platform() === 'win32';
const sdk = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, win ? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk') : null,
  platform() === 'darwin' ? join(homedir(), 'Library', 'Android', 'sdk') : join(homedir(), 'Android', 'Sdk')].find((c) => c && existsSync(c));
const adb = sdk ? join(sdk, 'platform-tools', win ? 'adb.exe' : 'adb') : 'adb';
const correr = (args) => spawnSync(adb, args, { encoding: 'utf8' });

const pid = correr(['shell', 'pidof', 'app.medicion.privada']).stdout?.trim();
if (!pid) {
  console.error('✖ La app «Medición privada» no está abierta en el teléfono (o adb no ve el equipo).');
  process.exit(1);
}
const socket = `localabstract:webview_devtools_remote_${pid.split(/\s+/)[0]}`;
const r = correr(['forward', `tcp:${puerto}`, socket]);
if (r.status !== 0) {
  console.error('✖ adb forward falló: ' + (r.stderr || r.stdout));
  process.exit(1);
}
console.log(`✔ WebView disponible en http://127.0.0.1:${puerto} (proceso ${pid}).`);
console.log('  Siguiente: python docs/casos-dorados-a89/aceptar.py scripts/android-a1/adaptador-webview.mjs');
