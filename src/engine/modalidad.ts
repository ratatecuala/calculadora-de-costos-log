import { ESTADOS_PARTIDA, IDS_PARTIDA, type Cobertura, type EstadoPartida, type Modalidad } from '../shared/modalidad';
import { componerMedidas } from './composicion';
import { Fraccion } from './fraccion';
import { InvalidTripInputError, prepararImportes, type TripParams } from './inputs';
import { InvalidAmountError, validarMedidas, type MeasureInput } from './measures';
import type { Bounded, BoundType, CostItem, ItemCategory, ItemId, Measures } from './types';

export { ESTADOS_PARTIDA, IDS_PARTIDA, type Cobertura, type EstadoPartida, type Modalidad };

const cero = Fraccion.de(0);
const uno = Fraccion.de(1);
const medio = Fraccion.de(0.5);
const importeExacto = Symbol('importe de la partida');
type Partida = CostItem & { [importeExacto]?: Fraccion };

/** Suma los decimales de los tramos tal como se declararon. */
export function sumarTramos(valores: number[]): number {
  return valores.reduce((total, valor) => total.sumar(Fraccion.de(valor)), cero).numero();
}

/** Mismas partidas del motor histórico, conservando cocientes sin cuantizar. El
 * símbolo es privado y nunca se incluye en el JSON de una cotización. */
export function prepararPartidasModalidad(km: number, driveMinutes: number, params: TripParams): CostItem[] {
  return partidasDelRecorrido(Fraccion.de(km), Fraccion.de(driveMinutes), params);
}

export interface TramoModalidad {
  km: number;
  minutes: number;
  /** Unidades originales del proveedor, solo en los campos sin ajuste manual. */
  distanceM?: number;
  durationS?: number;
}

export function prepararPartidasDeTramos(tramos: TramoModalidad[], params: TripParams): CostItem[] {
  let distancia = cero;
  let minutos = cero;
  const kmEnMetros = Fraccion.de(1000);
  const minutoEnSegundos = Fraccion.de(60);
  for (const tramo of tramos) {
    if ([tramo.distanceM ?? tramo.km, tramo.durationS ?? tramo.minutes].some(v => !Number.isFinite(v) || v < 0)) {
      throw new InvalidTripInputError('Cada tramo requiere distancia y duración válidas');
    }
    distancia = distancia.sumar(tramo.distanceM === undefined
      ? Fraccion.de(tramo.km) : Fraccion.de(tramo.distanceM).dividir(kmEnMetros));
    minutos = minutos.sumar(tramo.durationS === undefined
      ? Fraccion.de(tramo.minutes) : Fraccion.de(tramo.durationS).dividir(minutoEnSegundos));
  }
  return partidasDelRecorrido(distancia, minutos, params);
}

function partidasDelRecorrido(distancia: Fraccion, minutos: Fraccion, params: TripParams): CostItem[] {
  return prepararImportes(distancia.numero(), minutos.numero(), params, {
    de: Fraccion.de,
    sumar: (a, b) => a.sumar(b),
    multiplicar: (a, b) => a.multiplicar(b),
    dividir: (a, b) => a.dividir(b),
  }, { distancia, minutos }).map(({ amount, ...item }): Partida => amount === null
    ? { ...item, amount: null }
    : { ...item, amount: amount.numero(), [importeExacto]: amount });
}

export interface EntradaModalidad extends MeasureInput {
  modalidad: Modalidad;
  estados?: Partial<Cobertura>;
}

export interface MedidaModalidad extends Bounded {
  /** Entero calculado directamente desde la fracción interna, incluida una cota negativa. */
  presentado: number;
}

export interface MedidasModalidad {
  operativo: MedidaModalidad;
  antes_meta_costo: MedidaModalidad | null;
  base: MedidaModalidad;
  sugerido: MedidaModalidad;
  saldo: MedidaModalidad | null;
  excedente: MedidaModalidad | null;
  antes_meta_resultado: MedidaModalidad | null;
  sobre_meta: MedidaModalidad | null;
}

export interface ResultadoModalidad {
  medidas: MedidasModalidad;
  cobertura: Cobertura;
  items: CostItem[];
  measures: Measures;
}

export function mostrarMedida(medida: Bounded): number {
  if ('presentado' in medida && typeof medida.presentado === 'number') return medida.presentado;
  throw new InvalidAmountError('La medida no conserva la presentación de modalidad');
}

const categorias: Record<ItemId, ItemCategory> = {
  combustible: 'desembolso', peajes: 'desembolso', ayudantes: 'desembolso', otros: 'desembolso',
  desgaste: 'desgaste', gastosFijos: 'fijo', remuneracion: 'remuneracion',
};

function estadoDe(id: ItemId, importe: number | null, entrada: EntradaModalidad): EstadoPartida {
  if (id === 'gastosFijos' && entrada.modalidad === 'simplificada') return 'excluido_modalidad';
  const estado = entrada.estados?.[id];
  if (estado === undefined) {
    if (importe === null) return 'desconocido';
    return importe === 0 ? 'cero_inicial_sin_confirmar' : 'incluido';
  }
  if (!ESTADOS_PARTIDA.includes(estado) || estado === 'excluido_modalidad' ||
      (estado === 'excluido_usuario' && id !== 'gastosFijos' && id !== 'desgaste')) {
    throw new InvalidAmountError('Estado fuera del alcance de ' + id);
  }
  if (estado === 'incluido' && importe === null) throw new InvalidAmountError('Falta el importe de ' + id);
  if (['no_aplicable', 'cero_declarado', 'cero_comprobado', 'cero_inicial_sin_confirmar'].includes(estado) &&
      importe !== null && importe !== 0) throw new InvalidAmountError('El importe debe ser cero para ' + id);
  return estado;
}

interface Total {
  importe: Fraccion;
  type: BoundType;
  missing: string[];
}

function presentar(total: Total): MedidaModalidad;
function presentar(total: Total | null): MedidaModalidad | null;
function presentar(total: Total | null): MedidaModalidad | null {
  if (total === null) return null;
  const { importe, type, missing } = total;
  const entero = type === 'cotaInferior' ? importe.piso()
    : type === 'cotaSuperior' ? importe.techo() : importe.sumar(medio).piso();
  const presentado = Number(entero);
  if (!Number.isFinite(presentado) || BigInt(presentado) !== entero) {
    throw new InvalidAmountError('Monto fuera de rango para mostrar al peso');
  }
  return { value: importe.numero(), type, missing, presentado };
}

export function calcularModalidad(entrada: EntradaModalidad): ResultadoModalidad {
  validarMedidas(entrada);
  if (entrada.price != null && (!Number.isInteger(entrada.price) || entrada.price < 0)) {
    throw new InvalidAmountError('El precio elegido debe expresarse en pesos enteros no negativos');
  }
  if (entrada.modalidad !== 'simplificada' && entrada.modalidad !== 'detallada') throw new InvalidAmountError('Modalidad inválida');
  const porId = new Map(entrada.items.map((item: Partida) => [item.id, item]));
  if (entrada.items.length !== IDS_PARTIDA.length || porId.size !== IDS_PARTIDA.length) {
    throw new InvalidAmountError('Se requiere una partida por concepto');
  }
  const cobertura = {} as Cobertura;
  const items: Partida[] = [];
  for (const id of IDS_PARTIDA) {
    const item = porId.get(id);
    if (!item || item.category !== categorias[id]) throw new InvalidAmountError('Partida inválida: ' + id);
    const estado = estadoDe(id, item.amount, entrada);
    cobertura[id] = estado;
    if (estado === 'excluido_modalidad' || estado === 'excluido_usuario') continue;
    if (estado === 'desconocido' || estado === 'cero_inicial_sin_confirmar') items.push({ ...item, amount: null });
    else if (estado === 'incluido') items.push(item);
    else items.push({ ...item, amount: 0, [importeExacto]: cero });
  }

  const sumar = (...grupos: ItemCategory[]): Total => {
    let importe = cero;
    const missing: string[] = [];
    for (const item of items) {
      if (!grupos.includes(item.category)) continue;
      if (item.amount === null) missing.push(item.id);
      else {
        const exacto = item[importeExacto];
        importe = importe.sumar(exacto !== undefined && exacto.numero() === item.amount ? exacto : Fraccion.de(item.amount));
      }
    }
    return { importe, type: missing.length ? 'cotaInferior' : 'estimado', missing };
  };
  const precio = entrada.price == null ? null : Fraccion.de(entrada.price);
  const saldo = (...costos: Total[]): Total | null => {
    if (precio === null) return null;
    const missing = costos.flatMap(costo => costo.missing);
    return { importe: costos.reduce((p, costo) => p.restar(costo.importe), precio),
      type: missing.length ? 'cotaSuperior' : 'estimado', missing };
  };
  const divisor = uno.restar(Fraccion.de(entrada.margin));
  const recargos = Fraccion.de(Math.max(0, entrada.surcharges ?? 0));
  const calcularPrecio = (base: Total): Total => ({
    ...base, importe: base.importe.dividir(divisor).sumar(recargos).alMilSuperior(),
  });
  const m = componerMedidas(sumar, saldo, calcularPrecio);
  const conFijos = entrada.modalidad === 'detallada' && cobertura.gastosFijos !== 'excluido_usuario';
  const medidas = {
    operativo: presentar(m.operativo), antes_meta_costo: conFijos ? presentar(m.economico) : null,
    base: presentar(m.base), sugerido: presentar(m.sugerido), saldo: presentar(m.trasDesembolsos),
    excedente: presentar(m.excedente), antes_meta_resultado: conFijos ? presentar(m.antesMeta) : null,
    sobre_meta: conFijos || entrada.modalidad === 'simplificada' ? presentar(m.sobreMeta) : null,
  };
  return {
    items, medidas, cobertura,
    measures: {
      D: presentar(m.D), W: presentar(m.W), CF: presentar(m.CF), R: presentar(m.R),
      cost: medidas.base, suggested: medidas.sugerido, afterTrip: medidas.saldo,
      afterAllCosts: medidas.antes_meta_resultado, overGoal: medidas.sobre_meta,
      complete: m.base.missing.length === 0, missing: m.base.missing,
    },
  };
}
