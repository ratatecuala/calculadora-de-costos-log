import { ESTADOS_PARTIDA, IDS_PARTIDA, type EstadoPartida } from '../engine/modalidad';
import type { ItemId } from '../engine/types';
import type { TripParams } from '../engine/inputs';

export type EstadosPartidas = Partial<Record<ItemId, EstadoPartida>>;

export const CAMPOS_PARTIDA: Record<ItemId, readonly (keyof TripParams)[]> = {
  combustible: ['fuelPricePerL', 'kmPerL'], peajes: ['tolls'], ayudantes: ['helpers', 'helperFee'],
  otros: ['otherCosts'], desgaste: ['wearPerKm'], gastosFijos: ['fixedPerHour'], remuneracion: ['ownerPerHour'],
};

export const COMPONENTES = {
  fijos: ['seguro', 'soap', 'permiso', 'revisionTecnica', 'patente', 'depreciacion', 'sueldoConductor', 'mantenciones', 'otro'],
  desgaste: ['neumaticos', 'aceite', 'mantenciones', 'reparaciones', 'depreciacion', 'otro'],
} as const;
export type Composicion = { [K in keyof typeof COMPONENTES]: Array<(typeof COMPONENTES)[K][number]> };

function registro(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
}

export function composicionValida(raw: unknown): Composicion {
  const { fijos, desgaste } = registro(raw);
  return {
    fijos: COMPONENTES.fijos.filter((x) => Array.isArray(fijos) && fijos.includes(x)),
    desgaste: COMPONENTES.desgaste.filter((x) => Array.isArray(desgaste) && desgaste.includes(x)),
  };
}

export function estadosValidos(raw: unknown): EstadosPartidas {
  const src = registro(raw);
  const out: EstadosPartidas = {};
  for (const id of IDS_PARTIDA) {
    const estado = ESTADOS_PARTIDA.find((e) => e === src[id]);
    if (!estado || estado === 'excluido_modalidad') continue;
    if (estado === 'excluido_usuario' && id !== 'gastosFijos' && id !== 'desgaste') continue;
    out[id] = estado;
  }
  return out;
}
