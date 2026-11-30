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
