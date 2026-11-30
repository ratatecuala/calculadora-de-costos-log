/** Adaptador ciego. Importa los puntos de entrada del producto mediante Vite SSR. */
import {mkdtempSync, readFileSync, writeFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'vite';

const vigilancia = {activa:false, llamadas:0};
globalThis.__observadorA89 = vigilancia;
const firmas = new Map([['/engine/measures.ts','computeMeasures'], ['/engine/modalidad.ts','calcularModalidad']]);
const cargadas = new Set();
const vite = await createServer({logLevel:'error',server:{middlewareMode:true,watch:null,hmr:false},
  plugins:[{name:'contar-calculos-historicos',enforce:'pre',transform(code,id) {
    const entry = [...firmas].find(([ruta]) => id.endsWith(ruta));
    if (!entry) return;
    const [ruta,nombre] = entry;
    const patron = new RegExp('(export function '+nombre+'\\([^)]*\\)[^{]*\\{)');
    if (!patron.test(code)) throw Error('Falta instrumentación de ' + nombre);
    cargadas.add(ruta);
    return code.replace(patron,'$1\nif(globalThis.__observadorA89.activa) globalThis.__observadorA89.llamadas++;');
  }}]});
let ses, motor, almacen, snapshots;
try {
  [ses,motor,almacen,snapshots] = await Promise.all(['/src/web/session.ts','/src/engine/modalidad.ts','/src/web/storage.ts','/src/shared/snapshot.ts'].map(p=>vite.ssrLoadModule(p)));
} finally { await vite.close(); }
if(cargadas.size !== firmas.size) throw Error('Falta observación del motor');

const modo = valor => ({D:'detallada',S:'simplificada'})[valor];
const ids = {peajes:'peajes',otros:'otros',W:'desgaste',CF:'gastosFijos',R:'remuneracion'};
const categorias = {peajes:'desembolso',otros:'desembolso',W:'desgaste',CF:'fijo',R:'remuneracion'};
const simbolos = {'?':['desconocido',null],I0:['cero_inicial_sin_confirmar',0],'0D':['cero_declarado',0],'0C':['cero_comprobado',0],NA:['no_aplicable',0],X:['excluido_usuario',null]};
function entrada(valor) {
  if(Object.hasOwn(simbolos,valor)) return simbolos[valor];
  const importe=Number(valor);
  if(!Number.isFinite(importe)) throw Error('Importe inválido en los estímulos');
  return ['incluido',importe];
}
function observar(r) {
  return {medidas:Object.fromEntries(Object.entries(r.medidas).map(([k,m])=>[k,m===null?'NA':
    ({estimado:'',cotaInferior:'>=',cotaSuperior:'<='}[m.type]+motor.mostrarMedida(m))])),
    cobertura:Object.fromEntries(Object.entries(ids).map(([k,id])=>[k,r.cobertura[id]]))};
}
export function evaluar(caso, comunes) {
  const items = [{id:'combustible',category:'desembolso',amount:comunes.combustibleCLP,label:'Combustible'},
    {id:'ayudantes',category:'desembolso',amount:comunes.ayudanteCLP,label:'Ayudante'}];
  const estados={};
  for (const [k,id] of Object.entries(ids)) {
    const [estado,amount]=entrada(caso[k]);
    items.push({id,label:id,category:categorias[k],amount});
    estados[id]=estado;
  }
  return observar(motor.calcularModalidad({modalidad:modo(caso.modo),items,estados,margin:Number(caso.margen),surcharges:Number(caso.recargo_CLP),price:Number(caso.P)}));
}

export async function abrirHistorico(archivo) {
  const dir=mkdtempSync(join(tmpdir(),'a89-lector-'));
  const path=join(dir,'local.json');
  const internal=JSON.parse(readFileSync(archivo,'utf8'));
  const bytes=JSON.stringify([{id:'historico',internal}],null,1);
  writeFileSync(path,bytes);
  let escrituras=0;
  const store={getItem:k=>k===almacen.JOBS_KEY?readFileSync(path,'utf8'):null,
    setItem(k,v){escrituras++; if(k===almacen.JOBS_KEY)writeFileSync(path,v);},
    removeItem(){escrituras++;}};
  try {
    vigilancia.llamadas=0; vigilancia.activa=true;
    const registro=await almacen.createQuoteRepository(store).get('historico');
    const visto=snapshots.readSnapshot(registro.internal);
    if(!visto.ok) throw Error(visto.reason);
    if(readFileSync(path,'utf8')!==bytes) throw Error('Cambio en el almacenamiento');
    const {modalidad,costEstimate,suggestedPrice}=visto.view;
    return {sourceVersion:visto.sourceVersion,modalidad,costEstimate,suggestedPrice,escrituras,recalculos:vigilancia.llamadas};
  } finally {vigilancia.activa=false;rmSync(dir,{recursive:true,force:true});}
}

export function iniciarSesion(inicial, caso, comunes) {
  const q=new ses.QuoteSession({requestRoute(){throw Error('Solo entrada manual');}},{modalidad:modo(inicial.modo)});
  const [num,den]=inicial.horas.split('/').map(Number);
  const minutos=num*60/den;
  q.setInputs({origin:'Punto ficticio A',destination:'Punto ficticio B'});
  q.useManual();
  q.setLegOverride('habitual',0,{km:1,minutes:minutos});
  q.setParams({kmPerL:1,fuelPricePerL:comunes.combustibleCLP,helpers:1,helperFee:comunes.ayudanteCLP,loadMinutes:0,
    wearPerKm:entrada(caso.W)[1],fixedPerHour:inicial.fixedPerHour,ownerPerHour:entrada(caso.R)[1]*den/num,
    tolls:entrada(caso.peajes)[1],otherCosts:entrada(caso.otros)[1]});
  for(const [k,id] of Object.entries(ids)) {
    const [estado]=entrada(caso[k]);
    if(estado!=='incluido')q.establecerEstadoPartida(id,estado);
  }
  q.setMargin(Number(caso.margen)); q.setSurcharges(Number(caso.recargo_CLP)); q.setChosenPrice(inicial.P);
  if(inicial.precioConfirmado) q.confirmPrice();
  return {elegirModalidad:m=>q.elegirModalidad(modo(m)),confirmarPrecio:()=>q.confirmPrice(),
    observar(){const s=q.getSnapshot(), c=q.computation('habitual'); if(!c?.modal) throw Error('Sin cálculo A-89: '+q.computationError('habitual'));
      return {estado:{modo:s.modalidad==='detallada'?'D':'S',P:s.chosenPrice,fixedPerHour:s.params.fixedPerHour,priceNeedsConfirmation:q.priceNeedsConfirmation()},...observar(c.modal)};}};
}
