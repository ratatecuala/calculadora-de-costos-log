import {describe,expect,it} from 'vitest';
import {toClientQuote} from '../src/shared/clientQuote';
import {DECLARACIONES_DIRECTAS} from '../src/shared/modalidad';
import {procedencia} from '../src/shared/procedencia';
import {readSnapshot,snapshotV4Schema,toCloudPayload} from '../src/shared/snapshot';
import {buildJobRecord} from '../src/web/jobs';
import {QuoteSession} from '../src/web/session';
import {clasificarParaCopia} from '../src/web/cloud/migration';

function emitir(modalidad:'simplificada'|'detallada', ajustar?: (q: QuoteSession) => void) {
  const q=new QuoteSession({requestRoute(){throw Error('Sin red');}},{modalidad});
  q.setInputs({origin:'Punto A',destination:'Punto B'});
  q.useManual();
  q.setLegOverride('habitual',0,{km:1,minutes:60});
  q.setParams({kmPerL:1,fuelPricePerL:100,wearPerKm:2,fixedPerHour:20,ownerPerHour:10,
    loadMinutes:0,helpers:1,helperFee:20,tolls:2,otherCosts:0});
  q.establecerEstadoPartida('otros','cero_declarado');
  ajustar?.(q);
  q.setChosenPrice(200);
  const j=buildJobRecord(q,{clientName:'Ensayo',serviceDescription:'Traslado',includes:'',conditions:'',
    serviceDate:'',validUntil:'',originLabel:'A',destinationLabel:'B'}, {name:'Prueba',phone:'',email:''},
    {id:'00000000-0000-4000-8000-000000000001',number:1,createdAt:'2026-01-01'},{version:3});
  if(!j) throw Error('Faltó emisión');
  return {j,s:snapshotV4Schema.parse(j.internal)};
}

describe('Emisión v4 y contrato de almacenamiento',()=>{
  it.each(['simplificada','detallada'] as const)('conserva %s y permite la copia del registro válido',modo=>{
    const {j,s}=emitir(modo);
    expect(s.costEstimate).toBe(modo==='simplificada'?124:144);
    expect(s.economia.parametros.fixedPerHour?.valor).toBe(modo==='simplificada'?undefined:20);
    expect(readSnapshot(s)).toMatchObject({ok:true,sourceVersion:4,view:{modalidad:modo}});
    expect(toCloudPayload(s)).toEqual({ok:true,internal:s,cargoItems:[]});
    expect(clasificarParaCopia(j)).toMatchObject({clase:'v4'});
    expect(toClientQuote(j)).not.toHaveProperty('economia');
  });
  it('rechaza exclusiones ocultas, partidas inferibles y registros demasiado grandes',()=>{
    const {s}=emitir('simplificada');
    const fija=emitir('detallada').s.economia.parametros.fixedPerHour;
    const variantes=[
      {...s,km:null},
      {...s,engineVersion:'otra'},
      {...s,missing:['🧪'.repeat(12000)]},
      {...s,economia:{...s.economia,exclusiones:[]}},
      {...s,economia:{...s.economia,parametros:{...s.economia.parametros,fixedPerHour:fija}}},
      {...s,economia:{...s.economia,partidas:[...(s.economia.partidas??[]),{id:'gastosFijos',categoria:'fijo',monto:20}]}},
    ];
    for(const raw of variantes){expect(readSnapshot(raw).ok).toBe(false);expect(toCloudPayload(raw).ok).toBe(false);}
    expect(readSnapshot({...s,km:null,economia:{...s.economia,partidas:null}}).ok).toBe(true);
  });

  it.each(['simplificada', 'detallada'] as const)('contrasta el costo %s con la cobertura, incluso sin importes (A-38)', modo => {
    const {s} = emitir(modo, q => {
      q.setParams({tolls: null, otherCosts: 0, fixedPerHour: null, ownerPerHour: null});
      q.establecerEstadoPartida('otros', 'cero_inicial_sin_confirmar');
    });
    const faltantes = modo === 'detallada' ? ['peajes', 'otros', 'gastosFijos'] : ['peajes', 'otros'];
    expect(s.economia.estadoPartidas.remuneracion).toBe('desconocido');
    expect(s.costType).toBe('cotaInferior');
    expect([...s.missing].sort()).toEqual([...faltantes].sort());
    for (const guardado of [s, {...s, km: null, economia: {...s.economia, partidas: null}}]) {
      const original = JSON.stringify(guardado);
      expect(readSnapshot(guardado).ok).toBe(true);
      expect(toCloudPayload(guardado).ok).toBe(true);
      for (const cambio of [
        {missing: [], costType: 'estimado'},
        {missing: []},
        {costType: 'estimado'},
        {costType: 'cotaSuperior'},
        {missing: faltantes.slice(1)},
        {missing: [...faltantes, 'remuneracion']},
        {missing: [...faltantes.slice(1), 'otros']},
        {missing: ['inventado', ...faltantes.slice(1)]},
        {missing: [...faltantes, 'desgaste']},
      ]) {
        const adulterado = {...guardado, ...cambio};
        expect(readSnapshot(adulterado).ok).toBe(false);
        expect(toCloudPayload(adulterado).ok).toBe(false);
      }
      expect(JSON.stringify(guardado)).toBe(original);
    }
  });

  it('la remuneración pendiente y las exclusiones voluntarias dejan completo el costo aplicable', () => {
    const {s} = emitir('detallada', q => {
      q.setParams({wearPerKm: null, fixedPerHour: null, ownerPerHour: null});
      q.establecerEstadoPartida('desgaste', 'excluido_usuario');
      q.establecerEstadoPartida('gastosFijos', 'excluido_usuario');
    });
    expect(s.economia.estadoPartidas.remuneracion).toBe('desconocido');
    expect(s.missing).toEqual([]);
    expect(s.costType).toBe('estimado');
    for (const cambio of [{missing: ['remuneracion']}, {missing: ['gastosFijos']}, {costType: 'cotaInferior'}]) {
      expect(readSnapshot({...s, ...cambio}).ok).toBe(false);
      expect(toCloudPayload({...s, ...cambio}).ok).toBe(false);
    }
  });

  it.each(['peajes', 'otros', 'ayudantes'] as const)('valida el respaldo y el motivo de %s en lectura y copia', id => {
    const {campo, motivo} = DECLARACIONES_DIRECTAS[id];
    const {s} = emitir('simplificada', q => q.declararPartida(id, 'no_aplicable'));
    expect(s.economia.parametros[campo].procedencia.fuente.detalle).toBe(motivo);
    for (const base of [s, {...s, km: null, economia: {...s.economia, partidas: null}}]) {
      expect(readSnapshot(base).ok).toBe(true);
      expect(toCloudPayload(base).ok).toBe(true);
      const comprobado = structuredClone(base);
      comprobado.economia.estadoPartidas[id] = 'cero_comprobado';
      const dato = comprobado.economia.parametros[campo];
      dato.procedencia = procedencia('comprobado', 'comprobante', 'Respaldo de prueba');
      expect(readSnapshot(comprobado).ok).toBe(true);
      expect(toCloudPayload(comprobado).ok).toBe(true);

      for (const p of [
        procedencia('declarado', 'usuario', 'Respaldo de prueba'),
        procedencia('comprobado', 'usuario', 'Respaldo de prueba'),
        procedencia('comprobado', 'comprobante', '   '),
      ]) {
        dato.procedencia = p;
        expect(readSnapshot(comprobado).ok).toBe(false);
        expect(toCloudPayload(comprobado).ok).toBe(false);
      }
      const sinMotivo = structuredClone(base);
      sinMotivo.economia.parametros[campo].procedencia.fuente.detalle = null;
      expect(readSnapshot(sinMotivo).ok).toBe(false);
      expect(toCloudPayload(sinMotivo).ok).toBe(false);
    }
  });

  it.each(['desconocido', 'cero_inicial_sin_confirmar'] as const)('rechaza el cero de formulario guardado como %s', estado => {
    const {s} = emitir('simplificada', q => {
      q.declararPartida('otros', 'desconocido');
      q.establecerEstadoPartida('otros', estado);
    });
    expect(s.economia.parametros.otherCosts.valor).toBeNull();
    for (const base of [s, {...s, minutes: null, economia: {...s.economia, partidas: null}}]) {
      const adulterado = structuredClone(base);
      adulterado.economia.parametros.otherCosts.valor = 0;
      adulterado.economia.parametros.otherCosts.procedencia = procedencia('declarado', 'valorInicial');
      expect(readSnapshot(adulterado).ok).toBe(false);
      expect(toCloudPayload(adulterado).ok).toBe(false);
    }
  });

  it('conserva la cantidad de ayudantes cuando su tarifa está pendiente o declarada en cero', () => {
    for (const tarifa of [null, 0]) {
      const {s} = emitir('detallada', q => q.setParams({helpers: 2, helperFee: tarifa}));
      expect(s.economia.parametros.helpers.valor).toBe(2);
      expect(s.economia.parametros.helperFee.valor).toBe(tarifa);
      expect(s.economia.estadoPartidas.ayudantes).toBe(tarifa === null ? 'desconocido' : 'cero_declarado');
      expect(toCloudPayload(s).ok).toBe(true);
    }
  });
});
