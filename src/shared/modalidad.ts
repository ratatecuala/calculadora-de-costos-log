import type { ItemId } from '../engine/types';

// Contrato A-89 compartido con el instrumento de medición (#55).
export type { Modalidad } from './campo/tipos';
export const IDS_PARTIDA = [
  'combustible', 'peajes', 'ayudantes', 'otros', 'desgaste', 'gastosFijos', 'remuneracion',
] as const satisfies readonly ItemId[];
export const ESTADOS_PARTIDA = [
  'incluido', 'cero_declarado', 'cero_comprobado', 'cero_inicial_sin_confirmar',
  'desconocido', 'no_aplicable', 'excluido_modalidad', 'excluido_usuario',
] as const;
export type EstadoPartida = (typeof ESTADOS_PARTIDA)[number];
export type Cobertura = Record<ItemId, EstadoPartida>;

/** Motivos privados ofrecidos al declarar que una partida no corresponde a este servicio. */
export const DECLARACIONES_DIRECTAS = {
  peajes: { campo: 'tolls', motivo: 'El recorrido no pasa por peajes ni TAG' },
  ayudantes: { campo: 'helpers', motivo: 'El servicio se realiza sin ayudantes' },
  otros: { campo: 'otherCosts', motivo: 'El servicio no requiere otros desembolsos' },
} as const;

export type PartidaDirecta = keyof typeof DECLARACIONES_DIRECTAS;
export type DeclaracionDirecta = 'desconocido' | 'cero_declarado' | 'no_aplicable';

export function esPartidaDirecta(id: ItemId): id is PartidaDirecta {
  return Object.hasOwn(DECLARACIONES_DIRECTAS, id);
}
