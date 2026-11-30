import {describe,expect,it} from 'vitest';
import {toClientQuote} from '../src/shared/clientQuote';
import {readSnapshot,snapshotV4Schema,toCloudPayload} from '../src/shared/snapshot';
import {buildJobRecord} from '../src/web/jobs';
import {QuoteSession} from '../src/web/session';
import {clasificarParaCopia} from '../src/web/cloud/migration';

function emitir(modalidad:'simplificada'|'detallada') {
  const q=new QuoteSession({requestRoute(){throw Error('Sin red');}},{modalidad});
  q.setInputs({origin:'Punto A',destination:'Punto B'});
  q.useManual();
  q.setLegOverride('habitual',0,{km:1,minutes:60});
  q.setParams({kmPerL:1,fuelPricePerL:100,wearPerKm:2,fixedPerHour:20,ownerPerHour:10,
    loadMinutes:0,helpers:1,helperFee:20,tolls:2,otherCosts:0});
  q.establecerEstadoPartida('otros','cero_declarado');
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
});
