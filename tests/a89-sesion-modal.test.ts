import { describe, expect, it } from 'vitest';
import { DECLARACIONES_DIRECTAS, type PartidaDirecta } from '../src/shared/modalidad';
import { snapshotV4Schema } from '../src/shared/snapshot';
import { buildJobRecord } from '../src/web/jobs';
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

function emitir(s: QuoteSession) {
  s.setChosenPrice(55000);
  const j = buildJobRecord(s, { clientName: 'Ensayo', serviceDescription: '', includes: '', conditions: '',
    serviceDate: '', validUntil: '', originLabel: 'A', destinationLabel: 'B' }, { name: 'Prueba', phone: '', email: '' },
    { id: '00000000-0000-4000-8000-000000000002', number: 1, createdAt: '2026-01-01' }, { version: 3 });
  return snapshotV4Schema.parse(j?.internal).economia;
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
    s.declararPartida('ayudantes', 'no_aplicable');
    expect(estado()).toMatchObject({ otros: 'cero_declarado', ayudantes: 'no_aplicable', peajes: 'cero_declarado' });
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

  it('emite los ceros iniciales pendientes como faltantes y conserva un dato conocido de una partida incompleta', () => {
    const s = recorrido();
    const vacio = emitir(s);
    for (const campo of ['helpers', 'otherCosts'] as const) {
      expect(vacio.parametros[campo]).toMatchObject({ valor: null, procedencia: { clase: 'faltante', fuente: { tipo: 'valorInicial' }, fecha: null } });
    }
    s.setParams({ otherCosts: 0 }, 'ejemplo');
    expect(emitir(s).parametros.otherCosts).toMatchObject({ valor: null, procedencia: { clase: 'faltante', fuente: { tipo: 'ejemplo' } } });
    s.setParams({ helpers: 2, helperFee: null });
    const conAyudantes = emitir(s);
    expect(conAyudantes.estadoPartidas.ayudantes).toBe('desconocido');
    expect(conAyudantes.parametros.helpers.valor).toBe(2);
    expect(conAyudantes.parametros.helperFee).toMatchObject({ valor: null, procedencia: { clase: 'faltante' } });
  });

  it.each(Object.keys(DECLARACIONES_DIRECTAS) as PartidaDirecta[])('distingue motivo, declaración y falta de dato para %s al emitir y recuperar', id => {
    const s = recorrido();
    const { campo, motivo } = DECLARACIONES_DIRECTAS[id];
    s.declararPartida(id, 'no_aplicable');
    const tienda = new DraftStore(new MemoryKeyValueStore());
    expect(tienda.write('local', s.draftData()).ok).toBe(true);
    const guardado = tienda.read('local');
    if (guardado.status !== 'ok') throw Error('Borrador ilegible');
    const q = recorrido();
    q.restoreDraft(guardado.draft.data);
    const e = emitir(q);
    expect(e.estadoPartidas[id]).toBe('no_aplicable');
    expect(e.parametros[campo]).toMatchObject({ valor: 0, procedencia: { clase: 'declarado', fuente: { tipo: 'usuario', detalle: motivo } } });
    q.declararPartida(id, 'cero_declarado');
    expect(emitir(q).parametros[campo]).toMatchObject({ valor: 0, procedencia: { clase: 'declarado', fuente: { tipo: 'usuario', detalle: null } } });
    q.declararPartida(id, 'desconocido');
    expect(emitir(q).parametros[campo]).toMatchObject({ valor: null, procedencia: { clase: 'faltante' } });
  });

  it.each(['cero_comprobado', 'no_aplicable'] as const)('recuperar %s sin respaldo exige reconfirmar el dato', estado => {
    const s = recorrido();
    s.setParams({ tolls: 0 });
    const d = s.draftData();
    d.estadosPartidas = { peajes: estado };
    s.restoreDraft(d);
    const e = emitir(s);
    expect(e.estadoPartidas.peajes).toBe('desconocido');
    expect(e.parametros.tolls).toMatchObject({ valor: null, procedencia: { clase: 'faltante' } });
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
