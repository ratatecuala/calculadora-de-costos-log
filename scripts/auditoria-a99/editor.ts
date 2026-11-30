import assert from 'node:assert/strict';
import { cargoInventorySchema } from '../src/shared/cargo';
import { newDraftItem, validateInventory } from '../src/web/modules/inventoryDraft';

const item = { kind: 'caja', description: 'Caja ficticia', qty: 1 };
for (const [size, expected] of [[200, true], [201, false]] as const) {
  const result = cargoInventorySchema.safeParse({ mode: 'detallado', summary: '', items: Array(size).fill(item) });
  assert.equal(result.success, expected);
  if (!result.success) assert(result.error.issues.some(issue => issue.path.join('.') === 'items' && issue.message.includes('200')));
}
for (const l of [Infinity, 1.5, 2001]) {
  const draft = { ...newDraftItem('caja'), description: 'Caja ficticia', l, w: 40, h: 40, volumeM3: 0.08, volumeSource: 'calculado' as const };
  const result = validateInventory({ mode: 'detallado', summary: '', items: [draft] });
  assert.equal(result.inventory, null);
  const message = result.errors['caja.l'];
  assert(message && /número|entero|cm/.test(message), JSON.stringify(result.errors));
  console.log('Largo', String(l), JSON.stringify(message));
}
