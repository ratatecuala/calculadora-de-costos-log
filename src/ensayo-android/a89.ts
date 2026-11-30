/**
 * Instrumentación EXCLUSIVA DE ENSAYO (A-97, criterio A1-06 y A1-07; docs/35 §20.1b).
 *
 * Expone en la WebView de la APK debug de ensayo las mismas operaciones que el adaptador de host de
 * Codex (`scripts/aceptacion-a89/producto.mjs`), pero ejecutando el motor A-89 de #65 EMPAQUETADO en la
 * APK. El teléfono solo recibe estímulos ficticios y devuelve observaciones: los resultados esperados de
 * #59/#61 nunca entran al teléfono; el cotejo se hace en el host (`aceptar.py` +
 * `scripts/android-a1/adaptador-webview.mjs`).
 *
 * Solo se compila con VITE_ENSAYO_A89=1 (entrada `medicion/ensayo-a89.html`); nunca forma parte de una
 * compilación distribuible. No usa red ni almacenamiento persistente: los históricos se leen desde un
 * almacén en memoria y se verifica que sus bytes no cambien.
 */
import { calcularModalidad, mostrarMedida } from '../engine/modalidad';
import { QuoteSession } from '../web/session';
import { createQuoteRepository, JOBS_KEY } from '../web/storage';
import { readSnapshot } from '../shared/snapshot';

type Caso = Record<string, string>;
interface Comunes { combustibleCLP: number; ayudanteCLP: number }
interface Inicial { modo: string; horas: string; fixedPerHour: number; P: number; precioConfirmado?: boolean }

/** Contador de invocaciones del cálculo (lo incrementa la instrumentación del build de ensayo). */
interface Observador { activa: boolean; llamadas: number }
const vigilancia: Observador = { activa: false, llamadas: 0 };
(globalThis as unknown as { __observadorA89: Observador }).__observadorA89 = vigilancia;

const modo = (valor: string) => ({ D: 'detallada', S: 'simplificada' } as const)[valor as 'D' | 'S'];
const ids = { peajes: 'peajes', otros: 'otros', W: 'desgaste', CF: 'gastosFijos', R: 'remuneracion' } as const;
const categorias = { peajes: 'desembolso', otros: 'desembolso', W: 'desgaste', CF: 'fijo', R: 'remuneracion' } as const;
const simbolos: Record<string, [string, number | null]> = {
  '?': ['desconocido', null], I0: ['cero_inicial_sin_confirmar', 0], '0D': ['cero_declarado', 0],
  '0C': ['cero_comprobado', 0], NA: ['no_aplicable', 0], X: ['excluido_usuario', null],
};
function entrada(valor: string): [string, number | null] {
  if (Object.hasOwn(simbolos, valor)) return simbolos[valor]!;
  const importe = Number(valor);
  if (!Number.isFinite(importe)) throw Error('Importe inválido en los estímulos');
  return ['incluido', importe];
}
type Resultado = ReturnType<typeof calcularModalidad>;
function observar(r: Resultado) {
  return {
    medidas: Object.fromEntries(Object.entries(r.medidas).map(([k, m]) => [k, m === null ? 'NA'
      : (({ estimado: '', cotaInferior: '>=', cotaSuperior: '<=' } as Record<string, string>)[m.type] ?? '') + mostrarMedida(m)])),
    cobertura: Object.fromEntries(Object.entries(ids).map(([k, id]) => [k, (r.cobertura as Record<string, unknown>)[id]])),
  };
}

export function evaluar(caso: Caso, comunes: Comunes) {
  const items: { id: string; category: string; amount: number | null; label: string }[] = [
    { id: 'combustible', category: 'desembolso', amount: comunes.combustibleCLP, label: 'Combustible' },
    { id: 'ayudantes', category: 'desembolso', amount: comunes.ayudanteCLP, label: 'Ayudante' },
  ];
  const estados: Record<string, string> = {};
  for (const [k, id] of Object.entries(ids)) {
    const [estado, amount] = entrada(caso[k]!);
    items.push({ id, label: id, category: categorias[k as keyof typeof categorias], amount });
    estados[id] = estado;
  }
  // Los tipos del motor se respetan en tiempo de ejecución; el estímulo replica el adaptador de host.
  return observar(calcularModalidad({ modalidad: modo(caso.modo!), items, estados, margin: Number(caso.margen), surcharges: Number(caso.recargo_CLP), price: Number(caso.P) } as never));
}

/** Lee un histórico (texto JSON del `internal` original) con el repositorio y el lector reales. */
/** Lecturas reales del almacenamiento dentro de la WebView, antes y después de abrir cada histórico.
 *  Salen por un canal aparte (`lecturas()`), porque la captura de `aceptar.py` exige claves exactas. */
const lecturasHistoricas: { recibido: string; antes: string; despues: string; bytes: number; escrituras: number }[] = [];
async function sha256(texto: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const lecturas = () => structuredClone(lecturasHistoricas);

export async function abrirHistorico(textoInterno: string) {
  const recibido = await sha256(textoInterno);
  const internal = JSON.parse(textoInterno);
  const bytes = JSON.stringify([{ id: 'historico', internal }], null, 1);
  let contenido = bytes;
  let escrituras = 0;
  const store = {
    getItem: (k: string) => (k === JOBS_KEY ? contenido : null),
    setItem(k: string, v: string) { escrituras++; if (k === JOBS_KEY) contenido = v; },
    removeItem() { escrituras++; },
  };
  try {
    vigilancia.llamadas = 0; vigilancia.activa = true;
    const registro = await createQuoteRepository(store as never).get('historico');
    if (!registro) throw Error('Histórico no encontrado');
    const visto = readSnapshot(registro.internal);
    if (!visto.ok) throw Error(visto.reason);
    lecturasHistoricas.push({ recibido, antes: await sha256(bytes), despues: await sha256(contenido), bytes: contenido.length, escrituras });
    if (contenido !== bytes) throw Error('Cambio en el almacenamiento');
    const { modalidad, costEstimate, suggestedPrice } = visto.view as unknown as Record<string, unknown>;
    return { sourceVersion: visto.sourceVersion, modalidad, costEstimate, suggestedPrice, escrituras, recalculos: vigilancia.llamadas };
  } finally { vigilancia.activa = false; }
}

const sesiones = new Map<number, QuoteSession>();
let siguiente = 1;

/** Crea la sesión de GM-7 dentro de la WebView y devuelve su identificador. */
export function iniciarSesion(inicial: Inicial, caso: Caso, comunes: Comunes): number {
  const q = new QuoteSession({ requestRoute() { throw Error('Solo entrada manual'); } } as never, { modalidad: modo(inicial.modo) } as never);
  const [num, den] = inicial.horas.split('/').map(Number) as [number, number];
  const minutos = (num * 60) / den;
  q.setInputs({ origin: 'Punto ficticio A', destination: 'Punto ficticio B' } as never);
  q.useManual();
  q.setLegOverride('habitual', 0, { km: 1, minutes: minutos });
  q.setParams({
    kmPerL: 1, fuelPricePerL: comunes.combustibleCLP, helpers: 1, helperFee: comunes.ayudanteCLP, loadMinutes: 0,
    wearPerKm: entrada(caso.W!)[1], fixedPerHour: inicial.fixedPerHour, ownerPerHour: (entrada(caso.R!)[1] as number) * den / num,
    tolls: entrada(caso.peajes!)[1], otherCosts: entrada(caso.otros!)[1],
  } as never);
  for (const [k, id] of Object.entries(ids)) {
    const [estado] = entrada(caso[k]!);
    if (estado !== 'incluido') q.establecerEstadoPartida(id as never, estado as never);
  }
  q.setMargin(Number(caso.margen)); q.setSurcharges(Number(caso.recargo_CLP)); q.setChosenPrice(inicial.P);
  if (inicial.precioConfirmado) q.confirmPrice();
  const id = siguiente++;
  sesiones.set(id, q);
  return id;
}

export function accionSesion(id: number, accion: 'elegirModalidad' | 'confirmarPrecio' | 'observar', arg?: string) {
  const q = sesiones.get(id);
  if (!q) throw Error('Sesión de ensayo inexistente');
  if (accion === 'elegirModalidad') return q.elegirModalidad(modo(arg!));
  if (accion === 'confirmarPrecio') return q.confirmPrice();
  const s = q.getSnapshot();
  const c = q.computation('habitual');
  if (!c?.modal) throw Error('Sin cálculo A-89: ' + q.computationError('habitual'));
  return {
    estado: { modo: s.modalidad === 'detallada' ? 'D' : 'S', P: s.chosenPrice, fixedPerHour: s.params.fixedPerHour, priceNeedsConfirmation: q.priceNeedsConfirmation() },
    ...observar(c.modal),
  };
}

/** Datos del entorno real para A1-02 (sin datos personales). */
export function entorno() {
  return {
    userAgent: navigator.userAgent,
    bigint: typeof BigInt === 'function' && BigInt(2) ** BigInt(64) === BigInt('18446744073709551616'),
    objectHasOwn: typeof Object.hasOwn === 'function',
    structuredClone: typeof structuredClone === 'function',
    indexedDB: typeof indexedDB !== 'undefined',
    origen: location.origin,
  };
}
