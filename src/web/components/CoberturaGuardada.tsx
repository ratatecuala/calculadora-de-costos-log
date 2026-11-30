import type { JobRecord } from '../../shared/clientQuote';
import { readSnapshot, type SnapshotV4 } from '../../shared/snapshot';

type Composicion = SnapshotV4['economia']['composicion'];

export function AvisosComposicion({ composicion }: { composicion: Composicion }) {
  return <>
    {composicion.fijos.includes('mantenciones') && composicion.desgaste.includes('mantenciones') ?
      <p className="warn">Las mantenciones figuran en ambas tarifas. Cuéntalas una sola vez.</p> : null}
    {composicion.desgaste.includes('depreciacion') ?
      <p className="warn">La depreciación corresponde a los gastos fijos.</p> : null}
  </>;
}

export function CoberturaGuardada({ job, detalle = false }: { job: JobRecord; detalle?: boolean }) {
  const interno = job.internal;
  const lectura = readSnapshot(interno);
  if (!lectura.ok) return <span className="tag tag-warn no-print">Registro interno ilegible</span>;
  if (!('schemaVersion' in interno) || interno.schemaVersion !== 4) {
    return detalle ? null : <span className="tag">Sin modalidad registrada</span>;
  }

  const { modalidad, exclusiones, composicion } = interno.economia;
  return <div className="no-print" aria-label="Cobertura privada de la cotización">
    <span className="tag">{modalidad === 'simplificada' ? 'Simplificada' : 'Detallada'}</span>
    {detalle && interno.costType !== 'estimado' ? <span className="tag tag-missing">Costo parcial</span> : null}
    {exclusiones.map(({ partida, motivo }) => (
      <p key={partida} className="warn">
        Sin {partida === 'desgaste' ? 'desgaste' : 'gastos fijos'} {motivo === 'usuario' ? 'por decisión tuya' : 'por modalidad'}.
      </p>
    ))}
    <AvisosComposicion composicion={composicion} />
  </div>;
}
