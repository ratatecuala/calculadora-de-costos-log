/**
 * Entrada de Vite SEPARADA para la herramienta privada de medición (A-90, D-1; docs/31).
 *
 * - Raíz `medicion/`, salida `dist-medicion/`: el paquete de la app comercial (`npm run build`, raíz del
 *   repositorio) no incluye nada de la herramienta, y esta no incluye nada de la app comercial.
 * - Flag `VITE_FF_MEDICION`, APAGADA por defecto: sin `VITE_FF_MEDICION=1` el build se niega y el servidor
 *   de desarrollo muestra «desactivada». Una flag o una ruta oculta NO son control de acceso.
 * - Solo se expone al navegador `VITE_FF_MEDICION` (`envPrefix`): ninguna otra variable `VITE_*` del
 *   `.env` (p. ej., de staging) llega a este paquete.
 * - Sin red: CSP `connect-src 'self'` en el build y un service worker propio para funcionar sin conexión.
 * - No despliega nada: solo genera archivos locales.
 */
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const raiz = fileURLToPath(new URL('.', import.meta.url));

/** Service worker mínimo, sin dependencias: precarga los archivos del build y responde desde la caché. */
function serviceWorker(): Plugin {
  return {
    name: 'medicion-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opciones, bundle) {
      const archivos = ['./', ...Object.keys(bundle).map((f) => './' + f)];
      const version = 'medicion-' + createHash('sha256').update(archivos.join('|')).digest('hex').slice(0, 12);
      const codigo = `/* Service worker de la herramienta de medición (generado; sin dependencias). */
const VERSION = ${JSON.stringify(version)};
const ARCHIVOS = ${JSON.stringify(archivos)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('medicion-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(VERSION).then((c) =>
      c.match(r, { ignoreSearch: true }).then((hit) =>
        hit || fetch(r).catch(() => (r.mode === 'navigate' ? c.match('./') : Response.error())),
      ),
    ),
  );
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: codigo });
    },
  };
}

/** CSP del build: nada fuera del propio origen (sin APIs externas, sin Supabase, sin analítica). */
function politicaSeguridad(): Plugin {
  return {
    name: 'medicion-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const csp = "default-src 'self'; img-src 'self' blob: data:; style-src 'self'; script-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`);
    },
  };
}

/**
 * Ensayo A1 (A-97, criterios A1-06/A1-07): SOLO con VITE_ENSAYO_A89=1 se agrega la entrada
 * `ensayo-a89.html`, que expone el motor A-89 de #65 a la instrumentación por adb. Igual que el adaptador
 * de host de Codex (`scripts/aceptacion-a89/producto.mjs`), se cuenta cada invocación de `computeMeasures`
 * y `calcularModalidad` mientras el observador está activo, para probar cero recálculos al leer históricos.
 * Nunca se usa en compilaciones distribuibles.
 */
function contarCalculosEnsayo(): Plugin {
  const firmas = new Map([['/engine/measures.ts', 'computeMeasures'], ['/engine/modalidad.ts', 'calcularModalidad']]);
  const cargadas = new Set<string>();
  return {
    name: 'ensayo-a89-contar-calculos',
    enforce: 'pre',
    transform(code, id) {
      const entrada = [...firmas].find(([ruta]) => id.endsWith(ruta));
      if (!entrada) return;
      const [ruta, nombre] = entrada;
      const patron = new RegExp('(export function ' + nombre + '\\([^)]*\\)[^{]*\\{)');
      if (!patron.test(code)) throw new Error('Falta instrumentación de ' + nombre);
      cargadas.add(ruta);
      return code.replace(patron, '$1\nif(globalThis.__observadorA89?.activa) globalThis.__observadorA89.llamadas++;');
    },
    buildEnd() {
      if (cargadas.size !== firmas.size) throw new Error('Ensayo A1: falta observar el motor (' + [...cargadas].join(', ') + ')');
    },
  };
}

/** Huellas SHA-256 de cada archivo del build de ensayo, para asociar el motor ejecutado con la APK. */
function huellasEnsayo(): Plugin {
  return {
    name: 'ensayo-a89-huellas',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opciones, bundle) {
      const huellas: Record<string, string> = {};
      for (const [nombre, salida] of Object.entries(bundle)) {
        const datos = salida.type === 'chunk' ? salida.code : salida.source;
        huellas[nombre] = createHash('sha256').update(datos).digest('hex');
      }
      const ordenadas = Object.fromEntries(Object.entries(huellas).sort(([a], [b]) => a.localeCompare(b)));
      this.emitFile({ type: 'asset', fileName: 'ensayo-huellas.json', source: JSON.stringify({ ensayo: 'A1', archivos: ordenadas }, null, 2) + '\n' });
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, raiz, 'VITE_FF_MEDICION');
  const activa = env.VITE_FF_MEDICION === '1';
  const ensayo = loadEnv(mode, raiz, 'VITE_ENSAYO_A89').VITE_ENSAYO_A89 === '1';
  if (command === 'build' && !activa) {
    throw new Error(
      'Herramienta de medición DESACTIVADA: el build exige VITE_FF_MEDICION=1 (flag apagada por defecto, A-90 D-1). ' +
        'Úsala solo en local; publicarla requiere autorización y un control de acceso real (docs/31).',
    );
  }
  return {
    root: fileURLToPath(new URL('./medicion', import.meta.url)),
    envDir: raiz,
    envPrefix: 'VITE_FF_MEDICION',
    base: './',
    publicDir: false,
    plugins: [react(), serviceWorker(), politicaSeguridad(), ...(ensayo ? [contarCalculosEnsayo(), huellasEnsayo()] : [])],
    server: { fs: { allow: [raiz] } },
    build: {
      outDir: fileURLToPath(new URL('./dist-medicion', import.meta.url)),
      emptyOutDir: true,
      sourcemap: false,
      rollupOptions: {
        input: {
          index: fileURLToPath(new URL('./medicion/index.html', import.meta.url)),
          ...(ensayo ? { ensayo: fileURLToPath(new URL('./medicion/ensayo-a89.html', import.meta.url)) } : {}),
        },
      },
    },
  };
});
