import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { EMPTY_PARAMS, buildCostItems } from '../src/engine/inputs';
import { computeMeasures, InvalidAmountError, InvalidMarginError } from '../src/engine/measures';
import { calcularModalidad, mostrarMedida, prepararPartidasDeTramos, prepararPartidasModalidad, sumarTramos,
  type Cobertura, type EntradaModalidad } from '../src/engine/modalidad';

const params = {
  ...EMPTY_PARAMS, fuelPricePerL: 1050, kmPerL: 12, wearPerKm: 31, fixedPerHour: 1500,
  ownerPerHour: 6000, helpers: 1, helperFee: 15000, loadMinutes: 60, tolls: 4200,
};
const ruta = () => prepararPartidasModalidad(57.4, 74, params);
const declarados: Partial<Cobertura> = { otros: 'cero_declarado' };
const viaje = (): EntradaModalidad => ({
  modalidad: 'detallada', items: ruta(), estados: declarados, margin: 0.15, price: 55000,
});

/** Caso de umbral con únicamente un desembolso variable y los demás confirmados. */
function umbral(peajes: number, cambios: Partial<EntradaModalidad> = {}) {
  const items = ruta().map(item => ({ ...item, amount: item.id === 'peajes' ? peajes : 0 }));
  const estados = Object.fromEntries(items.map(item => [item.id, 'incluido']));
  return calcularModalidad({ modalidad: 'detallada', items, estados, margin: 0, price: 0, ...cambios }).medidas;
}

describe('A-89, precisión de las partidas y presentación por alcance', () => {
  it('distingue el recorrido G1 de los importes de entrada ya cuantizados', () => {
    const entrada = viaje();
    const reales = calcularModalidad(entrada).medidas;
    assert.equal(entrada.items.find(item => item.id === 'combustible')!.amount, 5022.5);
    assert.equal(entrada.items.find(item => item.id === 'desgaste')!.amount, 1779.4);
    assert.equal(reales.operativo.value, 26001.9);
    assert.equal(mostrarMedida(reales.saldo!), 30778);
    assert.equal(mostrarMedida(reales.sugerido), 51000);
    const cuantizadas = entrada.items.map(item => ({
      ...item, amount: item.id === 'combustible' ? 5023 : item.id === 'desgaste' ? 1779 : item.amount,
    }));
    const fijas = calcularModalidad({ ...entrada, items: cuantizadas }).medidas;
    assert.equal(mostrarMedida(fijas.saldo!), 30777);
    assert.equal(fijas.operativo.value, 26002);
    assert.equal(fijas.base.value, 42752);
  });

  it('acumula decimales y cocientes antes del techo y conserva el salto genuino más pequeño', () => {
    assert.equal(sumarTramos([0.1, 0.2]), 0.3);
    assert.equal(umbral(200, { margin: 0.8 }).sugerido.value, 1000);
    assert.equal(umbral(200.000000001, { margin: 0.8 }).sugerido.value, 2000);
    assert.equal(umbral(200, { margin: 0.8, surcharges: 0.000000001 }).sugerido.value, 2000);
    assert.equal(umbral(1000).sugerido.value, 1000);
    assert.equal(umbral(1000.0000001).sugerido.value, 2000);
    const items = prepararPartidasModalidad(1, 20, {
      ...params, kmPerL: 3, fuelPricePerL: 1, wearPerKm: 0, tolls: 0, helpers: 0,
      helperFee: null, fixedPerHour: 1, ownerPerHour: 1, loadMinutes: 0,
    });
    const estados = Object.fromEntries(items.map(item => [item.id, 'incluido']));
    const r = calcularModalidad({ items, estados, modalidad: 'detallada', margin: 0, surcharges: 999 });
    assert.equal(r.medidas.base.value, 1);
    assert.equal(r.medidas.sugerido.value, 1000);
  });

  it('redondea cotas y pérdidas en la dirección exigida, incluso junto al peso', () => {
    const falta = { estados: { ...Object.fromEntries(ruta().map(i => [i.id, 'incluido'])), otros: 'desconocido' } } as const;
    const a = umbral(99.99999999, falta);
    assert.equal(a.operativo.type, 'cotaInferior');
    assert.equal(mostrarMedida(a.operativo), 99);
    assert.equal(a.excedente!.type, 'cotaSuperior');
    assert.equal(mostrarMedida(a.excedente!), -99);
    const b = umbral(100.5);
    assert.equal(mostrarMedida(b.excedente!), -100);
    assert.equal(mostrarMedida(b.operativo), 101);
    assert.equal(mostrarMedida(umbral(0.49).sobre_meta!), 0);
    assert.equal(umbral(1, { price: null }).saldo, null);
  });

  it('conserva las unidades originales de la ruta, incluso con un tramo manual', () => {
    const tramos = [
      { distanceM: 7, durationS: 7, km: 0.007, minutes: 7 / 60 },
      { km: 0, minutes: 0.5 },
    ];
    const items = prepararPartidasDeTramos(tramos, {
      ...params, fuelPricePerL: 0, kmPerL: 1, tolls: 0, helpers: 0, loadMinutes: 0,
      wearPerKm: 0, fixedPerHour: 3600, ownerPerHour: 0,
    });
    const r = calcularModalidad({ items, estados: Object.fromEntries(items.map(i => [i.id, 'incluido'])),
      modalidad: 'detallada', margin: 0, surcharges: 963 });
    assert.equal(r.medidas.base.value, 37);
    assert.equal(r.medidas.sugerido.value, 1000);
  });

  it('resuelve empates negativos al peso superior y conserva pérdidas a ambos lados del empate', () => {
    const casos = [
      [0.499999999, 0], [0.5, 0], [0.500000001, -1],
      [12.499999999, -12], [12.5, -12], [12.500000001, -13],
    ];
    for (const [importe, esperado] of casos) {
      assert.equal(mostrarMedida(umbral(importe!).saldo!), esperado);
    }
  });

  it('distingue CF desconocido, excluido por el usuario y excluido por modalidad', () => {
    const entrada = viaje();
    const r = calcularModalidad({ ...entrada, estados: { ...declarados, gastosFijos: 'desconocido' } });
    assert.equal(r.medidas.excedente!.type, 'estimado');
    assert.equal(r.medidas.antes_meta_resultado!.type, 'cotaSuperior');
    assert.deepEqual(r.medidas.base.missing, ['gastosFijos']);
    const x = calcularModalidad({ ...entrada, estados: { ...declarados, gastosFijos: 'excluido_usuario' } });
    assert.equal(x.medidas.antes_meta_costo, null);
    assert.equal(x.medidas.antes_meta_resultado, null);
    assert.equal(x.medidas.sobre_meta, null);
    assert.equal(x.cobertura.gastosFijos, 'excluido_usuario');
    const s = calcularModalidad({ ...entrada, modalidad: 'simplificada' });
    assert.equal(s.cobertura.gastosFijos, 'excluido_modalidad');
    assert.equal(s.medidas.antes_meta_costo, null);
    assert.equal(mostrarMedida(s.medidas.sobre_meta!), 15598);
    assert.ok(!s.items.some(i => i.id === 'gastosFijos'));
    assert.equal(entrada.items.find(i => i.id === 'gastosFijos')!.amount, 3350);
  });

  it('distingue la procedencia del cero y admite la ausencia solo con su alcance', () => {
    for (const estado of ['cero_declarado', 'cero_comprobado', 'no_aplicable'] as const) {
      const r = calcularModalidad({ ...viaje(), estados: { otros: estado } });
      assert.equal(r.medidas.base.type, 'estimado');
      assert.equal(r.cobertura.otros, estado);
    }
    const r = calcularModalidad({ ...viaje(), estados: {} });
    assert.equal(r.cobertura.otros, 'cero_inicial_sin_confirmar');
    assert.deepEqual(r.medidas.saldo!.missing, ['otros']);
    assert.throws(() => calcularModalidad({ ...viaje(), estados: { peajes: 'excluido_usuario' } }), InvalidAmountError);
    assert.throws(() => calcularModalidad({ ...viaje(), estados: { peajes: 'cero_declarado' } }), InvalidAmountError);
    assert.throws(() => calcularModalidad({ ...viaje(), items: [] }), InvalidAmountError);
  });

  it('rechaza márgenes y montos inválidos y preserva la ruta de cálculo histórica', () => {
    for (const margin of [-0.00001, 0.80001, 1, NaN, Infinity]) assert.throws(() => umbral(200, { margin }), InvalidMarginError);
    assert.throws(() => umbral(-0.01), InvalidAmountError);
    assert.throws(() => umbral(1, { surcharges: Infinity }), InvalidAmountError);
    assert.equal(umbral(1001, { surcharges: -1 }).sugerido.value, 2000);
    for (const price of [-1, 100.5, NaN, Infinity]) assert.throws(() => umbral(0, { price }), InvalidAmountError);
    const viejo = computeMeasures({ ...viaje(), items: buildCostItems(57.4, 74, params) });
    assert.equal(viejo.cost.value, 42751.9);
    assert.equal(viejo.suggested.value, 51000);
    assert.equal(viejo.afterTrip!.value, 30777.5);
    assert.ok(!('presentado' in viejo.cost));
  });
});
