/**
 * Adaptador de ensayo A1-06/A1-07 (A-97): implementa la interfaz de `aceptar.py` (#59/#61) reenviando
 * cada estímulo a la WebView de la APK debug de ensayo por el protocolo de depuración (CDP), sin red:
 * adb reenvía un puerto local al socket de depuración de la WebView (`conectar.mjs`).
 *
 * El motor que calcula es el empaquetado en la APK (`ensayo-a89.html` → `src/ensayo-android/a89.ts`).
 * Este archivo no calcula nada ni conoce los resultados esperados; el cotejo lo hace `aceptar.py` en el host.
 *
 * Uso:
 *   node scripts/android-a1/conectar.mjs            # deja la WebView en http://127.0.0.1:9222
 *   python docs/casos-dorados-a89/aceptar.py scripts/android-a1/adaptador-webview.mjs
 * Variables: A1_CDP (por defecto http://127.0.0.1:9222), A1_EVIDENCIA (archivo JSON con el entorno observado).
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const CDP = process.env.A1_CDP ?? 'http://127.0.0.1:9222';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function objetivos() {
  const r = await fetch(`${CDP}/json/list`);
  if (!r.ok) throw Error(`CDP no responde en ${CDP} (${r.status})`);
  return (await r.json()).filter((t) => t.type === 'page' && t.webSocketDebuggerUrl);
}

function abrir(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let n = 0;
    const pendientes = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data));
      const p = pendientes.get(msg.id);
      if (!p) return;
      pendientes.delete(msg.id);
      if (msg.error) p.reject(Error(msg.error.message)); else p.resolve(msg.result);
    };
    ws.onerror = () => reject(Error('No se pudo abrir la sesión de depuración de la WebView'));
    ws.onopen = () => resolve({
      enviar: (method, params = {}) => new Promise((res, rej) => { const id = ++n; pendientes.set(id, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id, method, params })); }),
      cerrar: () => ws.close(),
    });
  });
}

async function evaluarEnPagina(s, expresion) {
  const r = await s.enviar('Runtime.evaluate', { expression: expresion, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

/** Localiza (o abre) la página de ensayo y devuelve su URL de depuración. Cada llamada usa su propia
 *  conexión y la cierra, para que el proceso termine solo al acabar el lote. */
async function ubicarEnsayo() {
  let lista = await objetivos();
  let t = lista.find((x) => x.url.includes('ensayo-a89.html'));
  if (!t) {
    const base = lista.find((x) => /^https?:\/\/localhost/.test(x.url));
    if (!base) throw Error('No hay una página de la app abierta en la WebView');
    const s0 = await abrir(base.webSocketDebuggerUrl);
    try { await s0.enviar('Page.navigate', { url: new URL('ensayo-a89.html', base.url).href }); } finally { s0.cerrar(); }
    for (let i = 0; i < 50 && !t; i++) { await espera(200); lista = await objetivos(); t = lista.find((x) => x.url.includes('ensayo-a89.html')); }
    if (!t) throw Error('La página de ensayo no cargó (¿es la APK de ensayo?)');
  }
  for (let i = 0; i < 50; i++) {
    const s = await abrir(t.webSocketDebuggerUrl);
    try { if (await evaluarEnPagina(s, 'typeof window.__ensayoA89 === "object"')) return t.webSocketDebuggerUrl; } finally { s.cerrar(); }
    await espera(200);
  }
  throw Error('El motor de ensayo no quedó disponible en la WebView');
}

const destino = await ubicarEnsayo();
async function llamar(fn, ...args) {
  const s = await abrir(destino);
  try { return await evaluarEnPagina(s, `window.__ensayoA89.${fn}(...${JSON.stringify(args)})`); } finally { s.cerrar(); }
}

const entorno = await llamar('entorno');
// Evidencia aparte de la captura: entorno de la WebView y, por cada histórico, el SHA-256 de los bytes
// que leyó el host junto a las lecturas del almacenamiento hechas DENTRO de la WebView antes y después.
const evidencia = { cdp: CDP, entorno, fecha: new Date().toISOString(), historicos: [] };
const guardarEvidencia = () => { if (process.env.A1_EVIDENCIA) writeFileSync(process.env.A1_EVIDENCIA, JSON.stringify(evidencia, null, 2)); };
guardarEvidencia();

export const evaluar = (caso, comunes) => llamar('evaluar', caso, comunes);
export async function abrirHistorico(archivo) {
  const texto = readFileSync(archivo, 'utf8');
  const resultado = await llamar('abrirHistorico', texto);
  const enWebView = (await llamar('lecturas')).at(-1);
  const host = createHash('sha256').update(texto).digest('hex');
  const nombre = archivo.split(/[\\/]/).pop();
  evidencia.historicos.push({ archivo: nombre, host, enWebView });
  guardarEvidencia();
  // Cotejo en el host (A1-07): la WebView recibió exactamente los bytes del archivo, el almacenamiento no
  // cambió al abrir el histórico y no hubo escrituras. Cualquier discrepancia detiene la aceptación.
  if (!enWebView || enWebView.recibido !== host || enWebView.antes !== enWebView.despues || enWebView.escrituras !== 0) {
    throw Error(`Histórico ${nombre}: lectura en la WebView discrepante ${JSON.stringify({ host, ...enWebView })}`);
  }
  return resultado;
}
export async function iniciarSesion(inicial, caso, comunes) {
  const id = await llamar('iniciarSesion', inicial, caso, comunes);
  return {
    elegirModalidad: (x) => llamar('accionSesion', id, 'elegirModalidad', x),
    confirmarPrecio: () => llamar('accionSesion', id, 'confirmarPrecio'),
    observar: () => llamar('accionSesion', id, 'observar'),
  };
}
