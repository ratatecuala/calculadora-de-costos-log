// Recibe únicamente fichas de ensayo por stdin. El paquete vive en memoria.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { crearPaquete, verificarPaquete } from '../../src/shared/campo/paquete.js';

const ficha = JSON.parse(readFileSync(0, 'utf8'));
const entrada = [{ id: 'viaje-901', ficha, original: null }];
const paquete = await crearPaquete(entrada);
await verificarPaquete(JSON.parse(JSON.stringify(paquete)));
assert.deepEqual(paquete.viajes, entrada);
