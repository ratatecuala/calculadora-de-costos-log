import { describe, expect, it } from 'vitest';
import { DraftStore } from '../src/web/draftStore';
import { QuoteSession } from '../src/web/session';
import { MemoryKeyValueStore } from '../src/web/vehicleRepository';

const local = { requestRoute: async () => { throw new Error('La ruta manual no consulta servicios'); } };

function recorrido() {
  const sesion = new QuoteSession(local, { modalidad: 'simplificada' });
  sesion.setInputs({ origin: 'Origen ficticio', destination: 'Destino ficticio' });
  sesion.useManual();
  sesion.setLegOverride('habitual', 0, { km: 1, minutes: 60 });
  return sesion;
}

describe('Modalidad comercial en la sesión del cotizador', () => {
  it('la sesión anterior mantiene su contrato y el borrador antiguo abre en detallada al activar A-89', () => {
    const anterior = new QuoteSession(local);
    anterior.setParams({ fixedPerHour: 1500 });
    const datos = anterior.draftData();
    expect(datos).not.toHaveProperty('modalidad');
    const actual = recorrido();
    actual.restoreDraft(datos);
    expect(actual.getSnapshot().modalidad).toBe('detallada');
    expect(actual.getSnapshot().params.fixedPerHour).toBe(1500);
    anterior.restoreDraft(actual.draftData());
    expect(anterior.getSnapshot().modalidad).toBeUndefined();
  });

  it('distingue ceros, correcciones y las decisiones de cobertura en las dos rutas', () => {
    const s = recorrido();
    const estado = () => s.computation('habitual')!.modal!.cobertura;
    expect(estado()).toMatchObject({ otros: 'cero_inicial_sin_confirmar', ayudantes: 'cero_inicial_sin_confirmar', gastosFijos: 'excluido_modalidad' });
    s.setParams({ tolls: 0, otherCosts: 0, helpers: 0 });
    s.establecerEstadoPartida('peajes', 'cero_comprobado');
    s.establecerEstadoPartida('ayudantes', 'no_aplicable');
    expect(estado()).toMatchObject({ otros: 'cero_declarado', ayudantes: 'no_aplicable', peajes: 'cero_comprobado' });
    s.useManual('evitarPeajes');
    s.setLegOverride('evitarPeajes', 0, { km: 1, minutes: 60 });
    expect(s.computation('evitarPeajes')!.modal!.cobertura.peajes).toBe('desconocido');
    s.setTollsComparison(0);
    expect(s.computation('evitarPeajes')!.modal!.cobertura.peajes).toBe('cero_declarado');
    s.setParams({ tolls: 42 });
    expect(estado().peajes).toBe('incluido');
    s.establecerEstadoPartida('otros', 'desconocido');
    expect(estado().otros).toBe('desconocido');
  });

  it('alterna sin perder precio, composición, origen ni exclusión voluntaria, aun con idéntico costo', () => {
    const s = recorrido();
    s.elegirModalidad('detallada');
    s.setParams({ fixedPerHour: 1500 }, 'ejemplo');
    s.establecerComposicion({ fijos: ['permiso'], desgaste: ['aceite'] });
    s.establecerEstadoPartida('gastosFijos', 'excluido_usuario');
    s.setChosenPrice(55000);
    expect(s.canQuote()).toBe(true);
    s.elegirModalidad('simplificada');
    s.elegirModalidad('detallada');
    expect(s.priceNeedsConfirmation()).toBe(true);
    expect(s.getSnapshot()).toMatchObject({ chosenPrice: 55000, params: { fixedPerHour: 1500 }, origins: { fixedPerHour: { tipo: 'ejemplo' } } });
    expect(s.computation('habitual')!.modal!.cobertura.gastosFijos).toBe('excluido_usuario');
    s.confirmPrice();
    expect(s.canQuote()).toBe(true);
    s.elegirModalidad('simplificada');
    const tienda = new DraftStore(new MemoryKeyValueStore());
    expect(tienda.write('local', s.draftData()).ok).toBe(true);
    const leido = tienda.read('local');
    if (leido.status !== 'ok') throw new Error('Borrador ilegible');
    const recuperada = recorrido();
    recuperada.restoreDraft(leido.draft.data);
    expect(recuperada.getSnapshot()).toMatchObject({
      modalidad: 'simplificada', chosenPrice: null, params: { fixedPerHour: 1500 },
      composicion: { fijos: ['permiso'], desgaste: ['aceite'] }, estadosPartidas: { gastosFijos: 'excluido_usuario' },
    });
    recuperada.elegirModalidad('detallada');
    recuperada.establecerEstadoPartida('gastosFijos', null);
    recuperada.setParams({ fixedPerHour: 1600 });
    expect(recuperada.getSnapshot().origins.fixedPerHour?.tipo).toBe('usuario');
  });

  it('un error de la tarifa oculta reaparece al volver a incluir los gastos fijos', () => {
    const s = recorrido();
    s.elegirModalidad('detallada');
    s.setTextIssue('params.fixedPerHour', 'pendiente');
    expect(s.computation('habitual')).toBeNull();
    s.elegirModalidad('simplificada');
    expect(s.computation('habitual')?.modal?.cobertura.gastosFijos).toBe('excluido_modalidad');
    s.elegirModalidad('detallada');
    expect(s.numericIssues()['params.fixedPerHour']).toBeDefined();
  });
});
