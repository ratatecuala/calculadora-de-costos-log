import type { Bounded, ItemId } from '../../engine/types';
import { IDS_PARTIDA, mostrarMedida, type EstadoPartida } from '../../engine/modalidad';
import { formatClp } from '../../engine/rounding';
import { DECLARACIONES_DIRECTAS, esPartidaDirecta } from '../../shared/modalidad';
import { COMPONENTES, type Composicion } from '../modalidadDraft';
import type { QuoteSession, RouteComputation } from '../session';
import { AvisosComposicion } from './CoberturaGuardada';
import { Fold } from './Fold';

const NOMBRES: Record<ItemId, string> = {
  combustible: 'Combustible', peajes: 'Peajes y TAG', ayudantes: 'Ayudantes', otros: 'Otros gastos',
  desgaste: 'Desgaste', gastosFijos: 'Gastos fijos', remuneracion: 'Meta de remuneración',
};

const ESTADO: Record<EstadoPartida, string> = {
  incluido: 'Incluido', desconocido: 'Desconocido', cero_inicial_sin_confirmar: 'Cero inicial sin confirmar',
  cero_declarado: 'Cero declarado', cero_comprobado: 'Cero comprobado', no_aplicable: 'No aplica',
  excluido_modalidad: 'Excluido por modalidad', excluido_usuario: 'Excluido por ti',
};

export function textoMedida(m: Bounded | null): string {
  if (m === null) return 'Sin cálculo';
  const importe = formatClp(mostrarMedida(m));
  if (m.type === 'cotaInferior') return `Al menos ${importe}`;
  if (m.type === 'cotaSuperior') return `Como máximo ${importe}`;
  return importe;
}

export function ModalidadSwitch({ session }: { session: QuoteSession }) {
  const modo = session.getSnapshot().modalidad;
  return (
    <div className="segs" role="group" aria-label="Modalidad de la cotización">
      {(['simplificada', 'detallada'] as const).map((m) => (
        <button type="button" key={m} aria-pressed={modo === m} className={modo === m ? 'seg seg-on' : 'seg'}
          onClick={() => session.elegirModalidad(m)}>{m === 'simplificada' ? 'Simplificada' : 'Detallada'}</button>
      ))}
    </div>
  );
}

const ETIQUETAS: Record<string, string> = {
  seguro: 'Seguro', soap: 'SOAP', permiso: 'Permiso', revisionTecnica: 'Revisión técnica', patente: 'Patente',
  depreciacion: 'Depreciación', sueldoConductor: 'Sueldo de conductor', mantenciones: 'Mantenciones',
  otro: 'Otro', neumaticos: 'Neumáticos', aceite: 'Aceite', reparaciones: 'Reparaciones',
};

export function ComposicionCostos({ session }: { session: QuoteSession }) {
  const c = session.getSnapshot().composicion;
  if (!c) return null;
  function opciones<K extends keyof Composicion>(grupo: K, opciones: readonly Composicion[K][number][]) {
    const seleccion: readonly string[] = c![grupo];
    return <fieldset className="modal-grupo"><legend>{grupo === 'fijos' ? 'Incluidos en tus gastos fijos por hora' : 'Incluidos en tu desgaste por km'}</legend>
      {opciones.map((op) => <label className="check" key={op}>
        <input type="checkbox" checked={seleccion.includes(op)} onChange={(e) => {
          const lista = e.target.checked ? [...seleccion, op] : seleccion.filter((v) => v !== op);
          session.establecerComposicion({ ...c!, [grupo]: lista });
        }} />{ETIQUETAS[op]}</label>)}
    </fieldset>;
  }
  return <>
    <Fold summary="Qué incluyen mis tarifas">
      <p className="sub">Marca los conceptos que ya están incluidos en tus tarifas por hora y por kilómetro.</p>
      {opciones('fijos', COMPONENTES.fijos)}{opciones('desgaste', COMPONENTES.desgaste)}
    </Fold>
    <AvisosComposicion composicion={{
      fijos: session.getSnapshot().estadosPartidas?.gastosFijos === 'excluido_usuario' ? [] : c.fijos,
      desgaste: session.getSnapshot().estadosPartidas?.desgaste === 'excluido_usuario' ? [] : c.desgaste,
    }} />
  </>;
}

type Modal = NonNullable<RouteComputation['modal']>;
export function AvisoExclusiones({ modal }: { modal: Modal }) {
  const excluidas = IDS_PARTIDA.filter((id) => modal.cobertura[id].startsWith('excluido_'));
  if (!excluidas.length) return null;
  return <p className="warn">{excluidas.map((id) =>
    `Sin ${NOMBRES[id].toLowerCase()} (${modal.cobertura[id] === 'excluido_usuario' ? 'por decisión tuya' : 'por modalidad'})`
  ).join(' · ')}</p>;
}

export function CoberturaPartidas({ session, modal }: { session: QuoteSession; modal: Modal }) {
  const s = session.getSnapshot();
  const pendientes = IDS_PARTIDA.filter((id) => ['desconocido', 'cero_inicial_sin_confirmar'].includes(modal.cobertura[id]));
  return <Fold summary={`Cobertura de los datos · ${pendientes.length} pendientes`}>
    {IDS_PARTIDA.map((id) => {
      const estado = modal.cobertura[id];
      const excluir = id === 'desgaste' || id === 'gastosFijos';
      const editable = esPartidaDirecta(id) && (s.params[DECLARACIONES_DIRECTAS[id].campo] ?? 0) === 0;
      return <div className="modal-partida" key={id}>
        <strong>{NOMBRES[id]}</strong><span>{ESTADO[estado]}</span>
        {editable ? <label className="field">Declaración de {NOMBRES[id].toLowerCase()}
          <select value={estado} onChange={(e) => {
            const valor = e.currentTarget.value;
            if (valor === 'desconocido' || valor === 'cero_declarado' || valor === 'no_aplicable') {
              session.declararPartida(id, valor);
            }
          }}>
            {estado === 'cero_inicial_sin_confirmar' || estado === 'incluido' ? <option value={estado}>{ESTADO[estado]}</option> : null}
            <option value="desconocido">Desconocido</option>
            <option value="cero_declarado">Cero declarado</option>
            <option value="no_aplicable">No aplica · {DECLARACIONES_DIRECTAS[id].motivo}</option>
          </select>
        </label> : null}
        {excluir && estado !== 'excluido_modalidad' ? <button type="button" className="link-btn"
          onClick={() => session.establecerEstadoPartida(id, estado === 'excluido_usuario' ? null : 'excluido_usuario')}>
          {estado === 'excluido_usuario' ? 'Volver a incluir' : 'No incluir en esta cotización'}
        </button> : null}
      </div>;
    })}
  </Fold>;
}

export function DesgloseModal({ session, modal }: { session: QuoteSession; modal: Modal }) {
  const { medidas, measures } = modal;
  const linea = (titulo: string, medida: Bounded | null) => <div className="ln"><span>{titulo}</span><strong className="num">{textoMedida(medida)}</strong></div>;
  return <section className="card">
    <h2 className="sec">Desglose</h2>
    <AvisoExclusiones modal={modal} />
    {linea(modal.cobertura.desgaste === 'excluido_usuario' ? 'Costo operativo sin desgaste' : 'Costo operativo', medidas.operativo)}
    {medidas.antes_meta_costo && linea('Costo antes de tu remuneración, incluidos los fijos', medidas.antes_meta_costo)}
    {linea('Meta de remuneración', measures.R)}
    {linea('Base para el precio', medidas.base)}
    {Object.values(session.getSnapshot().origins).some((o) => o.tipo === 'ejemplo') ? <p className="notice">Hay valores del ejemplo ficticio.</p> : null}
    <CoberturaPartidas session={session} modal={modal} />
  </section>;
}

export function ResultadosModal({ modal }: { modal: Modal }) {
  const m = modal.medidas;
  if (m.saldo === null) return null;
  return <div className="results">
    {([['Saldo tras desembolsos', m.saldo], ['Excedente operativo', m.excedente],
       [m.antes_meta_resultado ? 'Resultado antes de tu remuneración, incluidos los fijos' : 'Resultado con fijos (fuera del cálculo)', m.antes_meta_resultado],
       ['Resultado sobre tu meta', m.sobre_meta]] as const).map(([nombre, medida]) =>
      <div className="ln" key={nombre}><span>{nombre}</span><strong className="num">{textoMedida(medida)}</strong></div>)}
  </div>;
}
