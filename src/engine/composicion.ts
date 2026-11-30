import type { ItemCategory } from './types';

/** Una sola composición de partidas y saldos, tanto para v1 como para A-89.
 * El llamador selecciona el alcance y la política numérica antes de calcular. */
export function componerMedidas<T>(
  sumar: (...categorias: ItemCategory[]) => T,
  saldo: (...costos: T[]) => T | null,
  sugerir: (base: T) => T,
) {
  const D = sumar('desembolso');
  const W = sumar('desgaste');
  const CF = sumar('fijo');
  const R = sumar('remuneracion');
  const operativo = sumar('desembolso', 'desgaste');
  const economico = sumar('desembolso', 'desgaste', 'fijo');
  const base = sumar('desembolso', 'desgaste', 'fijo', 'remuneracion');
  return {
    D, W, CF, R, operativo, economico, base,
    sugerido: sugerir(base),
    trasDesembolsos: saldo(D),
    excedente: saldo(D, W),
    antesMeta: saldo(D, W, CF),
    sobreMeta: saldo(base),
  };
}
