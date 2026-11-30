/** Ensayo de los dos caminos de escritura del cliente a través del RPC real en PostgreSQL local. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import type { SupabaseClient } from '@supabase/supabase-js';
import { readSnapshot } from '../../src/shared/snapshot';
import { migrateLocalToCloud } from '../../src/web/cloud/migration';
import { CloudQuoteRepository } from '../../src/web/cloud/quotes';
import { jobFromRow } from '../../src/web/cloud/mappers';
import { buildJobRecord } from '../../src/web/jobs';
import { QuoteSession } from '../../src/web/session';
import { createQuoteRepository, JOBS_KEY } from '../../src/web/storage';
import { LocalVehicleRepository, MemoryKeyValueStore } from '../../src/web/vehicleRepository';

assert.equal(process.env.PGHOST, '127.0.0.1');
assert.match(process.env.PGDATABASE ?? '', /^ensayo_a89_(staging|todas)$/);
const owner = '00000000-0000-4000-8000-00000000000a';
function sql(query: string, variables: Record<string, unknown> = {}) {
  const vars = Object.entries(variables).flatMap(([key, value]) => ['-v', key + '=' + JSON.stringify(value)]);
  const input = `begin;
    set local role authenticated;
    set local "request.jwt.claim.sub" = '${owner}';
    ${query}
    commit;`;
  const value = execFileSync('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', ...vars], { input, encoding: 'utf8' }).trim();
  return value ? JSON.parse(value) : null;
}

// Adaptador de transporte de prueba. Las escrituras y las lecturas se ejecutan con RLS.
const transporte = {
  async rpc(name: string, { p_job, p_quote }: Record<string, unknown>) {
    assert.equal(name, 'create_job_with_quote');
    const data = sql("select public.create_job_with_quote(:'job'::jsonb, :'quote'::jsonb);", { job: p_job, quote: p_quote });
    return { data, error: null };
  },
  from(table: string) {
    assert.ok(['jobs', 'vehicles'].includes(table));
    return { select(column: string) {
      assert.equal(column, 'local_id');
      return { async not(...args: unknown[]) {
        assert.deepEqual(args, ['local_id', 'is', null]);
        const data = sql(`select coalesce(json_agg(r), '[]') from (select local_id from public.${table} where local_id is not null) r;`);
        return { data, error: null };
      }};
    }};
  },
} as unknown as SupabaseClient;

const nube = new CloudQuoteRepository(transporte, owner);
const store = new MemoryKeyValueStore();
const localQuotes = createQuoteRepository(store);
const localVehicles = new LocalVehicleRepository(store);
const form = { clientName: 'Cliente ficticio', serviceDescription: 'Ensayo', originLabel: 'A', destinationLabel: 'B',
  includes: '', conditions: '', serviceDate: '', validUntil: '' };
const issuer = { name: 'Ensayo ficticio', phone: '', email: '' };
const casos = [];
for (const modalidad of ['simplificada', 'detallada'] as const) {
  const s = new QuoteSession({ requestRoute: async () => { throw Error('ruta manual'); } }, { modalidad });
  s.setInputs({ origin: 'Origen ficticio', destination: 'Destino ficticio' });
  s.useManual('habitual');
  s.setLegOverride('habitual', 0, { km: 15, minutes: 30 });
  s.setParams({ fuelPricePerL: 1050, kmPerL: 12, fixedPerHour: 3500 });
  s.setChosenPrice(31000);
  if (s.priceNeedsConfirmation()) s.confirmPrice();
  const num = casos.length + 1;
  const job = buildJobRecord(s, form, issuer, { id: 'e0000000-0000-4000-8000-00000000000' + num, number: 40 + num, createdAt: '2026-01-02' });
  assert.ok(job && 'schemaVersion' in job.internal && job.internal.schemaVersion === 4);
  const guardado = await nube.create(job);
  await localQuotes.create(job);
  casos.push({ job, idCuenta: guardado.id });
}

const copia = () => migrateLocalToCloud({ supabase: transporte, userId: owner, localQuotes, localVehicles, store, isCurrentUser: () => true });
const original = store.getItem(JOBS_KEY);
const primera = await copia();
assert.deepEqual([primera.verified, primera.jobsCopied, primera.deferred.length], [true, 2, 0]);
const reintento = await copia();
assert.deepEqual([reintento.verified, reintento.jobsAlreadyThere, reintento.jobsCopied], [true, 2, 0]);
assert.equal(store.getItem(JOBS_KEY), original);
const filas = sql("select json_agg(j) from public.jobs j;");
assert.equal(filas.length, 4);
for (const { job, idCuenta } of casos) {
  const nueva = filas.find((r: {id: string}) => r.id === idCuenta);
  const copiada = filas.find((r: {local_id: string}) => r.local_id === job.id);
  assert.equal(nueva.local_id, null);
  assert.equal(copiada.issued_number, job.number);
  for (const fila of [nueva, copiada]) {
    const leida = jobFromRow(fila);
    assert.deepEqual(leida.internal, job.internal);
    assert.equal(readSnapshot(leida.internal).ok, true);
  }
}
const documentos = sql('select json_agg(q) from public.client_quotes q;');
assert.deepEqual(documentos.map((q: {job_id: string}) => q.job_id).sort(), filas.map((j: {id: string}) => j.id).sort());
assert.doesNotMatch(JSON.stringify(documentos), /"internal"|"economia"|"modalidad"|"procedencia"|"exclusiones"|"composicion"/);
console.log(process.env.PGDATABASE + ': 2 guardados v4, 2 copias, 2 reintentos sin duplicados, 4 lecturas íntegras y 4 documentos de cliente.');
