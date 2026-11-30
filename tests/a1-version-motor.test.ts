/**
 * A-98 (rama A1): `VERSION_MOTOR` del contrato de campo debe ser la identidad real del motor, calculada igual
 * que la CLI de #55 (`scripts/campo/archivo.js#versionMotor`). Los sellos históricos guardan su propia
 * versión y no se tocan; un cambio del motor sin actualizar esta huella hace fallar la prueba.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VERSION_MOTOR } from '../src/shared/campo/index.js';

const fuente = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

describe('A-98: identidad del motor en el contrato de campo', () => {
  it('coincide con la que calcula la CLI de #55', () => {
    const archivos = ['engine/inputs.ts', 'engine/measures.ts', 'engine/rounding.ts', 'engine/types.ts'];
    const sha256 = createHash('sha256').update(JSON.stringify(archivos.map((p) => [p, fuente(p)]))).digest('hex');
    const etiqueta = fuente('web/jobs.ts').match(/^export const ENGINE_VERSION = '([^']+)';/m)?.[1];
    expect(VERSION_MOTOR).toEqual({ etiqueta, sha256 });
  });
});
