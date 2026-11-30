// Comparación diferencial Zod 3 / Zod 4 (A-99, pedida por GPT). Se ejecuta con vite-node desde la raíz de cada árbol.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const raiz = process.cwd();
const imp = (p: string) => import(join(raiz, p));
const { cargoItemSchema, cargoInventorySchema } = await imp('src/shared/cargo.ts');
const { readSnapshot, economiaSchema } = await imp('src/shared/snapshot.ts');
const { helperSchema, stopSchema, equipmentSchema } = await imp('src/shared/resources.ts');
const { leerRespaldo } = await imp('src/medicion/repositorio.ts');
const leer = (p: string) => JSON.parse(readFileSync(join(raiz, p), 'utf8'));

const MUT: [string, unknown][] = [['null', null], ['str', 'x'], ['vacio', ''], ['NaN', NaN], ['Inf', Infinity], ['negInf', -Infinity], ['neg', -1], ['cero', 0], ['negcero', -0], ['frac', 1.5], ['grande', 1e20], ['maxsafe+', 2 ** 53 + 2], ['bool', true], ['arr', []], ['obj', {}], ['numstr', '5']];
type Sem = { fam: string; v: unknown };
function rutas(x: unknown, base: (string | number)[] = [], out: (string | number)[][] = []) {
  if (out.length > 400) return out;
  if (x && typeof x === 'object') {
    if (base.length) out.push(base);
    for (const [k, v] of Object.entries(x)) rutas(v, [...base, Array.isArray(x) ? Number(k) : k], out);
    if (!Array.isArray(x)) out.push([...base, '__claveDesconocida__']);
  } else if (base.length) out.push(base);
  return out;
}
function aplicar(x: unknown, ruta: (string | number)[], f: (padre: any, k: string | number) => void) {
  const c = structuredClone(x) as any; let p = c;
  for (const k of ruta.slice(0, -1)) p = p[k];
  f(p, ruta.at(-1)!); return c;
}
const casos: { id: string; fam: string; v: unknown }[] = [];
function sembrar(s: Sem, nombre: string) {
  casos.push({ id: `${nombre}|base`, ...s });
  for (const r of rutas(s.v)) {
    const rs = r.join('.');
    if (r.at(-1) === '__claveDesconocida__') { casos.push({ id: `${nombre}|${rs}`, fam: s.fam, v: aplicar(s.v, r, (p, k) => { p[k] = 1; }) }); continue; }
    casos.push({ id: `${nombre}|${rs}|borrar`, fam: s.fam, v: aplicar(s.v, r, (p, k) => { Array.isArray(p) ? p.splice(Number(k), 1) : delete p[k]; }) });
    for (const [n, m] of MUT) casos.push({ id: `${nombre}|${rs}|${n}`, fam: s.fam, v: aplicar(s.v, r, (p, k) => { p[k] = structuredClone(m); }) });
  }
}
for (const [i, c] of leer('tests/fixtures/cargo-items.json').casos.entries()) sembrar({ fam: 'cargoItem', v: c.item }, `cargo${i}`);
for (const [i, c] of leer('tests/fixtures/snapshots-v1.json').casos.entries()) sembrar({ fam: 'snapshot', v: c.internal }, `snap${i}`);
for (const h of leer('docs/casos-dorados-a89/historicos-y-cambio.json').historicos) sembrar({ fam: 'snapshot', v: h.entrada }, h.id);
sembrar({ fam: 'respaldo', v: leer('scripts/ci-medicion/fixtures/antes-de-a92.json') }, 'respaldoA92');
for (const [n, h] of [['hora', { id: 'h1', mode: 'hora', ratePerHour: 6000, hours: 2 }], ['horaSeg', { id: 'h2', mode: 'hora', ratePerHour: 6000, paidSegments: ['manipulacion'] }]] as const) sembrar({ fam: 'helper', v: h }, n);
// Colecciones muy grandes (el aviso GHSA): deben rechazarse por límite en ambas versiones.
const item = leer('tests/fixtures/cargo-items.json').casos[0].item;
casos.push({ id: 'inventario|200items', fam: 'inventario', v: { mode: 'detalle', summary: null, items: Array.from({ length: 200 }, () => item) } });
casos.push({ id: 'inventario|201items', fam: 'inventario', v: { mode: 'detalle', summary: null, items: Array.from({ length: 201 }, () => item) } });
casos.push({ id: 'inventario|100000items', fam: 'inventario', v: { mode: 'detalle', summary: null, items: Array.from({ length: 100000 }, () => item) } });

const canon = (x: unknown): string => JSON.stringify(x, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? `#${v}` : Object.is(v, -0) ? '#-0' : v === undefined ? '#undef' : v));
const filas: string[] = [];
for (const c of casos) {
  let r: unknown;
  try {
    switch (c.fam) {
      case 'cargoItem': { const p = cargoItemSchema.safeParse(c.v); r = p.success ? { ok: true, d: p.data } : { ok: false, rutas: [...new Set(p.error.issues.map((i: any) => i.path.join('.')))].sort() }; break; }
      case 'inventario': { const p = cargoInventorySchema.safeParse(c.v); r = { ok: p.success }; break; }
      case 'helper': { const p = helperSchema.safeParse(c.v); r = p.success ? { ok: true, d: p.data } : { ok: false, rutas: [...new Set(p.error.issues.map((i: any) => i.path.join('.')))].sort() }; break; }
      case 'snapshot': { const s = readSnapshot(c.v); r = s.ok ? { ok: true, v: s.sourceVersion, view: s.view } : { ok: false }; break; }
      case 'respaldo': { r = { ok: true, d: leerRespaldo(JSON.stringify(c.v, (_k, v) => v)) }; break; }
    }
  } catch (e) { r = { ok: false, lanzo: true }; }
  filas.push(`${c.id}\t${canon(r)}`);
}
writeFileSync(process.argv[2], filas.join('\n') + '\n');
console.log(`${casos.length} casos → ${process.argv[2]}`);
