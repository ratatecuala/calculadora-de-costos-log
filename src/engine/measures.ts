import { componerMedidas } from './composicion';
import { ceilTo } from './rounding';
import type { Bounded, CostItem, ItemCategory, Measures } from './types';

export interface MeasureInput {
  items: CostItem[];
  /** Margen adicional m como fracción: 0 ≤ m ≤ 0,8. */
  margin: number;
  /** Recargos sobre el precio definidos por el usuario (CLP, ≥ 0). */
  surcharges?: number;
  /** Precio elegido P (neto). `null` si aún no se elige. */
  price?: number | null;
}

export class InvalidMarginError extends Error {}
/** Monto inválido que llega al motor sin pasar por `buildCostItems` (C-1, A-50). */
export class InvalidAmountError extends Error {}

function sumCategory(items: CostItem[], categories: ItemCategory[]): Bounded {
  let value = 0;
  const missing: string[] = [];
  for (const item of items) {
    if (!categories.includes(item.category)) continue;
    if (item.amount === null) missing.push(item.id);
    else value += item.amount;
  }
  return { value, type: missing.length === 0 ? 'estimado' : 'cotaInferior', missing };
}

/**
 * Las medidas de la v1 (docs/03 §2 y §3C). Con datos faltantes:
 * los costos son cotas INFERIORES y lo que queda es cota SUPERIOR.
 */
export function validarMedidas(input: MeasureInput): void {
  const m = input.margin;
  if (!(m >= 0 && m <= 0.8)) throw new InvalidMarginError('El margen debe estar entre 0 % y 80 %');
  const rawSurcharges = input.surcharges ?? 0;
  if (!Number.isFinite(rawSurcharges)) throw new InvalidAmountError('Los recargos deben ser un número');
  if (input.price != null && !Number.isFinite(input.price)) throw new InvalidAmountError('El precio debe ser un número');
  for (const it of input.items) {
    if (it.amount !== null && !(Number.isFinite(it.amount) && it.amount >= 0)) throw new InvalidAmountError(`Partida inválida: ${it.id}`);
  }
}

export function computeMeasures(input: MeasureInput): Measures {
  validarMedidas(input);
  const sum = (...categories: ItemCategory[]) => sumCategory(input.items, categories);
  const balance = (...totals: Bounded[]): Bounded | null => {
    if (input.price == null) return null;
    const missing = totals.flatMap(total => total.missing);
    return {
      value: totals.reduce((value, total) => value - total.value, input.price),
      type: missing.length ? 'cotaSuperior' : 'estimado',
      missing,
    };
  };
  const suggest = (base: Bounded): Bounded => {
    const raw = base.value / (1 - input.margin) + Math.max(0, input.surcharges ?? 0);
    if (!Number.isFinite(raw)) throw new InvalidAmountError('Monto fuera de rango');
    return { ...base, value: ceilTo(raw, 1000) };
  };
  const m = componerMedidas(sum, balance, suggest);
  return {
    D: m.D, W: m.W, CF: m.CF, R: m.R, cost: m.base, suggested: m.sugerido,
    afterTrip: m.trasDesembolsos, afterAllCosts: m.antesMeta, overGoal: m.sobreMeta,
    complete: m.base.missing.length === 0, missing: m.base.missing,
  };
}
